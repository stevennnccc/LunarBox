// 道具：說明什麼時候可以用、用之前會有什麼結果，用完之後全部手機見到對誰有什麼效果
// 規則把每次使用記在 B.its，這裡負責顯示。名稱、價錢和說明在 data/cards.js 的 IT
// 自動的道具不用按；其他要輪到自己、擲骰之前按
const IAUTO = [1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
  // 要揀一個人的道具
  IAIM = [9, 10, 11, 12, 18, 21],
  // 手機多過一件時用的短說明，最多五個字
  ISHORT = [
    '收雙倍租',
    '免一次租',
    '自己揀步數',
    '截停下個',
    '攞現金',
    '擋整蠱',
    '行雙倍',
    '擲多次',
    '去自己舖',
    '嚇退人',
    '淨一粒骰',
    '交換位置',
    '攞人道具',
    '停人收租',
    '位置調亂',
    '彈返轉頭',
    '踩中賠錢',
    '碰運氣',
    '兩個人收',
    '免費起樓',
    '全枱拍賣',
    '鬥擲骰',
  ],
  IWHEN = {
    0: '自動用：下次有人停在你的舖位交租',
    1: '自動用：下次你要交租',
    5: '自動用：下次有人對你用道具',
    15: '自動用：下次有人對你用道具',
  },
  itWhen = (k) => IWHEN[k] || `輪到你，擲骰之前撳${[2, 6, 7, 8, 11].includes(k) ? '（在差館用不到）' : ''}`,
  // 規則頁的分類
  IKIND = [
    ['自動用，唔使撳', [0, 1, 5, 15]],
    ['改走法', [2, 6, 7, 8]],
    ['碰運氣同起樓', [17, 19]],
    ['整蠱人', [4, 9, 10, 11, 12, 13, 16]],
    ['同人一齊玩', [18, 21]],
    ['全部人都有份', [3, 14, 20]],
  ],
  // 正在地圖揀一格
  itMap = (B) => ['place', 'trap', 'taxi', 'shut'].includes(B.sub);
let itOf = 0, // 正在看哪一盤
  itSeen = 0, // 已經顯示到第幾件
  itL = [];
const itDone = new Set(); // 行走時已經即場顯示過
// 記一件事：k 道具，y 種類（use 用了、hit 撞到掘路牌、get 得到），i 用的人，j 受影響的人，v 金額或步數，c 格號
function itLog(k, y, i, j, v, c) {
  const B = S.board;
  B.itN = (B.itN || 0) + 1;
  (B.its ||= []).push({ n: B.itN, k, y, i, j, v, c });
  if (B.its.length > 12) B.its.shift();
}
// 加一件道具；滿三件就加不到
function itGet(i, k) {
  const B = S.board;
  if (B.items[i].length >= RULE.items) return 0;
  B.items[i].push(k);
  itLog(k, 'get', i, -1, 0, -1);
  return 1;
}
// 討利是會問誰：其他人之中現金最多的
const begWho = (i) => {
  const B = S.board;
  return S.names
    .map((_, j) => j)
    .filter((j) => j !== i && !bdGone(j))
    .sort((a, b) => B.cash[b] - B.cash[a])[0];
};
const begSum = (j) => Math.min(150, S.board.cash[j]);
// 走 n 步會停在哪一格，計算掘路牌
function destOf(i, n) {
  const B = S.board,
    d = B.fx === 'back' ? -1 : 1; // 倒後行
  for (let k = 1; k <= n; k++) if (stepOf(B.pos[i], k * d) === B.block) return B.block;
  return stepOf(B.pos[i], n * d);
}
// 停在那一格對自己有什麼結果，用幾個字說明
function cellTip(c) {
  const [, k, v] = C[c],
    o = own(c);
  if (k === 'p' || k === 't') return !o ? `買 ${price(c)}` : o[0] ? (rent(c) ? `交租 ${rent(c)}` : '不用交租') : '你的舖';
  return (
    {
      s: `領 ${goPay(0)}`,
      x: `付 ${v}`,
      y: `獎池 ${f(S.board.pot)}`,
      f: '買道具',
      c: '抽籤',
      g: '抽利是',
      b: `領 ${RULE.port}`,
      j: '去差館',
      q: '路過，冇事',
      k: '魚蝦蟹',
      h: '賭馬',
    }[k] || ''
  );
}

/* ---------- 自己的道具 ---------- */
const itTag = (k) => `<u class="${IAUTO[k] ? 'au' : ''}">${IAUTO[k] ? '自動' : '自己撳'}</u>`;
// 輪到自己：每件寫明效果。自動的不是按鈕
function itRow(B) {
  const L = B.items[0];
  if (!L.length) return '';
  return `<div class="its n${L.length}">${L.map((k) => {
    const [n, a, , t] = IT[k],
      no = itNo(0, k),
      h = `${sv(IC[a])}<span class="x"><b>${n}</b><small>${no || t}</small><small class="st">${no ? '用不到' : ISHORT[k]}</small></span>`;
    return IAUTO[k]
      ? `<div class="itc">${h}<u class="au">自動</u></div>`
      : `<button class="itc" data-a="item" data-i="${k}" ${no ? 'disabled' : ''}>${h}${no ? '' : '<u>用</u>'}</button>`;
  }).join('')}</div>`;
}
// 今次擲骰已經有的效果
const itOn = (B) => {
  const L = [
    B.fast && [6, '今次行雙倍步數'],
    B.twice && [7, '行完再擲多一次'],
    B.slow?.[0] && !B.jail[0] && [10, '今次淨係擲一粒骰'],
  ].filter(Boolean);
  return L.length
    ? `<div class="ith on" role="status">${L.map(([k, t]) => `<span>${sv(IC[IT[k][1]])}<b>${t}</b></span>`).join('')}</div>`
    : '';
};
// 未輪到自己：提醒手上有什麼、什麼時候有用
const itHint = (B) =>
  B.items[0].length && !BD.spec
    ? `<div class="ith"><small>你的道具</small>${B.items[0].map((k) => `<span>${sv(IC[IT[k][1]])}<b>${IT[k][0]}</b>${IAUTO[k] ? '自動' : '輪到你可用'}</span>`).join('')}</div>`
    : '';
// 對方有沒有東西擋
const guardTip = (j) => (S.board.items[j].includes(15) ? '有反彈鏡，會彈返畀你' : S.board.items[j].includes(5) ? '有平安符，會擋咗' : '');
// 用之前：先說明會怎樣
function itSub(B, back) {
  if (B.sub === 'beg') {
    const j = begWho(0),
      x = begSum(j);
    return `<div class="row ihd">${sv(IC[IT[4][1]])}<b class="x">${IT[4][0]}</b>${back}</div><div class="row">${tkn(j)}<p class="x">而家現金最多係<b>${E(S.names[j])}</b>，有 ${f(B.cash[j])}。${guardTip(j) ? `佢${guardTip(j)}。` : ''}</p></div><button class="go" data-a="beg" ${x ? '' : 'disabled'}>向${E(S.names[j])}攞 ${x}</button>`;
  }
  if (B.sub === 'remote')
    return `<div class="row ihd">${sv(IC[IT[2][1]])}<b class="x">${IT[2][0]}：想去邊？</b>${back}</div><div class="rmt">${[
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]
      .map((n) => {
        const c = destOf(0, n);
        return `<button data-a="remote" data-i="${n}"><small>${n} 步${c === stepOf(B.pos[0], B.fx === 'back' ? -n : n) ? '' : '，掘路停低'}</small><b>${C[c][0]}</b><small>${cellTip(c)}</small></button>`;
      })
      .join('')}</div>`;
  const head = (k, t) => `<div class="row ihd">${sv(IC[IT[k][1]])}<b class="x">${t}</b>${back}</div>`,
    row = (c, s, u) =>
      `<button class="upb" data-a="cell" data-i="${c}"><i style="background:${GC[C[c][3]] || '#5a5560'}"></i><span class="x"><b>${C[c][0]}</b><small>${s}</small></span><u>${u}</u></button>`;
  if (B.sub === 'taxi')
    return `${head(8, `坐${IT[8][0]}去邊？`)}<small>${B.msg || '揀下面一間，或者撳地圖上你嘅舖。經過起點照樣收錢。'}</small>${taxiTo(0)
      .slice(0, 3)
      .map((c) => row(c, `${AT[c] <= AT[B.pos[0]] ? `經過起點，收 ${goPay(0)}` : '唔會經過起點'}`, '去呢度'))
      .join('')}`;
  if (B.sub === 'shut')
    return `${head(13, '圍邊間舖？')}<small>${B.msg || '揀下面一間，或者撳地圖。圍到你下個回合為止，嗰間舖冇租收。'}</small>${shutAt(0)
      .slice(0, 3)
      .map((c) => row(c, `${E(S.names[own(c)[0]])}的，租 ${rent(c)}${guardTip(own(c)[0]) ? `。${guardTip(own(c)[0])}` : ''}`, '圍呢間'))
      .join('')}`;
  if (B.sub.startsWith('aim')) {
    const k = +B.sub.slice(3),
      at = (c) => C[c][0],
      what = (j) =>
        k === 18
          ? `你哋各收 ${RULE.pal}`
          : k === 21
            ? `有 ${f(B.cash[j])}`
            : guardTip(j)
              ? guardTip(j)
              : k === 9
                ? `退到${at(stepOf(B.pos[j], -RULE.back))}`
                : k === 10
                  ? '下次淨係一粒骰'
                  : k === 11
                    ? `你會去${at(B.pos[j])}`
                    : `有 ${B.items[j].length} 件，隨機攞一件`;
    return `${head(k, `${IT[k][0]}：揀邊個？`)}<div class="rmt aim">${aimAt(0, k)
      .map((j) => `<button data-a="aim" data-i="${j}">${tkn(j)}<b>${E(S.names[j])}</b><small>${what(j)}</small></button>`)
      .join('')}</div>${k === 9 || k === 11 ? '<small>淨係郁棋子，唔使交租，亦唔會抽籤。</small>' : ''}`;
  }
  if (B.sub.startsWith('use')) {
    const k = +B.sub.slice(3);
    return `${head(k, IT[k][0])}<p>${IT[k][3]}。${k === 14 ? '在差館嘅人唔使郁。淨係郁棋子，唔使交租。' : k === 17 ? `可能開到：${RULE.scratch.join('、')}。` : k === 19 ? `今次會起${C[upBest(0)]?.[0]}，起到${lvName((own(upBest(0))?.[1] || 0) + 1)}。` : k === 20 ? '你自己都可以出價，拍完照樣輪到你擲骰。' : ''}</p><button class="go" data-a="ituse" data-i="${k}">用${IT[k][0]}</button>`;
  }
  if (B.sub === 'trap')
    return `${head(16, `撳地圖一格，放${IT[16][0]}`)}<small>下個停喺嗰格嘅人（唔包括你）賠 ${RULE.trap} 畀你。${B.trap ? `${C[B.trap.c][0]}嗰塊會收走。` : ''}</small>`;
  // 掘路牌：租金最貴的自己舖位最着數
  const m = mine(0)
    .filter((c) => rent(c) && c !== B.block)
    .sort((a, b) => rent(b) - rent(a))
    .slice(0, 2);
  return `<div class="row ihd">${sv(IC.掘路)}<b class="x">撳地圖一格，放${IT[3][0]}</b>${back}</div><small>下個經過嘅人（包括你）要停喺嗰格。放喺自己間舖，人哋就要交租。${B.block >= 0 ? `${C[B.block][0]}嗰塊會搬走。` : ''}</small>${m.map((c) => `<button class="upb" data-a="cell" data-i="${c}"><i style="background:${GC[C[c][3]] || '#5a5560'}"></i><span class="x"><b>${C[c][0]}</b><small>你的舖，租 ${rent(c)}</small></span><u>放這裡</u></button>`).join('')}`;
}

/* ---------- 用完之後 ---------- */
// 回傳 [標題, 說明, [[誰, 效果, 好或壞]]]
function itText(e) {
  const { k, y, i, j, v, c, p } = e;
  const me = (x) => (x || BD.spec ? E(S.names[x]) : '你'),
    n = IT[k][0],
    at = C[c]?.[0];
  if (y === 'get') return [`你得到${n}！`, `${IT[k][3]}。${itWhen(k)}`, []];
  if (y === 'card') return [`${me(i)}抽到「${e.t}」`, e.d, e.r];
  if (y === 'slip')
    return [
      `${me(j)}踩中${n}！`,
      `${me(i)}放喺${at}`,
      [
        [i, `+${f(v)}`, 1],
        [j, `−${f(v)}`, 0],
      ],
    ];
  if (k === 15) return [`${me(i)}嘅${n}開咗！`, `${me(j)}嘅${IT[v]?.[0]}彈返轉頭`, [[i, '冇事', 1]]];
  if (k === 16) return [`${me(i)}放咗${n}`, `喺${at}，下個停低嘅人賠 ${RULE.trap}`, []];
  if (k === 17) return [`${me(i)}刮開${n}`, v ? '中咗！' : '今次冇中', [[i, v ? `+${f(v)}` : '冇中', +!!v]]];
  if (k === 18)
    return [
      `${me(i)}派${n}！`,
      `同${me(j)}一人一份`,
      [
        [i, `+${f(v)}`, 1],
        [j, `+${f(v)}`, 1],
      ],
    ];
  if (k === 19) return [`${me(i)}用咗${n}`, `${at}免費起到${lvName(v)}`, [[i, '+1 層', 1]]];
  if (k === 20) return [`${me(i)}叫${n}！`, `而家拍賣${at}，人人可以出價`, []];
  if (k === 21)
    return [
      `${me(i)}同${me(j)}${n}！`,
      `${me(i)}擲 ${(c / 10) | 0}，${me(j)}擲 ${c % 10}`,
      [
        [i, v > 0 ? `贏 +${f(v)}` : `−${f(-v)}`, +(v > 0)],
        [j, v > 0 ? `−${f(v)}` : `贏 +${f(-v)}`, +(v < 0)],
      ],
    ];
  if (y === 'ward') return [`${me(j)}嘅${IT[5][0]}擋咗${n}！`, `${me(i)}嘅${n}冇效`, [[j, '冇事', 1]]];
  if (y === 'hit')
    return [`${me(j)}撞到掘路牌！`, `${i < 0 ? '要停低' : `${me(i)}放嘅`}${v ? `，少行 ${v} 步` : ''}`, [[j, `停喺${at}`, 0]]];
  if (k === 0)
    return [
      `${me(i)}嘅${n}開咗！`,
      `${at}今次租金雙倍`,
      [
        [i, `+${f(v)}`, 1],
        [j, `−${f(v)}`, 0],
      ],
    ];
  if (k === 1)
    return [
      `${me(i)}嘅${n}擋咗租金！`,
      `${at}今次免租`,
      [
        [i, `慳返 ${f(v)}`, 1],
        [j, `收唔到 ${f(v)}`, 0],
      ],
    ];
  if (k === 2) return [`${me(i)}用咗${n}`, `自己揀行 ${v} 步`, [[i, `去${at}`, 1]]];
  if (k === 3) return [`${me(i)}放咗${n}`, `喺${at}，下個經過嘅人要停低`, []];
  if (k === 6) return [`${me(i)}用咗${n}`, '今次擲骰，行雙倍步數', []];
  if (k === 7) return [`${me(i)}飲咗${n}`, '今次行完，再擲多一次', []];
  if (k === 8) return [`${me(i)}坐咗${n}`, `直接去${at}`, []];
  if (k === 9) return [`${me(i)}燒${n}！`, `嚇到${me(j)}退後 ${RULE.back} 格`, [[j, `退到${at}`, 0]]];
  if (k === 10) return [`${me(i)}用咗${n}`, `${me(j)}喺路上塞住`, [[j, '下次一粒骰', 0]]];
  if (k === 11)
    return [
      `${me(i)}用咗${n}`,
      `同${me(j)}交換咗位置`,
      [
        [i, `去${C[v]?.[0]}`, 1],
        [j, `去${at}`, 0],
      ],
    ];
  if (k === 12)
    return [
      `${me(i)}${n}！`,
      `攞走咗${me(j)}一件道具`,
      [
        [i, `+${IT[v]?.[0]}`, 1],
        [j, `−${IT[v]?.[0]}`, 0],
      ],
    ];
  if (k === 13) return [`${me(i)}用咗${n}`, `${at}圍咗板，一圈冇租收`, [[j, '停租一圈', 0]]];
  if (k === 14) return [`${me(i)}叫${n}！`, '大家嘅位置調亂晒', BD.spec || S.board.jail[0] || !p ? [] : [[0, `去${C[p[0]]?.[0]}`, 1]]];
  return [
    `${me(i)}用咗${n}`,
    `問現金最多嘅${me(j)}攞`,
    [
      [i, `+${f(v)}`, 1],
      [j, `−${f(v)}`, 0],
    ],
  ];
}
// 得到道具只給自己看；桃花的主人看收租提示就夠，不重複
const itMine = (e) => (e.y === 'get' ? !e.i && !BD.spec : !(e.k === 0 && e.y === 'use' && !e.i && !BD.spec));
const itNew = () => (S.board.its || []).filter((e) => e.n > itSeen && !itDone.has(e.n) && itMine(e));
// 每次重畫後：有新的就彈出來。畫面在背景時先留着，回來再顯示
function itemFx() {
  const B = S.board;
  if (!onBoard()) return itOff();
  if (itOf !== B.gid) {
    itOf = B.gid;
    itSeen = B.itN || 0;
    itDone.clear();
    return itOff();
  }
  if (!anim && !document.hidden) {
    const L = itNew();
    itSeen = B.itN || 0;
    if (L.length) return itShow(L);
  }
  itGlow();
}
function itOff() {
  itL = [];
  noteOff('itfx');
  itGlow();
}
// 頂部的玩家卡，把受影響的人圈起來
function itGlow() {
  app.querySelectorAll('.ply .ihit').forEach((e) => e.classList.remove('ihit', 'bad'));
  for (const e of itL)
    for (const [i, , ok] of itText(e)[2]) {
      const b = app.querySelector(`.ply [data-i="${i}"]`);
      b?.classList.add('ihit');
      b?.classList.toggle('bad', !ok);
    }
}
// 全部通知（輪到你、獎池、道具、起樓、收錢）共用的位置：
// 一、地圖中間看得見的空位，四邊留給格子和棋子，不蓋住按鈕
// 二、有卡片，或者空位不夠時，放在地圖下面寫消息的那一行，一次顯示一個，其餘的等前面那個收起
const NOTES = ['myturn', 'potwin', 'itfx', 'bb', 'cashin'];
// 地圖中間現在看得見的空位：[左, 上, 右, 下]
function noteRoom(free) {
  const rect = (q) => document.querySelector(q)?.getBoundingClientRect(),
    mid = rect('.mid3'),
    cam = rect('.cam'),
    bar = rect('.tbar'),
    dock = rect('.dockb'),
    wide = bigScreen();
  if (!mid || !cam || document.querySelector('.cbox > .crd')) return;
  const k = mid.width / (mapW() - 264),
    // 看全圖時，棋子站在格子內側84 單位以內（pcLay）；近看時棋子也在那裏
    e = 92 * k,
    low = !wide && dock && !app.classList.contains('moving') ? dock.top : viewEnd(),
    r = [
      Math.max(mid.left + e, cam.left + 6),
      Math.max(mid.top + e, cam.top + 6, !wide && bar ? bar.bottom + 6 : 6),
      Math.min(mid.right - e, cam.right - 6),
      Math.min(mid.bottom - e, cam.bottom - 6, low - 6),
    ];
  // 地圖上的一組按鈕當作一整塊，通知才會留在正中
  for (const q of [
    rect('.mapbtn'),
    rect('.ubar .toast'),
    rect('#bd'),
    ...(free ? ['.mtop', '.potm'].map(rect) : []),
    ...(zoom ? [...document.querySelectorAll('.pw:not([hidden]) :is(.tkn, .you)')] : []).map((x) => x.getBoundingClientRect()),
  ]) {
    if (!q || q.bottom <= q.top || q.left >= r[2] || q.right <= r[0] || q.top >= r[3] || q.bottom <= r[1]) continue;
    // 避開按鈕：上、下、左、右，揀剩下最大的一邊
    const cut = [
      [r[0], r[1], r[2], q.top - 6],
      [r[0], q.bottom + 6, r[2], r[3]],
      [r[0], r[1], q.left - 6, r[3]],
      [q.right + 6, r[1], r[2], r[3]],
    ].sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0];
    r.splice(0, 4, ...cut);
  }
  return r;
}
// 一次只顯示一個，其餘排隊。先來先出；起樓的內容訊息列也有寫，所以排最後
// 後面有人等，前面那個就顯示短一點。擲骰的大畫面出現時全部等一等，擲完由頭再計時間，不會漏掉
let noteN = 0,
  noteT = 0;
