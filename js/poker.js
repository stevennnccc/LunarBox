// 德州撲克的畫面，真人房間和測試模式共用。規則在 js/poker-rules.js，圍枱、倒數和樣式沿用大話骰
// 只屬於這部手機：v 準備加到幾多、open 打開了加注、add 打開了填本金、hide 蓋住底牌、err 未能做到的原因、wait 已送出、等伺服器回覆的那一步
// t n ph 是上一次畫面的狀態，用來分出有什麼剛剛發生；t0 是分勝負的動畫由幾時開始；since 是輪到這個人有幾耐
const PK = {
  ...{ v: 0, open: 0, add: 0, hide: 0, err: '', wait: -1, sb: '' },
  ...{ t: -1, n: -1, ph: '', t0: 0, since: 0, shown: 0, told: true, seen: 0, old: 9, flip: 0 },
  ...{ tm: 0, due: 0, late: 0, gone: 0, bot: 0, botT: null },
};
const PKR = PokerRules,
  PKHOLD = 700, // 開牌後頓一頓才寫輸贏
  PKBOT = 2000; // 電腦玩家每人的本金
// 一張牌。沒有 c 是牌背，c 是 -1 是未開的位置
const pkCard = (c, cls = '') =>
  c === undefined || c === null
    ? `<i class="pcd bk ${cls}" role="img" aria-label="蓋住的牌"></i>`
    : c < 0
      ? `<i class="pcd no ${cls}"></i>`
      : `<i class="pcd ${c & 1 ? 'red' : ''} ${cls}" role="img" aria-label="${SUITN[c & 3]} ${PKR.face(c >> 2)}"><b>${PKR.face(c >> 2)}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SUIT[c & 3]}" fill="${SUITC[c & 1]}"/></svg></i>`;

// 測試模式：編號由 1 起，1 是自己，其他是電腦。牌只存在這部手機
const pkSolo = () => {
  if (!S.poker) {
    const pk = PKR.fresh();
    S.poker = { pk, sec: PKR.hidden() };
    S.names.forEach((_, i) => i && PKR.step(pk, { a: 'sit', v: PKBOT }, i + 1));
  }
  return S.poker;
};
const pkNow = () => {
  if (!inRoom()) {
    const { pk, sec } = pkSolo();
    return {
      ...{ pk, me: 1, d: sec.h[1], on: () => true, live: true },
      p: (id) => ({ name: S.names[id - 1], av: S.av[id - 1], col: COL0[(id - 1) % COL0.length] }),
    };
  }
  const pk = look().pk || PKR.fresh();
  return {
    ...{ pk, me: NET.me, d: NET.hole?.n === pk.n ? NET.hole.d : null, live: NET.st === 'on' },
    on: (id) => NET.online.includes(id),
    p: (id) => {
      const k = NET.room.people.findIndex((x) => x.id === id);
      return { ...NET.room.people[k], col: COL0[Math.max(0, k) % COL0.length] };
    },
  };
};
const pkLater = (ms) => {
  const at = Date.now() + Math.max(30, ms);
  if (PK.due && PK.due <= at) return;
  clearTimeout(PK.tm);
  PK.due = at;
  PK.tm = setTimeout(() => cur() === 'poker' && netDraw(), at - Date.now());
};
const pkIn = ({ pk, me }) => pk.ph === 'play' && PKR.live(pk).includes(me);
// 分勝負的動畫去到哪裡：已開幾多張公共牌、寫不寫輸贏。next 是下一格還有幾耐
const pkReel = ({ last: L }) => {
  const past = PK.t0 ? Date.now() - PK.t0 : 1e9,
    stops = [3, 4, 5].filter((x) => x > L.from),
    all = PKR.flips(L),
    k = all ? Math.min(all, Math.floor(past / PKR.FLIP)) : 0,
    end = all * PKR.FLIP + (Object.keys(L.h).length ? PKHOLD : 0);
  return { n: k ? stops[k - 1] : all ? L.from : L.board.length, k, done: past >= end, next: Math.min(end, (k + 1) * PKR.FLIP) - past };
};

// 每次重畫先看看局勢變了什麼：播音效、準備好加注的數、由頭播動畫
function pkTrack(G) {
  const { pk, me } = G;
  clearTimeout(PK.tm);
  PK.due = 0;
  const first = PK.t < 0 || !document.querySelector('.pg-poker');
  if (first && !inRoom() && pk.ph === 'play') pk.at = Date.now(); // 測試模式：離開過就由頭計時
  if (first) PK.seen = -1;
  if (PK.t !== pk.t) {
    PK.t = pk.t;
    PK.since = Date.now();
    Object.assign(PK, { err: '', open: 0, wait: -1 });
    if (pk.ph === 'play' && pk.turn === me) PK.v = PKR.can(pk, me).lo;
    if (!first && pk.ph === 'play') {
      const dealt = PK.n !== pk.n || PK.shown !== pk.board.length;
      snd(dealt ? 'put' : PK.pot !== PKR.total(pk.put) ? 'chip' : 'step');
      const { t } = pk;
      if (pk.turn === me) setTimeout(() => PK.t === t && snd('turn'), 350);
    }
  }
  if (PK.n !== pk.n || PK.ph !== pk.ph) {
    // 剛打開這一頁就直接顯示結果，不補播
    PK.t0 = first || calm() || pk.ph !== 'show' ? 0 : Date.now();
    Object.assign(PK, { n: pk.n, ph: pk.ph, told: first || pk.ph !== 'show', add: 0 });
    PK.k = 0;
  }
  PK.shown = pk.board.length;
  PK.pot = PKR.total(pk.put);
}

