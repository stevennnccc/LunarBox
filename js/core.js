// 計算：骰寶賠付、莊家風險
/* ---------- 純計算 ---------- */
const { settle } = DueRules; // 結算在 js/due-rules.js，伺服器也用同一份
// 賠付規則在 js/pay-rules.js，伺服器也用同一份
const Pay = PayRules(ODDS, SUM);
const { dice: dicePay, fish: fishPay, win, worst } = Pay,
  PAY = { fish: fishPay, dice: dicePay };
window.LB = { settle, dicePay, fishPay, win, worst };

/* ---------- 資料 ---------- */
const COL0 = ['#b3122a', '#17614a', '#1c4fa0', '#8a4a00', '#7a2a86', '#00687a', '#5a4a42', '#a8336b'];
// COL[i] 是畫面上第 i 個人的顏色。房間裡按成員名單排，所以每部手機看到同一個人都是同一種顏色
const COL = [...COL0];
