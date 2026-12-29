// 行大運的畫面。彩蛋在 js/eggs.js
/* ---------- 行大運：畫面 ---------- */
// 四個角之外，起點那邊和對面永遠是 9 格；另外兩邊是 9 格（標準）、13 格（大）或 19 格（特大）
// 長的兩邊平時放左右，地圖只會高了，格子和字一樣大。電腦玩特大地圖會打橫（wideMap），長邊放上下
let wideMap = 0;
const rows = () => ROUTE.length / 2 - 11,
  longSide = () => 264 + 84 * rows(),
  mapH = () => (wideMap ? 1020 : longSide()),
  mapW = () => (wideMap ? longSide() : 1020),
  mapTurn = (big) => (wideMap = +(big > 1 && bigScreen()));
// 第 p 格在哪一邊（0 上、1 右、2 下、3 左），是那邊的第幾格。0 是角落。打橫時整圈轉了一個角，起點在左下
const edge = (p) => {
  const k = AT[p],
    r = rows() + 1,
    [s, j] = k < 10 ? [0, k] : k < 10 + r ? [1, k - 10] : k < 20 + r ? [2, k - 10 - r] : [3, k - 20 - r];
  return [(s + 3 * wideMap) % 4, j];
};
const ctr = (p) => {
  const [s, k] = edge(p),
    a = k ? 132 + 84 * (k - 1) + 42 : 66,
    H = mapH(),
    W = mapW();
  return [
    [a, 66],
    [W - 66, a],
    [W - a, H - 66],
    [66, H - a],
  ][s];
};
const box = (p) => {
  const [x, y] = ctr(p),
    [s, k] = edge(p),
    w = !k || s % 2 ? 132 : 84,
    h = !k || !(s % 2) ? 132 : 84;
  return `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px`;
};
// 格子版面規則：地名、圖案、租金和樓層在格內；街區色條寫「可起」「停低」。
// 頭像：每一格在地圖內側有自己的一塊位置（84×84），頭像只會放在那裏，箭嘴永遠垂直指住格子。
// 同一格幾個人就縮小、排整齊，不會擠去隔籬。四個角的頭像放在格子裏面，圖案和地名讓位
const TRACK = 60; // 行走時頭像的大小
// 第 p 格的座標：u 是沿着邊由格子中心數起，v 是由格子內側的邊向地圖中間數起
const inward = (p, u, v) => {
  const [x, y] = ctr(p);
  return [
    [x + u, y + 66 + v],
    [x - 66 - v, y + u],
    [x + u, y - 66 - v],
    [x + 66 + v, y + u],
  ][edge(p)[0]];
};
// 行走經過第 p 格時，頭像的中心
const track = (p) => (edge(p)[1] ? inward(p, 0, 10 + TRACK / 2) : [ctr(p)[0], ctr(p)[1] + 27]);
// 每邊第一格和最後一格，內側的位置跟另一邊共用。回傳是哪一個角，以及由那個角向地圖中間的方向
const nook = (p) => {
  const [s, at] = edge(p),
    [x, y] = ctr(p),
    [a, len] = s % 2 ? [y, mapH()] : [x, mapW()],
    end = a === 174 ? 0 : a === len - 174 ? 1 : -1;
  if (!at || end < 0) return null;
  const far = +(s === 1 || s === 2);
  const [r, b] = s % 2 ? [far, end] : [end, far];
  return { key: `${r}${b}`, x: r ? -1 : 1, y: b ? -1 : 1 };
};
// n 個人排成幾行，每行 w 個，每個大小 s、相隔 g。回傳每個的 [橫, 直]，由第一行中心數起
const grid = (n, w, g) =>
  Array.from({ length: n }, (_, k) => {
    const row = (k / w) | 0,
      m = Math.min(w, n - row * w);
    return [((k % w) - (m - 1) / 2) * g, row * g];
  });
// 全部頭像和箭嘴的位置。walker 是正在行走的人，行完才計入
function pcLay(walker = -1) {
  const { pos, turn } = S.board,
    at = {},
    spots = [],
    tips = [];
  pos.forEach((p, i) => i !== walker && !bdGone(i) && (at[p] ||= []).push(i));
  for (const c in at) {
    const p = +c,
      L = at[p],
      n = L.length,
      set = (k, [x, y], s) => (spots[L[k]] = { x, y, s });
    if (!edge(p)[1]) {
      const [x, y] = ctr(p),
        [s, w, g] = n < 2 ? [52, 1, 0] : n < 3 ? [50, 2, 54] : n < 4 ? [36, 3, 39] : [27, 4, 28];
      grid(n, w, g).forEach(([u, v], k) => set(k, [x + u, y + (n > 4 ? 23 : 57 - s / 2) + v], s));
      continue;
    }
    const q = nook(p),
      mate = q && Object.keys(at).find((o) => +o !== p && nook(+o)?.key === q.key);
    let tu = 0;
    if (mate) {
      // 兩邊的格都有人：上下兩邊的格用貼住自己的半截，左右兩邊的格用另外半截
      const side = edge(p)[0] % 2,
        [w, g] = n < 3 ? [2, 37] : n < 4 ? [3, 24.6] : [4, 18.5],
        rows = Math.ceil(n / w);
      L.forEach((_, k) => {
        const one = n < 2 ? (side ? 0 : 1) : k % w, // 各得一個人時，對角放
          a = 10 + g / 2 + one * g,
          d = (side ? 47 : 10) + 18.5 + (((k / w) | 0) - (rows - 1) / 2) * g,
          // q.x、q.y 是由那個角向地圖中間的方向
          x = q.x > 0 ? 132 + a : mapW() - 132 - a,
          y = q.y > 0 ? 132 + d : mapH() - 132 - d;
        set(k, [x, y], g - 1);
      });
      tu = side ? q.y * (10 + 55.5 - 42) : q.x * ((n < 2 ? 65.5 : 47) - 42);
    } else {
      const [s, w, g] = n < 2 ? [L[0] === turn ? 74 : 66, 1, 0] : n < 3 ? [40, 2, 42] : n < 5 ? [36, 2, 38] : [26, 3, 28];
      // 左右兩邊的格也是先橫排，所以橫直對調
      const side = edge(p)[0] % 2;
      grid(n, w, g).forEach(([u, v], k) => {
        const rows = Math.ceil(n / w),
          m = Math.min(w, n);
        if (!side) set(k, inward(p, u, 10 + s / 2 + v), s);
        else {
          const [x, y] = inward(p, v - ((rows - 1) * g) / 2, 10 + s / 2 + ((m - 1) * g) / 2);
          set(k, [x + u, y], s);
        }
      });
    }
    const [x, y] = inward(p, tu, 3);
    tips.push({ p, x, y, r: edge(p)[0] * 90, i: L.includes(turn) ? turn : L[0] });
  }
  if (walker >= 0) {
    const [x, y] = track(pos[walker]);
    spots[walker] = { x, y, s: TRACK };
  }
  return { spots, tips, at };
}
const spotCss = (q) => (q ? `left:${q.x}px;top:${q.y}px;--s:${q.s}px` : '');
const TIPS = (L) =>
  L.map(
    ({ p, x, y, r, i }) =>
      `<svg class="tip" data-p="${p}" viewBox="0 0 40 30" style="left:${x}px;top:${y}px;transform:translate(-50%,-50%) rotate(${r}deg)" aria-hidden="true"><path d="M5 27 20 4l15 23Z" fill="${COL[i]}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>`,
  ).join('');
// 重新排位，不用重畫整頁。有人的格：框在格內，內容縮細少少讓位
let walkI = -1;
function pcDraw() {
  if (!document.getElementById('wd')) return;
  const { spots, tips, at } = pcLay(walkI);
  spots.forEach((q, i) => {
    const e = document.getElementById('tk' + i);
    if (!e || i === walkI) return;
    e.classList.remove('go2');
    delete e.dataset.at;
    e.classList.toggle('wee', q.s < 42);
    e.style.cssText = spotCss(q);
  });
  const t = document.getElementById('tips');
  if (t) t.innerHTML = TIPS(tips);
  ringFx(at);
}
function ringFx(at) {
  const B = S.board;
  if (!B || !document.getElementById('wd')) return; // 開局設定頁沒有地圖
  at ||= pcLay(walkI).at;
  const on = [BD.spec ? -1 : B.pos[0], B.ph === 'over' ? -1 : B.pos[B.turn]];
  document.querySelectorAll('.sq').forEach((e, c) => {
    e.classList.toggle('rg', on.includes(c));
    e.classList.toggle('occ', !!at[c]);
  });
  // 自己和輪到的人同一格：兩個框各佔一半
  document.getElementById('step')?.classList.toggle('half', on[0] === on[1]);
}
const dies = (d) => d.map((n) => `<div class="die">${pip(n)}</div>`).join('');
const tkn = (i, c = '') => `<span class="tkn ${c}" style="border-color:${COL[i]}">${avp(S.av[i])}</span>`;
// 樓房：一層一層疊高，四級變大酒樓
const HOUSE = (l) => {
  const rim = 'stroke="#fff" stroke-width="3" stroke-linejoin="round"';
  if (l > 3)
    return `<svg viewBox="0 0 92 104" width="92" height="104" aria-hidden="true"><path d="M10 34h72v68H10Z" fill="#d7262b" ${rim}/><path d="M2 38 16 18h60l14 20Z" fill="#f2b92c" ${rim}/><path d="M22 18 32 3h28l10 15Z" fill="#f2b92c" ${rim}/><path d="M18 42h56v18H18Z" fill="#33070f"/><text x="46" y="57" text-anchor="middle" font-size="16" font-weight="900" fill="#ffd95e">大酒樓</text><path d="M18 66h11v12H18Zm45 0h11v12H63ZM18 84h11v12H18Zm45 0h11v12H63Z" fill="#fff0b0"/><path d="M36 68h20v34H36Z" fill="#33070f"/><circle cx="36" cy="68" r="5" fill="#ffd95e"/><circle cx="56" cy="68" r="5" fill="#ffd95e"/></svg>`;
  const h = l * 24 + 18;
  return `<svg viewBox="0 0 60 ${h}" width="60" height="${h}" aria-hidden="true"><path d="M8 14h44v${h - 16}H8Z" fill="#ffe6ad" ${rim}/><path d="M40 14h12v${h - 16}H40Z" fill="#e2b766"/><path d="M3 16 12 3h36l9 13Z" fill="#d7262b" ${rim}/>${[...Array(l - 1)].map((_, k) => `<path d="M14 ${21 + k * 24}h10v12H14Zm15 0h10v12H29Z" fill="#2f6fb5"/><path d="M8 ${38 + k * 24}h44" stroke="#b9822c" stroke-width="3"/>`).join('')}<path d="M6 ${h - 25}h48v8H6Z" fill="#17614a"/><path d="M14 ${h - 25}h8v8h-8Zm16 0h8v8h-8Zm16 0h8v8h-8Z" fill="#fff"/><path d="M14 ${h - 17}h12v15H14Z" fill="#33070f"/><path d="M31 ${h - 14}h15v8H31Z" fill="#2f6fb5"/></svg>`;
};
const lvTag = (l) => (l > 3 ? '酒樓' : l + '層');
// 格子上的小樓：一層矮、三層高，酒樓是金色大樓，不用讀字也分得出
const FLR = (l) =>
  l > 3
    ? '<svg class="flr" viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><path d="M3 11h24v18H3Z" fill="#d7262b"/><path d="M0 12 5 5h20l5 7Z" fill="#b9770e"/><path d="M8 5l3-5h8l3 5Z" fill="#b9770e"/><path d="M6 15h5v4H6Zm13 0h5v4h-5ZM6 22h5v4H6Zm13 0h5v4h-5Z" fill="#fff0b0"/><path d="M12 16h6v13h-6Z" fill="#33070f"/></svg>'
    : `<svg class="flr" viewBox="0 0 20 ${6 + 8 * l}" width="20" height="${6 + 8 * l}" aria-hidden="true"><path d="M0 7 4 0h12l4 7Z" fill="#d7262b"/>${[...Array(l)].map((_, k) => `<path d="M2 ${7 + k * 8}h16v7H2Z" fill="#17614a"/><path d="M5 ${9 + k * 8}h4v3H5Zm6 0h4v3h-4Z" fill="#fff0b0"/>`).join('')}</svg>`;
