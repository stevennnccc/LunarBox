// 隨機和賠付：大量抽樣看每個結果是否機會一樣，窮舉 216 種骰子核對賠付，並核對畫面上的骰子
const { chromium } = require('playwright'),
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
(async () => {
  const b = await chromium.launch(),
    p = await (await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage(),
    errs = [],
    is = (n, a, w = true) => {
      const ok = JSON.stringify(a) === JSON.stringify(w);
      console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ` 得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(w)}`));
      if (!ok) errs.push(n);
    };
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(ROOT + '/index.html#board');
  // 卡方檢定，換算成標準差。公平的話，大於 6 的機會少於百萬分之一
  await p.evaluate(() => {
    window.skew = (n, cells, pick) => {
      const c = Array(cells).fill(0);
      for (let i = 0; i < n; i++) c[pick()]++;
      const e = n / cells,
        x = c.reduce((a, v) => a + (v - e) ** 2 / e, 0),
        k = cells - 1,
        h = 2 / (9 * k);
      return ((x / k) ** (1 / 3) - (1 - h)) / Math.sqrt(h);
    };
  });
  const fair = async (name, fn) => {
    const z = await p.evaluate(fn);
    console.log(`     ${name}：偏差 ${z.toFixed(2)}`);
    is(name + '公平', z < 6);
  };
  await fair('伺服器三粒骰的 216 種組合', () =>
    skew(432000, 216, () => {
      const [x, y, z] = RoomRules.dice();
      return x + y * 6 + z * 36;
    }),
  );
  await fair('伺服器行大運兩粒骰', () =>
    skew(180000, 36, () => {
      const [x, y] = RoomRules.boardRoll({ ph: 'roll' });
      return x - 1 + (y - 1) * 6;
    }),
  );
  await fair('伺服器馬場 24 種名次', () =>
    skew(120000, 24, () => {
      const a = RoomRules.boardRoll({ ph: 'race' });
      let n = 0;
      for (let i = 0; i < 4; i++) n = n * (4 - i) + a.slice(i + 1).filter((x) => x < a[i]).length;
      return n;
    }),
  );
  await fair('連續兩次擲骰沒有關連', () => {
    let last = 0;
    return skew(180000, 36, () => {
      const x = RoomRules.rnd(6),
        k = last * 6 + x;
      last = x;
      return k;
    });
  });
  await fair('測試模式的亂數', () => skew(180000, 6, () => R(6)));
  await fair('測試模式洗牌', () => skew(120000, 24, () => { const a = shuf([0, 1, 2, 3]); let n = 0; for (let i = 0; i < 4; i++) n = n * (4 - i) + a.slice(i + 1).filter((x) => x < a[i]).length; return n; })); // prettier-ignore
  await p.click('[data-a=bstart]');
  await p.click('.crd [data-a=news]');
  await fair('求籤每張機會', () => skew(64000, 16, () => draw1('c', 16)));
  is(
    '求籤一輪之內不會重複，全部都會出',
    await p.evaluate(() => {
      S.board.decks.c = [];
      return new Set(Array.from({ length: LOTS.length }, () => draw1('c', LOTS.length))).size === LOTS.length;
    }),
  );
  is(
    '剩下的牌沒有預先排好次序',
    await p.evaluate(() => {
      S.board.decks.g = [];
      draw1('g', LAIS.length);
      const D = S.board.decks.g;
      return D.every((x, i) => !i || x > D[i - 1]);
    }),
  );
  is(
    '卡片被刪減後，舊棋局不會抽到不存在的卡',
    await p.evaluate(() => {
      S.board.decks.c = [50, 60];
      return draw1('c', LOTS.length) < LOTS.length;
    }),
  );
  await fair('測試模式行大運兩粒骰', () => {
    const real = play;
    play = () => {};
    const z = skew(36000, 36, () => {
      Object.assign(S.board, {
        ph: 'roll',
        turn: 0,
        pos: [0, 0, 0, 0],
        jail: [0, 0, 0, 0],
        fx: '',
        egg: null,
        eggs: [],
        own: {},
        round: 2,
        dbl: 0,
      });
      anim = 0;
      turn(0);
      return S.board.d[0] - 1 + (S.board.d[1] - 1) * 6;
    });
    play = real;
    return z;
  });
  is(
    '搶獎池打和再擲：寫出每次點數，贏的人一定是最大',
    await p.evaluate(() => {
      let ties = 0;
      for (let i = 0; i < 400; i++) {
        Object.assign(S.board, {
          max: 15,
          round: 13,
          turn: 3,
          again: 0,
          ph: 'roll',
          own: {},
          cash: [0, 0, 0, 0],
          items: [[], [], [], []],
          pot: 0,
        });
        end();
        newsOk();
        showEnd();
        const d = S.board.hist[0].d.map((x) =>
            x
              .match(/擲出 [\d，再擲 ]+/)[0]
              .match(/\d+/g)
              .map(Number),
          ),
          got = S.board.hist[0].d.map((x) => +(x.match(/\+(\d+)/) || [])[1] || 0), // 之後可能已經拍賣，不看現金
          w = got.indexOf(Math.max(...got));
        for (let k = 0; k < d[w].length; k++) if (d.some((x, j) => j !== w && x[k] > d[w][k] && x.length > k)) return '有人點數更大';
        if (d.some((x, j) => j !== w && x.length === d[w].length && x.at(-1) >= d[w].at(-1))) return '最後一次不是最大';
        if (d[w].length > 1) ties++;
      }
      return ties > 0;
    }),
  );

  // 賠付：用另一種寫法算一次，逐格逐個結果比較。賠率出處是澳門第 57/2004 號批示
  is(
    '骰寶和魚蝦蟹 216 種結果全部賠對',
    await p.evaluate(() => {
      const bad = [];
      for (let i = 0; i < 216; i++) {
        const r = [(i % 6) + 1, (((i / 6) | 0) % 6) + 1, ((i / 36) | 0) + 1],
          s = r[0] + r[1] + r[2],
          m = [0, 0, 0, 0, 0, 0, 0],
          want = {};
        for (const x of r) m[x]++;
        const top = Math.max(...m),
          t = top === 3;
        want.small = !t && s >= 4 && s <= 10 ? 1 : -1;
        want.big = !t && s >= 11 && s <= 17 ? 1 : -1;
        want.odd = !t && [5, 7, 9, 11, 13, 15, 17].includes(s) ? 1 : -1;
        want.even = !t && [4, 6, 8, 10, 12, 14, 16].includes(s) ? 1 : -1;
        want.all = t ? ODDS.全圍 : -1;
        for (const k in SUM) want['s' + k] = s === +k ? SUM[k] : -1;
        for (const a of six) {
          want['n' + a] = m[a] || -1;
          want['d' + a] = m[a] >= 2 ? ODDS.對子 : -1;
          want['t' + a] = m[a] === 3 ? ODDS.指定圍骰 : -1;
          for (const c of six) if (c > a) want[`l${a}${c}`] = m[a] && m[c] ? ODDS.長牌 : -1;
          for (const c of six)
            for (const e of six)
              if (a <= c && c <= e && a < e) {
                const h = [0, 0, 0, 0, 0, 0, 0];
                for (const x of [a, c, e]) h[x]++;
                want[`c${a}${c}${e}`] = String(h) === String(m) ? (a < c && c < e ? ODDS.三粒不同 : ODDS.對子加一粒) : -1;
              }
        }
        for (const q of QS) want[q] = top === 1 && [...q.slice(1)].filter((x) => m[x]).length === 3 ? ODDS.四選三 : -1;
        for (const k in want) if (!Pay.has('dice', k) || dicePay(k, r) !== want[k]) bad.push([k, r.join('')]);
        const f = r.map((x) => x - 1);
        for (let k = 0; k < 6; k++) if (fishPay(k, f) !== (m[k + 1] || -1)) bad.push(['fish' + k, f.join('')]);
      }
      return bad.slice(0, 5);
    }),
    [],
  );
  // 畫面：每粒骰子向上那面的圖案，要和結果一樣
  is(
    '畫面向上那面就是結果',
    await p.evaluate(() => {
      const bad = [],
        d = document.createElement('div');
      document.body.append(d);
      for (const g of ['dice', 'fish'])
        for (let n = 1; n <= 6; n++) {
          const v = g === 'fish' ? n - 1 : n,
            tmp = document.createElement('div');
          d.innerHTML = cubes([v, v, v], g);
          tmp.innerHTML = g === 'fish' ? ic(v) : pip(v);
          for (const s of d.querySelectorAll('.cb')) {
            const F = [...s.querySelectorAll('.fc')].filter((x) => x.getAttribute('display') !== 'none'),
              y = (x) => {
                const b = x.getBoundingClientRect();
                return b.top + b.height / 2;
              },
              top = F.sort((a, b) => y(a) - y(b))[0];
            if (top.querySelector('svg').innerHTML !== tmp.firstElementChild.innerHTML) bad.push(g + n);
          }
        }
      d.remove();
      return bad;
    }),
    [],
  );
  // 播動畫途中重新整理，已開的一局不會變成沒有開過
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.evaluate(() => (location.hash = 'dice'));
  await p.click('[data-a=bamt][data-i="500"]');
  await p.click('#bgo');
  is('未玩過就沒有開出紀錄', await p.locator('.road').count(), 0);
  await p.click('[data-a=free]');
  await p.click('[data-a=put][data-i="big"]');
  await p.click('[data-a=roll]');
  const r = await p.evaluate(() => [S.dice.r, S.chips]);
  await p.reload();
  is('重新整理後仍是同一個結果', await p.evaluate(() => [S.dice.r, S.chips, S.dice.done]), [...r, 1]);
  console.log('errs', errs);
  await b.close();
})();
