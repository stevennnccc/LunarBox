// 遊戲狀態和小工具，存在瀏覽器 localStorage
const FACE = ['魚', '蝦', '蟹', '雞', '葫蘆', '金錢'];
const FRESH = () => ({
  names: ['我', '阿明', '小美', '志豪'],
  av: [0, 1, 2, 3],
  jav: -1,
  fp: -1,
  code: '8168',
  me: '',
  tx: [
    { f: [1, 2, 3], t: 0, v: 100, at: Date.now() - 94 * 6e4 },
    { f: [0], t: 1, v: 300, at: Date.now() - 81 * 6e4 },
    { f: [2], t: 1, v: 200, at: Date.now() - 63 * 6e4 },
    { f: [3], t: 2, v: 150, at: Date.now() - 47 * 6e4 },
    { f: [0], t: 3, v: 100, at: Date.now() - 28 * 6e4 },
    { f: [2], t: 3, v: 100, at: Date.now() - 9 * 6e4 },
  ],
  mute: false,
  bgm: null,
  vol: { bgm: 50, sfx: 70, say: 80 },
  say: true,
  seen: {},
  eggs: [],
  zoo: -1,
  day: 'auto',
  sec: 60,
  theme: 'auto',
  lang: 'yue', // 介面文字：yue 粵語、cmn 國語，見 js/lang.js
  from: 0,
  to: -1,
  amt: '',
  zm: 0, // 正在記自摸
  vs: null, // 自摸各人金額不同：{ 玩家: 金額 }
  dup: 0, // 提示過剛才已經記了自摸
  gone: null,
  msg: '',
  mj: null, // 麻將的場風和風位，格式見 js/mj-rules.js
  buy: [null, 2000, 300, 800],
  chips: [0, 2000, 300, 800],
  bank: 1,
  bamt: '',
  adding: 0,
  pick: 0,
  chip: 10,
  den: [10, 20, 50, 100],
  cap: 500,
  bsec: 30, // 測試模式的下注限時。真人房間用 room.tb.sec
  cmb: [1, 2, 2],
  fish: { b: {}, st: [], o: null, r: [1, 4, 2], w: [], done: 0, last: null, msg: '' },
  dice: {
    b: {},
    st: [],
    o: null,
    r: [3, 5, 6],
    w: [],
    done: 0,
    last: null,
    msg: '',
    hist: [],
  },
  board: null,
  liar: null, // 測試模式的大話骰 {lr, sec}，格式見 js/liar-rules.js
  spy: null, // 測試模式的誰是臥底 {sp, sec, said}，格式見 js/spy-rules.js
  poker: null, // 測試模式的德州撲克 {pk, sec}，格式見 js/poker-rules.js
  mjplay: null, // 測試模式的直接打麻雀 {mp, sec}，格式見 js/mj-play-rules.js
  mjm: 'book', // 麻雀頁模式：book 記帳開枱（預設）、play 直接打牌
  mpv: true, // 直接打牌報牌語音（獨立於開場介紹）
  mp2r: true, // 手機直屏直接打牌預設兩排大牌（可切換單排）
  due: null, // 測試模式的總結算，格式見 js/due-rules.js
  lk: null, // 測試模式的今晚財神，格式見 js/luck-rules.js
});
const KEY = 'lunarbox-proto-1';
let S;
const R = (n) => {
  const m = 2 ** 32 - (2 ** 32 % n),
    a = new Uint32Array(1);
  do crypto.getRandomValues(a);
  while (a[0] >= m);
  return a[0] % n;
};
const { zh } = MjRules;
const E = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
// 自己加逗號：第一次用 toLocaleString 要載入語言資料，慢的手機會停約 0.1 秒
const f = (n) => ((v) => (Number.isSafeInteger(v) ? String(v).replace(/\B(?=(\d{3})+$)/g, ',') : v.toLocaleString('en-US')))(Math.abs(n)),
  sg = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + f(n),
  cl = (n) => (n > 0 ? 'win' : n < 0 ? 'lose' : '');
const av = (i) => `<span class="av" style="border-color:${COL[i]}" aria-hidden="true">${avp(S.av[i])}</span>`;
const tots = () => {
  const t = S.names.map(() => 0);
  for (const x of S.tx)
    x.f.forEach((p, i) => {
      const v = x.vs ? x.vs[i] : x.v;
      t[p] -= v;
      t[x.t] += v;
    });
  return t;
};
const who = (x) => x.f.map((i) => S.names[i]).join('、');
// 彈窗共用建立與關閉：onPick 傳入後，點背景或符合 sel 的按鈕會關閉並回傳 data-v
const openPop = (id, label, html = '', { cls = 'pop', onPick, sel = '[data-v]', onClose, openOnly, show = true } = {}) => {
  if (document.querySelector(openOnly ? 'dialog[open]' : 'dialog')) return null;
  const e = document.createElement('dialog');
  e.id = id;
  if (cls) e.className = cls;
  e.setAttribute('aria-label', label);
  if (html) e.innerHTML = html;
  if (onPick)
    e.addEventListener('click', (v) => {
      const hit = v.target.closest(sel);
      if (v.target !== e && !hit) return;
      e.close();
      onPick(hit?.dataset.v);
    });
  e.addEventListener('close', () => {
    e.remove();
    onClose?.();
  });
  document.body.append(e);
  if (show) e.showModal();
  return e;
};