const deed = (c) => {
  const [n, k, v, g, a, b] = C[c],
    o = own(c);
  return `<div class="deed"><span style="background:${GC[g] || '#5a5560'}">${sv(IC[a])}</span><div><b>${n}</b>${k === 'p' ? `<br>${b}，${v} 元${o ? `，${E(S.names[o[0]])}的${LV[o[1]]}${o[2] ? '（按揭中）' : ''}` : ''}` : k === 't' ? `<br>交通，${v} 元${o ? `，${E(S.names[o[0]])}的${o[2] ? '（按揭中）' : ''}` : ''}` : `<div class="dh">${cellHelp(c)}</div>`}${c === S.board.block ? `<br><strong>有掘路牌${S.board.bby >= 0 ? `，${E(S.names[S.board.bby])}放的` : ''}。下個經過的人要停低。</strong>` : ''}${S.board.shut?.[c] ? '<br><strong>圍咗板裝修，暫時冇租收。</strong>' : ''}</div></div>${k === 'p' ? `<div class="rt">${LV.map((x, l) => `<span class="${o && o[1] === l ? 'on' : ''}">${x}<b>${baseRent(c, l)}</b></span>`).join('')}</div><small>起樓每層 ${bcost(c)}。同色有兩間就可以起樓，集齊而未起樓收雙倍租。</small>${canBuildNow(0).includes(c) && upTurn() ? upRow(c) : ''}` : k === 't' ? `<div class="rt">${RIDE.map((x, l) => `<span>有 ${l + 1} 條<b>${x}</b></span>`).join('')}</div>` : ''}`;
};
// 可以起樓的提醒：只在自己擲骰之前
const upTurn = () => S.board.turn === 0 && S.board.ph === 'roll' && !BD.spec && !anim && buildLeft() > 0;
const upRow = (c) => {
  const l = own(c)[1];
  return `<button class="upb" data-a="build" data-i="${c}"><i style="background:${GC[C[c][3]]}"></i><span class="x"><b><i>可起樓：</i>${C[c][0]}</b><small>起到${LV[l + 1]}，租 ${baseRent(c, l)}→${baseRent(c, l + 1)}</small></span><u>起樓 ${bcost(c)}</u></button>`;
};
function upCard(B) {
  const L = canBuildNow(0).sort((a, b) => baseRent(b, own(b)[1] + 1) - baseRent(a, own(a)[1] + 1)),
    n = buildLeft();
  if (!n && B.bn) return `<p class="upx">今回合已經起咗 ${B.bn} 層，下個回合可以再起。</p>`;
  if (!L.length) return '';
  return `<div class="upc"><div class="row uph">${HOUSE(1)}<div class="x"><b>有 ${L.length} 間舖可以起樓！</b><small>今回合仲可以起 ${n} 層</small></div></div>${L.slice(
    0,
    bigScreen() ? 3 : 1,
  )
    .map(upRow)
    .join('')}</div>`;
}
const tag = (c, on, a) =>
  `<button class="pt" data-a="${a}" data-i="${c}" aria-pressed="${on}" ${free4(c) ? '' : 'disabled'}><i style="background:${GC[C[c][3]] || '#5a5560'}"></i>${C[c][0]}</button>`;
const zchip = (i) => {
  const z = S.board.zoo ? S.board.zoo[i] : -1;
  return z >= 0 ? `<i class="zc" title="屬${ZOO[z][0]}：${ZOO[z][2]}">${zpic(z)}${ZOO[z][0]}</i>` : '';
};
const dayBar = (k) => (k ? `<div class="fday"><b>${FDAY[k].t}　${FDAY[k].w}</b><span>${FDAY[k].e}</span></div>` : '');
// 開局前：選生肖和節日
const zooPick = () => `<h2>你屬咩？</h2><div class="zoo" role="group" aria-label="選生肖">${ZOO.map(
  ([n], k) => `<button data-a="zoo" data-i="${k}" aria-pressed="${S.zoo === k}">${zpic(k)}<span>${n}</span></button>`,
).join('')}</div><p class="zt">${
  S.zoo < 0
    ? '每個生肖有一個小能力。唔揀就隨機派。'
    : `<b>屬${ZOO[S.zoo][0]}，${ZOO[S.zoo][1]}</b>：${ZOO[S.zoo][2]}。${ZOO[S.zoo][0] === lny()[1] ? '今年係你嘅本命年，開局另外收 100 平安利是同一個風車。' : ''}`
}</p>
<h2>今日係咩日子？</h2><div class="zoo dy" role="group" aria-label="選節日">${[
  ['auto', '跟日期'],
  ...Object.entries(FDAY).map(([k, x]) => [k, x.t.replace(/（.*/, '')]),
]
  .map(([k, t]) => `<button data-a="day" data-i="${k}" aria-pressed="${S.day === k}">${t}</button>`)
  .join('')}</div>${dayBar(today()) || '<p class="zt">到咗新年嗰幾日，會自動變成當日嘅玩法。想預先試，就撳其中一日。</p>'}`;
// 真人房間：等別人按的時候，用一句說明代替按鈕
const goOr = (a, t) =>
  bdLead() ? `<button class="go" data-a="${a}">${t}</button>` : `<small class="wt">等${E(S.names[S.board.turn])}按「${t}」</small>`;
// 同上，但是要等在線的人都看完才可以按（js/board-clock.js）
const goAll = (a, t) => `<span class="see" data-see="${a}|${t}">${goSee(a, t)}</span>`;
// 終局擲骰的時間表：由細到大逐個開，打和的再擲。at[誰][第幾次] 是第幾秒，end 公布結果，all 播完
function showTime(h) {
  const at = h.t.map(() => []),
    n = h.t.reduce((a, t) => a + t.length, 0),
    gap = Math.min(1.3, 8 / n);
  let k = 0;
  for (let r = 0; r < Math.max(...h.t.map((t) => t.length)); r++)
    h.t
      .map((_, j) => j)
      .filter((j) => h.t[j][r])
      .sort((a, b) => sumOf(h.t[a][r]) - sumOf(h.t[b][r]))
      .forEach((j) => (at[j][r] = 1.6 + gap * k++));
  const end = 1.6 + gap * k + 0.5;
  return { at, end, all: end + 0.8 };
}
// 獎池怎樣分：最大 50%、第二 30%、第三 20%
const potShare = (n = 9) => {
  const P = (FINAL.find((e) => e[5].pot)?.[5].share || [100]).slice(0, n),
    sum = sumOf(P);
  return P.length < 2
    ? '點數最大嗰個攞晒'
    : P.map((p, k) => `${['最大', '第二', '第三', '第四', '第五'][k]} ${Math.round((p / sum) * 100)}%`).join('、');
};
// 首尾對決、全城搶獎池：全部手機一齊看每個人擲到幾多、誰贏、為什麼
function showPop(B, x) {
  const h = B.sh,
    T = showTime(h),
    w = showWin(h),
    me = (j) => (j || BD.spec ? E(S.names[j]) : '你'),
    late = (s) => `style="--d:${(s - seeAge()).toFixed(2)}s"`,
    last = (j) => sumOf(h.t[j].at(-1)),
    pot = h.y === 'pot',
    v = pot ? h.v + h.plus : duelSum(h),
    cut = pot && potCut(h),
    L = h.t.map((_, j) => j).filter((j) => h.t[j].length),
    tie = L.filter((j) => h.t[j].length === h.t[w]?.length).length > 1 && h.t[w].length > 1;
  return x(
    `<small>收爐倒數　仲有 ${finLeft()} 輪</small><b class="d">${NW(B.news)[0]}</b><p class="shw">${
      pot
        ? `獎池 <b>${f(h.v)}</b> ＋ 加碼 <b>${f(h.plus)}</b> ＝ <strong class="num">${f(v)}</strong><br>${potShare(L.length)}`
        : `最後一名<b>${me(h.z)}</b>挑戰第一名<b>${me(h.a)}</b>`
    }</p><ul class="shl ${L.length > 3 ? 'two' : ''}">${L.map(
      (j) =>
        `<li>${j === w ? `<i class="wn" ${late(T.end)}></i>` : ''}${tkn(j)}<span class="x"><b>${E(S.names[j])}</b>${h.t[j]
          .map((d, r) => `<span class="th" ${late(T.at[j][r])}>${d.map(mini).join('')}<b>${sumOf(d)}</b></span>`)
          .join('')}</span></li>`,
    ).join('')}</ul><div class="shr" ${late(T.end)} role="status">${
      w < 0
        ? '<b>冇人贏</b>'
        : pot
          ? `<b>${me(w)}擲到 ${last(w)} 點，${tie ? '再擲贏咗' : '最大'}！</b><strong class="cut">${showOrder(h)
              .map((j) => (cut[j] ? `<i>${me(j)} <span class="up">+${f(cut[j])}</span></i>` : ''))
              .join('')}</strong>`
          : w === h.z
            ? `<b>${me(w)}贏咗！兩個人嘅現金平分</b><strong>${me(h.z)} <span class="up">+${f(v)}</span>　${me(h.a)} <span class="dn">−${f(v)}</span></strong>`
            : `<b>${me(w)}贏咗，守住現金</b><strong>${me(h.z)}冇損失</strong>`
    }</div>${goAll('showok', '繼續')}`,
    'news last show',
  );
}
// 名單右欄：每行由同一條直線開始。--rw 是最長那句的闊度。受影響的突出，沒有變的淡一點
const resCol = (d) =>
    `--rw:${Math.max(...d.filter(Boolean).map((t) => [...t.replace('租金不變', '租金 不變')].reduce((a, c) => a + (c > '⺀' ? 1 : c === ' ' ? 0.3 : 0.62), 0))).toFixed(1)}em`,
  resCls = (t) => (/中獎|×|贏走|分到|^得到|^貴人/.test(t) ? 'hit' : /不變|^沒有|^已|道具已滿/.test(t) ? 'same' : ''),
  resTxt = (t) => t.replace(/^租金(?=不變)/, '租金 ');
