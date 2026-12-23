// 控制右邊的預覽：把修改放進遊戲，切換到相關畫面，並找出使用者點了什麼
const NAMES = ['C', 'GC', 'LV', 'LOTS', 'LAIS', 'NEWS', 'EVT', 'BAN', 'FIRE', 'FOOD', 'IT', 'HORSE', 'ODDS', 'SUM', 'EGG0', 'NOTICE'];

let win = null,
  G = null;

// 遊戲的資料和狀態是 iframe 裡的 const 和 let，不在 window 上，要在那邊用 eval 才拿得到
export function attach(frame) {
  win = frame.contentWindow;
  G = win.eval(`({
    data: { ${NAMES.join(', ')} },
    icon: (k) => sv(IC[k] || ''),
    icons: Object.keys(IC),
    maxEggs: EGP.length,
    draw, newBoard, clearBets,
    get S() { return S; },
    get board() { return S.board; },
    get moving() { return !!(anim || drag); },
    press(a) { if (!A[a]({})) draw(); },
    look(all) { zoom = all; pan = [0, 0]; zf[0] = zf[1] = 1; },
  })`);
  G.S.mute = true;
}
export const ready = () => !!G;
export const icon = (k) => (G ? G.icon(k) : '');
export const icons = () => (G ? G.icons : []);
export const maxEggs = () => (G ? G.maxEggs : 6);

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

let theme = 'light';
export function push(data) {
  if (!G) return;
  for (const k of NAMES) if (data[k]) sync(G.data[k], data[k]);
  G.S.eggs = data.EGG0.map((e) => ({ ...e }));
  const root = win.document.documentElement;
  root.dataset.theme = theme;
  for (const [k, v] of Object.entries(data.THEME)) {
    const [, name, n] = /^(.+?)(\d+)$/.exec(k);
    if (+n === (theme === 'dark' && name + 1 in data.THEME ? 1 : 0)) root.style.setProperty('--' + name, v);
  }
  redraw();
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

// 每種內容最適合在哪個畫面看
const SCENE = {
  place(i) {
    board({ view: +i });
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
    board({ news: +i, fx: x, own, hist: [{ r: 2, n: +i, d: G.S.names.map(() => '') }] });
    G.look(1);
  },
  item: () => board({ ph: 'shop' }),
  horse: () => board({ ph: 'race', race: { f: -1, v: 100, o: G.S.names.map(() => -1), r: null } }),
  level() {
    const c = G.data.C.findIndex((x) => x[1] === 'p');
    board({ view: c, own: { [c]: [0, 1, 0] } });
    G.look(0);
  },
  odds() {
    G.S.buy[0] ??= G.S.chips[0] = 1000;
    go('dice');
  },
  egg() {
    G.S.board = null;
    G.S.ego = 1;
    go('board');
  },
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
  if (k !== 'theme') theme = 'light';
  SCENE[k](i);
  push(data);
  const target = { item: '.shop', horse: '.trk', egg: '.egf', notice: '#notice', odds: '.felt' }[k];
  if (target) win.document.querySelector(target)?.scrollIntoView({ block: 'center' });
  else win.scrollTo(0, 0);
}
// 剛拖動完地圖就不當作點選
export const moved = () => !!G?.moving;
export const camera = (a) => G?.press(a);
export const forget = () => (now = '');

// 點了遊戲畫面的哪一樣？回傳 { tab, focus }，focus 是左邊欄位的位置
export function pick(el) {
  if (!el.closest || !G) return null;
  const at = (q) => el.closest(q),
    B = win.location.hash === '#board' ? G.board : null,
    i = (e) => e.dataset.i;
  let e;
  if (B && (e = at('.crd'))) {
    if (B.ph === 'card')
      return { tab: B.card[0] === 'c' ? 'LOTS' : 'LAIS', focus: `${B.card[0] === 'c' ? 'LOTS' : 'LAIS'}.${B.card[1]}.1` };
    if (B.ph === 'news') return { tab: 'news', focus: `NEWS.${B.news}.0` };
    if (['buy', 'land'].includes(B.ph)) return { tab: 'map', focus: `C.${B.pos[0]}.0` };
    if (B.ph === 'auc') return { tab: 'map', focus: `C.${B.auc.c}.0` };
  }
  if ((e = at('[data-a=ev],.ban'))) return B ? { tab: 'news', focus: `NEWS.${B.hist?.[+(i(e) || 0)]?.n ?? B.news}.0` } : null;
  if ((e = at('[data-a=egg],.egf,[data-a=ego]')))
    return { tab: 'egg', focus: `EGG0.${i(e) || el.closest('.egr')?.querySelector('[data-eg]')?.dataset.eg || 0}.n` };
  if ((e = at('[data-a=cell]'))) return { tab: 'map', focus: `C.${i(e)}.0` };
  if (at('.deed,.rt') && B?.view >= 0) return { tab: 'map', focus: `C.${B.view}.0` };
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
  if (at('#notice')) return { tab: 'notice', focus: `NOTICE.${Math.max(0, [...(at('ul')?.children || [])].indexOf(at('li')))}` };
  return null;
}
