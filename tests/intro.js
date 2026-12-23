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
      // 沒有粵語聲音（只有普通話）就完全不顯示朗讀按鈕；有粵語聲音才顯示
      const voices = (lang) =>
        p.evaluate((lang) => {
          speechSynthesis.getVoices = () => [{ lang, name: 'Test Natural' }];
          speechSynthesis.dispatchEvent(new Event('voiceschanged'));
        }, lang);
      await voices('zh-TW');
      if (await p.locator('.ivo').count()) e.push(t + ' 只有普通話時不應有朗讀按鈕');
      await voices('zh-HK');
      if (!(await p.locator('.ivo').count())) e.push(t + ' 有粵語聲音時應有朗讀按鈕');
    }),
  );
  console.log('errs', e);
  await b.close();
})();