// 全城大事：每個人得到或失去什麼，全部人都見到
const newsRows = (B) => {
  const d = (B.hist || [])[0]?.d || [],
    L = d.map((t, j) => [t, j]).filter(([t]) => t && !['沒有影響', '沒有參加', '已離開'].includes(t));
  // 要擲骰的，或者人人一樣：只寫自己那一句
  if (B.sh || !L.length || (L.length > 1 && new Set(L.map(([t]) => t)).size === 1))
    return d[0] && !BD.spec ? `<strong class="fyi">你：${d[0]}</strong>` : '';
  return `<ul class="nwl ${L.length > 4 ? 'two' : ''}" style="${resCol(L.map(([t]) => t))}">${L.map(([t, j]) => `<li class="${resCls(t)}">${tkn(j)}<b>${E(S.names[j])}</b><span>${resTxt(t)}</span></li>`).join('')}</ul>`;
};
function billPop(B, x) {
  const b = B.bill,
    me = B.cash[0] >= b.v;
  if (b.s < 2)
    return x(
      `<small>${C[B.pos[B.turn]][0]}</small>${sv(IC.奶茶)}<b class="d">搶埋單！</b>${b.won ? `<p>${E(S.names[B.turn])}先贏走獎池 ${f(b.won)}</p>` : ''}<strong class="num">張單 ${f(b.v)} 元</strong><p>${b.s ? '快手撳！搶贏嗰個埋單，兼抽一份回禮。' : '伙記行緊過嚟，準備…'}</p><button class="go bl${b.s}" data-a="billme" ${b.s && me ? '' : 'disabled'}>${me ? '我嚟畀！' : '現金唔夠'}</button>${b.no?.[0] && !BD.spec ? '<small class="wt">你讓咗，等其他人…</small>' : b.s ? '<button data-a="billno">今次讓畀你哋</button>' : ''}`,
      'bill',
    );
  if (b.w < 0) return x(`${sv(IC.奶茶)}<b class="d">冇人搶</b><p>今餐茶餐廳請客，多謝晒！</p>${goAll('billok', '好')}`, 'bill');
  const [t, d, e] = GIFT[b.g];
  return x(
    `${tkn(b.w, 'big')}<b class="d">${b.w || BD.spec ? E(S.names[b.w]) : '你'}搶贏咗！</b><p>「${BILLSAY[b.t]}」</p><strong class="num">埋單 −${f(b.v)}</strong><div class="gf">${sv(IC[e.item ? '風車' : '利是'])}<span><b>${t}${e.m ? ` +${e.m}` : ''}</b><br>${d}${b.it >= 0 ? `：${IT[b.it][0]}` : e.item ? '，但道具滿咗，改收 ' + RULE.card : ''}</span></div>${goAll('billok', '好')}`,
    'bill',
  );
}
function pop(B) {
  const i = B.turn,
    x = (h, c = '') => `<div class="crd ${c}" role="dialog">${h}</div>`;
  // 彩蛋蓋在原本的卡上面，按「好」之後原本的卡才出現
  if (B.egg) return eggPop(B, x);
  seeStart(B);
  if (B.ph === 'deal')
    return x(
      `<b class="d">${B.deal ? '開局派舖' : '準備開局'}</b>${dayBar(B.day)}<div class="dl">${S.names
        .map(
          (n, j) =>
            `<div>${tkn(j)}<b>${E(n)}${zchip(j)}</b>${B.zoo ? `<small>${ZOO[B.zoo[j]][2]}${benming(j) ? '。本命年收 100 同風車' : ''}</small>` : ''}${mine(
              j,
            )
              .map((c) => `<span style="--g:${GC[C[c][3]]}">${sv(IC[C[c][4]])}${C[c][0]}<small>${C[c][2]}</small></span>`)
              .join('')}</div>`,
        )
        .join('')}</div>${goOr('news', '開始擲骰')}`,
      'deal',
    );
  if (B.ph === 'news') {
    const [t, d, , k] = NW(B.news),
      end = B.news >= FN;
    return x(
      `<small>${end ? `收爐倒數　仲有 ${finLeft()} 輪` : `第 ${B.round} 輪　全城大事`}</small><b class="d">${t}</b>${sv(IC[k])}<p>${d}</p>${newsRows(B)}${B.sale >= 0 ? `<strong class="fyi">今輪拍賣：${C[B.sale][0]}</strong>` : ''}<div class="row" style="align-self:stretch"><button class="x" data-a="ev" data-i="0">看效果</button>${goAll('news', B.sh ? '睇擲骰' : '知道')}</div>`,
      end ? 'news last' : 'news',
    );
  }
  if (B.ph === 'card') {
    const [k] = B.card,
      [t, d, e] = cardOf(B.card);
    return x(
      `${sv(IC[k === 'c' ? '籤' : '利是'])}<b class="d">${t}</b><p>${d}</p>${e.m ? `<strong class="num">${sg(e.m)}</strong>` : ''}${zo(i, '龍') ? `<small>屬龍，抽咗就多收 ${ZV.籤}</small>` : ''}${
        i || BD.spec
          ? `<small>${E(S.names[i])}抽到</small>`
          : e.pick
            ? `<div class="pk2">${e.pick
                .map(
                  ([t], j) =>
                    `<button class="go" data-a="card" data-i="${j}">${t
                      .split('：')
                      .map((x, k) => (k ? `<small>${x}</small>` : x))
                      .join('')}</button>`,
                )
                .join('')}</div>`
            : '<button class="go" data-a="card">好</button>'
      }`,
      k,
    );
  }
  if (B.ph === 'show') return showPop(B, x);
  if (B.ph === 'bill') return billPop(B, x);
  // 自己停在一格：詢問買舖、起樓，或說明付了什麼
  if (B.ph === 'buy' && !i && !BD.spec) {
    const c = B.pos[0],
      [n, k, , g, a] = C[c],
      pr = ask(c),
      own2 = g ? mine(0, g).length : mine(0).filter((q) => C[q][1] === 't').length,
      tot = g ? grp(g).length : 4;
    return x(
      `<i class="gb" style="background:${GC[g] || '#5a5560'}"></i>${sv(IC[a])}<b class="d">買下${n}？</b><strong class="num">${f(pr)} 元</strong><div class="fx"><span>空舖租金<b>${k === 'p' ? baseRent(c, 0) : RIDE[own2]}</b></span><span>${g ? '同色已有' : '交通已有'}<b>${own2}／${tot}</b></span><span>買後現金<b>${f(B.cash[0] - pr)}</b></span></div>${g && own2 ? `<p>買下後同色有 ${own2 + 1} 間，可以起樓。</p>` : ''}<button class="go" data-a="buy">買下</button><button data-a="pass">不買，公開拍賣</button>`,
      'ask',
    );
  }
  if (B.ph === 'land' && !i && !BD.spec) {
    const L = B.land,
      c = L.c,
      [n, k, , g, a] = C[c],
      o = own(c),
      me = o && o[0] === 0,
      cb = me && canBuild(0, c) && buildLeft() > 0,
      bc = me && g ? bcost(c) : 0,
      l = me ? o[1] : 0;
    if (cb)
      return x(
        `<i class="gb" style="background:${GC[g]}"></i>${l ? HOUSE(l) : sv(IC[a])}<b class="d">在${n}起樓？</b><strong class="num">${f(bc)} 元</strong><div class="fx"><span>現在<b>${LV[l]}</b></span><span>起完<b>${LV[l + 1]}</b></span><span>租金<b>${baseRent(c, l)}→${baseRent(c, l + 1)}</b></span></div><button class="go" data-a="landb" ${B.cash[0] < bc ? 'disabled' : ''}>${B.cash[0] < bc ? '現金不夠' : '起樓'}</button><button data-a="landok">今次不起</button>`,
        'ask',
      );
    return x(
      `${g ? `<i class="gb" style="background:${GC[g]}"></i>` : ''}${sv(IC[a])}<b class="d">${o && !me ? E(S.names[o[0]]) + '的' : me ? '你的' : ''}${n}</b>${L.d ? `<strong class="num">${sg(L.d)}</strong>` : ''}<p>${E(L.t) || (me ? (o[2] ? '這間舖按揭中，贖回後才可以收租。' : l > 3 ? '已經是大酒樓，坐定定收租。' : canBuild(0, c) ? `今回合已經起咗 ${B.bn} 層，下個回合可以再起。` : g ? '同色有兩間就可以起樓，而且要平均起。' : '擁有越多交通，租金越高。') : '')}</p><button class="go" data-a="landok">知道</button>`,
      'ask',
    );
  }
  if (B.ph === 'auc') {
    const A = B.auc;
    return x(
      `<small>${A.sale ? '清倉拍賣' : '公開拍賣'}，原價 ${C[A.c][2]}</small>${sv(IC[C[A.c][4]])}<b class="d">${C[A.c][0]}</b><strong class="num">${f(A.v)}</strong><p>${A.by < 0 ? '底價，未有人出價' : `${E(S.names[A.by])}出價最高`}</p>${
        BD.spec
          ? ''
          : RB() && A.by === 0
            ? '<small class="wt">你出價最高，等其他人…</small>'
            : RB() && A.out[0]
              ? '<small class="wt">你放棄了，等其他人…</small>'
              : `<div class="row">${[10, 50, 100].map((v) => `<button class="x" data-a="bid" data-i="${v}" ${B.cash[0] < A.v + v ? 'disabled' : ''}>+${v}</button>`).join('')}</div><button data-a="nobid">放棄</button>`
      }`,
    );
  }
  if (B.ph === 'offer') {
    const o = B.offer,
      // 每間舖寫埋層數和現在的租金，方便決定換不換
      L = (a) =>
        a
          .map((c) => {
            const [, l, m] = own(c) || [];
            return `<li style="--g:${GC[C[c][3]] || '#5a5560'}"><b>${C[c][0]}</b><span>${m ? '按揭中' : `${l ? LV[l] + '，' : ''}租 ${rent(c)}`}</span></li>`;
          })
          .join(''),
      pays = (v) => (v > 0 ? `<li class="cs2"><b>${f(v)} 元</b></li>` : ''),
      side = (i, h) =>
        `<div><b class="who2">${i || BD.spec ? E(S.names[i]) : '你'}給出</b><ul>${h || '<li class="cs2">沒有</li>'}</ul></div>`;
    const deal = `<div class="dealx">${side(o.i, L(o.g) + pays(o.v))}${side(o.j, L(o.t) + pays(-o.v))}</div>`;
    if (o.j || BD.spec)
      return x(`<b class="d">等${E(S.names[o.j])}決定</b>${deal}${o.i ? '' : '<button data-a="offerx">取消交易</button>'}`, 'ask');
    const poor = B.cash[0] < -o.v;
    return x(
      `${tkn(o.i, 'big')}<b class="d">${E(S.names[o.i])}想和你交易</b>${deal}<p>${poor ? '你的現金不夠。' : '想清楚：對方可能因此集齊同色起樓。'}</p><div class="row"><button class="go x" data-a="offer" data-i="1" ${poor ? 'disabled' : ''}>成交</button><button class="x" data-a="offer" data-i="">拒絕</button></div>`,
      'ask',
    );
  }
  return '';
}
/* ---------- 娛樂場和馬場的面板 ---------- */
const spotName = (cas, k) => (cas ? FACE[k] : HORSE[k][0]);
// hit：開了哪幾格，押中的寫「中」
const betText = (cas, b, hit = []) =>
  b
    .map((v, k) => (v ? (hit.includes(k) ? `<b class="hit">${spotName(cas, k)} ${f(v)} 中</b>` : `${spotName(cas, k)} ${f(v)}`) : ''))
    .filter(Boolean)
    .join('、');