/* ---------- 倒數 ---------- */
const pkLeft = ({ pk, on }) => {
  const now = Date.now() + (inRoom() ? NET.skew || 0 : 0),
    s = PKR.limit(pk, !on(pk.turn));
  return s ? Math.min(s * 1000, PKR.from(pk) + s * 1000 - now) : Infinity;
};
// 平時只是細字，最後五秒才變大變紅。時間到，任何一部手機都可以叫伺服器代行
const pkTick = () => {
  if (!document.querySelector('.pg-poker') || document.hidden) return;
  const G = pkNow(),
    { pk, me, on } = G;
  if (pk.ph === 'show') {
    const b = document.querySelector('.pg-poker .ldk [data-a=pkdeal]');
    if (b && b.disabled && pkReel(pk).done && PKR.ready(pk, (id) => !on(id)).length >= PKR.MIN && G.live) {
      const soon = pk.at + PKR.look(pk.last) - Date.now() - (inRoom() ? NET.skew || 0 : 0);
      const t = soon > 0 ? zh`下一鋪（${Math.ceil(soon / 1000)}）` : '下一鋪';
      if (b.textContent !== t) b.textContent = t;
    }
    return;
  }
  const e = document.querySelector('.pg-poker .lsec');
  if (!e || pk.ph !== 'play') return;
  // 測試模式：看玩法、牌型表或設定的時候停錶
  if (!inRoom() && document.querySelector('dialog, #intro')) return void (pk.at += 250);
  const left = pkLeft(G),
    away = !on(pk.turn);
  idleHint(pk.turn === me ? `poker/${pk.n}/${pk.t}` : '', left / 1000, pk.s || Infinity, '.lfi.me, .ldk.my .lgo');
  PK.gone = away ? (PK.gone ||= Date.now()) : 0;
  const sec = Math.max(0, Math.ceil(left / 1000)),
    // 別人的回合，頭十秒只看外圈就夠
    t = left === Infinity || away || (pk.turn !== me && left > pk.s * 1000 - 10000 && left > 10000) ? '' : zh`剩 ${sec} 秒`,
    hot = !!t && sec <= 5;
  if (e.textContent !== t) {
    e.textContent = t;
    if (hot && sec && pk.turn === me) snd('tick');
  }
  document.querySelector('.lfe')?.classList.toggle('hot', hot);
  // 自己先報，其他人遲一點，免得幾部手機一齊送
  const mine = pk.turn === me;
  if (left > (mine ? 0 : -900) || !pk.in.includes(me) || Date.now() - PK.late < 2000) return;
  if (away && Date.now() - PK.gone < 8000) return;
  if (!inRoom() && !mine) return; // 電腦對手自己會行動
  if (Date.now() - PK.since < 1000) return;
  PK.late = Date.now();
  pkSend({ a: 'late' });
  if (!inRoom()) draw();
};
setInterval(pkTick, 250);

