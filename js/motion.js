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
    }
    add('.card [aria-pressed="true"], .dock [aria-pressed="true"]', (e) => `on${e.dataset.a}${e.dataset.i}`, 'm-pop');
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
      // 數字自己跳一下就夠，不另外彈出差額：旁邊一定有字，會蓋住
      for (const [k, [v, e]] of N) if (nums.has(k) && nums.get(k) !== v) e.classList.add('m-num');
    page0 = p;
    old = count;
    nums = new Map([...N].map(([k, [v]]) => [k, v]));
    petals(h === 'home');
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
    d.innerHTML = [...Array(12)]
      .map((_, i) => {
        const s = 12 + ((i * 5) % 9);
        return `<i style="--l:${(i * 37 + 4) % 100}%;--z:${10 + ((i * 3) % 7)}px;--s:${s}s;--w:${-((i * 7) % s)}s;--x:${((i * 29) % 90) - 45}px"></i>`;
      })
      .join('');
    document.body.prepend(d);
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
