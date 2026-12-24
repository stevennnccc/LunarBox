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
            s.board.cas = s.board.race = null;
            s.board.turn = 0;
            s.board[ph] = {
              v: 100,
              my: Array(ph === 'cas' ? 6 : 4).fill(0),
              bt: [0, ph === 'cas' ? [0, 100, 0, 0, 50, 0] : [0, 100, 0, 0], 0, 0],
              rd: [0, 1, 1, 1],
              r: null,
            };
            localStorage.setItem(K, JSON.stringify(s));
          },
          [K, ph],
        );
        await p.reload();
        await p.click('[data-a=oldgo]');
        await p.waitForTimeout(400);
        const face = p.locator('[data-a=cface]'),
          is = (n, a, b) => {
            const ok = JSON.stringify(a) === JSON.stringify(b);
            console.log((ok ? 'ok   ' : 'FAIL ') + `${t} ${ph} ${n}`, ok ? '' : [a, b]);
            if (!ok) e.push(`${t} ${ph} ${n}`);
          };
        // 自訂金額超過現金：只加到現金那麼多
        await p.fill('#cv', '999999');
        await face.nth(2).click();
        const cash = (await st()).cash[0];
        is('最多押全部現金', (await st())[ph].my[2], cash);
        await p.click('[data-a=cclr]');
        is(
          '清除',
          (await st())[ph].my.every((x) => !x),
          true,
        );
        // 魚蝦蟹可以押幾格，也可以加注；跑馬只揀一隻，轉馬連注搬過去
        await p.fill('#cv', '75');
        await face.nth(2).click();
        await face.nth(2).click();
        await face.nth(0).click();
        is('加注和押另一格', (await st())[ph].my, ph === 'cas' ? [75, 0, 150, 0, 0, 0] : [150, 0, 0, 0]);
        is('有倒數', /仲有 \d+ 秒/.test(await p.textContent('#betT')), true);
        await p.screenshot({ path: `h_${t}_${ph}.png` });
        await p.click('[data-a=croll]');
        await p.waitForTimeout(2600);
        const s = await st(),
          c = s[ph],
          pay = (b) =>
            b
              ? b.reduce(
                  (a, v, k) => a + (!v ? 0 : ph === 'cas' ? v * (c.r.filter((x) => x === k).length || -1) : c.r[0] === k ? v * 3 : -v),
                  0,
                )
              : 0;
        is('每人輸贏分開計', c.w, c.bt.map(pay));
        // 看完結果、按「繼續」之後才派錢
        is('看結果時現金未變', s.cash[0], cash);
        const res = await p.evaluate(
          () => document.querySelector('.dockb').textContent + (document.querySelector('.dockb .fcs')?.ariaLabel || ''),
        );
        await p.screenshot({ path: `h_${t}_${ph}2.png` });
        const paid = await p.evaluate(() => {
          betPay();
          return S.board;
        });
        is('現金對得上', paid.cash[0], cash + c.w[0]);
        is(
          '輸的錢入獎池',
          (paid.potL || []).filter((x) => x.y === (ph === 'cas' ? '娛樂場' : '馬場')).reduce((a, x) => a + x.v, 0),
          -c.w.filter((x) => x < 0).reduce((a, x) => a + x, 0),
        );
        const txt = res.replaceAll(' 中', ''); // 押中的會寫「中」
        is(
          '用文字寫開了什麼',
          txt.includes(ph === 'cas' ? c.r.map((x) => ['魚', '蝦', '蟹', '雞', '葫蘆', '金錢'][x]).join('、') : '跑第一'),
          true,
        );
        is('寫明每人押了什麼', txt.includes(ph === 'cas' ? '押 魚 75、蟹 150' : '押 發財大道 150') && txt.includes('今局冇參加'), true);
      }
    }),
  );
  console.log('errs', e);
  await b.close();
})();