/* ---------- 畫面 ---------- */
// 圍枱的位置 橫行/直行，自己坐最下面中間，其他人順時針。第三行是公共牌，所以沒有人坐
const PKSEAT = {
  0: [],
  1: ['1/2'],
  2: ['1/1', '1/3'],
  3: ['2/1', '1/2', '2/3'],
  4: ['2/1', '1/1', '1/3', '2/3'],
  5: ['2/1', '1/1', '1/2', '1/3', '2/3'],
  6: ['4/1', '2/1', '1/1', '1/3', '2/3', '4/3'],
  7: ['4/1', '2/1', '1/1', '1/2', '1/3', '2/3', '4/3'],
};
const PKACT = { sb: '小盲', bb: '大盲', check: '過牌', call: '跟注', bet: '下注', raise: '加到', all: '全下', fold: '棄牌' };
const PKST = ['翻牌前', '翻牌', '轉牌', '河牌'];
// 找出真正組成現在牌型的牌，方便一眼看出中了什麼；高牌就不亮
const pkHits = (cards, e) => {
  const k = e.v[0];
  if (!k) return new Set();
  if (k === 1) return new Set(cards.filter((c) => c >> 2 === e.v[1]));
  if (k === 2) return new Set(cards.filter((c) => c >> 2 === e.v[1] || c >> 2 === e.v[2]));
  if (k === 3 || k === 7) return new Set(cards.filter((c) => c >> 2 === e.v[1]));
  return new Set(e.five);
};
// 座位很窄，過萬就寫成 8.9萬
const pkShort = (n) => (n < 10000 ? f(n) : `${Math.round(n / 1000) / 10}萬`);
const pkAct = (a) => (a ? `${a[2] ? '夠鐘' : ''}${PKACT[a[0]]}${a[1] ? ` ${pkShort(a[1])}` : ''}` : '');
const pkName = (G, id) => (id === G.me ? '你' : E(G.p(id).name));
const pkMoney = (n) => `<b class="num">${f(n)}</b>`;
const pkSmall = () => {
  const h = innerWidth < 1000 ? innerHeight - (inRoom() ? 80 : 0) : 1e4;
  return h < 640 ? 'sm xs' : h < 720 ? 'sm' : '';
};
// 枱頂資訊列：第幾鋪、現在哪一輪、盲注
const pkTop = ({ pk }) => {
  const bl = `<span class="pbl">盲注 ${f(pk.sb)}／${f(pk.sb * 2)}</span>`;
  if (pk.ph === 'play')
    return `<div class="ptop"><span class="pnd">第 ${pk.n} 鋪</span><span class="pst-w"><em class="pst">${PKST[pk.st]}</em><i class="pdots" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<b class="${i <= pk.st ? 'on' : ''}"></b>`).join('')}</i></span>${bl}</div>`;
  if (pk.ph === 'show') return `<div class="ptop"><span class="pnd">第 ${pk.n} 鋪</span><em class="pst end">分勝負</em>${bl}</div>`;
  return `<div class="ptop"><em class="pst">準備開局</em>${bl}<span class="plm">${pk.s ? `${pk.s} 秒` : '不限時'}</span></div>`;
};
// 一張枱：ids 圍枱的人，seat 每個人面前的東西，mid 枱中間，deck 公共牌那一行
const pkTable = ({ pk, me, p, on }, ids, seat, mid, deck, cls = () => '', under = () => '') => {
  const s = Math.max(0, ids.indexOf(me)),
    L = [...ids.slice(s), ...ids.slice(0, s)],
    at = ['4/2', ...PKSEAT[L.length - 1 < 0 ? 0 : L.length - 1]],
    lim = PKR.limit(pk, pk.turn && !on(pk.turn)),
    ring = pk.ph === 'play' && lim ? `--l:${lim}s;--g:-${Math.max(0, lim * 1000 - pkLeft({ pk, on }))}ms` : '--l:0s;--g:0ms';
  return `<div class="lfe pkt" style="--s:-${Date.now() - PK.since}ms;${ring}"><ol class="lrg">${L.map((id, i) => {
    const x = p(id),
      side = at[i].endsWith('/3') ? ' data-ps="r"' : '';
    return `<li class="${cls(id)}"${side} style="grid-area:${at[i]}"><span class="ltg"><b class="lnm">${id === me ? '我' : E(x.name)}</b>${on(id) ? '' : '<small class="lof">離線</small>'}</span><span class="pks"><span class="lhx"><span class="lhd">${liAv(x)}</span>${LRING}${pk.btn === id && pk.ph !== 'idle' ? '<em class="pdl">莊</em>' : ''}</span>${seat(id)}</span>${under(id)}</li>`;
  }).join('')}</ol><div class="pmd" role="status">${mid}</div>${deck}</div>`;
};
// 剛開的公共牌會翻出來。重畫時由中途接着播，不會重播
const pkDeck = (L, pot, mark = () => '') => {
  if (PK.seen !== L.length) Object.assign(PK, { old: PK.seen >= 0 && L.length > PK.seen ? PK.seen : 9, seen: L.length, flip: Date.now() });
  const ms = Date.now() - PK.flip,
    fresh = (i) => (i >= PK.old && ms < 400 ? 'new' : '');
  return `<div class="pbd">${pot}<div class="pcs5" role="group" aria-label="公共牌" style="--s:-${ms}ms">${[0, 1, 2, 3, 4].map((i) => (i < L.length ? pkCard(L[i], `${mark(L[i])} ${fresh(i)}`) : pkCard(-1))).join('')}</div></div>`;
};
// 自己現在要做的提示：一句看懂目前要跟多少
const pkHint = ({ pk, me }) => {
  if (PK.hide) return '按牌面打開';
  if (pk.turn === me) {
    const o = PKR.can(pk, me),
      put = pk.bet[me] || 0;
    if (!o.call) return put ? zh`已放 ${f(put)}，可過牌` : '無人下注，可過牌';
    return put ? zh`已放 ${f(put)}，需再跟 ${f(o.call)}` : zh`目前要跟 ${f(o.call)}`;
  }
  if (!pk.chips[me]) return '已全下，等開牌';
  return pk.bet[me] ? zh`本輪已放 ${f(pk.bet[me])}` : '';
};
// 自己的底牌和現在的牌型，一直在操作面板最上面
const pkMine = (G, hits = new Set()) => {
  const { pk, d } = G,
    e = PKR.best([...d, ...pk.board]),
    hint = pkHint(G);
  return `<div class="pmy"><div class="phd" data-a="pkhide" role="button" tabindex="0" aria-label="${PK.hide ? '打開看底牌' : '蓋住底牌'}">${d.map((c) => (PK.hide ? pkCard() : pkCard(c, hits.has(c) ? 'hit' : ''))).join('')}</div><div class="x"><small>你現在有</small><b>${PK.hide ? '已蓋住' : PKR.nameOf(e.v)}</b>${hint ? `<small class="pmh">${hint}</small>` : ''}</div><div class="pbt"><button data-a="pkhide">${PK.hide ? '打開看' : '蓋住'}</button><button data-a="pkrank">牌型大小</button></div></div>`;
};
const pkErr = () => (PK.err ? `<p class="lerr" role="alert">${E(PK.err)}</p>` : '');
// 填本金：和魚蝦蟹、賭大小同一個做法，但籌碼分開計
const pkBuy = ({ pk, me }) => {
  const own = pk.chips[me] || 0,
    sat = pk.p.includes(me);
  return `<div class="pby">${
    own && !sat ? `<p class="lw">你還有 ${pkMoney(own)} 籌碼</p><button class="go" data-a="pksit">用原來的籌碼入座</button>` : ''
  }${buyForm(sat ? '加多少本金？' : own ? '或者再加本金' : '帶多少錢玩？', sat ? '加入' : '入座', 'pkbuy')}<p class="sm">${sat ? '下一鋪開始用。' : `每人按自己的預算填，不用一樣，中途可以加。現在大盲是 ${f(pk.sb * 2)}。`}</p>${PK.add ? '<button data-a="pkadd">返回</button>' : ''}</div>`;
};
// 未有份玩這一鋪時，操作面板寫什麼
const pkOut = (G) => {
  const { pk, me } = G;
  if (!pk.p.includes(me))
    return PK.add ? pkBuy(G) : '<p class="lw">你在旁觀。入座之後，下一鋪就可以玩。</p><button class="go" data-a="pkadd">入座</button>';
  if (PK.add) return pkBuy(G);
  if (pk.rest.includes(me))
    return '<p class="lw">你在休息，暫時不派牌給你。</p><button class="go" data-a="pkrest" data-i="0">我回來了</button>';
  if (!pk.chips[me]) return '<p class="lw">你的籌碼用完了。</p><button class="go" data-a="pkadd">再加本金</button>';
  return '';
};
const pkPlay = (G) => {
  const { pk, me, p, d, on } = G,
    mine = pk.turn === me,
    who = p(pk.turn),
    mid = mine
      ? '<b class="lfi me">輪到你</b><span class="lsec num"></span>'
      : `<small>輪到</small><b class="lfi">${E(who.name)}</b><span class="lsec num"></span>`,
    pot = `<div class="ppt"><small>底池</small>${pkMoney(PKR.total(pk.put))}</div>`,
    fold = pk.fold.includes(me),
    inHand = pkIn(G) && d,
    hits = inHand && !PK.hide ? pkHits([...d, ...pk.board], PKR.best([...d, ...pk.board])) : new Set();
  return `<section class="table ltb ${pkSmall()}">${pkTop(G)}${pkTable(
    G,
    pk.in,
    (id) =>
      `<span class="pch">${pkMoney(pk.chips[id])}${pk.act[id] ? `<small class="pac act-${pk.act[id][0]}">${pkAct(pk.act[id])}</small>` : ''}</span>`,
    mid,
    pkDeck(pk.board, pot, (c) => (hits.has(c) ? 'hit' : '')),
    (id) => `${pk.turn === id ? 'now' : ''} ${pk.fold.includes(id) ? 'out' : ''}`,
  )}</section>