// 每人一行：押了什麼、贏輸多少
const betRows = (c, cas) =>
  `<ul class="bres">${S.names
    .map((n, j) => {
      const b = c.bt?.[j];
      return `<li class="${b ? '' : 'none'}">${tkn(j)}<span class="x"><b>${E(n)}</b><small>${b ? '押 ' + betText(cas, b, cas ? c.r : [c.r[0]]) : '今局冇參加'}</small></span>${b ? `<b class="${cl(c.w[j])}">${c.w[j] ? sg(c.w[j]) : '打和'}</b>` : ''}</li>`;
    })
    .join('')}</ul>`;
// 結果最想知道的一句：你贏輸多少。其他人的在下面
const myWin = (c) =>
  BD.spec || !c.bt?.[0]
    ? ''
    : `<p class="mywin ${cl(c.w[0])}">${c.w[0] > 0 ? `你贏咗 <b>${f(c.w[0])}</b>` : c.w[0] < 0 ? `你輸咗 <b>${f(-c.w[0])}</b>` : '你今局打和'}</p>`;
// 其他人押了什麼：落好注的每人一行，可以跟買；未決定和唔參加的排在最後。can 是自己仍在揀
const betWho = (c, cas, can = 0) => {
  const L = S.names.map((_, j) => j).filter((j) => j || BD.spec),
    has = L.filter((j) => c.bt?.[j]);
  return `${
    has.length
      ? `<div class="byl"><b class="byt">其他人押咗乜</b><ul>${has
          .map((j) => {
            const b = c.bt[j].map((v, k) => [spotName(cas, k), v, 0, k]).filter((x) => x[1]);
            return betRow(
              tkn(j),
              E(S.names[j]),
              b,
              can
                ? followBtn(
                    'cfollow',
                    `data-i="${j}"`,
                    E(S.names[j]),
                    b.every((x) => c.my[x[3]]),
                    !c.v ||
                      (cas && c.v * b.filter((x) => !c.my[x[3]]).length > S.board.cash[0] - betSum(c.my)) ||
                      (!cas && !S.board.cash[0]),
                  )
                : '',
            );
          })
          .join('')}</ul></div>`
      : ''
  }<div class="wait lite">${L.filter((j) => !c.bt?.[j])
    .map(
      (j) =>
        `<span>${tkn(j)}${E(S.names[j])}<b>${c.rd[j] ? '唔參加' : bdLive(j) ? '諗緊' : bdGone(j) ? '已離開' : '離線，唔等'}</b></span>`,
    )
    .join('')}</div>`;
};
function betPanel(B) {
  const cas = !!B.cas,
    c = B.cas || B.race;
  // 更新網頁之前開始的一局，沒有這幾項
  c.my ||= Array(cas ? 6 : 4).fill(0);
  c.bt ||= all(0);
  c.rd ||= all(0);
  c.v ??= 100;
  const my = c.my,
    sum = betSum(my),
    cash = B.cash[0],
    ready = c.rd[0] || BD.spec,
    // 一格上其他人的注。me 是連自己（結果和等人的畫面）
    others = (k, me) => S.names.map((_, q) => [q, c.bt?.[q]?.[k]]).filter(([q, v]) => v && (q || me)),
    horses = (tap) =>
      `<div class="trk">${HORSE.map(([n, col], j) => {
        const at = c.r ? c.r.indexOf(j) : 0,
          mine = !c.r && !c.rd[0] ? my[j] : 0;
        return `<button data-a="cface" data-i="${j}" aria-pressed="${!!mine}" ${tap ? '' : 'disabled'}><span><b>${n}</b>${mine ? `<i class="me">你 ${f(mine)}</i>` : ''}${betTags(others(j, !!(c.r || c.rd[0]) || BD.spec))}</span><em><u class="${c.r ? 'run' : ''}" style="--e:${c.r ? [100, 86, 74, 60][at] : 0}%;--s:${c.r ? 1.7 + at * 0.12 : 0}s;background:${col}">${sv(IC.馬)}</u></em></button>`;
      }).join('')}</div>`;
  if (c.r)
    return cas
      ? `<b class="bhd">娛樂場：魚蝦蟹</b>${faces(c.r, 'fish')}<div class="late l2s">${myWin(c)}${betRows(c, cas)}${goAll('ccont', c.due && c.w.some(Boolean) ? '派彩，繼續' : '繼續')}</div>`
      : `<b class="bhd">馬場</b>${horses(0)}<div class="late"><p class="opn"><b>${HORSE[c.r[0]][0]}</b>跑第一！</p>${myWin(c)}${betRows(c, cas)}${goAll('ccont', c.due && c.w.some(Boolean) ? '派彩，繼續' : '繼續')}</div>`;
  const head = `<div class="bhd"><b>${cas ? '娛樂場：大家落注，魚蝦蟹' : '馬場：揀一隻馬，跑第一 1 賠 3'}</b><span class="bclk" id="betT" role="timer">${betClock()}</span></div>`;
  if (ready)
    return `${head}${cas ? '' : horses(0)}${BD.spec ? '' : `<p class="mybet">${c.bt?.[0] ? `你押咗 <b>${betText(cas, c.bt[0])}</b>` : '你今局唔參加'}</p>`}${betWho(c, cas)}<p class="sm">齊人就${cas ? '開骰' : '起步'}，或者等到夠鐘。</p>${BD.spec || !RB() ? '' : '<button data-a="cedit">改注</button>'}`;
  return `${head}${
    cas
      ? `<div class="g6">${FACE.map((x, j) => `<button data-a="cface" data-i="${j}" aria-pressed="${!!my[j]}">${ic(j)}<small>${x}</small>${my[j] ? `<em class="chp">${f(my[j])}</em>` : ''}${betTags(others(j, 0))}</button>`).join('')}</div>`
      : horses(1)
  }<div class="stk"><span>每下加</span>${[50, 100, 200].map((v) => `<button data-a="camt" data-i="${v}" aria-pressed="${c.v === v}">${v}</button>`).join('')}<input id="cv" inputmode="numeric" enterkeyhint="done" maxlength="6" aria-label="自訂每下加多少" placeholder="自訂" value="${[50, 100, 200].includes(c.v) ? '' : c.v || ''}"></div>${betChips(my.map((v, k) => (v ? [k, cas ? FACE[k] : HORSE[k][0], v] : 0)).filter(Boolean), ['cless', 'cdel'], c.v || 50)}<div class="tot"><span>${cas ? '可以押幾格。' : ''}已押 <b>${f(sum)}</b>，現金 ${f(cash)}</span><button data-a="cclr" ${sum ? '' : 'disabled'}>清除</button></div><button class="${sum ? 'go' : ''}" data-a="croll" ${sum > cash ? 'disabled' : ''}>${sum ? '落好注' : '今局唔參加'}</button>${betWho(c, cas, 1)}`;
}
// 擲骰：點一下就擲，按住可以蓄力（js/board-throw.js）
const rollBtn = (t) =>
  `<button class="go thw" data-a="broll"><i class="pwr"></i><span>${t}<small>按住蓄力，放手擲出</small></span></button>`;
