// 控制右邊的預覽：把修改放進遊戲，切換到相關畫面，並找出使用者點了什麼
const NAMES = [
  'C',
  'MORE',
  'EXTRA',
  'GC',
  'LV',
  'LOTS',
  'LAIS',
  'NEWS',
  'EVT',
  'BAN',
  'FIRE',
  'FOOD',
  'IT',
  'HORSE',
  'LNY',
  'ZOO',
  'FDAY',
  'NOBROOM',
  'BILLSAY',
  'GIFT',
  'ODDS',
  'SUM',
  'MONEY',
  'RENT',
  'RIDE',
  'FINAL',
  'FINBONUS',
  'EGG0',
  'NOTICE',
  'WORDS',
];

let win = null,
  G = null;

// 遊戲的資料和狀態是 iframe 裡的 const 和 let，不在 window 上，要在那邊用 eval 才拿得到
export function attach(frame) {
  win = frame.contentWindow;
  G = win.eval(`({
    data: { ${NAMES.join(', ')} },
    icon: (k) => sv(IC[k] || ''),
    icons: Object.keys(IC),
    newSpy: () => ({ sp: SpyRules.fresh(), sec: SpyRules.hidden(), said: {} }),
    draw, newBoard, clearBets, today,
    get S() { return S; },
    get board() { return S.board; },
    get moving() { return !!(anim || drag); },
    still: eggStill,
    press(a) { if (!A[a]({})) draw(); },
    look(all) { camReset(); zoom = pref = all ? 1 : 0; },
  })`);
  G.S.mute = true;
  G.S.fish.open = G.S.dice.open = G.S.bank; // 直接見到可以下注的枱
  G.S.bgm = false;
}
export const ready = () => !!G;
export const icon = (k) => (G ? G.icon(k) : '');
export const icons = () => (G ? G.icons : []);

// 遊戲用 const 宣告資料，不能換成新的，所以逐項改原來的陣列和物件
function sync(to, from) {
  for (const k of Object.keys(to)) if (!(k in from)) delete to[k];
  if (Array.isArray(to)) to.length = from.length;
  for (const k of Object.keys(from)) {
    const v = from[k];
    if (v && typeof v === 'object') {
      if (!to[k] || typeof to[k] !== 'object' || Array.isArray(to[k]) !== Array.isArray(v)) to[k] = Array.isArray(v) ? [] : {};
      sync(to[k], v);
    } else to[k] = v;
  }
}

// base 是編輯頁自己的深淺，theme 是現在預覽的深淺（「顏色」分頁會指定）
let base = 'light',
  theme = 'light';
export function shade(k, data) {
  if (theme === base) theme = k;
  base = k;
  if (data) push(data);
}
export function push(data) {
  if (!G) return;
  for (const k of NAMES) if (data[k]) sync(G.data[k], data[k]);
  if (now.startsWith('egg:')) egg(now.slice(4));
  if (now.startsWith('words:')) words(now.slice(6));
  const root = win.document.documentElement;
  root.dataset.theme = theme;
  for (const [k, v] of Object.entries(data.THEME)) {
    const [, name, n] = /^(.+?)(\d+)$/.exec(k);
    if (+n === (theme === 'dark' && name + 1 in data.THEME ? 1 : 0)) root.style.setProperty('--' + name, v);
  }
  settle();
  redraw();
}
// 預覽中的卡片可能剛被刪除，或者換了效果
function settle() {
  const B = G.board,
    D = G.data;
  if (B?.ph === 'card') B.card[1] = Math.min(B.card[1], (B.card[0] === 'c' ? D.LOTS : D.LAIS).length - 1);
  if (B?.ph === 'bill' && B.bill.s > 1 && B.bill.w >= 0) {
    B.bill.t = Math.min(B.bill.t, D.BILLSAY.length - 1);
    B.bill.g = Math.min(B.bill.g, D.GIFT.length - 1);
    B.bill.it = D.GIFT[B.bill.g][2].item ? 0 : -1;
  }
}
function redraw() {
  // 不要把打字的游標由左邊搶過來
  win.document.activeElement?.blur();
  if (!G.moving) G.draw();
}
const go = (h) => {
  if (win.location.hash !== '#' + h) win.history.replaceState(null, '', '#' + h);
};
const board = (o) => {
  const B = (G.S.board = Object.assign(G.newBoard(), { ph: 'roll', round: 2, who: -1 }, o));
  go('board');
  return B;
};

