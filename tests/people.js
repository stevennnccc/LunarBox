const NI = async (q) => {
    const p = await q;
    await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
    return p;
  },
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    e = [];
  const run = async (w, h, tag) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Taipei' }),
      p = await NI(c.newPage());
    p.on('pageerror', (x) => e.push(tag + x.message));
    const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('lunarbox-proto-1'))),
      shot = (n) => p.screenshot({ path: 'n_' + tag + n + '.png' }),
      go = async (h) => {
        await p.evaluate((h) => (location.hash = h), h);
        await p.waitForTimeout(250);
      };
    await p.goto(ROOT + '/index.html');
    await p.waitForTimeout(600);
    await go('join');
    await shot('join');
    await p.click('[data-a=face][data-i="13"]');
    await p.fill('#jn', '阿晴');
    await p.click('[data-a=join]');
    await p.waitForTimeout(200);
    console.log(tag, 'joined av', (await st()).av);
    await go('players');
    await p.click('[data-a=fp][data-i="1"]');
    await shot('pick');
    await p.click('[data-a=face][data-w="1"][data-i="9"]');
    await p.waitForTimeout(150);
    console.log('after change', (await st()).av);
    await shot('players');
    await go('mahjong');
    await p.click('[data-a=to][data-i="1"]');
    await p.fill('#amt', '60');
    await p.click('#give');
    await p.waitForTimeout(150);
    console.log('last', (await st()).tx.at(-1), await p.locator('.when').first().textContent(), await p.locator('.when').count());
    await shot('mj');
    await p.click('[data-a=drop][data-i="6"]').catch(() => {});
    await go('board');
    await shot('bpick');
    await p.click('[data-a=face][data-i="12"]');
    await p.click('[data-a=bstart]');
    await p.click('.crd [data-a=news]');
    await p.waitForTimeout(500);
    await shot('map');
    const c0 = (await st()).board.cash[0];
    for (const k of [0, 1, 2]) {
      await p.click(`[data-a=egg][data-i="${k}"]`);
      await p.waitForTimeout(700);
      await shot('egg' + k);
      await p.click('#evd [data-x]');
      await p.waitForTimeout(150);
    }
    await p.click('[data-a=egg][data-i="1"]');
    await p.waitForTimeout(150);
    console.log(await p.textContent('#evd'));
    await p.click('#evd [data-x]');
    console.log('gain', (await st()).board.cash[0] - c0, '(expect 452)');
    await go('players');
    await p.locator('[data-a=del]:not([disabled])').last().click();
    const s = await st();
    console.log('lens', s.names.length, s.av.length);
    await go('settle');
    await shot('settle');
    await go('fish');
    await go('home');
    await shot('home');
    await c.close();
  };
  await Promise.all([run(390, 844, 'm'), run(1440, 860, 'd')]);
  console.log('errs', e);
  await b.close();
})();
