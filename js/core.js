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
// 骰寶賠率：按澳門第 57/2004 號批示。回傳淨賺倍數，輸是 -1
function dicePay(k, r) {
  const s = r[0] + r[1] + r[2],
    c = (n) => r.filter((x) => x === n).length,
    tri = r[0] === r[1] && r[1] === r[2],
    t = (ok, m) => (ok ? m : -1);
  if (k === 'big') return t(!tri && s > 10, ODDS.大小單雙);
  if (k === 'small') return t(!tri && s < 11, ODDS.大小單雙);
  if (k === 'odd') return t(!tri && s % 2, ODDS.大小單雙);
  if (k === 'even') return t(!tri && s % 2 === 0, ODDS.大小單雙);
  if (k === 'all') return t(tri, ODDS.全圍);
  const v = k.slice(1),
    a = [...v].map(Number);
  if (k[0] === 't') return t(tri && r[0] === a[0], ODDS.指定圍骰);
  if (k[0] === 'd') return t(c(a[0]) > 1, ODDS.對子);
  if (k[0] === 's') return t(s === +v, SUM[v]);
  if (k[0] === 'l') return t(c(a[0]) && c(a[1]), ODDS.長牌);
  if (k[0] === 'n') return c(a[0]) || -1;
  if (k[0] === 'q') return t(new Set(r).size === 3 && r.every((x) => a.includes(x)), ODDS.四選三);
  return t(r.slice().sort().join('') === v, new Set(a).size === 3 ? ODDS.三粒不同 : ODDS.對子加一粒);
}
const fishPay = (k, r) => r.filter((x) => x == k).length || -1;
const PAY = { fish: fishPay, dice: dicePay };
const win = (g, b, r) => Object.keys(b || {}).reduce((a, k) => a + b[k] * PAY[g](k, r), 0);
// 莊家在 216 種結果中最多要賠多少
function worst(g, bs) {
  let m = 0;
  const o = g === 'dice' ? 1 : 0;
  for (let i = 0; i < 216; i++) {
    const r = [(i % 6) + o, (((i / 6) | 0) % 6) + o, ((i / 36) | 0) + o],
      s = bs.reduce((a, b) => a + win(g, b, r), 0);
    if (s > m) m = s;
  }
  return m;
}
window.LB = { settle, dicePay, fishPay, win, worst };

/* ---------- 資料 ---------- */
const COL = ['#b3122a', '#17614a', '#1c4fa0', '#8a4a00', '#7a2a86', '#00687a', '#5a4a42', '#a8336b'];
