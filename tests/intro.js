const ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    e = [];
  await Promise.all(
    [
      [390, 844, 'm'],
      [320, 900, 's'],
      [1440, 860, 'd'],
    ].map(async ([w, h, t]) => {
      const p = await b.newPage({ viewport: { width: w, height: h } });
      p.on('pageerror', (x) => e.push(t + x.message));
      await p.goto(ROOT + '/index.html');
      await p.waitForTimeout(700);
      for (const g of ['home', 'mahjong', 'fish', 'dice', 'liar', 'spy', 'poker', 'board']) {
        if (g !== 'home') {
          await p.evaluate((g) => (location.hash = g), g);
          await p.waitForTimeout(300);
        }
        let k = 0;
        while (await p.locator('#intro').count()) {
          if (g === 'liar') await p.waitForTimeout(1200); // 等插圖動畫完
          await p.screenshot({ path: `i_${t}_${g}${k}.png` });
          const o = await p.evaluate(() => [intro.scrollWidth - intro.clientWidth, intro.scrollHeight - intro.clientHeight]);
          if (o[0] > 0 || o[1] > 0) console.log(t, g, k, 'overflow', o);
          // 底部固定的一行四周有 16px 底色，不可以遮住上面的按鈕
          const gap = await p.evaluate(
            () =>
              intro.querySelector('.row:last-child').getBoundingClientRect().top -
              intro.querySelector('.ivo').getBoundingClientRect().bottom,
          );
          if (gap < 16) e.push(`${t} ${g} 第 ${k + 1} 頁的按鈕被底部遮住 ${gap}`);
          // 風牌要有牌面，不可以只剩四個小字
          const flat = await p.evaluate(
            () => [...intro.querySelectorAll('.wtl')].filter((x) => getComputedStyle(x).backgroundColor === 'rgba(0, 0, 0, 0)').length,
          );
          if (g === 'mahjong' && k === 3 && (flat || (await p.locator('#intro .wtl').count()) !== 4)) e.push(`${t} 風位插圖欠牌面`);
          // 大話骰的插圖要在紅框內；開和劈兩張牌一樣大、對齊
          const odd = await p.evaluate(() => {
            const R = (x) => x.getBoundingClientRect(),
              a = R(intro.querySelector('.ia')),
              L = [...intro.querySelectorAll('.icl')].map(R);
            return (
              [...intro.querySelectorAll('.ihs, .isy, .iwd, .i3c, .ics')].some((x) => R(x).left < a.left + 8 || R(x).right > a.right - 8) ||
              (L.length && (L[0].top !== L[1].top || L[0].height !== L[1].height || Math.abs(L[0].width - L[1].width) > 1))
            );
          });
          if (odd) e.push(`${t} ${g} 第 ${k + 1} 頁插圖不齊`);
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
      // 每一頁都有粵語和國語錄音，「再讀一次」和翻頁都會播對應的檔案
      const clips = await p.evaluate(() => Object.entries(INTRO).flatMap(([k, L]) => L.map((_, i) => k + (i + 1))));
      for (const c of clips) {
        const r = await p.request.get(`${ROOT}/audio/${c}.mp3`);
        if (!r.ok()) e.push('欠錄音 ' + c);
        const rc = await p.request.get(`${ROOT}/audio/cmn/${c}.mp3`);
        if (!rc.ok()) e.push('欠國語錄音 ' + c);
      }
      await p.click('[data-v=r]');
      await p.waitForFunction(() => voice.on && voice.id === 'board1');
      await p.click('#intro .go');
      await p.waitForFunction(() => voice.on && voice.id === 'board2');
      await p.click('[data-v=t]');
      await p.click('#intro .go');
      await p.waitForTimeout(150);
      if (await p.evaluate(() => voice.on)) e.push(t + ' 關了自動讀仍然發聲');
    }),
  );
  console.log('errs', e);
  await b.close();
})();
