// 麻將的座位、抽莊、場風、連莊和連胡：先試規則，再用真的伺服器和幾部模擬手機
require('../js/mj-rules.js');
require('./room-server')(8823, async ({ ROOT, phone, party, go, is }) => {
  const { step, windOf } = globalThis.MjRules;
  // 規則
  const ok = (id) => id >= 1 && id <= 5,
    rnd = (n) => Math.floor(Math.random() * n);
  let m;
  const run = (o) => {
      const r = step(m, { h: m?.h || 0, ...o }, ok, rnd);
      if (r.mj) m = r.mj;
      return r.err || '';
    },
    sit = (...p) => p.forEach((who, i) => run({ a: 'sit', who, i, at: m?.p[i] ?? null })),
    winds = () => [0, 1, 2, 3].map((i) => windOf(m, i));
  sit(1, 2, 3);
  is('未坐齊不能開始', !!run({ a: 'start', how: 'bank' }));
  is('同一個位，慢的一個要再選', [!!run({ a: 'sit', who: 4, i: 0, at: null }), m.p[0]], [true, 1]);
  run({ a: 'up', who: 1 });
  is('可以離開座位', m.p, [null, 2, 3, null]);
  sit(1, 2, 3, 4);
  is('手機不會自己抽', step(m, { a: 'start', how: 'seat', h: m.h }, ok).mj === m);
  run({ a: 'start', how: 'pick', d: 0 });
  is('選的人是東', winds(), [0, 1, 2, 3]);
  run({ a: 'end', w: 0 });
  is('莊家贏：連莊', [m.d, m.r, m.k, m.hu], [0, 0, 1, [1, 1]]);
  run({ a: 'end', w: -1 });
  is('流局：預設莊家繼續做，連胡斷', [m.d, m.k, m.hu], [0, 2, null]);
  run({ a: 'end', w: 2 });
  is('閒家贏：過莊，風位轉一格', [m.k, m.hu, ...winds()], [0, [3, 1], 3, 0, 1, 2]);
  run({ a: 'end', w: 2 });
  is('同一個人再贏：連胡 2 次', [m.d, m.hu], [2, [3, 2]]);
  is('兩人同時按只計一次', step(m, { a: 'end', w: 1, h: m.h - 1 }, ok).mj === m);
  run({ a: 'opt', o: 'keep', v: 0 });
  run({ a: 'end', w: -1 });
  is('可以改成流局過莊', [m.d, m.k], [3, 0]);
  run({ a: 'end', w: 1 });
  is('四個座位做完莊，轉南圈', [m.r, m.d, m.lap], [1, 0, 0]);
  for (let i = 0; i < 12; i++) run({ a: 'end', w: (m.d + 1) % 4 });
  is('打完四圈返回東圈', [m.r, m.d, m.lap], [0, 0, 1]);
  run({ a: 'undo' });
  is('上一步', [m.r, m.d, m.lap, m.opt.keep], [3, 3, 0, 0]);
  run({ a: 'sit', who: 1, i: 3, at: 4 });
  is('換位是兩個人對調，莊位不變', [m.p, m.d], [[4, 2, 3, 1], 3]);
  run({ a: 'sit', who: 5, i: 0, at: 4 });
  is('不在枱的人可以代替', m.p, [5, 2, 3, 1]);
  is('不在房間的人不可以坐', !!run({ a: 'sit', who: 9, i: 0, at: 5 }));
  run({ a: 'fix', r: 2, d: 1, c: 4 });
  is('更改', [m.r, m.d, m.k], [2, 1, 4]);
  // 由第三個座位起莊，也要四個人都做過莊才轉圈
  run({ a: 'start', how: 'pick', d: 2 });
  for (let i = 0; i < 3; i++) run({ a: 'end', w: (m.d + 1) % 4 });
  is('未夠四個人做莊', m.r, 0);
  run({ a: 'end', w: (m.d + 1) % 4 });
  is('轉圈由起莊的人計', [m.r, m.d], [1, 2]);
  const east = [0, 0, 0, 0],
    bank = [0, 0, 0, 0];
  sit(1, 2, 3, 4);
  for (let i = 0; i < 8000; i++) {
    east[step(m, { a: 'start', how: 'seat', h: m.h }, ok, rnd).mj.p[0] - 1]++;
    bank[step(m, { a: 'start', how: 'bank', h: m.h }, ok, rnd).mj.d]++;
  }
  is(
    '每人做莊的機會一樣',
    [...east, ...bank].every((x) => Math.abs(x - 2000) < 200),
  );

  // 五部手機
  const { L } = await party(['阿晴', '阿樂', '阿康', '阿美', '阿強']),
    [A, B, C, D, F] = L,
    mj = (p) => p.evaluate(() => NET.room.mj),
    all = (fn, a) => Promise.all(L.map((p) => p.waitForFunction(fn, a))),
    h = (n) => all((n) => NET.room.mj?.h === n && !pending().length, n),
    ids = await Promise.all(L.map((p) => p.evaluate(() => NET.me))),
    still = (p) => p.waitForTimeout(500), // 等進場動畫完，截圖才清楚
    said = (p) => p.evaluate(() => [...document.querySelectorAll('.mjn small + b')].map((e) => e.textContent));
  for (const p of L) await go(p, 'mahjong');
  await still(A);
  await A.screenshot({ path: 'mj_empty.png' });
  for (const p of [A, B, C, F]) await p.click('[data-a=mjat]');
  // 兩個人同時選同一個位，只有一個坐到
  await Promise.all([A, B].map((p) => p.click('[data-a=mjsit][data-i="0"]')));
  await all(() => NET.room.mj?.p.filter((x) => x !== null).length === 1 && !pending().length);
  const s0 = (await mj(A)).p[0],
    [X1, X2] = s0 === ids[0] ? [A, B] : [B, A];
  is('同時選同一個位，只有一個坐到', [ids[0], ids[1]].includes(s0));
  await still(F);
  await F.screenshot({ path: 'mj_sit.png' });
  // 慢的一部可能已經見到對方坐低，所以再直接送一次舊的選擇
  await X2.evaluate(() => {
    MJ.sel = null;
    mjSend({ a: 'sit', who: NET.me, i: 0, at: null });
  });
  is('坐不到的人看到原因', (await X2.textContent('.mjw [role=alert]')).includes('有人坐了'));
  await X2.click('.sl1');
  await all(() => NET.room.mj.p[1] !== null && !pending().length);
  is('坐到先坐低那個人的右手邊', (await X1.textContent('.sl1')).includes('下家'));
  // 阿康自己坐，阿美由阿康代選
  await C.click('.emp >> nth=0');
  await C.waitForFunction(() => NET.room.mj.p.includes(NET.me));
  await C.locator('[data-a=mjsel]', { hasText: '阿美' }).click();
  await C.click('.emp');
  await all(() => !NET.room.mj.p.includes(null));
  is('可以代人選位', (await mj(D)).p.includes(ids[3]));
  await still(A);
  await A.screenshot({ path: 'mj_full.png', fullPage: true });
  await A.click('[data-a=mjdraw][data-i=bank]');
  await Promise.all([A, B, F].map((p) => p.waitForSelector('.mjd')));
  is('每部手機都看到抽的過程', true);
  await A.waitForTimeout(1500);
  await A.screenshot({ path: 'mj_flip.png' });
  await A.waitForTimeout(2200);
  await A.screenshot({ path: 'mj_draw.png' });
  let M = await mj(A);
  const nameAt = (i) => ['阿晴', '阿樂', '阿康', '阿美', '阿強'][ids.indexOf(M.p[i])];
  is('大畫面和結果一樣', (await A.textContent('.mje strong')).trim(), nameAt(M.d) + '做莊');
  for (const p of L) await p.click('.mjd');
  const check = async (t) => {
    M = await mj(A);
    const want = ids.slice(0, 5).map((id) => {
      const i = M.p.indexOf(id),
        r = '東南西北'[M.r] + '圈';
      return i < 0 ? [r] : [r, '東南西北'[windOf(M, i)] + '位'];
    });
    is(t, await Promise.all(L.map(said)), want);
  };
  await check('每人看到自己的風位，不打的人看到場風');
  const win = (p, i) => p.click(`[data-a=mjend][data-i="${i}"]`);
  // 兩部手機同時按，只過一次
  const d0 = M.d;
  await Promise.all([A, B].map((p) => win(p, (d0 + 1) % 4)));
  await h(2);
  is('同時按只計一次', (await mj(C)).d, (d0 + 1) % 4);
  await win(C, (d0 + 1) % 4);
  await h(3);
  is('連莊和連胡都提醒', await D.locator('.mjk b').allTextContents(), [
    `${nameAt((d0 + 1) % 4)}連莊 1 次`,
    `${nameAt((d0 + 1) % 4)}連胡 2 次`,
  ]);
  await still(A);
  await A.screenshot({ path: 'mj_play.png' });
  await F.screenshot({ path: 'mj_watch.png' });
  await A.click('[data-a=mjundo]');
  await h(4);
  is('上一步所有手機一樣', [(await mj(B)).k, await B.locator('.mjk').count()], [0, 0]);
  // 離線也可以記，連線後補回
  await B.context().setOffline(true);
  await B.evaluate(() => ws.close());
  await win(B, (d0 + 2) % 4);
  is('離線先在手機轉莊', await B.evaluate(() => look().mj.d), (d0 + 2) % 4);
  await B.context().setOffline(false);
  await B.evaluate(() => wake());
  await h(5);
  // 換位：對調之後風位跟座位
  const before = (await mj(B)).p;
  await A.click('[data-a=mjat][data-i=seat]');
  await A.click('.sl0');
  await A.click('.sl2');
  await all((p) => String(NET.room.mj.p) !== p && !pending().length, String(before));
  M = await mj(A);
  is('阿晴換了去對家', M.p.indexOf(ids[0]), (before.indexOf(ids[0]) + 2) % 4);
  await A.click('[data-a=mjat].go');
  await check('換位後風位跟座位更新');
  // 設定：關掉場風和連胡，全枱一樣
  await A.click('[data-a=mjat][data-i=fix]');
  await A.click('[data-a=mjopt][data-i=round]');
  await A.click('[data-a=mjopt][data-i=hu]');
  await A.click('[data-a=mjto][data-w=c][data-i="1"]');
  await h(6);
  await still(A);
  await A.screenshot({ path: 'mj_fix.png', fullPage: true });
  is(
    '關掉場風之後，其他手機也不顯示',
    (await said(D)).map((x) => x.at(-1)),
    ['位'],
  );
  await A.click('[data-a=mjopt][data-i=round]');
  await A.click('[data-a=mjat].go');
  // 移除一個正在打的人，座位仍然有名，之後由阿強代替
  await D.context().setOffline(true);
  await D.evaluate(() => ws.close());
  await A.waitForFunction(() => NET.online.length === 4);
  const host = A;
  await go(host, 'players');
  const k = await host.evaluate(() => look().people.findIndex((p) => p.name === '阿美'));
  await host.click(`[data-a=del][data-i="${k}"]`);
  await host.click(`[data-a=del][data-i="${k}"]`);
  await B.waitForFunction(() => RoomRules.members(NET.room).length === 4);
  is('離開的人仍在座位', (await B.textContent('.mjs')).includes('阿美（已離開）'));
  await F.click('[data-a=mjat][data-i=seat]');
  await F.locator('[data-a=mjsel]', { hasText: '你' }).click();
  await F.locator('[data-a=mjsit]', { hasText: '阿美' }).click();
  await B.waitForFunction((id) => NET.room.mj.p.includes(id), ids[4]);
  is('阿強代替了阿美', (await B.textContent('.mjs')).includes('阿強'));
  // 重新整理後一樣
  const was = await said(B);
  await B.reload();
  await B.waitForSelector('.mjn');
  is('重新整理後一樣', await said(B), was);
  is('重新整理不會再播一次', await B.locator('.mjd').count(), 0);
  // 記帳照舊
  await B.locator('.who button', { hasText: '阿晴' }).click();
  await B.fill('#amt', '50');
  await B.click('#give');
  await F.waitForFunction(() => NET.room.tx.length === 1);
  is('記帳照舊', true);
  is('沒有橫向溢出', await B.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);

  // 測試模式：窄手機、減少動態效果
  const X = await phone({ viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });
  await X.goto(ROOT + '/');
  await X.evaluate(() => {
    NET.test = 1;
    location.hash = 'mahjong';
  });
  await X.click('[data-a=mjat]');
  await X.click('.sl0');
  is('電腦自動坐滿', await X.evaluate(() => S.mj.p.includes(null)), false);
  await X.screenshot({ path: 'mj_small_seat.png', fullPage: true });
  await X.click('[data-a=mjdraw][data-i=seat]');
  await X.waitForSelector('.mjd');
  await X.waitForTimeout(100);
  await X.screenshot({ path: 'mj_small_draw.png' });
  await X.click('.mjd');
  for (let i = 0; i < 3; i++) await X.click('.mjs .dlr');
  await X.screenshot({ path: 'mj_small.png', fullPage: true });
  is('窄手機沒有橫向溢出', await X.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await X.setViewportSize({ width: 1440, height: 1000 });
  await X.evaluate(() => scrollTo(0, 0));
  await X.waitForTimeout(100);
  await X.screenshot({ path: 'mj_desktop.png' });
});
