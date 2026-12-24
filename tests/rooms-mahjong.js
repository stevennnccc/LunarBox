// 麻將的座位、抽莊、場風、連莊和連胡：先試規則，再用真的伺服器和幾部模擬手機
require('../js/mj-rules.js');
require('./room-server')(8823, async ({ ROOT, phone, party, go, is }) => {
  const { step, windOf, paid, sync, twin } = globalThis.MjRules;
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
  is('莊家贏：連莊', [m.d, m.r, m.k, m.win], [0, 0, 1, [[1, 1]]]);
  run({ a: 'end', w: -1 });
  is('流局：預設莊家繼續做，連胡斷', [m.d, m.k, m.win], [0, 2, []]);
  run({ a: 'end', w: 2 });
  is('閒家贏：過莊，風位轉一格', [m.k, m.win, ...winds()], [0, [[3, 1]], 3, 0, 1, 2]);
  run({ a: 'end', w: 2 });
  is('同一個人再贏：連胡 2 次', [m.d, m.win], [2, [[3, 2]]]);
  is('兩人同時按只計一次', step(m, { a: 'end', w: 1, h: m.h - 1 }, ok).mj === m);
  run({ a: 'opt', o: 'keep', v: 0 });
  run({ a: 'end', w: -1 });
  is('可以改成流局過莊', [m.d, m.k], [3, 0]);
  run({ a: 'end', w: 1 });
  is('四個座位做完莊，轉南圈', [m.r, m.d, m.lap], [1, 0, 0]);
  for (let i = 0; i < 12; i++) run({ a: 'end', w: (m.d + 1) % 4 });
  is('打完四圈返回東圈', [m.r, m.d, m.lap], [0, 0, 1]);
  is('四個座位都做過莊是一圈，連莊只加局數', [m.q, m.n], [4, 18]);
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
  // 由記帳判斷：每記一筆就是一局
  const MIN = 6e4;
  let tx, now;
  const deal = () => {
      m = undefined;
      tx = [];
      now = 1e9;
      sit(1, 2, 3, 4);
      m = step(m, { a: 'start', how: 'pick', d: 0, h: m.h }, ok, rnd, now).mj;
    },
    pay = (t, f, o = {}) => {
      now += o.gap ?? 5 * MIN;
      const x = { id: 'x' + tx.length, t, f, v: 50, at: now, ...(f.length > 1 ? { z: 1 } : {}) };
      tx.push(x);
      m = paid(m, x, o.when ?? now, tx);
      return x;
    },
    act = (a) => (m = step(m, { a, h: m.h }, ok, rnd, (now += 1000), tx).mj),
    drop = (x) => {
      Object.assign(x, { x: 1, xa: (now += 1000) });
      m = sync(m, tx);
    },
    at = () => [m.d, m.k, m.win];
  deal();
  pay(1, [2, 3, 4]);
  is('自摸：三家一起記，只算一局', at(), [0, 1, [[1, 1]]]);
  pay(1, [2]);
  pay(1, [3], { gap: 1000 });
  is('同一人連胡、不同人付錢：每筆一局', at(), [0, 3, [[1, 3]]]);
  act('join');
  is('分開記的自摸可以合併', at(), [0, 2, [[1, 2]]]);
  pay(1, [4], { gap: 1000 });
  act('join');
  is('第三家也可以合併', [...at(), m.cur.tx.length], [0, 2, [[1, 2]], 3]);
  act('split');
  is('合併錯了可以分開', at(), [0, 3, [[1, 3]]]);
  act('undo');
  is('上一步只取消一局', at(), [0, 2, [[1, 2]]]);
  deal();
  pay(3, [2]);
  is('閒家贏：過莊', at(), [1, 0, [[3, 1]]]);
  pay(1, [2], { gap: 1000 });
  is('一炮多響未合併，當作兩局', at(), [2, 0, [[1, 1]]]);
  act('join');
  is('一炮多響合併，莊家有份就連莊', at(), [
    0,
    1,
    [
      [3, 1],
      [1, 1],
    ],
  ]);
  pay(4, [3]);
  is('完全不同的人不可以合併', twin(m, tx), false);
  deal();
  let x = pay(2, [1]);
  drop(x);
  is('刪了剛才的帳，那一局也取消', at(), [0, 0, []]);
  delete x.x;
  m = sync(m, tx);
  is('復原那筆帳，那一局也回來', at(), [1, 0, [[2, 1]]]);
  const keep = pay(2, [3]);
  drop(x);
  is('刪更早的帳不影響現在', at(), [1, 1, [[2, 2]]]);
  pay(2, [1], { gap: 1000 });
  is('改之前的金額不算新的一局', at(), [1, 1, [[2, 2]]]);
  pay(3, [4], { when: now - 60 * MIN });
  is('離線時記下的舊帳不計', at(), [1, 1, [[2, 2]]]);
  act('undo');
  drop(keep);
  is('按過上一步之後，刪帳不會再改', at(), [1, 0, [[2, 1]]]);
  pay(5, [1]);
  is('不在枱的人收錢不計', at(), [1, 0, [[2, 1]]]);
  m = undefined;
  sit(1, 2, 3, 4);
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
  const first = await mj(A);
  let M = first;
  const nameAt = (i) => ['阿晴', '阿樂', '阿康', '阿美', '阿強'][ids.indexOf(M.p[i])];
  is('大畫面和結果一樣', (await A.textContent('.mje strong')).trim(), nameAt(M.d) + '做莊');
  for (const p of L) await p.click('.mjd');
  for (const p of L) await p.click('[data-a=mjat][data-i=open]');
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
  await A.screenshot({ path: 'mj_open.png' });
  for (const p of L) await p.click('[data-a=mjat].go');
  // 記帳：由 p 給座位 i 的人
  const nm = (id) => ['阿晴', '阿樂', '阿康', '阿美', '阿強'][ids.indexOf(id)],
    give = async (p, id, v, zm) => {
      await p.locator('.who button', { hasText: nm(id) }).click();
      if (zm) await p.click('[data-a=zm][data-i="1"]');
      await p.fill('#amt', String(v));
      await p.click('#give');
    },
    phoneOf = (id) => L[ids.indexOf(id)],
    seat = (k) => M.p[(M.d + k) % 4];
  // 連線正常時，記帳和流局都不會閃出「正在送出」
  await F.evaluate(() => {
    window.flash = 0;
    new MutationObserver(() => {
      if (/正在送出|等待送出/.test(app.textContent)) flash++;
    }).observe(app, { childList: true, subtree: true });
  });
  await A.evaluate(() => {
    window.flash = 0;
    new MutationObserver(() => {
      if (/正在送出|等待送出/.test(app.textContent)) flash++;
    }).observe(app, { childList: true, subtree: true });
  });
  await still(A);
  await A.setViewportSize({ width: 402, height: 714 });
  await A.screenshot({ path: 'mj_strip.png' });
  // 402×714 是 iPhone Safari 有網址列時的可見範圍
  const fits = (p, q) =>
    p.evaluate((q) => {
      const r = [...document.querySelectorAll(q)].at(-1).getBoundingClientRect();
      return scrollY === 0 && r.bottom <= document.getElementById('rx').getBoundingClientRect().top;
    }, q);
  is('一打開不用滑就可以點人', await fits(A, '.who button'));
  // 兩部手機同時按流局，只算一次
  await Promise.all([A, B].map((p) => p.click('[data-a=mjend]')));
  await A.waitForTimeout(400);
  await C.click('[data-a=mjend]'); // 慢一兩秒才按的人
  await A.waitForTimeout(400);
  await h(2);
  is('同時按流局只計一次', [(await mj(C)).d, (await mj(C)).k], [M.d, 1]);
  // 下家自摸，由阿晴（或另一個不是贏家的人）一次記三家
  const w1 = seat(1),
    by = [A, B, C, D].find((p) => p !== phoneOf(w1)),
    oth = [A, B, C, D].filter((p) => p !== phoneOf(w1) && p !== by);
  // 另外兩人已經選好，一齊按：只收第一個
  await by.locator('.who button', { hasText: nm(w1) }).click();
  await by.click('[data-a=zm][data-i="1"]');
  await by.setViewportSize({ width: 402, height: 714 });
  is('選了人和自摸，「記下」也不用滑', await fits(by, '#give'));
  await by.screenshot({ path: 'mj_zimo.png' });
  await by.fill('#amt', '50');
  await by.click('#give');
  await h(3);
  is('自摸一次記三家，不包括旁觀的人', await F.evaluate(() => NET.room.tx.at(-1).f.length), 3);
  M = await mj(A);
  is('閒家自摸：過莊', [M.d, M.k, M.p[M.d] === w1], [(d0() + 1) % 4, 0, true]);
  function d0() {
    return first.d;
  }
  is('一行寫明上一局', (await F.textContent('.mjm')).includes(`上一局${nm(w1)}自摸`));
  await give(oth[0], w1, 50, 1);
  is('再記同一個人自摸，先提示', (await oth[0].textContent('.led [role=alert]')).includes('已經記了'));
  await oth[0].screenshot({ path: 'mj_dup.png' });
  is('未確定就不會記', await A.evaluate(() => NET.room.tx.length), 1);
  await oth[1].evaluate((t) => send({ k: 'tx', f: [NET.me], t, v: 50 }), w1);
  await oth[1].waitForFunction(() => NET.msg.includes('已經記了'));
  is('伺服器也會擋住同時送出的重複', await A.evaluate(() => NET.room.tx.length), 1);
  await oth[0].click('#give');
  await h(4);
  is('連莊和連胡都提醒', await F.locator('.mjm b').allTextContents(), [`${nm(w1)}連莊 1 次`, `${nm(w1)}連胡 2 次`]);
  await still(A);
  await A.screenshot({ path: 'mj_play.png' });
  await F.screenshot({ path: 'mj_watch.png' });
  // 復原那筆帳，局數也一齊復原
  await oth[0].click('[data-a=undo]');
  await h(5);
  is('復原記帳，局數一齊復原', [(await mj(B)).k, await B.locator('.mjm b').count()], [0, 0]);
  // 各人金額不同
  await by.locator('.who button', { hasText: nm(w1) }).click();
  await by.click('[data-a=zm][data-i="1"]');
  await by.fill('#amt', '20');
  await by.click('[data-a=vary]');
  await by.locator('[data-vs]').first().fill('40');
  await by.screenshot({ path: 'mj_vary.png' });
  await by.click('#give'); // 第一下是提示
  await by.click('#give');
  await h(6);
  is(
    '各人金額不同，總數一樣對',
    await F.evaluate((w) => withRoom((L) => [tots()[L.people.findIndex((p) => p.id === w)], tots().reduce((a, b) => a + b)]), w1),
    [230, 0],
  );
  await F.screenshot({ path: 'mj_log.png', fullPage: true });
  // 一炮雙響：分兩次記，再合併
  M = await mj(A);
  const loser = phoneOf(seat(3));
  await give(loser, seat(1), 30);
  await h(7);
  await give(loser, seat(2), 60);
  await h(8);
  await loser.click('[data-a=mjjoin]');
  await h(9);
  is('一炮雙響合併成一局', await F.evaluate(() => [NET.room.mj.last.ws.length, NET.room.mj.k]), [2, 0]);
  is('過莊只過一次', (await mj(A)).d, (M.d + 1) % 4);
  is('連線正常時沒有閃出正在送出', [await A.evaluate(() => flash), await F.evaluate(() => flash)], [0, 0]);
  // 離線也可以記，連線後補回
  const was0 = (await mj(A)).d;
  await B.context().setOffline(true);
  await B.evaluate(() => ws.close());
  const w2 = (await mj(A)).p.find((x, i) => x !== ids[1] && i !== was0 && x !== w1); // 剛剛自摸過的人會先提示，不選他
  await give(B, w2, 10);
  is('離線先在手機轉莊', await B.evaluate(() => look().mj.d), (was0 + 1) % 4);
  await B.context().setOffline(false);
  await B.evaluate(() => wake());
  await h(10);
  is('補回後全部手機一樣', (await mj(F)).d, (was0 + 1) % 4);
  // 局數：一次流局、一次自摸、一次各人金額不同、一次一炮雙響、一次離線
  is('記住打了幾局', await F.evaluate(() => [NET.room.mj.n, NET.room.mj.q]), [5, 0]);
  await go(F, 'settle');
  is('結算也見到', (await F.textContent('#app')).includes('打完 0 圈，共 5 局'));
  await go(F, 'mahjong');
  // 換位：對調之後風位跟座位
  const before = (await mj(B)).p;
  await A.click('[data-a=mjat][data-i=open]');
  await A.click('[data-a=mjat][data-i=seat]');
  await A.click('.sl0');
  await A.click('.sl2');
  await all((p) => String(NET.room.mj.p) !== p && !pending().length, String(before));
  M = await mj(A);
  is('阿晴換了去對家', M.p.indexOf(ids[0]), (before.indexOf(ids[0]) + 2) % 4);
  await A.click('[data-a=mjat].go');
  for (const p of L) await p.click('[data-a=mjat][data-i=open]');
  await check('換位後風位跟座位更新');
  // 設定：關掉場風和連胡，全枱一樣
  await A.click('[data-a=mjat][data-i=fix]');
  await A.click('[data-a=mjopt][data-i=round]');
  await A.click('[data-a=mjopt][data-i=hu]');
  await A.click('[data-a=mjto][data-w=c][data-i="1"]');
  await h(11);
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
  await B.reload();
  await B.click('[data-a=mjat][data-i=open]');
  is('重新整理後一樣', (await said(B)).length, 2);
  is('重新整理不會再播一次', await B.locator('.mjd').count(), 0);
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
  await X.click('[data-a=mjend]');
  await X.click('[data-a=to] >> nth=0');
  await X.click('[data-a=zm][data-i="1"]');
  await X.click('[data-a=amt][data-i="50"]');
  await X.click('#give');
  is('試玩也會由記帳判斷', await X.evaluate(() => [S.mj.win.length, S.tx.at(-1).f.length]), [1, 3]);
  await X.screenshot({ path: 'mj_small_strip.png' });
  await X.click('[data-a=mjat][data-i=open]');
  await X.screenshot({ path: 'mj_small.png', fullPage: true });
  is('窄手機沒有橫向溢出', await X.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await X.setViewportSize({ width: 1440, height: 1000 });
  await X.evaluate(() => scrollTo(0, 0));
  await X.waitForTimeout(100);
  await X.screenshot({ path: 'mj_desktop.png' });
});
