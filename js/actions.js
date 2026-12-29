// 按鈕動作、輸入、啟動
/* ---------- 操作 ---------- */
const toss = (g) => [0, 0, 0].map(() => R(6) + (g === 'dice' ? 1 : 0));
const app = document.getElementById('app');
let busy = 0,
  lastT = null, // 地圖上次的位置和倍率
  seen = '';
const cur = () => {
  const h = location.hash.slice(1);
  if (h === 'tally' && (inRoom() ? !(NET.me in (NET.room.tb?.buy || {})) : S.buy[0] == null)) return 'dice';
  return Object.prototype.hasOwnProperty.call(V, h) ? h : 'home';
};
const keep = () => {
  try {
    // 在真人棋局時，S 內是房間的資料；存檔要用自己原本的
    localStorage.setItem(KEY, JSON.stringify(BD.on ? { ...S, ...BD.own } : S));
  } catch {}
};
function draw() {
  const h = cur(),
    a = document.activeElement,
    id = a && a.id,
    q =
      a && a.dataset && a.dataset.a
        ? `[data-a="${a.dataset.a}"]` +
          (a.dataset.i !== undefined ? `[data-i="${a.dataset.i}"]` : '') +
          (a.dataset.w !== undefined ? `[data-w="${a.dataset.w}"]` : '')
        : '';
  bdSwap(h);
  app.className =
    'pg-' +
    h +
    (h === 'board' ? ((inRoom() ? BD.on : S.board && S.board.ph !== 'pick') && !oldAsk() ? ' wide' : ' pickp') : '') +
    (BD.on && BD.spec ? ' spec' : '');
  const slid = app.querySelector('.undo')?.scrollLeft;
  app.innerHTML = rxSlot(page(h));
  if (slid) app.querySelector('.undo')?.scrollTo(slid, 0);
  rx.sync();
  {
    const w = document.getElementById('wd');
    if (w) {
      const pan = w.parentElement;
      if (lastT) {
        pan.style.transition = w.style.transition = 'none';
        [pan.style.transform, w.style.transform] = lastT;
        void w.offsetWidth;
      }
      view();
      lastT = [pan.style.transform, w.style.transform];
    }
  }
  keep();
  cue();
  music.sync(); // 行大運去到最後幾輪會換音樂
  music.sync();
  eggFx();
  moneyFx();
  itemFx();
  if (h === 'board') {
    potFx();
    turnFx();
    notePlace();
    camSee();
    ringFx();
    rankFresh();
    crdOnce();
    ownFx();
  }
  if (BD.on) bdSync();
  bots();
  introAuto();
  if (h !== seen) {
    seen = h;
    scrollTo(0, 0);
    if (h === 'board') scrollTo(0, boardTop());
  } else {
    const e = id ? document.getElementById(id) : q && app.querySelector(q);
    if (e) {
      e.focus({ preventScroll: true });
      if (e.setSelectionRange && e.type === 'text') e.setSelectionRange(e.value.length, e.value.length);
    }
  }
}
const reset = () => {
  S.liar = null;
  S.spy = null;
  S.poker = null;
  S.board = null;
  clearBets();
  S.to = -1;
  S.from = 0;
  S.amt = '';
  S.gone = null;
  S.msg = '';
  S.pick = 0;
};
function log(p, vs) {
  const v = +S.amt;
  if ((!v && !vs) || S.to < 0) return;
  S.gone = S.tx.slice();
  S.goned = '';
  const x = { id: newId(), f: p, t: S.to, v: vs ? vs[0] : v, at: Date.now(), ...(S.zm ? { z: 1 } : {}), ...(vs ? { vs } : {}) };
  S.tx.push(x);
  if (S.mj) S.mj = MjRules.paid(S.mj, x, x.at, S.tx);
  S.msg = `已記下：${S.zm ? zh`${S.names[S.to]}自摸，${vs ? `共收 ${f(sum(vs))}` : `每人給 ${f(v)}`}` : zh`${S.names[p[0]]}給${S.names[S.to]} ${f(v)}`}`;
  payReset();
}
const A = {
  to(d) {
    const k = S.to === +d.i ? -1 : +d.i;
    payReset();
    S.to = k;
    S.msg = NET.msg = '';
  },
  amt(d) {
    S.amt = d.i;
  },
  give() {
    payPlan()?.(log);
  },
  zm(d) {
    S.zm = +d.i;
    S.vs = null;
    S.dup = 0;
  },
  // 各人金額不同：先全部填上同一個數，再逐個改
  vary() {
    S.vs = S.vs ? null : Object.fromEntries(allPay().map((i) => [i, S.amt]));
  },
  drop(d) {
    S.gone = S.tx.slice();
    S.goned = '';
    const x = S.tx.splice(d.i, 1)[0];
    if (S.mj) S.mj = MjRules.sync(S.mj, S.tx);
    S.msg = `已刪除：${x.z ? zh`${S.names[x.t]}自摸` : zh`${who(x)}給${S.names[x.t]} ${f(x.v)}`}`;
    S.to = -1;
    scrollTo(0, 0);
  },
  undo() {
    // 剛清空的，局數也一齊復原
    if (S.mj) S.mj = MjRules.sync(S.tx.length ? S.mj : MjRules.unclear(S.mj, 1), S.gone);
    S.tx = S.gone;
    if (S.goned) S.due = JSON.parse(S.goned);
    S.goned = '';
    S.gone = null;
    S.msg = '已復原';
  },
  clear() {
    if (!S.sure) {
      S.sure = 1;
      setTimeout(() => {
        if (S.sure) {
          S.sure = 0;
          if (cur() === 'mahjong') draw();
        }
      }, 4000);
      return;
    }
    S.sure = 0;
    S.gone = S.tx;
    S.goned = JSON.stringify(S.due);
    dueKeep('m');
    S.tx = [];
    if (S.mj) S.mj = MjRules.clear(S.mj, 1);
    S.to = -1;
    S.msg = '已清空紀錄';
    scrollTo(0, 0);
  },
  copy() {
    const txt = dueText(),
      m = document.getElementById('cm'),
      no = () => {
        m.style.whiteSpace = 'pre-line';
        m.textContent = '不能自動複製，請長按選取：\n' + txt;
      };
    copyText(txt).then((ok) => (ok ? (m.textContent = '已複製，可以貼到群組。') : no()));
    return 1;
  },
  add() {
    S.names.push('新朋友');
    S.av.push(freeAv());
    S.buy.push(null);
    S.chips.push(0);
    reset();
  },
  del(d) {
    const k = +d.i;
    S.names.splice(k, 1);
    S.av.splice(k, 1);
    S.fp = -1;
    S.lk = S.mj = S.due = null; // 座位號變了，試玩分數和風位由零開始
    S.chips.splice(k, 1);
    S.buy.splice(k, 1);
    if (S.bank === k)
      S.bank = Math.max(
        0,
        S.buy.findIndex((x) => x != null),
      );
    else if (S.bank > k) S.bank--;
    const m = (i) => (i > k ? i - 1 : i);
    S.tx.forEach((x) => {
      x.f = x.f.map(m);
      x.t = m(x.t);
    });
    reset();
  },
  join() {
    const n = S.me.trim(),
      m = document.getElementById('jm');
    if (document.getElementById('jc').value.trim() !== S.code) {
      m.textContent = `找不到這個房間。示範房號是 ${S.code}。`;
      return 1;
    }
    if (!n) {
      m.textContent = '先輸入你的名字。';
      return 1;
    }
    if (S.names.length > 7) {
      m.textContent = '房間滿了，最多 8 人。';
      return 1;
    }
    S.names.push(n);
    S.av.push(S.jav >= 0 && !S.av.includes(S.jav) ? S.jav : freeAv());
    S.jav = -1;
    S.buy.push(null);
    S.chips.push(0);
    S.me = '';
    reset();
    location.hash = 'home';
  },
  bamt(d) {
    S.bamt = d.i;
  },
  buyin() {
    const v = +S.bamt;
    if (!v) return;
    S.buy[0] = S.chips[0] = v;
    S.bamt = '';
    clearBets();
    if (S.buy[S.bank] == null) S.bank = 0;
  },
  more() {
    S.adding = !S.adding;
    S.bamt = '';
  },
  topup() {
    const v = +S.bamt;
    S.buy[0] += v;
    S.chips[0] += v;
    S.bamt = '';
    S.adding = 0;
  },
  bankers() {
    S.pick = !S.pick;
    if (!S.pick)
      for (const g of ['fish', 'dice']) {
        const G = S[g];
        if (!G.done) {
          G.o = null;
          if (S.cap && sum(G.b) > S.cap) Object.assign(G, { b: {}, st: [], msg: '注碼超過新上限，已清除' });
        }
      }
  },
  bsec(d) {
    S.bsec = +d.i;
  },
  bank(d) {
    S.bank = +d.i;
    clearBets();
    S.fish.open = S.dice.open = -1;
  },
  closeTable() {
    if (!S.sure) {
      S.sure = 1;
      setTimeout(() => {
        if (S.sure) {
          S.sure = 0;
          if (cur() === 'tally') draw();
        }
      }, 4000);
      return;
    }
    S.sure = 0;
    dueKeep('g');
    if (S.lk) LuckRules.closed({ lk: S.lk, tb: { buy: S.buy } });
    S.buy = S.buy.map((x, i) => (i ? x : null));
    S.chips = S.buy.map((x) => x || 0);
    clearBets();
    S.dice.hist = [];
    S.dice.last = S.fish.last = null;
  },
  chip(d) {
    S.chip = +d.i;
  },
  cmb(d) {
    S.cmb[d.i] = (S.cmb[d.i] % 6) + 1;
  },
  put(d) {
    const G = S[d.g],
      v = S.chip,
      k = d.i;
    G.msg = '';
    if (!v) {
      G.msg = '先選每注金額';
      return;
    }
    if (sum(G.b) + v > S.chips[0]) {
      G.msg = '你的錢不夠下這注，可以加本金';
      return;
    }
    if (S.cap && sum(G.b) + v > S.cap) {
      G.msg = `超過每局上限 ${f(S.cap)}`;
      return;
    }
    const b = { ...G.b, [k]: (G.b[k] || 0) + v };
    if (worst(d.g, allBets(d.g, b)) > S.chips[S.bank]) {
      G.msg = '莊家的錢賠不起這注，請減注或換人做莊';
      return;
    }
    G.b = b;
    G.st.push([k, v]);
  },
  back(d) {
    const G = S[d.g];
    G.msg = '';
    backBet(G.b, G.st);
  },
  // 跟買：他買的格子，自己未買的各下一個籌碼。不夠錢就一格都不下
  follow(d) {
    const G = S[d.g],
      b = { ...G.b },
      st = [...G.st],
      why = followBet(b, st, G.o[+d.i], S.chip);
    G.msg = why;
    if (why) return;
    if (sum(b) > S.chips[0]) G.msg = '你的錢不夠跟買，可以選細一點的籌碼';
    else if (S.cap && sum(b) > S.cap) G.msg = `跟買會超過每局上限 ${f(S.cap)}，可以選細一點的籌碼`;
    else if (worst(d.g, allBets(d.g, b)) > S.chips[S.bank]) G.msg = '莊家的錢賠不起這注，請減注或換人做莊';
    else Object.assign(G, { b, st, msg: '已跟買，按「收回」可以取消' });
  },
  seebets() {
    document.getElementById('byl')?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    return 1;
  },
  // 一格減一個籌碼，減到 0 就等於取消
  less(d) {
    const G = S[d.g];
    G.msg = '';
    lessBet(G.b, G.st, d.i, S.chip || S.den[0]);
  },
  // 只拿走一格的注，其他的不變
  unbet(d) {
    const G = S[d.g];
    G.msg = '';
    delete G.b[d.i];
    G.st = G.st.filter((x) => x[0] !== d.i);
  },
  wipe(d) {
    Object.assign(S[d.g], { b: {}, st: [], msg: '' });
  },
  same(d) {
    const G = S[d.g];
    if (sum(G.last) > S.chips[0]) G.msg = '你的錢不夠照上局下注';
    else if (S.cap && sum(G.last) > S.cap) G.msg = `上局的注超過現在的上限 ${f(S.cap)}`;
    else if (worst(d.g, allBets(d.g, G.last)) > S.chips[S.bank]) G.msg = '莊家的錢賠不起，請減注或換人做莊';
    else {
      G.b = { ...G.last };
      G.st = Object.entries(G.b);
    }
  },
  // 試搖一把給大家看，不計輸贏
  try(d) {
    const g = d.g,
      G = S[g],
      r = toss(g),
      pw = takeForce();
    busy = 1;
    app.querySelectorAll('button').forEach((b) => (b.disabled = true));
    showRoll(r, g, shook(S.names[S.bank], pw, '試搖'), tolddemo(g, r, S.bank === 0), 1, pw).then(() => {
      busy = 0;
      G.open = S.bank;
      G.demo = { n: G.n, r };
      draw();
    });
    return 1;
  },
  free(d) {
    S[d.g].open = S.bank;
  },
  roll(d) {
    const g = d.g,
      G = S[g],
      pw = takeForce(),
      all = allBets(g);
    if (all.some((b, i) => sum(b) > S.chips[i]) || worst(g, all) > Math.max(0, S.chips[S.bank])) {
      Object.assign(G, { b: {}, st: [], o: null, msg: S.bank ? '本金有變，請重新下注' : '本金有變，大家要重新下注' });
      return;
    }
    if (!allBets(g).some((b) => sum(b))) {
      G.msg = S.chips[S.bank] > 0 ? '還沒有人下注' : '莊家沒錢了，請換人做莊或加本金';
      return;
    }
    busy = 1;
    app.querySelectorAll('button').forEach((b) => (b.disabled = true));
    const r = toss(g),
      w = all.map((b) => win(g, b, r)),
      n = r[0] + r[1] + r[2],
      tri = r[0] === r[1] && r[1] === r[2];
    w[S.bank] -= w.reduce((a, b) => a + b, 0);
    const me = w[0],
      on = sum(G.b) || S.bank === 0;
    // 今晚財神：有下注的人和莊家才算參加
    LuckRules.rolled(S, g, Object.fromEntries(Object.entries(w).filter(([i]) => sum(all[i]) || +i === S.bank)));
    // 先記下結果再播動畫，動畫途中重新整理也不會變成沒有開過
    G.r = r;
    G.w = w;
    w.forEach((v, i) => {
      S.chips[i] += v;
    });
    G.done = 1;
    G.t0 = 0;
    G.msg = '';
    const X = S[g === 'dice' ? 'fish' : 'dice'];
    if (!X.done) Object.assign(X, { b: {}, st: [], o: null, msg: '' });
    if (g === 'dice') {
      G.hist.unshift([n, +tri]);
      G.hist.length = Math.min(20, G.hist.length);
    }
    keep();
    showRoll(r, g, shook(S.names[S.bank], pw, '開骰'), told(g, r, me, on, S.bank === 0 ? null : G.b), 1, pw).then(() => {
      busy = 0;
      draw();
    });
    return 1;
  },
  next(d) {
    const G = S[d.g];
    if (sum(G.b)) G.last = G.b;
    Object.assign(G, { b: {}, st: [], done: 0, o: null, demo: null, old: G.r, t0: 0 });
  },
  face(d) {
    const w = +d.w;
    if (w < 0) S.jav = +d.i;
    else {
      S.av[w] = +d.i;
      if (cur() === 'players') S.fp = -1;
    }
  },
  fp(d) {
    S.fp = S.fp === +d.i ? -1 : +d.i;
  },
  max(d) {
    maxT = null;
    S.board.max = +d.i;
  },
  big(d) {
    setBig(S.board, +d.i);
  },
  bstart() {
    const B = S.board;
    if (maxBad()) return;
    maxT = null;
    mapSet(B.big);
    if (B.deal) {
      dealOut();
      B.logs = ['每人派了兩間舖，由你先擲骰'];
    }
    festive();
    eggStart();
    B.ph = 'deal';
    seen = ''; // 由開局前轉入棋盤，回到頁頂
  },
  ranks() {
    rankOpen();
    return 1;
  },
  tab(d) {
    S.board.tab = d.i;
  },
  who(d) {
    if (anim) return 1;
    const B = S.board;
    B.who = B.who === +d.i ? -1 : +d.i;
    whoAt = `${B.round}/${B.turn}`;
    B.view = -1;
    B.sub = '';
    camHome();
    if (B.who >= 0) zoom = 1;
    if (B.who >= 0 && innerWidth < 1000)
      setTimeout(() => document.querySelector('.ply')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  },
  findme() {
    const B = S.board;
    if (anim) return 1;
    B.view = -1;
    B.who = -1;
    B.foc = B.pos[BD.spec ? B.turn : 0]; // 觀戰的人找輪到的那個
    zoom = pref = 0;
    camReset();
  },
  zin() {
    zoomBy(1.35);
    return 1;
  },
  zout() {
    zoomBy(1 / 1.35);
    return 1;
  },
  ev(d) {
    evOpen(+d.i);
    return 1;
  },
  zoom() {
    zoom = pref = zoom ? 0 : 1;
    camReset();
  },
  news() {
    newsOk();
  },
  oldgo() {
    oldSolo = false;
    oldRoom = S.board.gid;
    seen = '';
  },
  oldnew() {
    if (BD.on) {
      if (NET.st !== 'on') return 1;
      BD.fly = 'null';
      bdPost(null);
      return 1;
    }
    oldSolo = false;
    S.board = null;
    seen = '';
  },
  showok() {
    if (seeWait()) return 1;
    showEnd();
  },
  broll() {
    turn(0, takeForce());
    return 1;
  },
  remote(d) {
    if (!use(0, 2)) return;
    turn(+d.i);
    return 1;
  },
  unsub() {
    const B = S.board;
    B.sub = '';
    B.msg = '';
    B.tr = null;
  },
  item(d) {
    const B = S.board,
      k = +d.i;
    B.msg = '';
    B.sub = { 2: 'remote', 3: 'place', 4: 'beg', 8: 'taxi', 13: 'shut', 16: 'trap' }[k] || (IAIM.includes(k) ? 'aim' + k : 'use' + k);
    if (itMap(B)) {
      zoom = 1;
      camReset();
    }
  },
  beg() {
    S.board.sub = '';
    if (use(0, 4)) beg(0);
  },
  // 確認使用：不用揀人揀格的道具
  ituse(d) {
    const k = +d.i;
    S.board.sub = '';
    if (itNo(0, k) || !use(0, k)) return;
    selfItem(0, k);
  },
  // 揀了一個人
  aim(d) {
    const B = S.board,
      k = +B.sub.slice(3),
      j = +d.i;
    B.sub = '';
    if (aimAt(0, k).includes(j) && use(0, k)) prank(k, 0, j);
  },
  cell(d) {
    const B = S.board,
      c = +d.i;
    if (anim || drag) return 1;
    // 的士和裝修圍板：撳錯格就留在原處，不會用掉道具
    if (['taxi', 'shut'].includes(B.sub)) {
      const go = B.sub === 'taxi',
        k = go ? 8 : 13;
      if (!(go ? taxiTo(0) : shutAt(0)).includes(c)) {
        B.msg = go ? '呢格唔係你嘅舖，揀過第二格。' : '呢格而家冇租收，揀過第二格。';
        return;
      }
      B.sub = B.msg = '';
      if (use(0, k)) go ? taxi(0, c) : shutUp(0, c);
      camHome();
      return;
    }
    if (['place', 'trap'].includes(B.sub)) {
      if (B.sub === 'trap') use(0, 16) && trap(0, c);
      else if (use(0, 3)) block(0, c);
      B.sub = '';
      camHome();
      return;
    }
    B.view = B.view === c ? -1 : c;
    B.who = -1;
    camHome();
    if (B.view >= 0) {
      zoom = 0;
      document.getElementById('cam')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  },
  buy() {
    buy(1);
  },
  landok() {
    end();
  },
  landb() {
    const B = S.board,
      c = B.land.c;
    A.build({ i: c });
    note('');
    end();
  },
  intro() {
    introOpen(cur());
    return 1;
  },
  theme() {
    const k = Object.keys(THEMES);
    S.theme = k[(k.indexOf(S.theme) + 1) % k.length];
    themeSet();
  },
  lang(d) {
    Lang.set(d.i);
  },
  dtab(d) {
    S.dtab = +d.i;
  },
  solo() {
    soloOpen();
    return 1;
  },
  soloreset() {
    if (S.sure !== 'soloreset') return void (S.sure = 'soloreset');
    try {
      localStorage.removeItem(KEY);
    } catch {}
    const { seen, theme, mute, bgm, say, vol, day } = S;
    S = Object.assign(FRESH(), { seen, theme, mute, bgm, say, vol, day });
    oldSolo = false;
    location.hash = 'home';
  },
  sound() {
    soundOpen();
    return 1;
  },
  pass() {
    buy(0);
  },
  shop(d) {
    shop(+d.i);
  },
  card(d) {
    card(+d.i || 0);
  },
  zoo(d) {
    S.zoo = S.zoo === +d.i ? -1 : +d.i;
  },
  day(d) {
    S.day = d.i;
  },
  billme() {
    if (S.board.bill.s === 1 && S.board.cash[0] >= S.board.bill.v) billWin(0);
  },
  billno() {
    const L = billBots();
    billWin(L.length ? L[R(L.length)] : -1);
  },
  billok() {
    S.board.bill = null;
    end();
  },
  bid(d) {
    bid(+d.i);
  },
  nobid() {
    const A = S.board.auc;
    if (A.by === 0) A.by = -1;
    closeAuc();
  },
  offer(d) {
    const B = S.board,
      o = B.offer;
    if (d.i) swap(o.i, o.j, o.g, o.t, o.v);
    else say(`${S.names[o.j]}拒絕了${S.names[o.i]}的交易`);
    B.offer = null;
    B.ph = 'roll';
  },
  man() {
    S.board.sub = 'man';
    S.board.msg = '';
  },
  trade() {
    S.board.sub = 'trade';
    S.board.msg = '';
    S.board.tr = { j: seatsIn().find((j) => j) || 1, g: [], t: [], v: 0 };
  },
  build(d) {
    const B = S.board,
      c = +d.i;
    if (!canBuild(0, c) || B.cash[0] < bcost(c) || !buildLeft()) return;
    B.cash[0] -= bcost(c);
    own(c)[1]++;
    built(0, c);
  },
  sellh(d) {
    const c = +d.i,
      m = mine(0, C[c][3]).filter((x) => own(x)[1] > own(c)[1]).length;
    if (m || !own(c)[1]) return;
    own(c)[1]--;
    S.board.cash[0] += C[c][2] * RULE.sell;
  },
  mort(d) {
    const c = +d.i;
    if (!canMort(0, c)) return;
    own(c)[2] = 1;
    S.board.cash[0] += C[c][2] * RULE.mort;
  },
  redeem(d) {
    const c = +d.i,
      v = R10(C[c][2] * RULE.redeem);
    if (S.board.cash[0] < v) return;
    own(c)[2] = 0;
    S.board.cash[0] -= v;
  },
  tj(d) {
    Object.assign(S.board.tr, { j: +d.i, t: [] });
    S.board.msg = '';
  },
  tg(d) {
    const a = S.board.tr.g,
      k = a.indexOf(+d.i);
    k < 0 ? a.push(+d.i) : a.splice(k, 1);
    S.board.msg = '';
  },
  tt(d) {
    const a = S.board.tr.t,
      k = a.indexOf(+d.i);
    k < 0 ? a.push(+d.i) : a.splice(k, 1);
    S.board.msg = '';
  },
  tc(d) {
    const B = S.board,
      T = B.tr;
    T.v = Math.max(-B.cash[T.j], Math.min(B.cash[0], T.v + +d.i));
    B.msg = '';
  },
  deal() {
    const B = S.board,
      T = B.tr;
    if (okFor(T.j, T.t, T.g, T.v)) {
      swap(0, T.j, T.g, T.t, T.v);
      B.tr = null;
      B.sub = '';
      B.msg = '成交！';
    } else B.msg = `${S.names[T.j]}搖頭：條件未夠好`;
  },
  bail() {
    const B = S.board;
    pay(0, RULE.jail, -1, '離開差館');
    B.jail[0] = 0;
    say(`${S.names[0]}付 ${RULE.jail} 離開差館`);
  },
  usefree() {
    const B = S.board;
    B.free[0]--;
    B.jail[0] = 0;
    say(`${S.names[0]}用了保釋紙`);
  },
  // 押一格：每按一下加一次。魚蝦蟹可以押幾格；跑馬只揀一隻，轉馬就連注一齊搬過去
  cface(d) {
    const B = S.board,
      c = B.cas || B.race,
      k = +d.i;
    if (!c || c.r || c.rd[0]) return;
    const sum = betSum(c.my),
      n = Math.min(c.v, B.cash[0] - sum);
    if (B.race && !c.my[k] && sum) {
      c.my = c.my.map((_, j) => (j === k ? sum : 0));
      return;
    }
    if (n > 0) c.my[k] += n;
  },
  // 跟買：他押的格，自己未押的各押一次。跑馬只有一隻，已押另一隻就連注搬過去
  cfollow(d) {
    const B = S.board,
      c = B.cas || B.race,
      o = c?.bt?.[+d.i];
    if (!o || c.r || c.rd[0]) return;
    o.forEach((v, k) => v && !c.my[k] && A.cface({ i: k }));
  },
  camt(d) {
    (S.board.cas || S.board.race).v = +d.i;
  },
  cless(d) {
    const c = S.board.cas || S.board.race;
    c.my[+d.i] = Math.max(0, c.my[+d.i] - (c.v || 50));
  },
  // 只拿走一格的注
  cdel(d) {
    const c = S.board.cas || S.board.race;
    c.my[+d.i] = 0;
  },
  cclr() {
    const c = S.board.cas || S.board.race;
    c.my = c.my.map(() => 0);
  },
  croll() {
    const c = S.board.cas || S.board.race;
    if (!c || c.r) return;
    betDone();
    game();
  },
  ccont() {
    if (seeWait()) return 1;
    betPay();
    S.board.cas = S.board.race = null;
    end();
  },
  again() {
    const o = S.board,
      B = newBoard();
    B.max = o.max;
    B.big = o.big;
    B.deal = o.deal;
    camHome();
    S.board = B;
  },
};
// 測試模式：封盤後不能改注；自己第一次下注就開始計時
for (const k of ['put', 'back', 'follow', 'less', 'unbet', 'wipe', 'same']) {
  const go = A[k];
  A[k] = (d) => {
    const G = S[d.g];
    if (tbLeft(G) <= 0) return;
    const r = go(d);
    if (!sum(G.b)) G.t0 = 0;
    else if (!G.t0) Object.assign(G, { t0: Date.now(), s: S.bsec ?? RoomRules.SEC });
    return r;
  };
}
Object.assign(A, EGA, CKA, GDA, MJA, LIA, SYA, PKA);
app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b && !busy && !b.disabled) {
    const a = b.dataset.a;
    if (['put', 'chip', 'bid', 'unbet', 'less', 'cface', 'cless', 'cdel', 'follow', 'cfollow'].includes(a)) snd('chip');
    else if (['give', 'buyin', 'topup'].includes(a)) snd('coin');
    if (!S.mute && ['put', 'chip', 'broll', 'try', 'roll', 'lcall', 'lopen', 'pkcall', 'pkraise', 'pkfold', 'buy', 'build'].includes(a))
      try {
        navigator.vibrate?.(10);
      } catch {}
    const run = () => action(a)(b.dataset) || draw();
    if (a !== 'bstart') return run();
    // 第一次畫整張地圖，慢的手機要等一等，所以先給人見到按中了
    b.disabled = true;
    b.textContent = '開局中…';
    requestAnimationFrame(() => setTimeout(run));
  }
});
// 電腦：在下注的格子按右鍵，減一個籌碼。手機用「－」，長按照舊不理會
app.addEventListener('contextmenu', (e) => {
  const b = e.target.closest('[data-a=cface], [data-a=put]');
  if (!b || e.pointerType !== 'mouse') return;
  e.preventDefault();
  if (busy || b.disabled) return;
  const a = b.dataset.a === 'put' ? 'less' : 'cless';
  snd('chip');
  if (!action(a)(b.dataset)) draw();
});
let jcT = 0; // 輸入房號後等一等才去找
app.addEventListener('input', (e) => {
  const t = e.target,
    d = t.dataset;
  if (t.id === 'amt') {
    t.value = t.value.replace(/\D/g, '');
    S.amt = t.value;
    document.getElementById('give').disabled = !payOk();
  } else if (d.vs !== undefined) {
    t.value = t.value.replace(/\D/g, '');
    S.vs[d.vs] = t.value;
    document.getElementById('give').disabled = !payOk();
  } else if (t.id === 'maxv') {
    t.value = t.value.replace(/\D/g, '');
    maxType(inRoom() ? BD : S.board, t.value);
  } else if (t.id === 'cv') {
    t.value = t.value.replace(/\D/g, '');
    const c = S.board.cas || S.board.race;
    c.v = +t.value;
    app.querySelectorAll('[data-a=camt]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === c.v));
    keep();
  } else if (t.id === 'bamt') {
    t.value = t.value.replace(/\D/g, '');
    S.bamt = t.value;
    document.getElementById('bgo').disabled = !+S.bamt;
  } else if (t.id === 'pkv' || t.id === 'pksb') {
    t.value = t.value.replace(/\D/g, '');
    pkType(t);
  } else if (t.id === 'pkrg') {
    pkType(t);
  } else if (t.id === 'chip') {
    t.value = t.value.replace(/\D/g, '');
    S.chip = +t.value;
    app.querySelectorAll('[data-a=chip]').forEach((b) => b.setAttribute('aria-pressed', S.chip === +b.dataset.i));
  } else if (d.den !== undefined || t.id === 'cap') {
    t.value = t.value.replace(/\D/g, '');
    const v = +t.value;
    if (inRoom()) {
      if (t.id === 'cap') TB.rule.cap = v;
      else if (v) TB.rule.den[d.den] = v;
      return;
    }
    if (t.id === 'cap') S.cap = v;
    else if (v) {
      if (S.chip === S.den[d.den]) S.chip = v;
      S.den[d.den] = v;
    }
  } else if (t.id === 'jc' && NET.on) {
    t.value = t.value.replace(/\D/g, '');
    S.jc = t.value;
    NET.err = '';
    // 四個數字就去找。房號也可以有六個，所以等一等，看他會不會繼續打
    clearTimeout(jcT);
    const v = t.value,
      find = () => {
        if (S.jc !== v || cur() !== 'join' || S.jmode === 'new') return;
        goRoom(v);
        netDraw();
      };
    if (CODE.test(v) && v !== NET.code) jcT = setTimeout(find, v.length === 4 ? 600 : 0);
  } else if (d.n && inRoom()) return;
  else if (d.n) S.names[d.n] = t.value.trim() || '第' + (+d.n + 1) + '位';
  else if (t.id === 'jn') S.me = t.value;
  else if (t.id === 'rc') S.rc = t.value = t.value.replace(/\D/g, '');
  keep();
});
app.addEventListener('change', (e) => {
  if (e.target.dataset.n && inRoom()) {
    NET.msg = '';
    send({ k: 'edit', who: +e.target.dataset.n, name: e.target.value });
    e.target.blur();
    netDraw();
    return;
  }
  if (e.target.dataset.due) {
    action('dueskip')({ g: e.target.dataset.due, v: +!e.target.checked });
    draw();
  } else if (e.target.id === 'deal') {
    if (inRoom()) BD.deal = e.target.checked;
    else S.board.deal = e.target.checked;
    keep();
  } else if (e.target.id === 'from') {
    e.target.blur();
    S.from = +e.target.value;
    if (S.to === S.from) S.to = -1;
    S.msg = '';
    draw();
  }
});
app.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'maxv') e.target.blur();
  if (e.key === 'Enter' && e.target.id === 'amt' && payOk()) {
    action('give')({});
    draw();
  }
});
addEventListener('hashchange', () => {
  testEnd();
  if (!busy) draw();
  else setTimeout(draw, 950);
});
function start(d) {
  let o = d && d.names ? d : null;
  if (!o)
    try {
      o = JSON.parse(localStorage.getItem(KEY));
    } catch {}
  try {
    if (o && o.rounds && !o.tx)
      o.tx = o.rounds.flatMap((r) => settle(o.names.map((_, i) => r[i] || 0)).map(([a, b, v]) => ({ f: [a], t: b, v })));
    if (o) {
      delete o.rounds;
      delete o.draft;
      delete o.edit;
      if (!Array.isArray(o.gone)) o.gone = null;
    }
    if (o && !o.buy) {
      for (const k of ['chips', 'chip', 'fish', 'dice', 'board']) delete o[k];
      o.buy = o.names.map((_, i) => [null, 2000, 300, 800][i] ?? null);
      o.chips = o.buy.map((x) => x || 0);
    }
    if (o && o.board && o.board.v !== 3) o.board = null;
    eggOld(o);
    S = Object.assign(FRESH(), o || {});
    if (!Array.isArray(S.names) || !S.names.length) S.names = FRESH().names;
    if (!Array.isArray(S.av)) S.av = FRESH().av;
    const B = S.board;
    if (
      B &&
      (!Array.isArray(B.pos) ||
        !Array.isArray(B.cash) ||
        !Array.isArray(B.broke) ||
        !Array.isArray(B.items) ||
        !Array.isArray(B.jail) ||
        !Array.isArray(B.free) ||
        !Array.isArray(B.earn) ||
        !Array.isArray(B.paid) ||
        !Array.isArray(B.logs) ||
        !Array.isArray(B.d) ||
        !B.own ||
        B.pos.length !== S.names.length)
    )
      S.board = null;
  } catch (err) {
    console.error('start restore error:', err);
    S = FRESH();
  }
  S.fp = -1;
  while (S.av.length < S.names.length) S.av.push(freeAv());
  S.av.length = S.names.length;
  S.sure = 0;
  oldCheck();
  themeSet();
  try {
    draw();
  } catch (err) {
    console.error('start draw error, resetting corrupt solo save:', err);
    try {
      localStorage.removeItem(KEY);
    } catch {}
    S = FRESH();
    oldCheck();
    themeSet();
    draw();
  }
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => S);
hot?.ready ? hot.ready(start) : start(hot?.data);
netStart();
