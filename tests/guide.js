// 行大運的規則頁、每格說明、獎池紀錄，以及測試模式的倒數
const { chromium } = require('playwright'),
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
require('../js/clock-rules.js');
(async () => {
  const errs = [],
    is = (n, a, w = true) => {
      const ok = JSON.stringify(a) === JSON.stringify(w);
      console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ` 得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(w)}`));
      if (!ok) errs.push(n);
    };
  /* 計時的計算 */
  const { step, left, shift } = globalThis.ClockRules,
    st = (o) => ({ gid: 1, round: 1, turn: 0, dbl: 0, ph: 'roll', sec: 30, ...o });
  let c = step(null, st(), 1000);
  is('由輪到開始計', left(c, 11000), 20000);
  c = step(c, st({ ph: 'auc' }), 11000);
  is('拍賣時停', left(c, 99000), 20000);
  c = step(c, st({ ph: 'buy' }), 99000);
  is('回來再繼續', left(c, 104000), 15000);
  c = step(c, st({ ph: 'buy', mv: { k: 1, path: [1, 2] } }), 104000);
  is('播動畫時不計', left(c, 106000), 15000);
  is('換了手機的時鐘也一樣', left(shift({ ck: c, now: 110000 }, 5000), 5000), left(c, 110000));
  is('全部人離線就停', left(step(c, st({ ph: 'buy' }), 110000, { live: false }), 999999), left(c, 110000));
  is('自己擲到孖寶重新計', left(step(c, st({ dbl: 1 }), 111000), 111000), 30000);
  is('夠鐘後代行擲到孖寶，不再給時間', left(step(c, st({ dbl: 1 }), 200000, { auto: true }), 200000) <= 0);
  is('下一個人重新計', left(step(c, st({ turn: 1 }), 200000, { auto: true }), 200000), 30000);
  is('不限時', left(step(null, st({ sec: 0 }), 0), 1e9) === Infinity);
  is('不明的時限當作預設', step(null, st({ sec: 7 }), 0).sec, 60);

  const b = await chromium.launch(),
    p = await (await b.newContext({ viewport: { width: 360, height: 700 }, reducedMotion: 'reduce' })).newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(ROOT + '/index.html#board');
  await p.click('[data-a=sec][data-i="30"]');
  await p.click('[data-a=bstart]');
  await p.click('.crd [data-a=news]');
  // 凡是沒有收款人的付款都要寫原因，否則獎池紀錄會有空白
  const L = await p.evaluate(() => {
    clearTimeout(tm);
    const B = S.board;
    Object.assign(B, { eggs: [], pot: 0, potL: [], zoo: B.zoo.map(() => 5) });
    const x = C.findIndex((y) => y[1] === 'x');
    B.pos[0] = x;
    land(0);
    B.cas = { v: 100, my: [], bt: [0, 1, 2, 3].map((k) => [0, 1, 2, 3, 4, 5].map((x) => (x === k ? 100 : 0))), rd: [1, 1, 1, 1], r: null };
    B.ph = 'cas';
    game([5, 5, 5]);
    B.card = ['c', LOTS.findIndex((y) => y[2].m < 0)];
    B.ph = 'card';
    card();
    const sum = B.potL.reduce((a, e) => a + e.v, 0),
      pot = B.pot;
    B.turn = 0;
    B.pos[0] = C.findIndex((y) => y[1] === 'y');
    land(0);
    const won = B.potL[0].v;
    Object.assign(B, { ph: 'roll', turn: 0, bill: null });
    draw();
    return { sum, pot, won, why: B.potL.every((e) => e.y), after: B.pot };
  });
  is('獎池數目和紀錄一致', L.sum, L.pot);
  is('贏走全部', [L.won, L.after], [-L.pot, 0]);
  is('每筆都有原因', L.why);
  await p.evaluate(() => document.querySelector('.potm').click()); // 手機上可能被面板蓋着
  const t = await p.textContent('[data-k=pot]');
  is(
    '獎池：現在有多少、由哪裡來、怎樣贏',
    ['而家獎池有', '錢由邊度嚟', '點樣贏走'].every((x) => t.includes(x)),
  );
  is('一打開就見到獎池', await p.locator('.potn').isVisible());
  for (const k of await p.locator('.gd1').evaluateAll((L) => L.map((e) => e.dataset.k))) {
    if (k !== 'pot') await p.click(`[data-k=${k}] summary`);
    const x = await p.evaluate((k) => {
      const e = document.querySelector(`[data-k=${k}]`),
        d = document.getElementById('evd');
      return {
        open: document.querySelectorAll('.gd1[open]').length,
        bad: /undefined|NaN|\[object/.test(e.innerHTML),
        wide: d.scrollWidth > d.clientWidth,
      };
    }, k);
    if (x.open !== 1 || x.bad || x.wide) is('規則的一項：' + k, x, {});
  }
  is('數字跟遊戲的數值', await p.evaluate(() => document.querySelector('[data-k=win]').textContent.includes(f(MONEY.start))));
  is('看規則時不計時', await p.evaluate(() => !CKS.at));
  await p.click('#evd .gh button');
  // 每一種格都有說明
  is('每一格都有說明', await p.evaluate(() => C.every((x, c) => 'pt'.includes(x[1]) || cellHelp(c).length > 12)));
  await p.evaluate(() => {
    A.cell({ i: C.findIndex((x) => x[1] === 'y') });
    draw();
  });
  await p.click('.deed [data-a=guide]');
  is('由獎池格可以打開說明', await p.locator('[data-k=pot][open]').count(), 1);
  await p.click('#evd .gh button');
  // 測試模式夠鐘
  await p.evaluate(() => {
    A.cell({ i: S.board.view });
    Object.assign(S.board, { ph: 'roll', turn: 0 });
    draw();
    CKS.used = 60000;
  });
  await p.waitForFunction(() => S.board.mv);
  is('測試模式夠鐘會代行', await p.evaluate(() => S.board.logs.some((x) => x.startsWith('系統代'))));
  await p.goto(ROOT + '/index.html#rules');
  await p.locator('[data-k=cells] summary').click();
  is('規則頁沒有左右捲動', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.screenshot({ path: 'guide.png', fullPage: true });
  console.log('errs', errs);
  await b.close();
})();
