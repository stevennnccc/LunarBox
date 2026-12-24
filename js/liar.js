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
  due: 0,
  bot: 0,
  botT: null,
  rows: 0,
  told: true,
  own: false,
};
const LSHAKE = 900, // 搖盅的時間，毫秒
  LLIFT = 900, // 全枱一起揭盅的時間
  LROW = 650; // 開盅後逐個人數，每人隔多久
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
  // 一次畫面可能有幾件事要等，只等最早那件，到時會重新計過
  const at = Date.now() + Math.max(30, ms);
  if (LI.due && LI.due <= at) return;
  clearTimeout(LI.tm);
  LI.due = at;
  LI.tm = setTimeout(() => cur() === 'liar' && netDraw(), at - Date.now());
};
const liWait = (lr) => Date.now() - LI.since > LiarRules.SLOW && lr.ph !== 'idle';

// 每次重畫先看看局勢變了什麼：播音效、準備好叫數、由頭播動畫
function liTrack({ lr, me }) {
  clearTimeout(LI.tm);
  LI.due = 0;
  liSpeak.ready();
  const was = LI.t,
    first = LI.n < 0 || !document.querySelector('.pg-liar');
  if (was !== lr.t) {
    LI.t = lr.t;
    LI.err = '';
    LI.since = Date.now();
    const c = LiarRules.next(lr);
    LI.own = false;
    if (c && lr.ph === 'play') Object.assign(LI, c);
    // 有人叫數就讀出來；輪到自己的提示音等讀完才響
    if (!first && lr.ph === 'play' && lr.call) {
      snd('put');
      const said = liSayCall(lr.call);
      if (lr.turn === me) setTimeout(() => LI.t === lr.t && snd('turn'), said ? 1500 : 200);
    }
    if (!first && lr.ph === 'show') {
      snd('slam');
      liSpeak.say(lr.last.cut ? 'cut' : 'open');
    }
  }
  if (LI.n !== lr.n || LI.ph !== lr.ph) {
    // 剛打開這一頁就直接顯示結果，不補播
    LI.t0 = first || calm() ? 0 : Date.now();
    if (LI.t0 && lr.ph === 'play') snd('shake');
    Object.assign(LI, { n: lr.n, ph: lr.ph, rows: 0, told: first });
  }
}

/* ---------- 叫數的聲音 ---------- */
// audio/calls.mp3 是預先錄好的粵語，每 1.5 秒一格：2 至 40 個、1 至 6 點、齋、開、劈。由 tools/voice.py 產生
const liSpeak = (() => {
  const SLOT = 1.5,
    NAMES = [...Array.from({ length: 39 }, (_, i) => 'q' + (i + 2)), ...[1, 2, 3, 4, 5, 6].map((f) => 'f' + f), 'z', 'open', 'cut'];
  let buf = null,
    busy = null,
    now = [];
  const cuts = {}; // 每格實際有聲的起點和長度，首次播放時量度
  const load = () =>
    (busy ||= fetch('audio/calls.mp3')
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => ac.decodeAudioData(b))
      .then((b) => (buf = b))
      .catch(() => (busy = null)));
  const cut = (k) =>
    (cuts[k] ||= (() => {
      const x = buf.getChannelData(0),
        a = Math.round(NAMES.indexOf(k) * SLOT * buf.sampleRate),
        b = Math.min(x.length, a + Math.round(SLOT * buf.sampleRate));
      let i = a,
        j = b - 1;
      while (i < b && Math.abs(x[i]) < 0.012) i++;
      while (j > i && Math.abs(x[j]) < 0.012) j--;
      return { from: Math.max(0, i / buf.sampleRate - 0.02), len: (j - i) / buf.sampleRate + 0.05 };
    })());
  return {
    ready: () => !window.LB_ALONE && !S.mute && audioOn() && !buf && load(),
    // 回傳有沒有讀出。未下載好或者關了聲音就沒有，由音效代替
    say(...L) {
      if (S.mute || !buf || !audioOn() || ac.state !== 'running' || document.hidden || document.querySelector('#intro')) return false;
      now.forEach((s) => s.stop());
      now = [];
      volSet('say', 1, 0.001);
      music.duck('call');
      let t = ac.currentTime + 0.12;
      for (const k of L) {
        const c = cut(k),
          s = ac.createBufferSource();
        s.buffer = buf;
        s.connect(outOf('say'));
        s.start(t, c.from, c.len);
        t += c.len;
        now.push(s);
      }
      return true;
    },
  };
})();
const liSayCall = (c) => liSpeak.say('q' + c.q, 'f' + c.f, ...(c.z && c.f !== 1 ? ['z'] : []));

