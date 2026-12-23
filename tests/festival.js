// 生肖、節日日期和搶埋單
const ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    e = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', (x) => e.push(x.message));
  const ok = (n, v) => (v ? console.log('ok   ' + n) : e.push('FAIL ' + n));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(ROOT + '/index.html#board');
  await p.waitForTimeout(400);
  const days = await p.evaluate(() =>
    [
      [2027, 1, 4],
      [2027, 1, 5],
      [2027, 1, 6],
      [2027, 1, 7],
      [2027, 1, 8],
      [2027, 1, 12],
      [2028, 0, 25],
      [2028, 0, 26],
    ].map(([y, m, d]) => today(new Date(y, m, d, 23, 30))),
  );
  ok('節日日期 ' + days, days.join() === ',eve,d1,d2,d3,d7,eve,d1');
  ok('2027 是羊年', (await p.evaluate(() => lny(new Date(2026, 11, 23))[1])) === '羊');
  const shot = (n) => p.screenshot({ path: `f_${n}.png` });
  const pics = await p.$$eval('[data-a=zoo]', (a) => a.map((x) => [x.textContent.trim(), x.querySelector('svg').innerHTML]));
  ok(
    '十二個生肖都有字和不同的圖',
    pics.map((x) => x[0]).join('') === '鼠牛虎兔龍蛇馬羊猴雞狗豬' && new Set(pics.map((x) => x[1])).size === 12 && pics.every((x) => x[1]),
  );
  await p.click('[data-a=zoo][data-i="7"]');
  await p.click('[data-a=day][data-i=d1]');
  await p.screenshot({ path: 'f_pick.png', fullPage: true });
  await p.click('[data-a=bstart]');
  await shot('deal');
  const s = await p.evaluate(() => ({ z: S.board.zoo, c: S.board.cash, it: S.board.items[0], day: S.board.day }));
  ok('生肖不重複', new Set(s.z).size === 4 && s.z[0] === 7);
  ok('本命年收 100 和風車', s.c[0] === 2100 && s.it.includes(1));
  await p.click('.crd [data-a=news]');
  for (const w of [320, 390, 1440]) {
    await p.setViewportSize({ width: w, height: 844 });
    const hit = await p.$$eval(
      '.ply > button',
      (a) =>
        a.filter((x) => {
          const [z, t, n] = ['.zc', '.tkn', '.wl b'].map((q) => x.querySelector(q).getBoundingClientRect());
          const on = (o) =>
            Math.min(z.right, o.right) - Math.max(z.left, o.left) > 3 && Math.min(z.bottom, o.bottom) - Math.max(z.top, o.top) > 3;
          return !x.querySelector('.zc svg') || on(t) || on(n);
        }).length,
    );
    ok(`生肖圖案不蓋住棋子和金額（闊 ${w}）${hit || ''}`, !hit);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  // 年初一過起點 288，不可以掃地
  const go = await p.evaluate(() => {
    const B = S.board,
      a = B.cash[0];
    passGo(0);
    const k = LAIS.findIndex((x) => x[2].broom);
    return [B.cash[0] - a, cardOf(['g', k])[0]];
  });
  ok('年初一過起點 ' + go, go[0] === 288 && go[1] === '掃走財氣');
  // 每個生肖的能力
  const z = await p.evaluate(() => {
    const B = S.board,
      idx = (n) => ZOO.findIndex((x) => x[0] === n),
      out = {};
    B.day = '';
    B.fx = '';
    B.own = { 39: [1, 0, 0] };
    B.turn = 0;
    B.zoo = [idx('兔'), idx('兔'), 0, 0];
    const r0 = rent(39),
      b0 = bcost(39),
      a0 = ask(37);
    B.zoo[1] = idx('虎');
    out.虎 = [r0, rent(39)];
    B.zoo[1] = idx('牛');
    out.牛 = [b0, bcost(39)];
    B.zoo[0] = idx('蛇');
    out.蛇 = [a0, ask(37)];
    B.day = 'd3';
    out.赤口 = [r0, rent(39)];
    B.day = 'eve';
    out.花市 = shopv(0);
    return out;
  });
  ok('能力 ' + JSON.stringify(z), z.虎[1] > z.虎[0] && z.牛[1] < z.牛[0] && z.蛇[1] < z.蛇[0] && z.赤口[1] < z.赤口[0] && z.花市 === 40);
  // 搶埋單：自己搶
  const open = (cash) =>
    p.evaluate((cash) => {
      const B = S.board;
      Object.assign(B, { cash, turn: 0, again: 0, pot: 0, items: [[], [], [], []], zoo: [0, 1, 2, 3] });
      B.pos[0] = 30;
      openBill(0);
      upd();
    }, cash);
  await open([1000, 1000, 1000, 1000]);
  ok('未到時間不可以按', await p.locator('[data-a=billme]').isDisabled());
  await shot('bill0');
  await p.click('[data-a=billme]:not([disabled])');
  await shot('bill2');
  let r = await p.evaluate(() => ({ b: S.board.bill, c: S.board.cash, p: S.board.pot }));
  ok('自己付錢並有回禮', r.b.w === 0 && r.p === r.b.v && r.c[1] === 1000);
  await p.click('[data-a=billok]');
  ok('之後輪到下一位', (await p.evaluate(() => S.board.turn)) === 1);
  // 電腦會自己搶
  await open([1000, 1000, 1000, 1000]);
  await p.waitForSelector('[data-a=billok]', { timeout: 6000 });
  ok('電腦搶贏', (await p.evaluate(() => S.board.bill.w)) > 0);
  await shot('bill3');
  await p.click('[data-a=billok]');
  // 現金不夠的人不可以搶，也不會破產
  await open([10, 10, 1000, 10]);
  await p.waitForSelector('[data-a=billok]', { timeout: 6000 });
  r = await p.evaluate(() => ({ w: S.board.bill.w, br: S.board.broke }));
  ok('只有夠錢的人付', r.w === 2 && !r.br.some(Boolean));
  await p.click('[data-a=billok]');
  await open([1000, 0, 0, 0]);
  await p.waitForSelector('.bl1');
  await p.click('[data-a=billno]');
  ok('冇人埋單就請客', (await p.evaluate(() => S.board.bill.w)) === -1);
  // 重新整理後可以繼續
  await p.click('[data-a=billok]');
  await open([1000, 1000, 1000, 1000]);
  await p.reload();
  await p.click('[data-a=oldgo]');
  await p.waitForSelector('[data-a=billok]', { timeout: 8000 });
  ok('重新整理後繼續', 1);
  console.log('festival errs', e);
  await b.close();
})();
