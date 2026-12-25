// 誰是臥底的畫面，真人房間和測試模式共用。規則在 js/spy-rules.js
// 描述是用口講的，手機只負責派詞、提示輪到誰、投票和點票
// 只屬於這部手機：open 自己的詞正在打開、pick 準備投誰、err 未能做到的原因、t 上一次畫面的步數、n 第幾局、since 這一步開始了多久
const SY = { open: 0, openT: null, pick: 0, err: '', t: -1, n: -1, since: 0, tm: null, bot: null, botT: null };
const SPEEK = 12000; // 打開了自己的詞，多久後自動蓋住，免得旁邊的人看到
/* ---------- 測試模式的電腦：會用文字形容 ---------- */
// 兩個詞、兩個詞都說得通的形容、只適合第一個的、只適合第二個的
const SYBOT = [
  [
    '蛋撻',
    '葡撻',
    ['是甜的', '圓形的', '外面是酥皮', '喝茶時會吃', '剛出爐最好吃'],
    ['面頭滑滑的，很平', '黃色，很乾淨', '酒樓點心常見'],
    ['面頭有些焦', '路環有名店', '遊客會排隊買'],
  ],
  [
    '湯圓',
    '水餃',
    ['要用水煮', '用碗裝', '裡面有餡', '一口一個', '過年過節會吃'],
    ['甜的', '圓的', '元宵節會吃'],
    ['鹹的', '可以點醋', '裡面有肉和菜'],
  ],
  [
    '舞獅',
    '舞龍',
    ['過年會看到', '有鑼鼓聲', '要很多練習', '小朋友愛看', '動作很快'],
    ['兩個人一隊', '會採青', '會眨眼睛'],
    ['要很多人一起', '身體很長', '跟著一粒珠走'],
  ],
  [
    '雨傘',
    '雨衣',
    ['下雨會用', '可以摺起來', '用完會濕', '包裡常備', '有很多顏色'],
    ['要用手拿', '晴天也可以用', '大風會反轉'],
    ['穿在身上', '騎車的人會用', '有帽子'],
  ],
  [
    '巴士',
    '輕軌',
    ['每天很多人坐', '可以刷卡', '有很多站', '有冷氣', '繁忙時間很擠'],
    ['在馬路上走', '會遇到塞車', '有司機'],
    ['有自己的路軌', '不會塞車', '車站在高處'],
  ],
  [
    '煙花',
    '炮仗',
    ['過年會有', '很大聲', '要點火', '小朋友要小心', '很熱鬧'],
    ['在天上', '晚上才好看', '有很多顏色'],
    ['一長串', '紅色的', '地上會有很多紅紙'],
  ],
];
const sySolo = () => {
  if (!S.spy) {
    S.spy = { sp: SpyRules.fresh(), sec: SpyRules.hidden(), said: {} };
    S.spy.sp.p = S.names.map((_, i) => i + 1); // 規則用 0 代表「沒有人」，所以編號由 1 起
  }
  return S.spy;
};
const syNow = () => {
  if (!inRoom()) {
    const { sp, sec, said } = sySolo();
    return {
      sp,
      me: 1,
      card: SpyRules.card(sec, 1),
      said,
      on: () => true,
      live: true,
      p: (i) => ({ name: S.names[i - 1], av: S.av[i - 1], col: COL0[(i - 1) % COL0.length] }),
    };
  }
  const sp = look().sp || SpyRules.fresh();
  return {
    sp,
    me: NET.me,
    card: NET.card?.n === sp.n ? NET.card : null,
    said: {},
    on: (id) => NET.online.includes(id),
    live: NET.st === 'on',
    // 已出局的人離開後，名單上可能沒有了他
    p: (id) => {
      const k = NET.room.people.findIndex((x) => x.id === id);
      return { ...(NET.room.people[k] || { name: '離開了', av: 0 }), col: COL0[Math.max(0, k) % COL0.length] };
    },
  };
};
const syLater = (ms) => {
  clearTimeout(SY.tm);
  SY.tm = setTimeout(() => cur() === 'spy' && netDraw(), Math.max(30, ms));
};
const sySlow = () => Date.now() - SY.since > SpyRules.SLOW;
const syName = ({ p, me }, id) => (id === me ? '你' : E(p(id).name));
const syNames = (G, L) => L.map((id) => syName(G, id)).join('、');