/* ---------- 畫面 ---------- */
// 圍枱的位置，直行 1 至 3、橫行 1 至 3。自己（旁觀就是第一個人）坐最下面中間，其他人順時針，中間那格寫現在叫的數
const LSEAT = {
  0: [],
  1: ['1/2'],
  2: ['1/1', '1/3'],
  3: ['2/1', '1/2', '2/3'],
  4: ['2/1', '1/1', '1/3', '2/3'],
  5: ['2/1', '1/1', '1/2', '1/3', '2/3'],
  6: ['3/1', '2/1', '1/1', '1/3', '2/3', '3/3'],
  7: ['3/1', '2/1', '1/1', '1/2', '1/3', '2/3', '3/3'],
};
// 一張枱：ids 圍枱的人，seat 每個人面前的東西，mid 枱中間
const liTable = ({ me, p, on }, ids, seat, mid, cls) => {
  const s = Math.max(0, ids.indexOf(me)),
    L = [...ids.slice(s), ...ids.slice(0, s)],
    at = ['3/2', ...(LSEAT[L.length - 1] || [])];
  return `<div class="lfe" style="--e:-${LI.t0 ? Date.now() - LI.t0 : 9999}ms;--s:-${Date.now() - LI.since}ms"><ol class="lrg">${L.map(
    (id, i) => {
      const x = p(id);
      return `<li class="${cls(id)}" style="grid-area:${at[i]}">${seat(id, `<span class="lhd">${liAv(x)}</span>`, `<b class="lnm">${id === me ? '我' : E(x.name)}</b>${on(id) ? '' : '<small class="lof">離線</small>'}`)}</li>`;
    },
  ).join('')}</ol><div class="lmid" role="status">${mid}</div></div>`;
};
// 真人房間多了連線狀態和表情兩行，所以較高的手機也要縮細
const liSmall = () => (innerWidth < 1000 && innerHeight < (inRoom() ? 780 : 650) ? 'sm' : '');
const LCUP = CUP.replace('role="img" aria-label="骰盅蓋着"', 'aria-hidden="true"');
// 自己的骰一直在操作面板最上面，叫數時不用滑也看得到
const liMine = (d) =>
  `<div class="lmy"><div class="lds" role="img" aria-label="我的骰：${LI.hide ? '已蓋住' : d.join('、')}">${d.map((n) => (LI.hide ? '<i class="lq"></i>' : mini(n))).join('')}</div><button data-a="lhide">${LI.hide ? '打開看' : '蓋住'}</button></div>`;
