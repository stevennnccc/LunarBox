// 行大運的提示和下注：減注不影響其他注、看完結果才派錢、看視窗時不彈通知、同一個通知不重複、棋子不重疊
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, a, w = true) => {
      const ok = JSON.stringify(a) === JSON.stringify(w);
      console.log((ok ? 'ok   ' : 'FAIL ') + n, ok ? '' : `得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(w)}`);
      if (!ok) errs.push(n);
    };
  const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(process.env.ROOT + '/index.html#board');
  await p.click('[data-a=bstart]');
  const set = (x) =>
    p.evaluate((x) => {
      turnOff();
      Object.assign(S.board, { ph: 'roll', turn: 0, cas: null, sub: '', fx: '', toast: '', foc: -1, jail: [0, 0, 0, 0] }, x);
      draw();
      clearTimeout(tm);
    }, x);

  /* ---------- 減注 ---------- */
  await set({
    ph: 'cas',
    cash: [1000, 1000, 1000, 1000],
    pot: 0,
    cas: { my: [100, 0, 150, 0, 0, 0], v: 50, rd: [0, 0, 0, 0], bt: [0, 0, 0, 0] },
  });
  const my = () => p.evaluate(() => S.board.cas.my);
  await p.click('[data-a=cless][data-i="2"]');
  is('「－」只減那一格，減一個籌碼', await my(), [100, 0, 100, 0, 0, 0]);
  await p.click('[data-a=cface][data-i="0"]', { button: 'right' });
  is('電腦按右鍵減一個籌碼', await my(), [50, 0, 100, 0, 0, 0]);
  await p.click('[data-a=cface][data-i="3"]', { button: 'right' });
  is('沒有押的格按右鍵不會變', await my(), [50, 0, 100, 0, 0, 0]);
  await p.click('[data-a=cdel][data-i="2"]');
  is('✕ 取消一格，其他照舊', await my(), [50, 0, 0, 0, 0, 0]);

  /* ---------- 看視窗時不彈通知 ---------- */
  await set({ turn: 1 });
  const notes = () => p.locator('#itfx, #bb, #cashin, #myturn, #potwin').count();
  await p.evaluate(() => rankOpen());
  await p.evaluate(() => {
    itShow([{ n: 99, k: 13, y: 'use', i: 1, j: 2, v: 0, c: 1 }]);
    moneyShow([{ y: 'go', i: 0, j: 0, v: 200 }]);
    Object.assign(S.board, { own: { 1: [1, 2, 0] }, toast: '阿明起到兩層', foc: 1 });
    draw();
    clearTimeout(tm);
  });
  is('看資產排名時沒有通知', await notes(), 0);
  await p.evaluate(() => {
    S.board.turn = 0;
    draw();
    clearTimeout(tm);
  });
  is('輪到自己：視窗頂寫明，不彈通知', [await p.locator('#evd .callb').count(), await notes()], [1, 0]);
  await p.evaluate(() => {
    S.board.turn = 1;
    document.getElementById('evd').close();
  });
  await p.waitForSelector('#evd', { state: 'detached' });
  await p.evaluate(() => (draw(), clearTimeout(tm)));
  is('關閉之後不會補播', await notes(), 0);

  /* ---------- 起樓的通知只出一次 ---------- */
  await set({ turn: 1, toast: '志豪起到三層', foc: 1 });
  is('起樓有通知', await p.locator('#bb').count(), 1);
  await p.waitForTimeout(3500);
  await p.evaluate(() => (draw(), clearTimeout(tm)));
  is('再重畫不會重複', await p.locator('#bb').count(), 0);

  /* ---------- 棋子 ---------- */
  const near = await p.evaluate(() => {
    const n = C.length,
      out = [];
    for (const pos of [
      [1, n - 1, 0, 2],
      [9, 10, 11, 9],
      [0, 0, 0, 0],
      [10, 10, 11, 9],
    ]) {
      S.board.pos = pos;
      draw();
      clearTimeout(tm);
      for (const e of document.querySelectorAll('.pw, .pan, #wd')) e.style.transition = 'none';
      const q = [...document.querySelectorAll('.pw:not([hidden]) .tkn')].map((e) => e.getBoundingClientRect());
      q.forEach((a, i) =>
        q.slice(i + 1).forEach((c) => {
          const d = Math.hypot(a.x + a.width / 2 - c.x - c.width / 2, a.y + a.height / 2 - c.y - c.height / 2);
          if (d < (a.width + c.width) / 2 - 1) out.push([pos.join(), Math.round(d), Math.round(a.width)]);
        }),
      );
    }
    return out;
  });
  is('角落附近的棋子不重疊', near, []);

  /* ---------- 我的舖 ---------- */
  await set({ turn: 1, pos: [0, 0, 0, 0], own: { 1: [0, 3, 0], 8: [1, 4, 0] } });
  await p.click('.myl');
  is(
    '「我的舖」：自己的亮起，其他變暗，中間寫總數',
    await p.evaluate(() => [
      document.querySelectorAll('.sq.sel').length,
      document.querySelectorAll('.sq.dim').length === C.length - 1,
      document.querySelector('.asum').textContent.includes('舖位 1 間') && document.querySelector('.asum').textContent.includes('樓 3 層'),
      getComputedStyle(document.querySelector('.sq.sel small')).display,
    ]),
    [1, true, true, 'block'],
  );
  await p.click('.myl');
  is('再按一次就回復', await p.locator('.asum').count(), 0);
  await p.click('.myl');
  await set({ turn: 0 });
  is('輪到自己擲骰就自動回復', await p.locator('.asum').count(), 0);

  /* ---------- 起樓、花市 ---------- */
  await p.evaluate(() => {
    S.board.own[1][1] = 4;
    built(0, 1);
    draw();
    clearTimeout(tm);
  });
  is(
    '起樓：那一格發光，寫明由幾多層到幾多層',
    [await p.locator('.sq.upg').count(), /3層.*大酒樓/.test(await p.textContent('#bb'))],
    [1, true],
  );
  await set({ ph: 'shop', goods: [0, 1, 2, 3, 4], items: [[], [], [], []], sn: 0, cash: [1000, 1000, 1000, 1000] });
  await p.click('[data-a=shop][data-i="0"]');
  is(
    '買完一件，可以再買一件',
    await p.evaluate(() => [S.board.ph, document.querySelector('.nowl').textContent.includes('仲可以買 1 件')]),
    ['shop', true],
  );
  await p.click('[data-a=shop][data-i="1"]');
  is('買夠兩件就完結', await p.evaluate(() => [S.board.ph !== 'shop', S.board.items[0].length]), [true, 2]);
  await p.evaluate(() => (itOff(), clearTimeout(tm)));

  /* ---------- 大事卡 ---------- */
  await set({ ph: 'news', news: 0, pos: [0, 0, 0, 0] });
  const card = await p.evaluate(() => {
    const a = document.querySelector('.cbox > .crd'),
      q = a.getBoundingClientRect(),
      c = document.getElementById('cam').getBoundingClientRect();
    draw();
    clearTimeout(tm);
    const e = document.querySelector('.cbox > .crd');
    return [Math.abs(q.left + q.width / 2 - c.left - c.width / 2) < 3, getComputedStyle(e).animationName];
  });
  is('卡片置中，重畫時不會再彈一次', card, [true, 'none']);
  console.log('errs', errs);
  await b.close();
})();
