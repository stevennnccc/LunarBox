// 誰是臥底真人連線：詞語只傳給自己、同時投票、票未公布前保密、離線、移除、清空
require('./room-server')(8816, async ({ ROOT, phone, party, go, is }) => {
  const {
    L: [A, B, C, D],
    code,
  } = await party(['阿晴', '阿樂', '阿康', '阿文'], { viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' });
  const V = await phone({ reducedMotion: 'reduce' }), // 只看，不入座
    four = [A, B, C, D],
    all = [...four, V],
    sp = (p) => p.evaluate(() => NET.room.sp),
    at = (p, f, x) => p.waitForFunction(f, x),
    settled = (p) => at(p, () => !pending().length),
    heard = new Map();
  for (const p of four) {
    heard.set(p, []);
    await p.exposeFunction('gotWS', (s) => heard.get(p).push(s));
    await p.evaluate(() => {
      const old = hear;
      hear = (m) => (gotWS(JSON.stringify(m)), old(m));
    });
  }
  heard.set(V, []);
  V.on('websocket', (w) => w.on('framereceived', (f) => heard.get(V).push(String(f.payload))));
  await V.goto(`${ROOT}/?r=${code}`);
  await V.fill('#jn', '阿旁');
  await V.click('[data-a=enter]');
  await V.waitForSelector('.qrs img');
  const ids = await Promise.all(all.map((p) => p.evaluate(() => NET.me))),
    of = (id) => all[ids.indexOf(id)];
  for (const p of all) {
    await go(p, 'spy');
    await p.waitForSelector('[data-a=sysit]');
  }
  is('房間裡沒有電腦', (await A.textContent('#app')).includes('電腦'), false);
  for (const p of [A, B]) await p.click('[data-a=sysit]');
  await at(A, () => NET.room.sp?.p.length === 2);
  is('兩個人不可以開始', await A.isDisabled('[data-a=sygo]'));
  for (const p of [C, D]) await p.click('[data-a=sysit]');
  await at(A, () => NET.room.sp.p.length === 4 && !document.querySelector('[data-a=sygo]').disabled);
  await A.click('[data-a=sygo]');
  for (const p of four) await p.waitForSelector('.syc');
  await V.waitForSelector('.sys');
  const words = await Promise.all(four.map((p) => p.evaluate(() => NET.card.w))),
    kinds = [...new Set(words)],
    spyAt = words.findIndex((w) => words.filter((x) => x === w).length === 1);
  is('三個人同一個詞，一個不同', [kinds.length, words.filter((w) => w === words[spyAt]).length], [2, 1]);
  is('旁觀的人沒有詞', await V.evaluate(() => [NET.card === undefined, document.querySelectorAll('.syc').length]), [true, 0]);
  await A.click('[data-a=syopen]');
  is('打開看到自己的詞', await A.textContent('.syw'), words[0]);
  const cheat = async (p, op) => {
    await p.evaluate((op) => send({ k: 'sp', t: NET.room.sp.t, ...op }), op);
    await settled(p);
  };
  const s0 = await sp(A),
    second = of(s0.q[1]);
  await cheat(second, { a: 'said' });
  await cheat(second, { a: 'skip' });
  await cheat(second, { a: 'vote', who: s0.q[0] });
  await cheat(V, { a: 'said' });
  await cheat(second, { a: 'go' });
  is('亂按沒有作用', (await sp(A)).t, s0.t);
  await of(s0.q[0]).screenshot({ path: 'rs_turn.png' });
  await second.screenshot({ path: 'rs_wait.png' });
  // 重新整理：同一個詞
  await B.reload();
  await B.waitForSelector('.syc');
  is('重新整理之後詞語不變，而且蓋住', await B.evaluate(() => [NET.card.w, document.querySelectorAll('.syw').length]), [words[1], 0]);
  // 逐個講。第三個離線，由其他人跳過
  for (const id of s0.q.slice(0, 2)) await of(id).click('[data-a=sysaid]');
  const off = of(s0.q[2]),
    other = of(s0.q[3]);
  await at(other, (id) => NET.room.sp.q[0] === id, s0.q[2]);
  await off.context().setOffline(true);
  await off.evaluate(() => ws?.close());
  await other.click('[data-a=syskip]');
  await other.click('[data-a=sysaid]');
  await at(A === off ? B : A, () => NET.room.sp.ph === 'vote');
  await off.waitForSelector('.net.off');
  await off.context().setOffline(false);
  await off.evaluate(() => connect());
  await off.waitForSelector('[data-a=sypick]');
  // 投票：未公布前沒有人知道投了誰
  const spy = ids[spyAt],
    civs = [0, 1, 2, 3].filter((i) => i !== spyAt);
  for (const p of four) await p.waitForSelector('[data-a=sypick]');
  await A.screenshot({ path: 'rs_vote.png' });
  const tap = (p, who) =>
    p.evaluate((who) => {
      SYA.sypick({ i: who });
      SYA.syvote();
      draw();
    }, who);
  const a = civs[0],
    b = civs[1],
    c = civs[2];
  await tap(four[a], ids[b]);
  await at(four[b], (id) => NET.room.sp.did.includes(id), ids[a]);
  await tap(four[a], spy); // 改投
  await settled(four[a]);
  is('可以改投', await four[a].evaluate(() => NET.card.v), spy);
  is('自己畫面寫明投了誰', (await four[a].textContent('.ldk')).includes('你投了'));
  const leak = all.map((p, i) =>
    heard
      .get(p)
      .filter((s) => s.startsWith('{"t":"room"'))
      .some((s) => {
        const m = JSON.parse(s),
          mine = m.card;
        delete m.card;
        const rest = JSON.stringify(m);
        return (
          (mine && (mine.w !== words[i] || Object.keys(mine).join() !== 'n,w,v')) ||
          kinds.some((w) => rest.includes(w)) ||
          !!m.room.sp?.last
        );
      }),
  );
  is('別人的詞、臥底和票沒有傳過來', leak, [false, false, false, false, false]);
  is(
    '有記到訊息',
    all.every((p) => heard.get(p).length > 5),
  );
  // 餘下三人同時投：三個投同一個平民，第一次就出局
  await Promise.all([tap(four[b], ids[c]), tap(four[c], ids[b]), tap(four[spyAt], ids[b]), tap(four[a], ids[b])]);
  // 最後一票到之前，改投可能算得到也可能算不到：兩種結果都合規則
  for (const p of all) await p.waitForSelector('.syvs');
  const r1 = await sp(A);
  is('同時投票，每人只算一票', Object.keys(r1.last.v).length, 4);
  is('全部手機同一個結果', new Set(await Promise.all(all.map(async (p) => JSON.stringify((await sp(p)).last)))).size, 1);
  is('b 最多票，出局的是平民', [r1.last.who, r1.out], [ids[b], [{ id: ids[b], spy: false }]]);
  await V.screenshot({ path: 'rs_out.png', fullPage: true });
  await four[b].waitForFunction(() => !document.querySelector('[data-a=syon]').disabled);
  await four[b].click('[data-a=syon]');
  await at(A, () => NET.room.sp.ph === 'talk');
  is('出局的人仍然看得到自己的詞，但不會輪到', [(await sp(A)).q.includes(ids[b]), await four[b].locator('.syc').count()], [false, 1]);
  await V.click('[data-a=sysit]');
  await at(A, () => NET.room.sp.p.length === 5);
  is('中途入座的人等下一局', (await V.textContent('.ldk')).includes('下一局就有你'));
  for (;;) {
    const s = await sp(A);
    if (s.ph !== 'talk') break;
    await of(s.q[0]).click('[data-a=sysaid]');
    await at(A, (t) => NET.room.sp.t !== t, s.t);
  }
  is('出局的人沒有投票按鈕', await four[b].locator('[data-a=sypick], [data-a=syvote]').count(), 0);
  await tap(four[a], spy);
  await tap(four[c], spy);
  await tap(four[spyAt], ids[a]);
  for (const p of all) await p.waitForSelector('.sy2');
  const r2 = await sp(A);
  is('找到臥底，平民贏', [r2.res.win, r2.res.s, r2.res.w], ['civ', [spy], [words[a], words[spyAt]]]);
  is(
    '每人看到自己的輸贏',
    await Promise.all(four.map((p) => p.textContent('.sywl'))),
    words.map((_, i) => (i === spyAt ? '你輸了' : '你贏了！')),
  );
  is('旁觀的人沒有輸贏', await V.locator('.sywl').count(), 0);
  await four[spyAt].screenshot({ path: 'rs_lose.png' });
  await four[a].screenshot({ path: 'rs_win.png', fullPage: true });
  // 八個人、有表情列
  const more = [];
  for (let i = 0; i < 3; i++) {
    const p = await phone({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce' });
    await p.goto(`${ROOT}/?r=${code}`);
    await p.fill('#jn', '新年快樂又' + i);
    await p.click('[data-a=enter]');
    await p.waitForSelector('.qrs img');
    await go(p, 'spy');
    await p.click('[data-a=sysit]');
    more.push(p);
  }
  await at(A, () => NET.room.sp.p.length === 8);
  await A.waitForFunction(() => !document.querySelector('[data-a=sygo]').disabled);
  await A.click('[data-a=sygo]');
  await at(B, () => NET.room.sp.n === 2);
  const w8 = await Promise.all([...all, ...more].map((p) => p.waitForSelector('.syc').then(() => p.evaluate(() => NET.card.w))));
  is('八個人有兩個臥底', [(await sp(A)).k, w8.filter((w) => w8.filter((x) => x === w).length === 2).length], [2, 2]);
  await at(A, () => !!document.querySelector('#rx:not([hidden])'));
  await A.click('[data-a=syopen]');
  await A.screenshot({ path: 'rs_eight.png' });
  is(
    '八個人，按鈕沒有被蓋住',
    await A.evaluate(() =>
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
  // 未出局的人離開：這一局不計，之前的紀錄保留
  const wins = JSON.stringify((await sp(A)).wins);
  await more[2].evaluate(() => send({ k: 'leave' }));
  await at(A, () => NET.room.sp.ph === 'idle' && NET.room.sp.p.length === 7);
  is('離開後不計，並有說明', [JSON.stringify((await sp(A)).wins) === wins, (await A.textContent('.ltb')).includes('不計')], [true, true]);
  is('不計之後詞語收回', await B.evaluate(() => NET.card === undefined));
  await A.evaluate(() => send({ k: 'reset' }));
  await at(A, () => !NET.room.sp.p.length);
  is('清空後由頭開始', (await sp(A)).wins, {});
});