// 叫完之後還要等幾耐：left 是毫秒，0 就不用等。下一位要多等一點，讓網絡慢的人趕得及開
const liHold = ({ lr, me, on }) => {
  if (!LiarRules.undecided(lr, (id) => !on(id)).length) return 0;
  return Math.max(0, lr.w * 1000 + (lr.turn === me ? 600 : 0) - (Date.now() - LI.since));
};
const liPlay = (G) => {
  const { lr, p, me, d, on } = G,
    c = lr.call,
    who = p(lr.turn),
    left = LI.t0 ? LSHAKE - (Date.now() - LI.t0) : 0,
    hold = liHold(G),
    sec = Math.min(lr.w, Math.ceil(hold / 1000));
  if (left > 0) liLater(left);
  if (hold) liLater(hold % 1000 || 1000);
  const mid = c
    ? `<small class="lby">${c.by === me ? '我' : E(p(c.by).name)}叫</small>${liCall(c)}${hold ? `<span class="lcd" style="--w:${lr.w}s;--p:-${Math.min(lr.w * 1000, Date.now() - LI.since)}ms"><i></i><b>有沒有人開？${sec}</b></span>` : `<small class="lto ${lr.turn === me ? 'me' : ''}">${lr.turn === me ? '輪到你！' : zh`輪到${E(who.name)}`}</small>`}`
    : `<b class="${lr.turn === me ? 'lto me' : ''}">${lr.turn === me ? '由你先叫！' : zh`由${E(who.name)}先叫`}</b>`;
  return `<section class="table ltb ${liSmall()}"><div class="row ltp"><span class="x">第 ${lr.n} 鋪，全場 ${LiarRules.most(lr)} 粒骰</span><em class="${c?.z ? 'z' : ''}">${c?.z ? '齋：1 不是百搭' : '1 是百搭'}</em></div>${liTable(
    G,
    lr.in,
    (id, av, name) => {
      const x = lr.log.filter((y) => y.by === id).pop(),
        yes = lr.ok?.includes(id);
      return `<span class="lps">${av}<span class="lcu">${LCUP}</span>${yes ? '<em class="lye">信</em>' : ''}</span><span class="ltg">${name}</span>${x ? `<span class="lbb ${c.by === id ? 'new' : ''}">${liCall(x)}</span>` : ''}`;
    },
    mid,
    (id) => `${lr.turn === id && !hold ? 'now' : ''} ${left > 0 ? 'shk' : ''}`,
  )}</section>
<div class="dock ldk ${lr.turn === me && !hold ? 'my' : ''}">${
    !d || !lr.in.includes(me)
      ? lr.p.includes(me)
        ? '<p class="lw">這一鋪已經開始，下一鋪就有你。</p>'
        : '<p class="lw">你在旁觀。入座之後，下一鋪就可以玩。</p><button class="go" data-a="lsit">入座</button>'
      : left > 0
        ? `<div class="shake">${CUP}</div>`
        : `${liMine(d)}${LI.err ? `<p class="lerr" role="alert">${E(LI.err)}</p>` : ''}${lr.turn === me ? liBid(G, sec) : liIdle(G, who, on, hold)}`
  }</div>`;
};
// 劈：任何時候都可以，要按兩次，因為輸了計雙倍
const liCut = (lr, me) =>
  lr.call && lr.call.by !== me
    ? `<button data-a="lcut" class="lct ${S.sure === 'lcut' ? 'on' : ''}">${S.sure === 'lcut' ? '再按一次' : '劈'}<small>輸贏雙倍</small></button>`
    : '';
