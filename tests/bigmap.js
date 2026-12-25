// 大地圖：走路次序、過起點、後退、格子位置、整盤玩到完場
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, ok, x = '') => {
      console.log((ok ? 'ok   ' : 'FAIL ') + n, ok ? '' : x);
      if (!ok) errs.push(n);
    };
  const p = await b.newPage({ viewport: { width: 1440, height: 860 }, reducedMotion: 'reduce' });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(process.env.ROOT + '/index.html#board');
  await p.click('[data-a=big][data-i="1"]');
  is('大地圖有自己的輪數選項', (await p.locator('[data-a=max]').allTextContents()).join() === '15 輪,25 輪,35 輪,50 輪,70 輪');
  is('轉地圖後選了其中一個輪數', (await p.locator('[data-a=max][aria-pressed=true]').count()) === 1);
  // 自己填輪數
  const go = p.locator('[data-a=bstart]'),
    max = () => p.evaluate(() => S.board.max);
  await p.locator('#maxv').pressSequentially('42');
  is(
    '自己填輪數',
    (await max()) === 42 && (await p.locator('[data-a=max][aria-pressed=true]').count()) === 0 && (await go.isEnabled()),
    await max(),
  );
  await p.click('[data-a=big][data-i="0"]');
  is('轉地圖不會洗走自己填的輪數', (await max()) === 42 && (await p.inputValue('#maxv')) === '42');
  await p.click('[data-a=big][data-i="1"]');
  for (const bad of ['9', '101', '0']) {
    await p.fill('#maxv', bad);
    is(`填 ${bad} 有提示，也開始不到`, (await p.textContent('#maxe')).includes('10 至 100') && (await go.isDisabled()));
  }
  await p.click('[data-a=big][data-i="0"]');
  is('填錯後重畫，提示仍在', (await go.isDisabled()) && (await p.inputValue('#maxv')) === '0');
  await p.click('[data-a=big][data-i="1"]');
  await p.fill('#maxv', '');
  is('清空就用回預設', (await max()) === 25 && (await go.isEnabled()));
  await p.fill('#maxv', '12');
  is('短盤的終局提示跟着改', (await p.textContent('.fh')).includes('最後 5 輪'));
  await p.click('[data-a=max][data-i="50"]');
  is('按選項會清走自己填的', (await max()) === 50 && (await p.inputValue('#maxv')) === '');
  is('藏彩蛋用選了的地圖', await p.evaluate(() => C.length === N + MORE.length));
  is('彩蛋規則的格數和三張地圖一樣', await p.evaluate(() => EggRules.SIZES.every((n, k) => n === N + mapMore(k).length)));
  // 特大地圖：可以藏在新格，轉回細地圖會提示
  await p.click('[data-a=big][data-i="2"]');
  await p.click('[data-a=egnew]');
  is('可以藏在特大地圖任何一格', (await p.locator('.ering > button').count()) === 60);
  await p.click('.ering > [data-i="57"]');
  is(
    '寫明揀了哪格',
    (await p.textContent('.emid')).includes('荔枝碗') || (await p.textContent('.emid')).includes('利是'),
    await p.textContent('.emid'),
  );
  await p.click('[data-g=ok]');
  await p.click('[data-a=big][data-i="1"]');
  is('轉了細一級的地圖，寫明會搬格', (await p.textContent('.egr')).includes('搬去另一格'));
  for (const big of [2, 1]) {
    const t = big > 1 ? '特大地圖：' : '大地圖：';
    await p.click(`[data-a=big][data-i="${big}"]`);
    await p.click('[data-a=bstart]');
    await p.waitForSelector('.sq');
    const r = await p.evaluate(() => {
      clearTimeout(tm);
      const B = S.board,
        L = C.length,
        o = { len: L, more: mapMore(S.board.big).length };
      o.once = new Set(ROUTE).size === L && ROUTE.length === L && ROUTE.every((c) => C[c]);
      // 右邊和左邊一樣長，四個角仍然是起點、差館、大橋口岸、茶餐廳
      o.corner = ROUTE.filter((c) => !edge(c)[1])
        .map((c) => C[c][1])
        .join('');
      o.loop = ROUTE.every((c) => stepOf(c, L) === c && stepOf(stepOf(c, 7), -7) === c);
      // 每格的位置不重疊，相鄰的格貼住
      const at = ROUTE.map((c) => document.querySelector(`.sq[data-i="${c}"]`).getBoundingClientRect());
      o.places = new Set(at.map((q) => Math.round(q.left) + ',' + Math.round(q.top))).size === L;
      o.next = at.every((q, k) => {
        const n = at[(k + 1) % L];
        return Math.max(Math.abs(q.left - n.left), Math.abs(q.top - n.top)) < 1.1 * Math.max(q.width, q.height);
      });
      const { left, top, right, bottom } = document.querySelector('.world').getBoundingClientRect();
      o.inside = at.every((q) => q.left >= left - 1 && q.top >= top - 1 && q.right <= right + 1 && q.bottom <= bottom + 1);
      // 走完一圈只過一次起點
      Object.assign(B, { turn: 0, ph: 'roll', block: -1, fx: '', jail: [0, 0, 0, 0], own: {} });
      B.pos[0] = ROUTE[L - 3];
      B.d = [2, 3];
      B.cash[0] = 5000;
      const go = goPay(0),
        path = walk(0, false);
      o.path = path.join() === [L - 2, L - 1, 0, 1, 2].map((k) => ROUTE[k]).join();
      o.paid =
        B.cash[0] === 5000 + go &&
        go === [MONEY.go, MONEY.goBig, MONEY.goMax][B.big] + (zo(0, '鼠') ? ZV.起點 : 0) + (B.day === 'd1' ? 88 : 0);
      // 由新的格去標準地圖的格：越過起點才派錢
      const cash = (from, to) => {
        B.pos[0] = from;
        const c = B.cash[0];
        gotoCell(0, to);
        return B.cash[0] - c;
      };
      o.ahead = cash(40, 16) === 0; // 高士德去新馬路，未過起點
      o.over = cash(44, 9) === go; // 媽閣去紅街市，過起點
      o.groups = Object.keys(GC)
        .filter((g) => g > 'H' && (g < 'K' || S.board.big > 1))
        .every((g) => grp(g).length === 3);
      return o;
    });
    is(t + '格數', r.len === 40 + r.more, r.len);
    for (const [k, n] of [
      ['once', '每格在路上出現一次'],
      ['loop', '走一圈返回原位，後退正確'],
      ['places', '格子不重疊'],
      ['next', '下一格就在旁邊'],
      ['inside', '所有格都在地圖內'],
      ['path', '擲骰沿新次序行走'],
      ['paid', '過起點只派一次'],
      ['ahead', '未過起點不派錢'],
      ['over', '越過起點派錢'],
      ['groups', '新顏色區各三間'],
    ])
      is(t + n, r[k]);
    is(t + '四個角不變', r.corner === 'sqby', r.corner);

    if (big > 1) {
      is('電腦玩特大地圖是打橫的，窄畫面是打直的', await p.evaluate(() => mapW() > mapH()));
      await p.screenshot({ path: 'bigmap_max.png' });
      await p.setViewportSize({ width: 700, height: 860 });
      await p.waitForFunction(() => mapW() < mapH());
      await p.setViewportSize({ width: 1440, height: 860 });
      await p.waitForFunction(() => mapW() > mapH());
      await p.evaluate(() => {
        A.again();
        draw();
      });
    }
  }
  // 重新載入，地圖不變
  await p.evaluate(() => {
    Object.assign(S.board, { ph: 'roll', own: { 47: [0, 0, 0] }, pos: [47, 44, 40, 0], turn: 0 });
    draw();
    clearTimeout(tm);
  });
  await p.reload();
  await p.click('[data-a=oldgo]');
  is('重新載入後仍是大地圖', (await p.locator('.sq').count()) === 48 && (await p.locator('#at0').textContent()) === '新口岸');
  await p.click('.card [data-a=again], .foot [data-a=again]');
  is('再玩一盤，仍然選了大地圖', (await p.locator('[data-a=big][data-i="1"]').getAttribute('aria-pressed')) === 'true');
  await p.click('[data-a=big][data-i="0"]');
  await p.click('[data-a=bstart]');
  await p.waitForSelector('.sq');
  is('轉回標準，返回 40 格', (await p.locator('.sq').count()) === 40);
  await b.close();
  console.log('errs', errs);
  process.exit(errs.length ? 1 : 0);
})();
