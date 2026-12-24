// 大話骰的畫面，真人房間和測試模式共用。規則在 js/liar-rules.js
// 只屬於這部手機：q f z 準備叫的數、t 是為哪一步準備的、hide 蓋住自己的骰、err 未能做到的原因
// n 和 ph 是上一次畫面的階段，用來分出是不是剛剛搖骰或開盅；t0 是動畫由幾時開始；since 是輪到這個人有幾耐
const LI = {
  q: 0,
  f: 2,
  z: false,
  t: -1,
  hide: 0,
  err: '',
  n: -1,
  ph: '',
  t0: 0,
  since: 0,
  tm: 0,
  bot: 0,
  botT: null,
  rows: 0,
  told: true,
  own: false,
};
const LSHAKE = 900, // 搖盅的時間，毫秒
  LROW = 650; // 開盅時逐個人揭開，每人隔多久
// 測試模式：座位編號就是人的編號，0 是自己，其他是電腦。骰子只存在這部手機
const liSolo = () => {
  if (!S.liar) {
    S.liar = { lr: LiarRules.fresh(), sec: { n: 0, h: {} } };
    S.liar.lr.p = S.names.map((_, i) => i);
  }
  return S.liar;
};
const liNow = () => {
  if (!inRoom()) {
    const { lr, sec } = liSolo();
    return {
      lr,
      me: 0,
      d: sec.h[0],
      on: () => true,
      live: true,
      p: (i) => ({ name: S.names[i], av: S.av[i], col: COL0[i % COL0.length] }),
    };
  }
  const lr = look().lr || LiarRules.fresh();
  return {
    lr,
    me: NET.me,
    d: NET.hand?.n === lr.n ? NET.hand.d : null,
    on: (id) => NET.online.includes(id),
    live: NET.st === 'on',
    p: (id) => {
      const k = NET.room.people.findIndex((x) => x.id === id);
      return { ...NET.room.people[k], col: COL0[Math.max(0, k) % COL0.length] };
    },
  };
};
const liAv = (p) => `<span class="av" style="border-color:${p.col}" aria-hidden="true">${avp(p.av)}</span>`;
// 一個叫法：5 個 [四點骰] 齋。骰面旁邊的點數給讀屏用
const liCall = (c) => `<span class="lcl"><b class="num">${c.q}</b> 個${mini(c.f)}${c.z ? '<em>齋</em>' : ''}</span>`;
const liSay = (c) => `${c.q} 個 ${c.f}${c.z ? ' 齋' : ''}`;
const liLater = (ms) => {
  clearTimeout(LI.tm);
  LI.tm = setTimeout(() => cur() === 'liar' && netDraw(), Math.max(30, ms));
};
const liWait = (lr) => Date.now() - LI.since > LiarRules.SLOW && lr.ph !== 'idle';

// 每次重畫先看看局勢變了什麼：播音效、準備好叫數、由頭播動畫
function liTrack({ lr, me }) {
  const was = LI.t,
    first = LI.n < 0 || !document.querySelector('.pg-liar');
  if (was !== lr.t) {
    LI.t = lr.t;
    LI.err = '';
    LI.since = Date.now();
    const c = LiarRules.next(lr);
    LI.own = false;
    if (c && lr.ph === 'play') Object.assign(LI, c);
    if (!first && lr.ph === 'play' && lr.call) snd('chip');
    if (!first && lr.turn === me && lr.call) snd('turn');
  }
  if (LI.n !== lr.n || LI.ph !== lr.ph) {
    // 剛打開這一頁就直接顯示結果，不補播
    LI.t0 = first || calm() ? 0 : Date.now();
    if (LI.t0 && lr.ph === 'play') snd('shake');
    Object.assign(LI, { n: lr.n, ph: lr.ph, rows: 0, told: first });
  }
}

/* ---------- 畫面 ---------- */
// 自己的骰一直在操作面板最上面，叫數時不用滑也看得到
const liMine = (d) =>
  `<div class="lmy"><div class="lds" role="img" aria-label="我的骰：${LI.hide ? '已蓋住' : d.join('、')}">${d.map((n) => (LI.hide ? '<i class="lq"></i>' : mini(n))).join('')}</div><button data-a="lhide">${LI.hide ? '打開看' : '蓋住'}</button></div>`;
// 輪流的次序、每人最後叫了什麼、輸了幾多
const liRing = ({ lr, me, p, on }) =>
  `<ol class="lrg">${lr.in
    .map((id) => {
      const x = p(id),
        c = lr.log.filter((y) => y.by === id).pop();
      return `<li class="${lr.turn === id ? 'now' : ''}" ${lr.turn === id ? 'aria-current="true"' : ''}>${liAv(x)}<span><b>${id === me ? '我' : E(x.name)}</b>${on(id) ? (c ? liCall(c) : '<small>未叫</small>') : '<small class="lof">離線</small>'}</span></li>`;
    })
    .join('')}</ol>`;