// 每次重畫先看看局勢變了什麼
function syTrack({ sp, me }) {
  if (SY.t === sp.t && SY.n === sp.n) return;
  const first = SY.n < 0 || !document.querySelector('.pg-spy');
  Object.assign(SY, { t: sp.t, err: '', pick: 0, since: Date.now() });
  if (SY.n !== sp.n) {
    SY.n = sp.n;
    SY.open = 0; // 新的詞一定先蓋住
    if (!first) snd('chip');
  }
  if (first) return;
  if (sp.ph === 'end') snd(!sp.in.includes(me) ? 'result' : syWon(sp, me) ? 'win' : 'lose');
  else if (sp.ph === 'out') snd('result');
  else if ((sp.ph === 'talk' && sp.q[0] === me) || (sp.ph === 'vote' && sp.live.includes(me))) snd('turn');
}
const syWon = ({ res }, id) => res.s.includes(id) === (res.win === 'spy');

/* ---------- 畫面 ---------- */
const syRole = (spy) => `<em class="syr ${spy ? 'spy' : ''}">${spy ? '臥底' : '平民'}</em>`;
// 現在去到哪一步
const syStep = (k) =>
  `<ol class="sys">${['輪流講', '投票', '揭曉'].map((x, i) => `<li class="${i === k ? 'now' : ''}" ${i === k ? 'aria-current="step"' : ''}><b>${i + 1}</b>${x}</li>`).join('')}</ol>`;
const syTop = ({ sp }) =>
  `<p class="syi"><span>第 ${sp.r} 輪，剩 ${sp.live.length} 人</span><em>${sp.k} 個臥底${sp.out.some((x) => x.spy) ? `，找到 ${sp.out.filter((x) => x.spy).length} 個` : ''}</em></p>`;
// 自己的詞語，預設蓋住
const syCard = ({ card }) =>
  card
    ? `<button class="syc ${SY.open ? 'on' : ''}" data-a="syopen" aria-expanded="${!!SY.open}"><small>我的詞語</small>${SY.open ? `<b class="syw" data-raw>${E(card.w)}</b><small>按一下蓋住</small>` : '<b>按一下看</b><small>別讓人看到</small>'}</button>`
    : '';
// 各人的狀態。投票時，未出局的人就是投票的按鈕
const syRing = (G) => {
  const { sp, me, p, on, said } = G,
    can = sp.ph === 'vote' && sp.live.includes(me) ? SpyRules.targets(sp, me) : [],
    mine = SY.pick || G.card?.v;
  return `<ol class="lrg syg">${sp.in
    .map((id) => {
      const x = p(id),
        gone = sp.out.find((o) => o.id === id),
        now = sp.ph === 'talk' && sp.q[0] === id,
        tag = gone
          ? `<small>出局</small>${syRole(gone.spy)}`
          : !on(id)
            ? '<small class="lof">離線</small>'
            : sp.ph === 'vote'
              ? `<small>${sp.did.includes(id) ? '✓ 已投票' : '未投票'}</small>`
              : now
                ? '<small>正在講</small>'
                : sp.q.includes(id)
                  ? '<small>未講</small>'
                  : sp.pk.length && !sp.pk.includes(id)
                    ? '<small>等投票</small>'
                    : '<small>✓ 已講</small>',
        body = `${liAv(x)}<span><b>${id === me ? '我' : E(x.name)}</b>${tag}${said[id] && !gone ? `<q>${E(said[id])}</q>` : ''}</span>`;
      return can.includes(id)
        ? `<li class="syv"><button data-a="sypick" data-i="${id}" aria-pressed="${mine === id}">${body}</button></li>`
        : `<li class="${now ? 'now' : ''} ${gone ? 'syx' : ''}" ${now ? 'aria-current="true"' : ''}>${body}</li>`;
    })
    .join('')}</ol>`;
};
const syErr = () => (SY.err ? `<p class="lerr" role="alert">${E(SY.err)}</p>` : '');
const syWatch = ({ sp, me }) =>
  sp.p.includes(me)
    ? '<p class="lw">這一局已經開始，下一局就有你。</p>'
    : '<p class="lw">你在旁觀。入座之後，下一局就可以玩。</p><button class="go" data-a="sysit">入座</button>';