<div class="dock ldk ${mine ? 'my' : ''}">${
    inHand
      ? `${pkMine(G, hits)}${pkErr()}${mine ? pkBid(G) : `<p class="lw" role="status">${pk.chips[me] ? zh`等${E(who.name)}決定` : '你已經全下，等開牌'}${on(pk.turn) ? '' : '（離線，等一會會代他行動）'}</p>${pkNudge(G)}`}`
      : `${pkErr()}${pkOut(G) || `<p class="lw">${fold ? '你棄了牌，等下一鋪。' : '這一鋪已經開始，下一鋪就有你。'}</p>${fold ? pkNudge(G) : ''}`}`
  }</div>`;
};
// 不限時而等了很久：可以幫他行動
const pkNudge = ({ pk, on }) => {
  if (pk.s || !on(pk.turn)) return '';
  const wait = PKR.SLOW + 2000 - (Date.now() - PK.since);
  if (wait > 0) return pkLater(wait) || '';
  return `<button data-a="pklate">幫他${PKR.can(pk, pk.turn).call ? '棄牌' : '過牌'}</button>`;
};
// 輪到自己：只顯示現在可以按的動作
const pkBid = (G) => {
  const { pk, me } = G,
    o = PKR.can(pk, me),
    all = o.call && o.call === pk.chips[me],
    off = PK.wait === pk.t ? 'disabled' : '',
    word = pk.cur ? '加注' : '下注';
  if (PK.open) {
    // 滿池：先當跟注，再加底池那麼多，和一般的撲克 app 一樣
    const pot = PKR.total(pk.put) + o.call,
      to = (x) => Math.min(o.hi, Math.max(o.lo, Math.round(pk.cur + pot * x))),
      val = Math.min(o.hi, Math.max(o.lo, PK.v || o.lo)),
      L = [
        ['最少', o.lo],
        ['半池', to(0.5)],
        ['滿池', to(1)],
        ['全下', o.hi],
      ];
    return `<div class="g4 pqk">${L.map(([n, v]) => `<button data-a="pkset" data-i="${v}" aria-pressed="${PK.v === v}">${n}<small>${f(v)}</small></button>`).join('')}</div>
