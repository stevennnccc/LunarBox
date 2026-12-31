// 麻雀牌面向量圖（0..33，純平面 2D SVG，不依賴外部圖片或字體缺字）
const MJ_NAMES = [
  '一萬',
  '二萬',
  '三萬',
  '四萬',
  '五萬',
  '六萬',
  '七萬',
  '八萬',
  '九萬',
  '一筒',
  '二筒',
  '三筒',
  '四筒',
  '五筒',
  '六筒',
  '七筒',
  '八筒',
  '九筒',
  '一條',
  '二條',
  '三條',
  '四條',
  '五條',
  '六條',
  '七條',
  '八條',
  '九條',
  '東',
  '南',
  '西',
  '北',
  '紅中',
  '發財',
  '白板',
];
const MJ_NAME = (t) => (t >= 0 && t < 34 ? MJ_NAMES[t] : '');
const mjSuit = (t) => (t >= 0 && t < 34 ? (t < 27 ? (t / 9) | 0 : 3) : -1);

(() => {
  const IV = '#fffaf0';
  const NV = '#1c4fa0';
  const WD = '#17325f';
  const JD = '#17614a';
  const JL = '#2a8263';
  const RD = '#c8102e';
  const DR = '#d7192f';
  const GD = '#e0b43c';
  const BK = '#c9921c';

  const FACE = `<rect x="0.5" y="0.5" width="35" height="47" rx="3.8" fill="${IV}" stroke="#dccbb0" stroke-width="0.9"/>`;
  const BACK = `<svg viewBox="0 0 36 48" class="mjp-svg mjp-bks" aria-hidden="true"><rect x="0.5" y="0.5" width="35" height="47" rx="3.8" fill="${JD}" stroke="#0f4434" stroke-width="0.9"/><rect x="3.5" y="3.5" width="29" height="41" rx="2.4" fill="none" stroke="${GD}" stroke-width="1.2" stroke-opacity="0.8"/><rect x="6" y="6" width="24" height="36" rx="1.4" fill="none" stroke="#fffaf0" stroke-width="0.7" stroke-opacity="0.3"/><path d="M18 16L24 24L18 32L12 24Z" fill="none" stroke="${GD}" stroke-width="1.1" stroke-opacity="0.55"/></svg>`;

  // 一至九純 SVG 筆畫（避免精簡字型缺「九」等字，亦確保小尺寸清晰）
  const WAN_NUM = [
    ['M8 13L28 12', 3.2],
    ['M11 8.8L25 8.3M7.5 16.5L28.5 15.8', 2.9],
    ['M10 6.8L26 6.3M11.8 12L24.2 11.7M7.5 17.5L28.5 17', 2.5],
    ['M8.5 6.8H27.5L26 17.8H10ZM15 6.8C15 11 13.5 13 11.6 14.2M20.6 6.8V12.8Q20.6 14 23.8 14', 2.25],
    ['M9.5 6.4L26.5 6M17.2 6.4L14 17.8M10.5 11.9L23 11.3L21.5 17.8M7.5 18L28.5 17.6', 2.2],
    ['M18 4.8V8M8 10.2L28 9.6M14.2 13L9.2 18.2M21.8 13L26.8 18.2', 2.4],
    ['M8.5 11.8L27.5 9.6M16.5 5.4V15.4Q16.5 18 20.6 18H25.4L26.2 15.1', 2.5],
    ['M14.4 7Q12.6 13.5 7.8 18.2M20.4 6.2Q21.6 13.5 28.2 18.2', 2.7],
    ['M16 5.2Q15.2 13.8 8.4 18M9.2 10L23.2 8.8L22 15.2Q21.6 17.8 24.4 17.8H26.8L27.4 15', 2.3],
  ];

  const wan = (r) => {
    const [d, sw] = WAN_NUM[r];
    return (
      `<path d="${d}" fill="none" stroke="${WD}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<text x="18" y="40.5" text-anchor="middle" font-size="21" font-weight="900" fill="${RD}" stroke="${RD}" stroke-width="0.4" stroke-linejoin="round" paint-order="stroke">萬</text>`
    );
  };

  // 筒子：高對比粗幾何同心圓，小至 16px 仍易數清
  const dot = (cx, cy, r, c, mid = IV) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(r * 0.56).toFixed(2)}" fill="none" stroke="${IV}" stroke-width="${Math.max(0.8, r * 0.2).toFixed(2)}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${Math.max(0.8, r * 0.22).toFixed(2)}" fill="${mid}"/>`;

  const pinOne = () =>
    `<circle cx="18" cy="24" r="12.6" fill="${NV}"/>` +
    `<circle cx="18" cy="24" r="10.2" fill="none" stroke="${IV}" stroke-width="1.2"/>` +
    `<circle cx="18" cy="24" r="8.2" fill="none" stroke="${JD}" stroke-width="2.5" stroke-dasharray="3.2 1.1"/>` +
    `<circle cx="18" cy="24" r="4.8" fill="${RD}"/>` +
    `<circle cx="18" cy="24" r="1.8" fill="${IV}"/>`;

  const PIN_POS = [
    null,
    [
      [18, 13.5, 7.2, NV],
      [18, 34.5, 7.2, JD],
    ],
    [
      [9.5, 11.5, 5.8, NV],
      [18, 24, 5.8, RD],
      [26.5, 36.5, 5.8, JD],
    ],
    [
      [10.5, 13.5, 6.2, NV],
      [25.5, 13.5, 6.2, JD],
      [10.5, 34.5, 6.2, JD],
      [25.5, 34.5, 6.2, NV],
    ],
    [
      [9.8, 12.2, 5.1, NV],
      [26.2, 12.2, 5.1, JD],
      [18, 24, 5.2, RD],
      [9.8, 35.8, 5.1, JD],
      [26.2, 35.8, 5.1, NV],
    ],
    [
      [11, 10.4, 5, JD],
      [25, 10.4, 5, JD],
      [11, 24.4, 4.9, RD],
      [25, 24.4, 4.9, RD],
      [11, 36.4, 4.9, RD],
      [25, 36.4, 4.9, RD],
    ],
    [
      [9.8, 9.2, 4.1, JD],
      [18, 13.4, 4.1, JD],
      [26.2, 17.6, 4.1, JD],
      [11.2, 27, 4.5, RD],
      [24.8, 27, 4.5, RD],
      [11.2, 38.2, 4.5, RD],
      [24.8, 38.2, 4.5, RD],
    ],
    [
      [11.2, 8.2, 4.3, NV],
      [24.8, 8.2, 4.3, NV],
      [11.2, 18.7, 4.3, NV],
      [24.8, 18.7, 4.3, NV],
      [11.2, 29.3, 4.3, NV],
      [24.8, 29.3, 4.3, NV],
      [11.2, 39.8, 4.3, NV],
      [24.8, 39.8, 4.3, NV],
    ],
    [
      [8.2, 10.8, 4.4, NV],
      [18, 10.8, 4.4, NV],
      [27.8, 10.8, 4.4, NV],
      [8.2, 24, 4.4, RD],
      [18, 24, 4.4, RD],
      [27.8, 24, 4.4, RD],
      [8.2, 37.2, 4.4, JD],
      [18, 37.2, 4.4, JD],
      [27.8, 37.2, 4.4, JD],
    ],
  ];

  const pin = (r) => (r === 0 ? pinOne() : PIN_POS[r].map((p) => dot(p[0], p[1], p[2], p[3])).join(''));

  // 條子：圓角竹節，一條為原創簡筆麻雀／小鳥
  const stk = (x, y, h, c, w = 4.6) => {
    const mid = y + h / 2;
    return (
      `<rect x="${(x - w / 2).toFixed(1)}" y="${y}" width="${w}" height="${h}" rx="${(w / 2).toFixed(1)}" fill="${c}"/>` +
      `<rect x="${(x - (w + 1) / 2).toFixed(1)}" y="${(mid - 1).toFixed(1)}" width="${(w + 1).toFixed(1)}" height="2" rx="1" fill="${c}"/>` +
      `<path d="M${(x - w * 0.28).toFixed(1)} ${mid.toFixed(1)}H${(x + w * 0.28).toFixed(1)}" stroke="${IV}" stroke-width="0.9" stroke-linecap="round"/>`
    );
  };

  // 斜竹節（八條對稱 M/W 蝶形用）
  const astk = (x1, y1, x2, y2, c, w = 3.6) => {
    const mx = ((x1 + x2) / 2).toFixed(1);
    const my = ((y1 + y2) / 2).toFixed(1);
    return (
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>` +
      `<circle cx="${mx}" cy="${my}" r="1.15" fill="${IV}"/>`
    );
  };

  const birdOne = () =>
    `<path d="M5.5 39.5H30.5" stroke="${JD}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M7.5 39.5Q5 34.5 11 35Q11.5 38.5 7.5 39.5Z" fill="${JL}"/>` +
    `<path d="M16 33V39.5M20.5 32.2V39.5" stroke="${BK}" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M12.5 27.5C6.5 28 4.5 33.5 7 36.5C10.5 36 13.5 33 15 29.5Z" fill="${RD}"/>` +
    `<path d="M12 24.5C7 22 4.5 25 5.8 29C9.2 29.5 12.2 28.5 14 26.5Z" fill="${JD}"/>` +
    `<path d="M12 24.5C11.5 19.2 16 16.5 20.6 17.5C25.5 18.6 27.5 23.6 25.5 29C23.8 33.5 18.5 35.5 14.2 32.8C11.2 30.8 11 27.5 12 24.5Z" fill="${JD}"/>` +
    `<path d="M19.5 21.5C23.5 22.2 24.8 26.2 23 29.8C21.5 32.4 18 33.2 15.8 31.8C17.8 29.5 18.8 25.5 19.5 21.5Z" fill="${IV}"/>` +
    `<path d="M12.5 23.5C15.5 20 19.5 21 20 25.2C18 28.2 14.2 29.5 11.5 27.8Z" fill="${NV}"/>` +
    `<path d="M13 24.2Q16.2 23 18.5 25.5" fill="none" stroke="${GD}" stroke-width="1.3" stroke-linecap="round"/>` +
    `<circle cx="15.8" cy="24.2" r="1.3" fill="${RD}"/>` +
    `<path d="M18.2 8.6C16.2 4.8 11.8 5.2 11 7.8C13.5 8 15.8 9.2 17 10.6Z" fill="${RD}"/>` +
    `<circle cx="11.2" cy="7.5" r="1.4" fill="${GD}"/>` +
    `<circle cx="19.8" cy="13.5" r="5.6" fill="${JD}"/>` +
    `<path d="M24.8 12.2L30.4 13.8L24.6 15.8Z" fill="${GD}"/>` +
    `<path d="M22.2 17.8Q25 19.5 24.2 22.8Q21.8 21.2 20.8 19Z" fill="${RD}"/>` +
    `<circle cx="21.4" cy="12.6" r="1.7" fill="${IV}"/>` +
    `<circle cx="21.8" cy="12.6" r="0.95" fill="${WD}"/>`;

  const sou = (r) => {
    if (r === 0) return birdOne();
    if (r === 1) return stk(18, 6.5, 15.5, JD, 5.2) + stk(18, 26, 15.5, JD, 5.2);
    if (r === 2) return stk(18, 6.5, 15, JD, 5) + stk(11.2, 26, 15.5, JD, 5) + stk(24.8, 26, 15.5, JD, 5);
    if (r === 3) return stk(11.5, 6.5, 15.5, JD, 5) + stk(24.5, 6.5, 15.5, JD, 5) + stk(11.5, 26, 15.5, JD, 5) + stk(24.5, 26, 15.5, JD, 5);
    if (r === 4)
      return (
        stk(9.5, 6.5, 15, JD, 4.6) +
        stk(26.5, 6.5, 15, JD, 4.6) +
        stk(18, 17, 14, RD, 4.6) +
        stk(9.5, 26.5, 15, JD, 4.6) +
        stk(26.5, 26.5, 15, JD, 4.6)
      );
    if (r === 5) return [9.2, 18, 26.8].map((x) => stk(x, 6.5, 15.5, JD, 4.5) + stk(x, 26, 15.5, JD, 4.5)).join('');
    if (r === 6)
      return stk(18, 5, 11.4, RD, 4.4) + [9.2, 18, 26.8].map((x) => stk(x, 19.2, 12.2, JD, 4.4) + stk(x, 33, 11.8, JD, 4.4)).join('');
    if (r === 7)
      return (
        stk(6.6, 6.5, 14.5, JD, 3.8) +
        astk(11.8, 7.8, 16.1, 19.6, JD, 3.4) +
        astk(24.2, 7.8, 19.9, 19.6, JD, 3.4) +
        stk(29.4, 6.5, 14.5, JD, 3.8) +
        stk(6.6, 27, 14.5, JD, 3.8) +
        astk(11.8, 40.2, 16.1, 28.4, JD, 3.4) +
        astk(24.2, 40.2, 19.9, 28.4, JD, 3.4) +
        stk(29.4, 27, 14.5, JD, 3.8)
      );
    return [
      [9, JD],
      [18, RD],
      [27, JD],
    ]
      .map(([x, c]) => stk(x, 5.2, 11.4, c, 4.4) + stk(x, 18.3, 11.4, c, 4.4) + stk(x, 31.4, 11.4, c, 4.4))
      .join('');
  };

  // 字牌：東南西北、中發白（與首頁 .wtl 及 js/icons.js tile() 風格一致）
  const WINDS = ['東', '南', '西', '北'];
  const honor = (r) => {
    if (r < 4)
      return `<text x="18" y="33.5" text-anchor="middle" font-size="27" font-weight="900" fill="${WD}" stroke="${WD}" stroke-width="0.65" stroke-linejoin="round" paint-order="stroke">${WINDS[r]}</text>`;
    if (r === 4)
      return `<text x="18" y="33.8" text-anchor="middle" font-size="28" font-weight="900" fill="${DR}" stroke="${DR}" stroke-width="0.6" stroke-linejoin="round" paint-order="stroke">中</text>`;
    if (r === 5)
      return `<text x="18" y="33.5" text-anchor="middle" font-size="27" font-weight="900" fill="${JD}" stroke="${JD}" stroke-width="0.5" stroke-linejoin="round" paint-order="stroke">發</text>`;
    return (
      `<rect x="5" y="5.5" width="26" height="37" rx="2.5" fill="none" stroke="${NV}" stroke-width="2.6"/>` +
      `<rect x="8.8" y="9.3" width="18.4" height="29.4" rx="1.2" fill="none" stroke="${NV}" stroke-width="1"/>`
    );
  };

  const CACHE = Array.from({ length: 34 }, (_, t) => {
    const inner = t < 9 ? wan(t) : t < 18 ? pin(t - 9) : t < 27 ? sou(t - 18) : honor(t - 27);
    return `<svg viewBox="0 0 36 48" class="mjp-svg" aria-hidden="true">${FACE}${inner}</svg>`;
  });

  const escA = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  globalThis.mjBackSvg = () => BACK;
  globalThis.mjTileSvg = (t) => (t >= 0 && t < 34 ? CACHE[t] : BACK);
  globalThis.mjTileHtml = (t, opts = {}) => {
    const isBack = !(t >= 0 && t < 34);
    const cls = ['mjp-t'];
    if (isBack) cls.push('bk');
    if (opts.drawn) cls.push('drawn');
    if (opts.ghost) cls.push('mjp-gh');
    if (opts.sel) cls.push('sel');
    if (opts.cls) cls.push(opts.cls);
    const custom = opts['aria-label'] || opts.label;
    const label = custom || (isBack ? '牌背' : MJ_NAME(t) + (opts.ghost ? '（鬼牌）' : ''));
    const badge = opts.ghost ? '<em class="mjp-gm">鬼</em>' : '';
    const dataAttr = isBack ? '' : ` data-t="${t}"`;
    return `<span class="${escA(cls.join(' '))}"${dataAttr} role="img" aria-label="${escA(label)}">${isBack ? BACK : CACHE[t]}${badge}</span>`;
  };
})();
