// 多人房間：連線、離線等待、加入和分享。帳目以伺服器為準，未送出的動作先存在手機
const NETKEY = 'lunarbox-net',
  OPKEY = 'lunarbox-op:';
const NET = {
  on: false,
  st: 'off',
  key: '',
  code: '',
  room: null,
  me: 0,
  online: [],
  guest: null,
  msg: '',
  undo: null,
  err: '',
  busy: 0,
  eggs: null,
  mp: null,
};
let ws = null,
  tries = 0,
  retry = 0,
  beat = 0,
  pong = 0,
  late = 0,
  sent = new Set();
const ROOMY = ['home', 'join', 'players', 'mahjong', 'settle', 'fish', 'dice', 'tally', 'liar', 'spy', 'poker'];
// 這部手機最近進過的房間，只存在手機，首頁可以一按返回
// 房號四位或六位。隨機的是四位
const CODE = /^(\d{4}|\d{6})$/;
const RECENT = 'lunarbox-rooms',
  recent = () => {
    try {
      return (JSON.parse(localStorage.getItem(RECENT)) || []).filter((x) => CODE.test(x.code) && Date.now() - x.at < 14 * 864e5);
    } catch {
      return [];
    }
  },
  // me：自己按離開時的名字和頭像，返回時不用再填
  recentSet = (code, on, me) => {
    const L = recent().filter((x) => x.code !== code);
    if (on) L.unshift({ code, at: Date.now(), ...(me && { me }) });
    try {
      localStorage.setItem(RECENT, JSON.stringify(L.slice(0, 4)));
    } catch {}
  };
const member = () => !!(NET.code && NET.room && NET.me);
// 在房間裡也可以去測試模式跟電腦玩，那時畫面當作不在房間，但仍然保持連線和原來的位置
const inRoom = () => !NET.test && member();
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
const netKeep = () => {
  try {
    localStorage.setItem(NETKEY, JSON.stringify({ key: NET.key, code: NET.code, room: NET.room, me: NET.me }));
  } catch {}
};
// 每個未送出的動作各存一格，兩個分頁同時開也不會互相蓋掉
const pending = (code = NET.code) => {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(OPKEY + code + ':')) out.push(JSON.parse(localStorage.getItem(k)));
    }
  } catch {}
  return out.sort((a, b) => a.at - b.at);
};
// 連線正常時，動作一瞬間就送到，不用提示。過了幾秒仍未送出才顯示
const SLOW = 3000,
  stuck = (L) => L.filter((x) => NET.st !== 'on' || Date.now() - x.at > SLOW);
const forget = (id, code = NET.code) => localStorage.removeItem(OPKEY + code + ':' + id);

