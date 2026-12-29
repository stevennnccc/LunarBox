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
  late: 0,
  gone: 0,
  open: 0,
  own: false,
};
const LSHAKE = 900, // 搖盅的時間，毫秒
  LLIFT = 700, // 全枱一起揭盅的時間
  LROW = (n) => Math.min(450, 1500 / n); // 開盅後逐個人數，每人隔多久。人多就快些，全部數完不超過 1.5 秒
// 測試模式：座位編號就是人的編號，0 是自己，其他是電腦。骰子只存在這部手機
const liSolo = () => {
  if (!S.liar) {
    S.liar = { lr: LiarRules.fresh(), sec: { n: 0, h: {} } };
    S.liar.lr.p = S.names.map((_, i) => i);
  }
  // 早期版本預設等 5 秒，太慢
  if (!S.liar.v) Object.assign(S.liar, { v: 2 }).lr.w = 3;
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
const liCall = (c) =>
  `<span class="lcl"><b class="num">${c.q}</b> 個${mini(c.f)}${c.z ? '<em>齋</em>' : c.fly ? '<em class="fly">飛</em>' : ''}</span>`;
const liSay = (c) => `${c.q} 個 ${c.f}${c.z ? ' 齋' : c.fly ? ' 飛' : ''}`;
const liLater = (ms) => {
  // 一次畫面可能有幾件事要等，只等最早那件，到時會重新計過
  const at = Date.now() + Math.max(30, ms);
  if (LI.due && LI.due <= at) return;
  clearTimeout(LI.tm);
  LI.due = at;
  LI.tm = setTimeout(() => cur() === 'liar' && netDraw(), at - Date.now());
};
const liWait = (lr) => Date.now() - LI.since > LiarRules.SLOW + 8500 && lr.ph !== 'idle';

// 每次重畫先看看局勢變了什麼：播音效、準備好叫數、由頭播動畫
function liTrack({ lr, me }) {
  clearTimeout(LI.tm);
  LI.due = 0;
  liSpeak.ready(0);
  const was = LI.t,
    first = LI.n < 0 || !document.querySelector('.pg-liar');
  if (first) {
    LI.open = Date.now();
    if (!inRoom() && lr.ph === 'play') lr.free = Date.now(); // 測試模式：離開過就由頭計時
  }
  if (was !== lr.t) {
    LI.t = lr.t;
    LI.err = '';
    LI.since = Date.now();
    const c = LiarRules.next(lr);
    LI.own = false;
    if (c && lr.ph === 'play') Object.assign(LI, c);
    // 有人叫數就讀出來，讀不到才用音效；輪到自己的提示音等讀完才響
    if (!first && lr.ph === 'play' && lr.call) {
      const { t } = lr;
      liSayCall(lr.call, () => LI.t === t).then((sec) => {
        if (!sec) snd('put');
        if (lr.turn === me) setTimeout(() => LI.t === t && snd('turn'), sec * 1000 + 150);
      });
    }
    if (lr.ph === 'play') liSpeak.ready(...[0, 1, 2].map((i) => Math.max(LiarRules.least(lr), lr.call?.q || 0) + i));
    if (!first && lr.ph === 'show') {
      snd('slam');
      liSpeak.say([[0, lr.last.cut ? 2 : 1]]);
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
// 預先錄好的粵語／國語，每句整句錄，中間才不會斷開。audio/[cmn/]calls/12.mp3 是「十二個一」至「十二個六」，0.mp3 是齋、開、劈、飛
// 每 2 秒一格，由 tools/voice.py calls 產生。只下載就快用得着的數目
const liSpeak = (() => {
  const SLOT = 2,
    KEEP = 6, // 解碼後佔記憶體，只留最近幾個
    got = new Map(); // 檔案鍵 → 解碼中或已解碼的聲音
  let now = null; // 正在讀的 { gain, end }
  const load = (n) => {
    const pre = Lang.on() ? 'cmn/' : '',
      key = pre + n;
    const b =
      got.get(key) ||
      fetch(`audio/${pre}calls/${n}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((x) => ac.decodeAudioData(x))
        .catch(() => (setTimeout(() => got.delete(key), 2e4), null)); // 下載不到，過一陣才再試
    // 放到最後，即是最近用過
    got.delete(key);
    got.set(key, b);
    for (const k of got.keys()) if (got.size > KEEP && k !== '0' && k !== 'cmn/0') got.delete(k);
    return b;
  };
  const can = () => !window.LB_ALONE && !S.mute && audioOn();
  // 每格實際有聲的起點和長度
  const cut = (buf, i) => {
    const x = buf.getChannelData(0),
      a = Math.round(i * SLOT * buf.sampleRate),
      b = Math.min(x.length, a + Math.round(SLOT * buf.sampleRate));
    let from = a,
      to = b - 1;
    while (from < b && Math.abs(x[from]) < 0.012) from++;
    while (to > from && Math.abs(x[to]) < 0.006) to--;
    return { from: Math.max(a, from - 900) / buf.sampleRate, len: Math.max(0, to - from + 2700) / buf.sampleRate };
  };
  return {
    ready: (...L) => can() && L.forEach((n) => n <= 40 && load(n)),
    // L 是 [檔案, 第幾格] 的次序。回傳讀多少秒，0 是沒有讀：未下載好或者關了聲音，由音效代替
    async say(L, still = () => true) {
      if (!can() || document.hidden || document.querySelector('#intro')) return 0;
      const B = await Promise.race([Promise.all(L.map(([n]) => load(n))), new Promise((ok) => setTimeout(() => ok([]), 700))]);
      if (!B.length || B.includes(null) || !still() || ac.state !== 'running') return 0;
      volSet('say', 1, 0.001);
      music.duck('call');
      const t0 = ac.currentTime + 0.03;
      // 上一句未讀完就等它，最多等一秒；再長就漸弱，不會突然切斷
      let t = Math.min(Math.max(t0, (now?.end || 0) + 0.12), t0 + 1);
      if (now?.end > t) now.gain.gain.setTargetAtTime(0, t - 0.06, 0.02);
      const gain = ac.createGain();
      gain.connect(outOf('say'));
      L.forEach(([, i], k) => {
        const c = cut(B[k], i),
          s = ac.createBufferSource();
        s.buffer = B[k];
        s.connect(gain);
        s.start(t, c.from, c.len);
        t += c.len;
      });
      now = { gain, end: t };
      return t - ac.currentTime;
    },
  };
})();
const liSayCall = (c, still) => liSpeak.say([[c.q, c.f - 1], ...(c.z && c.f !== 1 ? [[0, 0]] : c.fly ? [[0, 3]] : [])], still);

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
// 輪到的人剩幾多毫秒；不限時就是 Infinity。房間裡用伺服器的時間，每部手機一致
const liLeft = ({ lr, on }) => {
  const now = Date.now() + (inRoom() ? NET.skew || 0 : 0),
    s = LiarRules.limit({ s: 30, ...lr }, !on(lr.turn));
  return s ? Math.min(s * 1000, LiarRules.from(lr) + s * 1000 - now) : Infinity;
};
const liRing = () => {
  const G = liNow(),
    s = LiarRules.limit({ s: 30, ...G.lr }, !G.on(G.lr.turn));
  return G.lr.ph === 'play' && s ? `--l:${s}s;--g:-${Math.max(0, s * 1000 - liLeft(G))}ms` : '--l:0s;--g:0ms';
};
// 倒數。平時只是細字，最後五秒才變大變紅。時間到，任何一部手機都可以叫伺服器代行
const liTick = () => {
  const e = document.querySelector('.pg-liar .lsec');
  if (!e || document.hidden) return;
  const G = liNow(),
    { lr, me, on } = G;
  if (lr.ph !== 'play' || liHold(G)) return;
  // 測試模式：看玩法或設定的時候停錶
  if (!inRoom() && document.querySelector('dialog, #intro'))
    return void (lr.free = Date.now() - (lr.s ? lr.s * 1000 - liLeft(G) : 0) + 250);
  const left = liLeft(G),
    away = !on(lr.turn);
  LI.gone = away ? (LI.gone ||= Date.now()) : 0;
  const sec = Math.max(0, Math.ceil(left / 1000)),
    // 別人的回合，頭十秒只看外圈就夠
    t = left === Infinity || away || (lr.turn !== me && left > lr.s * 1000 - 10000 && left > 10000) ? '' : zh`剩 ${sec} 秒`,
    hot = !!t && sec <= 5;
  if (e.textContent !== t) {
    e.textContent = t;
    if (hot && sec && lr.turn === me) snd('tick');
  }
  document.querySelector('.lfe').classList.toggle('hot', hot);
  idleHint(lr.turn === me ? `liar/${lr.n}/${lr.t}` : '', left / 1000, (lr.s ?? 30) || Infinity, '.lto.me, .lfi.me, .ldk.my .lgo');
  // 自己先報，其他人遲一點，免得幾部手機一齊送。離線的人要在這部手機看來也離線了一段時間
  const mine = lr.turn === me;
  if (left > (mine ? 0 : -900) || !lr.in.includes(me) || Date.now() - LI.late < 2000) return;
  if (away && Date.now() - LI.gone < 8000) return;
  if (!inRoom() && !mine) return; // 電腦對手自己會叫
  if (Date.now() - LI.open < 5000) return; // 剛剛打開這一頁，先給人看看
  LI.late = Date.now();
  liSend({ a: 'late' });
  if (!inRoom()) draw();
};
setInterval(liTick, 250);
// 一張枱：ids 圍枱的人，seat 每個人面前的東西，mid 枱中間
const liTable = ({ me, p, on }, ids, seat, mid, cls) => {
  const s = Math.max(0, ids.indexOf(me)),
    L = [...ids.slice(s), ...ids.slice(0, s)],
    at = ['3/2', ...(LSEAT[L.length - 1] || [])];
  return `<div class="lfe cup${castOf('liar', LI.n)}" style="--e:-${LI.t0 ? Date.now() - LI.t0 : 9999}ms;--s:-${Date.now() - LI.since}ms;${liRing()}"><ol class="lrg">${L.map(
    (id, i) => {
      const x = p(id);
      return `<li class="${cls(id)}" style="grid-area:${at[i]}" data-side="${at[i] === '3/2' ? 'b' : { 1: 'l', 2: 't', 3: 'r' }[at[i][2]]}">${seat(id, `<span class="lhd">${liAv(x)}</span>`, `<b class="lnm">${id === me ? '我' : E(x.name)}</b>${on(id) ? '' : '<small class="lof">離線</small>'}`)}</li>`;
    },
  ).join('')}</ol><div class="lmid" role="status">${mid}</div></div>`;
};
// 真人房間多了連線狀態和表情兩行，所以較高的手機也要縮細
const liSmall = () => (innerWidth < 1000 && innerHeight < (inRoom() ? 780 : 650) ? 'sm' : '');
const LCUP = CUP.replace('role="img" aria-label="骰盅蓋着"', 'aria-hidden="true"');
// 回合倒數：頭像外圈慢慢減少，秒數由 liTick 每秒更新，不用重畫整頁
const LRING = '<svg class="lring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" pathLength="100"/></svg>',
  LSEC = '<span class="lsec num"></span>';
// 頭像在枱邊，骰盅在他面前的枱上
const liSeat = (id, av, name) => `<span class="lhx">${av}${LRING}</span><span class="ltg">${name}</span><span class="lcu">${LCUP}</span>`;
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
    hold = liHold(G);
  if (left > 0) liLater(left);
  if (hold) liLater(hold);
  // 枱中間：誰叫、叫什麼，下面只有一樣：等候的時間條，或者輪到誰
  const mid = c
    ? `<small class="lby">${c.late ? zh`夠鐘，代${c.by === me ? '我' : E(p(c.by).name)}叫` : `${c.by === me ? '我' : E(p(c.by).name)}叫`}</small>${liCall(c)}${hold ? `<span class="lcd" role="timer" aria-label="等其他人決定開不開" style="--w:${lr.w}s;--p:-${Math.min(lr.w * 1000, Date.now() - LI.since)}ms"><i></i></span>` : `<span class="lto ${lr.turn === me ? 'me' : ''}">${lr.turn === me ? '輪到你' : zh`輪到${E(who.name)}`}${LSEC}</span>`}`
    : lr.turn === me
      ? '<b class="lfi me">輪到你</b><small>由你先叫' + LSEC + '</small>'
      : `<small>輪到</small><b class="lfi">${E(who.name)}</b><small>先叫${LSEC}</small>`;
  return `<section class="table ltb ${liSmall()}"><div class="row ltp"><span class="x">第 ${lr.n} 鋪，全場 ${LiarRules.most(lr)} 粒骰</span><span>${c?.z ? '齋：1 不是百搭' : '飛：1 是百搭'}</span></div>${liTable(
    G,
    lr.in,
    liSeat,
    mid,
    (id) => `${!hold && lr.turn === id ? 'now' : ''} ${c?.by === id ? 'said' : ''} ${left > 0 ? 'shk' : ''}`,
  )}</section>
<div class="dock ldk ${lr.turn === me && !hold ? 'my' : ''}">${
    !d || !lr.in.includes(me)
      ? lr.p.includes(me)
        ? '<p class="lw">這一鋪已經開始，下一鋪就有你。</p>'
        : '<p class="lw">你在旁觀。入座之後，下一鋪就可以玩。</p><button class="go" data-a="lsit">入座</button>'
      : left > 0
        ? `<div class="cup${castOf('liar', LI.n)}"><div class="shake">${CUP}</div></div>`
        : `${liMine(d)}${LI.err ? `<p class="lerr" role="alert">${E(LI.err)}</p>` : ''}${lr.turn === me ? liBid(G, hold) : liIdle(G, who, on, hold)}`
  }</div>`;
};
// 劈：任何時候都可以，要按兩次，因為輸了計雙倍
const liCut = (lr, me) =>
  lr.call && lr.call.by !== me
    ? `<button data-a="lcut" class="lct ${S.sure === 'lcut' ? 'on' : ''}">${S.sure === 'lcut' ? '再按一次' : '劈'}<small>輸贏雙倍</small></button>`
    : '';
const LOPEN = '<button data-a="lopen" class="lop">開<small>不信他</small></button>';
const liIdle = ({ lr, me }, who, on, hold) => {
  const away = !on(lr.turn),
    skip = !away && !lr.s && liWait(lr),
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
        : `${zh`等${E(who.name)}叫`}${away ? '（離線，等一會會代他叫）' : ''}`
  }</p>${
    cut || skip
      ? `<div class="row lgo">${mine ? '<button class="go x two lok" data-a="lok">信<small>不開</small></button>' + LOPEN : ''}${cut}${skip && !hold ? '<button data-a="lskip" class="x">幫他叫</button>' : ''}</div>`
      : ''
  }`;
};
// 等了很久（不限時）就多一個「幫他叫」掣
const liLaterSlow = () => {
  if (Date.now() - LI.t0 > LSHAKE) liLater(LI.since + LiarRules.SLOW + 9000 - Date.now());
};
// 輪到自己：數目、點數、齋，再按叫。其他人還在決定時，可以先選好
const liBid = ({ lr, me, d }, hold) => {
  const c = lr.call,
    can = LiarRules.next(lr),
    low = LiarRules.callError(lr, { ...LI, q: LI.q - 1 }) !== '',
    own = d.filter((x) => LiarRules.hit(x, LI.f, LI.z)).length;
  return `${can ? '' : '<p class="lw">已經叫到最大，只可以開</p>'}${
    can
      ? `<div class="lbq"><button data-a="lq" data-i="-1" aria-label="少一個" ${low ? 'disabled' : ''}>−</button><b><span class="num">${LI.q}</span> 個${LI.hide ? '' : `<small>你有 ${own} 個</small>`}</b><button data-a="lq" data-i="1" aria-label="多一個" ${LI.q >= LiarRules.most(lr) ? 'disabled' : ''}>＋</button><div class="lzs"><button data-a="lz" data-i="0" aria-pressed="${!LI.z}" ${LI.f === 1 || (c?.z && c.q + LiarRules.MORE > LiarRules.most(lr)) ? 'disabled' : ''}>飛</button><button data-a="lz" data-i="1" aria-pressed="${LI.z}">齋</button><small>${LI.z ? '1 不是百搭' : '1 是百搭'}</small></div></div>
<div class="lbf">${[2, 3, 4, 5, 6, 1].map((n) => `<button data-a="lf" data-i="${n}" aria-label="${n} 點" aria-pressed="${LI.f === n}">${mini(n)}</button>`).join('')}</div>`
      : ''
  }<div class="row lgo">${c ? LOPEN + liCut(lr, me) : ''}${can ? `<button class="go x two" data-a="lcall" ${hold ? 'disabled' : ''}>叫 ${liSay({ ...LI, fly: c?.z && !LI.z })}${hold ? '<small>等其他人決定</small>' : ''}</button>` : ''}</div>`;
};
// 開盅：全枱一起揭開，再逐個人數，最後才講輸贏
const liShow = (G) => {
  const { lr, p, me } = G,
    L = lr.last,
    c = L.call,
    N = lr.in.length,
    row = LROW(N),
    past = LI.t0 ? Date.now() - LI.t0 - LLIFT : 1e9,
    k = Math.min(N + 1, Math.max(0, Math.floor(past / row) + 1)),
    done = k > N,
    seen = lr.in.slice(0, k),
    n = LiarRules.count(Object.fromEntries(seen.map((id) => [id, L.h[id]])), c.f, c.z),
    name = (id) => (id === me ? '你' : E(p(id).name));
  if (!done) liLater(LI.t0 + LLIFT + k * row - Date.now());
  if (!LI.told && k > LI.rows) {
    LI.rows = k;
    if (done) {
      LI.told = true;
      snd(L.lose === me ? 'lose' : [L.by, c.by].includes(me) ? 'win' : 'result');
    }
  }
  const next = LiarRules.starter(lr),
    mine = !inRoom() || !next || next === me || !G.on(next) || liWait(lr),
    ready = lr.p.filter((id) => G.on(id)).length >= LiarRules.MIN;
  if (done && !mine) liLaterSlow();
  return `<section class="table ltb lhs ${liSmall()}"><p class="lwho">${L.late ? zh`夠鐘，代${name(L.by)}開${name(c.by)}：` : zh`${name(L.by)}${L.cut ? '劈' : '開'}${name(c.by)}：`}${liCall(c)}</p>${liTable(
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
    liSeat,
    lr.p.length ? `<b>${lr.p.length} 個人入座</b>` : CUP,
    () => '',
  )}<p role="status">${lr.off ? `${E(lr.off)}。` : ''}${sat ? (ready ? '人齊就可以搖骰' : '最少兩個人就可以玩') : '每人五粒骰，只看到自己的。輪流叫數，不信就開。'}</p></section>
<div class="dock ldk">${LI.err ? `<p class="lerr" role="alert">${E(LI.err)}</p>` : ''}${sat ? `<button class="go" data-a="lgo" ${ready && live ? '' : 'disabled'}>${ready ? '搖骰開始' : '等其他人入座'}</button>` : `<button class="go" data-a="lsit" ${live ? '' : 'disabled'}>入座</button>`}</div>`;
};
// 入座的人和累計輸了幾多
const liScore = ({ lr, me, p, on }) =>
  `<section class="card"><h2>各人輸了幾次</h2>${
    lr.p.length
      ? `<div class="lsc">${lr.p.map((id) => `<div>${liAv(p(id))}<span class="x"><b>${id === me ? '我' : E(p(id).name)}</b>${id && !inRoom() ? '<small class="pcs">電腦</small>' : ''}${on(id) ? '' : '<small class="lof">離線</small>'}</span><b class="num">${lr.lost[id] || 0}</b></div>`).join('')}</div>`
      : '<p>還沒有人入座。</p>'
  }${lr.ph === 'play' ? '' : '<p class="sm">輸了要做什麼，你們自己講好。劈輸計 2 次。</p>'}${
    lr.p.includes(me) && lr.ph !== 'play'
      ? `<details class="mset"><summary>枱面設定（${(lr.s ?? 30) ? (lr.s ?? 30) + ' 秒' : '不限時'}・等 ${lr.w ?? 3} 秒）</summary><h3>每人有多少時間叫</h3><div class="quick lwt">${LiarRules.LIMITS.map((s) => `<button data-a="llimit" data-i="${s}" aria-pressed="${(lr.s ?? 30) === s}">${s ? s + ' 秒' : '不限時'}</button>`).join('')}</div><h3>叫完等多久，讓其他人決定開不開</h3><div class="quick lwt">${LiarRules.WAITS.map((w) => `<button data-a="lwait" data-i="${w}" aria-pressed="${(lr.w ?? 3) === w}">${w ? w + ' 秒' : '不等'}</button>`).join('')}</div></details>`
      : ''
  }${
    lr.p.includes(me) && lr.ph !== 'play'
      ? `<div class="row wrap lact">${inRoom() ? '<button class="x" data-a="lup">離座</button>' : ''}${Object.values(lr.lost).some(Boolean) ? `<button class="x dng ${S.sure === 'lzero' ? 'sure' : ''}" data-a="lzero">${S.sure === 'lzero' ? '再按一次清零' : '由零開始'}</button>` : ''}</div>`
      : ''
  }</section>`;
function liarPage(bar) {
  const G = liNow();
  liTrack(G);
  const { ph } = G.lr;
  return `${head('大話骰')}${bar}${ph === 'play' ? liPlay(G) : ph === 'show' ? liShow(G) : liStart(G)}${liScore(G)}`;
}
// 畫完即刻填秒數，不用等下一次 liTick
const liTicks = () => cur() === 'liar' && liTick();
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
  const { lr } = liNow(),
    c = lr.call,
    was = LI.z;
  Object.assign(LI, o);
  if (LI.f === 1) LI.z = true;
  else if (o.f && !lr.call?.z && !LI.own) LI.z = false;
  // 齋和飛之間轉換，最少的數目不同，所以由最少的重新填
  if (c && LI.z !== was) LI.q = 1;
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
  lz(d) {
    LI.own = d.i === '1'; // 自己選了齋：換點數時保留
    liSet({ z: LI.own });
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
  lskip: () => liSend({ a: 'late' }),
  llimit: (d) => liSend({ a: 'limit', s: +d.i }),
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
  for (const n of [q - LiarRules.LESS, q, q + 1, q + LiarRules.MORE])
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
    ask = wait.find((id) => id), // 要決定的電腦。逐個決定，但中間幾乎不隔開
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
      const does = (op) => LiarRules.step(lr, { t, ...op }, by, { rnd: R, sec, now: Date.now() });
      // 過了可以開的時間（例如看玩法看了很久），開會被退回，那就當信了，不可以卡住
      if (does((ask ? liBotAsk : liBot)(lr, sec.h[by])) && ask) does({ a: 'ok' });
      draw();
    },
    Math.max(rest, lr.at + (lr.call ? (ask ? 900 : 1900) : LSHAKE + 1000) - Date.now()),
  );
};
// motion.js 在這個檔案之後才載入
addEventListener('DOMContentLoaded', () => afterDraw.push(liBots, liTicks));
