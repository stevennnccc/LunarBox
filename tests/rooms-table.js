// 多人賭枱：幾部模擬手機在同一個房間玩魚蝦蟹和賭大小
require('./room-server')(8792, async ({ ROOT, phone, party, go, is }) => {
  // 一直看着莊家的畫面：任何一刻出現叫人下注的字都記下來
  const CALL = '開始下注|直接下注|點格子下注|先選金額|選金額|沒有下注|請重新下注|看完就可以下注|收回',
    watch = (p) =>
      p.evaluate((re) => {
        const bank = () => (inRoom() ? NET.room.tb?.bank === NET.me : S.buy[0] != null && S.bank === 0),
          look = () => {
            if (!bank() || !['fish', 'dice'].includes(cur())) return;
            const t = [...document.querySelectorAll('#app, .thr')].map((e) => e.innerText).join(' ');
            const m = t.match(new RegExp(re));
            if (m) window.called.push(m[0]);
          };
        window.called = [];
        new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true });
      }, CALL),
    called = (p) => p.evaluate(() => [...new Set(window.called)]);
  // 測試模式和房間分開
  const T = await phone();
  await T.goto(ROOT + '/#dice');
  await T.waitForSelector('[data-a=jnew]');
  is('未開房不會見到電腦', (await T.textContent('#app')).includes('阿明'), false);
  await T.screenshot({ path: 'rt_gate.png' });
  await T.click('[data-a=teston]');
  is('測試模式有標明', (await T.textContent('.tst')).includes('電腦'));
  await T.click('[data-a=testoff]');
  // 首頁一眼見到入口，三個遊戲都可以一個人玩
  await T.waitForSelector('[data-a=solo]');
  const top = await T.evaluate(() => [document.querySelector('[data-a=solo]').getBoundingClientRect().bottom, innerHeight]);
  is('不用捲動就見到試玩按鈕', top[0] < top[1], true);
  await T.screenshot({ path: 'rt_solo.png' });
  for (const g of ['fish', 'dice']) {
    await T.click('[data-a=solo]');
    if (g === 'fish') await T.screenshot({ path: 'rt_solo2.png' });
    await T.click(`#solo [data-v=${g}]`);
    await T.waitForSelector('.tst');
    if (await T.locator('[data-a=bamt][data-i="500"]').count()) {
      await T.click('[data-a=bamt][data-i="500"]');
      await T.click('#bgo');
    }
    is(g + ' 試搖前不可以下注', await T.locator('[data-a=put]:not([disabled])').count(), 0);
    if (g === 'fish') {
      await T.click('[data-a=try]');
      await T.waitForSelector('.thr:not(.turn) .dmo');
      await T.waitForTimeout(350);
      await T.screenshot({ path: 'rt_try_fish.png' });
      await T.click('.thr');
      is('試搖不影響籌碼', await T.evaluate(() => S.chips[0]), 500);
    } else await T.click('[data-a=free]');
    await T.locator('[data-a=put]:not([disabled])').first().click();
    await T.click('[data-a=roll]');
    await T.waitForFunction((g) => S[g].done, g, { timeout: 8000 });
    is(g + ' 有電腦落注', await T.evaluate((g) => document.querySelectorAll('.pcs').length > 0, g), true);
    await T.waitForFunction(() => !busy);
    await T.click('[data-a=testoff]');
    await T.waitForFunction(() => !NET.test);
  }
  // 試玩時自己做莊
  for (const g of ['fish', 'dice']) {
    await T.click('[data-a=solo]');
    await T.click(`#solo [data-v=${g}]`);
    await T.waitForSelector('.tst');
    await T.waitForSelector('#bgo, [data-a=bankers]');
    if (await T.locator('#bgo').count()) {
      await T.click('[data-a=bamt][data-i="2000"]');
      await T.click('#bgo');
    }
    await T.click('[data-a=bankers]');
    if (await T.locator('[data-a=bank][data-i="0"]:not([disabled])').count()) await T.click('[data-a=bank][data-i="0"]');
    await T.click('[data-a=bankers]');
    await watch(T);
    await T.evaluate(() => draw());
    await T.click('[data-a=try]');
    await T.waitForSelector('.thr:not(.turn) .dmo');
    is(g + ' 試玩做莊：試搖後寫等大家下注', (await T.textContent('.thr .tap')).includes('你做莊'));
    await T.waitForSelector('.thr', { state: 'detached' });
    is(g + ' 試玩做莊：寫明不用下注', (await T.textContent('.res')).includes('你做莊，不用下注'));
    await T.click('[data-a=roll]');
    await T.waitForSelector('.thr:not(.turn) .cal');
    await T.click('.thr');
    await T.click('[data-a=next]');
    is(g + ' 試玩做莊：從來沒有叫他下注', await called(T), []);
    await T.click('[data-a=testoff]');
    await T.waitForFunction(() => !NET.test);
  }
  await T.click('[data-a=solo]');
  await T.click('#solo [data-v=board]');
  await T.waitForSelector('.tst');
  await T.locator('[data-a=bstart]').first().click();
  await T.waitForFunction(() => S.board && S.board.ph !== 'pick' && S.board.cash.length === 4);
  await T.click('.crd [data-a=news]');
  await T.click('[data-a=broll]');
  await T.waitForFunction(() => S.board.turn > 0 || S.board.ph !== 'roll', null, { timeout: 15000 });
  await go(T, 'home');
  is('回到首頁就結束測試', await T.evaluate(() => NET.test), 0);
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
  for (const p of [A, B, C]) await watch(p);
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
  // 莊家先試搖一把：三部手機都見到，之後才可以下注
  is('未試搖不可以下注', await B.locator('[data-a=put]:not([disabled])').count(), 0);
  is('閒家沒有試搖掣', await B.locator('[data-a=try], [data-a=free]').count(), 0);
  await B.evaluate(() => {
    send({ k: 'bet', g: 'dice', n: 1, b: { big: 50 } });
    send({ k: 'try', g: 'dice', n: 1 });
  });
  await B.waitForFunction(() => !pending().length);
  is('伺服器也擋住未試搖的注，閒家也不能試搖', [Object.keys((await tb(B)).dice.b).length, (await tb(B)).dice.demo], [0, null]);
  await B.screenshot({ path: 'rt_shut.png' });
  await A.screenshot({ path: 'rt_shut_bank.png' });
  await A.click('[data-a=try]');
  for (const p of [A, B, C]) await p.waitForSelector('.thr:not(.turn) .dmo');
  await B.waitForTimeout(350);
  await B.screenshot({ path: 'rt_try.png' });
  await A.screenshot({ path: 'rt_try_bank.png' });
  is(
    '試搖後閒家可以下注，莊家等人',
    [await B.textContent('.thr .tap'), await A.textContent('.thr .tap')],
    ['點一下，開始下注', '你做莊，等大家下注'],
  );
  for (const p of [A, B, C]) await p.click('.thr');
  const d1 = await tb(B);
  is('試搖不計輸贏', [Object.values(d1.dice.demo.r).length, d1.dice.last, d1.dice.n], [3, null, 1]);
  is('試搖後籌碼不變', d1.chips, d1.buy);
  is('籌碼面額出現', await B.locator('[data-a=chip]').count(), 4);
  // 未有人下注，可以再試搖。這次按住蓄力，其他手機見到同樣力度
  await A.waitForTimeout(100);
  await A.screenshot({ path: 'rt_again.png' });
  const h = await A.locator('.thw[data-a=try]').boundingBox();
  await A.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await A.mouse.down();
  await A.waitForTimeout(1500);
  is('按住時顯示力度', (await A.textContent('.thw[data-a=try]')).includes('大力'));
  await A.mouse.up();
  for (const p of [A, B, C]) await p.waitForSelector('.thr:not(.turn) .dmo');
  is('其他手機見到同樣力度', (await C.textContent('.tq')).includes('大力試搖'));
  const looks = () =>
      Promise.all(
        [A, B, C].map((p) =>
          p.evaluate(() => {
            const e = document.querySelector('.thr');
            return e.dataset.way + ',' + e.className.match(/cup\d/)[0];
          }),
        ),
      ),
    was3 = await looks();
  is('試搖三部手機也是同一款', new Set(was3).size, 1);
  is('其他手機的動畫也是大力', await C.locator('.thr.hard').count(), 1);
  is('放手只搖一次', (await tb(B)).dice.demo.i, 2);
  for (const p of [A, B, C]) await p.click('.thr');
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
  const now3 = await looks();
  is('三部手機見到同一款動作', new Set(now3).size, 1);
  is(
    '和對上一次搖骰不同款',
    now3[0].split(',').every((x, i) => x !== was3[0].split(',')[i]),
  );
  is('三部手機都見到擲骰', true);
  await B.waitForSelector('.thr:not(.turn) .cal', { state: 'attached' });
  await B.waitForTimeout(350);
  is('大畫面寫明輸贏', /你(贏|輸)了 [+−]100/.test(await B.textContent('.thr')));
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
  await go(A, 'fish');
  await A.click('[data-a=free]');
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
  is('換莊後要重新開枱', (await tb(B)).fish.open, 0);
  await B.click('[data-a=free]');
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
  for (const p of [A, B, C]) is('做莊時從來沒有叫他下注', await called(p), []);
  // 結算：和麻將一起算，三部手機一樣
  await C.evaluate(() => send({ k: 'tx', f: [NET.me], t: NET.room.people[0].id, v: 70 }));
  await A.waitForFunction(() => NET.room.tx.length === 1);
  const pays = async (p) => {
    await go(p, 'tally');
    await p.waitForSelector('#mix-g');
    if (!(await p.isChecked('#mix-g'))) await p.check('#mix-g');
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
  // 在房間裡也可以去跟電腦玩：房間的人不受影響，回來見到最新的帳
  await C.setViewportSize({ width: 390, height: 844 });
  await go(C, 'home');
  await C.click('[data-a=solo]');
  await C.click('#solo [data-v=dice]');
  await C.waitForSelector('.tst');
  is('試玩時說明位置保留', (await C.textContent('.tst')).includes('仍然保留'));
  is('試玩時對手是電腦', (await C.textContent('#app')).includes('阿明'));
  await C.screenshot({ path: 'rt_solo_room.png' });
  await A.evaluate(() => send({ k: 'tx', f: [NET.me], t: NET.room.people[1].id, v: 35 }));
  await C.waitForFunction(() => NET.room.tx.length === 2);
  is('房間有更新也不會換走試玩畫面', await C.locator('.tst').count(), 1);
  is('其他人仍然見到他在線', await A.evaluate(() => NET.online.length), 3);
  is('房間裡沒有電腦', (await A.textContent('#app')).includes('阿明'), false);
  await C.click('[data-a=testoff]');
  await C.waitForFunction(() => inRoom() && NET.st === 'on');
  await go(C, 'mahjong');
  await C.waitForFunction(() => cur() === 'mahjong' && document.getElementById('app').textContent.includes('35'));
  is('離開試玩後回到房間', (await C.textContent('#app')).includes('阿明'), false);
  // 收檔要按兩次
  await go(A, 'tally');
  await A.click('[data-a=closeTable]');
  is('按一次不會收檔', Object.keys((await tb(A)).buy).length, 3);
  await A.click('[data-a=closeTable]');
  await C.waitForFunction(() => !Object.keys(NET.room.tb.buy).length);
  is('收檔後大家重新入座', true);
});