const syTalk = (G) => {
  const { sp, me, on } = G,
    id = sp.q[0],
    mine = id === me,
    skip = !on(id) || sySlow();
  if (!mine && !skip) syLater(SY.since + SpyRules.SLOW + 200 - Date.now());
  return `<section class="table ltb">${syStep(0)}${syTop(G)}<div class="syn" role="status"><b>${mine ? '輪到你講！' : zh`輪到${E(G.p(id).name)}講`}</b>${sp.pk.length ? `<small>${zh`${syNames(G, sp.pk)}同票，再講一次`}</small>` : ''}</div>${syRing(G)}</section>
<div class="dock ldk">${
    !sp.in.includes(me)
      ? syWatch(G)
      : `${syCard(G)}${syErr()}${
          mine
            ? `<p class="lw">${inRoom() ? '用一句話形容你的詞語，不可以講出裡面的字。' : '心裡想一句形容就可以，電腦聽不到。'}</p><button class="go" data-a="sysaid" ${G.live ? '' : 'disabled'}>我講完了</button>`
            : `<p class="lw" role="status">${sp.live.includes(me) ? zh`聽${E(G.p(id).name)}怎樣形容${on(id) ? '' : '（離線）'}` : '你已經出局，不可以提示其他人。'}</p>${skip ? '<button data-a="syskip">跳過他</button>' : ''}`
        }`
  }</div>`;
};
const syVote = (G) => {
  const { sp, me, on, card } = G,
    wait = sp.live.filter((id) => !sp.did.includes(id)),
    done = sp.did.includes(me),
    can = sp.live.includes(me),
    was = done ? card?.v : 0,
    pick = SY.pick && SY.pick !== was ? SY.pick : 0,
    close = wait.length && (sySlow() || wait.every((id) => !on(id)));
  if (!close) syLater(SY.since + SpyRules.SLOW + 200 - Date.now());
  return `<section class="table ltb">${syStep(1)}${syTop(G)}<div class="syn" role="status"><b>${can && !done ? '你覺得誰是臥底？' : `已投 ${sp.did.length} / ${sp.live.length}`}</b><small>${can && !done ? (sp.pk.length ? '只可以投同票的人' : '點一個人，再按投票') : zh`等${syNames(G, wait)}投票`}</small></div>${syRing(G)}</section>
<div class="dock ldk">${
    !sp.in.includes(me)
      ? syWatch(G)
      : `${syCard(G)}${syErr()}${
          !can
            ? '<p class="lw">你已經出局，看他們怎樣投。</p>'
            : done && !pick
              ? `<p class="lw" role="status">${was ? zh`你投了${E(G.p(was).name)}。未公布前可以改。` : '正在送出…'}</p>`
              : `<button class="go" data-a="syvote" ${pick && G.live ? '' : 'disabled'}>${pick ? zh`${done ? '改投' : '投'}${E(G.p(pick).name)}` : '先點一個人'}</button>`
        }${close ? '<button data-a="syclose">不等了，現在點票</button>' : ''}`
  }</div>`;
};
// 誰投了誰，票多的在上面
const syVotes = (G) => {
  const { v } = G.sp.last,
    to = {};
  for (const [a, b] of Object.entries(v)) (to[b] ||= []).push(+a);
  const L = Object.entries(to).sort((a, b) => b[1].length - a[1].length);
  return `<section class="card syvs"><h2>誰投了誰</h2>${
    L.length
      ? L.map(
          ([id, by]) =>
            `<div class="row">${liAv(G.p(+id))}<span class="x"><b>${+id === G.me ? '我' : E(G.p(+id).name)}</b><small>${zh`${by.map((i) => (i === G.me ? '我' : E(G.p(i).name))).join('、')}投的`}</small></span><b class="num">${by.length} 票</b></div>`,
        ).join('')
      : '<p>沒有人投票。</p>'
  }</section>`;
};
// 公布後要等一會才可以按，讓大家先看清楚
const syReady = () => {
  const left = SY.since + SpyRules.LOOK + 200 - Date.now();
  if (left > 0) syLater(left);
  return left <= 0;
};
const syOut = (G) => {
  const { sp, me, live } = G,
    L = sp.last,
    x = L.who && sp.out[sp.out.length - 1],
    ok = syReady() && live;
  return `<div class="lcol"><section class="table ltb">${syStep(2)}<div class="syn" role="status">${
    x
      ? `${liAv(G.p(x.id))}<b>${zh`${syName(G, x.id)}出局`}</b><p class="syb ${x.spy ? 'spy' : ''}">${x.spy ? '是臥底！' : '是平民，投錯了'}</p><small>${x.spy ? '還有臥底未找到' : '臥底仍然在你們之中'}</small>`
      : L.tie.length
        ? `<b>同票</b><p class="syb">${syNames(G, L.tie)}</p><small>${L.again ? '他們再講一次，然後再投' : '再次同票，這一輪沒有人出局'}</small>`
        : '<b>沒有人出局</b><small>沒有人投票</small>'
  }</div></section>${syVotes(G)}</div>
<div class="dock ldk">${syErr()}${sp.in.includes(me) ? `<button class="go" data-a="syon" ${ok ? '' : 'disabled'}>${L.again ? '同票的人再講' : `開始第 ${sp.r + 1} 輪`}</button>` : syWatch(G)}</div>`;
};
const syEnd = (G) => {
  const { sp, me, live } = G,
    { win, w, s } = sp.res,
    played = sp.in.includes(me),
    won = played && syWon(sp, me),
    ok = syReady() && live && sp.p.filter((id) => G.on(id)).length >= SpyRules.MIN;
  return `<div class="lcol"><section class="table ltb">${syStep(2)}<div class="syn" role="status">${played ? `<p class="sywl ${won ? 'up' : 'dn'}">${won ? '你贏了！' : '你輸了'}</p>` : ''}<b>${win === 'spy' ? '臥底贏' : '平民贏'}</b><small>${win === 'spy' ? '臥底人數不少於平民' : '全部臥底已經找到'}</small></div>
<div class="sy2"><div><small>平民的詞</small><b data-raw>${E(w[0])}</b></div><div class="spy"><small>臥底的詞</small><b data-raw>${E(w[1])}</b></div></div>
<ol class="lrg syg">${[...sp.in]
    .sort((a, b) => s.includes(b) - s.includes(a))
    .map((id) => `<li>${liAv(G.p(id))}<span><b>${id === me ? '我' : E(G.p(id).name)}</b>${syRole(s.includes(id))}</span></li>`)
    .join('')}</ol></section>${syVotes(G)}</div>
<div class="dock ldk">${syErr()}${sp.p.includes(me) ? `<button class="go" data-a="sygo" ${ok ? '' : 'disabled'}>再玩一局</button>` : '<button class="go" data-a="sysit">入座</button>'}</div>`;
};
const syStart = ({ sp, me, on, live }) => {
  const sat = sp.p.includes(me),
    n = sp.p.filter((id) => on(id)).length,
    ready = n >= SpyRules.MIN;
  return `<section class="table ltb lidle">${sv(SPYPIC)}<p role="status">${sp.off ? `${E(sp.off)}。` : ''}${
    sat
      ? ready
        ? `${n} 人入座，會有 ${SpyRules.spies(n)} 個臥底。人齊就可以派詞。`
        : `還差 ${SpyRules.MIN - n} 人。四人或以上更好玩。`
      : '每人收到一個詞語，臥底那個有少少不同。輪流用口形容，再投票找出臥底。'
  }</p></section>
<div class="dock ldk">${syErr()}${sat ? `<button class="go" data-a="sygo" ${ready && live ? '' : 'disabled'}>${ready ? '人齊，派詞' : '等其他人入座'}</button>` : `<button class="go" data-a="sysit" ${live ? '' : 'disabled'}>入座</button>`}</div>`;
};
const syScore = ({ sp, me, p, on }) =>
  `<section class="card"><h2>各人贏了幾局</h2>${
    sp.p.length
      ? `<div class="lsc">${sp.p.map((id) => `<div>${liAv(p(id))}<span class="x"><b>${id === me ? '我' : E(p(id).name)}</b>${id !== me && !inRoom() ? '<small class="pcs">電腦</small>' : ''}${on(id) ? '' : '<small class="lof">離線</small>'}</span><b class="num">${sp.wins[id] || 0}</b></div>`).join('')}</div>`
      : '<p>還沒有人入座。</p>'
  }${
    sp.p.includes(me) && !SpyRules.active(sp)
      ? `<div class="row wrap lact">${inRoom() ? '<button class="x" data-a="syup">離座</button>' : ''}${Object.values(sp.wins).some(Boolean) ? `<button class="x dng ${S.sure === 'syzero' ? 'sure' : ''}" data-a="syzero">${S.sure === 'syzero' ? '再按一次清零' : '由零開始'}</button>` : ''}</div>`
      : ''
  }</section>`;
