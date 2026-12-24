// 全晚總結算：先試計算，再用真的伺服器和幾部模擬手機
require('../js/due-rules.js');
require('./room-server')(8871, async ({ phone, party, go, is }) => {
  const K = globalThis.DueRules;
  let k = 0;
  const op = (r, a, o = {}) => K.step(r, { id: 'op' + ++k, a, ...o }, 1, 1000 + k),
    tx = (f, t, v) => ({ id: 't' + ++k, f, t, v, at: k }),
    edges = (r) => K.view(r).edges,
    fresh = () => ({ tx: [tx([1, 2, 3], 4, 100), tx([4], 1, 30)], tb: { buy: { 1: 500, 2: 500 }, chips: { 1: 400, 2: 600 } } });
  let r = fresh();
  is('兩邊加起來', K.view(r).all, { 1: -170, 3: -100, 4: 270 });
  is('最少次數', edges(r).length, 2);
  is('標記一筆', op(r, 'pay', { L: [edges(r)[0]] }), '');
  is('餘下一筆不變', edges(r).length, 1);
  is('重複標記會被拒', !!op(r, 'pay', { L: [[1, 4, 170]] }));
  is('付了一半不可以改計不計賭枱', !!op(r, 'skip', { g: 'g', v: 1 }));
  is('全部已付', op(r, 'all', { L: edges(r) }), '');
  is('付清後是零', [edges(r), K.view(r).pays.length, r.due.n], [[], 2, 2]);
  r.tx.push(tx([2], 3, 50));
  is('再玩只計新的', edges(r), [[2, 3, 50]]);
  // 付清後按取消
  r = fresh();
  op(r, 'all', { L: edges(r) });
  op(r, 'undo', { p: r.due.pays[0].id });
  is('付清後取消一筆', [edges(r).length, r.due.n], [1, 1]);
  op(r, 'undo', { p: r.due.pays[0].id });
  is('全部取消就回到原本', K.view(r).all, { 1: -170, 3: -100, 4: 270 });
  // 不計賭枱
  r = fresh();
  op(r, 'skip', { g: 'g', v: 1 });
  is('只計麻雀', K.view(r).all, { 1: -70, 2: -100, 3: -100, 4: 270 });
  op(r, 'all', { L: edges(r) });
  op(r, 'skip', { g: 'g', v: 0 });
  is('之後計回賭枱', K.view(r).all, { 1: -100, 2: 100 });
  // 隨機：付、取消、加帳、清空，任何時候加起來都是零，未付 = 總輸贏 − 已付
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    r = { tx: [], tb: { buy: {}, chips: {} } };
    const net = {},
      add = (id, v) => (net[id] = (net[id] || 0) + v);
    for (let j = 0; j < 40; j++) {
      const x = Math.random(),
        L = edges(r);
      if (x < 0.45) {
        const a = 1 + Math.floor(Math.random() * 6),
          b = 1 + ((a + Math.floor(Math.random() * 5)) % 6),
          v = 1 + Math.floor(Math.random() * 90);
        if (a === b) continue;
        r.tx.push(tx([a], b, v));
        add(a, -v);
        add(b, v);
      } else if (x < 0.7 && L.length) {
        const [a, b, v] = L[Math.floor(Math.random() * L.length)];
        if (op(r, 'pay', { L: [[a, b, v]] })) bad++;
        add(a, v);
        add(b, -v);
      } else if (x < 0.8) {
        const p = K.view(r).pays[0];
        if (p) {
          if (op(r, 'undo', { p: p.id })) bad++;
          add(p.f, -p.v);
          add(p.t, p.v);
        }
      } else if (x < 0.85) {
        K.carry(r, 'm');
        r.tx = [];
      }
      const all = K.view(r).all,
        o = {};
      for (const [a, b, v] of edges(r)) {
        o[a] = (o[a] || 0) - v;
        o[b] = (o[b] || 0) + v;
      }
      for (let id = 1; id < 7; id++) if ((all[id] || 0) !== (net[id] || 0) || (o[id] || 0) !== (net[id] || 0)) bad++;
    }
  }
  is('隨機次序都對得上', bad, 0);
  is('很多人也不會算太久', K.settle([...Array(40)].map((_, i) => (i % 2 ? 1 : -1) * (1 + (i >> 1)))).length > 0);

  // 真房間
  const {
      L: [A, B, C],
    } = await party(['Test', 'Amy', '阿康']),
    left = (p) => p.evaluate(() => look().due.edges.length),
    text = (p, s = '#app') => p.textContent(s),
    until = (p, n) => p.waitForFunction((n) => look().due.edges.length === n && !pending().length, n);
  is('未有帳就沒有提示', [await A.locator('#dueb').count(), await A.locator('a.solo[href="#settle"]').count()], [0, 1]);
  await A.evaluate(() => {
    const [a, b, c] = NET.room.people.map((p) => p.id);
    send({ k: 'tx', f: [a], t: b, v: 300 });
    send({ k: 'tx', f: [c], t: b, v: 120 });
  });
  for (const p of [A, B, C]) await until(p, 2);
  is('首頁寫明自己要付誰', (await text(A, '#dueb')).includes('你要付 Amy 300'));
  is('收錢的人也見到', (await text(B, '#dueb')).includes('要付你 300'));
  await A.screenshot({ path: 'due_home.png' });
  await A.click('#dueb');
  await A.waitForSelector('.pay');
  await A.screenshot({ path: 'due_page.png', fullPage: true });
  await go(B, 'settle');
  await B.waitForSelector('.pay');
  // 付錢和收錢的人同時按同一筆，只計一次
  const press = (p) =>
    p.evaluate(() =>
      [...document.querySelectorAll('.pay')]
        .find((x) => x.innerText.includes('300'))
        ?.querySelector('button')
        .click(),
    );
  await Promise.all([press(A), press(B)]);
  for (const p of [A, B, C]) await until(p, 1);
  is('只計一次', await A.evaluate(() => NET.room.due.pays.length), 1);
  await A.click('[data-a=dueundo]');
  for (const p of [A, B, C]) await until(p, 2);
  await press(A);
  for (const p of [A, B, C]) await until(p, 1);
  await A.waitForSelector('text=已付');
  await A.screenshot({ path: 'due_part.png', fullPage: true });

  // 自己有未付的帳，離開前先問；取消就留下
  await go(C, 'home');
  await C.click('[data-a=leave]');
  await C.waitForSelector('#duep');
  is('離開前提醒', (await text(C, '#duep')).includes('你要付 Amy 120'));
  await C.screenshot({ path: 'due_leave.png' });
  await C.click('#duep [data-v=x]');
  is('取消就留在房間', await C.evaluate(() => inRoom()));
  // 移除有帳的人之前寫明
  await go(A, 'players');
  await A.locator('[data-a=del]').last().click();
  is('移除前寫明未結算', (await text(A)).includes('還有 120 未結算'));
  await A.waitForTimeout(4200);
  // 清空房間之前
  await A.click('[data-a=wipeask]');
  is('清空前提醒', (await text(A, '#wipe')).includes('還有 1 筆未付'));
  await A.screenshot({ path: 'due_wipe.png' });
  await A.click('#wipe [data-v=s]');
  await A.waitForFunction(() => cur() === 'settle');

  // 開新的一場：未付的不會消失，復原也不會計兩次
  await go(B, 'mahjong');
  await B.click('[data-a=clear]');
  await B.click('[data-a=clear]');
  await B.waitForFunction(() => !look().tx.length && !pending().length);
  is('清空麻雀後仍未付', await left(B), 1);
  is('寫明留在總結算', (await text(B)).includes('未付的錢留在總結算'));
  await B.click('[data-a=undo]');
  await B.waitForFunction(() => look().tx.length === 2 && !pending().length);
  is('復原後一樣', await B.evaluate(() => look().due.edges.map((x) => x[2])), [120]);
  // 收檔
  await A.evaluate(() => send({ k: 'buyin', v: 500 }));
  await B.evaluate(() => send({ k: 'buyin', v: 500 }));
  await A.waitForFunction(() => Object.keys(NET.room.tb?.buy || {}).length === 2);
  await A.evaluate(() => send({ k: 'try', g: 'dice', n: 1, skip: 1 }));
  await B.waitForFunction(() => NET.room.tb.dice.open);
  await B.evaluate(() => send({ k: 'bet', g: 'dice', n: 1, b: { big: 100 } }));
  await A.waitForFunction(() => Object.keys(NET.room.tb.dice.b).length);
  await A.evaluate(() => send({ k: 'roll', g: 'dice', n: 1 }));
  await C.waitForFunction(() => NET.room.tb.dice.last);
  const all = () => C.evaluate(() => JSON.stringify(DueRules.view(NET.room).all)),
    was = await all();
  await A.evaluate(() => send({ k: 'close' }));
  await C.waitForFunction(() => !Object.keys(NET.room.tb.buy).length);
  is('收檔後未付的錢一樣', await all(), was);

  // 全部付清，再玩由零計
  await C.waitForTimeout(100);
  await go(C, 'settle');
  await C.click('[data-a=dueall]');
  await C.click('[data-a=dueall]');
  for (const p of [A, B, C]) await until(p, 0);
  is('寫明已結清', (await text(C)).includes('全部付清'));
  await C.screenshot({ path: 'due_done.png', fullPage: true });
  await go(A, 'home');
  is('首頁提示收起', await A.locator('#dueb').count(), 0);
  await A.evaluate(() => send({ k: 'tx', f: [NET.me], t: NET.room.people[2].id, v: 40 }));
  await until(C, 1);
  is('新一輪只計新的', await C.evaluate(() => look().due.edges.map((x) => x[2])), [40]);

  // 玩完很久：提醒一次，關了就不再彈
  await go(C, 'home');
  const nag = () =>
    C.evaluate(() => {
      NET.skew = 31 * 60000;
      dueNag();
      return !!document.querySelector('#duep');
    });
  is('剛剛才玩就不提醒', await C.evaluate(() => (dueNag(), !document.querySelector('#duep'))));
  is('半小時沒有新的帳就提醒', await nag());
  await C.screenshot({ path: 'due_nag.png' });
  await C.click('#duep [data-v=x]');
  is('同一晚不再提醒', await nag(), false);
  is(
    '第二天再提醒',
    await C.evaluate(() => {
      NET.skew = 26 * 36e5;
      dueNag();
      return !!document.querySelector('#duep');
    }),
  );
  await C.click('#duep [data-v=go]');
  await C.waitForFunction(() => cur() === 'settle');
  for (const [w, n] of [
    [360, 'phone'],
    [1440, 'desk'],
  ])
    for (const h of ['settle', 'tally', 'home']) {
      await C.setViewportSize({ width: w, height: 860 });
      await go(C, h);
      await C.waitForTimeout(700);
      is(`${h} ${n} 沒有左右捲動`, await C.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 0));
      await C.screenshot({ path: `due_${n}_${h}.png`, fullPage: true });
    }
});
