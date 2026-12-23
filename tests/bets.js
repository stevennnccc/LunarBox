// 馬場和娛樂場的自訂金額
const ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    e = [];
  await Promise.all(
    [
      [390, 844, 'm'],
      [1440, 860, 'd'],
    ].map(async ([w, h, t]) => {
      const p = await b.newPage({ viewport: { width: w, height: h } }),
        K = 'lunarbox-proto-1';
      p.on('pageerror', (x) => e.push(t + x.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(ROOT + '/index.html#board');
      await p.waitForTimeout(400);
      await p.click('[data-a=bstart]');
      await p.click('.crd [data-a=news]');
      const st = () => p.evaluate((K) => JSON.parse(localStorage.getItem(K)).board, K);
      await p.waitForTimeout(300);
      await p.screenshot({ path: `h_${t}_map.png` });
      for (const ph of ['race', 'cas']) {
        await p.evaluate(
          ([K, ph]) => {
            const s = JSON.parse(localStorage.getItem(K));
            s.board.ph = ph;
            s.board.turn = 0;
            s.board[ph] = { f: -1, v: 100, o: [-1, 1, 2, -1], r: null };
            localStorage.setItem(K, JSON.stringify(s));
          },
          [K, ph],
        );
        await p.reload();
        await p.waitForTimeout(400);
        await p.locator('[data-a=cface]').nth(2).click();
        await p.fill('#cv', '999999');
        const dis = await p.locator('[data-a=croll]').isDisabled();
        await p.fill('#cv', '');
        const d0 = await p.locator('[data-a=croll]').isDisabled();
        await p.fill('#cv', '75');
        await p.screenshot({ path: `h_${t}_${ph}.png` });
        const a = (await st()).cash[0];
        await p.click('[data-a=croll]');
        await p.waitForTimeout(300);
        const s = await st();
        console.log(t, ph, 'over blocked', dis, 'empty blocked', d0, 'win', s[ph].w[0], 'cash diff', s.cash[0] - a);
      }
    }),
  );
  console.log('errs', e);
  await b.close();
})();
