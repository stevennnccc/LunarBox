// 行大運：未按開始之前，不可以有「輪到你」；有未玩完的一盤就先問
require('./room-server')(8835, async ({ ROOT, phone, party, go, is }) => {
  const watch = (p) =>
    p.addInitScript(() => {
      window.saw = [];
      const T = 'LunarBox 新年糖果盒';
      setInterval(() => {
        if (document.getElementById('myturn')) saw.push('提示');
        if (typeof myT === 'string' && myT) saw.push('聲音'); // 響聲那一刻同時記下
        if (document.title !== T) saw.push('標題');
        if (document.getElementById('tbar') && !document.querySelector('.cbox')) saw.push('倒數');
      }, 30);
    });
  const quiet = async (p, t) => {
    await p.waitForTimeout(1500);
    is(`${t}：沒有「輪到你」、聲音、標題閃動和倒數`, await p.evaluate(() => [...new Set(saw)]), []);
  };
  const p = await phone();
  await watch(p);
  await p.goto(ROOT + '/#board');
  await quiet(p, '選試玩之前');
  await p.click('[data-a=teston]');
  await p.waitForSelector('[data-a=bstart]');
  await quiet(p, '試玩的開局設定');
  await p.click('[data-a=bstart]');
  await p.click('.crd [data-a=news]');
  await p.waitForSelector('#myturn');
  is('開始之後，輪到自己有提示', 1, 1);

  // 重新打開網頁，手機還有未玩完的試玩
  const again = async () => {
    await go(p, 'home');
    await p.reload();
    await p.waitForSelector('[data-a=jnew]');
    await go(p, 'board');
    await p.waitForSelector('[data-a=teston]');
  };
  await again();
  await quiet(p, '有上一盤，選試玩之前');
  await p.click('[data-a=teston]');
  await p.waitForSelector('[data-a=oldgo]');
  await quiet(p, '問要不要繼續');
  await p.screenshot({ path: 'rold.png' });
  await p.click('[data-a=oldgo]');
  await p.waitForSelector('#myturn');
  is('繼續上一盤：接着玩，有提示', await p.locator('.cbox').count(), 1);
  await again();
  await p.click('[data-a=teston]');
  await p.click('[data-a=oldnew]');
  await p.waitForSelector('[data-a=bstart]');
  await quiet(p, '開新一盤');
  await p.click('[data-a=bstart]');
  await p.click('.crd [data-a=news]');

  // 同一部手機開真人房間：上一盤試玩不可以影響
  await go(p, 'home');
  await p.click('[data-a=jnew]');
  await p.fill('#jn', '阿晴');
  await p.click('[data-a=enter]');
  await p.waitForSelector('.qrs img');
  await p.reload();
  await go(p, 'board');
  await p.waitForSelector('[data-a=bstart]');
  const solo = () => p.evaluate(() => JSON.stringify([S.board.turn, S.board.round, S.board.pos]));
  await p.evaluate(() => (S.board.turn = 1));
  const was = await solo();
  await p.evaluate(() => draw());
  await quiet(p, '真人房間的開局設定');
  await p.waitForTimeout(3000);
  is('試玩的電腦沒有在背後繼續行', await solo(), was);

  /* ---------- 真人房間未玩完的一盤 ---------- */
  const { L: P } = await party(['阿樂', '阿詩']);
  for (const q of P) await go(q, 'board');
  await P[0].waitForSelector('[data-a=bstart]');
  await P[0].click('[data-a=bstart]');
  for (const q of P) await q.waitForSelector('.crd.deal');
  await P[1].reload();
  await P[1].waitForSelector('.cbox');
  is('正在玩的一盤，重新打開就直接返回', await P[1].locator('[data-a=oldgo]').count(), 0);
  // 當作停了很久：重新打開之後才問
  const stale = async (q) => {
    await q.addInitScript(() =>
      addEventListener('DOMContentLoaded', () => {
        const s = clockTake;
        clockTake = (m) => {
          s(m);
          if (CK && !window.fresh) CK.ch -= 3600000;
        };
      }),
    );
    await q.reload();
    await q.waitForSelector('[data-a=oldgo]');
  };
  await stale(P[1]);
  is('停了很久：先問，沒有提示', await P[1].locator('#myturn').count(), 0);
  await P[1].screenshot({ path: 'rold_room.png' });
  await P[1].click('[data-a=oldgo]');
  await P[1].waitForSelector('.cbox');
  await P[1].reload();
  await P[1].click('[data-a=oldnew]');
  for (const q of P) await q.waitForSelector('[data-a=bstart]');
  is('開新一盤：全部手機回到開局設定', 1, 1);
});
