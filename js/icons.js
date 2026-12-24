// 魚蝦蟹圖案、骰點、首頁糖果盒
/* ---------- 圖 ---------- */
const ART = [
  `<path d="M44 32 61 17q-5 15 0 30Z" fill="#8e0a20"/><path d="M4 33C14 12 38 12 50 32 38 53 14 53 4 33Z" fill="#e0283f"/><path d="M4 33c11 9 32 11 46-1C38 53 14 53 4 33Z" fill="#ab1229"/><path d="M20 19q8 13 0 28M29 22q5 5 0 10m0 2q5 5 0 10m8-18q5 5 0 10" fill="none" stroke="#ffc9b8" stroke-width="2.5"/><circle cx="13" cy="29" r="3.6" fill="#fff"/><circle cx="12.500" cy="29" r="1.800" fill="#33070f"/>`,
  `<path d="M44 15C60 6 62 20 60 30M42 13C52 1 62 4 63 10" fill="none" stroke="#c74a10" stroke-width="2"/><path d="M46 19C20 10 8 30 20 45c5 6 13 7 19 5" fill="none" stroke="#f4742b" stroke-width="15" stroke-linecap="round"/><path d="m30 10-2 15M18 17l9 10M9 29l14 3M12 44l12-6M25 56l4-13" stroke="#ffd2ae" stroke-width="2.500"/><path d="m40 44 15-6-3 10 6 8-18-2Z" fill="#c74a10"/><path d="m33 30 5 7m-9-3 4 8m5-17 6 6" stroke="#c74a10" stroke-width="2.500"/><circle cx="46" cy="17" r="2.500" fill="#33070f"/>`,
  `<path d="M14 40 3 45m13 2L7 55m43-15 11 5m-13 2 9 8M17 28 9 19m38 9 8-9" stroke="#a63a0a" stroke-width="4" stroke-linecap="round"/><path d="M3 17C2 6 12 3 17 8l-6 6 8 1C18 23 6 25 3 17Zm58 0C62 6 52 3 47 8l6 6-8 1c1 8 13 10 16 2Z" fill="#e85d1c"/><ellipse cx="32" cy="38" rx="21" ry="15" fill="#e85d1c"/><path d="M11 39c6 8 36 8 42 0-1 19-41 19-42 0Z" fill="#b8420c"/><path d="M26 26v-7m12 7v-7" stroke="#a63a0a" stroke-width="3"/><circle cx="26" cy="17" r="4" fill="#33070f"/><circle cx="38" cy="17" r="4" fill="#33070f"/><path d="M26 41q6 5 12 0" stroke="#fff" stroke-width="2.500" fill="none"/>`,
  `<path d="M40 38C44 14 58 10 62 20c-6 0-4 6-1 10-6-2-5 6-3 12-6 6-14 4-18-4Z" fill="#17614a"/><path d="M12 17c6-8 18-4 18 6 4 9 14 8 24 11-2 16-14 22-26 20C14 52 14 34 12 17Z" fill="#e0b43c"/><path d="M26 34c8-3 16 0 22 2-4 10-18 12-22-2Z" fill="#d97a00"/><path d="M12 14C8 4 15 5 17 8c1-6 7-5 6 0 5-2 6 3 3 6Z" fill="#d7192f"/><path d="M13 18 3 22l9 4Z" fill="#c74a10"/><path d="M12 27c-4 6 2 9 4 3Z" fill="#d7192f"/><circle cx="18" cy="18" r="2.300" fill="#33070f"/><path d="M28 54v7m8-8v8m-12 0h16" stroke="#c74a10" stroke-width="3"/>`,
  `<path d="M32 12c0-6 4-9 9-8" fill="none" stroke="#6b4a12" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="21" r="11" fill="#3f9a55"/><circle cx="32" cy="43" r="18" fill="#3f9a55"/><path d="M43 21c0 6-4 9-5 10 16 6 16 28-6 30 14-10 12-22 1-29 7-4 8-9 5-19q5 3 5 8Z" fill="#23703a"/><path d="M19 32q13 7 26 0" stroke="#d7192f" stroke-width="5" fill="none"/><path d="m32 35-6 11m6-11 5 11" stroke="#d7192f" stroke-width="3"/>`,
  `<circle cx="32" cy="33" r="28" fill="#c97a00"/><circle cx="32" cy="31" r="28" fill="#e0b43c"/><circle cx="32" cy="31" r="23" fill="none" stroke="#c97a00" stroke-width="2.500"/><path d="M23 22h18v18H23Z" fill="#8e0a20"/><path d="M32 11v7m0 26v7M12 31h7m26 0h7" stroke="#8a4a00" stroke-width="4"/>`,
];
const ic = (i) => `<svg viewBox="0 0 64 64" aria-hidden="true">${ART[i]}</svg>`;
const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const pip = (n) =>
  `<svg viewBox="0 0 64 64" role="img" aria-label="${n} 點">${P[n].map((p) => `<circle cx="${14 + (p % 3) * 18}" cy="${14 + ((p / 3) | 0) * 18}" r="${n === 1 ? 10 : 6.5}" fill="${n === 1 || n === 4 ? '#d7192f' : '#33070f'}"/>`).join('')}</svg>`;