${o.hi > o.lo ? `<div class="prg"><input id="pkrg" type="range" min="${o.lo}" max="${o.hi}" step="1" value="${val}" aria-label="拖動調整${word}金額"></div>` : ''}
<div class="pvl"><button data-a="pkstep" data-i="-1" aria-label="減少">−</button><input id="pkv" inputmode="numeric" enterkeyhint="done" maxlength="7" aria-label="${word}到幾多" value="${PK.v || ''}"><button data-a="pkstep" data-i="1" aria-label="增加">＋</button></div>
<div class="row lgo"><button data-a="pkopen">返回</button>${pkGo(G)}</div>`;
  }
  return `<div class="row lgo pgo">${o.call ? `<button data-a="pkfold" class="pfd" ${off}>棄牌</button>` : ''}<button data-a="pkcall" class="go x two" ${off}>${
    all
      ? `全下跟 ${f(o.call)}${S.sure === 'pkall' ? '<small>再按一次確定</small>' : ''}`
      : o.call
        ? `跟注 ${f(o.call)}`
        : '過牌<small>不用放錢</small>'
  }</button>${o.raise ? (o.lo === o.hi ? `<button data-a="pkset" data-i="${o.hi}" data-go="1" class="prs" ${off}>${pk.bet[me] ? `全下到 ${f(o.hi)}<small>${S.sure === 'pkall2' ? '再按一次確定' : `再放 ${f(o.hi - (pk.bet[me] || 0))}`}</small>` : `全下 ${f(o.hi)}${S.sure === 'pkall2' ? '<small>再按一次</small>' : ''}`}</button>` : `<button data-a="pkopen" class="prs" ${off}>${word}<small>最少 ${f(o.lo)}</small></button>`) : ''}</div>`;
};
// 確定加注的按鈕。自己填數目或拉滑桿時只換這個按鈕，不重畫整頁
const pkGo = ({ pk, me }) => {
  const o = PKR.can(pk, me),
    ok = Number.isInteger(PK.v) && PK.v >= o.lo && PK.v <= o.hi,
    bet = pk.bet[me] || 0,
    put = PK.v - bet;
  return `<button id="pkgo" class="go x two ${ok && PK.v === o.hi && S.sure === 'pkall' ? 'sure' : ''}" data-a="pkraise" ${ok && PK.wait !== pk.t ? '' : 'disabled'}>${
    !ok
      ? `要 ${f(o.lo)} 至 ${f(o.hi)}`
      : PK.v === o.hi
        ? bet
          ? `全下到 ${f(PK.v)}<small>${S.sure === 'pkall' ? `再按一次，再放 ${f(put)}` : `再放 ${f(put)}`}</small>`
          : `全下 ${f(put)}<small>${S.sure === 'pkall' ? '再按一次確定' : '用全部籌碼'}</small>`
        : `${pk.cur ? '加注到' : '下注'} ${f(PK.v)}${bet ? `<small>再放 ${f(put)}</small>` : ''}`
  }</button>`;
};
// 分了勝負：先開各人的底牌，公共牌未開完就逐張開，最後才寫輸贏
const pkShow = (G) => {
  const { pk, me } = G,
    L = pk.last,
    R0 = pkReel(pk),
    { done } = R0,
    ids = Object.keys(L.h),
    wins = [...new Set(L.pot.flatMap((x) => x.win))],
    use = new Set(done ? wins.flatMap((id) => L.use[id] || []) : []),
    mark = (c) => (done && ids.length ? (use.has(c) ? 'use' : 'dim') : ''),
    board = L.board.slice(0, R0.n);
  if (!done) pkLater(R0.next + 20);
  if (R0.k > PK.k) {
    PK.k = R0.k;
    snd('put');
  }
  if (done && !PK.told) {
    PK.told = true;
    const w = L.w[me] || 0;
    snd(w > 0 ? 'win' : w < 0 ? 'lose' : 'result');
  }
  const names = (A) => (A.length > 2 ? zh`${A.length} 個人` : A.map((id) => pkName(G, id)).join('、')),
    one = L.pot.length === 1 && wins.length === 1,
    w = L.w[me],
    // 本金不同就會分開幾個底池：只寫每人一共拿到幾多
    many = L.pot.length > 1,
    // 本金不同：解釋為什麼只贏到那麼多
    low = L.pot[0].win.find((id) => L.pot.length > 1 && !L.pot[1].who.includes(id)),
    why = low ? zh`${pkName(G, low)}只放了 ${f(L.pot[0].top)}，所以最多贏每人 ${f(L.pot[0].top)}，多出的由其他人再比。` : '',
    said = !done
      ? `<b>${R0.n < 5 ? '全下，逐張開牌…' : '開牌…'}</b>`
      : `<b>${one || wins.length === 1 ? zh`${names(wins)}贏了` : many ? '本金不同，分開計' : zh`${names(wins)}平分底池`}</b>${
          many && wins.length > 1 ? '' : `<small>${ids.length ? PKR.nameOf(L.v[wins[0]]) : '其他人都棄了牌'}</small>`
        }${why ? `<small>${why}</small>` : L.back && ids.length ? `<small>${zh`${pkName(G, L.back[0])}有 ${f(L.back[1])} 沒有人跟，已經退回。`}</small>` : ''}`;
  const ready = PKR.ready(pk, (id) => !G.on(id)).length >= PKR.MIN,
    out = done && pkOut(G),
    // 留時間給大家看清楚，伺服器也是這樣計
    soon = pk.at + PKR.look(L) - Date.now() - (inRoom() ? NET.skew || 0 : 0),
    waitLbl = done && ready && G.live && soon > 0 ? zh`下一鋪（${Math.ceil(soon / 1000)}）` : !done || ready ? '下一鋪' : '等其他人回來';
  if (soon > 0) pkLater(soon + 30);
  return `<section class="table ltb pks2 ${pkSmall()}">${pkTop(G)}${pkTable(
    G,
    pk.in,
    (id) =>
      L.h[id]
        ? `<span class="pch"><span class="phd">${L.h[id].map((c) => pkCard(c, mark(c))).join('')}</span></span>`
        : `<span class="pch">${pkMoney(pk.chips[id])}${pk.fold.includes(id) ? '<small class="pac act-fold">棄牌</small>' : ''}</span>`,
    done && wins.length === 1
      ? `<b class="lfi ${wins[0] === me ? 'me' : ''}">${names(wins)}</b><small>贏了</small>`
      : done
        ? '<b class="lfi">分勝負</b>'
        : '<b class="lfi">開牌</b>',
    pkDeck(board, `<div class="ppt"><small>底池</small>${pkMoney(L.pot.reduce((a, x) => a + x.v, 0))}</div>`, mark),
    (id) => `${L.h[id] ? 'sh' : ''} ${done && wins.includes(id) ? 'won' : pk.fold.includes(id) ? 'out' : ''}`,
    (id) => {
      const got = many && wins.length > 1 && L.got[id];
      return L.h[id] ? `<small class="pnm ${got ? 'got' : ''}">${!done ? '' : got ? `收 ${f(got)}` : PKR.NAMES[L.v[id][0]]}</small>` : '';
    },
  )}</section>