const NOTEMIN = 1900;
// 通知剛做好：ms 是單獨出現時顯示多久，first 是插隊（擲骰前用的道具，要即刻看到）
function noteAdd(e, ms, off, first) {
  // 正在看資產排名、規則等視窗：不彈通知，「剛才發生」照樣有寫；輪到自己就在視窗頂寫一行
  if (document.querySelector('dialog[open]')) {
    off?.();
    return sheetCall();
  }
  Object.assign(e, { life: ms, off, seq: first ? -++noteN : ++noteN });
  document.body.append(e);
  noteSee();
}
function notePlace() {
  const all = NOTES.map((k) => document.getElementById(k)).filter(Boolean),
    roll = !!document.querySelector('.thr'),
    mid3 = document.querySelector('.mid3');
  mid3?.classList.remove('hush');
  clearTimeout(noteT);
  if (!all.length) return;
  all.sort((a, b) => (a.id === 'bb') - (b.id === 'bb') || a.seq - b.seq);
  const e = all[0],
    now = Date.now();
  for (const x of all) {
    x.classList.remove('strip', 'sm');
    x.style.visibility = x === e && !roll ? '' : 'hidden';
    if (x !== e || roll) x.t0 = 0;
  }
  if (roll) return;
  if (e.off) {
    e.t0 ||= now;
    const n = all.filter((x) => x.off).length,
      life = n > 1 ? Math.min(e.life, NOTEMIN) : e.life;
    noteT = setTimeout(() => e.isConnected && e.off(), Math.max(0, e.t0 + life - now));
  }
  const cam = document.getElementById('cam'),
    fit = (r) => {
      if (!r) return 0;
      const w = Math.min(r[2] - r[0], 420),
        q = cam.getBoundingClientRect(),
        { dy } = camBox(cam),
        near = (v, a, b) => Math.max(a, Math.min(b, v));
      if (w < 150) return 0;
      e.style.left = near(q.left + q.width / 2, r[0] + w / 2, r[2] - w / 2) + 'px';
      e.style.width = w + 'px';
      for (const c of ['', 'sm']) {
        e.classList.toggle('sm', !!c);
        const h = e.offsetHeight;
        if (h > r[3] - r[1]) continue;
        e.style.height = '';
        e.style.top = near(q.top + q.height / 2 + dy - h / 2, r[1], r[3] - h) + 'px';
        return 1;
      }
      return 0;
    };
  e.style.height = '';
  // 先避開標題、大事、彩蛋和獎池；太高放不下，那幾樣就暫時收起，通知收起後再出現
  if (fit(noteRoom(1))) return;
  if (fit(noteRoom())) return mid3?.classList.add('hush');
  e.classList.remove('sm');
  e.classList.add('strip');
  // 起樓的內容，下面那一行本身已經有寫
  if (e.id === 'bb') return (e.style.visibility = 'hidden');
  const toast = document.querySelector('.ubar .toast')?.getBoundingClientRect(),
    dock = document.querySelector('.dockb')?.getBoundingClientRect(),
    end = !bigScreen() && dock && !app.classList.contains('moving') ? Math.min(dock.top, viewEnd()) : viewEnd(),
    q = toast?.height ? toast : { left: 8, width: innerWidth - 16, height: 66, top: end },
    h = Math.max(q.height, 56),
    // 卡片很長時會伸到這一行，通知要放在卡片下面，不蓋住卡片的按鈕
    card = document.querySelector('.cbox > .crd')?.getBoundingClientRect(),
    top = Math.max(q.top - (h - q.height) / 2, card && !bigScreen() ? card.bottom + 6 : 0);
  const put = (h) =>
    (e.style.cssText = `left:${q.left + q.width / 2}px;width:${q.width}px;height:${h}px;top:${Math.max(6, Math.min(top, end - h - 1))}px`);
  put(h);
  // 內容置中時，走出上邊的部分不計入 scrollHeight，所以用自然高度來量
  e.style.height = 'auto';
  put(Math.max(h, e.offsetHeight));
}
// 通知剛出現：手機捲到一半，寫消息的那一行看不見，就捲到看得見整張地圖
function noteSee() {
  notePlace();
  if (bigScreen() || anim || !document.querySelector('.strip')) return;
  const [c, t, d, b] = ['.cbox', '.ubar .toast', '.dockb', '.tbar'].map((q) => document.querySelector(q)?.getBoundingClientRect());
  if (!t?.height || c.top > innerHeight || c.bottom < 60) return;
  const low = Math.min(viewEnd(), d?.top ?? innerHeight) - 6,
    high = (b?.bottom || 0) + 6,
    // 卡片伸到這一行時，通知在卡片下面，要捲多一點
    card = document.querySelector('.cbox > .crd')?.getBoundingClientRect(),
    foot = Math.max(t.bottom, card ? card.bottom + 6 + Math.max(t.height, 56) : 0);
  if (foot > low) scrollBy(0, foot - low);
  else if (t.top < high) scrollBy(0, t.top - high);
  notePlace();
}
// 收起一個之後，讓下一個補上
const noteOff = (id) => {
  document.getElementById(id)?.remove();
  notePlace();
};
addEventListener('scroll', notePlace, { passive: true });
addEventListener('resize', () => requestAnimationFrame(notePlace));
document.addEventListener('transitionend', (e) => (e.target.id === 'wd' || e.target.className === 'pan') && notePlace());
function itShow(L, first) {
  const old = document.getElementById('itfx');
  itL = (old ? [...itL, ...L] : L).slice(-3);
  old?.remove();
  const e = document.createElement('button');
  e.id = 'itfx';
  e.type = 'button';
  e.setAttribute('role', 'status');
  e.innerHTML = itL
    .map((x) => {
      const [t, s, w] = itText(x);
      return `<span class="ie"><span class="ih">${sv(IC[x.a || IT[x.k][1]] || IC.籤)}<span class="x"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></span>${
        w.length
          ? `<span class="iw">${w.map(([i, r, ok]) => `<span class="${ok ? 'ok' : 'bad'}">${tkn(i)}<span>${i || BD.spec ? E(S.names[i]) : '你'}</span><strong>${r}</strong></span>`).join('')}</span>`
          : ''
      }</span>`;
    })
    .join('');
  e.onclick = itOff;
  noteAdd(e, 3300 + itL.length * 900, itOff, first);
  itGlow();
  snd('chip');
}
// 播動畫途中即場顯示，之後不再重複。擲骰之前用的先給大家看，才開始行
async function itNow(ok, ms) {
  const L = itNew().filter(ok);
  if (!L.length) return;
  for (const e of L) itDone.add(e.n);
  itShow(L, 1);
  if (!calm()) await wait(ms);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.readyState !== 'loading') itemFx();
});
