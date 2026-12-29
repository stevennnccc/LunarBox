// 魚蝦蟹和骰寶的賠付：純計算，伺服器和手機共用。賠率由 data/odds.js 傳入，這裡不寫死
(() => {
  const QS = ['q1234', 'q2345', 'q2356', 'q3456'];
  globalThis.PayRules = (ODDS, SUM) => {
    // 骰寶賠率：按澳門第 57/2004 號批示。回傳淨賺倍數，輸是 -1
    const dice = (k, r) => {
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
    };
    const fish = (k, r) => r.filter((x) => x == k).length || -1;
    const PAY = { fish, dice };
    const win = (g, b, r) => Object.keys(b || {}).reduce((a, k) => a + b[k] * PAY[g](k, r), 0);
    // 莊家在 216 種結果中最多要賠多少
    const worst = (g, bs) => {
      let m = 0;
      const o = g === 'dice' ? 1 : 0;
      for (let i = 0; i < 216; i++) {
        const r = [(i % 6) + o, (((i / 6) | 0) % 6) + o, ((i / 36) | 0) + o],
          s = bs.reduce((a, b) => a + win(g, b, r), 0);
        if (s > m) m = s;
      }
      return m;
    };
    // 這個格子是否存在
    const has = (g, k) => {
      if (g === 'fish') return /^[0-5]$/.test(k);
      if (/^(big|small|odd|even|all|[tdn][1-6])$/.test(k) || QS.includes(k)) return true;
      if (k[0] === 's') return Object.prototype.hasOwnProperty.call(SUM, k.slice(1));
      const v = k.slice(1);
      if (/^l[1-6]{2}$/.test(k)) return v[0] < v[1];
      return /^c[1-6]{3}$/.test(k) && [...v].sort().join('') === v && new Set(v).size > 1;
    };
    return { dice, fish, win, worst, has };
  };
})();
