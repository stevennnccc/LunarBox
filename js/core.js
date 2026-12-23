// 計算：結算、骰寶賠付、莊家風險
/* ---------- 純計算 ---------- */
// 最少轉帳次數：先把人分成最多組「組內總和為零」，組內再由欠最多的轉給贏最多的
function settle(t) {
  const ids = t.map((v, i) => i).filter((i) => t[i]),
    n = ids.length,
    N = 1 << n,
    sum = Array(N).fill(0),
    best = Array(N).fill(0),
    from = Array(N).fill(0);
  for (let m = 1; m < N; m++) {
    const b = 31 - Math.clz32(m);
    sum[m] = sum[m ^ (1 << b)] + t[ids[b]];
    for (let i = 0; i < n; i++)
      if ((m >> i) & 1) {
        const p = m ^ (1 << i),
          s = best[p] + (sum[m] === 0 ? 1 : 0);
        if (s > best[m] || !from[m]) {
          best[m] = s;
          from[m] = i + 1;
        }
      }
  }
  const out = [];
  let m = N - 1,
    g = [];
  const flush = () => {
    const a = g.map((i) => [i, t[i]]);
    for (;;) {
      a.sort((x, y) => x[1] - y[1]);
      const lo = a[0],
        hi = a[a.length - 1];
      if (!a.length || !lo[1]) break;
      const v = Math.min(-lo[1], hi[1]);
      out.push([lo[0], hi[0], v]);
      lo[1] += v;
      hi[1] -= v;
    }
    g = [];
  };
  while (m) {
    const i = from[m] - 1;
    g.push(ids[i]);
    m ^= 1 << i;
    if (sum[m] === 0) flush();
  }
  return out;
}
// 賠付規則在 js/pay-rules.js，伺服器也用同一份
const Pay = PayRules(ODDS, SUM);
const { dice: dicePay, fish: fishPay, win, worst } = Pay,
  PAY = { fish: fishPay, dice: dicePay };
window.LB = { settle, dicePay, fishPay, win, worst };

/* ---------- 資料 ---------- */
const COL0 = ['#b3122a', '#17614a', '#1c4fa0', '#8a4a00', '#7a2a86', '#00687a', '#5a4a42', '#a8336b'];
// COL[i] 是畫面上第 i 個人的顏色。房間裡按成員名單排，所以每部手機看到同一個人都是同一種顏色
const COL = [...COL0];