/* ---------- 連線 ---------- */
const dial = (code) => new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/rooms/${code}/ws`);
function connect() {
  clearTimeout(retry);
  if (!NET.on || !CODE.test(NET.code)) return;
  if (ws) {
    ws.onclose = ws.onmessage = null;
    ws.close();
  }
  NET.st = 'wait';
  sent = new Set();
  const w = (ws = dial(NET.code));
  w.onopen = () => {
    w.send(JSON.stringify({ t: 'hello', key: NET.key }));
    pong = Date.now();
    clearInterval(beat);
    beat = setInterval(() => {
      if (Date.now() - pong > 25000) return drop();
      if (w.readyState === 1) w.send('ping');
    }, 10000);
  };
  w.onmessage = (e) => {
    pong = Date.now();
    if (e.data !== 'pong') hear(JSON.parse(e.data));
  };
  const drop = () => {
    if (ws !== w) return;
    clearInterval(beat);
    w.onclose = w.onmessage = null;
    w.close();
    ws = null;
    NET.st = 'wait';
    NET.busy = 0;
    retry = setTimeout(connect, Math.min(8000, 500 * 2 ** tries++));
    netDraw();
  };
  w.onclose = drop;
}
const wake = () => {
  if (NET.on && NET.code && NET.st !== 'on' && NET.st !== 'gone') {
    tries = 0;
    connect();
  }
};
addEventListener('online', wake);
// 自己按了「離開房間」：要告訴伺服器，其他人的名單才會即時少一個人。
// 按的時候沒有網絡，就記住房號，連線後（或者下次打開網頁）再通知
const BYEKEY = 'lunarbox-bye',
  byes = () => {
    try {
      return JSON.parse(localStorage.getItem(BYEKEY)) || [];
    } catch {
      return [];
    }
  },
  byeSet = (code, on) => {
    const L = byes().filter((x) => x !== code);
    if (on) L.push(code);
    try {
      localStorage.setItem(BYEKEY, JSON.stringify(L));
    } catch {}
  };
// w 是仍然連着這個房間的連線，沒有就另外開一條
function bye(code, w) {
  let told = 0,
    end = 0;
  const say = () => {
      told = 1;
      // 未送出的帳先送，最後才離開
      for (const { op, at } of pending(code)) w.send(JSON.stringify({ t: 'op', op, ago: Date.now() - at }));
      w.send(JSON.stringify({ t: 'op', op: { k: 'leave', id: newId() } }));
    },
    stop = (ok) => {
      if (end) return;
      end = 1;
      clearTimeout(tm);
      w.onclose = w.onmessage = w.onopen = null;
      w.close();
      if (ok) byeSet(code, 0);
      else setTimeout(() => byes().includes(code) && bye(code), 4000);
    },
    tm = setTimeout(stop, 8000);
  const old = w;
  w ||= dial(code);
  w.onclose = () => stop();
  w.onmessage = (e) => {
    if (e.data === 'pong') return;
    const m = JSON.parse(e.data);
    if (m.id) forget(m.id, code);
    if (['guest', 'gone', 'slow'].includes(m.t)) return stop(1);
    if (m.t !== 'room' || told) return;
    // 等待期間他又回到這個房間，就不用通知
    if (byes().includes(code)) say();
    else stop(1);
  };
  if (old) say();
  else w.onopen = () => w.send(JSON.stringify({ t: 'hello', key: NET.key }));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (NET.st === 'on' && ws?.readyState === 1) ws.send('ping');
  wake();
});
const flush = () => {
  if (NET.st !== 'on' || !member() || ws?.readyState !== 1) return;
  for (const { op, at } of pending())
    if (!sent.has(op.id)) {
      sent.add(op.id);
      ws.send(JSON.stringify({ t: 'op', op, ago: Date.now() - at }));
    }
};
function hear(m) {
  if (m.t === 'fx') return rx.hear(m); // 即時表情，見 js/react.js
  if (m.t === 'go') {
    if (inRoom() && m.by !== NET.me && NAME[m.g] && m.g !== cur()) {
      NET.go = { g: m.g, by: m.by, at: Date.now() };
      snd('turn');
      netDraw();
    }
    return;
  }
  if (m.t === 'room') {
    const had = NET.room && NET.me === m.me && NET.room.code === m.room.code ? new Set(NET.room.tx.map((x) => x.id)) : null,
      first = !member(),
      live = NET.st === 'on';
    NET.st = 'on';
    tries = 0;
    NET.busy = 0;
    NET.err = '';
    NET.want = null;
    const old = had && live && NET.room.tb,
      mj0 = had && live ? NET.room.mj || null : undefined;
    Object.assign(NET, {
      room: m.room,
      me: m.me,
      online: m.on,
      guest: null,
      eggs: m.eggs,
      hand: m.hand,
      card: m.card,
      hole: m.hole,
      mp: m.mp || null,
      skew: m.now ? m.now - Date.now() : 0,
    });
    clockTake(m);
    netKeep();
    if (first || !live) recentSet(NET.code, 1);
    if (!NET.test && mj0 !== undefined) mjHear(mj0, m.room.mj);
    // 收檔或清空之後，局數由頭計過
    for (const g of ['fish', 'dice']) if (!m.room.tb?.[g].last) TB.seen[g] = 0;
    if (NET.test) return flush(); // 正在跟電腦玩，不要換走畫面。離開測試時會重新取房間的資料
    // 剛連線：不補播動畫。離線時自己有下注的那一局，就直接顯示結果
    if (!old)
      for (const g of ['fish', 'dice']) {
        const L = m.room.tb?.[g].last;
        TB.seen[g] = L ? L.n - (had && L.n > TB.seen[g] && m.me in L.w ? 1 : 0) : 0;
      }
    const g = cur();
    if (old && m.room.tb && TB.seen[g] !== undefined) {
      const T = m.room.tb[g];
      if (T.last && T.last.n !== old[g].last?.n) return rolled(g);
      if (T.demo && T.demo.i !== old[g].demo?.i) return tried(g);
    }
    if (g === 'board') bdHear(m, live);
    if (had && m.room.tx.some((x) => !had.has(x.id) && !x.x && x.by !== m.me && x.t === m.me)) snd('coin');
    if (first && cur() === 'join') location.hash = 'home';
    flush();
  } else if (/^bd/.test(m.t)) {
    const old = NET.eggs;
    if (m.eggs) NET.eggs = m.eggs;
    if (m.lk && NET.room) NET.room.lk = m.lk;
    clockTake(m);
    if (!inRoom()) return;
    bdHear(m);
    nowPaint();
    // 自己開局或完場時，彩蛋的數目由伺服器回覆才知道
    if (m.t === 'bdok' && BD.on && !anim && (old?.all !== NET.eggs?.all || old?.open.length !== NET.eggs?.open.length)) draw();
    return;
  } else if (m.t === 'guest') {
    if (member())
      NET.err = recent().some((x) => x.code === NET.code && x.me)
        ? '你已經離開這個房間。想繼續玩，再加入一次就可以。'
        : (NET.room.wipe || 0) === m.wipe
          ? '你已經被移出這個房間。輸入原來的名字再加入，就會接回之前的帳目。'
          : '開房的人清空了這個房間，紀錄和名單都重新開始。想繼續玩，再加入一次就可以。';
    NET.st = 'on';
    tries = 0;
    Object.assign(NET, { room: null, me: 0, online: m.on, guest: m.people, mp: null });
    netKeep();
    S.jmode = 'join';
    if (NET.want) {
      const w = NET.want;
      NET.want = null;
      ws.send(JSON.stringify(w));
    } else if (cur() !== 'join') location.hash = 'join';
  } else if (m.t === 'ok') {
    forget(m.id);
    // 新狀態比確認先到，那時畫面仍把自己的動作當作等待送出，所以再畫一次
    if (busy) return;
  } else if (m.t === 'no') {
    const mj = m.id && pending().some(({ op }) => op.id === m.id && op.k === 'mj'),
      mp = m.id && pending().some(({ op }) => op.id === m.id && op.k === 'mp'),
      lr = m.id && pending().some(({ op }) => op.id === m.id && op.k === 'lr'),
      sp = m.id && pending().some(({ op }) => op.id === m.id && op.k === 'sp'),
      pk = m.id && pending().some(({ op }) => op.id === m.id && op.k === 'pk');
    if (m.id) forget(m.id);
    NET.busy = 0;
    if (inRoom() && TB.seen[cur()] !== undefined) TB.msg[cur()] = m.msg;
    else if (inRoom() && mj) MJ.err = m.msg;
    else if (inRoom() && mp) MJP.err = m.msg;
    else if (inRoom() && lr) LI.err = m.msg;
    else if (inRoom() && sp) SY.err = m.msg;
    else if (inRoom() && pk) Object.assign(PK, { err: m.msg, wait: -1 });
    else if (inRoom()) {
      NET.msg = '未能記下：' + m.msg;
      NET.undo = null;
    } else NET.err = m.msg;
  } else if (m.t === 'slow') {
    // 這個網絡短時間內試錯房號太多次，見 server/worker.js 的 missed()
    quit();
    S.jmode = 'join';
    NET.err = '試錯房號太多次，請等十分鐘再試。';
    location.hash = 'join';
  } else if (m.t === 'gone' || m.t === 'full') {
    ws.onclose = null;
    clearInterval(beat);
    NET.busy = 0;
    if (m.t === 'full') {
      NET.err = '這個房間連線太多，請稍後再試。';
      retry = setTimeout(connect, 8000);
    } else {
      NET.st = 'gone';
      recentSet(NET.code, 0);
      if (!member()) {
        NET.err = `找不到房間 ${NET.code}。請檢查房號，或者房間已經過期。`;
        NET.code = '';
        netKeep();
      }
    }
  }
  address();
  netDraw();
}
// 有人正在打字或選人時先等一等，不要打斷他
function netDraw() {
  if (busy || (cur() === 'board' ? anim : !ROOMY.includes(cur()))) return;
  const a = document.activeElement;
  if (a && (a.dataset?.n || a.tagName === 'SELECT' || a.dataset?.den || a.id === 'cap')) {
    late = 1;
    return;
  }
  late = 0;
  draw();
}
document.addEventListener('focusout', () => setTimeout(() => late && netDraw(), 60));
function send(op) {
  op.id = newId();
  try {
    localStorage.setItem(OPKEY + NET.code + ':' + op.id, JSON.stringify({ op, at: Date.now() }));
  } catch {
    NET.msg = '這部裝置的儲存空間滿了，未能記下。';
    return '';
  }
  flush();
  setTimeout(() => pending().some((x) => x.op.id === op.id) && netDraw(), SLOW + 100);
  return op.id;
}

/* ---------- 把房間資料換成畫面用的格式 ---------- */
// 畫面上 0 號永遠是自己。未送出的動作先在手機上預先計算，並標明等待送出
function look() {
  const wait = pending(),
    room = JSON.parse(JSON.stringify(NET.room)),
    mine = new Set();
  for (const { op, at } of wait) {
    if (op.k === 'tx') {
      if (room.tx.some((x) => x.id === op.id)) continue;
      if (stuck([{ at }]).length) mine.add(op.id);
    }
    RoomRules.apply(room, op, NET.me, at, { pay: Pay });
  }
  // 自己排第一，已離開的人排最後。已離開而沒有任何數目的就不用顯示
  const has = (id) =>
      room.tx.some((x) => !x.x && (x.t === id || x.f.includes(id))) ||
      (room.tb && id in room.tb.buy) ||
      PokerRules.used(room.pk, id) ||
      (room.mp && MjPlayRules.used(room.mp, id)) ||
      DueRules.used(room, id) ||
      !!(room.mj && [...room.mj.p, ...(room.mj.last?.ws || [])].includes(id)),
    people = room.people
      .filter((p) => !p.out || has(p.id))
      .sort((a, b) => (b.id === NET.me) - (a.id === NET.me) || (a.out || 0) - (b.out || 0)),
    ix = new Map(people.map((p, i) => [p.id, i]));
  const tx = room.tx
    .filter((x) => !x.x)
    .map((x) => ({
      id: x.id,
      f: x.f.map((i) => ix.get(i)),
      t: ix.get(x.t),
      v: x.v,
      z: x.z,
      vs: x.vs,
      at: x.at,
      by: ix.get(x.by),
      pend: mine.has(x.id),
    }));
  return {
    people,
    act: people.filter((p) => !p.out),
    tx,
    wait: stuck(wait).length,
    due: dueView(DueRules.view(room), (id) => ix.get(id)),
    mj: room.mj,
    tb: room.tb || RoomRules.newTable(),
    lr: room.lr,
    sp: room.sp,
    pk: room.pk,
    mp: room.mp,
  };
}
// 顏色按成員名單的次序，不按「自己排第一」的次序，所以每部手機一樣
const colours = (ids) => {
  const all = ids ? NET.room.people.map((p) => p.id) : [];
  COL.splice(0, COL.length, ...(ids ? ids.map((id) => COL0[Math.max(0, all.indexOf(id)) % COL0.length]) : COL0));
};
function withRoom(fn) {
  const L = look(),
    own = {},
    ix = new Map(L.people.map((p, i) => [p.id, i]));
  colours(L.people.map((p) => p.id));
  const v = {
    names: L.people.map((p) => p.name + (p.out ? '（已離開）' : '')),
    out: L.people.map((p) => !!p.out),
    av: L.people.map((p) => p.av),
    tx: L.tx,
    msg: NET.msg,
    gone: NET.undo,
    mj: L.mj && mjView(L.mj, ix),
    mjid: L.people.map((p) => p.id),
    ...tableView(L, ix),
  };
  for (const k in v) own[k] = S[k];
  if (S.from >= L.act.length) S.from = 0;
  if (S.to >= L.act.length) S.to = -1;
  Object.assign(S, v);
  try {
    return fn(L);
  } finally {
    Object.assign(S, own);
    colours();
  }
}
// 麻將座位：人員編號換成畫面上的次序
const mjView = (M, ix) => {
  const at = (id) => ix.get(id) ?? null;
  return { ...M, p: M.p.map(at), win: (M.win || []).map(([i, n]) => [at(i), n]), last: M.last?.ws ? { ws: M.last.ws.map(at) } : null };
};
// 把房間的賭枱換成 table.js 用的格式。TB 是只屬於這部手機的東西：看過哪一局的結果、收回的次序、未儲存的設定
const TB = { seen: { fish: 0, dice: 0 }, st: { fish: [], dice: [] }, last: {}, msg: {}, bank: 0, rule: null, sure: 0 };
function tableView({ people, tb }, ix) {
  // 換了莊家：之前做閒家時的下注提示不再適用
  if (TB.bank !== tb.bank) {
    TB.bank = tb.bank;
    TB.msg = {};
  }
  const at = (o) => people.map((p) => (o && o[p.id]) || null),
    v = {
      on: people.map((p) => NET.st === 'on' && NET.online.includes(p.id)),
      buy: people.map((p) => tb.buy[p.id] ?? null),
      chips: people.map((p) => tb.chips[p.id] || 0),
      bank: ix.get(tb.bank) ?? -1,
      den: TB.rule ? TB.rule.den : tb.den,
      cap: TB.rule ? TB.rule.cap : tb.cap,
      bsec: (TB.rule ? TB.rule.sec : tb.sec) ?? RoomRules.SEC,
    };
  for (const g of ['fish', 'dice']) {
    const G = tb[g],
      L = G.last,
      done = L && L.n > TB.seen[g] ? 1 : 0,
      o = at(done ? L.b : G.b);
    v[g] = {
      b: o[0] || {},
      o: [null, ...o.slice(1)],
      st: TB.st[g],
      last: TB.last[g] || null,
      r: L ? L.r : [1, 2, 3],
      w: people.map((p) => (L && L.w[p.id]) || 0),
      in: done ? NET.me in L.w : false, // 這一局自己有下注或者做莊。結果未收起就換莊，也照當時的身份寫
      done,
      msg: TB.msg[g] || '',
      hist: G.hist || [],
      n: G.n,
      open: ix.get(G.open) ?? -2,
      t0: Object.keys(G.b).length ? G.t0 || 0 : 0,
      s: G.s,
      demo: G.demo,
      old: L?.r,
    };
  }
  return v;
}
// 這張枱第幾次搖骰：試搖和開骰一起數，每次剛好加一
const castNo = (g, demo = 0) => NET.room.tb[g][demo ? 'demo' : 'last'].n + (NET.room.tb[g].demo?.i || 0) - demo;
// 有新結果：在每部手機播擲骰，播完才顯示輸贏
function rolled(g) {
  busy = 1;
  document.getElementById('intro')?.close();
  app.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const { r, w, b, bank, n, pw } = NET.room.tb[g].last,
    me = w[NET.me] || 0,
    name = RoomRules.person(NET.room, bank)?.name || '';
  if (b[NET.me]) TB.last[g] = b[NET.me];
  TB.seen[g] = n - 1;
  TB.st[g] = [];
  TB.msg[g] = '';
  showRoll(r, g, shook(name, pw, '開骰'), told(g, r, me, NET.me in w, b[NET.me]), 1, pw, undefined, castNo(g)).then(() => {
    busy = 0;
    flush();
    draw();
  });
}
// 莊家試搖：每部手機都見到，不計輸贏
function tried(g) {
  const { r, by, pw } = NET.room.tb[g].demo;
  busy = 1;
  document.getElementById('intro')?.close();
  app.querySelectorAll('button').forEach((b) => (b.disabled = true));
  showRoll(
    r,
    g,
    shook(RoomRules.person(NET.room, by)?.name || '', pw, '試搖'),
    tolddemo(g, r, by === NET.me),
    1,
    pw,
    undefined,
    castNo(g, 1),
  ).then(() => {
    busy = 0;
    flush();
    draw();
  });
}
// invite：首頁在手機上，轉盤下面才是房間卡片，所以頂部有一個掣直接去到 QR code
const netBar = (invite) => {
  const n = stuck(pending()).length;
  if (NET.st === 'on')
    return `<div class="net on" role="status"><i></i><b>已連線</b><span>房號 ${NET.code}，${NET.online.length} 人在線${n ? `，正在送出 ${n} 項` : ''}</span>${invite ? '<button data-a="invite">邀請親友</button>' : ''}</div>`;
  if (NET.st === 'gone')
    return `<div class="net off" role="status"><i></i><b>房間已過期</b><span>這部手機仍然看得到最後的帳目，請先抄低${n ? `。有 ${n} 項沒有送出` : ''}。</span></div>`;
  return `<div class="net off" role="status"><i></i><b>未連線，正在重試</b><span>${n ? `${n} 項等待送出，連線後會自動補回` : '可以照常記帳，連線後會自動送出'}。</span></div>`;
};
const link = () => `${location.origin}${location.pathname}?r=${NET.code}`;
// 網址一直帶住房號：在 WeChat 按右上角「…」傳給朋友，對方打開就是同一個房間
const address = () => {
  const want = location.pathname + (NET.code ? '?r=' + NET.code : '') + location.hash;
  if (want !== location.pathname + location.search + location.hash) history.replaceState(null, '', want);
};
const WECHAT = /MicroMessenger/i.test(navigator.userAgent);
// WeChat 和舊瀏覽器未必有新的複製功能，用舊方法補上
const copyText = async (t) => {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {}
  const e = document.createElement('textarea');
  e.value = t;
  e.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
  document.body.append(e);
  e.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {}
  e.remove();
  return ok;
};
const qr = () => {
  const q = qrcode(0, 'M');
  q.addData(link());
  q.make();
  // 要用圖片，不用 SVG：WeChat 和 iPhone 才可以長按識別或儲存
  return `<img src="${q.createDataURL(8, 16)}" alt="加入房間的 QR code" decoding="sync">`;
};
const dot = (id) => {
  const on = NET.st === 'on' && NET.online.includes(id);
  return `<small class="${on ? 'live' : 'away'}">${on ? '在線' : '離線'}</small>`;
};

/* ---------- 畫面 ---------- */
const RV = {
  home: (
    L,
  ) => `<div class="brand"><img src="logo.webp" width="400" height="507" alt=""><div><h1>LunarBox</h1><p>選一格開始玩</p></div></div><div class="home-bar">${muteB('home')}</div>${netBar(1)}${goBar()}${nowBar()}${dueBar(L.due)}${BOX()}
