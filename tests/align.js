// 並排的按鈕要一樣高、上下對齊：手機和電腦，逐頁和行大運各個階段都量度
const { chromium } = require('playwright'),
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
(async () => {
  const b = await chromium.launch(),
    errs = [];
  await Promise.all(
    [
      [360, 780],
      [390, 844],
      [760, 900],
      [1440, 860],
    ].map(async ([w, h]) => {
      const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      p.on('pageerror', (x) => errs.push(`${w} ${x.message}`));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(ROOT + '/index.html');
      await p.waitForTimeout(500);
      const look = async (n) => {
        await p.waitForTimeout(120);
        const bad = await p.evaluate(() => {
          const B = 'button, a.b',
            top = [...document.querySelectorAll('dialog[open]')].pop() || document,
            out = [];
          for (const box of new Set([...top.querySelectorAll(B)].map((x) => x.parentElement))) {
            const L = [...box.children]
              .filter((x) => x.matches(B) && x.checkVisibility() && getComputedStyle(x).position !== 'absolute')
              .map((x) => [x.innerText.replace(/\s+/g, ' ').slice(0, 14), x.getBoundingClientRect()]);
            for (let i = 1; i < L.length; i++) {
              const [m, a] = L[i - 1],
                [n, c] = L[i];
              // 只比較同一行的
              if (c.left < a.right - 1 || c.top >= a.bottom - 1 || a.top >= c.bottom - 1) continue;
              if (Math.abs(a.top - c.top) > 1 || Math.abs(a.height - c.height) > 1)
                out.push(
                  `${box.className}「${m}」${a.top.toFixed()}+${a.height.toFixed()} 和「${n}」${c.top.toFixed()}+${c.height.toFixed()}`,
                );
            }
          }
          return out;
        });
        for (const x of new Set(bad)) errs.push(`${w} ${n}：${x}`);
      };
      const go = (h) => p.evaluate((h) => (location.hash = h), h);
      for (const h of ['home', 'join', 'players', 'mahjong', 'settle', 'fish', 'dice', 'tally', 'liar', 'spy', 'poker', 'rules', 'board']) {
        await go(h);
        if (h === 'fish' && (await p.locator('#bgo').count())) {
          await look('入座');
          await p.click('[data-a=bamt][data-i="500"]');
          await p.click('#bgo');
        }
        await look(h);
        if (['fish', 'dice'].includes(h)) {
          for (const a of ['more', 'bankers', 'free'])
            if (await p.locator(`[data-a=${a}]:not([disabled])`).count()) {
              await p.locator(`[data-a=${a}]:not([disabled])`).first().click();
              await look(h + ' ' + a);
            }
          await p
            .locator('[data-a=put]:not([disabled])')
            .first()
            .click()
            .catch(() => {});
          await look(h + ' 已下注');
        }
      }
      // 真人房間的首頁、開房和成員頁
      await p.evaluate(() => {
        NET.on = true;
        localStorage.setItem('lunarbox-rooms', JSON.stringify([{ code: '888888', at: Date.now() }]));
        location.hash = 'home';
        draw();
      });
      await look('房間首頁');
      if (w === 390 || w === 1440) await p.locator('.card', { has: p.locator('[data-a=jnew]') }).screenshot({ path: `al_home_${w}.png` });
      await p.evaluate(() => {
        NET.on = false;
        location.hash = 'board';
      });
      await p.waitForTimeout(150);
      await p.click('[data-a=bstart]');
      await look('派舖');
      await p.click('.crd [data-a=news]');
      const own = {};
      for (const [c, o, l] of [
        [1, 0, 1],
        [3, 0, 1],
        [6, 2, 0],
        [8, 2, 0],
        [39, 0, 0],
      ])
        own[c] = [o, l, 0];
      const set = (o) =>
        p.evaluate((o) => {
          Object.assign(S.board, { turn: 0, egg: null, eggs: [], card: null, sub: '', view: -1, who: -1, tr: null }, o);
          draw();
        }, o);
      const base = { own, pos: [13, 3, 12, 24], ph: 'roll', items: [[0, 1, 2], [], [], []], cash: [2000, 2000, 2000, 2000] };
      await set(base);
      await look('擲骰');
      for (const a of ['man', 'trade', 'item']) {
        await set(base);
        const x = p.locator(`[data-a=${a}]:not([disabled])`).first();
        if (!(await x.count())) continue;
        await x.click();
        await look(a);
        if (a === 'trade') await p.locator('[data-a=tg]:not([disabled])').first().click();
        await look(a + ' 2');
      }
      await set({ ...base, view: 13 });
      await look('地契');
      await set({ ...base, who: 2 });
      await look('物業');
      for (const ph of ['buy', 'shop']) {
        await set({ ...base, ph });
        await look(ph);
      }
      await set({ ...base, ph: 'roll', jail: [1, 0, 0, 0] });
      await look('坐監');
      await set({ ...base, jail: [0, 0, 0, 0], ph: 'auc', auc: { c: 13, v: 100, by: 1, l: [0, 500, 0, 0] } });
      await look('拍賣');
      await set({ ...base, auc: null, ph: 'offer', offer: { i: 1, j: 0, g: [], t: [1], v: 100 } });
      await look('交易提議');
      await set({ ...base, offer: null, ph: 'over' });
      await look('完場');
      for (const [n, f] of [
        ['規則', "action('guide')({ i: '' })"],
        ['時間', 'clockOpen()'],
        ['聲音', "document.querySelector('[data-a=sound]')?.click()"],
        ['試玩', 'soloOpen()'],
      ]) {
        await p.evaluate((f) => {
          document.querySelectorAll('dialog').forEach((d) => d.close());
          return void (0, eval)(f);
        }, f);
        await look(n);
      }
      await p.close();
    }),
  );
  await b.close();
  console.log('errs', errs);
  process.exit(errs.length ? 1 : 0);
})();
