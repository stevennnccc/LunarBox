// 大話骰真人連線：骰子只傳給自己、輪流叫、開和劈、離線、旁觀、移除、清空
require('./room-server')(8815, async ({ ROOT, phone, party, go, is }) => {
  const {
    L: [A, B, C],
    code,
  } = await party(['阿晴', '阿樂', '阿康'], { viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' });
  const D = await phone({ reducedMotion: 'reduce' }), // 只看，不入座
    all = [A, B, C, D],
    lr = (p) => p.evaluate(() => NET.room.lr),
    at = (p, f, x) => p.waitForFunction(f, x),
    who = () => A.evaluate(() => NET.room.lr.turn),
    ids = {};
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
    ids[all.indexOf(p)] = await p.evaluate(() => NET.me);
    await go(p, 'liar');
    await p.waitForSelector('[data-a=lsit]');
  }
  is('房間裡沒有電腦', (await A.textContent('#app')).includes('電腦'), false);
  await A.click('[data-a=lsit]');
  await A.waitForSelector('[data-a=lgo]');
  is('一個人不可以開始', await A.isDisabled('[data-a=lgo]'));
  await B.click('[data-a=lsit]');
  await C.click('[data-a=lsit]');
  await at(A, () => NET.room.lr.p.length === 3 && !document.querySelector('[data-a=lgo]').disabled);
  await A.click('[data-a=lgo]');
  for (const p of [A, B, C]) await p.waitForSelector('.lmy svg');
  await D.waitForSelector('.lmid');
  const hands = await Promise.all([A, B, C].map((p) => p.evaluate(() => NET.hand)));
  is(
    '每人五粒',
    hands.map((h) => h.d.length),
    [5, 5, 5],
  );
  is('旁觀的人沒有骰', await D.evaluate(() => [NET.hand === undefined, document.querySelectorAll('.lmy').length]), [true, 0]);
  await A.screenshot({ path: 'rl_first.png' });
  await B.screenshot({ path: 'rl_wait.png' });
  // 伺服器擋住亂來的手機
  const cheat = async (p, op) => {
    await p.evaluate((op) => send({ k: 'lr', t: NET.room.lr.t, ...op }), op);
    await at(p, () => !pending().length);
  };
  const t0 = (await lr(A)).t;
  await cheat(B, { a: 'call', q: 5, f: 5 });
  await cheat(B, { a: 'go' });
  await cheat(D, { a: 'cut' });
  await cheat(A, { a: 'call', q: 99, f: 5 });
  await cheat(A, { a: 'open' });
  is('亂按沒有作用', (await lr(A)).t, t0);
  await A.click('[data-a=lcall]');
  await B.waitForSelector('[data-a=lopen]');
  is('輪到下一位', await who(), ids[1]);
  is('叫的人不可以劈自己', await A.locator('[data-a=lcut]').count(), 0);
  // 叫完等 3 秒：未輪到的人可以開、劈、信，下一位要等
  await C.waitForSelector('[data-a=lok]');
  is('等的時候三個掣都有', await C.locator('.lgo button').count(), 3);
  is('下一位要等', await B.isDisabled('[data-a=lcall]'));
  const t1 = (await lr(A)).t;
  await cheat(B, { a: 'call', q: 6, f: 5 });
  is('伺服器不收太早的叫法', (await lr(A)).t, t1);
  await C.click('[data-a=lok]');
  await at(B, () => !document.querySelector('[data-a=lcall]').disabled);
  is('全部人信了就不用等', await A.locator('.lcd').count(), 0);
  is('信了之後，未輪到的人只可以劈', [await C.locator('[data-a=lcut]').count(), await C.locator('[data-a=lopen]').count()], [1, 0]);
  await B.click('[data-a=lq][data-i="1"]');
  await B.click('[data-a=lcall]');
  await C.waitForSelector('[data-a=lopen]');
  // 沒有人按信：時間到，下一位自動可以叫
  is('又要再等', await C.isDisabled('[data-a=lcall]'));
  await at(C, () => !document.querySelector('[data-a=lcall]').disabled);
  await A.screenshot({ path: 'rl_cut.png' });
  await C.screenshot({ path: 'rl_turn.png' });
  // 開盅之前，任何手機都沒有收過別人的骰
  const seen = (p) =>
    heard
      .get(p)
      .filter((s) => s.startsWith('{"t":"room"'))
      .map((s) => JSON.parse(s));
  const leak = all.map((p, i) =>
    seen(p).some((m) => {
      const mine = m.hand;
      delete m.hand;
      const s = JSON.stringify(m);
      return (
        hands.some(
          (h, j) => (j !== i && String(mine?.d) === String(h.d) && String(h.d) !== String(hands[i]?.d)) || s.includes(`[${h.d}]`),
        ) || /"liar"|"h":/.test(s)
      );
    }),
  );
  is('別人的骰沒有傳過來', leak, [false, false, false, false]);
  is(
    '有記到訊息',
    all.every((p) => seen(p).length > 2),
  );
  // 重新整理：同一手骰
  await B.reload();
  await B.waitForSelector('.lmy svg');
  is('重新整理之後骰不變', (await B.evaluate(() => NET.hand.d)).join(), hands[1].d.join());
  // 兩個人同時開和劈：只算一次
  await A.click('[data-a=lcut]');
  // 慢的一個，按鈕可能已經因為開盅而消失，所以用 ?.
  await Promise.all(
    [
      ['lcut', A],
      ['lopen', C],
    ].map(([a, p]) => p.evaluate((a) => document.querySelector(`[data-a=${a}]`)?.click(), a)),
  );
  for (const p of all) await p.waitForSelector('.lres.up, .lres.dn');
  await at(A, () => !pending().length);
  await at(C, () => !pending().length);
  const R = (await lr(A)).last;
  is(
    '同時按只算一次',
    Object.values((await lr(A)).lost).reduce((a, b) => a + b),
    R.v,
  );
  is('開盅後全部人看到同一個結果', new Set(await Promise.all(all.map(async (p) => JSON.stringify((await lr(p)).last)))).size, 1);
  is(
    '開出來的骰就是大家手上的',
    [0, 1, 2].map((i) => R.h[ids[i]].join()),
    hands.map((h) => h.d.join()),
  );
  await D.screenshot({ path: 'rl_show.png', fullPage: true });
  // 下一鋪由輸的人開
  const lose = all[[0, 1, 2].find((i) => ids[i] === R.lose)];
  await lose.waitForTimeout(2600);
  is(
    '只有輸的人有下一鋪',
    await Promise.all([A, B, C].map((p) => p.locator('[data-a=lgo]').count())),
    [A, B, C].map((p) => +(p === lose)),
  );
  await D.click('[data-a=lsit]');
  await at(lose, () => NET.room.lr.p.length === 4);
  await lose.click('[data-a=lgo]');
  await D.waitForSelector('.lmy svg');
  is('旁觀的人入座後，下一鋪有份', (await lr(D)).in.length, 4);
  is('由輸的人先叫', await who(), R.lose);
  // 輪到的人離線：其他人可以跳過
  await lose.context().setOffline(true);
  await lose.evaluate(() => ws?.close());
  const other = all.find((p) => p !== lose && p !== D);
  await at(other, (x) => !NET.online.includes(x), R.lose);
  await other.screenshot({ path: 'rl_away.png' });
  const t2 = (await lr(other)).t;
  await other.evaluate(() => send({ k: 'lr', a: 'late', t: NET.room.lr.t }));
  await other.waitForTimeout(300);
  is('離線的人未夠十秒，伺服器不會代叫', (await lr(other)).t, t2);
  await at(other, (x) => NET.room.lr.turn !== x, R.lose);
  is('離線夠十秒，手機自動報，伺服器代叫', [(await lr(other)).call?.late, (await lr(other)).call?.by], [true, R.lose]);
  await lose.waitForSelector('.net.off');
  await lose.context().setOffline(false);
  await lose.evaluate(() => connect());
  await at(lose, () => NET.st === 'on' && NET.hand);
  is('回來後骰還在', await lose.locator('.lmy svg.m').count(), 5);
  // 中途移除：這一鋪不計
  const before = JSON.stringify((await lr(A)).lost);
  await A.evaluate((id) => send({ k: 'rm', who: id }), ids[3]);
  await at(B, () => NET.room.lr.ph === 'idle');
  is('移除後不計輸贏', JSON.stringify((await lr(B)).lost), before);
  is('移除後有說明', (await B.textContent('.ltb')).includes('不計'));
  // 有表情列，八個人，全部按鈕仍然按得到
  await at(D, () => cur() === 'join');
  let last;
  for (let i = 0; i < 5; i++) {
    const p = (last = await phone({ reducedMotion: 'reduce' }));
    await p.goto(`${ROOT}/?r=${code}`);
    await p.fill('#jn', '新年快樂又' + i);
    await p.click('[data-a=enter]');
    await p.waitForSelector('.qrs img');
    await p.evaluate(() => send({ k: 'lr', a: 'sit' }));
  }
  await at(A, () => NET.room.lr.p.length === 8);
  await A.click('[data-a=lgo]');
  await A.waitForSelector('[data-a=lcall]');
  await A.click('[data-a=lcall]');
  await B.waitForSelector('[data-a=lopen]');
  for (const [p, n] of [
    [B, 'rl_eight.png'],
    [A, 'rl_eight_wait.png'],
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
  }
  for (const p of [A, B])
    is(
      '八個人：面板沒有蓋住枱',
      await p.evaluate(() => {
        scrollTo(0, 0);
        return Math.max(
          0,
          Math.round(
            document.querySelector('.lfe').getBoundingClientRect().bottom - document.querySelector('.ldk').getBoundingClientRect().top,
          ),
        );
      }),
      0,
    );
  is('八個人，全場 40 粒', (await B.textContent('.ltp')).includes('40 粒'));
  await B.click('[data-a=lopen]');
  await B.waitForSelector('.lres.up, .lres.dn');
  await B.screenshot({ path: 'rl_eight_show.png', fullPage: true });
  // 玩到一半，有人自己按「離開房間」：這一鋪不計，座位讓出來
  const lost = JSON.stringify((await lr(A)).lost);
  await A.waitForTimeout(2600);
  for (const p of [...all, last])
    await p.evaluate(() => NET.me && LiarRules.starter(NET.room.lr) === NET.me && send({ k: 'lr', a: 'go', t: NET.room.lr.t }));
  await at(A, () => NET.room.lr.ph === 'play');
  await last.evaluate(() => send({ k: 'leave' }));
  await at(A, () => NET.room.lr.ph === 'idle' && NET.room.lr.p.length === 7);
  is('自己離開後不計輸贏', JSON.stringify((await lr(A)).lost), lost);
  // 清空房間
  await A.evaluate(() => send({ k: 'reset' }));
  await at(A, () => !NET.room.lr.p.length && NET.hand === undefined);
  is('清空後由頭開始', (await lr(A)).lost, {});
});