<section class="card rm"><div class="row"><div class="x"><h2 style="margin:0">房號</h2><b class="d code">${NET.code}</b><p class="sm" style="margin:0">用 WeChat 或相機掃 QR code，或者輸入房號就可以加入。</p></div><div class="qrs">${qr()}</div></div>
<div class="row" style="margin:12px 0"><button class="go x" data-a="share">把連結傳給親友</button><button data-a="copycode" aria-label="複製房號 ${NET.code}">複製房號</button></div><p class="sm" id="cm" role="status"></p>
<h3>房裡有 ${L.act.length} 人</h3><div class="ps">${L.act.map((p, i) => `<div>${av(i)}<span>${E(p.name)}${i ? '' : '（你）'}<br>${dot(p.id)}</span></div>`).join('')}</div>
<div class="row rm-acts"><button class="x" data-a="goask">叫大家轉場</button><a class="b x" href="#players">成員和頭像</a><button class="x" data-a="leave">${S.sure === 'leave' ? '再按一次離開' : '離開房間'}</button></div></section>${dueLink(L.due)}${luckB()}${soloB()}
<p class="foot"><a class="b ghost" href="#rules">規則和使用須知</a> ${themeB()}${langB()}</p>`,
  players: (L) => {
    const host = NET.st === 'on' ? RoomRules.boss(NET.room, NET.online) : 0,
      first = L.act.find((p) => p.id === host),
      maker = RoomRules.members(NET.room)[0];
    return `${head('房間成員')}${netBar()}<section class="card">${L.act
      .map((p, i) => {
        return `<div class="row" style="margin-bottom:10px"><button class="fpb" data-a="fp" data-i="${i}" aria-expanded="${S.fp === i}" aria-label="更換 ${E(p.name)} 的頭像">${av(i)}<small>換</small></button><input class="x" id="n${i}" data-n="${p.id}" maxlength="6" aria-label="${i ? E(p.name) : '你'}的名字" value="${E(p.name)}">${i ? dot(p.id) : '<small>你</small>'}${i && host === NET.me ? `<button data-a="del" data-i="${i}" class="${S.sure === 'rm' + p.id ? 'go' : ''}" aria-label="移除 ${E(p.name)}">${S.sure === 'rm' + p.id ? '再按一次' : '移除'}</button>` : ''}</div>${S.fp === i ? avPick(i, S.av[i]) : ''}`;
      })
      .join(
        '',
      )}<p role="status">${E(NET.msg)}</p><p class="sm">有人沒有手機，可以按「加一位」代他加入。之後他打開連結，點自己的名字就可以認回。</p><p class="sm">${
      host === NET.me
        ? `${maker.id === NET.me ? '' : `${E(maker.name)}開房但離線了，現在由你代為管理。`}離線或者卡住的人，可以按「移除」。他的麻將帳和本金會保留，結算照樣計算；行大運的舖位會放回市場，遊戲繼續。他用原來的名字再加入，就會接回舊帳。`
        : first
          ? `要移除離線的人，請找${E(first.name)}。${first.id === maker.id ? '只有開房的人可以移除。' : `${E(maker.name)}開房但離線了，現在由${E(first.name)}代為管理。`}`
          : ''
    }</p><button class="go" data-a="add" ${L.act.length >= RoomRules.MAX_PEOPLE ? 'disabled' : ''}>加一位</button></section>${
      maker.id === NET.me
        ? `<section class="card"><h2>清空房間</h2><p class="sm">清走所有遊戲、紀錄和其他人，用同一個房號重新開始。</p><button class="dng" data-a="wipeask" style="width:100%" ${NET.st === 'on' ? '' : 'disabled'}>清空房間…</button></section>`
        : ''
    }`;
  },
  mahjong: () => V.mahjong().replace('</header>', '</header>' + netBar()),
  fish: (L) => tablePage('fish', '魚蝦蟹', L),
  dice: (L) => tablePage('dice', '賭大小', L),
  tally: (L) => duePage(L.due, 1).replace('</header>', '</header>' + netBar()) + luckB(),
  settle: (L) =>
    duePage(L.due).replace(
      '</header>',
      '</header>' + netBar() + (L.wait ? '<p class="on-red"><b>有紀錄未送出，其他人看到的數目可能不同。</b></p>' : ''),
    ),
};
const LV0 = {
  home: () =>
    V.home()
      .replace(/<section class="card">[\s\S]*?<\/section>/, soloB() + roomCard())
      .replace(/<p class="on-red">[\s\S]*?<\/p>/, '')
      .replace('規則與賠率', '規則和使用須知'),
  join() {
    const make = S.jmode === 'new',
      g = NET.guest,
      own = [S.names, S.av];
    S.names = (g || []).map((p) => p.name || '有人');
    S.av = (g || []).map((p) => p.av);
    const pick = S.jav >= 0 && !S.av.includes(S.jav) ? S.jav : freeAv(),
      faces = avPick(-1, pick);
    [S.names, S.av] = own;
    const back = (g || []).filter((p) => !NET.online.includes(p.id));
    return `${head(make ? '開新房間' : '加入房間')}<section class="card">${make ? '' : `<label for="jc"><b>房號（4 個或者 6 個數字）</b></label><input id="jc" class="amt" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="0000" value="${E(S.jc || NET.code)}">`}${
      make
        ? `<label for="rc"><b>房號（可以自己選）</b></label><input id="rc" class="amt" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="隨機" value="${E(S.rc || '')}"><p class="sm">想要易記的號碼，例如 8888 或者 888888，就填四個或者六個數字。不填就由系統隨機選。知道房號的人都可以加入，太易猜的號碼可能有陌生人撞入。</p>`
        : ''
    }