const LOPEN = '<button data-a="lopen" class="lop">開<small>不信</small></button>';
const liIdle = ({ lr, me }, who, on, hold) => {
  const away = !on(lr.turn),
    skip = away || liWait(lr),
    cut = liCut(lr, me),
    mine = hold && lr.call.by !== me && !lr.ok.includes(me);
  if (!skip) liLaterSlow();
  return `<p class="lw" role="status">${
    mine
      ? '信不信他？'
      : hold
        ? lr.call.by === me
          ? '看看有沒有人開你'
          : '你信了，等其他人決定'
        : `${zh`等${E(who.name)}叫`}${away ? '（離線）' : ''}`
  }</p>${
    cut || skip
      ? `<div class="row lgo">${mine ? LOPEN : ''}${cut}${mine ? '<button class="go x two lok" data-a="lok">信<small>不開</small></button>' : ''}${skip && !hold ? '<button data-a="lskip" class="x">跳過他</button>' : ''}</div>`
      : ''
  }`;
};
// 等了很久就多一個「跳過」掣
const liLaterSlow = () => {
  if (Date.now() - LI.t0 > LSHAKE) liLater(LI.since + LiarRules.SLOW + 200 - Date.now());
};
// 輪到自己：數目、點數、齋，再按叫。其他人還在決定時，可以先選好
const liBid = ({ lr, me, d }, sec) => {
  const c = lr.call,
    can = LiarRules.next(lr),
    low = LiarRules.callError(lr, { ...LI, q: LI.q - 1 }) !== '',
    own = d.filter((x) => LiarRules.hit(x, LI.f, LI.z)).length;
  return `${can ? '' : '<p class="lw">已經叫到最大，只可以開</p>'}${
    can
      ? `<div class="lbq"><button data-a="lq" data-i="-1" aria-label="少一個" ${low ? 'disabled' : ''}>−</button><b><span class="num">${LI.q}</span> 個${LI.hide ? '' : `<small>你有 ${own} 個</small>`}</b><button data-a="lq" data-i="1" aria-label="多一個" ${LI.q >= LiarRules.most(lr) ? 'disabled' : ''}>＋</button><button data-a="lz" class="lz" aria-pressed="${LI.z}" ${c?.z || LI.f === 1 ? 'disabled' : ''}>齋<small>${LI.z ? '1 不是百搭' : '未叫齋'}</small></button></div>
<div class="lbf">${[2, 3, 4, 5, 6, 1].map((n) => `<button data-a="lf" data-i="${n}" aria-label="${n} 點" aria-pressed="${LI.f === n}">${mini(n)}</button>`).join('')}</div>`
      : ''
  }<div class="row lgo">${c ? LOPEN + liCut(lr, me) : ''}${can ? `<button class="go x two" data-a="lcall" ${sec ? 'disabled' : ''}>叫 ${liSay(LI)}${sec ? `<small>等 ${sec} 秒</small>` : ''}</button>` : ''}</div>`;
};
// 開盅：全枱一起揭開，再逐個人數，最後才講輸贏
const liShow = (G) => {
  const { lr, p, me } = G,
    L = lr.last,
    c = L.call,
    N = lr.in.length,
    past = LI.t0 ? Date.now() - LI.t0 - LLIFT : 1e9,
    k = Math.min(N + 1, Math.max(0, Math.floor(past / LROW) + 1)),
    done = k > N,
    seen = lr.in.slice(0, k),
    n = LiarRules.count(Object.fromEntries(seen.map((id) => [id, L.h[id]])), c.f, c.z),
    name = (id) => (id === me ? '你' : E(p(id).name));
  if (!done) liLater(LI.t0 + LLIFT + k * LROW - Date.now());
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
  return `<section class="table ltb lhs ${liSmall()}"><p class="lwho">${zh`${name(L.by)}${L.cut ? '劈' : '開'}${name(c.by)}：`}${liCall(c)}</p>${liTable(
    G,
    lr.in,
    (id, av, nm) =>
      `<span class="ltg">${av}${nm}${done && L.lose === id ? '<em>輸</em>' : ''}</span><span class="lds ${LI.t0 ? 'lift' : ''}" role="img" aria-label="${L.h[id].join('、')}">${L.h[id].map((x) => `<i class="${seen.includes(id) ? (LiarRules.hit(x, c.f, c.z) ? 'ok' : 'no') : ''}">${mini(x)}</i>`).join('')}${LI.t0 ? `<span class="lkp">${LCUP}</span>` : ''}</span>`,
    `<div class="lsum"><small>全場有</small><span><b class="num">${n}</b> 個${mini(c.f)}</span></div>`,
    (id) => (done && L.lose === id ? 'lo' : ''),
  )}</section>
<div class="dock ldk"><p class="lres ${done ? (L.lose === me ? 'dn' : 'up') : ''}" role="status">${done ? `<b>${zh`${name(L.lose)}輸${L.v > 1 ? '，計 2 次' : ''}`}</b><small>${L.real >= c.q ? `夠 ${c.q} 個，叫的人沒有吹牛` : `不夠 ${c.q} 個，叫的人吹牛`}</small>` : '<small>一起數…</small>'}</p>${LI.err ? `<p class="lerr" role="alert">${E(LI.err)}</p>` : ''}${
    !lr.p.includes(me)
      ? '<button class="go" data-a="lsit">入座</button>'
      : mine
        ? `<button class="go" data-a="lgo" ${done && ready && G.live ? '' : 'disabled'}>${ready ? `下一鋪${done && next === me ? '，由你先叫' : ''}` : '等其他人回來'}</button>`
        : `<p class="lw" role="status">${zh`等${E(p(next).name)}開下一鋪`}</p>`
  }</div>`;
};
const liStart = (G) => {
  const { lr, me, on, live } = G,
    sat = lr.p.includes(me),
    ready = lr.p.filter((id) => on(id)).length >= LiarRules.MIN;
  return `<section class="table ltb lidle ${liSmall()}">${liTable(
    G,
    lr.p,
    (id, av, name) => `<span class="lps">${av}<span class="lcu">${LCUP}</span></span><span class="ltg">${name}</span>`,
    lr.p.length ? `<b>${lr.p.length} 個人入座</b>` : CUP,
    () => '',
  )}<p role="status">${lr.off ? `${E(lr.off)}。` : ''}${sat ? (ready ? '人齊就可以搖骰' : '等其他人入座。最少要兩個人先玩得。') : '每人五粒骰，只看到自己的。輪流叫數，不信就開。'}</p></section>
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
      ? `<h3>叫完等多久，讓其他人決定開不開</h3><div class="quick lwt">${LiarRules.WAITS.map((w) => `<button data-a="lwait" data-i="${w}" aria-pressed="${(lr.w ?? 5) === w}">${w ? w + ' 秒' : '不等'}</button>`).join('')}</div>`
      : ''
  }${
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
  lok: () => liSend({ a: 'ok' }),
  lwait: (d) => liSend({ a: 'wait', w: +d.i }),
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
// 其他人叫完那幾秒，電腦只有很不信才開
const liBotAsk = (lr, d) => {
  const c = lr.call,
    no = 1 - liOdds(LiarRules.most(lr) - LiarRules.DICE, c.q - d.filter((x) => LiarRules.hit(x, c.f, c.z)).length, c.z ? 1 / 6 : 1 / 3);
  return { a: no > 0.97 ? 'cut' : no > 0.88 ? 'open' : 'ok' };
};
const liBots = (again) => {
  if (cur() !== 'liar' || inRoom() || (NET.on && !NET.test)) {
    clearTimeout(LI.bot);
    LI.botT = null;
    return;
  }
  const { lr, sec } = liSolo(),
    wait = LiarRules.undecided(lr),
    ask = wait.find((id) => id), // 要決定的電腦
    t = lr.t,
    key = [t, ask, wait.length].join();
  // 同一步已經在等就不用由頭等過，否則一重畫就會拖慢
  if (LI.botT === key && again !== true) return;
  clearTimeout(LI.bot);
  LI.botT = key;
  if (lr.ph !== 'play' || (!ask && !lr.turn)) return;
  const by = ask || lr.turn,
    // 只差自己未決定：等到時間完
    rest = !ask && wait.length ? lr.w * 1000 + 100 - (Date.now() - lr.at) : 0;
  LI.bot = setTimeout(
    () => {
      if (S.liar?.lr !== lr || lr.t !== t || cur() !== 'liar') return;
      if (document.querySelector('dialog')) return liBots(true);
      LI.botT = null;
      LiarRules.step(lr, { t, ...(ask ? liBotAsk : liBot)(lr, sec.h[by]) }, by, { rnd: R, sec, now: Date.now() });
      draw();
    },
    Math.max(rest, (LI.t0 && lr.log.length === 0 ? LSHAKE : 0) + (ask ? 900 : 1400)),
  );
};
// motion.js 在這個檔案之後才載入
addEventListener('DOMContentLoaded', () => afterDraw.push(liBots));
