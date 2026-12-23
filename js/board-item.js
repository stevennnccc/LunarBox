// 道具：說明什麼時候可以用、用之前會有什麼結果，用完之後全部手機見到對誰有什麼效果
// 規則把每次使用記在 B.its，這裡負責顯示。名稱、價錢和說明在 data/cards.js 的 IT
// 自動的道具不用按；其他要輪到自己、擲骰之前按
const IAUTO = [1, 1, 0, 0, 0],
  ISHORT = ['收雙倍租', '免一次租', '自己揀步數', '截停下個', '攞現金'], // 手機多過一件時用的短說明
  IWHEN = [
    '自動用：下次有人停在你的舖位交租',
    '自動用：下次你要交租',
    '輪到你，擲骰之前撳（在差館用不到）',
    '輪到你，擲骰之前撳',
    '輪到你，擲骰之前撳',
  ];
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
      no = k === 2 && B.jail[0],
      h = `${sv(IC[a])}<span class="x"><b>${n}</b><small>${no ? '在差館用不到' : t}</small><small class="st">${no ? '用不到' : ISHORT[k]}</small></span>`;
    return IAUTO[k]
      ? `<div class="itc">${h}<u class="au">自動</u></div>`
      : `<button class="itc" data-a="item" data-i="${k}" ${no ? 'disabled' : ''}>${h}${no ? '' : '<u>用</u>'}</button>`;
  }).join('')}</div>`;
}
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
    return `<div class="row ihd">${sv(IC[IT[4][1]])}<b class="x">${IT[4][0]}</b>${back}</div><div class="row">${tkn(j)}<p class="x">而家現金最多係<b>${E(S.names[j])}</b>，有 ${f(B.cash[j])}。</p></div><button class="go" data-a="beg" ${x ? '' : 'disabled'}>向${E(S.names[j])}攞 ${x}</button>`;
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
  // 掘路牌：租金最貴的自己舖位最着數
  const m = mine(0)
    .filter((c) => rent(c) && c !== B.block)
    .sort((a, b) => rent(b) - rent(a))
    .slice(0, 2);
  return `<div class="row ihd">${sv(IC.掘路)}<b class="x">撳地圖一格，放${IT[3][0]}</b>${back}</div><small>下個經過嘅人（包括你）要停喺嗰格。放喺自己間舖，人哋就要交租。${B.block >= 0 ? `${C[B.block][0]}嗰塊會搬走。` : ''}</small>${m.map((c) => `<button class="upb" data-a="cell" data-i="${c}"><i style="background:${GC[C[c][3]] || '#5a5560'}"></i><span class="x"><b>${C[c][0]}</b><small>你的舖，租 ${rent(c)}</small></span><u>放這裡</u></button>`).join('')}`;
}

/* ---------- 用完之後 ---------- */
// 回傳 [標題, 說明, [[誰, 效果, 好或壞]]]
function itText({ k, y, i, j, v, c }) {
  const me = (x) => (x || BD.spec ? E(S.names[x]) : '你'),
    n = IT[k][0],
    at = C[c]?.[0];
  if (y === 'get') return [`你得到${n}！`, `${IT[k][3]}。${IWHEN[k]}`, []];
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
  document.documentElement.style.removeProperty('--ith');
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
// 放在地圖正中（海面那一段沒有格子和棋子）。中間有卡片時就放在卡片上面，不遮住按鈕
function itPlace(e) {
  const cam = document.getElementById('cam')?.getBoundingClientRect(),
    card = document.querySelector('.cbox > .crd')?.getBoundingClientRect(),
    root = document.documentElement.style;
  if (!cam) return;
  const w = Math.min(cam.width * 0.76, 400);
  e.style.width = w + 'px';
  const h = e.offsetHeight,
    y = card ? card.top - h - 8 : cam.top + cam.height * 0.46 - h / 2,
    top = Math.max(10, Math.min(y, innerHeight - h - 10));
  e.style.cssText = `left:${cam.left + cam.width / 2}px;top:max(${top}px, env(safe-area-inset-top, 0px));width:${w}px`;
  // 收錢提示在最頂：會重疊的話，排在這個下面
  if (top < 120) root.setProperty('--ith', top + e.offsetHeight + 'px');
  else root.removeProperty('--ith');
}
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
  itPlace(e);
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