${NET.err ? `<p class="hint win" role="alert">${E(NET.err)}</p>` : ''}${
      !make && NET.code && !g ? '<p role="status">正在找房間…</p>' : ''
    }${back.length ? `<h3>名單裡已經有你？點自己的名字</h3><div class="row wrap" style="margin-bottom:14px">${back.map((p) => `<button data-a="claim" data-i="${p.id}"><span class="av" style="border-color:#c9302b">${avp(p.av)}</span>${E(p.name)}</button>`).join('')}</div>` : ''}
${make || g ? `<label for="jn"><b>你的名字</b></label><input id="jn" autocomplete="off" maxlength="6" placeholder="例如：Steven" value="${E(S.me)}"><h3>選一個頭像</h3>${faces}<button class="go" data-a="enter" ${NET.busy ? 'disabled' : ''}>${NET.busy ? '請等一等…' : make ? '開房' : '加入'}</button><p class="sm" style="margin:12px 0 0">請用暱稱。只供親友私下娛樂，網頁只記數，不處理付款。<a href="#rules">使用須知</a></p>` : ''}</section><p class="foot">${langB()}</p>`;
  },
};
// 測試模式：對手由電腦代替。只有自己按「跟電腦試玩」才會進入，回到首頁就結束，真房間不會有電腦
const SOLO = ['mahjong', 'settle', 'fish', 'dice', 'tally', 'board', 'liar', 'spy', 'poker'];
const testBar = () =>
  `<div class="net off tst"><b>測試模式</b><span>對手全部是電腦，不會記入任何房間。${member() ? `你在房間 ${NET.code} 的位置仍然保留。` : ''}</span><button data-a="testoff">離開測試</button></div>`;
const soloB = () => '<button class="solo" data-a="solo"><b>跟電腦試玩</b><small>一個人都玩到，不用開房</small></button>';
const SOLOS = [
  ['fish', '魚蝦蟹', '電腦會落注，你可以做莊或者做閒'],
  ['dice', '賭大小', '電腦會落注，你可以做莊或者做閒'],
  ['liar', '大話骰', '同三個電腦玩家鬥叫數，睇下邊個車大炮'],
  ['spy', '誰是臥底', '同三個電腦玩家試一局，佢哋會用文字形容'],
  ['poker', '德州撲克', '同三個電腦玩家鬥牌，有牌型大細表睇住嚟玩'],
  ['board', '行大運', '同三個電腦玩家行棋、買舖、起樓'],
  ['luck', '今晚財神', '睇排名、揭曉同埋張圖，可以用示範資料'],
];
function soloOpen() {
  openPop(
    'solo',
    '跟電腦試玩',
    `<h2>跟電腦試玩</h2><p>揀一個遊戲。對手全部是電腦，輸贏不會記入房間。</p>${SOLOS.map(([k, n, d]) => `<button class="snr" data-v="${k}"><span class="x"><b>${n}</b><small>${d}</small></span><i>開始</i></button>`).join('')}<button class="go" data-v="x">返回</button>`,
    {
      openOnly: 1,
      onPick: (k) => {
        if (!SOLOS.some((x) => x[0] === k)) return;
        NET.test = 1;
        if (k === 'board') oldCheck();
        location.hash = k;
      },
    },
  );
}
addEventListener('hashchange', () => document.getElementById('solo')?.close());
// 叫大家轉場：房內任何人可以一鍵發邀請，其他手機見到橫幅按一下就一齊過去
const GOGAMES = [
  ['mahjong', '麻雀開枱', '計番記帳、定風位'],
  ['fish', '魚蝦蟹', '莊家搖骰、大家買格'],
  ['dice', '賭大小', '大細、點數、圍骰'],
  ['liar', '大話骰', '輪流叫數、睇邊個車大炮'],
  ['spy', '誰是臥底', '派詞形容、投票捉臥底'],
  ['poker', '德州撲克', '底牌公共牌、無上限加注'],
  ['board', '行大運', '港澳街坊大富翁'],
];
function goBar() {
  const g = NET.go;
  if (!inRoom() || !g || Date.now() - g.at > 45000 || g.g === cur()) {
    if (g && (g.g === cur() || Date.now() - g.at > 45000)) NET.go = null;
    return '';
  }
  const who = RoomRules.person(NET.room, g.by);
  if (!who) return '';
  return `<div class="gobar" role="status"><span>${E(who.name)}叫大家一齊玩「${NAME[g.g]}」</span><a class="b go" href="#${g.g}" data-a="gohide">一齊過去</a><button data-a="gohide" aria-label="關閉">✕</button></div>`;
}
function goOpen() {
  if (!inRoom()) return;
  openPop(
    'god',
    '叫大家轉場',
    `<h2>叫大家轉場</h2><p>揀一個遊戲，房裡全部人嘅手機都會見到邀請掣，按一下就一齊過去。</p>${GOGAMES.map(([k, n, d]) => `<button class="snr" data-v="${k}"><span class="x"><b>${n}</b><small>${d}</small></span><i>出發</i></button>`).join('')}<button class="go" data-v="x">取消</button>`,
    {
      openOnly: 1,
      onPick: (k) => {
        if (!GOGAMES.some((x) => x[0] === k)) return;
        if (NET.st === 'on' && ws?.readyState === 1) ws.send(JSON.stringify({ t: 'go', g: k }));
        NET.go = null;
        location.hash = k;
      },
    },
  );
}
addEventListener('hashchange', () => document.getElementById('god')?.close());
const roomWho = (id, fb) => {
  const k = NET.room.people.findIndex((x) => x.id === id);
  return { ...(NET.room.people[k] || fb), col: COL0[Math.max(0, k) % COL0.length] };
};
// 離開遊戲頁就結束測試。原本在房間的人，重新取一次房間的最新資料
function testEnd() {
  if (!NET.test || [...SOLO, 'players', 'rules', 'luck'].includes(cur())) return;
  NET.test = 0;
  if (member()) connect();
}
const NAME = {
  mahjong: '麻雀開枱',
  settle: '全晚總結算',
  fish: '魚蝦蟹',
  dice: '賭大小',
  tally: '全晚總結算',
  board: '行大運',
  liar: '大話骰',
  spy: '誰是臥底',
  poker: '德州撲克',
};
const recentB = () => {
  const L = recent();
  return L.length
    ? `<h3>最近的房間</h3><div class="row wrap">${L.map((x) => `<button data-a="jback" data-i="${x.code}">返回 <b class="num">${x.code}</b></button>`).join('')}</div>`
    : '';
};
// 清空之前列明會清走什麼，只問一次
function wipeOpen() {
  if (document.querySelector('dialog')) return;
  const L = look(),
    st = NET.room.bd?.st,
    others = L.act.slice(1).map((p) => p.name),
    owe = L.due.edges.length;
  openPop(
    'wipe',
    '清空房間',
    `<h2>清空房間 ${NET.code}？</h2>${owe ? `<p class="hint win" role="alert"><b>還有 ${owe} 筆未付。</b>清空之後就找不回。</p><button class="go" data-v="s">先去總結算</button>` : ''}<p>以下全部會清走，不能復原：</p><ul>${[
      `麻將紀錄：${L.tx.length} 項${L.mj ? '，和座位、場風' : ''}`,
      `直接打麻雀：${L.mp?.handsCount ? `${L.mp.handsCount} 局` : L.mp?.ph && L.mp.ph !== 'idle' ? '進行中' : '沒有紀錄'}`,
      `魚蝦蟹和賭大小：${Object.keys(L.tb.buy).length} 人的本金和輸贏`,
      `行大運：${st ? (st.ph === 'over' ? '已完場的一盤' : '正在玩的一盤') : '沒有棋局'}和藏起的彩蛋`,
      `大話骰：${L.lr?.n ? `${L.lr.n} 鋪的輸贏` : '沒有紀錄'}`,
      `誰是臥底：${L.sp?.n ? `${L.sp.n} 局的紀錄` : '沒有紀錄'}`,
      `德州撲克：${Object.keys(L.pk?.buy || {}).length} 人的本金和輸贏`,
      `今晚財神：${LuckRules.total(NET.room).length} 人的分數`,
      `其他成員：${others.length ? others.map(E).join('、') : '沒有'}`,
    ]
      .map((x) => `<li>${x}</li>`)
      .join(
        '',
      )}</ul><p>房號不變，你會留在房間。其他人要再加入一次。</p><button class="${owe ? '' : 'go'}" style="width:100%" data-v="y">全部清空</button><button data-v="x" style="width:100%;margin-top:10px">取消</button>`,
    {
      onPick: (k) => {
        if (k === 's') location.hash = 'settle';
        if (k !== 'y') return;
        send({ k: 'reset' });
        TB.last = {};
        TB.rule = null;
        Object.assign(TB, { st: { fish: [], dice: [] }, msg: {} });
        note1('房間已清空');
        draw();
      },
    },
  );
}
const roomCard = () =>
  `<section class="card"><h2>和親友一起玩</h2><p>開一個房間，大家用自己的手機加入。不用下載，也不用註冊。</p><div class="row wrap"><button class="go x" data-a="jnew">開新房間</button><button class="x" data-a="jold">輸入房號加入</button></div>${recentB()}${NET.err ? `<p class="hint win" role="status">${E(NET.err)}</p>` : ''}</section>`;
const gate = (h) =>
  `${head(NAME[h])}${roomCard()}<p class="on-red">${NAME[h]}要先開房，或者加入親友的房間。</p><button class="solo" data-a="teston"><b>跟電腦試玩</b><small>一個人都玩到，不用開房</small></button>`;
const page = (h) => {
  if (NET.boot && h !== 'rules')
    return `${h === 'home' ? '' : head(NAME[h] || 'LunarBox')}<section class="card"><p role="status">連線中…</p></section>`;
  if (!NET.on) return V[h]();
  if (!inRoom() && SOLO.includes(h)) {
    if (!NET.test) return gate(h);
    if (h === 'board' && S.board && S.board.ph !== 'pick') return luckEnd(V[h]());
    return V[h]().replace('</header>', '</header>' + testBar()) + (h === 'tally' ? luckB() : '');
  }
  if (inRoom() && h === 'board') return bdPage();
  if (!ROOMY.includes(h)) return V[h]();
  if (inRoom() && RV[h]) return withRoom((L) => RV[h](L));
  return LV0[h] ? LV0[h]() : V[h]();
};

/* ---------- 房間內的按鈕 ---------- */
const note1 = (msg, undo = null) => {
  NET.msg = msg;
  NET.undo = undo;
};
const roomLog = (from, vs) => {
  const v = +S.amt,
    L = look(),
    ids = L.people.map((p) => p.id);
  if ((!v && !vs) || S.to < 0) return;
  const id = send({
    k: 'tx',
    f: from.map((i) => ids[i]),
    t: ids[S.to],
    v: vs ? vs[0] : v,
    ...(S.zm ? { z: 1 } : {}),
    ...(vs ? { vs } : {}),
    ok: S.dup,
  });
  if (!id) return;
  note1(
    `${NET.st === 'on' ? '已記下' : '已存在手機，等待送出'}：${S.zm ? `${L.people[S.to].name}自摸，${vs ? `共收 ${f(sum(vs))}` : `每人給 ${f(v)}`}` : `${L.people[from[0]].name}給${L.people[S.to].name} ${f(v)}`}`,
    { tx: [id] },
  );
  payReset();
};
const goRoom = (code) => {
  // 之前自己離開的房間：用原來的名字直接加入，不用再填一次
  const was = recent().find((x) => x.code === code)?.me;
  byeSet(code, 0);
  Object.assign(NET, { code, room: null, me: 0, eggs: null, guest: null, err: '', msg: '', undo: null, st: 'wait', mp: null });
  NET.want = was ? { t: 'join', ...was } : null;
  S.from = 0;
  S.to = -1;
  S.fp = -1;
  netKeep();
  tries = 0;
  connect();
};
// 要按兩次的按鈕：第一次回傳 false，四秒內再按才是 true
const sure2 = (k) => {
  if (S.sure === k) {
    S.sure = 0;
    return true;
  }
  S.sure = k;
  setTimeout(() => {
    if (S.sure === k) {
      S.sure = 0;
      netDraw();
    }
  }, 4000);
  return false;
};
// 改自己的注：先在手機用同一份規則檢查，再把整份注送出
function betting(g, fn) {
  const { tb } = look();
  if (RoomRules.betLeft(tb[g], Date.now() + (NET.skew || 0)) <= 0) return void (TB.msg[g] = '');
  const b = { ...tb[g].b[NET.me] },
    st = TB.st[g].slice(),
    why = fn(b, st) || (RoomRules.total(b) ? RoomRules.betError({ tb }, NET.me, g, b, Pay) : '');
  TB.msg[g] = why;
  if (why) return;
  TB.st[g] = st;
  send({ k: 'bet', g, n: tb[g].n, b });
  return 1;
}
const RA = {
  give: () => withRoom(payPlan)?.(roomLog),
  drop(d) {
    const L = look(),
      x = L.tx[+d.i];
    if (!x) return;
    const id = send({ k: 'del', tx: [x.id] });
    note1(
      `已刪除：${x.z ? `${L.people[x.t].name}自摸` : `${x.f.map((i) => L.people[i].name).join('、')}給${L.people[x.t].name} ${f(x.v)}`}`,
      { op: id },
    );
    S.to = -1;
    scrollTo(0, 0);
  },
  undo() {
    const u = NET.undo;
    if (u?.tx) send({ k: 'del', tx: u.tx });
    else if (u?.op) send({ k: 'restore', op: u.op });
    note1('已復原');
  },
  clear() {
    if (!sure2('clear')) return;
    const id = send({ k: 'del', tx: look().tx.map((x) => x.id), all: 1 });
    note1(`已清空紀錄${look().due.edges.length ? '，未付的錢留在總結算' : '，房內每部手機都會清空'}`, { op: id });
    S.to = -1;
    scrollTo(0, 0);
  },
  add() {
    const names = look().people.map((p) => p.name);
    let n = '新朋友';
    for (let i = 2; names.includes(n); i++) n = '新朋友' + i;
    note1('');
    send({ k: 'add', name: n });
  },
  del(d) {
    const p = look().people[+d.i];
    note1('');
    if (!sure2('rm' + p.id)) {
      const v = look().due.all[+d.i];
      if (v) note1(zh`${p.name}還有 ${f(v)} 未結算。移除之後，總結算仍然會計。`);
      return;
    }
    if (!send({ k: 'rm', who: p.id })) return;
    note1(`已移除${p.name}`);
    S.fp = -1;
    S.from = 0;
    S.to = -1;
  },
  wipeask() {
    wipeOpen();
    return 1;
  },
  goask() {
    goOpen();
    return 1;
  },
  gohide() {
    NET.go = null;
  },
  face(d) {
    note1('');
    send({ k: 'edit', who: look().people[+d.w].id, av: +d.i });
    S.fp = -1;
  },
  // 賭枱
  buyin() {
    const v = +S.bamt;
    if (!v) return;
    S.bamt = '';
    S.adding = 0;
    send({ k: 'buyin', v });
  },
  topup: () => RA.buyin(),
  bankers() {
    const T = look().tb;
    S.pick = !S.pick;
    if (S.pick) TB.rule = { den: [...T.den], cap: T.cap, sec: T.sec ?? RoomRules.SEC };
    else {
      const R = TB.rule;
      TB.rule = null;
      if (R && (R.cap !== T.cap || R.sec !== (T.sec ?? RoomRules.SEC) || R.den.some((x, i) => x !== T.den[i])))
        send({ k: 'rule', den: R.den, cap: R.cap, sec: R.sec });
    }
  },
  bsec(d) {
    TB.rule.sec = +d.i;
  },
  bank(d) {
    send({ k: 'bank', who: look().people[+d.i].id });
  },
  put: (d) =>
    betting(d.g, (b, st) => {
      if (!S.chip) return '先選金額，再點格子下注';
      b[d.i] = (b[d.i] || 0) + S.chip;
      st.push([d.i, S.chip]);
    }),
  back: (d) => betting(d.g, backBet),
  follow(d) {
    const L = look();
    if (betting(d.g, (b, st) => followBet(b, st, L.tb[d.g].b[L.people[+d.i]?.id], S.chip))) TB.msg[d.g] = '已跟買，按「收回」可以取消';
  },
  less: (d) => betting(d.g, (b, st) => lessBet(b, st, d.i, S.chip || look().tb.den[0])),
  unbet: (d) =>
    betting(d.g, (b, st) => {
      delete b[d.i];
      st.splice(0, st.length, ...st.filter((x) => x[0] !== d.i));
    }),
  wipe: (d) =>
    betting(d.g, (b, st) => {
      for (const k in b) delete b[k];
      st.length = 0;
    }),
  same: (d) =>
    betting(d.g, (b, st) => {
      Object.assign(b, TB.last[d.g]);
      st.push(...Object.entries(b));
    }),
  try(d) {
    const pw = takeForce();
    if (NET.st !== 'on') TB.msg[d.g] = '未連線，連線後才可以試搖';
    else send({ k: 'try', g: d.g, n: look().tb[d.g].n, pw });
  },
  free(d) {
    send({ k: 'try', g: d.g, n: look().tb[d.g].n, skip: 1 });
  },
  roll(d) {
    const pw = takeForce();
    if (NET.st !== 'on') TB.msg[d.g] = '未連線，連線後才可以開骰';
    else send({ k: 'roll', g: d.g, n: look().tb[d.g].n, pw });
  },
  next(d) {
    TB.seen[d.g] = NET.room.tb[d.g].last.n;
    TB.msg[d.g] = '';
  },
  closeTable() {
    if (!sure2('table')) return;
    send({ k: 'close' });
    TB.seen = { fish: 0, dice: 0 };
    TB.last = {};
    location.hash = 'home';
  },
  invite() {
    document.querySelector('.qrs')?.closest('.card').scrollIntoView({ block: 'center' });
    return 1;
  },
  share() {
    const m = document.getElementById('cm'),
      copy = () =>
        copyText(link()).then((ok) => {
          if (m)
            m.textContent = ok
              ? `已複製連結，可以貼到群組。${WECHAT ? '也可以按右上角「…」傳給朋友。' : ''}`
              : `請長按複製這個連結：${link()}`;
        });
    if (navigator.share && !WECHAT)
      navigator
        .share({ title: 'LunarBox', text: `一起玩 LunarBox，房號 ${NET.code}`, url: link() })
        .catch((e) => e.name !== 'AbortError' && copy());
    else copy();
    return 1;
  },
  copycode() {
    const m = document.getElementById('cm');
    copyText(NET.code).then((ok) => {
      if (m) m.textContent = ok ? `已複製房號 ${NET.code}` : `請長按複製房號：${NET.code}`;
    });
    return 1;
  },
  leave() {
    // 自己還有錢未付或未收，先問一次
    if (S.sure !== 'leave' && dueMine().length) return dueAsk('leave');
    if (!sure2('leave')) return;
    const { code, st } = NET,
      p = look().people[0],
      w = st === 'on' && ws?.readyState === 1 ? ws : null;
    if (st !== 'gone') {
      recentSet(code, 1, { name: p.name, av: p.av });
      byeSet(code, 1);
      if (w) ws = null; // 留着這條連線，讓 bye 用來通知
    }
    quit();
    if (st !== 'gone') bye(code, w);
    NET.err = '已離開房間。之後再入同一個房號，就會接回你的名字和帳目。';
  },
};
function quit() {
  clearTimeout(retry);
  clearInterval(beat);
  if (ws) {
    ws.onclose = ws.onmessage = null;
    ws.close();
    ws = null;
  }
  Object.assign(NET, {
    code: '',
    room: null,
    me: 0,
    eggs: null,
    guest: null,
    online: [],
    st: 'off',
    msg: '',
    undo: null,
    err: '',
    busy: 0,
    mp: null,
  });
  S.from = 0;
  S.to = -1;
  netKeep();
  address();
}
// 未入房時的按鈕
const JA = {
  teston() {
    NET.test = 1;
    oldCheck();
    scrollTo(0, 0);
  },
  testoff() {
    location.hash = 'home';
  },
  jnew() {
    quit();
    S.jmode = 'new';
    S.rc = '';
    location.hash = 'join';
    return 1;
  },
  jold() {
    quit();
    S.jmode = 'join';
    S.jc = '';
    location.hash = 'join';
    return 1;
  },
  jback(d) {
    S.jmode = 'join';
    S.jc = d.i;
    goRoom(d.i);
    location.hash = 'join';
    return 1;
  },
  claim(d) {
    NET.err = '';
    if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'claim', who: +d.i }));
  },
  enter() {
    const name = S.me.trim(),
      m = { t: 'join', name, av: S.jav };
    NET.err = '';
    if (!name) {
      NET.err = '先輸入你的名字。';
      return;
    }
    if (S.jmode === 'new' && S.rc && !CODE.test(S.rc)) {
      NET.err = '房號要四個或者六個數字。不想自己選就留空。';
      return;
    }
    NET.busy = 1;
    if (S.jmode !== 'new') {
      if (ws?.readyState === 1 && NET.guest) ws.send(JSON.stringify(m));
      else {
        NET.busy = 0;
        NET.err = '未連線，請等一等再按。';
      }
      return;
    }
    fetch('/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(S.rc ? { code: S.rc } : {}),
    })
      .then((r) => {
        if (![409, 429].includes(r.status)) return r.json();
        NET.busy = 0;
        NET.err =
          r.status === 429
            ? '開房或者試房號太多次，請等十分鐘再試。'
            : `房號 ${S.rc} 已經有人用，請換一個。如果是你們自己的房間，請返回首頁按「輸入房號加入」。`;
        netDraw();
      })
      .then((r) => {
        if (!r) return;
        if (!r.code) throw new Error(r.error);
        goRoom(r.code);
        NET.want = m;
        NET.busy = 1;
      })
      .catch(() => {
        NET.busy = 0;
        NET.err = '開不到房間，請檢查網絡再試。';
        netDraw();
      });
  },
};
const action = (a) => (NET.on && inRoom() && cur() === 'board' ? boardAction(a) : actionOf(a));
const actionOf = (a) => (NET.on && (inRoom() ? ROOMY.includes(cur()) && (RA[a] || JA[a]) : JA[a])) || A[a];

// 啟動：有房間服務才打開多人功能，否則照舊是單機試玩
async function netStart() {
  try {
    Object.assign(NET, JSON.parse(localStorage.getItem(NETKEY)) || {});
  } catch {}
  if (!NET.key) NET.key = newId() + newId();
  const want = new URLSearchParams(location.search).get('r');
  // 編輯頁的預覽和合成單檔（tools/bundle.py）不連接真房間
  if (window.LB_ALONE || !/^https?:$/.test(location.protocol) || new URLSearchParams(location.search).get('preview') === '1') return;
  // 未知道有沒有房間服務之前，不顯示測試模式的電腦玩家
  NET.boot = 1;
  draw();
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    NET.on = r.ok && (await r.json()).ok === true;
  } catch {
    NET.on = true; // 沒有網絡：當作有服務，之後會自動重試
  }
  NET.boot = 0;
  if (!NET.on) return draw();
  if (want && CODE.test(want)) {
    if (want !== NET.code || !inRoom()) {
      S.jmode = 'join';
      S.jc = want;
      goRoom(want);
      location.hash = 'join';
    } else connect();
  } else connect();
  for (const c of byes()) if (c !== NET.code) bye(c);
  netDraw();
}