// 單獨一粒骰的圖示：有骰身的點數。深淺底色都看得清
const die1 = (n) =>
  pip(n).replace(
    /(<svg[^>]*>)/,
    '$1<rect x="2" y="5" width="60" height="58" rx="13" fill="#d9a59d"/><rect x="2" y="1" width="60" height="59" rx="13" fill="#fff" stroke="#c98f86" stroke-width="2"/>',
  );
const dieG = (x, y, s, n) =>
  `<g transform="translate(${x} ${y}) rotate(${s})"><path d="M-17-13q0-6 6-6h24q6 0 6 6v28q0 6-6 6h-24q-6 0-6-6Z" fill="#e3bdb8"/><rect x="-19" y="-20" width="36" height="36" rx="7" fill="#fff"/>${P[n].map((p) => `<circle cx="${-10 + (p % 3) * 9}" cy="${-11 + ((p / 3) | 0) * 9}" r="${n === 1 ? 5.5 : 3.3}" fill="${n === 1 || n === 4 ? '#d7192f' : '#33070f'}"/>`).join('')}</g>`;
function tile(x, y, r, t, c) {
  return `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-13" y="-16" width="30" height="40" rx="5" fill="#17614a"/><rect x="-16" y="-20" width="30" height="40" rx="5" fill="#fff"/>${t ? `<text x="-1" y="9" text-anchor="middle" font-size="24" font-weight="900" fill="${c}">${t}</text>` : `<path d="M-11-15H9V15H-11Z" fill="none" stroke="${c}" stroke-width="2.500"/><path d="M-7.500-11.500h13v23h-13Z" fill="none" stroke="${c}" stroke-width="1"/>`}</g>`;
}
// 誰是臥底：戴帽和眼罩的人，32 × 32
const SPYPIC =
  '<path d="M4 32q0-9 12-9t12 9Z" fill="#4a3b78"/><path d="M12 23h8l-4 6Z" fill="#fff"/><circle cx="16" cy="16" r="8.500" fill="#ffd9b8"/><path d="M7 14q9-3 18 0l-1 5q-4 2-6-1h-4q-2 3-6 1Z" fill="#33263f"/><circle cx="12" cy="16" r="1.500" fill="#fff"/><circle cx="20" cy="16" r="1.500" fill="#fff"/><path d="M13 21.500q3 1.800 6 0" stroke="#8a3b2c" stroke-width="1.300" fill="none" stroke-linecap="round"/><path d="M8 10 10 2q6 2 12 0l2 8Z" fill="#4a3b78"/><path d="M8.500 7.500h15l.5 3H8Z" fill="#e0b43c"/><path d="M2 11q14-4 28 0-14 4-28 0Z" fill="#5d4b94"/>';
// 撲克牌的花色，24 × 24。0 葵扇、1 紅心、2 梅花、3 階磚。自己畫，免得手機把符號換成表情圖
const SUIT = [
    'M12 2C8 7 3 10 3 15a4.500 4.500 0 0 0 8 2.800L9.500 22h5L13 17.800A4.500 4.500 0 0 0 21 15c0-5-5-8-9-13Z',
    'M12 21.500C5 16 2 12.500 2 8.500a5.200 5.200 0 0 1 10-2 5.200 5.200 0 0 1 10 2c0 4-3 7.500-10 13Z',
    'M12 2a4.600 4.600 0 0 0-4.200 6.500A4.600 4.600 0 1 0 11 16.200L9.500 22h5L13 16.200a4.600 4.600 0 1 0 3.200-7.700A4.600 4.600 0 0 0 12 2Z',
    'M12 1.500 20 12l-8 10.500L4 12Z',
  ],
  SUITC = ['#1d1a26', '#d7192f'],
  SUITN = ['葵扇', '紅心', '梅花', '階磚'];
