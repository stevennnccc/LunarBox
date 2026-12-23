// 按鈕動作、輸入、啟動
/* ---------- 操作 ---------- */
const app = document.getElementById('app');
let busy = 0,
  lastT = '',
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
    (h === 'board' ? ((inRoom() ? BD.on : S.board && S.board.ph !== 'pick') ? ' wide' : ' pickp') : '') +
    (BD.on && BD.spec ? ' spec' : '');
  app.innerHTML = page(h);
  {
    const w = document.getElementById('wd');
    if (w) {
      if (lastT) {
        w.style.transform = lastT;
        void w.offsetWidth;
      }
      view();
      lastT = w.style.transform;
    }
  }
  keep();
  cue();
  if (BD.on) bdSync();
  bots();
  introAuto();
  if (h !== seen) {
    seen = h;
    scrollTo(0, 0);
  } else {
    const e = id ? document.getElementById(id) : q && app.querySelector(q);
    if (e) {
      e.focus({ preventScroll: true });
      if (e.setSelectionRange && e.type === 'text') e.setSelectionRange(e.value.length, e.value.length);
    }
  }
}
const reset = () => {
  S.board = null;
  clearBets();
  S.to = -1;
  S.from = 0;
  S.amt = '';
  S.gone = null;
  S.msg = '';
  S.pick = 0;
};
function log(p) {
  const v = +S.amt;
  if (!v || S.to < 0) return;
  S.gone = S.tx.slice();
  S.tx.push({ f: p, t: S.to, v, at: Date.now() });
  S.msg = `已記下：${p.length > 1 ? '每人' : S.names[p[0]]}給${S.names[S.to]} ${f(v)}`;
  S.to = -1;
  S.amt = '';
}
const A = {
  to(d) {
    S.to = S.to === +d.i ? -1 : +d.i;
    S.msg = '';
  },
  amt(d) {
    S.amt = d.i;
  },
  give() {
    log([S.from]);
  },
  all() {
    log(S.names.map((_, i) => i).filter((i) => i !== S.to));
  },
  drop(d) {
    S.gone = S.tx.slice();
    const x = S.tx.splice(d.i, 1)[0];
    S.msg = `已刪除：${who(x)}給${S.names[x.t]} ${f(x.v)}`;
    S.to = -1;
    scrollTo(0, 0);
  },
  undo() {
    S.tx = S.gone;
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
    S.tx = [];
    S.to = -1;
    S.msg = '已清空紀錄';
    scrollTo(0, 0);
  },
  copy(d) {
    const a = d.i === 'm',
      g = net(),
      t = (a ? tots() : g).map((v, i) => v + (S.mix ? (a ? g : tots())[i] : 0)),
      txt = ['LunarBox 結算', ...settle(t).map(([a, b, v]) => `${S.names[a]} 轉給 ${S.names[b]}：${f(v)}`)].join('\n'),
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
  bank(d) {
    S.bank = +d.i;
    clearBets();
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
    const G = S[d.g],
      x = G.st.pop();
    G.msg = '';
    if (!x) return;
    G.b[x[0]] -= x[1];
    if (!G.b[x[0]]) delete G.b[x[0]];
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
  roll(d) {
    const g = d.g,
      G = S[g],
      all = allBets(g);
    if (all.some((b, i) => sum(b) > S.chips[i]) || worst(g, all) > Math.max(0, S.chips[S.bank])) {
      Object.assign(G, { b: {}, st: [], o: null, msg: '本金有變，請重新下注' });
      return;
    }
    if (!allBets(g).some((b) => sum(b))) {
      G.msg = S.chips[S.bank] > 0 ? '還沒有人下注' : '莊家沒錢了，請換人做莊或加本金';
      return;
    }
    busy = 1;
    app.querySelectorAll('button').forEach((b) => (b.disabled = true));
    const r = [0, 0, 0].map(() => R(6) + (g === 'dice' ? 1 : 0)),
      w = all.map((b) => win(g, b, r)),
      n = r[0] + r[1] + r[2],
      tri = r[0] === r[1] && r[1] === r[2];
    w[S.bank] -= w.reduce((a, b) => a + b, 0);
    const me = w[0],
      on = sum(G.b) || S.bank === 0;
    showRoll(
      r,
      g,
      `莊家 ${E(S.names[S.bank])}開骰`,
      `<b>${g === 'dice' ? `${n} 點 ${tri ? '圍骰' : n > 10 ? '大' : '小'}` : r.map((x) => FACE[x]).join('、')}</b>${on ? `<strong class="${me > 0 ? 'up' : me < 0 ? 'dn' : ''}">${me > 0 ? `你贏了 ${f(me)}` : me < 0 ? `你輸了 ${f(-me)}` : '你打平'}</strong>` : ''}`,
      1,
    ).then(() => {
      busy = 0;
      G.r = r;
      G.w = w;
      w.forEach((v, i) => {
        S.chips[i] += v;
      });
      G.done = 1;
      G.msg = '';
      const X = S[g === 'dice' ? 'fish' : 'dice'];
      if (!X.done) Object.assign(X, { b: {}, st: [], o: null, msg: '' });
      if (g === 'dice') {
        G.hist.unshift([n, +tri]);
        G.hist.length = Math.min(20, G.hist.length);
      }
      draw();
    });
    return 1;
  },
  next(d) {
    const G = S[d.g];
    if (sum(G.b)) G.last = G.b;
    Object.assign(G, { b: {}, st: [], done: 0, o: null });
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
    S.board.max = +d.i;
  },
  bstart() {
    const B = S.board;
    if (B.deal) {
      dealOut();
      B.logs = ['每人派了兩間舖，由你先擲骰'];
    }
    festive();
    B.ph = 'deal';
  },
  tab(d) {
    S.board.tab = d.i;
  },
  who(d) {
    if (anim) return 1;
    const B = S.board;
    B.who = B.who === +d.i ? -1 : +d.i;
    B.view = -1;
    B.sub = '';
    zoom = B.who >= 0 || !B.turn;
    pan = [0, 0];
    zf[1] = 1;
    if (B.who >= 0 && innerWidth < 1000)
      setTimeout(() => document.querySelector('.ply')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  },
  findme() {
    const B = S.board;
    if (anim) return 1;
    B.view = -1;
    B.who = -1;
    B.foc = B.pos[0];
    zoom = 0;
    zf[0] = 1;
    pan = [0, 0];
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
  egg(d) {
    if (!drag && !anim && S.board.ph !== 'over') eggOpen(+d.i);
    return 1;
  },
  zoom() {
    zoom = !zoom;
    zf[1] = 1;
    pan = [0, 0];
  },
  news() {
    S.board.ph = 'roll';
    zoom = !S.board.turn;
  },
  broll() {
    turn();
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
    if (k === 4) {
      use(0, 4);
      beg(0);
    } else {
      B.sub = k === 2 ? 'remote' : 'place';
      if (k === 3) zoom = 1;
    }
  },
  cell(d) {
    const B = S.board,
      c = +d.i;
    if (anim || drag) return 1;
    if (B.sub === 'place') {
      if (use(0, 3)) B.block = c;
      B.sub = '';
      zoom = 0;
      return;
    }
    B.view = B.view === c ? -1 : c;
    B.who = -1;
    pan = [0, 0];
    if (B.view < 0) zoom = !B.turn;
    else {
      zoom = 0;
      scrollTo({ top: 0, behavior: 'smooth' });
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
  ego() {
    S.ego = !S.ego;
  },
  ega() {
    S.eggs.push({ n: '', w: '' });
  },
  egd(d) {
    S.eggs.splice(+d.i, 1);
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
  mute() {
    S.mute = !S.mute;
    if (!S.mute) snd('coin');
  },
  pass() {
    buy(0);
  },
  shop(d) {
    shop(+d.i);
  },
  card() {
    card();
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
    S.board.tr = { j: 1, g: [], t: [], v: 0 };
  },
  build(d) {
    const B = S.board,
      c = +d.i;
    if (!canBuild(0, c) || B.cash[0] < bcost(c)) return;
    B.cash[0] -= bcost(c);
    own(c)[1]++;
    built(0, c);
  },
  sellh(d) {
    const c = +d.i,
      m = mine(0, C[c][3]).filter((x) => own(x)[1] > own(c)[1]).length;
    if (m || !own(c)[1]) return;
    own(c)[1]--;
    S.board.cash[0] += C[c][2] / 4;
  },
  mort(d) {
    const c = +d.i;
    if (!canMort(0, c)) return;
    own(c)[2] = 1;
    S.board.cash[0] += C[c][2] / 2;
  },
  redeem(d) {
    const c = +d.i,
      v = R10(C[c][2] * 0.55);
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
    pay(0, 100);
    B.jail[0] = 0;
    say(`${S.names[0]}付 100 離開差館`);
  },
  usefree() {
    const B = S.board;
    B.free[0]--;
    B.jail[0] = 0;
    say(`${S.names[0]}用了保釋紙`);
  },
  cface(d) {
    const c = S.board.cas || S.board.race;
    c.f = c.f === +d.i ? -1 : +d.i;
  },
  camt(d) {
    (S.board.cas || S.board.race).v = +d.i;
  },
  croll() {
    game();
  },
  ccont() {
    S.board.cas = S.board.race = null;
    end();
  },
  again() {
    const o = S.board,
      B = newBoard();
    B.max = o.max;
    B.deal = o.deal;
    zoom = 0;
    pan = [0, 0];
    S.board = B;
  },
};
// 雙指縮放和滑鼠滾輪
const pt = new Map();
let gap = 0;
const gd = () => {
  const [a, b] = [...pt.values()];
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
};
app.addEventListener(
  'pointerdown',
  (e) => {
    if (!e.target.closest('.cam')) return;
    if (e.isPrimary) pt.clear();
    pt.set(e.pointerId, [e.clientX, e.clientY]);
    if (pt.size === 2) gap = gd();
  },
  true,
);
addEventListener('pointermove', (e) => {
  if (!pt.has(e.pointerId)) return;
  pt.set(e.pointerId, [e.clientX, e.clientY]);
  if (pt.size === 2 && !anim) {
    drag = 1;
    const g = gd(),
      [a, b] = [...pt.values()];
    if (gap) zoomBy(g / gap, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    gap = g;
  }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => pt.delete(e.pointerId));
app.addEventListener(
  'wheel',
  (e) => {
    if (!e.target.closest('.cam') || e.target.closest('.crd')) return;
    e.preventDefault();
    if (!anim) zoomBy(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) / 500), [e.clientX, e.clientY]);
  },
  { passive: false },
);
app.addEventListener('pointerdown', (e) => {
  drag = 0;
  const c = e.target.closest('.cam');
  if (!c || anim || e.target.closest('.crd,.zm,.zb') || pt.size > 1) return;
  const x = e.clientX,
    y = e.clientY,
    p = pan.slice(),
    w = document.getElementById('wd'),
    s = zoom && zf[1] < 1.01 ? 0 : 1;
  const id = e.pointerId,
    mv = (e) => {
      if (e.pointerId !== id || pt.size > 1) return;
      const dx = e.clientX - x,
        dy = e.clientY - y;
      if (!drag && Math.hypot(dx, dy) < 8) return;
      drag = 1;
      if (!s) return;
      w.style.transition = 'none';
      pan = [Math.max(-900, Math.min(900, p[0] + dx / vs)), Math.max(-900, Math.min(900, p[1] + (dy / vs) * (zoom ? 1 : 1.3)))];
      view();
    },
    up = () => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      w.style.transition = '';
    };
  addEventListener('pointermove', mv);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});
addEventListener('resize', () => {
  if (cur() === 'board') view();
});
app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b && !busy && !b.disabled) {
    const a = b.dataset.a;
    if (['put', 'chip', 'bid'].includes(a)) snd('chip');
    else if (['give', 'all', 'buyin', 'topup'].includes(a)) snd('coin');
    if (!action(a)(b.dataset)) draw();
  }
});
app.addEventListener('input', (e) => {
  const t = e.target,
    d = t.dataset;
  if (t.id === 'amt') {
    t.value = t.value.replace(/\D/g, '');
    S.amt = t.value;
    for (const i of ['give', 'all']) {
      const b = document.getElementById(i);
      if (b) b.disabled = !+S.amt;
    }
  } else if (d.eg) {
    S.eggs[+d.eg][d.f] = t.value;
    keep();
  } else if (t.id === 'cv') {
    t.value = t.value.replace(/\D/g, '');
    const c = S.board.cas || S.board.race;
    c.v = +t.value;
    app.querySelectorAll('[data-a=camt]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === c.v));
    app.querySelector('[data-a=croll]').disabled = badBet(c);
    keep();
  } else if (t.id === 'bamt') {
    t.value = t.value.replace(/\D/g, '');
    S.bamt = t.value;
    document.getElementById('bgo').disabled = !+S.bamt;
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
    if (t.value.length === 6 && t.value !== NET.code) {
      goRoom(t.value);
      netDraw();
    }
  } else if (d.n && inRoom()) return;
  else if (d.n) S.names[d.n] = t.value.trim() || '第' + (+d.n + 1) + '位';
  else if (t.id === 'jn') S.me = t.value;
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
  if (e.target.id === 'mix') {
    S.mix = e.target.checked;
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
  if (e.key === 'Enter' && e.target.id === 'amt' && +S.amt) {
    action('give')({});
    draw();
  }
});
addEventListener('hashchange', () => {
  if (!busy) draw();
  else setTimeout(draw, 950);
});
function start(d) {
  let o = d && d.names ? d : null;
  if (!o)
    try {
      o = JSON.parse(localStorage.getItem(KEY));
    } catch {}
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
  S = Object.assign(FRESH(), o || {});
  S.fp = -1;
  while (S.av.length < S.names.length) S.av.push(freeAv());
  S.av.length = S.names.length;
  S.sure = 0;
  themeSet();
  draw();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => S);
hot?.ready ? hot.ready(start) : start(hot?.data);
netStart();
