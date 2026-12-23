// 編輯頁（edit.html）的預覽：用暫存記憶代替 localStorage，不碰這部裝置的存檔和房間
// 只在 edit.html 的 iframe 內、網址有 ?preview 時生效，平時甚麼都不做
if (parent !== window && new URLSearchParams(location.search).has('preview')) {
  const m = new Map([['lunarbox-nointro', '1']]);
  Object.defineProperty(window, 'localStorage', {
    value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) },
  });
}
