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
      const p = await b.newPage({ viewport: { width: w, height: h } });
      p.on('pageerror', (x) => e.push(t + x.message));
      await p.goto(ROOT + '/index.html');
      await p.waitForTimeout(700);
      for (const g of ['home', 'mahjong', 'fish', 'dice', 'board']) {
        if (g !== 'home') {
          await p.evaluate((g) => (location.hash = g), g);
          await p.waitForTimeout(300);
        }
        let k = 0;
        while (await p.locator('#intro').count()) {
          await p.screenshot({ path: `i_${t}_${g}${k}.png` });
          const o = await p.evaluate(() => [intro.scrollWidth - intro.clientWidth, intro.scrollHeight - intro.clientHeight]);
          if (o[0] > 0 || o[1] > 0) console.log(t, g, k, 'overflow', o);
          k++;
          if (k > 9) break;
          await p.click('#intro .go');
          await p.waitForTimeout(60);
        }
        console.log(t, g, 'pages', k);
      }
      await p.reload();
      await p.waitForTimeout(400);
      console.log(t, 'again?', await p.locator('#intro').count());
      await p.click('[data-a=intro]');
      console.log(t, 'manual', await p.locator('#intro').count());
      // 每一頁都有錄音，「再讀一次」和翻頁都會播對應的檔案
      const clips = await p.evaluate(() => Object.entries(INTRO).flatMap(([k, L]) => L.map((_, i) => k + (i + 1))));
      for (const c of clips) {
        const r = await p.request.get(`${ROOT}/audio/${c}.mp3`);
        if (!r.ok()) e.push('欠錄音 ' + c);
      }
      await p.click('[data-v=r]');
      await p.waitForFunction(() => voice.src.endsWith('board1.mp3') && voice.currentTime > 0.1);
      await p.click('#intro .go');
      await p.waitForFunction(() => voice.src.endsWith('board2.mp3') && voice.currentTime > 0.1);
      await p.click('[data-v=t]');
      await p.click('#intro .go');
      await p.waitForTimeout(150);
      if (!(await p.evaluate(() => voice.paused))) e.push(t + ' 關了自動讀仍然發聲');
    }),
  );
  console.log('errs', e);
  await b.close();
})();
