// 模擬大量對局，看行大運的金額是否平衡。用遊戲本身的規則和資料，每個人用同一套打法
// 用法：node tools/balance.js [每種盤數，預設 400] [輪數，預設 10,15,25] [人數，預設 2,3,4] [big 或 max]
// 最後加 big 就用大地圖，加 max 就用特大地圖，例如 node tools/balance.js 400 15,25,35 2,3,4 big
// 地圖、金額和終局輪數都由 data/ 讀入，所以換了地圖也可以用
const fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const root = path.join(__dirname, '..'),
  html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
  need = (s) => s.startsWith('data/') || /js\/(board-(rules|money|item)|clock-rules)\.js/.test(s),
  files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter(need);

// 只提供規則需要的東西，沒有畫面。真人房間模式：規則不會自動出價或行動
const HEAD = `
  const document = { addEventListener() {}, querySelector() {}, getElementById() {} };
  const addEventListener = () => {};
  let S, seed = 1;
  const R = (n) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * n);
  };
  const BD = { on: true }, bdPid = (i) => i, bdLive = () => true, bdGone = () => false, bdSync = () => {}, bdNext = () => {},
    // 真人房間由伺服器擲骰，這裡按同一規則直接給結果
    bdRoll = (go) => go(S.board.cas ? [R(6), R(6), R(6)] : S.board.race ? shuf([0, 1, 2, 3]) : [R(6) + 1, R(6) + 1]);
  const win = (g, b, r) => Object.entries(b).reduce((a, [k, v]) => a + v * (r.filter((x) => x === +k).length || -1), 0);
  const f = String, FACE = [0, 1, 2, 3, 4, 5];
  let cam0 = 1;
`;
// 打法 P：build 會起樓、buy 會買舖、trade 會交易、keep 手上留多少現金
const PLAY = `
  play = async () => {};
  const lots = (i) => C.map((_, c) => c).filter((c) => C[c][3] && own(c) && own(c)[0] !== i && mine(i, C[c][3]).length && free4(c));
  function before(i, P) {
    const B = S.board;
    if (P.trade && R(100) < 35) {
      const w = lots(i);
      if (w.length) {
        const c = w[R(w.length)], j = own(c)[0], v = R10(C[c][2] * 1.5),
          back = lots(j).filter((x) => own(x)[0] === i && C[x][3] !== C[c][3])[0];
        if (back !== undefined) {
          const d = R10(tv(j, c, 0) - tv(j, back, 1));
          if (d <= B.cash[i] - P.keep && -d <= B.cash[j] - 200 && okFor(i, [back], [c], -d)) swap(i, j, [back], [c], d);
        } else if (B.cash[i] > v + P.keep && okFor(j, [c], [], v)) swap(i, j, [], [c], v);
      }
    }
    while (P.build && buildLeft()) {
      const c = canBuildNow(i).filter((c) => B.cash[i] >= bcost(c) + P.keep)
        .sort((a, b) => (baseRent(b, own(b)[1] + 1) - baseRent(b, own(b)[1])) / bcost(b) - (baseRent(a, own(a)[1] + 1) - baseRent(a, own(a)[1])) / bcost(a))[0];
      if (c === undefined) break;
      spent[i] += bcost(c);
      B.cash[i] -= bcost(c);
      own(c)[1]++;
      B.bn = (B.bn || 0) + 1;
    }
    const m = mine(i).find((c) => own(c)[2]);
    if (m !== undefined && B.cash[i] > C[m][2] * 0.55 + P.keep) {
      B.cash[i] -= R10(C[m][2] * 0.55);
      own(m)[2] = 0;
    }
    while (P.item !== 0 && botItem(i)) if (B.ph !== 'roll') return -1; // 坐了的士，不用擲骰
    if (B.jail[i]) {
      if (B.free[i]) B.free[i]--, (B.jail[i] = 0);
      else if (jailGo(i)) pay(i, RULE.jail), (B.jail[i] = 0);
    }
    if (!B.jail[i] && !B.fast && use(i, 2)) {
      const s = (n) => { const c = destOf(i, n), o = own(c); return o ? (o[0] === i ? 0 : -rent(c)) : C[c][1] === 'p' ? 200 : C[c][1] === 'y' ? B.pot : 0; };
      return [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].sort((a, b) => s(b) - s(a))[0];
    }
    return 0;
  }
  let spent, rents;
  const top2 = (a) => a.indexOf(Math.max(...a));
  function sim(n, max, Ps, sd) {
    seed = sd;
    S = { names: [...Array(n).keys()].map(String), zoo: -1, day: '', board: null };
    const B = (S.board = newBoard()), out = { lead: [], broke1: 0, rents: [], sums: [] };
    B.max = max;
    B.big = BIG;
    mapSet(BIG);
    spent = all(0);
    S.day = 'none';
    festive([]);
    if (B.deal) dealOut();
    B.turn = B.z = R(n);
    B.ph = 'roll';
    let r = 1;
    for (let k = 0; B.ph !== 'over'; k++) {
      if (k > 1e5) throw new Error('卡住：' + B.ph);
      if (B.round !== r) {
        r = B.round;
        out.lead.push(S.names.map((_, i) => worth(i)));
      }
      if (!out.broke1 && B.broke.some(Boolean)) out.broke1 = r;
      const i = B.turn, P = Ps[i], c = B.pos[i];
      if (B.ph === 'news') newsOk();
      else if (B.ph === 'show') {
        // 搶獎池前後，第一名有沒有換人
        const was = S.names.map((_, i) => worth(i)), h = B.sh, v = B.pot;
        showEnd();
        const now = S.names.map((_, i) => worth(i));
        if (h.y !== 'duel') out.pot = { v, rest: B.pot, top: Math.max(...was), flip: +(top2(was) !== top2(now)), got: now.map((x, i) => x - was[i]) };
      }
      else if (B.ph === 'buy') buy(P.buy && B.cash[i] >= ask(c) + 100);
      else if (B.ph === 'card') card(R(2));
      else if (B.ph === 'shop') { const k = B.goods[R(B.goods.length)]; shop(B.cash[i] > shopv(k) + 400 ? k : -1); }
      else if (B.ph === 'land') end();
      else if (B.ph === 'bill') {
        const L = S.names.map((_, j) => j).filter((j) => B.cash[j] >= B.bill.v);
        B.bill.s = 1;
        billWin(L[R(L.length)]);
        end();
      } else if (B.ph === 'cas' || B.ph === 'race') {
        const G = B.cas || B.race;
        S.names.forEach((_, j) => {
          G.bt[j] = 0;
          if (B.cash[j] >= 400) (G.bt[j] = Array(B.cas ? 6 : 4).fill(0))[R(B.cas ? 6 : 4)] = 100;
        });
        game();
        betPay();
        B.cas = B.race = null;
        end();
      } else if (B.ph === 'auc') {
        const A = B.auc;
        A.l ||= S.names.map((_, j) => (Ps[j].buy ? lim(j, A.c) : 0));
        const w = aucOpen().filter((j) => A.l[j] >= A.v + 10);
        if (w.length) { A.by = w[R(w.length)]; A.v += 10; }
        else { delete A.l; closeAuc(); }
      } else if (B.ph === 'roll') {
        const n = before(i, P);
        if (n >= 0) turn(n);
        if (B.cash.some((x) => x < 0)) throw new Error('負數現金');
      } else throw new Error(B.ph);
    }
    const o = Object.entries(B.own);
    return Object.assign(out, { zoo: [...B.zoo], fin: finLen(max), end: S.names.map((_, i) => worth(i)), cash: [...B.cash], broke: [...B.broke], earn: [...B.earn], spent,
      hotel: o.filter(([, x]) => x[1] > 3).length, flats: o.reduce((a, [, x]) => a + x[1], 0),
      lots: o.length, sets: S.names.reduce((a, _, i) => a + Object.keys(GC).filter((g) => full(i, g)).length, 0) });
  }
  sim;
`;
const load = (change = (f, s) => s, big = 0) =>
  vm.runInNewContext(
    HEAD + files.map((f) => change(f, fs.readFileSync(path.join(root, f), 'utf8'))).join('\n') + `;const BIG = ${big};` + PLAY,
    {},
  );

