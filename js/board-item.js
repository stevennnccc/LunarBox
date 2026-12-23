// 道具：說明什麼時候可以用、用之前會有什麼結果，用完之後全部手機見到對誰有什麼效果
// 規則把每次使用記在 B.its，這裡負責顯示。名稱、價錢和說明在 data/cards.js 的 IT
// 自動的道具不用按；其他要輪到自己、擲骰之前按
const IAUTO = [1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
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
  ],
  IWHEN = {
    0: '自動用：下次有人停在你的舖位交租',
    1: '自動用：下次你要交租',
    5: '自動用：下次有人對你用道具',
  },
  itWhen = (k) => IWHEN[k] || `輪到你，擲骰之前撳${[2, 6, 7, 8, 11].includes(k) ? '（在差館用不到）' : ''}`,
  // 規則頁的分類
  IKIND = [
    ['自動用，唔使撳', [0, 1, 5]],
    ['改走法', [2, 6, 7, 8]],
    ['整蠱人', [4, 9, 10, 11, 12, 13]],
    ['全部人都有份', [3, 14]],
  ],
  // 正在地圖揀一格
  itMap = (B) => ['place', 'taxi', 'shut'].includes(B.sub);
let itOf = 0, // 正在看哪一盤
  itSeen = 0, // 已經顯示到第幾件
  itT = 0,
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
    .filter((j) => j !== i)
    .sort((a, b) => B.cash[b] - B.cash[a])[0];
};
const begSum = (j) => Math.min(150, S.board.cash[j]);
// 走 n 步會停在哪一格，計算掘路牌
function destOf(i, n) {
  const B = S.board;
  for (let k = 1; k <= n; k++) if (stepOf(B.pos[i], k) === B.block) return B.block;
  return stepOf(B.pos[i], n);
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
// 用之前：先說明會怎樣
function itSub(B, back) {
  if (B.sub === 'beg') {
    const j = begWho(0),
      x = begSum(j);
    return `<div class="row ihd">${sv(IC[IT[4][1]])}<b class="x">${IT[4][0]}</b>${back}</div><div class="row">${tkn(j)}<p class="x">而家現金最多係<b>${E(S.names[j])}</b>，有 ${f(B.cash[j])}。${B.items[j].includes(5) ? '佢有平安符，會擋咗。' : ''}</p></div><button class="go" data-a="beg" ${x ? '' : 'disabled'}>向${E(S.names[j])}攞 ${x}</button>`;
  }
  if (B.sub === 'remote')
    return `<div class="row ihd">${sv(IC[IT[2][1]])}<b class="x">${IT[2][0]}：想去邊？</b>${back}</div><div class="rmt">${[
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]
      .map((n) => {
        const c = destOf(0, n);
        return `<button data-a="remote" data-i="${n}"><small>${n} 步${c === stepOf(B.pos[0], n) ? '' : '，掘路停低'}</small><b>${C[c][0]}</b><small>${cellTip(c)}</small></button>`;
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
      .map((c) =>
        row(c, `${E(S.names[own(c)[0]])}的，租 ${rent(c)}${B.items[own(c)[0]].includes(5) ? '。有平安符，會擋咗' : ''}`, '圍呢間'),
      )
      .join('')}`;
  if (B.sub.startsWith('aim')) {
    const k = +B.sub.slice(3),
      at = (c) => C[c][0],
      what = (j) =>
        B.items[j].includes(5)
          ? '有平安符，會擋咗'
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
    return `${head(k, IT[k][0])}<p>${IT[k][3]}。${k === 14 ? '在差館嘅人唔使郁。淨係郁棋子，唔使交租。' : ''}</p><button class="go" data-a="ituse" data-i="${k}">用${IT[k][0]}</button>`;
  }
  // 掘路牌：租金最貴的自己舖位最着數
  const m = mine(0)
    .filter((c) => rent(c) && c !== B.block)
    .sort((a, b) => rent(b) - rent(a))
    .slice(0, 2);
  return `<div class="row ihd">${sv(IC.掘路)}<b class="x">撳地圖一格，放${IT[3][0]}</b>${back}</div><small>下個經過嘅人（包括你）要停喺嗰格。放喺自己間舖，人哋就要交租。${B.block >= 0 ? `${C[B.block][0]}嗰塊會搬走。` : ''}</small>${m.map((c) => `<button class="upb" data-a="cell" data-i="${c}"><i style="background:${GC[C[c][3]] || '#5a5560'}"></i><span class="x"><b>${C[c][0]}</b><small>你的舖，租 ${rent(c)}</small></span><u>放這裡</u></button>`).join('')}`;
}

/* ---------- 用完之後 ---------- */
// 回傳 [標題, 說明, [[誰, 效果, 好或壞]]]
function itText({ k, y, i, j, v, c, p }) {
  const me = (x) => (x || BD.spec ? E(S.names[x]) : '你'),
    n = IT[k][0],
    at = C[c]?.[0];
  if (y === 'get') return [`你得到${n}！`, `${IT[k][3]}。${itWhen(k)}`, []];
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
  if (k === 10) return [`${me(i)}用咗${n}`, `${me(j)}喺路上塞住`, [[j, '下次淨係一粒骰', 0]]];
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
        [i, `得到${IT[v]?.[0]}`, 1],
        [j, `冇咗${IT[v]?.[0]}`, 0],
      ],
    ];
  if (k === 13) return [`${me(i)}用咗${n}`, `${at}圍咗板，一圈冇租收`, [[j, '暫時冇租收', 0]]];
  if (k === 14)
    return [`${me(i)}叫${n}！`, '大家嘅位置調亂晒', (p || []).map((c, x) => [x, `去${C[c]?.[0]}`, 1]).filter(([x]) => !S.board.jail[x])];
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
  if (cur() !== 'board' || !B?.gid) return itOff();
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
  clearTimeout(itT);
  itL = [];
  document.getElementById('itfx')?.remove();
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
// 全部通知（道具、起樓、收錢）共用的位置：地圖正中的空位，四邊留給格子和棋子，不蓋住按鈕
// 近看、有卡片，或者地圖中間不在畫面時，改放在頂部倒數那一行，向上伸展
const NOTES = ['itfx', 'bb', 'cashin'];
function notePlace() {
  const L = NOTES.map((k) => document.getElementById(k)).filter(Boolean),
    mid = document.querySelector('.mid3')?.getBoundingClientRect();
  if (!L.length || !mid) return;
  const bar = document.getElementById('tbar')?.getBoundingClientRect(),
    dock = document.querySelector('.dockb')?.getBoundingClientRect(),
    top0 = bigScreen() || !bar ? 8 : Math.min(bar.bottom, innerHeight / 3),
    k = mid.width / 756,
    // 棋子站在格子內側，約 100 單位；按鈕在下面
    btn = [...document.querySelectorAll('.cam > .zm, .cam > .zb')]
      .map((e) => e.getBoundingClientRect())
      .filter((q) => q.height && q.left < mid.right && q.right > mid.left && q.top > mid.top + mid.height / 2),
    y0 = mid.top + 104 * k,
    y1 = Math.min(mid.bottom - 104 * k, ...btn.map((q) => q.top - 6)),
    low = dock && !bigScreen() && !app.classList.contains('moving') ? dock.top : innerHeight,
    over = zoom && zf[1] < 1.01 && !document.querySelector('.cbox > .crd'),
    x = mid.left + mid.width / 2,
    w = mid.width - 208 * k;
  for (const e of L) {
    e.classList.remove('strip', 'sm');
    e.style.cssText = `left:${x}px;width:${Math.min(w, 420)}px`;
  }
  const gap = 6,
    sum = (a) => a.reduce((p, q) => p + q + gap, -gap),
    size = () => L.map((e) => e.offsetHeight);
  let hs = size(),
    n = L.length;
  // 中間放不下，先用細一級的字；再放不下，就由最後一個開始移去頂部
  if (sum(hs) > y1 - y0) {
    L.forEach((e) => e.classList.add('sm'));
    hs = size();
  }
  while (n && sum(hs.slice(0, n)) > y1 - y0) n--;
  let y = y0 + (y1 - y0 - sum(hs.slice(0, n))) / 2;
  if (!over || y < top0 || y + sum(hs.slice(0, n)) > low) n = 0;
  // 頂部：第一個的底邊貼住倒數那一行，其餘向上疊；上面沒有位就排在下面
  const q = bar || mid;
  let up = q.bottom + gap,
    down = 0;
  L.forEach((e, i) => {
    if (i < n) {
      e.style.top = y + 'px';
      y += hs[i] + gap;
      return;
    }
    e.classList.add('strip');
    e.style.cssText = `left:${q.left + q.width / 2}px;width:${Math.min(q.width, 560)}px`;
    const h = e.offsetHeight,
      t = up - gap - h;
    if (t >= 6) up = t;
    const top = t >= 6 ? t : down ? down + gap : 6;
    if (t < 6) up = 0;
    down = Math.max(down, top + h);
    e.style.top = top + 'px';
  });
}
addEventListener('scroll', notePlace, { passive: true });
addEventListener('resize', () => requestAnimationFrame(notePlace));
document.addEventListener('transitionend', (e) => e.target.id === 'wd' && notePlace());
function itShow(L) {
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
      return `<span class="ie"><span class="ih">${sv(IC[IT[x.k][1]])}<span class="x"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></span>${
        w.length
          ? `<span class="iw">${w.map(([i, r, ok]) => `<span class="${ok ? 'ok' : 'bad'}">${tkn(i)}<span>${i || BD.spec ? E(S.names[i]) : '你'}</span><strong>${r}</strong></span>`).join('')}</span>`
          : ''
      }</span>`;
    })
    .join('');
  e.onclick = itOff;
  document.body.append(e);
  notePlace();
  itGlow();
  snd('chip');
  clearTimeout(itT);
  itT = setTimeout(itOff, 4200 + itL.length * 900);
}
// 播動畫途中即場顯示，之後不再重複。擲骰之前用的先給大家看，才開始行
async function itNow(ok, ms) {
  const L = itNew().filter(ok);
  if (!L.length) return;
  for (const e of L) itDone.add(e.n);
  itShow(L);
  if (!calm()) await wait(ms);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.readyState !== 'loading') itemFx();
});