// 按鈕欄第一行固定寫「現在要做什麼」；未輪到自己，就寫正在等誰做什麼。[大字, 補充]
function nowText(B) {
  const i = B.turn,
    me = !i && !BD.spec,
    who = E(S.names[i]),
    at = C[B.pos[i]][0];
  if (B.egg) return ['搵到彩蛋！', '睇完棋盤上面張卡，撳「好」繼續。'];
  if (B.ph === 'deal') return ['準備開局', bdLead() ? '睇完每人派到嘅舖，撳「開始擲骰」。' : `等${who}開始。`];
  if (B.ph === 'news') return ['新一輪開始', '睇完棋盤上面張大事卡，撳「知道」。'];
  if (B.ph === 'show') return ['大家一齊睇擲骰', '唔使撳嘢，睇邊個擲到最大。'];
  if (B.ph === 'bill') return ['搶埋單', B.bill.s < 2 ? '想請客就快手撳，唔想就讓畀人。' : '睇完撳「好」。'];
  if (B.ph === 'auc') return [`${C[B.auc.c][0]}拍賣緊`, B.auc.out?.[0] ? '你放棄咗，等其他人出價。' : '想買就撳加錢，唔想買就撳「放棄」。'];
  if (B.ph === 'offer')
    return B.offer.j || BD.spec
      ? [`等${E(S.names[B.offer.j])}決定交易`, '']
      : [`${E(S.names[B.offer.i])}想同你交易`, '睇清楚換啲咩，再撳「成交」或者「拒絕」。'];
  if (B.ph === 'card')
    return me ? ['你抽到一張卡', cardOf(B.card)[2].pick ? '兩樣揀一樣。' : '睇完撳「好」繼續。'] : [`${who}抽咗一張卡`, ''];
  if (!me)
    return [
      `等${who}${RB() && !bdLive(i) ? '返嚟' : { roll: '擲骰', buy: `決定買唔買${at}`, land: '睇完呢格', shop: '揀道具' }[B.ph] || '行動'}`,
      BD.spec ? '' : '未到你，而家唔使撳嘢。',
    ];
  if (B.ph === 'buy') return [`你到咗${at}：買唔買？`, '撳「買下」，或者撳「不買」。'];
  if (B.ph === 'land')
    return canBuild(0, B.land.c) && buildLeft() > 0
      ? [`你可以喺${at}起樓`, '撳「起樓」收多啲租，或者撳「今次不起」。']
      : [`你到咗${at}`, '睇完撳「知道」，就完結呢個回合。'];
  if (B.ph === 'shop')
    return [
      `你到咗${at}：買唔買道具？`,
      B.sn ? '仲可以買 1 件，夠喇就撳最底「買夠喇，繼續」。' : '最多買兩件。撳一件就買，唔想買就撳最底「唔買，繼續」。',
    ];
  if (B.jail[0])
    return jailLeft(0)
      ? [`喺差館：再等 ${jailLeft(0)} 個回合就免費離開`, '擲到孖寶、畀錢或者用保釋紙，可以早啲走。坐監期間收唔到租。']
      : ['等夠喇：今次免費離開差館', '撳擲骰，擲到咩都照行。'];
  return [B.dbl ? '孖寶！你可以再擲一次' : '輪到你：撳「擲骰」', '起樓、道具同交易，想做先做，唔做都得。'];
}
const nowLine = (B) => {
  const [t, s] = nowText(B);
  if (BD.spec) return `<div class="nowl"><b>${t}</b></div>`; // 觀戰的人不用按，只寫發生什麼事
  return `<div class="nowl"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</div>`;
};
function dock(B) {
  const me = B.turn === 0 && !BD.spec,
    i = B.turn,
    p = B.pos[i];
  if (B.cas || B.race) return betPanel(B);
  if (['deal', 'news', 'show', 'card', 'auc', 'offer', 'bill'].includes(B.ph) || (['buy', 'land'].includes(B.ph) && me)) return nowLine(B);
  if (!me) return `<div class="row">${tkn(i)}<div class="x">${nowLine(B)}</div></div>${itHint(B)}`;
  if (B.ph === 'shop')
    return `${nowLine(B)}<div class="shop">${(B.goods || [0, 1, 2, 3, 4])
      .map((k) => [IT[k], k])
      .map(
        ([[n, a, , t], k]) =>
          `<button data-a="shop" data-i="${k}" ${B.cash[0] < shopv(k) ? 'disabled' : ''}>${sv(IC[a])}<span><b>${n} ${shopv(k)} 元${B.cash[0] < shopv(k) ? '（現金唔夠）' : ''}</b><small>${t}</small></span>${itTag(k)}</button>`,
      )
      .join('')}</div><button data-a="shop" data-i="-1">${B.sn ? '買夠喇，繼續' : '唔買，繼續'}</button>`;
  const back = '<button data-a="unsub">返回</button>';
  if (/^(remote|place|trap|beg|taxi|shut|aim|use)/.test(B.sub)) return itSub(B, back);
  if (B.sub === 'man') {
    const m = mine(0).sort((a, b) => a - b);
    return `<div class="row"><b class="x">我的舖位，現金 ${f(B.cash[0])}</b>${back}</div>${
      m.length
        ? m
            .map((c) => {
              const o = own(c);
              return `<div class="ml"><i style="background:${GC[C[c][3]] || '#5a5560'}"></i><span class="x"><b>${C[c][0]}</b><br><small>${C[c][1] === 't' ? '交通' : LV[o[1]]}${o[2] ? '，按揭中' : `，租 ${rent(c)}`}</small></span>${canBuild(0, c) ? `<button class="gd" data-a="build" data-i="${c}" ${B.cash[0] < bcost(c) || !buildLeft() ? 'disabled' : ''}>${!buildLeft() ? '今回合起滿' : B.cash[0] < bcost(c) ? `要 ${bcost(c)}，唔夠錢` : `起樓 ${bcost(c)}`}</button>` : ''}${o[1] ? `<button data-a="sellh" data-i="${c}">拆賣 ${C[c][2] * RULE.sell}</button>` : o[2] ? `<button data-a="redeem" data-i="${c}" ${B.cash[0] < R10(C[c][2] * RULE.redeem) ? 'disabled' : ''}>${B.cash[0] < R10(C[c][2] * RULE.redeem) ? `要 ${R10(C[c][2] * RULE.redeem)}，唔夠錢` : `贖回 ${R10(C[c][2] * RULE.redeem)}`}</button>` : canMort(0, c) ? `<button data-a="mort" data-i="${c}">按揭 ${C[c][2] * RULE.mort}</button>` : ''}</div>`;
            })
            .join('')
        : '<p>你還沒有舖位。</p>'
    }<small>同色有兩間就可以起樓，要平均起，每間差距不可多過一層。每回合最多起 ${fin().build} 層，今回合仲有 ${buildLeft()} 層。</small>`;
  }
  if (B.sub === 'trade') {
    const T = B.tr;
    return `<div class="row"><b class="x">和誰交易？</b>${back}</div><div class="row wrap">${S.names.map((n, j) => (j && !bdGone(j) ? `<button data-a="tj" data-i="${j}" aria-pressed="${T.j === j}">${tkn(j)}${E(n)}</button>` : '')).join('')}</div><b>我給出</b><div class="row wrap">${
      mine(0)
        .map((c) => tag(c, T.g.includes(c), 'tg'))
        .join('') || '<small>沒有舖位</small>'
    }</div><b>${E(S.names[T.j])}給我</b><div class="row wrap">${
      mine(T.j)
        .map((c) => tag(c, T.t.includes(c), 'tt'))
        .join('') || '<small>沒有舖位</small>'
    }</div>
<div class="row"><button data-a="tc" data-i="-50" aria-label="少補 50">−50</button><b class="x" style="text-align:center">${T.v ? `${T.v > 0 ? '我補' : '對方補'} ${f(T.v)}` : '不補錢'}</b><button data-a="tc" data-i="50" aria-label="多補 50">+50</button></div>${B.msg ? `<p role="status"><b>${E(B.msg)}</b></p>` : ''}<button class="go" data-a="deal" ${T.g.length + T.t.length ? '' : 'disabled'}>${T.g.length + T.t.length ? '提出交易' : '先揀上面嘅舖，先可以提出交易'}</button>`;
  }
  return `${nowLine(B)}${B.jail[0] ? '' : upCard(B)}${itOn(B)}${itRow(B)}${B.msg ? `<p role="status"><b>${E(B.msg)}</b></p>` : ''}${B.jail[0] && jailLeft(0) ? `<div class="row jlr"><button class="x" data-a="bail" ${B.cash[0] < RULE.jail ? 'disabled' : ''}>付 ${RULE.jail} 即刻離開${B.cash[0] < RULE.jail ? '（唔夠錢）' : ''}</button>${B.free[0] ? '<button class="x" data-a="usefree">用保釋紙</button>' : ''}</div>` : ''}<div class="acts"><button data-a="man"><span>起樓</span><i>／</i><span>按揭</span>${canBuildNow(0).length && !B.jail[0] ? `<em>${canBuildNow(0).length}</em>` : ''}</button><button data-a="trade">交易</button>${rollBtn(B.jail[0] ? (jailLeft(0) ? '擲孖寶離開差館' : '免費離開，擲骰') : B.dbl ? '孖寶，再擲' : '擲骰')}</div>`;
}
const finHint = (n) => `<p class="fh">最後 ${finLen(n)} 輪係「收爐倒數」：租金愈嚟愈貴，仲有清倉拍賣同搶獎池。</p>`;
// 終局提示：還有幾輪，以及現在有什麼加碼
const finBar = () => {
  const F = fin();
  return F.on
    ? `<div class="fbar" role="status"><b>${finLeft() > 1 ? `收爐倒數 ${finLeft()} 輪` : '最後一輪！'}</b><span>租金 ×${F.rent}</span>${F.go > 1 ? `<span>起點 ×${F.go}</span>` : ''}${F.build > BUILDMAX ? `<span>可起 ${F.build} 層</span>` : ''}</div>`
    : '';
};
/* 玩多少輪：按選項，或者自己填。
   maxT 是正在填的字，null 是沒有在填。填錯時 o.max 不變，也不可以開始 */
let maxT = null;
const maxOwn = (o) => !ROUNDS[+o.big].includes(o.max),
  maxBad = () => maxT !== null && maxT !== '' && !(+maxT >= ROUNDLIM[0] && +maxT <= ROUNDLIM[1]),
  maxErr = () => (maxBad() ? `輪數要填 ${ROUNDLIM[0]} 至 ${ROUNDLIM[1]} 輪，未改好唔可以開始。` : '');
const maxPick = (o) =>
  `<h2>玩多少輪？</h2><div class="row wrap rds">${ROUNDS[+o.big].map((n) => `<button data-a="max" data-i="${n}" aria-pressed="${o.max === n && !maxBad()}">${n} 輪</button>`).join('')}</div><label class="row rdo" for="maxv"><b>自己填</b><input id="maxv" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="3" placeholder="${ROUNDLIM.join('–')}" value="${maxT ?? (maxOwn(o) ? o.max : '')}" class="${maxOwn(o) && !maxBad() ? 'on' : ''}" aria-invalid="${maxBad()}" aria-describedby="maxe"><span>輪</span></label><p class="rde" id="maxe" role="alert">${maxErr()}</p>${finHint(o.max)}`;
