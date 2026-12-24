// 看到其他人買了什麼、跟買。八部模擬手機在真人房間，名字有長有短
require('./room-server')(8841, async ({ party, go, is }) => {
  const N = ['阿晴', '阿樂', '大埔珍珍姨媽', '阿詩', 'Christopher', '阿康', '小寶', '阿玲'],
    { L: P } = await party(N, { viewport: { width: 390, height: 844 } }),
    [A, B, C] = P,
    idle = (p) => p.waitForFunction(() => !pending().length),
    mine = (p, g) => p.evaluate((g) => NET.room.tb[g].b[NET.me] || {}, g),
    bet = (p, g, b) => p.evaluate(([g, b]) => send({ k: 'bet', g, n: NET.room.tb[g].n, b }), [g, b]),
    row = (p, n) => p.locator('.byl li', { hasText: n }),
    // 格子上的字沒有溢出、沒有疊住，頁面沒有左右捲動
    tidy = (p) =>
      p.evaluate(() => {
        const bad = [];
        if (document.documentElement.scrollWidth > innerWidth) bad.push('頁面太闊');
        for (const c of document.querySelectorAll('[data-a=put], [data-a=cface]')) {
          const r = c.getBoundingClientRect(),
            K = [...c.querySelectorAll(':scope > *, .dots i')]
              .filter((e) => !e.matches('.dots, .chp, :has(.dots)'))
              .map((e) => e.getBoundingClientRect());
          for (const k of K) if (k.left < r.left - 1 || k.right > r.right + 1 || k.bottom > r.bottom + 1) bad.push(c.dataset.i + ' 出框');
          K.forEach((a, i) =>
            K.slice(i + 1).forEach((b) => {
              if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1)
                bad.push(c.dataset.i + ' 疊住');
            }),
          );
        }
        for (const e of document.querySelectorAll('.dots i'))
          if (e.scrollWidth > e.clientWidth + 1) bad.push('小牌的字被切：' + e.textContent);
        for (const e of document.querySelectorAll('.byl li')) if (e.scrollWidth > e.clientWidth + 1) bad.push('名單太闊');
        return [...new Set(bad)];
      });
  const looks = async (p, name) => {
    for (const [w, h] of [
      [360, 740],
      [390, 844],
      [1440, 900],
    ])
      for (const dark of [0, 1]) {
        if (dark && w === 360) continue;
        await p.setViewportSize({ width: w, height: h });
        await p.emulateMedia({ colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
        await p.waitForTimeout(150);
        is(`${name} ${w}${dark ? ' 深色' : ''} 沒有疊住或出框`, await tidy(p), []);
        await p.screenshot({ path: `fol_${name}_${w}${dark ? '_dark' : ''}.png`, fullPage: true });
      }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  };
  for (const p of P) await p.emulateMedia({ reducedMotion: 'reduce' });
  for (const [i, p] of P.entries()) {
    await p.evaluate((v) => send({ k: 'buyin', v }), i ? 5000 : 90000);
    await idle(p);
  }
  await A.evaluate(() => send({ k: 'rule', den: [10, 20, 50, 100], cap: 0, sec: 0 })); // 逐個畫面截圖要很久
  await idle(A);
  for (const g of ['fish', 'dice']) {
    for (const p of P) await go(p, g);
    await A.waitForSelector('[data-a=free]');
    await A.click('[data-a=free]');
    await B.waitForSelector('[data-a=put]:not([disabled])');
    const [x, y, z] = g === 'fish' ? ['2', '0', '3'] : ['big', 'n6', 's9'];
    await bet(P[2], g, { [x]: 1500, [y]: 20 });
    // 即時見到：不用重新整理
    await B.waitForSelector('.byl li');
    is(`${g}：名單寫明誰買了什麼`, /大埔珍珍姨媽.*1,500.*20/.test(await row(B, '大埔珍珍姨媽').textContent()));
    is(`${g}：格子上有名字和金額`, (await B.textContent(`[data-i="${x}"] .dots`)).includes('1,500'));
    is(`${g}：莊家只看，沒有跟買`, [await A.locator('.byl li').count(), await A.locator('[data-a=follow]').count()], [1, 0]);
    // 跟買：用自己的籌碼，不是抄他的金額
    await B.click('[data-a=chip][data-i="20"]');
    await row(B, '大埔珍珍姨媽').locator('[data-a=follow]').click();
    await idle(B);
    is(`${g}：跟買用自己的籌碼`, await mine(B, g), { [x]: 20, [y]: 20 });
    is(`${g}：跟完寫「一齊買」，不會按兩次`, await row(B, '大埔珍珍姨媽').locator('.did').count(), 1);
    await B.click('[data-a=back]');
    await idle(B);
    is(`${g}：按一次「收回」取消整次跟買`, await mine(B, g), {});
    // 自己已經買了的格不會加注，收回只收跟買那次
    await B.click(`[data-a=put][data-i="${x}"]`);
    await row(B, '大埔珍珍姨媽').locator('[data-a=follow]').click();
    await idle(B);
    is(`${g}：已買的格不再加`, await mine(B, g), { [x]: 20, [y]: 20 });
    await B.click('[data-a=back]');
    await idle(B);
    is(`${g}：收回後保留自己原本的注`, await mine(B, g), { [x]: 20 });
    // 不夠錢：一格都不下，說明原因
    await B.fill('#chip', '99999');
    await row(B, '大埔珍珍姨媽').locator('[data-a=follow]').click();
    await idle(B);
    is(`${g}：不夠錢就不下，並說明`, [await mine(B, g), (await B.textContent('.res')).includes('錢不夠')], [{ [x]: 20 }, true]);
    await B.click('[data-a=chip][data-i="20"]');
    // 人多：六個人買同一格，其中一個買很多格
    const all =
      g === 'fish'
        ? { 0: 5, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5 }
        : { big: 10, odd: 10, s9: 5, n6: 5, d2: 5, l25: 5, q2345: 5, c112: 5, t3: 5, all: 1 };
    for (const [i, p] of P.slice(3).entries()) await bet(p, g, i ? { [x]: 100 * i, [z]: g === 'dice' ? 3000 : 1000 } : all);
    await B.waitForFunction(() => document.querySelectorAll('.byl li').length === 6);
    await looks(B, g);
    await looks(A, g + '-莊家');
    if (g === 'dice') {
      is('自選三粒：其他人的注也見到', (await B.locator('p.tag').allTextContents()).join().includes('詩'));
      await B.click('[data-a=seebets]');
      await B.waitForTimeout(100);
      is(
        '一按就見到名單',
        await B.evaluate(() => {
          const r = document.getElementById('byl').getBoundingClientRect();
          return r.top < innerHeight && r.bottom > 0;
        }),
      );
    }
    // 開骰後：名單寫每人輸贏
    await A.click('[data-a=roll]');
    for (const p of [A, B]) {
      await p.waitForSelector('.thr:not(.turn) .cal');
      await p.click('.thr');
      await p.waitForSelector('[data-a=next]');
    }
    const w = await C.evaluate((g) => NET.room.tb[g].last.w[NET.me], g);
    is(
      `${g}：開骰後名單寫輸贏`,
      (await row(B, '大埔珍珍姨媽').locator('.num').textContent()).replace(/\D/g, ''),
      String(Math.abs(w)).replace(/^0$/, ''),
    );
    is(`${g}：開骰後不能再跟買`, await B.locator('[data-a=follow]').count(), 0);
    await looks(B, g + '-結果');
    for (const p of P) await p.evaluate(() => document.querySelector('.thr')?.click());
  }

  /* 行大運的娛樂場和馬場 */
  for (const p of P) await go(p, 'board');
  await A.waitForSelector('[data-a=bstart]');
  await A.click('[data-a=deal]').catch(() => {});
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  const seat = async () => P[(await Promise.all(P.map((p) => p.evaluate(() => S.board.turn === 0)))).indexOf(true)];
  await (await seat()).click('.crd [data-a=news]');
  for (const ph of ['cas', 'race']) {
    const T = await seat();
    await T.waitForFunction(() => !seeWait() && !BD.fly && S.board.ph !== 'deal');
    await T.evaluate((ph) => {
      const z = () => Array(8).fill(0);
      Object.assign(
        S.board,
        { ph, cas: null, race: null, card: null, bill: null, land: null, cash: Array(8).fill(2000), fx: '', again: 0 },
        { [ph]: { bt: z(), rd: z(), r: null } },
      );
      draw();
    }, ph);
    for (const p of P) await p.waitForFunction((ph) => S.board.ph === ph && !BD.fly, ph);
    for (const [i, p] of P.slice(2, 7).entries()) {
      await p.evaluate(
        ([i, cas]) => {
          action('cface')({ i: 1 });
          if (cas && !i) action('cface')({ i: 4 });
          action('croll')({});
          draw();
        },
        [i, ph === 'cas'],
      );
      await B.waitForFunction((n) => document.querySelectorAll('.byl li').length === n, i + 1);
    }
    is(`${ph}：名單寫明押了什麼`, (await row(B, '大埔珍珍姨媽').textContent()).includes('100'));
    await B.fill('#cv', '30');
    await row(B, '大埔珍珍姨媽').locator('[data-a=cfollow]').click();
    is(`${ph}：跟買用自己的金額`, await B.evaluate(() => (S.board.cas || S.board.race).my.filter(Boolean)), ph === 'cas' ? [30, 30] : [30]);
    is(`${ph}：未按落好注，其他人未見到`, await A.locator('.byl li').count(), 5);
    await looks(B, ph);
    await B.click('[data-a=croll]');
    await B.waitForTimeout(200);
    is(`${ph}：落好注後仍見到其他人`, await B.locator('.byl li').count(), 5);
    await B.screenshot({ path: `fol_${ph}_wait.png`, fullPage: true });
    for (const p of [A, P[7]]) await p.click('[data-a=croll]');
    await B.waitForFunction((ph) => S.board.ph === ph + '2', ph);
    await B.waitForTimeout(300);
    await B.screenshot({ path: `fol_${ph}_done.png`, fullPage: true });
    await (await seat()).click('[data-a=ccont]', { timeout: 20000 });
    await B.waitForFunction(() => !S.board.cas && !S.board.race);
    for (const p of P) await p.waitForFunction(() => !BD.fly);
  }
});