const setup = () => {
  G.S.board = null;
  go('board');
};
// 範本：當作有人剛剛搵到，直接顯示打開後的樣子
function egg(i) {
  const { n, ...t } = G.data.EGG0[Math.min(+i, G.data.EGG0.length - 1)];
  board({ egg: { id: 'preview-' + i, by: 0, c: 6, f: 1, r: 0, ...t }, eggs: [] });
  G.still('preview-' + i);
}
// 誰是臥底：當作剛剛玩完一局，兩個詞都看得到
function words(i) {
  const w = [...G.data.WORDS[Math.min(+i, G.data.WORDS.length - 1)]],
    ids = G.S.names.map((_, k) => k + 1);
  G.S.spy = G.newSpy();
  Object.assign(G.S.spy.sp, {
    ...{ p: ids, in: ids, live: [1, 2, 4], ph: 'end', n: 1, t: 1, r: 1, k: 1, out: [{ id: 3, spy: 1 }], wins: { 1: 1, 2: 1, 4: 1 } },
    ...{ last: { v: { 1: 3, 2: 3, 3: 1, 4: 3 }, who: 3, tie: [] }, res: { win: 'civ', w, s: [3] } },
  });
  go('spy');
}
const bill = (t, g) => board({ ph: 'bill', bill: { v: 120, won: 0, s: 2, w: 0, t, g, it: -1 } });

// 每種內容最適合在哪個畫面看
const SCENE = {
  place(i) {
    board({ view: +i, big: +(+i > 39) + +(+i > 47) });
    G.look(0);
  },
  map() {
    board({});
    G.look(1);
  },
  LOTS: (i) => board({ ph: 'card', card: ['c', +i] }),
  LAIS: (i) => board({ ph: 'card', card: ['g', +i] }),
  news(i) {
    const x = G.data.NEWS[i][2],
      own = {};
    // 派幾間舖，讓租金和標示有變化可以看
    for (const [n, c] of Object.keys(G.data.C)
      .filter((c) => G.data.C[c][1] === 'p')
      .entries())
      if (n % 2) own[c] = [n % 4, n % 3, 0];
    board({ news: +i, fx: x, low: [0, 0, 1, 1], own, hist: [{ r: 2, n: +i, d: G.S.names.map(() => '') }] });
    G.look(1);
  },
  fday(k) {
    setup();
    G.S.day = k;
  },
  zoo(i) {
    setup();
    G.S.zoo = +i;
  },
  broom() {
    const i = G.data.LAIS.findIndex((x) => x[2].broom);
    board(i < 0 ? {} : { ph: 'card', card: ['g', i], day: 'd1' });
  },
  say: (i) => bill(+i, 0),
  gift: (i) => bill(0, +i),
  item: () => board({ ph: 'shop', goods: G.data.IT.map((_, k) => k) }),
  horse: () => board({ ph: 'race', race: { f: -1, v: 100, o: G.S.names.map(() => -1), r: null } }),
  level() {
    const c = G.data.C.findIndex((x) => x[1] === 'p');
    board({ view: c, own: { [c]: [0, 1, 0] } });
    G.look(0);
  },
  rent() {
    const c = G.data.C.findIndex((x) => x[1] === 'p');
    board({ view: c, own: { [c]: [0, 2, 0] } });
    G.look(0);
  },
  ride() {
    const c = G.data.C.findIndex((x) => x[1] === 't');
    board({ view: c });
    G.look(0);
  },
  start() {
    board({ view: 0 });
    G.look(0);
  },
  final(i) {
    const F = G.data.FINAL[i],
      n = G.data.NEWS.length + +i;
    board({ ph: 'news', max: 15, round: 16 - F[5].long, news: n, fx: F[2], hist: [{ r: 16 - F[5].long, n, d: G.S.names.map(() => '') }] });
  },
  odds() {
    G.S.buy[0] ??= G.S.chips[0] = 1000;
    go('dice');
  },
  egg: (i) => egg(i),
  words: (i) => words(i),
  notice: () => go('rules'),
  theme: (k) => {
    theme = k;
    go('home');
  },
};
let now = '';
export function show(scene, data) {
  if (!G || scene === now) return;
  now = scene;
  const [k, i] = scene.split(':');
  win.document.querySelectorAll('dialog').forEach((d) => d.close());
  if (k !== 'theme') theme = base;
  G.S.zoo = -1;
  G.S.day = 'auto';
  SCENE[k](i);
  push(data);
  const target = { fday: '.fday', zoo: '.zoo', item: '.shop', horse: '.trk', notice: '#notice', odds: '.felt', words: '.sy2' }[k];
  if (target) win.document.querySelector(target)?.scrollIntoView({ block: 'center' });
  else win.scrollTo(0, 0);
}
// 剛拖動完地圖就不當作點選
export const moved = () => !!G?.moving;
export const camera = (a) => G?.press(a);
export const forget = () => (now = '');

