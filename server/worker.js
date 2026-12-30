// LunarBox 房間伺服器（Cloudflare Workers + Durable Objects）
// 每個房間是一個 Room 物件，所有改動按次序處理，再即時傳給房內每部手機
import { DurableObject } from 'cloudflare:workers';
import '../js/luck-rules.js';
import '../js/due-rules.js';
import '../js/mj-rules.js';
import '../js/liar-rules.js';
import '../js/spy-rules.js';
import '../js/poker-rules.js';
import '../js/mj-play-rules.js';
import '../js/room-rules.js';
import '../js/pay-rules.js';
import '../js/egg-rules.js';
import '../js/clock-rules.js';
import '../js/react-rules.js';
import { parse, plain } from '../edit/source.js';
import eggText from '../data/eggs.js';
import wordText from '../data/words.js';
import odds from '../data/odds.js'; // 以文字讀入，見 wrangler.jsonc 的 rules，所以賠率只需要在一個檔案改

const { newRoom, addPerson, apply, members, member, seated, boardError, rnd, dice, boardRoll, usedRoll } = globalThis.RoomRules,
  { EggRules, ClockRules, ReactRules, LuckRules, SpyRules, PokerRules, MjPlayRules } = globalThis;
const table = parse('odds.js', odds),
  pay = globalThis.PayRules(plain(table.ODDS), plain(table.SUM));
// 系統補位的彩蛋只用第一類範本
const EGG0 = plain(parse('eggs.js', eggText).EGG0),
  eggTpl = EGG0.filter((t) => t.n === EGG0[0].n);
const words = SpyRules.clean(plain(parse('words.js', wordText).WORDS)); // 誰是臥底的詞庫
const DAY = 864e5,
  KEEP = 14 * DAY, // 最後一次改動之後保留多久
  MAX_SOCKETS = 40,
  MAX_MESSAGE = 40000;

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
// 隨機房號四位數，自選可以四位或六位。由 1000 起，並避開 1234、8888 這類最先被人估的號碼，這些留給人自選
const randomCode = () => {
  for (;;) {
    const c = String(1000 + rnd(9000));
    if (!/^(\d)\1+$|^(\d\d)\2$|0{2}$/.test(c) && !'0123456789876543210'.includes(c)) return c;
  }
};
// 四位數只有一萬個，所以限制同一個網絡短時間內試錯房號和開房的次數。只影響未加入的人，房裡的人照常重連
const MISS_MAX = 20,
  MISS_TIME = 6e5;