const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1),
  med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0,
  pc = (x) => Math.round(x * 100) + '%',
  top = (a) => a.indexOf(Math.max(...a)),
  STD = { build: 1, buy: 1, trade: 1, keep: 250 };

// 每種人數、每種輪數各玩 games 盤
function report(sim, games, rounds = [10, 15, 25], people = [2, 3, 4]) {
  const rows = [];
  for (const n of people)
    for (const max of rounds) {
      const G = Array.from({ length: games }, (_, k) => sim(n, max, Array(n).fill(STD), k * 7919 + n * 100 + max)),
        fin = G[0].fin,
        at = (g, left) => g.lead[max - left - 1] || g.lead[0],
        half = (g) => g.lead[Math.floor(max / 2) - 1],
        gap = G.map((g) => ((s) => (s[0] - s[1]) / s[0])([...g.end].sort((a, b) => b - a))),
        // 一個人用另一種打法，其他人照舊：贏的比率除以平均機會
        odd = (P) =>
          avg(
            Array.from(
              { length: games },
              (_, k) => +(top(sim(n, max, [{ ...STD, ...P }, ...Array(n - 1).fill(STD)], k * 104729 + max).end) === 0),
            ),
          ) * n;
      rows.push({
        人: n,
        輪: max,
        有人破產: pc(avg(G.map((g) => +g.broke.some(Boolean)))),
        首次破產: med(G.filter((g) => g.broke1).map((g) => g.broke1)),
        終局前破產: pc(avg(G.map((g) => +(g.broke1 > 0 && g.broke1 <= max - fin)))),
        冠亞差: pc(med(gap)),
        終局領先者贏: pc(avg(G.map((g) => +(top(at(g, fin)) === top(g.end))))),
        尾三輪領先者贏: pc(avg(G.map((g) => +(top(at(g, 3)) === top(g.end))))),
        // 過了一半時：領先的人最後贏、最尾的人最後贏；之後第一名換了幾多次人
        中途領先者贏: pc(avg(G.map((g) => +(top(half(g)) === top(g.end))))),
        中途尾名贏: pc(avg(G.map((g) => +(half(g).indexOf(Math.min(...half(g))) === top(g.end))))),
        換第一: +avg(G.map((g) => [...g.lead, g.end].reduce((a, x, k, L) => a + (k && top(x) !== top(L[k - 1]) ? 1 : 0), 0))).toFixed(1),
        冠軍資產: Math.round(avg(G.map((g) => Math.max(...g.end)))),
        尾名資產: Math.round(avg(G.map((g) => Math.min(...g.end)))),
        每人收租: Math.round(avg(G.map((g) => avg(g.earn)))),
        每人起樓: Math.round(avg(G.map((g) => avg(g.spent)))),
        樓層: +avg(G.map((g) => g.flats)).toFixed(1),
        大酒樓: +avg(G.map((g) => g.hotel)).toFixed(1),
        不起樓: odd({ build: 0 }).toFixed(2),
        不買舖: odd({ buy: 0 }).toFixed(2),
        不用道具: odd({ item: 0 }).toFixed(2),
        起到盡: odd({ keep: 50 }).toFixed(2),
      });
    }
  return rows;
}
// 逐個生肖比較：每盤各人隨機派不同生肖，先後次序也隨機。1.00 是平均，誤差是一個標準誤差
function zodiac(sim, games, rounds, people) {
  const Z = {},
    P = [];
  for (const n of people)
    for (const max of rounds)
      for (let k = 0; k < games; k++) {
        const g = sim(n, max, Array(n).fill(STD), k * 6151 + n * 131 + max),
          m = avg(g.end),
          best = Math.max(...g.end);
        g.zoo.forEach((z, i) => {
          const q = (Z[z] ||= { c: 0, win: 0, var: 0, rank: 0, gain: 0 }),
            w = +(g.end[i] === best) * n;
          q.c++;
          q.win += w;
          q.var += w * w;
          q.rank += g.end.filter((x) => x > g.end[i]).length / (n - 1);
          q.gain += g.end[i] - m;
        });
        if (g.pot) P.push({ n, max, ...g.pot });
      }
  return { Z, P };
}
module.exports = { load, report, zodiac, STD };
// 每種人數用一個 worker，同時計算
if (!isMainThread && workerData.zoo) {
  const { games, rounds, n, big } = workerData;
  parentPort.postMessage(zodiac(load(undefined, big), games, rounds, [n]));
} else if (!isMainThread && workerData.games)
  parentPort.postMessage(report(load(undefined, workerData.big), workerData.games, workerData.rounds, [workerData.n]));