// 遊戲的格子編號，40 起是大地圖多出的格
const cellAt = (c) => (c > 47 ? `EXTRA.${c - 48}.0` : c > 39 ? `MORE.${c - 40}.0` : `C.${c}.0`);
// 大事編號之中，終局大事接在 NEWS 後面
const newsAt = (n) => {
  const k = n - G.data.NEWS.length;
  return k < 0 ? { tab: 'news', focus: `NEWS.${n}.0` } : { tab: 'money', focus: `FINAL.${k}.0` };
};
// 點了遊戲畫面的哪一樣？回傳 { tab, focus }，focus 是左邊欄位的位置
export function pick(el) {
  if (!el.closest || !G) return null;
  const at = (q) => el.closest(q),
    B = win.location.hash === '#board' ? G.board : null,
    i = (e) => e.dataset.i;
  let e;
  if (at('.fday')) return { tab: 'fest', focus: `FDAY.${B?.day || G.today()}.w` };
  if ((e = at('[data-a=day]')) && i(e) !== 'auto') return { tab: 'fest', focus: `FDAY.${i(e)}.w` };
  if ((e = at('[data-a=zoo]'))) return { tab: 'fest', focus: `ZOO.${i(e)}.1` };
  if (B?.ph === 'pick' && at('.zt') && el.closest('.zt').previousElementSibling?.querySelector('[data-a=zoo]') && G.S.zoo >= 0)
    return { tab: 'fest', focus: `ZOO.${G.S.zoo}.2` };
  if (B && (e = at('.crd'))) {
    if (B.egg) return { tab: 'egg', focus: `EGG0.${B.egg.id.split('-')[1]}.w` };
    if (B.ph === 'bill' && B.bill.w >= 0) return { tab: 'fest', focus: at('.gf') ? `GIFT.${B.bill.g}.0` : `BILLSAY.${B.bill.t}` };
    if (B.ph === 'card' && B.day === 'd1' && B.card[0] === 'g' && G.data.LAIS[B.card[1]][2].broom)
      return { tab: 'fest', focus: 'NOBROOM.1' };
    if (B.ph === 'card')
      return { tab: B.card[0] === 'c' ? 'LOTS' : 'LAIS', focus: `${B.card[0] === 'c' ? 'LOTS' : 'LAIS'}.${B.card[1]}.1` };
    if (B.ph === 'news') return newsAt(B.news);
    if (['buy', 'land'].includes(B.ph)) return { tab: 'map', focus: cellAt(B.pos[0]) };
    if (B.ph === 'auc') return { tab: 'map', focus: cellAt(B.auc.c) };
  }
  if ((e = at('[data-a=ev],.ban'))) return B ? newsAt(B.hist?.[+(i(e) || 0)]?.n ?? B.news) : null;
  if (at('.egf')) return { tab: 'egg', focus: 'EGG0.0.w' };
  if ((e = at('[data-a=cell]'))) return { tab: 'map', focus: cellAt(+i(e)) };
  if (at('.deed,.rt') && B?.view >= 0) return { tab: 'map', focus: cellAt(B.view) };
  if ((e = at('[data-a=shop]')) && +i(e) >= 0) return { tab: 'more', focus: `IT.${i(e)}.0` };
  if (B?.race && (e = at('[data-a=cface]'))) return { tab: 'more', focus: `HORSE.${i(e)}.0` };
  if ((e = at('.felt [data-a=put]'))) {
    const k = i(e),
      n = +k.slice(1);
    if (k[0] === 's' && n) return { tab: 'odds', focus: `SUM.${n > 8 && n < 13 ? 9 : Math.min(n, 21 - n)}` };
    if (k[0] === 'n') return null;
    const c = new Set(k.slice(1)).size === 3 ? '三粒不同' : '對子加一粒',
      o =
        { all: '全圍' }[k] ||
        (/^(big|small|odd|even)$/.test(k) ? '大小單雙' : { t: '指定圍骰', d: '對子', l: '長牌', q: '四選三', c }[k[0]]);
    return o ? { tab: 'odds', focus: `ODDS.${o}` } : null;
  }
  if (at('.sy2 > div')) return { tab: 'words', focus: `WORDS.${now.slice(6)}.${+!!at('.spy')}` };
  if (at('#notice')) return { tab: 'notice', focus: `NOTICE.${Math.max(0, [...(at('ul')?.children || [])].indexOf(at('li')))}` };
  return null;
}
