// 行大運的真人連線
// 局勢 st 存在房間（NET.room.bd = {rev, by, st}），座位次序固定，st.ids 是人員編號。
// 每部手機把座位轉成「0 號是自己」，所以 board-rules.js 和 board-view.js 不用分辨自己是第幾個。
// 輪到的那部手機計算結果，連同版本號送出；版本不對（別人快一步）就退回，用最新局勢再試。
const BD = {
  on: false, // S 現在放的是房間的棋局
  own: null, // 換走之前，自己原本的 names、av、board
  rev: 0,
  me: 0, // 我的座位
  spec: false, // 不在這一局，只旁觀
  last: '', // 伺服器已知的局勢
  fresh: false, // 自己剛開局，伺服器未確認
  fly: '', // 已送出、未確認的局勢
  ask: null, // 等伺服器擲骰：{fn 收到後做什麼, ph, turn, at}
  redo: null, // 鬥快的動作，被退回時再試一次
  t0: 0, // 局勢上次改變的時間
  off: 0, // 找到彩蛋的人何時離線
  out: new Set(), // 開局前：不玩的人
  max: 15,
  deal: true,
};
const IDLE = 60, // 在線但沒有動作，多少秒後代行
  AWAY = 15, // 離線的人，多少秒後代行
  LAST = 12; // 拍賣沒有人再出價，多少秒後成交

/* ---------- 座位轉換 ---------- */
const LOCAL = ['who', 'view', 'sub', 'msg', 'tab', 'tr'],
  ROT = ['tok', 'pos', 'cash', 'jail', 'free', 'broke', 'earn', 'paid', 'items', 'zoo', 'bonus'];
