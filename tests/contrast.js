// 量度文字和底色的對比度，在頁面內執行：const bad = await p.evaluate(require('./contrast'), '#app, dialog')
// 低於 4.5（大字 3）就列出。底色是圖片或漸變、停用的按鈕和純裝飾的圖不計
module.exports = (sel) => {
  const rgb = (c) => {
      const m = c.match(/[\d.]+/g).map(Number);
      if (c.startsWith('color(')) return [...m.slice(0, 3).map((v) => v * 255), m[3] ?? 1];
      return m.length < 4 ? [...m, 1] : m;
    },
    lum = (c) => {
      const [r, g, b] = c.slice(0, 3).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    },
    mix = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])),
    bad = new Set();
  for (const root of document.querySelectorAll(sel))
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
      if (e.closest('svg, :disabled, [aria-hidden=true]')) continue;
      const r = e.getBoundingClientRect(),
        st = getComputedStyle(e);
      if (!r.width || !r.height || st.visibility === 'hidden' || !parseFloat(st.fontSize)) continue;
      const over = []; // 半透明的底色，由上至下
      let q = e,
        bg = null;
      for (; q; q = q.parentElement) {
        const s = getComputedStyle(q);
        if (s.backgroundImage !== 'none') break;
        const c = rgb(s.backgroundColor);
        if (c[3] > 0.99) {
          bg = c.slice(0, 3);
          break;
        }
        if (c[3]) over.push(c);
      }
      if (!bg) continue;
      while (over.length) bg = mix(over.pop(), bg);
      const a = lum(mix(rgb(st.color), bg)),
        b = lum(bg),
        k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
        size = parseFloat(st.fontSize),
        big = size >= 24 || (size >= 18.6 && +st.fontWeight >= 700);
      if (k < (big ? 3 : 4.5)) bad.add(`${k.toFixed(1)} ${e.className || e.tagName}「${e.textContent.trim().slice(0, 14)}」`);
    }
  return [...bad];
};