const liPlay = (G) => {
  const { lr, p, me, d, on } = G,
    c = lr.call,
    who = p(lr.turn),
    left = LI.t0 ? LSHAKE - (Date.now() - LI.t0) : 0;
  if (left > 0) liLater(left);
  return `<section class="table ltb"><div class="row ltp"><span class="x">第 ${lr.n} 鋪，全場 ${LiarRules.most(lr)} 粒骰</span><em class="${c?.z ? 'z' : ''}">${c?.z ? '齋：1 不是百搭' : '1 是百搭'}</em></div>
<div class="lnow">${c ? `<small>${c.by === me ? '我' : E(p(c.by).name)}叫</small>${liCall(c)}` : `<b>${lr.turn === me ? '由你先叫' : zh`由${E(who.name)}先叫`}</b>`}</div>${liRing(G)}</section>
<div class="dock ldk">${
    !d || !lr.in.includes(me)
      ? lr.p.includes(me)
        ? '<p class="lw">這一鋪已經開始，下一鋪就有你。</p>'
        : '<p class="lw">你在旁觀。入座之後，下一鋪就可以玩。</p><button class="go" data-a="lsit">入座</button>'
      : left > 0
        ? `<div class="shake">${CUP}</div>`
        : `${liMine(d)}${LI.err ? `<p class="lerr" role="alert">${E(LI.err)}</p>` : ''}${lr.turn === me ? liBid(G) : liIdle(G, who, on)}`
  }</div>`;
};
// 劈：任何時候都可以，要按兩次，因為輸了計雙倍
const liCut = (lr, me) =>
  lr.call && lr.call.by !== me
    ? `<button data-a="lcut" class="lct ${S.sure === 'lcut' ? 'on' : ''}">${S.sure === 'lcut' ? '再按一次劈' : '劈'}<small>輸贏雙倍</small></button>`
    : '';