// 打字時只改旁邊的字和按鈕，不重畫整頁，手機鍵盤才不會收起
function maxType(o, t) {
  maxT = t;
  if (!maxBad()) o.max = +t || ROUNDS[+o.big][1];
  const at = (q) => app.querySelector(q);
  app.querySelectorAll('[data-a=max]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === o.max && !maxBad()));
  at('#maxv').className = maxOwn(o) && !maxBad() ? 'on' : '';
  at('#maxv').setAttribute('aria-invalid', maxBad());
  at('#maxe').textContent = maxErr();
  at('.fh').outerHTML = finHint(o.max);
  const go = at('[data-a=bstart]');
  if (go) go.disabled = maxBad() || (inRoom() && bdSeats().length < 2);
  keep();
}
// 開局選項，測試模式和真人房間共用。o 是 { big, max, deal }
const MAPS = [
  ['標準', '一盤快啲玩完', '<path d="M3 9h34v34H3Z"/><path d="M10 16h20v20H10Z"/>'],
  ['大地圖', '玩耐啲', '<path d="M3 4h34v44H3Z"/><path d="M10 11h20v30H10Z"/>'],
  ['特大地圖', '玩成晚', '<path d="M5 0h30v52H5Z"/><path d="M12 7h16v38H12Z"/>'],
];
const setupForm = (o) => `<h2>玩邊張地圖？</h2><div class="row mps">${MAPS.map(([t, d, v], k) => {
  const add = (k > 1 ? EXTRA : k ? MORE : []).filter((x) => x[1] === 'p').slice(0, 3);
  return `<button class="x" data-a="big" data-i="${k}" aria-pressed="${+o.big === k}"><svg viewBox="0 0 40 52" aria-hidden="true">${v}</svg><span><b>${t}</b><b>${N + mapMore(k).length} 格</b><small>${add.length ? `多咗${add.map((x) => x[0]).join('、')}，` : ''}${d}</small></span></button>`;
}).join('')}</div>
${maxPick(o)}${secPick()}<label class="row mix" style="margin-bottom:12px"><input type="checkbox" id="deal" ${o.deal ? 'checked' : ''}><span>開局每人派兩間舖，節奏快些</span></label>`;
// 換地圖：輪數跟着換成那張地圖的預設。自己填的就不變
const setBig = (o, k) => {
  if (+o.big !== k && !maxOwn(o)) o.max = ROUNDS[k][1];
  o.big = k;
};
function pick(B) {
  return `${head('行大運')}<section class="hero">${HERO}</section><section class="card"><h2>選你的頭像做棋子</h2>${avPick(0, S.av[0])}
${setupForm(B)}${zooPick()}${eggForm()}<button class="go" data-a="bstart" ${maxBad() ? 'disabled' : ''}>開始</button><p class="sm" style="margin:12px 0 0">買舖、起樓、拍賣、交易，每輪還有全城大事。遊戲入面的錢是虛擬的，不計入結算。</p></section>`;
}
// 局勢：排名、全部舖位、剛才發生的事
const lvl = (c) => {
  const [, l, m] = own(c);
  return `${l > 3 ? '<u class="ho">大酒樓</u>' : l ? `<u>${'<i></i>'.repeat(l)}</u>` : ''}${m ? '<small>按揭</small>' : ''}`;
};
function info(B, rank) {
  const t = B.tab || 'rank',
    mx = Math.max(1, ...rank.map((x) => x[1])),
    T = [
      ['rank', '資產排名'],
      ['shops', '全部舖位'],
      ['log', '剛才發生'],
    ];
  return `<section class="card"><div class="tabs">${T.map(([k, n]) => `<button data-a="tab" data-i="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</div>
${
  t === 'rank'
    ? rank
        .map(([i, w], q) => {
          const m = mine(i),
            h = m.reduce((a, c) => a + own(c)[1] * C[c][2] * 0.5, 0),
            p = m.reduce((a, c) => a + C[c][2] * (own(c)[2] ? 0.5 : 1), 0),
            W = (x) => Math.max(0, (x / mx) * 100).toFixed(1);
          return `<div class="rr"><i class="rk r${q}">${q + 1}</i>${tkn(i)}<div class="x"><div class="row"><b class="x">${E(S.names[i])}</b><b class="num" style="font-size:22px">${f(w)}</b></div><div class="bar"><i style="width:${W(B.cash[i])}%;background:#e0b43c"></i><i style="width:${W(p)}%;background:#3f7fe0"></i><i style="width:${W(h)}%;background:#d8382f"></i></div><small class="rl"><span style="--c:#e0b43c">現金 ${f(B.cash[i])}</span><span style="--c:#3f7fe0">${m.length} 間舖 ${f(p)}</span><span style="--c:#d8382f">樓 ${f(h)}</span>${B.broke[i] ? `<span>破產扣 ${RULE.broke * B.broke[i]}</span>` : ''}</small></div></div>`;
        })
        .join('')
    : t === 'shops'
      ? [...Object.keys(GC).filter((g) => grp(g).length), '']
          .map(
            (g) =>
              `<div class="gr"><i style="background:${GC[g] || '#5a5560'}"></i><div>${C.map((x, c) => c)
                .filter((c) => (g ? C[c][3] === g : C[c][1] === 't'))
                .map((c) => {
                  const o = own(c);
                  return `<button data-a="cell" data-i="${c}" style="${o ? `border-color:${COL[o[0]]}` : ''}" class="${o ? '' : 'un'}"><span class="x"><b>${C[c][0]}</b><small>${o ? E(S.names[o[0]]) + '，租 ' + rent(c) : '未售，' + price(c)}</small></span>${o ? lvl(c) + tkn(o[0]) : ''}</button>`;
                })
                .join('')}</div></div>`,
          )
          .join('')
      : `${(B.hist || []).length ? `<h3>全城大事，點開看效果</h3><div class="evs">${B.hist.map((h, k) => `<button data-a="ev" data-i="${k}">${sv(IC[NW(h.n)[3]])}<span><small>第 ${h.r} 輪</small>${NW(h.n)[0]}</span></button>`).join('')}</div><h3>經過</h3>` : ''}<ul class="logs">${B.logs.map((x) => `<li>${E(x)}</li>`).join('')}</ul>`
}</section>`;
}
// 地圖標籤：全圖時每間有主的舖直接寫出舖名、主人顏色和樓層
// 全城大事詳情
const off = (fn, c) => {
  const B = S.board,
    x = B.fx;
  B.fx = '';
  const r = fn(c);
  B.fx = x;
  return r;
};
const lasts = (x) =>
  ['f4', 'f6'].includes(x)
    ? '即時結算，只此一次'
    : x === 'f5'
      ? '今輪有效'
      : /^f\d/.test(x)
        ? '有效至完場'
        : ['give', 'rain', 'rate', 'item', 'robin', 'draw', 'lot', 'wind', 'items', 'refund', 'free'].includes(x)
          ? '即時結算，只此一次'
          : '有效至本輪完結';
function evBody(k) {
  const B = S.board,
    h = (B.hist || [])[k] || { r: B.round, n: B.news, d: [] },
    [t, , x, ico] = NW(h.n),
    live = x === B.fx && h.r === B.round,
    rent3 = ['closed', 'gold', 'fire', 'food', 'small', 'hot'].includes(x),
    pr = ['half', 'up'].includes(x);
  const cs = C.map((_, c) => c).filter(
    (c) =>
      'pt'.includes(C[c][1]) &&
      (x === 'fire'
        ? FIRE.includes(C[c][0])
        : x === 'food'
          ? FOOD.includes(C[c][0])
          : x === 'small'
            ? behind(own(c)?.[0])
            : x === 'hot'
              ? B.hot?.includes(c)
              : rent3
                ? own(c)
                : pr
                  ? !own(c)
                  : 0),
  );
  const me =
    live && x !== 'one' && !BD.spec
      ? rent3
        ? ((m) =>
            m.length ? `你有 ${m.length} 間受影響：${m.map((c) => C[c][0]).join('、')}。` : '你沒有舖位受影響，但停在別人的舖位時要留意。')(
            cs.filter((c) => own(c) && own(c)[0] === 0),
          )
        : pr
          ? `你有現金 ${f(B.cash[0])}，買得起 ${cs.filter((c) => price(c) <= B.cash[0]).length} 間未售的舖位。`
          : ''
      : '';
  return `<div class="row">${sv(IC[ico])}<div class="x"><small>第 ${h.r} 輪　全城大事</small><h2>${t}</h2><span class="lst">${live || (!rent3 && !pr && x !== 'one') ? lasts(x) : '已經完結'}</span></div></div><p>${evt(x)}</p>${((e) => (e ? finTags(e) : ''))(FINAL.find((e) => e[2] === x))}${me ? `<p class="me">${me}</p>` : ''}
${h.d.some(Boolean) ? `<h3>各人結果</h3><ul class="evr res" style="${resCol(h.d)}">${S.names.map((n, j) => `<li class="${resCls(h.d[j] || '')}">${tkn(j)}<b class="x">${E(n)}</b><span>${resTxt(h.d[j] || '')}</span></li>`).join('')}</ul>` : ''}
${
  cs.length && live
    ? `<h3>${pr ? '未售舖位的新價錢' : '受影響的舖位'}</h3><ul class="evr">${cs
        .map((c) => {
          const o = own(c),
            fn = pr ? price : rent;
          return `<li><button data-c="${c}">${o ? tkn(o[0]) : `<i class="sw" style="background:${GC[C[c][3]] || '#5a5560'}"></i>`}<b class="x">${C[c][0]}<small>${o ? E(S.names[o[0]]) + (o[2] ? '，按揭中' : '') : '未售'}</small></b><span>${o || pr ? `${pr ? '' : '租 '}<s>${off(fn, c)}</s> ${fn(c)}` : `租金 ×${rentMul(c)}`}</span></button></li>`;
        })
        .join('')}</ul>`
    : ''
}
<details><summary>全部 ${NEWS.length} 種大事</summary>${newsList()}</details><details><summary>收爐倒數（最後 ${finLen(B.max)} 輪）</summary>${finList(1)}</details><button class="go" data-x="1">關閉</button>`;
}
const evOpen = (k) => sheet(evBody(k), '全城大事詳情');
// 資產排名：一按就看到，不用捲到頁底。局勢有變會跟着更新
// 資產由多至少，已離開的人排最後
const bdRank = () => S.names.map((_, i) => [i, worth(i)]).sort((a, b) => bdGone(a[0]) - bdGone(b[0]) || b[1] - a[1]);
const rankBody = () => {
  const B = S.board;
  return `<button class="go" data-x>返回棋盤</button>${info(B, bdRank())}`;
};
const rankOpen = () => {
  sheet(rankBody(), '資產排名');
  const e = document.getElementById('evd');
  e?.classList.add('rks');
  // 按鈕動作只在 app 裡面有效，對話框的分頁在這裡處理
  e?.addEventListener('click', (v) => {
    const t = v.target.closest('[data-a=tab]');
    if (!t) return;
    S.board.tab = t.dataset.i;
    rankFresh();
  });
};
const rankFresh = () => {
  const e = document.querySelector('#evd.rks');
  if (e) e.innerHTML = rankBody();
  sheetCall();
};
// 正在看視窗時，只有真的要自己行動才提示：視窗頂多一行按鈕，不蓋住內容
function sheetCall() {
  const e = document.getElementById('evd'),
    B = S.board;
  e?.querySelector('.callb')?.remove();
  if (!e || !B || BD.spec || !onBoard() || anim) return;
  const t =
    B.ph === 'offer' && !B.offer.j
      ? '有人想同你交易，返回棋盤'
      : betOn(B)
        ? (B.cas || B.race).rd[0]
          ? ''
          : '要落注喇，返回棋盤'
        : !B.turn && B.ph === 'roll'
          ? '輪到你喇，返回棋盤'
          : '';
  if (t) e.insertAdjacentHTML('afterbegin', `<button class="go callb" data-x>${t}</button>`);
}
// 起樓的通知只出現一次：同一句話之後再重畫（例如關閉視窗），也不會重複彈出
const BBMS = 3200;
let bbKey = '',
  bbAt = 0,
  bbT = 0;
function bbNow(B) {
  if (!B.toast || B.foc < 0 || !own(B.foc) || pop(B)) return '';
  const k = [B.gid, B.round, B.foc, B.toast].join('|');
  if (k !== bbKey) {
    bbKey = k;
    bbAt = document.querySelector('dialog[open]') ? 0 : Date.now();
  }
  const left = bbAt + BBMS - Date.now();
  if (left <= 0) return '';
  clearTimeout(bbT);
  bbT = setTimeout(() => noteOff('bb'), left);
  const [i, l] = own(B.foc),
    now = rent(B.foc) || baseRent(B.foc, l); // 跟格子上寫的一樣，連終局加倍
  return `<div class="bb ${l > 3 ? 'top' : ''}" id="bb" role="status">${tkn(i)}${HOUSE(l || 1)}<span><b>${i || BD.spec ? E(S.names[i]) : '你'}在${C[B.foc][0]}起樓！</b>${l ? `<span class="fr"><i>${l > 1 ? lvTag(l - 1) : '空舖'}</i>→<i>${l > 3 ? '大酒樓' : lvTag(l)}</i></span><small>租 ${R10((now * baseRent(B.foc, l - 1)) / baseRent(B.foc, l))} → <strong>${now}</strong></small>` : ''}</span></div>`;
}
// stay：別人行動時不會自動關上
function sheet(h, name, stay) {
  if (document.querySelector('dialog')) return;
  clearTimeout(tm);
  const e = document.createElement('dialog');
  e.id = 'evd';
  e.setAttribute('aria-label', name);
  if (stay) e.dataset.stay = 1;
  e.innerHTML = h;
  document.body.append(e);
  e.addEventListener('close', () => {
    e.remove();
    if (!anim) upd();
  });
  e.addEventListener('click', (v) => {
    const c = v.target.closest('[data-c]');
    if (v.target === e || v.target.closest('[data-x]')) e.close();
    else if (c) {
      if (!anim && S.board.ph === 'roll') A.cell({ i: c.dataset.c });
      e.close();
    }
  });
  e.showModal();
}
addEventListener('hashchange', () => document.getElementById('evd')?.close());
// 玩家卡上寫幾多間舖：畫面矮就寫少一點，其餘寫「＋幾間」，按玩家卡看全部
const chipMax = () => (!bigScreen() || innerHeight < 1000 ? 4 : 6);
// 五個人或以上，或者電腦畫面矮，寫齊舖名會把按鈕擠到畫面外，只寫總數，看地圖的顏色就知道是哪幾間
const lotSum = (i) => {
  const m = mine(i),
    l = m.reduce((a, c) => a + own(c)[1], 0);
  return `<em class="lots">${m.length ? `舖位 ${m.length} 間${l ? `，起咗 ${l} 層` : ''}` : '未有舖位'}</em>`;
};
const chipsOf = (i) =>
  S.names.length > 4 || (bigScreen() && innerHeight < 900)
    ? lotSum(i)
    : mine(i)
        .sort((a, b) => (C[a][3] || 'Z').localeCompare(C[b][3] || 'Z') || a - b)
        .slice(0, chipMax())
        .map((c) => {
          const [, l, m] = own(c);
          return `<i style="--g:${GC[C[c][3]] || '#6b6672'}" class="${m ? 'mo' : ''}">${C[c][0]}${m ? '<u>押</u>' : l ? `<u>${lvTag(l)}</u>` : ''}</i>`;
        })
        .join('') + (mine(i).length > chipMax() ? `<em>＋${mine(i).length - chipMax()} 間</em>` : '');
// 看某個人的資產：地圖中間寫清楚總數，每間舖的層數和租金寫在格子上
const asset = (B, i, rank) => {
  const m = mine(i),
    l = m.reduce((a, c) => a + own(c)[1], 0);
  return `<div class="asum" role="status">${tkn(i, 'big')}<b>${i || BD.spec ? `${E(S.names[i])}的資產` : '我的資產'}</b><strong>${f(worth(i))}</strong><span><i>第 ${rank.findIndex((x) => x[0] === i) + 1} 名</i><i>現金 ${f(B.cash[i])}</i><i>舖位 ${m.length} 間</i><i>樓 ${l} 層</i></span></div>`;
};
function folio(i, B, rank) {
  const m = mine(i).sort((a, b) => (C[a][3] || 'Z').localeCompare(C[b][3] || 'Z')),
    h = m.reduce((a, c) => a + own(c)[1] * C[c][2] * 0.5, 0);
  return `<div class="row">${tkn(i)}<div class="x"><b style="font-size:20px">${E(S.names[i])}的物業</b><br><small>第 ${rank.findIndex((x) => x[0] === i) + 1} 名，現金 ${f(B.cash[i])}，樓值 ${f(h)}</small></div><button data-a="who" data-i="${i}">關閉</button></div>
${
  m.length
    ? `<div class="fo">${m
        .map((c) => {
          const [, l, mo] = own(c),
            g = C[c][3];
          return `<button data-a="cell" data-i="${c}" style="--g:${GC[g] || '#5a5560'}"><b>${C[c][0]}</b><span class="pi">${l ? HOUSE(l) : sv(IC[C[c][4]])}</span><strong>${mo ? '按揭中' : C[c][1] === 't' ? '交通' : LV[l]}</strong><small>租 ${rent(c)}</small>${g ? `<small>同色 ${mine(i, g).length}／${grp(g).length}</small>` : ''}</button>`;
        })
        .join('')}</div>`
    : '<p>還沒有物業。</p>'
}${B.items[i].length || B.free[i] ? `<h3>道具</h3><div class="its">${B.items[i].map((k) => `<div class="itc">${sv(IC[IT[k][1]])}<span class="x"><b>${IT[k][0]}</b><small>${IT[k][3]}</small></span>${itTag(k)}</div>`).join('')}${B.free[i] ? `<div class="itc">${sv(IC.籤)}<span class="x"><b>保釋紙${B.free[i] > 1 ? ` ×${B.free[i]}` : ''}</b><small>免費離開差館</small></span>${itTag(2)}</div>` : ''}</div>` : ''}`;
}
// 只有個別舖位受影響時才在格旁標倍數；影響全部舖位的大事寫在地圖中間一次
const mark = (c) => {
  const n = C[c][0],
    x = S.board.fx;
  return [
    (x === 'hot' && S.board.hot?.includes(c)) ||
    (x === 'fire' && FIRE.includes(n)) ||
    (x === 'food' && FOOD.includes(n)) ||
    (x === 'small' && behind(own(c)?.[0]))
      ? '租×' + rentMul(c)
      : '',
    c === S.board.block ? '停低' : '',
    c === S.board.trap?.c ? '蕉皮' : '',
    S.board.shut?.[c] ? '圍板' : '',
    upTurn() && canBuildNow(0).includes(c) ? '可起' : '',
  ].filter(Boolean);
};
// 完場：收爐獎金
const finEnd = (B) =>
  B.bonus?.some(([s, h]) => s || h)
    ? `<h3>收爐獎金</h3><ul class="evr">${B.bonus
        .map(([s, h], i) =>
          s || h
            ? `<li>${tkn(i)}<b class="x">${E(S.names[i])}<small>${[s && `集齊同色 ${s} 套`, h && `大酒樓 ${h} 間`].filter(Boolean).join('，')}</small></b><span>+${f(s * FINBONUS.set + h * FINBONUS.hotel)}</span></li>`
            : '',
        )
        .join('')}</ul>`
    : '';
/* ---------- 上一盤未玩完 ----------
   重新打開網頁或再入試玩時，手機可能留着未玩完的一盤。先問，不會自動接着玩 */
let oldSolo = false, // 試玩：要先問
  oldRoom = ''; // 真人房間：已經問過，或者正在玩的那一盤
const midGame = (B) => !!B?.gid && !['pick', 'over'].includes(B.ph),
  oldCheck = () => (oldSolo = !BD.on && midGame(S.board)),
  // 房間的一盤，十分鐘沒有人行過就當作停了
  oldAsk = () => {
    const B = S.board;
    if (!midGame(B)) return false;
    if (!BD.on) return oldSolo;
    if (BD.spec || oldRoom === B.gid) return false;
    if (CK?.g !== B.gid) return false; // 未連上伺服器，還不知道停了多久
    if (CK.ch && Date.now() - CK.ch > 600000) return true;
    oldRoom = B.gid;
    return false;
  };
const oldPage = (B) =>
  `${head('行大運')}<section class="hero">${HERO}</section><section class="card oldg"><h2>上一盤未玩完</h2><p>玩到第 <b>${B.round}</b> 輪，全局 ${B.max} 輪。${BD.on ? '' : '呢盤係跟電腦試玩。'}</p><ul class="bres">${S.names
    .map((n, i) => `<li>${tkn(i)}<span class="x"><b>${E(n)}</b><small>總資產 ${f(worth(i))}</small></span></li>`)
    .join(
      '',
    )}</ul><button class="go" data-a="oldgo">繼續上一盤</button><button data-a="oldnew">開新一盤</button><p class="sm">${BD.on ? '開新一盤，全部人嘅上一盤都會結束。' : '開新一盤，上一盤就會取消。'}</p></section>`;
// 棋盤真的在畫面上：開局設定、選試玩、問要不要繼續時，都沒有棋盤，不可以有提示、聲音和倒數
const onBoard = () => cur() === 'board' && !!S.board?.gid && !!app.querySelector('.cbox') && (!BD.on || !!CK);
// 每次改動都會重畫整頁：同一張卡片、同一個起樓通知，不可以再彈一次（重彈時字會糊一糊）
let crdWas = '';
function crdOnce() {
  const L = [...document.querySelectorAll('.cbox > .crd, #bb')],
    now = L.map((e) => S.board.gid + S.board.turn + e.className + (e.querySelector('b.d') || e).textContent);
  L.forEach((e, i) => crdWas.includes(now[i]) && (e.style.animation = 'none'));
  crdWas = now;
}
// 舖換了主人：那一格亮起，主人的頭像蓋章落在格上。每部手機自己比較，所以買舖、拍賣、交易都有
let ownWas = null,
  ownAt = {};
const upAt = {}; // 剛起樓的格，由幾時開始發光
let whoAt = ''; // 哪一個回合打開資產
function ownFx() {
  const B = S.board;
  if (!onBoard()) return;
  const now = {},
    lv = {};
  for (const c in B.own) [now[c], lv[c]] = B.own[c];
  // 一次換很多間（開局派舖）就不蓋印
  const neu = Object.keys(now).filter((c) => ownWas?.o[c] !== now[c]);
  if (ownWas?.g === B.gid && B.ph !== 'deal' && neu.length < 7) for (const c of neu) ownAt[c] = performance.now();
  // 起樓：那一格發光，樓由下面升起來
  const ups = Object.keys(lv).filter((c) => c in (ownWas?.lv || {}) && lv[c] > ownWas.lv[c]);
  if (ownWas?.g === B.gid && ups.length < 5) for (const c of ups) upAt[c] = performance.now();
  ownWas = { g: B.gid, o: now, lv };
  for (const c in upAt) {
    const t = performance.now() - upAt[c],
      e = document.querySelector(`.sq[data-i="${c}"]`);
    if (t > 3000 || !(c in lv)) delete upAt[c];
    else if (e) {
      e.classList.add('upg');
      e.style.setProperty('--at', -Math.round(t) + 'ms');
      setTimeout(() => e.classList.remove('upg'), 3000 - t);
    }
  }
  for (const c in ownAt) {
    const t = performance.now() - ownAt[c],
      e = document.querySelector(`.sq[data-i="${c}"]`);
    if (t > 2400 || !(c in now)) delete ownAt[c];
    else if (e) {
      e.classList.add('stmp');
      e.style.setProperty('--at', -Math.round(t) + 'ms');
      setTimeout(() => e.classList.remove('stmp'), 2400 - t);
    }
  }
}
function boardView() {
  let B = S.board;
  if (oldAsk()) return oldPage(B);
  if (B && B.who >= 0 && ((!B.turn && ['buy', 'shop', 'land'].includes(B.ph)) || /^(cas|race)/.test(B.ph))) B.who = -1;
  // 看資產時輪到自己擲骰，就回復整張地圖；在自己的回合打開的，就由自己關
  if (B?.who >= 0 && !B.turn && B.ph === 'roll' && whoAt !== `${B.round}/${B.turn}`) B.who = -1;
  if (!B || B.v !== 3) B = S.board = newBoard();
  newsId(B);
  mapSet(B.big);
  mapTurn(B.ph === 'pick' ? 0 : B.big);
  app.style.setProperty('--ar', (mapW() / mapH()).toFixed(3)); // 電腦：地圖用不到的闊度分給右邊的玩家卡
  if (B.ph === 'pick') return pick(B);
  const over = B.ph === 'over',
    lay = pcLay(walkI),
    rank = bdRank(),
    top = (a) => a.indexOf(Math.max(...a));
  return `${head('行大運')}${clockBar(B)}<div class="ply ${S.names.length < 4 ? 'few' : S.names.length > 4 ? 'many' : ''}">${S.names
    .map((n, i) => {
      const q = rank.findIndex((x) => x[0] === i);
      return `<button data-a="who" data-i="${i}" aria-pressed="${B.who === i}" style="--o:${COL[i]}" class="${i === B.turn && !over ? 'on' : ''}" aria-label="${E(n)}，第 ${q + 1} 名，總資產 ${f(worth(i))}，現金 ${f(B.cash[i])}"><i class="rk r${q}">${q + 1}</i>${tkn(i)}<span class="x"><span class="zn"><span>${E(n)}</span>${zchip(i)}</span><span class="wl"><b class="num">${f(worth(i))}</b>${bdLive(i) ? '' : `<i class="offl">${bdGone(i) ? '已離開' : '離線'}</i>`}</span></span><span class="cs"><small>現金 <span class="num">${f(B.cash[i])}</span><span class="ata">　在<b class="at" id="at${i}">${B.jail[i] ? '差館，收唔到租' : C[B.pos[i]][0]}</b></span></small>${chipsOf(i)}</span></button>`;
    })
    .join('')}</div>
<div class="evw">${B.news >= 0 && !over && !(B.who >= 0) ? `<button class="ev" data-a="ev" data-i="0">${sv(IC[NW(B.news)[3]])}<span class="x"><b><i>今輪大事：</i>${NW(B.news)[0]}</b><span>${NW(B.news)[1]}</span></span><u>看效果</u></button>` : ''}</div>${over || B.who >= 0 ? '' : finBar()}<div class="cbox"><div class="cam ${B.who >= 0 ? 'whom' : ''} ${!over && fin().on ? 'fin' : ''}" id="cam" style="--mh:${mapH()}"><div class="pan"><div class="world ${wideMap ? 'long' : ['', 'tall', 'tall max'][+B.big || 0]} ${zoom ? 'ov' : ''}" id="wd" style="--mh:${mapH()}px;--mw:${mapW()}px"><div class="flat">${C.map(
    ([n, k, v, g, a], c) => {
      const o = own(c),
        [e, j] = edge(c),
        s = j ? 'trbl'[e] : 'z';
      // 種類：舖位白色、交通淺藍、其他格子沙色。有主人的格子，圖案換成他的棋子頭像
      const kind = k === 'p' ? 'lot' : k === 't' ? 'way' : k === 's' ? 'go0' : 'etc',
        [who, l, m] = o || [],
        cls = [kind, `e-${s}`, `n${Math.min(5, n.length)}`, o ? 'ow' : '', m ? 'mo' : ''];
      if (B.who >= 0) cls.push(who === B.who ? 'sel' : 'dim');
      if ((B.fl || []).includes(c)) cls.push('new');
      const pay = o
          ? B.jail[who]
            ? '坐監免租'
            : `租 ${rent(c)}`
          : k === 'x'
            ? '付 ' + v
            : v
              ? price(c)
              : k === 's'
                ? `派 ${goPay(0)}`
                : '',
        chg = v && 'pt'.includes(k) && (o ? off(rent, c) !== rent(c) : off(price, c) !== price(c)),
        cut = n.length > 3 && (n.length > 4 || s === 't' || s === 'b') ? Math.ceil(n.length / 2) : 0;
      // 「租×3」「可起」「停低」：左右兩邊放在頭像旁邊，上下兩邊放在地名下面，不蓋住街區色條
      const qs = mark(c)
          .map((t) => `<q>${t}</q>`)
          .join(''),
        side = s !== 't' && s !== 'b';
      if (qs) cls.push('mk');
      return `<button class="sq ${cls.filter(Boolean).join(' ')}" data-a="cell" data-i="${c}" style="${box(c)};--g:${GC[g] || 'transparent'};${o ? `--o:${COL[who]}` : ''}" aria-label="${n}${v ? `，${o ? `${E(S.names[who])}擁有，租金 ${rent(c)}` : `${v} 元`}` : ''}"><span class="in">${
        o
          ? `<span class="own">${tkn(who)}<span class="tg">${m ? '<u>按揭</u>' : l ? `<u class="lvl ${l > 3 ? 'top' : ''}">${qs && side ? '' : FLR(l)}${lvTag(l)}</u>` : ''}${side ? qs : ''}</span></span>`
          : side && qs
            ? `<span class="own">${sv(IC[a])}<span class="tg">${qs}</span></span>`
            : sv(IC[a])
      }<b>${cut ? n.slice(0, cut) + '<br>' + n.slice(cut) : n}</b>${pay !== '' ? `<small class="${chg ? 'chg' : ''}">${pay}</small>` : ''}${qs && !side ? `<span class="qs">${qs}</span>` : ''}</span></button>`;
    },
  ).join(
    '',
  )}<div class="mid3">${wideMap ? MIDLONG : [MID, MIDTALL, MIDMAX][+B.big || 0]}${B.who >= 0 ? asset(B, B.who, rank) : ''}<div class="mtop">${((t) => (t && !over ? `<span class="ban">${t}</span>` : '<span class="d fun ttl3">行大運</span>'))(BAN[B.fx])}${eggCount(B)}</div>${over ? '' : `<button class="potm" data-a="guide" data-i="pot">${COINS}<span>獎池<b>${f(potLook())}</b></span></button>`}</div></div>
${B.turn && !over ? `<i class="here oth" id="step" style="${box(B.pos[B.turn])};--o:${COL[B.turn]}"></i>` : ''}<i class="here" id="here" style="${box(B.pos[0])}"></i><div id="tips">${TIPS(lay.tips)}</div>${S.names.map((_, i) => `<i id="tk${i}" ${bdGone(i) ? 'hidden' : ''} class="pc pw ${lay.spots[i]?.s < 42 ? 'wee' : ''} ${i === B.turn && !over ? 'on' : ''}" style="${spotCss(lay.spots[i])}">${tkn(i)}${i || BD.spec ? '' : '<b class="you">你</b>'}</i>`).join('')}</div></div>
<div class="mapbtn"><button class="zm" data-a="zoom"></button><button data-a="zin" aria-label="放大">＋</button><button data-a="zout" aria-label="縮小">－</button><button class="fm" data-a="findme">${BD.spec ? '找棋子' : '找我'}</button></div></div><div class="ubar"><div class="toast ${B.toast ? 'hot' : ''}" role="status"><b class="rn">第 ${B.round}／${B.max} 輪</b>${E(B.toast || B.logs[0])}</div><div class="dice" id="bd">${dies(B.d)}</div></div>${bbNow(B)}${pop(B)}</div>
${
  over
    ? `<section class="card"><h2>${E(S.names[rank[0][0]])}行大運！</h2><div class="ttl">${[
        ['本日財神', rank[0][0], `總資產 ${f(rank[0][1])}`],
        ['包租公包租婆', top(B.earn), `收租 ${f(Math.max(...B.earn))}`],
        ['過路提款機', top(B.paid), `付租 ${f(Math.max(...B.paid))}`],
        ['最大慈善家', rank[seatsIn().length - 1][0], '總資產最低'],
        ...eggAward(B),
      ]
        .map(([t, i, d]) => `<div>${tkn(i, 'big')}<b>${t}</b><span>${E(S.names[i])}</span><small>${d}</small></div>`)
        .join('')}</div>${finEnd(B)}${eggEnd(B)}<button class="go" data-a="again">再玩一盤</button></section>`
    : B.who >= 0
      ? `<div class="dock dockb fol">${folio(B.who, B, rank)}${!B.turn && !BD.spec && B.ph === 'roll' ? rollBtn('擲骰') : ''}</div>`
      : B.view >= 0 && B.ph !== 'buy'
        ? `<div class="dock dockb">${deed(B.view)}<button data-a="cell" data-i="${B.view}">關閉</button></div>`
        : `<div class="dock dockb ${!B.turn && !BD.spec ? 'my' : ''}">${dock(B)}</div>`
}
${bigScreen() ? info(B, rank) : `<details class="binfo"><summary>資產排名・全部舖位・剛才發生</summary>${info(B, rank)}</details>`}<p class="foot"><button class="ghost" data-a="guide">看規則</button> <button class="ghost" data-a="again">重新開始</button></p>`;
}