// 兩張牌：葵扇 A 和紅心 K，92 × 72
const PKPIC = [
  [0, 'A', -9, 26],
  [1, 'K', 9, 62],
]
  .map(
    ([s, r, a, x]) =>
      `<g transform="translate(${x} 38) rotate(${a})"><rect x="-19" y="-27" width="42" height="58" rx="6" fill="#17614a"/><rect x="-22" y="-30" width="42" height="58" rx="6" fill="#fff"/><text x="-1" y="-4" text-anchor="middle" font-size="25" font-weight="900" fill="${SUITC[s % 2]}">${r}</text><path transform="translate(-12 0)" d="${SUIT[s]}" fill="${SUITC[s % 2]}"/></g>`,
  )
  .join('');
// 糖果盒的格：n 格平分一圈，第 0 格在正上方，順時針數。中間留 14 的邊
const CELLS = 7,
  cellAt = (q) => ((q * 360) / CELLS - 90) * (Math.PI / 180);
function sec(q) {
  const half = Math.PI / CELLS,
    at = (r, side) => {
      const a = cellAt(q) + side * (half - Math.asin(7 / r));
      return `${(200 + r * Math.cos(a)).toFixed(1)} ${(200 + r * Math.sin(a)).toFixed(1)}`;
    };
  return `M${at(168, -1)}A168 168 0 0 1 ${at(168, 1)}L${at(66, 1)}A66 66 0 0 0 ${at(66, -1)}Z`;
}
const BOX = () => `<svg class="box" viewBox="0 0 400 412" role="group" aria-label="糖果盒，選一格開始玩">
<circle cx="200" cy="212" r="196" fill="#5d0513"/><circle cx="200" cy="200" r="196" fill="#c9302b"/><circle cx="200" cy="200" r="187" fill="none" stroke="#e0b43c" stroke-width="4"/><circle cx="200" cy="200" r="176" fill="#5d0513"/>
${[...Array(24)].map((_, i) => `<circle cx="${(200 + 181.5 * Math.cos((i * Math.PI) / 12)).toFixed(1)}" cy="${(200 + 181.5 * Math.sin((i * Math.PI) / 12)).toFixed(1)}" r="2.600" fill="#e0b43c"/>`).join('')}
${[
  [
    'mahjong',
    '麻雀開枱',
    '#ffdcd8',
    tile(-30, -14, -12, '中', '#d7192f') + tile(6, -20, 4, '發', '#17614a') + tile(38, -6, 16, '', '#1c4fa0'),
  ],
  [
    'fish',
    '魚蝦蟹',
    '#ffe6c2',
    `<g transform="translate(-54 -46) scale(.92)">${ART[0]}</g><g transform="translate(4 -34) scale(.82)">${ART[2]}</g>`,
  ],
  [
    'board',
    '行大運',
    '#d8eedd',
    `<g transform="translate(-66 -34) scale(1.700)">${IC.三巴}</g><g transform="translate(-9 -30) scale(1.600)">${DINO}</g>`,
  ],
  [
    'liar',
    '大話骰',
    '#e3dcf5',
    dieG(-40, 6, -12, 3).replace('rotate(-12)', 'rotate(-12) scale(.7)') +
      dieG(42, 4, 14, 1).replace('rotate(14)', 'rotate(14) scale(.7)') +
      `<g transform="translate(-41 -36) scale(.34)">${CUP.replace(/<\/?svg[^>]*>/g, '')}</g>`,
  ],
  ['poker', '德州撲克', '#fbd9ec', `<g transform="translate(-46 -46)">${PKPIC}</g>`],
  ['spy', '誰是臥底', '#cfe6f5', `<g transform="translate(-33 -50) scale(2.050)">${SPYPIC}</g>`],
  [
    'dice',
    '賭大小',
    '#ffe9a8',
    dieG(-28, -6, -14, 5) + dieG(18, -20, 10, 1) + dieG(38, 14, 24, 4).replace('translate(38 14)', 'translate(40 4) scale(.7)'),
  ],
]
  .map(([h, n, c, a], q) => {
    const x = (200 + 118 * Math.cos(cellAt(q))).toFixed(1),
      y = 200 + 118 * Math.sin(cellAt(q)),
      // 下面左右兩格愈低愈窄，四個字的名字要放高一點、靠中間一點，才不會壓到邊
      long = n.length > 3,
      side = y > 210 && Math.abs(x - 200) > 20 ? Math.sign(200 - x) : 0;
    return `<a href="#${h}" aria-label="${n}"><path class="cell" d="${sec(q)}" fill="${c}"/><g transform="translate(${x} ${(y - (long && side ? 17 : 12)).toFixed(1)}) scale(.8)">${a}</g><text x="${long && side ? +x + side * 4 : x}" y="${(y + (long && side ? 29 : 36)).toFixed(1)}" text-anchor="middle" class="d" font-size="${long ? 18.5 : 21}" fill="#43050f">${n}</text></a>`;
  })
  .join('')}
<circle cx="200" cy="200" r="58" fill="#e0b43c"/><circle cx="200" cy="200" r="51" fill="#c9302b"/>
<g transform="translate(200 202)"><path d="M-15-17C-40-34-46 2-28 6c8 1 11-8 4-11m9-12M15-17C40-34 46 2 28 6c-8 1-11-8-4-11" fill="none" stroke="#e0b43c" stroke-width="8" stroke-linecap="round"/><path d="M-16-4-32 9q10 6 18-3ZM16-4 32 9Q22 15 14 6Z" fill="#ffc9b8"/><path d="M-16-12C-16-30 16-30 16-12 18 8 10 32 0 32S-18 8-16-12Z" fill="#fff"/><path d="M4-25c14 2 12 12 12 17C17 14 9 32 0 32 12 18 12-8 4-25Z" fill="#f3d5cf"/><circle cx="-10" cy="-19" r="8" fill="#fff"/><circle cx="0" cy="-23" r="9" fill="#fff"/><circle cx="10" cy="-19" r="8" fill="#fff"/><circle cx="-7" cy="0" r="2.800" fill="#33070f"/><circle cx="7" cy="0" r="2.800" fill="#33070f"/><path d="M-5 18h10l-5 5Zm5 5v4" fill="#c4122d" stroke="#c4122d"/></g></svg>`;