const liIdle = ({ lr, me }, who, on) => {
  const away = !on(lr.turn),
    skip = away || liWait(lr),
    cut = liCut(lr, me);
  if (!skip) liLaterSlow();
  return `<p class="lw" role="status">${zh`等${E(who.name)}叫`}${away ? '（離線）' : ''}</p>${cut || skip ? `<div class="row">${cut}${skip ? '<button data-a="lskip" class="x">跳過他</button>' : ''}</div>` : ''}`;
};
// 等了很久就多一個「跳過」掣
const liLaterSlow = () => {
  if (Date.now() - LI.t0 > LSHAKE) liLater(LI.since + LiarRules.SLOW + 200 - Date.now());
};
// 輪到自己：數目、點數、齋，再按叫
const liBid = ({ lr, me, d }) => {
  const c = lr.call,
    can = LiarRules.next(lr),
    low = LiarRules.callError(lr, { ...LI, q: LI.q - 1 }) !== '',
    own = d.filter((x) => LiarRules.hit(x, LI.f, LI.z)).length;
  return `<p class="lw me" role="status">輪到你！${can ? (LI.hide ? '' : `<small>你自己有 ${own} 個 ${LI.f}</small>`) : '<small>已經叫到最大，只可以開</small>'}</p>${
    can
      ? `<div class="lbq"><button data-a="lq" data-i="-1" aria-label="少一個" ${low ? 'disabled' : ''}>−</button><b><span class="num">${LI.q}</span> 個</b><button data-a="lq" data-i="1" aria-label="多一個" ${LI.q >= LiarRules.most(lr) ? 'disabled' : ''}>＋</button><button data-a="lz" class="lz" aria-pressed="${LI.z}" ${c?.z || LI.f === 1 ? 'disabled' : ''}>齋<small>${LI.z ? '1 不是百搭' : '未叫齋'}</small></button></div>
<div class="lbf">${[2, 3, 4, 5, 6, 1].map((n) => `<button data-a="lf" data-i="${n}" aria-label="${n} 點" aria-pressed="${LI.f === n}">${mini(n)}</button>`).join('')}</div>`
      : ''
  }<div class="row lgo">${c ? `<button data-a="lopen" class="lop">開<small>不信</small></button>${liCut(lr, me)}` : ''}${can ? `<button class="go x" data-a="lcall">叫 ${liSay(LI)}</button>` : ''}</div>`;
};
// 開盅：逐個人揭開，一路數，最後才講輸贏
const liShow = (G) => {
  const { lr, p, me } = G,
    L = lr.last,
    c = L.call,
    N = lr.in.length,
    k = LI.t0 ? Math.min(N + 1, Math.floor((Date.now() - LI.t0) / LROW)) : N + 1,
    done = k > N,
    open = lr.in.slice(0, k),
    n = LiarRules.count(Object.fromEntries(open.map((id) => [id, L.h[id]])), c.f, c.z),
    name = (id) => (id === me ? '你' : E(p(id).name));
  if (!done) liLater(LI.t0 + (k + 1) * LROW - Date.now());
  if (!LI.told && k > LI.rows) {
    LI.rows = k;
    if (!done) snd('chip');
    else {
      LI.told = true;
      snd(L.lose === me ? 'lose' : [L.by, c.by].includes(me) ? 'win' : 'result');
    }
  }
  const next = LiarRules.starter(lr),
    mine = !inRoom() || !next || next === me || !G.on(next) || liWait(lr),
    ready = lr.p.filter((id) => G.on(id)).length >= LiarRules.MIN;
  if (done && !mine) liLaterSlow();
  return `<div class="lcol"><section class="table ltb"><p class="lwho">${zh`${name(L.by)}${L.cut ? '劈' : '開'}${name(c.by)}：`}${liCall(c)}</p><div class="lsum" role="status"><span>全場有</span><b class="num">${n}</b><span>個</span>${mini(c.f)}</div>
<p class="lres ${done ? (L.lose === me ? 'dn' : 'up') : ''}" role="status">${done ? `<b>${zh`${name(L.lose)}輸${L.v > 1 ? '，計 2 次' : ''}`}</b><small>${L.real >= c.q ? `夠 ${c.q} 個，叫的人沒有吹牛` : `不夠 ${c.q} 個，叫的人吹牛`}</small>` : '<small>逐個揭開…</small>'}</p></section>
<section class="card lhs">${lr.in
    .map(
      (id, i) =>
        `<div class="row ${done && L.lose === id ? 'lo' : ''}">${liAv(p(id))}<b class="x">${id === me ? '我' : E(p(id).name)}</b><span class="lds" ${i < k ? `role="img" aria-label="${L.h[id].join('、')}"` : ''}>${L.h[id].map((x) => (i < k ? `<i class="${LiarRules.hit(x, c.f, c.z) ? 'ok' : 'no'}">${mini(x)}</i>` : '<i class="lq"></i>')).join('')}</span></div>`,
    )
    .join('')}</section></div>
<div class="dock ldk">${LI.err ? `<p class="lerr" role="alert">${E(LI.err)}</p>` : ''}${
    !lr.p.includes(me)
      ? '<button class="go" data-a="lsit">入座</button>'
      : mine
        ? `<button class="go" data-a="lgo" ${done && ready && G.live ? '' : 'disabled'}>${ready ? `下一鋪${next === me ? '，由你先叫' : ''}` : '等其他人回來'}</button>`
        : `<p class="lw" role="status">${zh`等${E(p(next).name)}開下一鋪`}</p>`
  }</div>`;
};
const liStart = ({ lr, me, on, live }) => {
  const sat = lr.p.includes(me),
    ready = lr.p.filter((id) => on(id)).length >= LiarRules.MIN;
  return `<section class="table ltb lidle">${CUP}<p role="status">${lr.off ? `${E(lr.off)}。` : ''}${sat ? (ready ? '人齊就可以搖骰' : '等其他人入座。最少要兩個人先玩得。') : '每人五粒骰，只看到自己的。輪流叫數，不信就開。'}</p></section>
<div class="dock ldk">${LI.err ? `<p class="lerr" role="alert">${E(LI.err)}</p>` : ''}${sat ? `<button class="go" data-a="lgo" ${ready && live ? '' : 'disabled'}>搖骰開始</button>` : `<button class="go" data-a="lsit" ${live ? '' : 'disabled'}>入座</button>`}</div>`;
};
// 入座的人和累計輸了幾多
const liScore = ({ lr, me, p, on }) =>
  `<section class="card"><h2>各人輸了幾次</h2>${
    lr.p.length
      ? `<div class="lsc">${lr.p.map((id) => `<div>${liAv(p(id))}<span class="x"><b>${id === me ? '我' : E(p(id).name)}</b>${id && !inRoom() ? '<small class="pcs">電腦</small>' : ''}${on(id) ? '' : '<small class="lof">離線</small>'}</span><b class="num">${lr.lost[id] || 0}</b></div>`).join('')}</div>`
      : '<p>還沒有人入座。</p>'
  }<p class="sm">輸了要做什麼，你們自己講好。劈輸計 2 次。</p>${
    lr.p.includes(me) && lr.ph !== 'play'
      ? `<div class="row wrap">${inRoom() ? '<button class="x" data-a="lup">離座</button>' : ''}<button class="x" data-a="lzero">${S.sure === 'lzero' ? '再按一次清零' : '由零開始'}</button></div>`
      : ''
  }</section>`;