// 把座位轉動 k 位。st 會複製一份，不改原來的
function bdTurn(st, k) {
  const B = JSON.parse(JSON.stringify(st)),
    n = B.ids.length,
    arr = (a) => (Array.isArray(a) ? a.map((_, i) => a[(i + k) % n]) : a),
    ix = (i) => (i >= 0 ? (i - k + n) % n : i);
  for (const f of ROT) B[f] = arr(B[f]);
  B.turn = ix(B.turn);
  B.z = ix(B.z);
  if (B.bby >= 0) B.bby = ix(B.bby);
  for (const c in B.own) B.own[c][0] = ix(B.own[c][0]);
  if (B.mv) B.mv.i = ix(B.mv.i);
  if (B.bill) {
    B.bill.w = ix(B.bill.w);
    B.bill.no = arr(B.bill.no);
  }
  if (B.auc) {
    B.auc.by = ix(B.auc.by);
    B.auc.out = arr(B.auc.out);
  }
  if (B.offer) {
    B.offer.i = ix(B.offer.i);
    B.offer.j = ix(B.offer.j);
  }
  for (const f of ['cas', 'race']) if (B[f]) for (const x of ['o', 'vs', 'rd', 'w']) B[f][x] = arr(B[f][x]);
  for (const h of B.hist || []) h.d = arr(h.d);
  for (const e of [...(B.inc || []), ...(B.its || [])]) {
    e.i = ix(e.i);
    e.j = ix(e.j);
  }
  return B;
}
// 別的手機送來的文字會放進畫面，先去掉 HTML 符號
const clean = (x) =>
  typeof x === 'string'
    ? x.replace(/[<>&"'`]/g, '')
    : Array.isArray(x)
      ? x.map(clean)
      : x && typeof x === 'object'
        ? Object.fromEntries(Object.entries(x).map(([k, v]) => [clean(k), clean(v)]))
        : x;
// 送出用的格式：去掉只屬於這部手機的欄位
function bdOut() {
  const B = { ...S.board };
  for (const k of LOCAL) delete B[k];
  for (const f of ['cas', 'race'])
    if (B[f]) {
      B[f] = { ...B[f] };
      delete B[f].f;
      delete B[f].v;
    }
  if (B.hist) B.hist = B.hist.slice(0, 12);
  return bdTurn(B, (B.ids.length - BD.me) % B.ids.length);
}
const bdPid = (i) => S.board.ids[(i + BD.me) % S.board.ids.length],
  bdLive = (i) => !BD.on || (i === 0 && !BD.spec ? true : NET.online.includes(bdPid(i))),
  // 負責按「繼續」的人：輪到的人；他離線的話，任何玩家都可以
  bdLead = () => !BD.on || (!BD.spec && (S.board.turn === 0 || !bdLive(S.board.turn)));

/* ---------- 換入、換出 ---------- */
function bdLoad(bd) {
  const ids = bd.st.ids,
    old = BD.on ? S.board : null;
  if (!BD.on) BD.own = { names: S.names, av: S.av, board: S.board };
  BD.on = true;
  BD.spec = !ids.includes(NET.me);
  BD.me = Math.max(0, ids.indexOf(NET.me));
  BD.rev = bd.rev;
  BD.t0 = Date.now();
  const B = bdTurn(clean(bd.st), BD.me);
  for (const k of LOCAL) B[k] = old ? old[k] : { who: -1, view: -1, sub: '', msg: '', tab: 'rank', tr: null }[k];
  if (old && (old.turn !== B.turn || old.ph !== B.ph)) Object.assign(B, { sub: '', msg: '', tr: null });
  for (const f of ['cas', 'race']) if (B[f]) Object.assign(B[f], { f: old?.[f]?.f ?? -1, v: old?.[f]?.v ?? 100 });
  S.board = B;
  bdNames();
  BD.last = JSON.stringify(bdOut());
}
function bdNames() {
  const p = S.board.ids.map((_, i) => RoomRules.person(NET.room, bdPid(i)));
  S.names = p.map((x) => x?.name || '已離開');
  S.av = p.map((x) => x?.av ?? 0);
  colours(S.board.ids.map((_, i) => bdPid(i)));
}
function bdOff() {
  if (!BD.on) return;
  BD.on = BD.fresh = false;
  Object.assign(S, BD.own);
  BD.own = null;
  BD.fly = '';
  BD.redo = BD.ask = null;
  colours();
}
// 每次畫畫面之前呼叫：進入棋盤頁就換入房間的棋局，離開就換回自己的
function bdSwap(h) {
  const bd = NET.on && inRoom() && NET.room.bd;
  if (h !== 'board' || !NET.on || !inRoom()) return bdOff();
  if (!bd?.st) return BD.fresh ? undefined : bdOff();
  if (!BD.on) {
    bdLoad(bd);
    seen = ''; // 由開局前轉入棋盤，回到頁頂
    camHome();
  } else bdNames();
}

/* ---------- 送出和接收 ---------- */
function bdPost(st) {
  if (ws?.readyState === 1 && NET.st === 'on') ws.send(JSON.stringify({ t: 'bd', base: BD.rev, st }));
}
function bdSync() {
  if (!BD.on || BD.spec || BD.fly || anim || NET.st !== 'on') return;
  const st = bdOut(),
    s = JSON.stringify(st);
  if (s === BD.last) return;
  BD.fly = s;
  BD.t0 = Date.now();
  bdPost(st);
}
// 請伺服器擲骰。先送出自己未同步的局勢，再問結果，所以下注一定在擲骰之前
function bdRoll(fn) {
  if (BD.ask) return;
  BD.ask = { fn, ph: S.board.ph, turn: S.board.turn, at: 0 };
  bdAsk();
}
function bdAsk() {
  const q = BD.ask,
    B = S.board;
  if (!q || BD.fly) return; // 未確認的局勢有回覆後會再來
  if (!BD.on || anim || B.egg || B.ph !== q.ph || B.turn !== q.turn) return (BD.ask = null);
  bdSync();
  if (BD.fly) return;
  q.at = Date.now();
  if (ws?.readyState === 1 && NET.st === 'on') ws.send(JSON.stringify({ t: 'bdr', base: BD.rev }));
}
// 換成較新的局勢；有人剛擲骰就先播動畫
function bdTake(bd) {
  if (!bd.st) {
    BD.rev = bd.rev;
    bdOff();
    if (!busy) draw();
    return;
  }
  const k = S.board.mv?.k || 0;
  bdLoad(bd);
  const m = S.board.mv;
  document.querySelector('#evd:not(.rks)')?.close();
  if (m && m.k > k && !document.hidden) play(m);
  else draw();
}
// 動畫播完：期間如果有更新的局勢就換上
function bdNext() {
  const bd = NET.room?.bd;
  if (BD.on && !BD.fly && bd && bd.rev > BD.rev) bdTake(bd);
  else upd();
}
function bdHear(m, live) {
  if (m.t === 'bdr') {
    const q = BD.ask;
    if (!q || m.base !== BD.rev || BD.fly) return;
    BD.ask = null;
    if (anim) return;
    q.fn(m.v);
    if (!anim) upd();
    return;
  }
  if (m.t === 'bdok') {
    NET.room.bd = m.bd;
    BD.fresh = false;
    if (!BD.on) return cur() === 'board' && draw();
    BD.rev = m.bd.rev;
    BD.last = BD.fly;
    BD.fly = '';
    BD.redo = null;
    if (!m.bd.st) return draw();
    // 停在藏了彩蛋的格子時，伺服器會加上 egg
    if (m.bd.st.egg && !S.board.egg) {
      S.board.egg = clean(m.bd.st.egg);
      // 送出期間自己可能又按了一步，所以記住伺服器那一份，不是現在這一份
      BD.last = JSON.stringify(m.bd.st);
      if (!anim) upd();
    }
    bdSync();
    return bdAsk();
  }
  const bd = m.t === 'room' ? m.room.bd : m.bd;
  if (m.t !== 'room') NET.room.bd = bd;
  if (cur() !== 'board') return;
  if (!BD.on || !bd) {
    if (!anim) draw();
    return;
  }
  if (m.t === 'bdno') {
    // 版本沒有變即是已經擲了骰，不可以再改注，等結果就可以
    const redo = bd.rev > BD.rev && BD.redo,
      ask = BD.ask;
    BD.fly = '';
    BD.redo = BD.ask = null;
    BD.fresh = false;
    if (anim) return;
    bdTake(bd);
    // 搶埋單、出價這類動作：在新的局勢下仍然可以做，就再做一次
    if (redo && BD.on && !anim) {
      BD.redo = redo;
      if (!(BA[redo[0]] || A[redo[0]])(redo[1])) draw();
    } else if (ask && BD.on) {
      BD.ask = ask;
      bdAsk();
    }
    return;
  }
  if (BD.fly) {
    // 剛重連，不知道斷線前那一步有沒有送到
    if (m.t === 'room' && !live) {
      if (JSON.stringify(bd.st) === BD.fly) return bdHear({ t: 'bdok', bd });
      if (bd.rev === BD.rev) return bdPost(JSON.parse(BD.fly));
      BD.fly = '';
    } else return;
  }
  if (anim) return;
  if (bd.rev > BD.rev) bdTake(bd);
  else draw();
  if (m.t === 'room' && !live) bdAsk(); // 斷線前問了，未收到回覆
}

/* ---------- 掛機和倒數 ---------- */
// 用最保守的選擇代行：擲骰、不買、不出價
function bdAuto() {
  const B = S.board,
    n = S.names[B.turn];
  if (B.egg) {
    eggOk();
    return upd();
  }
  B.auto = bdLive(B.turn) ? 0 : 1;
  if (B.ph === 'roll') {
    say(`系統代${n}行動`);
    return turn();
  }
  if (B.ph === 'buy') buy(0);
  else if (B.ph === 'card') card();
  else if (B.ph === 'shop') shop(-1);
  else if (B.ph === 'land') end();
  else if (['news', 'deal'].includes(B.ph)) newsOk();
  else if (B.ph === 'auc') closeAuc();
  else if (B.ph === 'bill') {
    if (!B.bill.s) B.bill.s = 1;
    else if (B.bill.s === 1) billWin(-1);
    else A.billok();
  } else if (B.ph === 'offer') A.offer({ i: '' });
  else if (['cas', 'race'].includes(B.ph)) game();
  else if (['cas2', 'race2'].includes(B.ph)) A.ccont();
  upd();
}
const bdWho = () => (S.board.egg ? Math.max(0, egSeat(S.board, S.board.egg.f)) : S.board.ph === 'offer' ? S.board.offer.j : S.board.turn);
// 還有多少秒代行。沒有倒數就回傳 Infinity
function bdLeft() {
  const B = S.board,
    gone = !bdLive(bdWho());
  if (B.egg) {
    // 離線由斷線那刻起計，否則彩蛋開了一會後，稍為斷一斷線就會即時被收起
    BD.off = gone ? BD.off || Date.now() : 0;
    if (B.hold) return Infinity;
    return Math.min(15 - (Date.now() - BD.t0) / 1000, gone ? 5 - (Date.now() - BD.off) / 1000 : 15);
  }
  BD.off = 0;
  if (B.hold || B.ph === 'over') return Infinity;
  const max =
    B.ph === 'auc' ? LAST : B.ph === 'bill' && !B.bill.s ? 2 : B.ph === 'bill' && B.bill.s === 1 ? 20 : gone ? (B.auto ? 3 : AWAY) : IDLE;
  return max - (Date.now() - BD.t0) / 1000;
}
function bdTick() {
  if (!BD.on || anim || BD.fly || NET.st !== 'on') return;
  if (BD.ask) return Date.now() - BD.ask.at > 4000 && bdAsk();
  const B = S.board,
    left = bdLeft(),
    e = document.getElementById('idle');
  if (e) {
    const h = bdIdle(left);
    if (e.innerHTML !== h) e.innerHTML = h;
  }
  if (BD.spec) return;
  // 幾部手機錯開半秒，由最先的一部代行
  const seats = B.ids.filter((id) => NET.online.includes(id)),
    rank = Math.max(0, seats.indexOf(NET.me));
  if (left <= -rank * 0.6 && !document.querySelector('dialog')) bdAuto();
}
setInterval(bdTick, 400);
function bdIdle(left) {
  const B = S.board,
    w = bdWho(),
    s = Math.max(0, Math.ceil(left));
  if (B.hold) return '<b>已暫停倒數</b><button data-a="hold">繼續</button>';
  if (B.egg) return '';
  if (B.ph === 'auc') return `<b>${B.auc.by < 0 ? '等人出價' : '一次…兩次…'}</b><span>${s} 秒後${B.auc.by < 0 ? '流拍' : '成交'}</span>`;
  if (B.ph === 'bill' || B.ph === 'over') return '';
  if (!bdLive(w)) return `<b>${E(S.names[w])}離線</b><span>${s} 秒後由系統代行</span><button data-a="hold">等佢</button>`;
  if (left > 20) return '';
  return w || BD.spec
    ? `<b>${E(S.names[w])}未有動作</b><span>${s} 秒後由系統代行</span><button data-a="hold">等佢</button>`
    : `<b>仲喺度嗎？</b><span>${s} 秒後由系統代行</span><button data-a="more">再畀時間我</button>`;
}

/* ---------- 開局前 ---------- */
const bdSeats = () => NET.room.people.filter((p) => !BD.out.has(p.id));
function lobby(L) {
  S.zoo = L.people[0].zoo ?? -1;
  const n = bdSeats().length;
  return `${head('行大運')}${netBar()}<section class="hero">${HERO}</section><section class="card"><h2>邊個一齊玩？</h2><div class="who seat">${L.people
    .map(
      (p, i) =>
        `<button data-a="seat" data-i="${p.id}" aria-pressed="${!BD.out.has(p.id)}">${av(i)}${E(p.name)}${i ? '' : '（你）'}<small>${BD.out.has(p.id) ? '這盤不玩' : S.on[i] || !i ? '準備好' : '離線'}${p.zoo >= 0 ? `，屬${ZOO[p.zoo][0]}` : ''}</small></button>`,
    )
    .join('')}</div><p class="sm">點一下可以剔走這盤不玩的人。未入房的親友，可以在<a href="#home">首頁</a>掃 QR code。</p>
<h2>玩多少輪？</h2><div class="row" style="margin-bottom:12px">${[10, 15, 25].map((n) => `<button class="x" data-a="max" data-i="${n}" aria-pressed="${BD.max === n}">${n} 輪</button>`).join('')}</div>${finHint(BD.max)}<label class="row mix" style="margin-bottom:12px"><input type="checkbox" id="deal" ${BD.deal ? 'checked' : ''}><span>開局每人派兩間舖，節奏快些</span></label>${zooPick()}${eggForm()}<button class="go" data-a="bstart" ${n < 2 ? 'disabled' : ''}>${n < 2 ? '最少要兩個人' : `開始（${n} 人）`}</button><p class="sm" style="margin:12px 0 0">其中一個人按開始，全部手機就會一齊入局。輪數和節日用按開始的人所選的。遊戲入面的錢是虛擬的，不計入結算。</p></section>`;
}
function bdPage() {
  if (!BD.on) return withRoom(lobby);
  return boardView()
    .replace(
      '</header>',
      `</header>${NET.st === 'on' ? '' : netBar()}${BD.spec ? '<div class="net off"><b>旁觀中</b><span>這盤已經開始，下一盤可以加入。</span></div>' : ''}<div class="net off idle" id="idle" role="status">${bdIdle(bdLeft())}</div>`,
    )
    .replace(
      /<button class="ghost" data-a="again">重新開始<\/button>/,
      `<button class="ghost" data-a="hold">${S.board.hold ? '繼續倒數' : '暫停倒數'}</button> <button class="ghost" data-a="again">${S.sure === 'again' ? '再按一次，結束這盤' : '結束這盤'}</button>`,
    );
}

/* ---------- 按鈕 ---------- */
const VIEWS = ['tab', 'who', 'findme', 'zin', 'zout', 'zoom', 'ev', 'intro', 'sound', 'theme', 'unsub', 'cface', 'camt'],
  ANYONE = ['billme', 'billno', 'bid', 'nobid', 'croll', 'offer', 'offerx', 'hold', 'more', 'again', 'eggok'],
  LEAD = ['news', 'billok', 'ccont', 'cgo'],
  RACE = ['billme', 'billno', 'bid', 'nobid', 'croll', 'hold', 'more'];
// 房間版才不同的動作，其餘用 actions.js 的
const BA = {
  bid(d) {
    const A = S.board.auc;
    if (S.board.ph === 'auc' && A.by !== 0 && !A.out[0]) bid(+d.i);
  },
  nobid() {
    const A = S.board.auc;
    if (S.board.ph !== 'auc' || A.by === 0) return;
    A.out[0] = 1;
    aucCheck();
  },
  billno() {
    const B = S.board,
      b = B.bill;
    if (B.ph !== 'bill' || b.s !== 1) return;
    (b.no ||= all(0))[0] = 1;
    if (S.names.every((_, j) => b.no[j] || B.cash[j] < b.v || !bdLive(j))) billWin(-1);
  },
  billme() {
    const B = S.board;
    if (B.ph === 'bill' && B.bill.s === 1 && B.cash[0] >= B.bill.v) billWin(0);
  },
  croll() {
    const B = S.board,
      c = B.cas || B.race;
    if (!c || c.r || c.rd[0]) return;
    const ok = c.f >= 0 && c.v > 0 && c.v <= B.cash[0];
    c.o[0] = ok ? c.f : -1;
    c.vs[0] = ok ? c.v : 0;
    c.rd[0] = 1;
    if (S.names.every((_, j) => c.rd[j] || !bdLive(j))) game();
  },
  cgo: () => game(),
  deal() {
    const B = S.board,
      { j, g, t, v } = B.tr;
    B.offer = { i: 0, j, g, t, v };
    Object.assign(B, { ph: 'offer', sub: '', msg: '', tr: null });
  },
  offer(d) {
    const B = S.board,
      o = B.offer;
    if (B.ph !== 'offer' || o.j !== 0) return;
    if (d.i && (B.cash[0] < -o.v || B.cash[o.i] < o.v)) return;
    A.offer(d);
  },
  offerx() {
    const B = S.board;
    if (B.ph !== 'offer' || B.offer.i !== 0) return;
    B.offer = null;
    B.ph = 'roll';
  },
  hold() {
    S.board.hold = S.board.hold ? 0 : 1;
  },
  more() {
    S.board.more = (S.board.more || 0) + 1;
  },
  again() {
    if (S.board.ph !== 'over' && !sure2('again')) return;
    BD.fly = 'null';
    bdPost(null);
    return 1;
  },
};
// 開局前的按鈕
const LA = {
  seat(d) {
    const id = +d.i;
    if (id === NET.me) return;
    BD.out.has(id) ? BD.out.delete(id) : BD.out.add(id);
  },
  max(d) {
    BD.max = +d.i;
  },
  zoo(d) {
    const now = RoomRules.person(NET.room, NET.me).zoo ?? -1;
    send({ k: 'edit', who: NET.me, zoo: now === +d.i ? -1 : +d.i });
  },
  bstart() {
    const people = bdSeats();
    if (people.length < 2 || NET.st !== 'on') return;
    // 隨機由一個人先行，之後按名單次序
    const k = R(people.length),
      seats = [...people.slice(k), ...people.slice(0, k)],
      ids = seats.map((p) => p.id),
      keepOwn = { names: S.names, av: S.av, board: S.board };
    BD.own = keepOwn;
    BD.on = BD.fresh = true;
    BD.spec = false;
    BD.me = ids.indexOf(NET.me);
    BD.rev = NET.room.bd?.rev || 0;
    S.names = ids.map(() => '');
    S.board = Object.assign(newBoard(), { ids, z: (ids.length - BD.me) % ids.length, max: BD.max });
    const B = S.board;
    B.turn = B.z;
    bdNames();
    if (BD.deal) dealOut();
    B.deal = BD.deal;
    B.logs = [`${BD.deal ? '每人派了兩間舖，' : ''}由${S.names[B.turn]}先擲骰`];
    festive(ids.map((_, i) => RoomRules.person(NET.room, bdPid(i)).zoo ?? -1));
    B.ph = 'deal';
    BD.last = '';
    seen = '';
    camHome();
  },
};
function boardAction(a) {
  if (!BD.on) return LA[a] || A[a];
  const fn = BA[a] || A[a];
  if (VIEWS.includes(a)) return fn;
  return (d) => {
    const B = S.board,
      cellView = a === 'cell' && B.sub !== 'place';
    if (cellView) return fn(d);
    if (anim || (BD.ask && a !== 'again') || NET.st !== 'on' || (BD.spec && !(a === 'again' && B.ph === 'over'))) return 1;
    if (!ANYONE.includes(a) && !(LEAD.includes(a) ? bdLead() : B.turn === 0)) return 1;
    // 彩蛋未收起之前，只可以由找到的人按「多謝」
    if (B.egg && !['eggok', 'hold', 'again'].includes(a)) return 1;
    if (a === 'eggok' && !egMe(egSeat(B, B.egg?.f))) return 1;
    BD.redo = RACE.includes(a) ? [a, { ...d }] : null;
    if (B.turn === 0) B.auto = 0;
    return fn(d);
  };
}
