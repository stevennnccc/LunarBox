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
  await Promise.all(
    [
      [390, 844, 'm'],
      [1440, 860, 'd'],
      [760, 800, 't'],
    ].map(async ([w, h, t]) => {
      const c = await b.newContext({ viewport: { width: w, height: h } }),
        p = await NI(c.newPage());
      p.on('pageerror', (x) => e.push(t + x.message));
      const K = 'lunarbox-proto-1',
        shot = (n) => p.screenshot({ path: `q_${t}_${n}.png` });
      await p.goto(ROOT + '/index.html#board');
      await p.waitForTimeout(500);
      await p.click('[data-a=bstart]');
      await p.click('.crd [data-a=news]');
      const set = async (o) => {
        await p.evaluate(
          ([K, o]) => {
            const s = JSON.parse(localStorage.getItem(K));
            Object.assign(s.board, o);
            localStorage.setItem(K, JSON.stringify(s));
            Storage.prototype.setItem = () => {}; // 重新載入之前，電腦對手可能剛好行動，不要蓋過剛寫入的局面
          },
          [K, o],
        );
        await p.reload();
        if (await p.locator('[data-a=oldgo]').count()) await p.click('[data-a=oldgo]');
        await p.waitForTimeout(600);
      };
      const own = {};
      [
        [1, 0, 1],
        [3, 0, 2],
        [6, 2, 3],
        [8, 2, 4],
        [9, 2, 2],
        [11, 1, 4],
        [13, 1, 1],
        [16, 1, 3],
        [24, 3, 1],
        [25, 3, 2],
        [36, 1, 3],
        [39, 0, 4],
        [37, 0, 1],
        [34, 2, 2],
      ].forEach(([k, o, l]) => (own[k] = [o, l, 0]));
      // 系統隨機藏的彩蛋會蓋住之後的畫面，這裡不用
      await set({ own, pos: [8, 3, 12, 24], ph: 'roll', turn: 0, eggs: [], egg: null });
      await p.waitForTimeout(300);
      await shot('a1');
      await p.hover('.cam');
      await p.click('.zm');
      await p.waitForTimeout(500);
      await shot('near');
      if (t !== 'm') {
        await p.hover('.cam');
        await p.click('.fm');
        await p.waitForTimeout(500);
        await shot('find');
      }
      await p.click('[data-a=broll]');
      await p.waitForTimeout(500);
      await shot('roll1');
      await p.waitForTimeout(1300);
      await shot('roll2');
      await set({ ph: 'buy', turn: 0, pos: [12, 3, 5, 24], own: { ...own, 11: [0, 0, 0] } });
      await shot('buy');
      await p.click('.crd [data-a=buy]');
      await set({
        own,
        ph: 'land',
        turn: 0,
        pos: [3, 3, 5, 24],
        land: { c: 3, d: 0, t: '' },
        cash: [1500, 900, 900, 900],
        own: { 1: [0, 2, 0], 3: [0, 2, 0] },
      });
      await shot('ask');
      await p.click('[data-a=landb]');
      await p.waitForTimeout(500);
      await shot('built');
      await set({ own, ph: 'land', turn: 0, pos: [8, 3, 5, 24], land: { c: 8, d: -180, t: '付小美租金 180' } });
      await shot('rent');
      await set({ ph: 'news', news: 9, fx: 'rate', round: 5, hist: [{ r: 5, n: 9, d: ['沒有按揭，不用付', '', '', ''] }] });
      await shot('news');
      await set({ own, ph: 'roll', turn: 1, pos: [18, 3, 5, 24], toast: '小美在三盞燈起到大酒樓', foc: 8, fx: '' });
      await shot('bot');
      await p.evaluate(() => (location.hash = 'fish'));
      await p.waitForTimeout(200);
      await p.click('[data-a=bamt][data-i="500"]');
      await p.click('#bgo');
      await p.click('[data-a=free]');
      await p.locator('[data-a=put]:not([disabled])').first().click();
      await p.click('[data-a=roll]');
      await p.waitForTimeout(400);
      await shot('cup');
      await p.waitForTimeout(2200);
      await shot('fish');
      await p.waitForTimeout(1500);
      await p.click('[data-a=sound]');
      await p.click('#snds [data-v=sfx]');
      console.log(t, 'mute', await p.evaluate((K) => JSON.parse(localStorage.getItem(K)).mute, K));
      await c.close();
    }),
  );
  console.log('errs', e);
  await b.close();
})();
