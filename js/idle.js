// 「輪到你，但一直沒有動作」的提醒，各遊戲共用。在最後幾秒的倒數聲之前，先提醒一次
// 用法：每次更新倒數時叫一次 idleHint(k, left, all, sel)
// 只在自己那一頁叫，否則會打斷其他遊戲的計時
//   k    這一次要做的事，例如 '第幾鋪/第幾步'。不是等自己做就傳 ''；換了 k 就重新計
//   left 還剩多少秒，all 是全部多少秒；不限時就傳 Infinity
//   sel  要閃的東西（CSS 選擇器），例如「輪到你」和主要按鈕
const IdleRules = {
  FREE: 20, // 不限時：多少秒沒動作就提醒
  MOST: 30, // 時限很長時，最多等多少秒
  END: 5, // 最後幾秒有倒數聲，不用再提醒
  wait: (all) => (all > 0 && all < Infinity ? Math.min(IdleRules.MOST, all / 2) : IdleRules.FREE),
  // idle 是最後一次碰畫面到現在，多少秒
  due: (idle, left, all) => idle >= IdleRules.wait(all) && left > IdleRules.END,
};
const idleHint = (() => {
  let key = '',
    at = 0, // 由幾時開始沒有動作
    told = false;
  // 揀數目、滑動畫面、打字都是動作；轉回這個分頁也重新計
  const act = () => (at = Date.now());
  for (const e of ['pointerdown', 'touchmove', 'wheel', 'keydown']) addEventListener(e, act, { capture: true, passive: true });
  document.addEventListener('visibilitychange', act);
  // 只改光暗和外圍的光（跟着字和按鈕的形狀），不移位、不蓋住東西；減少動態效果時只亮一次
  const flash = (e) => {
    const lit = { filter: 'brightness(1.12) drop-shadow(0 0 3px #ffe9a8) drop-shadow(0 0 12px #ffc84a)' };
    e.animate?.([{ filter: 'none' }, lit, { filter: 'none' }], {
      duration: calm() ? 1800 : 700,
      iterations: calm() ? 1 : 3,
      easing: 'ease-in-out',
    });
  };
  return (k, left, all, sel) => {
    if (k !== key) {
      key = k;
      told = false;
      act();
    }
    if (!k || told || !IdleRules.due((Date.now() - at) / 1000, left, all)) return false;
    told = true;
    for (const e of document.querySelectorAll(sel)) if (!e.disabled && e.offsetParent) flash(e);
    snd('hint');
    try {
      if (!S.mute) navigator.vibrate?.(60);
    } catch {}
    return true;
  };
})();