else if (require.main === module && process.argv[2] === 'zoo') {
  // node tools/balance.js zoo [盤數，預設 1000] [輪數，預設 10,25] [人數，預設 2,4,6] [big 或 max]
  const [, , , g, r, p, m] = process.argv,
    list = (s) => s.split(',').map(Number),
    rounds = list(r || '10,25');
  Promise.all(
    list(p || '2,4,6').map(
      (n) =>
        new Promise((ok, no) =>
          new Worker(__filename, { workerData: { zoo: 1, n, games: +g || 1000, rounds, big: ['', 'big', 'max'].indexOf(m || '') } })
            .on('message', ok)
            .on('error', no),
        ),
    ),
  ).then((L) => {
    const Z = {};
    for (const { Z: z } of L) for (const k in z) for (const f in z[k]) (Z[k] ||= { c: 0, win: 0, var: 0, rank: 0, gain: 0 })[f] += z[k][f];
    console.table(
      Object.entries(Z).map(([k, q]) => ({
        生肖: '鼠牛虎兔龍蛇馬羊猴雞狗豬'[k],
        次數: q.c,
        勝率: +(q.win / q.c).toFixed(3),
        誤差: +Math.sqrt((q.var / q.c - (q.win / q.c) ** 2) / q.c).toFixed(3),
        名次: +(q.rank / q.c).toFixed(3),
        比平均多: Math.round(q.gain / q.c),
      })),
    );
    const P = L.flatMap((x) => x.P),
      rows = [];
    for (const n of new Set(P.map((x) => x.n)))
      for (const max of new Set(P.map((x) => x.max))) {
        const q = P.filter((x) => x.n === n && x.max === max);
        rows.push({
          人: n,
          輪: max,
          獎池中位: med(q.map((x) => x.v)),
          九成以下: [...q.map((x) => x.v)].sort((a, b) => a - b)[Math.floor(q.length * 0.9)],
          最大: Math.max(...q.map((x) => x.v)),
          佔第一名: pc(med(q.map((x) => x.v / x.top))),
          最多一個收: med(q.map((x) => Math.max(...x.got))),
          搶完換第一: pc(avg(q.map((x) => x.flip))),
        });
      }
    console.table(rows);
  });
} else if (require.main === module) {
  const list = (s, or) => (s || or).split(',').map(Number),
    games = +process.argv[2] || 400,
    rounds = list(process.argv[3], '10,15,25');
  Promise.all(
    list(process.argv[4], '2,3,4').map(
      (n) =>
        new Promise((ok, no) =>
          new Worker(__filename, { workerData: { n, games, rounds, big: ['', 'big', 'max'].indexOf(process.argv[5] || '') } })
            .on('message', ok)
            .on('error', no),
        ),
    ),
  ).then((x) => console.table(x.flat()));
}
