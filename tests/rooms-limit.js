// 魚蝦蟹和賭大小的下注限時：伺服器計時、封盤、改時間、莊家離線或太久沒有開骰
require('./room-server')(8843, async ({ ROOT, phone, party, go, is }) => {
  const {
      L: [A, B, C],
    } = await party(['阿晴', '阿樂', '大埔珍珍姨媽'], { viewport: { width: 360, height: 740 } }),
    P = [A, B, C],
    idle = (p) => p.waitForFunction(() => !pending().length),
    tb = (p) => p.evaluate(() => NET.room.tb),
    left = (p) => p.evaluate(() => tbNow().sec),
    line = (p) => p.textContent('#btk'),
    raw = (p, op) => p.evaluate((op) => send(op), op),
    skip = async (p) => {
      await p.waitForSelector('.thr:not(.turn) .cal');
      await p.click('.thr');
      await p.waitForSelector('[data-a=next]');
      await p.click('[data-a=next]');
    };
  for (const p of P) await p.emulateMedia({ reducedMotion: 'reduce' });
  for (const p of P) {
    await raw(p, { k: 'buyin', v: p === A ? 9000 : 1000 });
    await idle(p);
    await go(p, 'fish');
  }
  await A.waitForSelector('[data-a=free]:not([disabled])');
  await A.click('[data-a=free]');
  await B.waitForSelector('[data-a=put]:not([disabled])');
  /* 未有人下注：不計時，也不會自己開 */
  is('預設 30 秒', (await tb(A)).sec, 30);
  is('未有人下注就未開始計', [await line(B), (await tb(B)).fish.t0 || 0], ['有人下注就開始計，限時 30 秒', 0]);
  /* 改時間 */
  await B.click('[data-a=bankers]');
  await B.screenshot({ path: 'rl_set.png' });
  await B.click('[data-a=bsec][data-i="15"]');
  is('設定頁標明選了哪個', await B.getAttribute('[data-a=bsec][data-i="15"]', 'aria-pressed'), 'true');
  await B.click('[data-a=bankers]');
  await A.waitForFunction(() => NET.room.tb.sec === 15);
  is('全部手機見到新的限時', (await C.textContent('.bk')).includes('15 秒'));
  await raw(C, { k: 'rule', den: [10, 20, 50, 100], cap: 0, sec: 7 });
  await idle(C);
  is('伺服器不收亂填的時間', (await tb(C)).sec, 15);
  /* 第一注開始計時，三部手機一致，手機時鐘不準也一樣 */
  await C.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() - 300000;
    NET.skew += 300000;
  });
  await B.click('[data-a=put][data-i="2"]');
  await A.waitForFunction(() => NET.room.tb.fish.t0);
  await B.waitForTimeout(400);
  const L = await Promise.all(P.map(left));
  is('三部手機同一個倒數', Math.max(...L) - Math.min(...L) < 0.6 && L[0] > 12 && L[0] <= 15, true);
  is('莊家見到在等人，不是叫他下注', /等大家下注：1／2 人/.test(await A.textContent('.res')));
  is('莊家和閒家都見到倒數', [/剩 \d+ 秒/.test(await line(A)), /剩 \d+ 秒/.test(await line(B))], [true, true]);
  await B.screenshot({ path: 'rl_run.png' });
  // 途中改時間，這一局不變
  await raw(A, { k: 'rule', den: [10, 20, 50, 100], cap: 0, sec: 60 });
  await idle(A);
  is('途中改時間，這局照舊', [(await tb(A)).sec, (await tb(A)).fish.s], [60, 15]);
  await raw(A, { k: 'rule', den: [10, 20, 50, 100], cap: 0, sec: 15 });
  /* 最後五秒才轉紅 */
  is('平時不轉紅', await B.locator('#btk .low').count(), 0);
  await B.waitForSelector('#btk .low', { timeout: 15000 });
  is('最後五秒轉紅', (await left(B)) <= 5.2);
  await B.screenshot({ path: 'rl_low.png' });
  /* 封盤 */
  await Promise.all(P.map((p) => p.waitForFunction(() => tbNow()?.shut, null, { timeout: 9000 })));
  await B.waitForTimeout(400);
  is(
    '封盤後不能下注、跟買、收回、減注',
    await B.locator(
      '[data-a=put]:not([disabled]), [data-a=follow], [data-a=back], [data-a=wipe], [data-a=less], [data-a=unbet], [data-a=chip]',
    ).count(),
    0,
  );
  is('沒下注的人知道今局沒有參加', (await C.textContent('.res')).includes('你這局沒有下注'));
  is(
    '莊家見到可以開骰',
    [(await A.textContent('.res')).includes('請開骰'), await A.locator('[data-a=roll]:not([disabled])').count()],
    [true, 1],
  );
  is('閒家未可以代開', await B.locator('[data-a=roll]').count(), 0);
  await B.screenshot({ path: 'rl_shut.png' });
  await A.screenshot({ path: 'rl_shut_bank.png' });
  await B.waitForTimeout(1600);
  await raw(C, { k: 'bet', g: 'fish', n: 1, b: { 0: 50 } });
  await raw(B, { k: 'bet', g: 'fish', n: 1, b: { 2: 500 } });
  await raw(B, { k: 'bet', g: 'fish', n: 1, b: {} });
  await raw(B, { k: 'roll', g: 'fish', n: 1 });
  await idle(B);
  await idle(C);
  is('伺服器拒收遲到的注，閒家也不能開骰', [Object.values((await tb(A)).fish.b), (await tb(A)).fish.n], [[{ 2: 10 }], 1]);
  /* 莊家太久沒有開：其他人可以代開 */
  await B.waitForSelector('[data-a=roll]:not([disabled])', { timeout: 12000 });
  is('寫明可以代開', (await B.textContent('.res')).includes('代莊家開骰'));
  await B.click('[data-a=roll]');
  await Promise.all(P.map(skip));
  const t = await tb(A);
  is(
    '下注的人照計，沒下注的人不計',
    [Object.keys(t.fish.last.w).length, t.chips[3], Object.values(t.chips).reduce((a, b) => a + b)],
    [2, 1000, 11000],
  );
  /* 新一局：沒有人下注就一直等，不會自己開 */
  await B.waitForTimeout(1500);
  is('新一局未計時', [(await tb(B)).fish.n, (await line(B)).includes('有人下注就開始計')], [2, true]);
  /* 莊家離線：封盤後自動開 */
  await A.context().setOffline(true);
  await A.evaluate(() => ws?.close());
  await B.waitForFunction(() => NET.online.length === 2);
  await B.click('[data-a=put][data-i="1"]');
  await Promise.all([B, C].map((p) => p.waitForFunction(() => NET.room.tb.fish.n === 3, null, { timeout: 24000 })));
  is('莊家離線，封盤後自動開一次', (await tb(B)).fish.last.n, 2);
  await A.context().setOffline(false);
  await A.evaluate(() => connect());
  await A.waitForFunction(() => NET.st === 'on');
  await Promise.all([B, C].map(skip));
  /* 不限時 */
  await raw(B, { k: 'rule', den: [10, 20, 50, 100], cap: 0, sec: 0 });
  await idle(B);
  await B.click('[data-a=put][data-i="1"]');
  await idle(B);
  is('不限時就沒有倒數', [await B.locator('#btk').count(), await B.evaluate(() => tbNow().sec === Infinity)], [0, true]);
  if (await A.locator('[data-a=next]').count()) await A.click('[data-a=next]');
  is('不限時照樣可以由莊家開', await A.locator('[data-a=roll]:not([disabled])').count(), 1);

  /* 跟電腦試玩 */
  const T = await phone();
  await T.emulateMedia({ reducedMotion: 'reduce' });
  await T.goto(ROOT + '/');
  await T.click('[data-a=solo]');
  await T.click('#solo [data-v=dice]');
  await T.click('[data-a=bamt][data-i="500"]');
  await T.click('#bgo');
  await T.click('[data-a=free]');
  is('試玩：未下注不計時', (await line(T)).includes('有人下注就開始計'));
  await T.click('[data-a=put][data-i=big]');
  is('試玩：下注就開始計', /剩 \d+ 秒/.test(await line(T)));
  await T.evaluate(() => (S.dice.t0 -= 26000));
  await T.waitForSelector('.thr', { timeout: 9000 });
  is('試玩：電腦做莊，夠鐘自動開骰', await T.evaluate(() => S.dice.done), 1);
  await skip(T);
  await T.waitForTimeout(700);
  is('試玩：下一局等我下注才計', await T.evaluate(() => S.dice.t0), 0);
});
