// 多人賭枱：幾部模擬手機在同一個房間玩魚蝦蟹和賭大小
require('./room-server')(8792, async ({ ROOT, phone, party, go, is }) => {
  // 測試模式和房間分開
  const T = await phone();
  await T.goto(ROOT + '/#dice');
  await T.waitForSelector('[data-a=jnew]');
  is('未開房不會見到電腦', (await T.textContent('#app')).includes('阿明'), false);
  await T.screenshot({ path: 'rt_gate.png' });
  await T.click('[data-a=teston]');
  is('測試模式有標明', (await T.textContent('.tst')).includes('電腦'));
  await T.click('[data-a=testoff]');
  await go(T, 'fish');
  await T.waitForSelector('[data-a=teston]');

  const {
    L: [A, B, C],
  } = await party(['阿晴', '阿樂', '阿康']);
  const tb = (p) => p.evaluate(() => NET.room.tb),
    sit = async (p, v) => {
      await p.fill('#bamt', String(v));
      await p.click('#bgo');
      await p.waitForSelector('.dock');
    },
    put = (p, k, n = 1) => p.click(`[data-a=put][data-i="${k}"]`, { clickCount: n });
  for (const p of [A, B, C]) await go(p, 'dice');
  is('房間裡沒有電腦', (await A.textContent('#app')).includes('阿明'), false);
  await sit(A, 2000);
  is('只有一個人時請等', (await A.textContent('.res')).includes('等其他人入座'));
  is('第一個入座的人做莊', (await A.textContent('.bk')).includes('阿晴'));
  await A.screenshot({ path: 'rt_alone.png', fullPage: true });
  await Promise.all([sit(B, 500), sit(C, 300)]);
  await A.waitForFunction(() => Object.keys(NET.room.tb.buy).length === 3);
  is(
    '同時入座都保留',
    Object.values((await tb(A)).buy).sort((a, b) => a - b),
    [300, 500, 2000],
  );
  is('莊家不可以下注', await A.locator('[data-a=put]:not([disabled])').count(), 0);
  is('閒家沒有開骰掣', await B.locator('[data-a=roll]').count(), 0);
  // 同時下注
  await B.click('[data-a=chip][data-i="50"]');
  await Promise.all([put(B, 'big'), put(C, 'small')]);
  await put(B, 'big');
  await A.waitForFunction(
    () => Object.values(NET.room.tb.dice.b).some((b) => b.big === 100) && Object.keys(NET.room.tb.dice.b).length === 2,
  );
  await A.waitForFunction(() => !document.querySelector('[data-a=roll]').disabled);
  await B.waitForFunction(() => !pending().length);
  await A.screenshot({ path: 'rt_bank.png', fullPage: true });
  await B.screenshot({ path: 'rt_bet.png', fullPage: true });
  // 閒家硬要開骰，伺服器不接受
  await B.evaluate(() => send({ k: 'roll', g: 'dice', n: 1 }));
  await B.waitForFunction(() => !pending().length);
  is('只有莊家可以開骰', (await tb(B)).dice.n, 1);
  await A.click('[data-a=roll]');
  for (const p of [A, B, C]) await p.waitForSelector('.thr');
  is('三部手機都見到擲骰', true);
  await B.waitForSelector('.thr .tr b', { state: 'attached' });
  await B.waitForTimeout(100);
  await B.screenshot({ path: 'rt_roll.png' });
  for (const p of [A, B, C]) await p.waitForSelector('[data-a=next]');
  const last = (await tb(A)).dice.last;
  is(
    '結果一樣',
    [(await tb(B)).dice.last, (await tb(C)).dice.last].every((x) => JSON.stringify(x) === JSON.stringify(last)),
  );
  is(
    '輸贏加起來是零',
    Object.values(last.w).reduce((a, b) => a + b),
    0,
  );
  await B.screenshot({ path: 'rt_done.png', fullPage: true });
  for (const p of [A, B, C]) await p.click('[data-a=next]');
  // 照上局
  await B.click('[data-a=same]');
  await A.waitForFunction(() => Object.values(NET.room.tb.dice.b).some((b) => b.big === 100));
  // 莊家賠不起、超過上限、超過本金都不可以
  const tryBet = (p, b, g = 'dice') => p.evaluate(([b, g]) => RoomRules.betError(NET.room, NET.me, g, b, Pay), [b, g]);
  is('莊家賠不起', (await tryBet(B, { t6: 100 })).includes('賠不起'));
  is('超過本金', (await tryBet(C, { small: 900 })).includes('錢不夠'));
  is('不存在的格子', (await tryBet(C, { zzz: 1 })).includes('不對'));
  await C.evaluate(() => send({ k: 'bet', g: 'dice', n: 2, b: { t6: 250 } }));
  await C.waitForFunction(() => !pending().length);
  is('伺服器也擋住', Object.values((await tb(C)).dice.b).length, 1);
  // 兩個遊戲一起玩，莊家換人，改上限
  await go(B, 'fish');
  await put(B, 0);
  await B.waitForFunction(() => !pending().length);
  await A.click('[data-a=bankers]');
  await A.fill('#cap', '80');
  await A.click('[data-a=bankers]');
  await B.waitForFunction(() => NET.room.tb.cap === 80);
  is('超過新上限的注會清除', Object.keys((await tb(B)).dice.b).length, 0);
  is('未超過的注保留', Object.keys((await tb(B)).fish.b).length, 1);
  await A.click('[data-a=bankers]');
  await A.locator('[data-a=bank]', { hasText: '阿樂' }).click();
  await A.click('[data-a=bankers]');
  await B.waitForFunction(() => NET.room.tb.bank === NET.me);
  is('換莊後清空注碼', Object.keys((await tb(B)).fish.b).length, 0);
  await B.waitForFunction(() => document.querySelector('.res').textContent.includes('你做莊'));
  // 莊家離線：其他人可以代開
  await go(C, 'fish');
  await put(C, 2);
  await B.context().setOffline(true);
  await B.evaluate(() => ws?.close());
  await C.waitForSelector('[data-a=roll]:not([disabled])');
  await C.screenshot({ path: 'rt_offline.png', fullPage: true });
  await C.click('[data-a=roll]');
  await C.waitForSelector('[data-a=next]');
  await B.context().setOffline(false);
  await B.evaluate(() => connect());
  await B.waitForFunction(() => NET.st === 'on' && NET.room.tb.fish.n === 2);
  is('回來後不會補播舊的一局', await B.locator('.thr').count(), 0);
  // 隨機玩多局，帳永遠平，沒有人變負數
  for (const p of [A, B, C]) await p.emulateMedia({ reducedMotion: 'reduce' });
  const r = await C.evaluate(async () => {
    const w = (t) => new Promise((r) => setTimeout(r, t)),
      idle = async () => {
        while (pending().length) await w(5);
      };
    for (let i = 0; i < 40; i++) {
      const g = i % 2 ? 'fish' : 'dice';
      send({ k: 'bet', g, n: NET.room.tb[g].n, b: i % 2 ? { [i % 6]: 10 + (i % 7) } : { big: 20, l25: 3 } });
      await idle();
    }
    return 1;
  });
  is('連續改注', r, 1);
  const end = await tb(A);
  is(
    '本金和籌碼總和一樣',
    Object.values(end.buy).reduce((a, b) => a + b),
    Object.values(end.chips).reduce((a, b) => a + b),
  );
  // 結算：和麻將一起算，三部手機一樣
  await C.evaluate(() => send({ k: 'tx', f: [NET.me], t: NET.room.people[0].id, v: 70 }));
  await A.waitForFunction(() => NET.room.tx.length === 1);
  const pays = async (p) => {
    await go(p, 'tally');
    await p.waitForSelector('#mix');
    if (!(await p.isChecked('#mix'))) await p.check('#mix');
    return (await p.locator('.pay').evaluateAll((L) => L.map((x) => x.innerText.replace(/\s+/g, ' ')))).sort();
  };
  is('連同麻將結算一致', await pays(A), await pays(C));
  await A.screenshot({ path: 'rt_tally.png', fullPage: true });
  for (const w of [360, 1440]) {
    await C.setViewportSize({ width: w, height: 860 });
    for (const h of ['fish', 'dice', 'tally']) {
      await go(C, h);
      await C.waitForTimeout(80);
      const o = await C.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (o > 0) is(`${h} ${w} 沒有左右捲動`, o, 0);
    }
    await go(C, 'dice');
    await C.waitForTimeout(80);
    await C.screenshot({ path: `rt_${w}.png`, fullPage: true });
  }
  // 收檔要按兩次
  await go(A, 'tally');
  await A.click('[data-a=closeTable]');
  is('按一次不會收檔', Object.keys((await tb(A)).buy).length, 3);
  await A.click('[data-a=closeTable]');
  await C.waitForFunction(() => !Object.keys(NET.room.tb.buy).length);
  is('收檔後大家重新入座', true);
});