// 糖果盒的蓋，和 BOX 一樣大小、同一個位置，打開網站時掀起（js/motion.js）
const LID = () => {
  const at = (r, d) =>
      [200 + r * Math.cos((d * Math.PI) / 180), 200 + r * Math.sin((d * Math.PI) / 180)].map((v) => v.toFixed(1)).join(' '),
    flower = (d) =>
      `<g transform="translate(${at(120, d)})">${[...Array(5)].map((_, i) => `<circle cy="-15" r="12.500" fill="#ffc9b8" transform="rotate(${i * 72})"/>`).join('')}<circle r="8" fill="#e0b43c"/></g>`,
    leaf = (d) => `<path transform="translate(${at(124, d)}) rotate(${d})" d="M0-24Q15 0 0 24-15 0 0-24Z" fill="#e0b43c"/>`;
  return `<svg viewBox="0 0 400 412"><circle cx="200" cy="212" r="198" fill="#5d0513"/><circle cx="200" cy="200" r="198" fill="#d7362f"/><circle cx="200" cy="200" r="187" fill="none" stroke="#e0b43c" stroke-width="5"/><circle cx="200" cy="200" r="168" fill="#b3122a" stroke="#e0b43c" stroke-width="2.500"/>
${[45, 135, 225, 315].map(flower).join('')}${[0, 90, 180, 270].map(leaf).join('')}
<path d="M58 142A153 153 0 0 1 142 58" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="9" stroke-linecap="round"/>
<circle cx="200" cy="207" r="66" fill="#5d0513"/><circle cx="200" cy="200" r="66" fill="#e0b43c"/><circle cx="200" cy="200" r="57" fill="#c9302b"/><text class="d fun" x="200" y="229" text-anchor="middle" font-size="80" fill="#ffe08a">福</text></svg>`;
};
// 開蓋時彈出來的糖
const SWEET = (c) =>
  `<svg viewBox="0 0 40 24"><path d="M11 12 1 4q4 8 0 16ZM29 12 39 4q-4 8 0 16Z" fill="${c}"/><ellipse cx="20" cy="12" rx="11.500" ry="9" fill="${c}"/><path d="M15 5q-4 7 0 14M24 4q-4 8 0 16" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.500"/></svg>`;

/* ---------- 畫面 ---------- */
const muteB = () => `${INTRO[cur()] ? '<button class="ghost mt" data-a="intro">點玩？</button>' : ''}${soundB()}`;
// 深色模式：跟手機、開、關，按一下換下一個。編輯頁的預覽會自己控制，這裡不改
const THEMES = { auto: '跟手機', dark: '開', light: '關' };
const themeB = () => `<button class="ghost mt" data-a="theme">深色：${THEMES[S.theme] || THEMES.auto}</button>`;
const themeSet = () => {
  if (new URLSearchParams(location.search).get('preview') === '1') return;
  if (S.theme === 'dark' || S.theme === 'light') document.documentElement.dataset.theme = S.theme;
  else delete document.documentElement.dataset.theme;
};
const head = (t, b = 'home') => `<header><a class="b" href="#${b}">返回</a><h1>${t}</h1>${muteB()}</header>`;