function liarPage(bar) {
  const G = liNow();
  liTrack(G);
  const { ph } = G.lr;
  return `${head('大話骰')}${bar}${ph === 'play' ? liPlay(G) : ph === 'show' ? liShow(G) : liStart(G)}${liScore(G)}`;
}
V.liar = () => liarPage('');
RV.liar = () => liarPage(netBar());

/* ---------- 按鈕 ---------- */
const liSend = (op) => {
  LI.err = '';
  const { lr } = liNow();
  if (inRoom()) {
    if (NET.st !== 'on') LI.err = '未連線，連線後才可以玩';
    else send({ k: 'lr', t: lr.t, ...op });
    return;
  }
  const by = op.a === 'go' ? LiarRules.starter(lr) : 0;
  LI.err = LiarRules.step(lr, { t: lr.t, ...op }, by, { rnd: R, sec: liSolo().sec, now: Date.now() });
};
// 改準備叫的數。太細就自動加到剛好夠大，所以「叫」一定按得
const liSet = (o) => {
  const { lr } = liNow();
  Object.assign(LI, o);
  if (LI.f === 1) LI.z = true;
  else if (o.f && !lr.call?.z && !LI.own) LI.z = false;
  while (LI.q < LiarRules.most(lr) && LiarRules.callError(lr, LI)) LI.q++;
};
const LIA = {
  lsit: () => liSend({ a: 'sit' }),
  lup: () => liSend({ a: 'up' }),
  lgo: () => liSend({ a: 'go' }),
  lhide() {
    LI.hide = LI.hide ? 0 : 1;
  },
  lq: (d) => liSet({ q: LI.q + +d.i }),
  lf: (d) => liSet({ f: +d.i }),
  lz() {
    LI.own = !LI.z; // 自己選了齋：換點數時保留
    liSet({ z: !LI.z });
  },
  lcall() {
    const { q, f, z } = LI;
    liSend({ a: 'call', q, f, z });
  },
  lopen: () => liSend({ a: 'open' }),
  lcut() {
    if (sure2('lcut')) liSend({ a: 'cut' });
  },
  lskip: () => liSend({ a: 'skip' }),
  lzero() {
    if (sure2('lzero')) liSend({ a: 'zero' });
  },
};
Object.assign(RA, LIA);

/* ---------- 電腦對手，只在測試模式 ---------- */
// 其他人的骰未知，有至少 k 粒中的機會
const liOdds = (n, k, p) => {
  if (k <= 0) return 1;
  let sum = 0,
    c = 1;
  for (let i = 0; i <= n; i++) {
    if (i >= k) sum += c * p ** i * (1 - p) ** (n - i);
    c = (c * (n - i)) / (i + 1);
  }
  return sum;
};
// 電腦只用自己的五粒來想，不會偷看
const liBot = (lr, d) => {
  const rest = LiarRules.most(lr) - LiarRules.DICE,
    sure = (c) => liOdds(rest, c.q - d.filter((x) => LiarRules.hit(x, c.f, c.z)).length, c.z ? 1 / 6 : 1 / 3),
    o = lr.call,
    q = o ? o.q : LiarRules.least(lr),
    L = [];
  for (const n of [q, q + 1])
    for (const f of [2, 3, 4, 5, 6, 1])
      for (const z of f === 1 ? [true] : [false, true]) if (!LiarRules.callError(lr, { q: n, f, z })) L.push({ q: n, f, z });
  // 加少少隨機，有時會車大炮
  const best = L.map((c) => [sure(c) - (c.z ? 0.05 : 0) + R(100) / 400, c]).sort((a, b) => b[0] - a[0])[0];
  if (o) {
    const no = 1 - sure(o);
    if (!best || no > 0.6 || no > best[0]) return { a: no > 0.93 ? 'cut' : 'open' };
  }
  return { a: 'call', ...best[1] };
};
const liBots = (again) => {
  if (cur() !== 'liar' || inRoom() || (NET.on && !NET.test)) {
    clearTimeout(LI.bot);
    LI.botT = null;
    return;
  }
  const { lr, sec } = liSolo(),
    t = lr.t;
  // 同一步已經在等就不用由頭等過，否則一重畫就會拖慢
  if (LI.botT === t && again !== true) return;
  clearTimeout(LI.bot);
  LI.botT = t;
  if (lr.ph !== 'play' || !lr.turn) return;
  LI.bot = setTimeout(
    () => {
      if (S.liar?.lr !== lr || lr.t !== t || cur() !== 'liar') return;
      if (document.querySelector('dialog')) return liBots(true);
      LiarRules.step(lr, { t, ...liBot(lr, sec.h[lr.turn]) }, lr.turn, { rnd: R, sec, now: Date.now() });
      draw();
    },
    (LI.t0 && lr.log.length === 0 ? LSHAKE : 0) + 1400,
  );
};
// motion.js 在這個檔案之後才載入
addEventListener('DOMContentLoaded', () => afterDraw.push(liBots));
