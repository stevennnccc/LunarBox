// 德州撲克真人連線：底牌只傳給自己、未開的公共牌不傳、自填本金、輪流下注、離線、旁觀、邊池、離開、移除、收枱、八個人
require('./room-server')(8817, async ({ ROOT, phone, party, go, is }) => {
  const view = { viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' },
    {
      L: [A, B, C],
      code,
    } = await party(['阿晴', '阿樂', '阿康'], view);
  const D = await phone(view), // 只看，不入座
    all = [A, B, C, D],
    pk = (p) => p.evaluate(() => NET.room.pk),
    at = (p, f, x) => p.waitForFunction(f, x),
    ids = [];
  // 記下每部手機由伺服器收到的全部內容
  const heard = new Map();
  for (const p of [A, B, C]) {
    heard.set(p, []);
    await p.exposeFunction('gotWS', (s) => heard.get(p).push(s));
    await p.evaluate(() => {
      const old = hear;
      hear = (m) => (gotWS(JSON.stringify(m)), old(m));
    });
  }
  heard.set(D, []);
  D.on('websocket', (w) => w.on('framereceived', (f) => heard.get(D).push(String(f.payload))));
  await D.goto(`${ROOT}/?r=${code}`);
  await D.fill('#jn', '阿旁');
  await D.click('[data-a=enter]');
  await D.waitForSelector('.qrs img');
  for (const p of all) {
    ids.push(await p.evaluate(() => NET.me));
    await go(p, 'poker');
    await p.waitForSelector('[data-a=pkbuy]');
  }
  const of = (id) => all[ids.indexOf(id)],
    turn = async () => of((await pk(A)).turn);
  is('房間裡沒有電腦', (await A.textContent('#app')).includes('電腦'), false);
  // 每人自己填本金，不用一樣
  const buy = async (p, v) => {
    await p.fill('#bamt', String(v));
    await p.click('[data-a=pkbuy]');
    await at(p, () => !pending().length && NET.room.pk?.p.includes(NET.me));
  };
  await buy(A, 1000);
  is('一個人不可以開始', await A.isDisabled('[data-a=pkdeal]'));
  await buy(B, 300);
  await buy(C, 550);
  is('各人本金不同', (await pk(A)).buy, { [ids[0]]: 1000, [ids[1]]: 300, [ids[2]]: 550 });
  await at(A, () => NET.room.pk.p.length === 3);
  await A.click('[data-a=pkdeal]');
  for (const p of [A, B, C]) await p.waitForSelector('.pmy .pcd');
  await D.waitForSelector('.pmd');
  const hands = await Promise.all([A, B, C].map((p) => p.evaluate(() => NET.hole.d)));
  is('六張底牌都不同', new Set(hands.flat()).size, 6);
  is('旁觀的人沒有牌', await D.evaluate(() => [NET.hole === undefined, document.querySelectorAll('.pmy').length]), [true, 0]);
  is('旁觀的人看到可以入座', await D.locator('[data-a=pkadd]').count(), 1);
  is(
    '只有輪到的人有下注掣',
    (await Promise.all(all.map((p) => p.locator('[data-a=pkcall]').count()))).reduce((a, b) => a + b),
    1,
  );
  await A.screenshot({ path: 'rp_first.png' });
  // 伺服器擋住亂來的手機
  const cheat = async (p, op) => {
    await p.evaluate((op) => send({ k: 'pk', t: NET.room.pk.t, ...op }), op);
    await at(p, () => !pending().length);
  };
  const s0 = JSON.stringify(await pk(A)),
    now = await turn(),
    idle = [A, B, C].find((p) => p !== now);
  await cheat(idle, { a: 'call' });
  await cheat(idle, { a: 'raise', v: 100 });
  await cheat(idle, { a: 'sit', v: 5000 });
  await cheat(D, { a: 'fold' });
  await cheat(now, { a: 'raise', v: 1e9 });
  await cheat(now, { a: 'raise', v: 11 });
  await cheat(now, { a: 'close' });
  is('亂按沒有作用，中途不可以加本金', JSON.stringify(await pk(A)), s0);
  // 重新整理：同一手牌
  await B.reload();
  await B.waitForSelector('.pmy .pcd');
  is('重新整理之後底牌不變', await B.evaluate(() => NET.hole.d), hands[1]);
  // 一路玩到開牌：每一輪都跟或者過
  const step = async (sel) => {
    const p = await turn(),
      { t } = await pk(p);
    await p.waitForSelector(sel);
    await p.click(sel);
    for (const q of all) await at(q, (t) => NET.room.pk.t > t, t);
  };
  await step('[data-a=pkcall]');
  await step('[data-a=pkcall]');
  await step('[data-a=pkcall]');
  is('第一輪下注完，開三張', (await pk(D)).board.length, 3);
  // 加注：用半池掣
  const r = await turn();
  await r.click('[data-a=pkopen]');
  await r.click('.pqk button:nth-child(2)');
  await r.screenshot({ path: 'rp_raise.png' });
  await step('#pkgo');
  is('加注半池', (await pk(A)).cur, 15);
  const w = await turn();
  is('寫明跟注要幾多', (await w.textContent('[data-a=pkcall]')).trim(), '跟注 15');
  await step('[data-a=pkcall]');
  await step('[data-a=pkcall]');
  while ((await pk(A)).ph === 'play') await step('[data-a=pkcall]');
  for (const p of all) await p.waitForSelector('.pks2 .pnm');
  const R = (await pk(A)).last;
  is(
    '開出來的牌就是大家手上的',
    [0, 1, 2].map((i) => R.h[ids[i]]),
    hands,
  );
  is(
    '底池是三個人的 25',
    R.pot.map((x) => x.v),
    [75],
  );
  is(
    '總數沒有多也沒有少',
    Object.values((await pk(A)).chips).reduce((a, b) => a + b),
    1850,
  );
  is('全部人看到同一個結果', new Set(await Promise.all(all.map(async (p) => JSON.stringify((await pk(p)).last)))).size, 1);
  await D.screenshot({ path: 'rp_show.png', fullPage: true });
  // 逐個訊息檢查：除了自己的底牌和已開的公共牌，沒有任何一張牌傳到手機
  const FIELDS = await A.evaluate(() => Object.keys(PokerRules.fresh())),
    leaks = (p, i) => {
      const L = [];
      for (const s of heard.get(p)) {
        if (!s.startsWith('{"t":"room"')) continue;
        const m = JSON.parse(s),
          k = m.room.pk;
        if (/"(poker|deck)":/.test(s.replace(/"last":\{.*?\}\}/g, ''))) L.push('有伺服器的資料');
        if (!k || k.ph !== 'play') continue;
        if (Object.keys(k).some((x) => !FIELDS.includes(x))) L.push('多了 ' + Object.keys(k));
        if (k.board.length !== [0, 3, 4, 5][k.st]) L.push('公共牌太早');
        if (k.last && k.last.n >= k.n) L.push('結果太早');
        if (i > 2 ? m.hole : m.hole && k.n === 1 && String(m.hole.d) !== String(hands[i])) L.push('底牌不是自己的');
      }
      return [...new Set(L)];
    };
  is('別人的底牌和未開的公共牌沒有傳過來', all.map(leaks), [[], [], [], []]);
  is(
    '有記到訊息',
    all.every((p) => heard.get(p).length > 8),
  );
  // 兩部手機同時按下一鋪：只派一次
  for (const p of [A, C]) await p.waitForSelector('[data-a=pkdeal]:enabled');
  await Promise.all([A, C].map((p) => p.evaluate(() => document.querySelector('[data-a=pkdeal]')?.click())));
  await at(A, () => NET.room.pk.n === 2 && !pending().length);
  await at(C, () => NET.room.pk.n === 2 && !pending().length);
  is('同時按只派一次', (await pk(A)).n, 2);
  // 全部全下：本金不同，有邊池
  while ((await pk(A)).ph === 'play') {
    const p = await turn(),
      { t } = await pk(p);
    await p.evaluate(() => {
      const { pk } = NET.room,
        o = PokerRules.can(pk, NET.me);
      send({ k: 'pk', t: pk.t, ...(o.raise ? { a: 'raise', v: o.hi } : { a: 'call' }) });
    });
    for (const q of all) await at(q, (t) => NET.room.pk.t > t, t);
  }
  const R2 = (await pk(A)).last;
  is('本金不同，有主池和邊池', R2.pot.length, 2);
  is(
    '全下之後總數一樣',
    Object.values((await pk(A)).chips).reduce((a, b) => a + b),
    1850,
  );
  await A.waitForSelector('.pks2 .pnm');
  await A.screenshot({ path: 'rp_pots.png' });
  is('第二鋪也沒有傳多了牌', all.map(leaks), [[], [], [], []]);
  // 輸光的人可以再加本金，旁觀的人可以入座
  await A.waitForTimeout(200);
  for (const p of [A, B, C])
    if (!(await p.evaluate(() => NET.room.pk.chips[NET.me]))) {
      await p.click('.ldk [data-a=pkadd]');
      await buy(p, 400);
      await at(p, () => NET.room.pk.chips[NET.me] === 400);
    }
  await D.click('.ldk [data-a=pkadd]');
  await buy(D, 777);
  await at(A, () => NET.room.pk.p.length === 4);
  await A.click('[data-a=pkdeal]');
  await D.waitForSelector('.pmy .pcd');
  is('旁觀的人入座後，下一鋪有份', (await pk(D)).in.length, 4);
  // 輪到的人離線：其他手機等十秒左右自動報，伺服器代他行動
  const off = await turn(),
    offId = (await pk(A)).turn,
    other = all.find((p) => p !== off);
  await off.context().setOffline(true);
  await off.evaluate(() => ws?.close());
  await at(other, (x) => !NET.online.includes(x), offId);
  const t2 = (await pk(other)).t;
  await cheat(other, { a: 'late' });
  is('離線的人未夠十秒，伺服器不會代他行動', (await pk(other)).t, t2);
  await other.screenshot({ path: 'rp_away.png' });
  await at(other, (x) => NET.room.pk.turn !== x, offId);
  is('離線夠十秒，代他棄牌', (await pk(other)).fold, [offId]);
  await off.waitForSelector('.net.off');
  await off.context().setOffline(false);
  await off.evaluate(() => connect());
  await at(off, () => NET.st === 'on');
  // 中途有人離開房間：當棄牌，其他人繼續，放了的錢留在底池
  const sum = async (p) => {
      const k = await pk(p);
      return [...Object.values(k.chips), ...Object.values(k.put)].reduce((a, b) => a + b, 0);
    },
    before = await sum(other),
    gone = [B, C, D].find((p) => p !== off && p !== other),
    goneId = ids[all.indexOf(gone)];
  await gone.evaluate(() => send({ k: 'leave' }));
  await at(other, (x) => !NET.room.pk.p.includes(x), goneId);
  is('離開當棄牌，其他人繼續', [(await pk(other)).fold.includes(goneId), (await pk(other)).ph], [true, 'play']);
  is('離開之後總數一樣，他的數仍然在', [await sum(other), (await pk(other)).buy[goneId] > 0], [before, true]);
  // 移除另一個：只剩一個人未棄牌，直接贏
  const last = await turn(),
    lastId = (await pk(other)).turn;
  await (last === other ? off : other).evaluate((id) => send({ k: 'rm', who: id }), lastId);
  const stay = last === other ? off : other;
  await at(stay, () => NET.room.pk.ph === 'show');
  is('只剩一個人就贏了，不用開牌', [Object.keys((await pk(stay)).last.h), await sum(stay)], [[], before]);
  is('輸贏加起來是零', await stay.evaluate(() => Object.values(PokerRules.nets(NET.room.pk)).reduce((a, b) => a + b, 0)), 0);
  await stay.screenshot({ path: 'rp_left.png', fullPage: true });
  // 計入全晚總結算，收枱之後未付的錢仍然在
  const owe = () => stay.evaluate(() => DueRules.left(NET.room).all),
    owe0 = await owe();
  is(
    '輸贏計入全晚總結算',
    owe0,
    await stay.evaluate(() => Object.fromEntries(Object.entries(PokerRules.nets(NET.room.pk)).filter((x) => x[1]))),
  );
  // 收枱要按兩次
  await stay.click('[data-a=pkclose]');
  is('收枱要再按一次', Object.keys((await pk(stay)).buy).length > 0);
  await stay.click('[data-a=pkclose]');
  await at(stay, () => !Object.keys(NET.room.pk.buy).length);
  is('收枱之後未付的錢仍然在', [Object.keys(owe0).length > 0, await owe()], [true, owe0]);
  await stay.waitForSelector('[data-a=pkbuy]');
  // 八個人，有表情列，全部按鈕仍然按得到
  const now8 = await stay.evaluate(() => NET.room.people.filter((p) => !p.out).length),
    more = [];
  for (let i = now8; i < 8; i++) {
    const p = await phone(view);
    more.push(p);
    await p.goto(`${ROOT}/?r=${code}`);
    await p.fill('#jn', '新年快樂又' + i);
    await p.click('[data-a=enter]');
    await p.waitForSelector('.qrs img');
    await go(p, 'poker');
  }
  for (const p of [stay, off, ...more]) await p.evaluate(() => NET.me && send({ k: 'pk', a: 'sit', v: 12345 }));
  await at(stay, () => NET.room.pk.p.length === 8);
  await stay.click('[data-a=pkdeal]');
  await stay.waitForSelector('.pmy .pcd');
  const act = [];
  for (const p of [stay, off, ...more]) if (await p.evaluate(() => NET.room.pk.turn === NET.me)) act.push(p);
  await act[0].click('[data-a=pkopen]');
  for (const [p, n] of [
    [act[0], 'rp_eight_raise.png'],
    [[stay, ...more].find((p) => p !== act[0]), 'rp_eight.png'],
  ]) {
    await p.screenshot({ path: n });
    is(
      '八個人，按鈕沒有被蓋住 ' + n,
      await p.evaluate(() =>
        [...document.querySelectorAll('.ldk button')]
          .filter((e) => {
            const r = e.getBoundingClientRect(),
              t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return t !== e && !e.contains(t);
          })
          .map((e) => e.dataset.a),
      ),
      [],
    );
    is(
      '八個人：面板沒有蓋住枱 ' + n,
      await p.evaluate(() =>
        Math.max(
          0,
          Math.round(
            document.querySelector('.lfe').getBoundingClientRect().bottom - document.querySelector('.ldk').getBoundingClientRect().top,
          ),
        ),
      ),
      0,
    );
  }
  // 清空房間
  await stay.evaluate(() => send({ k: 'reset' }));
  await at(stay, () => !NET.room.pk?.p.length && NET.hole === undefined);
  is('清空後由頭開始', Object.keys((await pk(stay))?.buy || {}), []);
});
