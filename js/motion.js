// 動畫：每次重畫之後，比較前後兩個畫面，只讓新出現或有變的東西動
// 不用改 draw()，也不用在按鈕動作裡呼叫。樣式在 css/motion.css
const afterDraw = []; // 其他檔案可以加入函數，每次重畫後執行
(() => {
  const DEPTH = { home: 0, settle: 2, tally: 2 },
    ENTER = 750, // 換頁動畫全長，毫秒
    PART = '.card > *, .dock > *, .set, .net',
    ZONE = '.who > button, .tot > div, .cash > .row, .mny, .ply > button';
  let page0 = null,
    since = 0,
    old = new Map(),
    nums = new Map();

  const text = (e) => e.textContent.replace(/\s+/g, ''),
    firstText = (e) => {
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) if (w.currentNode.data.trim()) return w.currentNode.data.trim();
      return '';
    };

  // 每樣可以動的東西給一個名字。上一個畫面沒有這個名字，就是新出現
  function parts() {
    const L = [],
      add = (sel, name, cls) => app.querySelectorAll(sel).forEach((e) => L.push([name(e), e, cls]));
    if (!app.classList.contains('wide')) {
      add(PART, (e) => `${e.tagName}.${e.classList[0] || ''}#${e.id}/${e.dataset.a || ''}`, 'm-in');
      add('.rd', (e) => 'rd' + text(e.querySelector('.x')).replace(/(等待送出|\d+月\d+日).*/, ''), 'm-row');
      add('.ps > div', (e) => 'ps' + firstText(e), 'm-pop');
      add('.mine', (e) => 'mine' + e.parentElement.dataset.i + text(e), 'm-pop');
      add('.hit', (e) => 'hit' + e.dataset.i, 'm-pop');
      add('.res', (e) => 'res' + text(e), 'm-pop');
      add('.mjk b', (e) => 'mjk' + text(e), 'm-pop');
    }
    add('.card [aria-pressed="true"], .dock [aria-pressed="true"]', (e) => `on${e.dataset.a}${e.dataset.i}`, 'm-pop');
    add('.dtabs button[aria-selected="true"]', (e) => `dt${e.dataset.i}`, 'm-pop');
    add('.gobar', () => 'gobar', 'm-in');
    return L;
  }
  function figures() {
    const m = new Map();
    app.querySelectorAll(ZONE).forEach((z) => {
      const who = z.parentElement.className + (z.dataset.i ?? firstText(z));
      z.querySelectorAll('.num').forEach((e, i) => m.set(who + i, [text(e), e]));
    });
    return m;
  }

  function run() {
    // 還在檢查連線，未是真正的畫面：等內容出來才播進場動畫
    if (NET.boot) {
      page0 = null;
      return;
    }
    const h = cur(),
      p = h + (app.classList.contains('wide') ? '+' : ''),
      now = performance.now(),
      moved = p !== page0,
      L = parts(),
      count = new Map(),
      N = figures();
    if (moved) {
      app.dataset.go = page0 !== null && (DEPTH[h] ?? 1) < (DEPTH[page0.replace('+', '')] ?? 1) ? 'back' : 'in';
      since = now;
    } else if (now - since > ENTER) delete app.dataset.go;
    app.style.setProperty('--t', `${Math.round(since - now)}ms`);
    for (const [k, e, cls] of L) {
      const n = (count.get(k) || 0) + 1;
      count.set(k, n);
      if (!moved && n > (old.get(k) || 0)) e.classList.add(cls);
    }
    if (!moved)
      // 數字自己滾動跳一下就夠（參考 NumberFlow 方向感），不另外彈出差額：旁邊一定有字，會蓋住
      for (const [k, [v, e]] of N) {
        if (nums.has(k) && nums.get(k) !== v) {
          const pv = parseFloat(nums.get(k).replace(/,/g, '').replace('−', '-')),
            nv = parseFloat(v.replace(/,/g, '').replace('−', '-'));
          e.classList.add('m-num');
          if (!Number.isNaN(pv) && !Number.isNaN(nv) && pv !== nv) e.classList.add(nv > pv ? 'up' : 'dn');
        }
      }
    page0 = p;
    old = count;
    nums = new Map([...N].map(([k, [v]]) => [k, v]));
    petals(h === 'home');
    lid(h);
    for (const f of afterDraw) f(h);
  }

  // 只在首頁飄，離開就拿走；很舊的手機和編輯頁的預覽不飄
  const weak = (navigator.hardwareConcurrency || 4) < 3 || (navigator.deviceMemory || 4) < 2 || parent !== window;
  function petals(on) {
    const e = document.getElementById('fall');
    if (!on || weak || calm()) return e?.remove();
    if (e) return;
    const d = document.createElement('div');
    d.id = 'fall';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = [...Array(7)]
      .map((_, i) => {
        const s = 12 + ((i * 5) % 9);
        return `<i style="--l:${(i * 37 + 4) % 100}%;--z:${10 + ((i * 3) % 7)}px;--s:${s}s;--w:${-((i * 7) % s)}s;--x:${((i * 29) % 90) - 45}px"></i>`;
      })
      .join('');
    document.body.prepend(d);
  }

  // 打開網站、第一眼就是首頁時，掀起糖果盒的蓋。只播一次：返回首頁和重新整理都不再播
  // 蓋放在 #app 外面，重畫不會換走它。第一次來的人會先見到介紹，關了介紹才開蓋
  const OPEN = 1350, // 開蓋全長，毫秒。和 css/motion.css 的 lid-off、lid-spin、lid-flip 一致
    LIDDED = 'lunarbox-lid',
    LIDWAY = 'lunarbox-lidway', // 上一次用哪一款開法
    root = document.documentElement;
  let shut = !calm() && !NOI && parent === window && !new URLSearchParams(location.search).has('r'),
    cover = null,
    opened = 0; // 幾時開始掀起
  try {
    if (sessionStorage.getItem(LIDDED)) shut = false;
  } catch {}
  function lid(h) {
    if (cover) {
      if (h !== 'home') lidEnd();
      else if (opened) lidTime();
      return;
    }
    if (!shut) return;
    shut = false; // 第一眼是其他頁，之後去首頁也不播
    try {
      sessionStorage.setItem(LIDDED, 1);
    } catch {}
    if (h !== 'home') return;
    cover = document.createElement('div');
    cover.id = 'lid';
    // 三款開法，和上一次不同
    let was = -1;
    try {
      was = +(localStorage.getItem(LIDWAY) ?? -1);
    } catch {}
    const way = [0, 1, 2].filter((x) => x !== was)[Math.floor(Math.random() * (was < 0 ? 3 : 2))];
    try {
      localStorage.setItem(LIDWAY, way);
    } catch {}
    cover.className = 'way' + way;
    cover.setAttribute('aria-hidden', 'true');
    cover.innerHTML = `<div><i class="lsh"></i>${
      weak
        ? ''
        : ['#e0b43c', '#ff9d92', '#7fd6b4', '#e0b43c', '#ffdcd8', '#ff9d92', '#e0b43c', '#7fd6b4']
            .map((c, i) => `<i class="swt" style="--a:${i * 45 + 22}deg">${SWEET(c)}</i>`)
            .join('')
    }<div class="lcv">${LID()}</div></div>`;
    document.body.append(cover);
    // 任何一下點按或按鍵都即刻完成。點蓋以外的按鈕，按鈕照常有反應
    document.addEventListener('click', lidSkip, true);
    document.addEventListener('keydown', lidSkip, true);
    lidPlace();
  }
  const lidTime = () => app.style.setProperty('--lt', `${Math.round(opened - performance.now())}ms`);
  // 跟住圓盤的位置：字體載入、出現提示或捲動時，蓋不會移位
  function lidPlace() {
    if (!cover) return;
    const r = app.querySelector('.box')?.getBoundingClientRect(),
      e = cover.firstElementChild;
    if (!r) return lidEnd();
    const at = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    if (cover.at !== at) e.style.cssText = cover.at = at;
    if (!opened && !document.querySelector('dialog')) {
      opened = performance.now();
      lidTime();
      root.classList.add('lidgo');
    }
    if (opened && performance.now() - opened > OPEN) return lidEnd();
    requestAnimationFrame(lidPlace);
  }
  const lidSkip = () => opened && lidEnd(); // 未開始即是還在看介紹，那一下是按介紹的
  function lidEnd() {
    cover?.remove();
    cover = null;
    delete app.dataset.go; // 格子已經出現過，不要再彈一次
    root.classList.remove('lidgo');
    document.removeEventListener('click', lidSkip, true);
    document.removeEventListener('keydown', lidSkip, true);
  }

  new MutationObserver(run).observe(app, { childList: true });
  run();
})();

