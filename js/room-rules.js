// 房間規則：純計算，伺服器和手機共用同一份，所以兩邊結果一定一樣
// 每個動作（op）有自己的編號 id，重送也只會算一次
(() => {
  const MAX_PEOPLE = 8,
    MAX_TX = 2000,
    MAX_AMOUNT = 9999999,
    AVATARS = 25;
  const ID = /^[\w-]{6,40}$/;
  const cleanName = (n) =>
    typeof n === 'string'
      ? [...n.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').trim()].slice(0, 6).join('')
      : '';
  const newRoom = (code, now) => ({ code, made: now, rev: 0, people: [], tx: [], next: 1, mp: MjPlayRules.fresh() });
  const person = (room, id) => room.people.find((p) => p.id === id);
  // 被移除而有紀錄的人仍留在名單（out: 1），所以舊帳有名有姓，用原名再加入就接回同一個人
  const members = (room) => room.people.filter((p) => !p.out),
    member = (room, id) => members(room).find((p) => p.id === id);
  // 可以移除人的只有一位：開房的人；他離線就由名單上下一位在線的人代理
  const boss = (room, on) => members(room).find((p) => on.includes(p.id))?.id;
  // 行大運這一盤仍然在玩的人。st.quit 是中途被移除的人
  const seated = (st) => st.ids.filter((id) => !st.quit?.includes(id));
  const freeAvatar = (room, want) => {
    const used = new Set(members(room).map((p) => p.av));
    if (Number.isInteger(want) && want >= 0 && want < AVATARS && !used.has(want)) return want;
    for (let i = 0; i < AVATARS; i++) if (!used.has(i)) return i;
    return 0;
  };
  // 加一個人，回傳新的人；滿員或沒有名字就回傳錯誤文字
  const addPerson = (room, name, av) => {
    const n = cleanName(name);
    if (!n) return '先輸入名字';
    if (members(room).length >= MAX_PEOPLE) return `房間滿了，最多 ${MAX_PEOPLE} 人`;
    const was = room.people.find((p) => p.name === n);
    if (was && !was.out) return `已經有人叫「${n}」，請換一個名字`;
    if (was) {
      was.av = freeAvatar(room, av >= 0 ? av : was.av);
      delete was.out;
      return was;
    }
    const p = { id: room.next++, name: n, av: freeAvatar(room, av) };
    room.people.push(p);
    return p;
  };
  // 亂數：0 至 n-1，每個結果機會完全一樣。直接取餘數會令細的數字略多，所以超出倍數的就重抽
  const rnd = (n) => {
    const top = 2 ** 32 - (2 ** 32 % n),
      a = new Uint32Array(1);
    do crypto.getRandomValues(a);
    while (a[0] >= top);
    return a[0] % n;
  };
  const dice = () => [rnd(6), rnd(6), rnd(6)];
  // 行大運要擲什麼，由局勢決定：擲骰 1 至 6 兩粒，娛樂場 0 至 5 三粒，馬場是四隻馬的名次
  const boardRoll = (st) => {
    if (st?.ph === 'roll') return [rnd(6) + 1, rnd(6) + 1];
    if (st?.ph === 'cas') return dice();
    if (st?.ph !== 'race') return null;
    const a = [0, 1, 2, 3];
    for (let i = 3; i; i--) {
      const j = rnd(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // 伺服器已經擲出 v，新局勢 st 是否真的用了它。大賽車封路時只用第一粒
  const usedRoll = (was, st, v) => {
    if (was.ph !== 'roll') return String((st.cas || st.race)?.r) === String(v);
    const d = st.mv?.d;
    return st.mv?.k > (was.mv?.k || 0) && Array.isArray(d) && d.length > 0 && d.every((x, i) => x === v[i]);
  };
  // 賭枱：魚蝦蟹和賭大小共用本金和莊家。b 是今局的注，n 是第幾局，last 是上一局的結果
  const GAMES = ['fish', 'dice'];
  // 下注限時：第一個人下注就由伺服器開始計，所以沒有人下注的時候不會自己一局接一局。s 是這一局的秒數，t0 是開始的時間
  const SECS = [15, 30, 60, 0], // 可以選的秒數，0 是不限時
    SEC = 30,
    GRACE = 1500, // 網絡慢的人，過了時間仍然收這麼久
    STALL = 10000; // 封盤之後莊家這麼久沒有開骰，其他人可以代開
  // 還有多少毫秒封盤，負數是已經封盤多久。未開始計或者不限時就是 Infinity
  const betLeft = (G, now) => (G.t0 && G.s && Object.keys(G.b).length ? Math.min(G.s * 1000, G.t0 + G.s * 1000 - now) : Infinity);
  const newTable = () => ({
    buy: {},
    chips: {},
    bank: 0,
    den: [10, 20, 50, 100],
    cap: 0,
    sec: SEC,
    // open 是哪個莊家已經開枱。未開枱不可以下注，讓莊家先試搖一把給大家看
    fish: { n: 1, b: {}, last: null, open: 0, demo: null },
    dice: { n: 1, b: {}, last: null, open: 0, demo: null, hist: [] },
  });
  const total = (b) => Object.values(b || {}).reduce((a, x) => a + x, 0);
  // 力度只給動畫用，不影響點數。-1 是普通
  const force = (v) => (whole(v, 0, 100) ? v : -1);
  const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const clearBets = (t) => GAMES.forEach((g) => (t[g].b = {}));
  // 檢查一注能不能下，回傳原因。兩個遊戲一起計，所以莊家一定賠得起
  const betError = (room, id, g, b, pay) => {
    const t = room.tb;
    if (!t || !(id in t.buy)) return '先填本金入座';
    if (t.bank === id) return '你做莊，不用下注';
    const k = Object.keys(b);
    if (k.length > 60 || !k.every((x) => pay.has(g, x) && whole(b[x], 1, MAX_AMOUNT))) return '下注的資料不對';
    const other = g === 'fish' ? 'dice' : 'fish';
    if (total(b) + total(t[other].b[id]) > t.chips[id]) return '你的錢不夠';
    if (t.cap && total(b) > t.cap) return `超過每局上限 ${t.cap}`;
    const risk = GAMES.reduce((a, x) => a + pay.worst(x, Object.values(x === g ? { ...t[x].b, [id]: b } : t[x].b)), 0);
    return risk > t.chips[t.bank] ? '莊家的錢賠不起這注，請減注或換人做莊' : '';
  };
  // 賭枱的動作。ctx 由伺服器提供：dice() 擲骰、online(id) 是否在線。手機沒有 ctx.dice，所以不會自己開骰
  const table = (room, op, by, ctx, now) => {
    const t = (room.tb ||= newTable()),
      seated = by in t.buy;
    t.sec ??= SEC; // 舊房間沒有這一項
    if (op.k === 'buyin') {
      if (!whole(op.v, 1, MAX_AMOUNT) || (t.buy[by] || 0) + op.v > MAX_AMOUNT) return '金額不對';
      t.buy[by] = (t.buy[by] || 0) + op.v;
      t.chips[by] = (t.chips[by] || 0) + op.v;
      if (!(t.bank in t.buy)) t.bank = by;
      return '';
    }
    if (!seated) return '先填本金入座';
    if (op.k === 'bank') {
      if (!(op.who in t.buy)) return '這個人未入座，不能做莊';
      if (op.who !== t.bank) {
        clearBets(t);
        for (const x of GAMES) t[x].open = 0;
      }
      t.bank = op.who;
      return '';
    }
    if (op.k === 'rule') {
      if (!Array.isArray(op.den) || op.den.length !== 4 || !op.den.every((x) => whole(x, 1, 99999)) || !whole(op.cap, 0, MAX_AMOUNT))
        return '面額或上限不對';
      if (op.sec !== undefined && !SECS.includes(op.sec)) return '時間不對';
      if (op.sec !== undefined) t.sec = op.sec;
      t.den = [...op.den];
      t.cap = op.cap;
      for (const g of GAMES) for (const id in t[g].b) if (t.cap && total(t[g].b[id]) > t.cap) delete t[g].b[id];
      return '';
    }
    if (op.k === 'close') {
      LuckRules.closed(room);
      DueRules.carry(room, 'g'); // 未付的錢留在總結算
      room.tb = newTable();
      room.tb.den = t.den;
      room.tb.cap = t.cap;
      room.tb.sec = t.sec;
      return '';
    }
    const g = op.g,
      G = GAMES.includes(g) && t[g];
    if (!G) return '不認識這個遊戲';
    // 試搖：只給大家看，不計輸贏。結果和之後真正開骰的那一把無關，那一把要到開骰時才擲
    if (op.k === 'try') {
      if (op.n !== G.n) return '';
      if (by !== t.bank && (!ctx.online || ctx.online(t.bank))) return ctx.dice ? '由莊家試搖' : '';
      if (Object.keys(G.b).length) return '已經有人下注，這局不能再試搖';
      if (op.skip) {
        G.open = t.bank;
        return '';
      }
      if (!ctx.dice) return '';
      G.demo = { i: (G.demo?.i || 0) + 1, n: G.n, by: t.bank, pw: force(op.pw), r: ctx.dice().map((x) => x + (g === 'dice' ? 1 : 0)) };
      G.open = t.bank;
      return '';
    }
    if (op.k === 'bet') {
      if (op.n !== G.n) return '這局已經開骰，請下一局再下注';
      if (!op.b || typeof op.b !== 'object' || Array.isArray(op.b)) return '下注的資料不對';
      if (G.open !== t.bank) return '等莊家先試搖一把，看完才下注';
      if (ctx.dice && betLeft(G, now) < -GRACE) return '時間到，已經封盤，這局不能再改';
      if (!Object.keys(G.b).length) G.t0 = 0;
      const why = total(op.b) ? betError(room, by, g, op.b, ctx.pay) : '';
      if (why) return why;
      if (total(op.b)) G.b[by] = { ...op.b };
      else delete G.b[by];
      // 只有伺服器開始計時，手機的時鐘未必準。改了限時，由下一次開始計時起生效
      if (ctx.dice && !G.t0 && Object.keys(G.b).length) Object.assign(G, { t0: now, s: t.sec });
      return '';
    }
    if (op.k === 'roll') {
      if (op.n !== G.n) return '';
      if (by !== t.bank && (!ctx.online || ctx.online(t.bank)) && betLeft(G, now) > 700 - STALL) return ctx.dice ? '由莊家開骰' : '';
      if (!Object.keys(G.b).length) return '還沒有人下注';
      if (!ctx.dice) return '';
      const r = ctx.dice().map((x) => x + (g === 'dice' ? 1 : 0)),
        w = {};
      let bank = 0;
      for (const id in G.b) {
        w[id] = ctx.pay.win(g, G.b[id], r);
        t.chips[id] += w[id];
        bank -= w[id];
      }
      w[t.bank] = bank;
      t.chips[t.bank] += bank;
      LuckRules.rolled(room, g, w);
      G.last = { n: G.n, pw: force(op.pw), r, w, b: G.b, bank: t.bank };
      if (G.hist) {
        G.hist.unshift([r[0] + r[1] + r[2], +(r[0] === r[1] && r[1] === r[2])]);
        G.hist.length = Math.min(20, G.hist.length);
      }
      G.b = {};
      G.t0 = 0;
      G.n++;
      return '';
    }
    return '不認識這個動作';
  };
  const TABLE = ['buyin', 'bank', 'rule', 'close', 'try', 'bet', 'roll'];
  // 有沒有任何紀錄提到這個人，已刪除的帳也算，因為可以復原
  const used = (room, id) =>
    room.tx.some((x) => x.t === id || x.f.includes(id)) ||
    !!(room.tb && id in room.tb.buy) ||
    !!room.bd?.st?.ids.includes(id) ||
    MjRules.used(room.mj, id) ||
    PokerRules.used(room.pk, id) ||
    (room.mp && MjPlayRules.used(room.mp, id)) ||
    DueRules.used(room, id) ||
    LuckRules.used(room, id);
  // 移除一個人，或者他自己離開。開房的人一定留在名單（out），用原名回來仍然是開房的人。麻將帳和本金照留，結算仍然計他；未開的注取消；行大運的舖位放回市場，遊戲繼續
  const remove = (room, id, ctx, now) => {
    const t = room.tb;
    if (t && id in t.buy) {
      for (const g of GAMES) delete t[g].b[id];
      if (t.bank === id) {
        const next = members(room).filter((p) => p.id !== id && p.id in t.buy);
        t.bank = (next.find((p) => ctx?.online?.(p.id)) || next[0])?.id || 0;
        clearBets(t);
        for (const g of GAMES) t[g].open = 0;
      }
    }
    leaveBoard(room, id);
    if (room.lr) LiarRules.drop(room.lr, id, ctx?.liar);
    if (room.sp) SpyRules.drop(room.sp, id, ctx?.spy);
    if (room.pk) PokerRules.drop(room.pk, id, ctx?.poker);
    if (room.mp) MjPlayRules.drop(room.mp, id, ctx?.mjplay, now);
    // 麻將未開始就讓出座位；打到一半就留住，等人代替
    if (room.mj && !room.mj.on) room.mj.p = room.mj.p.map((x) => (x === id ? null : x));
    if (used(room, id) || room.people[0].id === id) person(room, id).out = 1;
    else room.people = room.people.filter((p) => p.id !== id);
  };
  const leaveBoard = (room, id) => {
    const st = room.bd?.st,
      i = st && st.ph !== 'over' ? seated(st).indexOf(id) : -1;
    if (i < 0) return;
    const s = st.ids.indexOf(id);
    (st.quit ||= []).push(id);
    for (const c in st.own) if (st.own[c][0] === s) delete st.own[c];
    st.cash[s] = 0;
    st.items[s] = [];
    if (Array.isArray(st.broke)) st.broke[s] = 0;
    if (st.auc) {
      if (st.auc.by === s) st.auc.by = -1;
      if (st.auc.out) st.auc.out[s] = 1;
    }
    // 娛樂場和馬場未開：他的注取消
    const bet = st.cas || st.race;
    if (bet && !bet.r && bet.bt) bet.bt[s] = 0;
    if (st.offer && (st.offer.i === s || st.offer.j === s)) {
      st.offer = null;
      st.ph = 'roll';
    }
    // 輪到他而未行完：直接當作停定，之後由在線的手機轉到下一位
    if (st.turn === s && ['roll', 'buy', 'card', 'shop', 'land'].includes(st.ph)) st.ph = 'land';
    if (Array.isArray(st.logs)) st.logs.unshift(`${person(room, id).name}離開了，舖位放回市場`);
    if (st.logs?.length > 6) st.logs.length = 6;
    if (seated(st).length < 2) st.ph = 'over';
    room.bd = { ...room.bd, rev: room.bd.rev + 1 };
  };
  // 執行一個動作，直接改 room。成功回傳 ''，失敗回傳給人看的原因
  // ctx.when：離線時按下的動作，實際是幾時按的
  const apply = (room, op, by, now, ctx) => {
    const when = ctx?.when ?? now;
    if (!op || typeof op !== 'object' || !ID.test(op.id)) return '資料格式不對';
    if (TABLE.includes(op.k)) {
      const why = table(room, op, by, ctx, now);
      // 首頁靠這個時間知道賭枱是否仍然有人玩
      if (!why && GAMES.includes(op.g) && room.tb?.[op.g]) room.tb[op.g].at = now;
      if (!why) room.rev++;
      return why;
    }
    if (op.k === 'tx') {
      const f = op.f,
        ok = Array.isArray(f) && f.length && new Set(f).size === f.length && f.every((i) => person(room, i));
      if (!ok || !person(room, op.t) || f.includes(op.t)) return '付錢或收錢的人不在房間裡';
      if (!Number.isInteger(op.v) || op.v < 1 || op.v > MAX_AMOUNT) return '金額不對';
      // 自摸（z）一次記三家。vs 是各人金額不同時，每人付多少
      const vs = op.vs;
      if (vs !== undefined && !(Array.isArray(vs) && vs.length === f.length && vs.every((v) => whole(v, 1, MAX_AMOUNT)))) return '金額不對';
      // 幾部手機同時記同一次自摸，只收第一個。ok 是玩家已經看過提示，確定是新的一局
      if (!op.ok && MjRules.again(room.tx, op.t, when)) return MjRules.zh`剛才已經記了${person(room, op.t).name}自摸，三家都已計算`;
      if (room.tx.length >= MAX_TX) return '紀錄太多，請開新的房間';
      const x = { id: op.id, f: [...f], t: op.t, v: op.v, at: now, by };
      if (op.z) x.z = 1;
      if (vs) x.vs = [...vs];
      room.tx.push(x);
      if (room.mj) room.mj = MjRules.paid(room.mj, x, when, room.tx);
    } else if (op.k === 'del') {
      // 只刪除指定的紀錄，所以不會誤刪別人剛剛記下的一筆
      if (!Array.isArray(op.tx)) return '資料格式不對';
      const s = new Set(op.tx),
        gone = room.tx.filter((x) => s.has(x.id) && !x.x);
      // 開新的一場：帳清走，未付的錢仍然留在總結算（xc）。逐筆刪除就是記錯，不用留
      if (op.all && gone.length) DueRules.carry(room, 'm', DueRules.txNet(gone));
      for (const x of gone) {
        x.x = op.id;
        x.xa = when;
        if (op.all) x.xc = 1;
      }
      // 開新的一場會清走全部帳，但不影響莊家和風位
      if (room.mj) room.mj = op.all ? MjRules.clear(room.mj, op.id) : MjRules.sync(room.mj, room.tx);
    } else if (op.k === 'restore') {
      const back = room.tx.filter((x) => x.x === op.op && x.f.concat(x.t).every((i) => person(room, i))),
        kept = back.filter((x) => x.xc);
      if (kept.length) DueRules.carry(room, 'm', DueRules.txNet(kept), -1);
      for (const x of back) {
        delete x.x;
        delete x.xc;
      }
      if (room.mj) room.mj = MjRules.sync(MjRules.unclear(room.mj, op.op), room.tx);
    } else if (op.k === 'edit') {
      const p = person(room, op.who);
      if (!p) return '這個人不在房間裡';
      if (op.name !== undefined) {
        const n = cleanName(op.name);
        if (!n) return '名字不可以空白';
        if (room.people.some((q) => q !== p && q.name === n)) return `已經有人叫「${n}」，請換一個名字`;
        p.name = n;
      }
      if (op.av !== undefined) {
        if (!Number.isInteger(op.av) || op.av < 0 || op.av >= AVATARS) return '頭像不對';
        if (members(room).some((q) => q !== p && q.av === op.av)) return '這個頭像剛剛被人選了';
        p.av = op.av;
      }
      if (op.zoo !== undefined) {
        if (!whole(op.zoo, -1, 11)) return '生肖不對';
        p.zoo = op.zoo;
      }
    } else if (op.k === 'add') {
      const p = addPerson(room, op.name, op.av);
      if (typeof p === 'string') return p;
    } else if (op.k === 'rm') {
      if (!member(room, op.who)) return '';
      if (op.who === by) return '不能移除自己，請按「離開房間」';
      if (ctx?.online && boss(room, ctx.on) !== by) return '只有開房的人可以移除其他人';
      remove(room, op.who, ctx, now);
    } else if (op.k === 'leave') {
      // 自己按「離開房間」。斷線和關網頁不會送出這個動作，所以仍然是「離線」
      if (!member(room, by)) return '';
      remove(room, by, ctx, now);
    } else if (op.k === 'mj') {
      // 麻將的座位、抽莊和風位。只有伺服器有 ctx.dice，所以手機不會自己抽
      const { mj, err } = MjRules.step(room.mj, op, (id) => !!member(room, id), ctx?.dice && rnd, when, room.tx);
      if (err) return err;
      if (mj) {
        room.mj = mj;
        room.mjAt = now;
      }
    } else if (op.k === 'lr') {
      // 大話骰。只有伺服器有 ctx.liar（全部人的骰），手機只預先計算叫數
      const err = LiarRules.step((room.lr ||= LiarRules.fresh()), op, by, {
        rnd: ctx?.dice && rnd,
        sec: ctx?.liar,
        now,
        online: ctx?.online,
      });
      if (err) return err;
    } else if (op.k === 'sp') {
      // 誰是臥底。只有伺服器有 ctx.spy（全部人的詞語和票）
      const err = SpyRules.step((room.sp ||= SpyRules.fresh()), op, by, {
        rnd: ctx?.dice && rnd,
        sec: ctx?.spy,
        words: ctx?.words,
        now,
        online: ctx?.online,
      });
      if (err) return err;
    } else if (op.k === 'pk') {
      // 德州撲克。只有伺服器有 ctx.poker（全部人的底牌和牌堆），手機只預先計算入座和設定
      const p = (room.pk ||= PokerRules.fresh()),
        last = p.last?.at || 0,
        was = op.a === 'close' && PokerRules.nets(p);
      const err = PokerRules.step(p, op, by, {
        rnd: ctx?.dice && rnd,
        sec: ctx?.poker,
        now,
        online: ctx?.online,
      });
      if (err) return err;
      // 收枱：未付的錢留在總結算
      if (was) {
        DueRules.carry(room, 'k', was);
        room.due.at = Math.max(room.due.at, last);
      }
    } else if (op.k === 'mp') {
      // 直接打麻雀。只有伺服器有 ctx.mjplay（全部人的手牌和牌山），真人房間容許加電腦
      const mp = (room.mp ||= MjPlayRules.fresh()),
        last = MjPlayRules.at(mp),
        raw = op.a === 'close' && MjPlayRules.nets(mp),
        was = raw && !Object.entries(raw).some(([id, v]) => +id < 0 && v) && Object.fromEntries(Object.entries(raw).filter(([, v]) => v));
      const err = MjPlayRules.step(mp, op, by, {
        rnd: ctx?.dice && rnd,
        sec: ctx?.mjplay,
        now,
        online: ctx?.online,
        names: Object.fromEntries(room.people.map((p) => [p.id, p.name])),
      });
      if (err) return err;
      // 收枱：真人枱有輸贏時，未付的錢留在總結算
      if (was && Object.keys(was).length) {
        DueRules.carry(room, 'w', was);
        room.due.at = Math.max(room.due.at, last);
      }
    } else if (op.k === 'due') {
      // 全晚總結算：標記已付、取消、計不計賭枱
      const err = DueRules.step(room, op, by, now);
      if (err) return err;
    } else if (op.k === 'crown') {
      // 今晚財神：揭曉。每部手機見到新的 at 就打開那張圖
      if (!LuckRules.total(room).length) return '仲未有分，玩完一場先可以揭曉';
      LuckRules.book(room).show = { at: now, by };
    } else if (op.k === 'luck0') {
      if (ctx?.online && boss(room, ctx.on) !== by) return '只有開房的人可以由零開始';
      delete room.lk;
    } else if (op.k === 'reset') {
      // 清空房間：只留開房的人。人員編號不重用，所以舊手機未送出的動作不會算到新的人身上
      if (members(room)[0]?.id !== by) return '只有開房的人可以清空房間';
      room.people = [person(room, by)];
      room.tx = [];
      delete room.tb;
      delete room.mj;
      delete room.due;
      delete room.lk; // 今晚財神的排名
      if (room.lr) room.lr = LiarRules.fresh(room.lr.t + 1); // t 不重用，舊手機遲來的動作不會算
      if (ctx?.liar) ctx.liar.h = {};
      if (room.sp) room.sp = SpyRules.fresh(room.sp.t + 1);
      SpyRules.wipe(ctx?.spy);
      if (room.pk) room.pk = PokerRules.fresh(room.pk.t + 1);
      if (ctx?.poker) Object.assign(ctx.poker, PokerRules.hidden());
      if (room.mp) room.mp = MjPlayRules.fresh((room.mp.t || 0) + 1);
      if (ctx?.mjplay) Object.assign(ctx.mjplay, MjPlayRules.hidden());
      room.bd = { rev: (room.bd?.rev || 0) + 1, st: null };
      room.wipe = (room.wipe || 0) + 1;
    } else return '不認識這個動作';
    room.rev++;
    return '';
  };
  // 行大運的局勢由輪到的手機計算，伺服器只檢查身份、人數和大小，再按版本號決定先後
  const boardError = (room, st, by, on = []) => {
    const now = room.bd?.st;
    // 玩的人全部不在線時，其他人也可以結束這盤，房間才不會卡住
    if (now && now.ph !== 'over' && !seated(now).includes(by))
      return st === null && !seated(now).some((id) => on.includes(id)) ? '' : '你不在這一盤';
    if (st === null) return '';
    if (!st || typeof st !== 'object' || !Array.isArray(st.ids)) return '棋局資料不對';
    const n = st.ids.length;
    if (n < 2 || n > MAX_PEOPLE || new Set(st.ids).size !== n || !st.ids.every((i) => person(room, i)) || !st.ids.includes(by))
      return '玩家名單不對';
    if (now && String(now.ids) !== String(st.ids)) return '這盤已經開始';
    if (String(now?.quit || '') !== String(st.quit || '')) return '玩家名單不對';
    if (![st.pos, st.cash, st.items].every((a) => Array.isArray(a) && a.length === n) || !st.cash.every(Number.isFinite))
      return '棋局資料不對';
    return JSON.stringify(st).length > 32000 ? '棋局資料太大' : '';
  };
  globalThis.RoomRules = {
    rnd,
    dice,
    boardRoll,
    usedRoll,
    boardError,
    newTable,
    SECS,
    SEC,
    STALL,
    betLeft,
    betError,
    total,
    newRoom,
    addPerson,
    apply,
    used,
    members,
    member,
    boss,
    seated,
    cleanName,
    freeAvatar,
    person,
    MAX_PEOPLE,
  };
})();
