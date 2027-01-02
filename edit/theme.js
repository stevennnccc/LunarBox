// 編輯頁的深色模式：在畫面出現之前先套用，不會閃一下白色。auto 是跟裝置
const THEME_KEY = 'lunarbox-edit-theme',
  THEME_NAMES = { auto: '跟裝置', dark: '開', light: '關' };
function editTheme(next) {
  let k = '';
  try {
    if (next) localStorage.setItem(THEME_KEY, next);
    k = next || localStorage.getItem(THEME_KEY);
  } catch {
    k = next;
  }
  if (!Object.prototype.hasOwnProperty.call(THEME_NAMES, k || '')) k = 'auto';
  if (k === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = k;
  return k;
}
editTheme();
