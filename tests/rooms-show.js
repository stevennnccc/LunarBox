// 行大運：派錢之前，全部手機都要看到過程。終局搶獎池、搶埋單；手快、分頁在背景、離線的情況
require('./room-server')(8834, async ({ party, go, is }) => {
  const { L: P } = await party(['阿晴', '阿樂', '阿詩'], { viewport: { width: 390, height: 664 } });
  for (const p of P) await go(p, 'board');
  await P[0].waitForSelector('[data-a=bstart]');
  await P[0].click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  const seat = async () => {
    const t = await Promise.all(P.map((p) => p.evaluate(() => S.board.turn === 0)));
    return P[t.indexOf(true)];
  };
  const all = (f, x, o) => Promise.all(P.map((p) => p.waitForFunction(f, x, o)));
  await (await seat()).click('.crd [data-a=news]');
  await all(() => S.board.ph === 'roll' && !BD.fly);
  const cash = (p) => p.evaluate(() => [S.board.pot, S.board.cash.reduce((a, x) => a + x)]);
  // 由最後一個人行完，進入第 round 輪
  const round = async (n) => {
    const T = await seat();
    await T.evaluate((n) => {
      Object.assign(S.board, {
        max: 15,
        round: n - 1,
        ph: 'roll',
        again: 0,
        pot: 300,
        cash: [900, 800, 700],
        own: {},
        items: [[], [], []],
      });
      S.board.z = 1; // 下一個就是先行的人，即是新一輪
      end();
      draw();
    }, n);
    await all((n) => S.board.round === n && S.board.ph === 'news' && !BD.fly, n);
    return seat();
  };
  const press = (T, a) =>
    T.evaluate((a) => {
      action(a)({});
      draw();
      return S.board.ph;
    }, a);

  /* ---------- 終局搶獎池 ---------- */
  let T = await round(14);
  is('手快即刻按「睇擲骰」，其他人未看完就不行', await press(T, 'news'), 'news');
  // 直接要求伺服器跳過也不行
  await T.evaluate(() => {
    const st = bdOut();
    st.ph = 'roll';
    ws.send(JSON.stringify({ t: 'bd', base: BD.rev, st, auto: 0 }));
  });
  await T.waitForTimeout(400);
  is('伺服器也不肯跳過', await Promise.all(P.map((p) => p.evaluate(() => S.board.ph))), ['news', 'news', 'news']);
  is('公布的時候未派錢', await cash(P[0]), [300, 2400]);
  await T.waitForSelector('.crd [data-a=news]');
  await T.click('.crd [data-a=news]');
  await all(() => S.board.ph === 'show' && document.querySelector('.crd.show'));
  is('全部手機都見到擲骰，未派錢', await Promise.all(P.map(cash)), [
    [300, 2400],
    [300, 2400],
    [300, 2400],
  ]);
  is('輪到的人不可以跳過', await press(T, 'showok'), 'show');
  // 有人報「看完了」不會令其他手機的卡片重畫
  await P[1].evaluate(() => (document.querySelector('.crd.show').mark = 1));
  await T.waitForSelector('[data-a=showok]', { timeout: 24000 });
  is('動畫沒有由頭再播', await P[1].evaluate(() => document.querySelector('.crd.show')?.mark), 1);
  is('全部人看完才可以繼續', await T.evaluate(() => S.board.seen.rd), [1, 1, 1]);
  const said = await Promise.all(
    P.map((p) => p.evaluate(() => JSON.stringify([showWin(S.board.sh), S.board.sh.t].map((x, k) => (k ? x.flat(2).sort() : bdPid(x)))))),
  );
  is('全部手機同一個贏家和點數', new Set(said).size, 1);
  await P[0].screenshot({ path: 'rshow.png' });
  await T.click('[data-a=showok]');
  await all(() => S.board.ph !== 'show' && document.getElementById('potwin'));
  is('看完才派錢，全部手機都有提示', await Promise.all(P.map(cash)), [
    [0, 3200],
    [0, 3200],
    [0, 3200],
  ]);

  /* ---------- 首尾對決：有人分頁在背景，有人離線 ---------- */
  await all(() => !BD.fly && !anim);
  await (
    await seat()
  ).evaluate(() => {
    if (S.board.ph === 'auc') Object.assign(S.board, { ph: 'roll', auc: null });
    draw();
  });
  await all(() => S.board.ph === 'roll' && !BD.fly);
  T = await round(13);
  const X = P.find((p) => p !== T),
    Y = P.find((p) => p !== T && p !== X);
  await X.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }));
  await Y.context().setOffline(true);
  await Y.evaluate(() => ws?.close());
  await T.waitForFunction(() => S.names.some((_, j) => !bdLive(j)));
  const t0 = Date.now();
  await T.waitForSelector('.crd [data-a=news]', { timeout: 20000 });
  const took = (Date.now() - t0) / 1000;
  is('分頁在背景的人最多等十秒，離線的人不等', took > 5 && took < 13, true);
  await X.evaluate(() => {
    delete document.hidden;
  });
  await T.click('.crd [data-a=news]');
  await T.waitForSelector('[data-a=showok]', { timeout: 24000 });
  await T.screenshot({ path: 'rshow_duel.png' });
  await T.click('[data-a=showok]');
  await T.waitForFunction(() => S.board.ph !== 'show');
  is('對決完現金總數不變', (await cash(T))[1], 2400);
  await Y.context().setOffline(false);
  await Y.waitForFunction(() => NET.st === 'on' && S.board.ph !== 'show', null, { timeout: 20000 });

  /* ---------- 搶埋單：有一部手機還在播別的畫面，未見到張單就不可以開始 ---------- */
  await all(() => !BD.fly && !anim);
  T = await seat();
  const Z = P.find((p) => p !== T);
  await Z.evaluate(() => (anim = true));
  await T.evaluate(() => {
    Object.assign(S.board, { auc: null, ph: 'roll', cash: [900, 800, 700] });
    openBill(300);
    draw();
  });
  await T.waitForTimeout(4500);
  is('有人未見到張單，未可以搶', await T.evaluate(() => S.board.bill.s), 0);
  await Z.evaluate(() => {
    anim = false;
    bdNext();
  });
  await all(() => S.board.bill?.s === 1, null, { timeout: 12000 });
  await Z.click('[data-a=billme]');
  await all(() => S.board.bill?.s === 2);
  is('搶完之後，未看完不可以收起', await press(T, 'billok'), 'bill');
  await T.waitForSelector('[data-a=billok]', { timeout: 8000 });
});