function spyPage(bar) {
  const G = syNow();
  syTrack(G);
  const page = { talk: syTalk, vote: syVote, out: syOut, end: syEnd }[G.sp.ph] || syStart;
  return `${head('誰是臥底')}${bar}${page(G)}${syScore(G)}`;
}
V.spy = () => spyPage('');
RV.spy = () => spyPage(netBar());

/* ---------- 按鈕 ---------- */
const sySolve = (op, by) => {
  const { sp, sec, said } = sySolo(),
    err = SpyRules.step(sp, { t: sp.t, ...op }, by, { rnd: R, sec, words: SYBOT.map((x) => x.slice(0, 2)), now: Date.now() });
  if (op.a === 'go' && !err) for (const k in said) delete said[k];
  return err;
};
const sySend = (op) => {
  SY.err = '';
  if (!inRoom()) SY.err = sySolve(op, 1);
  else if (NET.st !== 'on') SY.err = '未連線，連線後才可以玩';
  else send({ k: 'sp', t: syNow().sp.t, ...op });
};
const SYA = {
  sysit: () => sySend({ a: 'sit' }),
  syup: () => sySend({ a: 'up' }),
  sygo: () => sySend({ a: 'go' }),
  syon: () => sySend({ a: 'on' }),
  sysaid: () => sySend({ a: 'said' }),
  syskip: () => sySend({ a: 'skip' }),
  syclose: () => sySend({ a: 'close' }),
  syopen() {
    clearTimeout(SY.openT);
    SY.open = SY.open ? 0 : 1;
    if (SY.open)
      SY.openT = setTimeout(() => {
        SY.open = 0;
        if (cur() === 'spy') netDraw();
      }, SPEEK);
  },
  sypick(d) {
    SY.pick = +d.i;
  },
  syvote() {
    const who = SY.pick;
    if (who) sySend({ a: 'vote', who });
    if (!SY.err) SY.pick = 0;
  },
  syzero() {
    if (sure2('syzero')) sySend({ a: 'zero' });
  },
};
Object.assign(RA, SYA);