// IPv6 一個家庭有很多個地址，只看前半
const sourceOf = async (request) => {
  const ip = request.headers.get('cf-connecting-ip') || '';
  return 'ip:' + (await hash(ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip));
};
const hash = async (s) => {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      path = url.pathname;
    if (path === '/api/health') return json({ ok: true });
    // 只接受由自己網站發出的請求
    const origin = request.headers.get('origin');
    if (!origin || new URL(origin).host !== url.host) return json({ error: '不接受這個來源' }, 403);
    if (path === '/api/rooms' && request.method === 'POST') {
      const want = (await request.json().catch(() => null))?.code,
        guard = env.ROOMS.getByName(await sourceOf(request));
      if (want && !/^(\d{4}|\d{6})$/.test(want)) return json({ error: '房號要四個或者六個數字' }, 400);
      if (await guard.missed(true)) return json({ error: '試得太多次，請等十分鐘再試' }, 429);
      if (want) {
        // 已經有人用的房號不會覆蓋，也不會帶人進去
        return (await env.ROOMS.getByName(want).create(want)) ? json({ code: want }) : json({ error: '有人用緊' }, 409);
      }
      for (let i = 0; i < 40; i++) {
        const code = randomCode();
        if (await env.ROOMS.getByName(code).create(code)) return json({ code });
      }
      return json({ error: '暫時開不到房間，請再試一次' }, 503);
    }
    const m = path.match(/^\/api\/rooms\/(\d{4}|\d{6})\/ws$/);
    if (m && request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      const from = await sourceOf(request),
        headers = new Headers(request.headers);
      // 由這裡填，手機自己加的會被蓋過
      headers.set('x-lb-from', from);
      headers.set('x-lb-slow', (await env.ROOMS.getByName(from).missed()) ? '1' : '');
      return env.ROOMS.getByName(m[1]).fetch(new Request(request, { headers }));
    }
    return json({ error: '找不到' }, 404);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.fx = new Map(); // 每人最近按表情的時間，不用存檔
    this.goAt = new Map(); // 每人最近叫大家轉場的時間，不用存檔
    this.table();
    const row = ctx.storage.sql.exec('SELECT json FROM doc WHERE id = 1').toArray()[0];
    // room 會傳給手機；keys（裝置密鑰的雜湊值）和 ops（處理過的動作編號）只留在這裡
    this.doc = row ? JSON.parse(row.json) : null;
    // 彩蛋不放在 room 裡面，未找到的不會傳給別人
    if (this.doc) this.doc.eggs ||= EggRules.room();
    // 大話骰：未開盅的骰也不放在 room，每人只收到自己的
    if (this.doc) this.doc.liar ||= { n: 0, h: {} };
    // 誰是臥底：詞語、身份和未公布的票
    if (this.doc) this.doc.spy ||= SpyRules.hidden();
    // 德州撲克：底牌和未開的公共牌
    if (this.doc) this.doc.poker ||= PokerRules.hidden();
    // 直接打麻雀：各人手牌、剛剛摸的牌和牌山
    if (this.doc) this.doc.mjplay ||= MjPlayRules.hidden();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  table() {
    this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS doc (id INTEGER PRIMARY KEY, json TEXT NOT NULL)');
  }
  save() {
    this.doc.last = Date.now();
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO doc (id, json) VALUES (1, ?)', JSON.stringify(this.doc));
  }
  async create(code) {
    if (this.doc) return false;
    this.table();
    this.doc = {
      ...{ room: newRoom(code, Date.now()), keys: {}, ops: [], eggs: EggRules.room() },
      ...{ liar: { n: 0, h: {} }, spy: SpyRules.hidden(), poker: PokerRules.hidden(), mjplay: MjPlayRules.hidden() },
    };
    this.save();
    await this.ctx.storage.setAlarm(Date.now() + KEEP);
    return true;
  }
  // 這個物件用來記一個來源試錯了幾多次（名稱是 ip: 加雜湊值），十分鐘後自動刪除。add：記多一次。回傳是否太多
  async missed(add) {
    const now = Date.now(),
      L = ((await this.ctx.storage.get('miss')) || []).filter((x) => now - x < MISS_TIME);
    if (L.length >= MISS_MAX) return true;
    if (add) {
      await this.ctx.storage.put('miss', [...L, now]);
      await this.ctx.storage.setAlarm(now + MISS_TIME);
    }
    return false;
  }
  async alarm() {
    if (!this.doc) return this.ctx.storage.deleteAll();
    const due = this.doc.last + KEEP;
    if (due > Date.now() + 1000) return this.ctx.storage.setAlarm(due);
    for (const ws of this.ctx.getWebSockets()) this.gone(ws);
    this.doc = null;
    await this.ctx.storage.deleteAll();
  }
  gone(ws) {
    this.send(ws, { t: 'gone' });
    try {
      ws.close(4004, 'gone');
    } catch {}
  }
  async fetch(request) {
    const [client, server] = Object.values(new WebSocketPair()),
      slow = !!request.headers.get('x-lb-slow');
    if (!this.doc && !slow) await this.env.ROOMS.getByName(request.headers.get('x-lb-from')).missed(true);
    if (!this.doc || this.ctx.getWebSockets().length >= MAX_SOCKETS) {
      server.accept();
      this.send(server, { t: this.doc ? 'full' : slow ? 'slow' : 'gone' });
      server.close(this.doc ? 4008 : 4004, 'closed');
    } else {
      this.ctx.acceptWebSocket(server);
      if (slow) server.serializeAttachment({ slow });
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, m) {
    try {
      ws.send(JSON.stringify(m));
    } catch {}
  }
  online(except) {
    const s = new Set();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws !== except && ws.readyState === 1 && ws.deserializeAttachment();
      if (a?.me) s.add(a.me);
    }
    return [...s];
  }
  eggs(me) {
    return EggRules.tell(this.doc.eggs, me, this.doc.room.bd?.st?.ph === 'over');
  }
  // 大話骰：自己那五粒
  hand(me) {
    const { n, h } = this.doc.liar;
    return h[me] && { n, d: h[me] };
  }
  // 德州撲克：自己那兩張底牌
  hole(me) {
    const { n, h } = this.doc.poker;
    return h[me] && { n, d: h[me] };
  }
  // 直接打麻雀：自己那副手牌和剛剛摸的牌（絕不傳給別人或電腦）
  mpHand(me) {
    const { n, h, drawn } = this.doc.mjplay;
    return h[me] && { n, d: h[me], drawn: drawn?.[me] ?? -1 };
  }
  // 行大運的回合計時。全部玩家都離線就停，有人回來再繼續。o.auto：系統代行的一步；o.moved：局勢有變
  clock(on, o = {}) {
    const st = this.doc.room.bd?.st;
    if (!st) return (this.doc.ck = null);
    const live = seated(st).some((id) => on.includes(id)),
      now = Date.now(),
      c = ClockRules.step(this.doc.ck, st, now, { live, auto: o.auto });
    c.live = live;
    if (o.moved || !c.ch) c.ch = now;
    this.doc.ck = c;
  }
  // 附在每個局勢後面，手機按它倒數
  time() {
    return this.doc.ck ? { ck: this.doc.ck, now: Date.now() } : undefined;
  }
  // 系統代行，但是時間未到，而且輪到的人仍然在線
  early(m) {
    const { ck, room } = this.doc,
      st = room.bd?.st;
    // 還在等人下注：不可以開骰或起步，誰要求都一樣
    if (ClockRules.waiting(st, ck, this.online(), Date.now())) return m.t === 'bdr' || (!!m.st && m.st.ph !== st.ph);
    // 大家未看完：不可以跳到下一步
    if (ClockRules.unseen(st, ck, this.online(), Date.now())) return !!m.st && ClockRules.keyOf(m.st) !== ClockRules.keyOf(st);
    return (
      !!m.auto &&
      !!ck &&
      ClockRules.runs(st) &&
      seated(st).includes(st.ids[st.turn]) &&
      this.online().includes(st.ids[st.turn]) &&
      ClockRules.left(ck, Date.now()) > 700
    );
  }
  // 傳給每部手機。未加入的人只看到名單，看不到帳目
  tell(except) {
    const on = this.online(except),
      { room, ck } = this.doc,
      st = room.bd?.st;
    // 進行中的一盤：第一次計時，或者由有人變成沒有人在線（或相反）
    if (st && st.ph !== 'over' && (!ck || ck.live !== seated(st).some((id) => on.includes(id)))) {
      this.clock(on);
      this.save();
    }
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const me = ws.deserializeAttachment()?.me;
      if (me && member(room, me)) {
        const card = SpyRules.card(this.doc.spy, me);
        this.send(ws, {
          ...{ t: 'room', me, on, room, eggs: this.eggs(me), time: this.time(), now: Date.now() },
          ...{ hand: this.hand(me), card, hole: this.hole(me), mp: this.mpHand(me) },
        });
      } else if (ws.deserializeAttachment()?.key) {
        if (me) ws.serializeAttachment({ ...ws.deserializeAttachment(), me: 0 });
        // 房號可以自選，容易被人估中，所以未加入的人只看到認回名字和選頭像所需的資料
        this.send(ws, {
          t: 'guest',
          on,
          wipe: room.wipe || 0,
          people: members(room).map(({ id, av, name }) => ({ id, av, name: on.includes(id) ? '' : name })),
        });
      }
    }
  }
  needMember(ws, room, me, id) {
    if (me && member(room, me)) return 1;
    this.send(ws, id === undefined ? { t: 'no', msg: '你已經不在這個房間' } : { t: 'no', id, msg: '你已經不在這個房間' });
  }
  eachMember(room, fn, skip) {
    for (const o of this.ctx.getWebSockets()) {
      const p = o !== skip && o.deserializeAttachment()?.me;
      if (p && member(room, p)) fn(o, p);
    }
  }
  async webSocketMessage(ws, raw) {
    let m;
    try {
      if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) throw 0;
      m = JSON.parse(raw);
    } catch {
      return ws.close(1008, 'bad message');
    }
    if (!m || typeof m !== 'object') return ws.close(1008, 'bad message');
    if (m.t === 'hello') {
      if (typeof m.key !== 'string' || m.key.length < 20 || m.key.length > 100) return ws.close(1008, 'bad key');
      const key = await hash(m.key);
      if (!this.doc) return this.gone(ws);
      const me = this.doc.keys[key];
      // 試錯太多次：不是房裡的人，就連房間存不存在都不說
      if (ws.deserializeAttachment()?.slow && !(me && member(this.doc.room, me))) {
        this.send(ws, { t: 'slow' });
        return ws.close(4029, 'slow');
      }
      ws.serializeAttachment({ key, me: me && member(this.doc.room, me) ? me : 0 });
      return this.tell();
    }
    if (!this.doc) return this.gone(ws);
    const a = ws.deserializeAttachment();
    if (!a?.key) return ws.close(1008, 'hello first');
    const { room, keys, ops } = this.doc;
    if (m.t === 'join' || m.t === 'claim') {
      let id = keys[a.key];
      if (!id || !member(room, id)) {
        if (m.t === 'join') {
          const p = addPerson(room, m.name, m.av);
          if (typeof p === 'string') return this.send(ws, { t: 'no', msg: p });
          id = p.id;
          room.rev++;
        } else {
          // 換了手機的人，或者由別人代加的人，可以認回自己；正在線的人不可以被頂替
          if (!member(room, m.who)) return this.send(ws, { t: 'no', msg: '這個人不在房間裡' });
          if (this.online().includes(m.who)) return this.send(ws, { t: 'no', msg: '這個人正在線上，請選自己的名字' });
          id = m.who;
          for (const k in keys) if (keys[k] === id) delete keys[k];
          for (const o of this.ctx.getWebSockets()) {
            const b = o.deserializeAttachment();
            if (b?.me === id) o.serializeAttachment({ ...b, me: 0 });
          }
        }
        keys[a.key] = id;
        this.save();
      }
      ws.serializeAttachment({ ...a, me: id });
      return this.tell();
    }
    // 行大運：base 是手機以為的版本。別人快一步就退回，並附上最新局勢
    if (m.t === 'bd') {
      if (!this.needMember(ws, room, a.me)) return;
      const now = room.bd || { rev: 0, st: null };
      // 這個版本已經擲了骰：新局勢一定要用那個結果，不可以當沒有擲過（結束整盤除外）
      const { roll } = this.doc,
        dodge = m.st && roll?.rev === now.rev && !usedRoll(now.st, m.st, roll.v);
      if (m.base !== now.rev || boardError(room, m.st, a.me, this.online()) || dodge || this.early(m))
        return this.send(ws, { t: 'bdno', bd: now, time: this.time() });
      EggRules.step(this.doc.eggs, now.st, m.st, eggTpl, rnd);
      // 剛剛完場就計入今晚財神，並把新的分數一併傳給手機
      const lk = m.st?.ph === 'over' && now.st?.ph !== 'over' && LuckRules.board(room, m.st, Date.now()) ? room.lk : undefined;
      room.bd = { rev: now.rev + 1, by: a.me, st: m.st };
      this.clock(this.online(), { auto: !!m.auto, moved: true });
      this.save();
      const time = this.time();
      this.send(ws, { t: 'bdok', bd: room.bd, eggs: this.eggs(a.me), time, lk });
      this.eachMember(room, (o, p) => this.send(o, { t: 'bd', bd: room.bd, eggs: this.eggs(p), time, lk }), ws);
      return;
    }
    // 行大運擲骰：由伺服器擲。同一個版本只擲一次，重新整理或重送都是同一個結果
    if (m.t === 'bdr') {
      const now = room.bd;
      if (!this.needMember(ws, room, a.me)) return;
      if (!now?.st) return this.send(ws, { t: 'bdno', bd: now || { rev: 0, st: null } });
      if (this.doc.roll?.rev !== now.rev) {
        const v = m.base === now.rev && seated(now.st).includes(a.me) && !now.st.egg && !this.early(m) && boardRoll(now.st);
        if (!v) return this.send(ws, { t: 'bdno', bd: now, time: this.time() });
        this.doc.roll = { rev: now.rev, v };
        this.save();
      }
      return this.send(
        ws,
        m.base === now.rev ? { t: 'bdr', base: now.rev, v: this.doc.roll.v } : { t: 'bdno', bd: now, time: this.time() },
      );
    }
    // 即時表情：只轉發，不寫入房間。按得太密就不理
    if (m.t === 'fx') {
      const now = Date.now(),
        L = this.fx.get(a.me) || [];
      if (!a.me || !member(room, a.me) || !ReactRules.ok(m.k) || ReactRules.wait(L, now, 700)) return;
      this.fx.set(a.me, [...L, now].slice(-ReactRules.MOST));
      return this.eachMember(room, (o) => this.send(o, { t: 'fx', k: m.k, by: a.me }));
    }
    // 叫大家轉場去玩某個遊戲：只轉發，不寫入房間，每人每 4 秒最多一次
    if (m.t === 'go') {
      const GAMES = ['mahjong', 'fish', 'dice', 'liar', 'spy', 'poker', 'board'],
        now = Date.now();
      if (!a.me || !member(room, a.me) || !GAMES.includes(m.g) || now - (this.goAt.get(a.me) || 0) < 4000) return;
      this.goAt.set(a.me, now);
      return this.eachMember(room, (o) => this.send(o, { t: 'go', g: m.g, by: a.me }));
    }
    // 藏彩蛋：egg 是新增或修改，drop 是刪除。別人只會知道每人藏了幾個
    if (m.t === 'egg') {
      if (!this.needMember(ws, room, a.me)) return;
      const { pool } = this.doc.eggs;
      const err = m.drop ? EggRules.drop(pool, a.me, m.drop) : EggRules.put(pool, a.me, m.egg);
      if (err) return this.send(ws, { t: 'no', msg: err });
      this.save();
      return this.tell();
    }
    if (m.t === 'op') {
      const id = m.op?.id;
      if (!this.needMember(ws, room, a.me, id)) return;
      if (ops.includes(id)) return this.send(ws, { t: 'ok', id });
      const on = this.online(),
        rev = room.bd?.rev;
      // ago：這個動作在手機等了多久才送出，用來分清楚離線時記下的每一局
      const when = Date.now() - (Number.isFinite(m.ago) ? Math.min(DAY / 2, Math.max(0, m.ago)) : 0);
      const err = apply(room, m.op, a.me, Date.now(), {
        pay,
        dice,
        on,
        online: (who) => on.includes(who),
        when,
        liar: this.doc.liar,
        spy: this.doc.spy,
        poker: this.doc.poker,
        mjplay: this.doc.mjplay,
        words,
      });
      if (err) return this.send(ws, { t: 'no', id, msg: err });
      // 移除了的人，他的手機會退回加入頁；行大運如果有變就重新計時
      if (m.op.k === 'reset') {
        this.doc.eggs = EggRules.room();
        this.doc.ck = this.doc.roll = null;
      }
      if (['rm', 'leave', 'reset'].includes(m.op.k)) {
        for (const k in keys) if (!member(room, keys[k])) delete keys[k];
        if (room.bd?.rev !== rev) this.clock(on, { moved: true });
      }
      ops.push(id);
      if (ops.length > 1000) ops.splice(0, ops.length - 1000);
      this.save();
      // 先傳新狀態，再確認這個動作，手機才不會閃一下
      this.tell();
      return this.send(ws, { t: 'ok', id });
    }
  }
  webSocketClose(ws, code) {
    try {
      code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code) ? ws.close(code) : ws.close();
    } catch {}
    if (this.doc) this.tell(ws);
  }
  webSocketError(ws) {
    if (this.doc) this.tell(ws);
  }
}