<div class="dock ldk"><div class="lres" role="status">${said}${done && w !== undefined ? `<p class="pme ${w > 0 ? 'up' : w < 0 ? 'dn' : ''}">你這一鋪 <b class="num">${w ? sg(w) : '不輸不贏'}</b></p>` : ''}</div>${pkErr()}${
    out || `<button class="go" data-a="pkdeal" ${done && ready && G.live && soon <= 0 ? '' : 'disabled'}>${waitLbl}</button>`
  }</div>`;
};
const pkStart = (G) => {
  const { pk, live, on } = G,
    ready = PKR.ready(pk, (id) => !on(id)).length >= PKR.MIN,
    out = pkOut({ ...G });
  return `<section class="table ltb lidle ${pkSmall()}">${pkTop(G)}${pkTable(
    G,
    pk.p,
    (id) =>
      `<span class="pch">${pkMoney(pk.chips[id])}<small class="pac ${pk.rest.includes(id) ? 'act-fold' : pk.chips[id] ? 'act-check' : 'act-raise'}">${pk.rest.includes(id) ? '休息' : pk.chips[id] ? '已入座' : '要加本金'}</small></span>`,
    `<b class="lfi">${pk.p.length ? `${pk.p.length} 人入座` : '未有人入座'}</b>`,
    pkDeck([], `<div class="ppt"><small>小盲 ${f(pk.sb)}，大盲 ${f(pk.sb * 2)}</small></div>`),
  )}</section><div class="dock ldk">${pk.off ? `<p>${E(pk.off)}</p>` : ''}${pkErr()}${
    pk.p.includes(G.me)
      ? out ||
        `<button class="go" data-a="pkdeal" ${ready && live ? '' : 'disabled'}>${ready ? '派牌開始' : '等其他人入座，最少兩個人'}</button>`
      : pkBuy(G)
  }</div>`;
};
// 各人的籌碼、本金和輸贏，加本金、休息和枱面設定
const pkScore = ({ pk, me, p, on }) => {
  const n = PKR.nets(pk),
    // 離開了房間但有數未計的人也要列出
    ids = [
      ...pk.p,
      ...Object.keys(pk.buy)
        .map(Number)
        .filter((id) => !pk.p.includes(id)),
    ],
    sat = pk.p.includes(me),
    free = pk.ph !== 'play',
    hold = pk.ph === 'show' && !pkReel(pk).done; // 未開完牌，先不要洩漏結果
  return `<section class="card"><h2>各人籌碼和輸贏</h2>${
    ids.length
      ? `<div class="lsc">${ids.map((id) => `<div class="${id === me ? 'me' : ''}">${liAv(p(id))}<span class="x"><b>${id === me ? '我' : E(p(id).name || '')}</b>${pk.ph !== 'idle' && pk.btn === id ? '<em class="pdls">莊</em>' : ''}${id !== 1 && !inRoom() ? '<small class="pcs">電腦</small>' : ''}${!pk.p.includes(id) ? '<small>已離座</small>' : on(id) ? '' : '<small class="lof">離線</small>'}<small class="pbi">本金 ${f(pk.buy[id])}</small></span><span class="pnt">${hold ? '…' : `${pkMoney(pk.chips[id])}<small class="num ${cl(n[id])}">${n[id] ? sg(n[id]) : '打和'}</small>`}</span></div>`).join('')}</div>`
      : '<p>還沒有人入座。</p>'
  }${
    sat
      ? `<div class="row wrap">${PK.add ? '' : `<button class="x" data-a="pkadd" ${pkIn({ pk, me }) ? 'disabled' : ''}>加本金</button>`}${pk.rest.includes(me) ? '' : `<button class="x" data-a="pkrest" data-i="1">${free ? '休息一下' : '<span class="nw">下一鋪</span><span class="nw">休息</span>'}</button>`}${inRoom() ? `<button class="x" data-a="pkup" ${pkIn({ pk, me }) ? 'disabled' : ''}>離座</button>` : ''}</div>`
      : ''
  }${pkIn({ pk, me }) ? '<p class="sm">玩完這一鋪才可以加本金或離座。</p>' : ''}${
    sat && free
      ? `<details class="mset"><summary>枱面設定（盲注 ${pk.sb}／${pk.sb * 2}・${pk.s ? pk.s + ' 秒' : '不限時'}）</summary><h3>小盲和大盲</h3><div class="quick">${[1, 5, 10, 25].map((v) => `<button data-a="pkblind" data-i="${v}" aria-pressed="${pk.sb === v}">${v}／${v * 2}</button>`).join('')}</div><div class="row psb"><label for="pksb" class="x">或者自己填小盲</label><input id="pksb" inputmode="numeric" maxlength="5" placeholder="${pk.sb}" value="${PK.sb}"><button data-a="pkblind">改</button></div><h3>每人有多少時間</h3><div class="quick lwt">${PKR.LIMITS.map((s) => `<button data-a="pklimit" data-i="${s}" aria-pressed="${pk.s === s}">${s ? s + ' 秒' : '不限時'}</button>`).join('')}</div></details>`
      : ''
  }${ids.length && free ? '<p class="pdu"><a class="b" href="#settle">全晚總結算：誰付誰多少</a></p>' : ''}${pkEnd({ pk, free, sat })}</section>`;
};
// 收枱：清走全部籌碼，未付的錢仍然留在全晚總結算
const pkEnd = ({ pk, free, sat }) =>
  sat && free && Object.keys(pk.buy).length
    ? `<button class="ghost pcl dng ${S.sure === 'pkclose' ? 'sure' : ''}" data-a="pkclose">${S.sure === 'pkclose' ? '再按一次，清走全部籌碼' : inRoom() ? '收枱，大家重新入座' : '收枱，重新入座'}</button>`
    : '';
function pokerPage(bar) {
  const G = pkNow();
  pkTrack(G);
  const { ph } = G.pk;
  return `${head('德州撲克')}${bar}${ph === 'play' ? pkPlay(G) : ph === 'show' ? pkShow(G) : pkStart(G)}${pkScore(G)}`;
}
V.poker = () => pokerPage('');
RV.poker = () => pokerPage(netBar());

/* ---------- 牌型大小 ---------- */
// 例子由大到小。粗框是構成這個牌型的牌
const PKLIST = [
  [9, 'As Ks Qs Js Ts', 5, '同一種花色，10 至 A'],
  [8, '9h 8h 7h 6h 5h', 5, '同一種花色，而且連續'],
  [7, 'Qs Qh Qc Qd 7h', 4, '四張一樣'],
  [6, 'Ks Kh Kd 8c 8h', 5, '三張一樣，加一對'],
  [5, 'Ad Jd 8d 6d 2d', 5, '五張同一種花色'],
  [4, 'Ts 9h 8c 7d 6s', 5, '五張連續，不用同花色'],
  [3, '7s 7h 7d Kc 4h', 3, '三張一樣'],
  [2, 'Js Jh 5c 5d Ah', 4, '兩個對子'],
  [1, 'Ks Kd 9h 6c 3s', 2, '兩張一樣'],
  [0, 'Ah Js 8c 5d 2s', 1, '沒有組合，比最大那張'],
];
const PKPICK = (t) => t.split(' ').map((x) => ('23456789TJQKA'.indexOf(x[0]) << 2) | 'shcd'.indexOf(x[1]));
const pkRanks = (now = -1) =>
  `<ol class="prk">${PKLIST.map(
    ([k, t, n, why]) =>
      `<li class="${k === now ? 'on' : ''}"><span class="x"><b>${PKR.NAMES[k]}</b>${k === now ? '<em>你現在</em>' : ''}<small>${why}</small></span><span class="phd">${PKPICK(
        t,
      )
        .map((c, i) => pkCard(c, i < n ? '' : 'dim'))
        .join('')}</span></li>`,
  ).join('')}</ol>`;
function pkRankOpen() {
  if (document.querySelector('dialog')) return;
  const G = pkNow(),
    now = pkIn(G) && G.d && !PK.hide ? PKR.best([...G.d, ...G.pk.board]).v[0] : -1,
    e = document.createElement('dialog');
  e.id = 'pkr';
  e.className = 'pop';
  e.setAttribute('aria-label', '牌型大小');
  e.innerHTML = `<h2>牌型大小</h2><p>由大到小。用自己兩張加枱中間五張，選最好的五張。同一種牌型就比點數，A 最大；花色不分大小。</p>${pkRanks(now)}<button class="go" data-v="x">返回</button>`;
  e.addEventListener('click', (v) => (v.target === e || v.target.closest('[data-v]')) && e.close());
  e.addEventListener('close', () => e.remove());
  document.body.append(e);
  e.showModal();
  e.scrollTop = 0;
}
addEventListener('hashchange', () => document.getElementById('pkr')?.close());

/* ---------- 按鈕 ---------- */
const pkSend = (op) => {
  PK.err = '';
  const { pk } = pkNow();
  if (inRoom()) {
    if (NET.st !== 'on') PK.err = '未連線，連線後才可以玩';
    else {
      if (['fold', 'call', 'raise', 'go'].includes(op.a)) PK.wait = pk.t;
      send({ k: 'pk', t: pk.t, ...op });
    }
    return;
  }
  // 測試模式：電腦輸光了就自動再帶入，休息過的也會回來
  if (op.a === 'go') for (const id of pk.p) if (id > 1 && !pk.chips[id]) PKR.step(pk, { a: 'sit', v: PKBOT }, id);
  if (op.a === 'close') {
    const { sb, s } = pk;
    dueKeep('k'); // 未付的錢留在總結算
    S.poker = null;
    Object.assign(pkSolo().pk, { sb, s, t: pk.t + 1 });
    return;
  }
  PK.err = PKR.step(pk, { t: pk.t, ...op }, 1, { rnd: R, sec: pkSolo().sec, now: Date.now() });
};
// 自己填數目或拖動滑桿
const pkType = (t) => {
  if (t.id === 'pksb') return void (PK.sb = t.value);
  PK.v = +t.value;
  S.sure = 0;
  const o = t.id === 'pkrg' ? document.getElementById('pkv') : document.getElementById('pkrg');
  if (o) o.value = t.id === 'pkrg' ? String(PK.v) : Math.min(+o.max, Math.max(+o.min, PK.v || +o.min));
  const b = document.getElementById('pkgo');
  if (b) b.outerHTML = pkGo(pkNow());
  app.querySelectorAll('.pqk button').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.i === PK.v));
};
const PKA = {
  pkbuy() {
    const v = +S.bamt;
    if (!v) return;
    S.bamt = '';
    PK.add = 0;
    pkSend({ a: 'sit', v });
  },
  pksit() {
    PK.add = 0;
    pkSend({ a: 'sit' });
  },
  pkadd() {
    PK.add = PK.add ? 0 : 1;
    S.bamt = '';
  },
  pkup: () => pkSend({ a: 'up' }),
  pkrest: (d) => pkSend({ a: 'rest', on: +d.i }),
  pkdeal: () => pkSend({ a: 'go' }),
  pkhide() {
    PK.hide = PK.hide ? 0 : 1;
  },
  pkrank() {
    pkRankOpen();
    return 1;
  },
  pkfold: () => pkSend({ a: 'fold' }),
  pkcall() {
    const { pk, me } = pkNow(),
      { call } = PKR.can(pk, me);
    // 全下要按兩次
    if (call && call === pk.chips[me] && !sure2('pkall')) return;
    pkSend({ a: 'call' });
  },
  pkopen() {
    PK.open = PK.open ? 0 : 1;
    S.sure = 0;
    const { pk, me } = pkNow();
    PK.v = PKR.can(pk, me).lo;
  },
  pkset(d) {
    PK.v = +d.i;
    if (d.go) {
      if (sure2('pkall2')) pkSend({ a: 'raise', v: PK.v });
    } else S.sure = 0;
  },
  pkstep(d) {
    const { pk, me } = pkNow(),
      o = PKR.can(pk, me);
    S.sure = 0;
    PK.v = Math.min(o.hi, Math.max(o.lo, PK.v + +d.i * pk.sb * 2));
  },
  pkraise() {
    const { pk, me } = pkNow();
    if (PK.v === PKR.can(pk, me).hi && !sure2('pkall')) return;
    pkSend({ a: 'raise', v: PK.v });
  },
  pklate: () => pkSend({ a: 'late' }),
  pkblind(d) {
    const v = d.i ? +d.i : +PK.sb;
    PK.sb = '';
    if (v) pkSend({ a: 'blind', v });
  },
  pklimit: (d) => pkSend({ a: 'limit', s: +d.i }),
  pkclose() {
    if (sure2('pkclose')) pkSend({ a: 'close' });
  },
};
Object.assign(RA, PKA);

/* ---------- 電腦對手，只在測試模式 ---------- */
// 隨機補完餘下的牌很多次，看看贏的機會。只用自己的兩張和已開的公共牌，不會偷看
const pkOdds = (h, board, foes, times = 120) => {
  const left = Array.from({ length: 52 }, (_, i) => i).filter((c) => !h.includes(c) && !board.includes(c));
  let win = 0;
  for (let k = 0; k < times; k++) {
    const need = 5 - board.length + foes * 2;
    for (let i = 0; i < need; i++) {
      const j = i + R(left.length - i);
      [left[i], left[j]] = [left[j], left[i]];
    }
    const b = [...board, ...left.slice(0, 5 - board.length)],
      me = PKR.best([...h, ...b]).v;
    let ok = 1;
    for (let q = 0; q < foes && ok; q++) {
      const at = 5 - board.length + q * 2,
        x = PKR.cmp(me, PKR.best([left[at], left[at + 1], ...b]).v);
      ok = x < 0 ? 0 : x ? ok : ok / 2;
    }
    win += ok;
  }
  return win / times;
};
const pkBot = (pk, id, h) => {
  const o = PKR.can(pk, id),
    foes = PKR.live(pk).length - 1,
    pot = PKR.total(pk.put),
    // 只看自己有幾多機會贏，加少少隨機，有時會車大炮
    win = pkOdds(h, pk.board, foes) + (R(100) - 50) / 700,
    good = win * (foes + 1), // 1 是和其他人一樣
    raise = (x) => ({ a: 'raise', v: Math.min(o.hi, Math.max(o.lo, Math.round((pk.cur + (pot + o.call) * x) / pk.sb) * pk.sb)) });
  // 已經加過幾次就不再鬥大，免得電腦之間無止境地加
  const calm = pk.cur > pk.sb * 24;
  if (o.raise && !calm && (good > 1.7 || (good > 1.35 && R(3)) || !R(18))) return raise([0.4, 0.6, 0.9][R(3)]);
  if (o.raise && calm && win > 0.8) return raise(1);
  if (!o.call) return { a: 'call' };
  return { a: win > o.call / (pot + o.call) + (o.call > pk.chips[id] / 3 ? 0.08 : -0.03) ? 'call' : 'fold' };
};
const pkBots = (again) => {
  if (cur() !== 'poker' || inRoom() || (NET.on && !NET.test)) {
    clearTimeout(PK.bot);
    PK.botT = null;
    return;
  }
  const { pk, sec } = pkSolo(),
    { t } = pk;
  if (PK.botT === t && again !== true) return;
  clearTimeout(PK.bot);
  PK.botT = t;
  if (pk.ph !== 'play' || pk.turn < 2) return;
  // 自己棄了牌就行快些，不用等太久
  const wait = pk.fold.includes(1) || !pk.in.includes(1) ? 600 : 1500;
  PK.bot = setTimeout(
    () => {
      if (S.poker?.pk !== pk || pk.t !== t || cur() !== 'poker') return;
      if (document.querySelector('dialog')) return pkBots(true);
      PK.botT = null;
      const c = { rnd: R, sec, now: Date.now() },
        id = pk.turn;
      if (PKR.step(pk, { ...pkBot(pk, id, sec.h[id]), t }, id, c)) PKR.step(pk, { a: 'call', t }, id, c);
      draw();
    },
    Math.max(0, pk.at + wait - Date.now()),
  );
};
const pkTicks = () => cur() === 'poker' && pkTick();
// motion.js 在這個檔案之後才載入
addEventListener('DOMContentLoaded', () => afterDraw.push(pkBots, pkTicks));