/* ---------- 電腦對手，只在測試模式 ---------- */
// 電腦只知道自己的詞和大家講過的話，不會偷看別人的詞
const syHint = (sec, by, past) => {
  const x = SYBOT.find((y) => y.includes(sec.w[by])),
    own = x[x[0] === sec.w[by] ? 3 : 4],
    left = (L) => L.filter((h) => !past.includes(h)),
    [a, b] = R(10) < 7 ? [x[2], own] : [own, x[2]],
    L = left(a).length ? left(a) : left(b);
  return L.length ? L[R(L.length)] : '同上次一樣';
};
// 別人的形容不適合自己的詞，就懷疑他。聽不到你講什麼，所以對你沒有判斷
const syGuess = (sp, sec, by, past) => {
  const x = SYBOT.find((y) => y.includes(sec.w[by])),
    [own, odd] = x[0] === sec.w[by] ? [x[3], x[4]] : [x[4], x[3]],
    doubt = (id) => (past[id] || []).reduce((a, h) => a + (odd.includes(h) ? 2 : own.includes(h) ? -2 : 0), 0) + R(100) / 100;
  return SpyRules.targets(sp, by)
    .map((id) => [doubt(id), id])
    .sort((a, b) => b[0] - a[0])[0][1];
};
const syBots = (again) => {
  if (cur() !== 'spy' || inRoom() || (NET.on && !NET.test)) {
    clearTimeout(SY.bot);
    SY.botT = null;
    return;
  }
  const { sp, sec, said } = sySolo(),
    key = `${sp.n}.${sp.t}.${sp.did.length}`;
  // 同一步已經在等就不用由頭等過
  if (SY.botT === key && again !== true) return;
  clearTimeout(SY.bot);
  SY.botT = key;
  const who = sp.ph === 'talk' ? sp.q[0] : sp.ph === 'vote' ? sp.live.find((id) => id > 1 && !sp.did.includes(id)) : 0;
  if (!who || who === 1) return;
  SY.bot = setTimeout(
    () => {
      if (S.spy?.sp !== sp || `${sp.n}.${sp.t}.${sp.did.length}` !== key || cur() !== 'spy') return;
      if (document.querySelector('dialog')) return syBots(true);
      sec.past ||= {};
      if (sec.pastN !== sp.n) Object.assign(sec, { past: {}, pastN: sp.n });
      if (sp.ph === 'talk') {
        said[who] = syHint(sec, who, Object.values(sec.past).flat());
        (sec.past[who] ||= []).push(said[who]);
        sySolve({ a: 'said' }, who);
      } else sySolve({ a: 'vote', who: syGuess(sp, sec, who, sec.past) }, who);
      draw();
    },
    sp.ph === 'talk' ? 2200 : 700,
  );
};
// motion.js 在這個檔案之後才載入
addEventListener('DOMContentLoaded', () => afterDraw.push(syBots));
