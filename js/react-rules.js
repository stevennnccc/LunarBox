// 即時表情的規則：有幾多款、隔多久可以再按。純計算，手機和伺服器共用
(() => {
  const KINDS = 6, // js/react.js 的 RX 有幾多款
    GAP = 2000, // 兩次之間最少隔多久，毫秒
    SPAN = 20000, // 這段時間內
    MOST = 5; // 最多按幾多次
  // L 是這個人最近按的時間（舊的在前）。回傳還要等多少毫秒，0 是可以按
  // slack：伺服器放寬一點，因為網絡快慢會令兩次的距離變短
  const wait = (L, now, slack = 0) => {
    const last = L[L.length - 1],
      old = L[L.length - MOST];
    return Math.max(0, last ? last + GAP - slack - now : 0, old ? old + SPAN - slack - now : 0);
  };
  globalThis.ReactRules = { KINDS, MOST, wait, ok: (k) => Number.isInteger(k) && k >= 0 && k < KINDS };
})();