/* ---------- 手指按下 ---------- */
document.addEventListener('touchstart', () => {}, { passive: true }); // iPhone 要有這一句，按下的樣式才會出現
// 用鍵盤時才顯示焦點框，手指和滑鼠點按不用
const keys = (on) => document.documentElement.classList.toggle('keys', on);
addEventListener('keydown', (e) => /^(Tab|Arrow)/.test(e.key) && keys(true), true);
addEventListener('pointerdown', () => keys(false), true);
// 長按不要拉起圖片、連結，也不要彈出選單（樣式見 css/style.css）。QR code 和輸入欄照常；滑鼠右鍵不受影響
const HOLD = '.qrs, input, textarea, select, .code';
for (const t of ['dragstart', 'contextmenu'])
  document.addEventListener(t, (e) => {
    if (e.target.closest?.(HOLD) || (t === 'contextmenu' && e.pointerType === 'mouse')) return;
    e.preventDefault();
  });
// 複製房號／傳連結時微彈一下（參考 Magic UI micro-interactions）
document.addEventListener('click', (e) => {
  const b = !calm() && e.target.closest?.('[data-a="copycode"], [data-a="share"]');
  if (!b || b.disabled) return;
  b.classList.remove('m-copy');
  void b.offsetWidth;
  b.classList.add('m-copy');
});
