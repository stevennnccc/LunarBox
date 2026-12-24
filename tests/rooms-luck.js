// 今晚財神：計分、同步、揭曉和可以儲存的圖
require('../js/luck-rules.js');
const { LuckRules: K } = globalThis;
require('./room-server')(8831, async ({ party, go, is }) => {
  /* 計分 */
  const pts = (room) => K.total(room).map((x) => [x.id, x.pt, x.no]),
    R0 = () => ({ people: [], tb: { buy: { 1: 200, 2: 2000, 3: 500 } } });
  let r = R0();
  K.rolled(r, 'fish', { 1: 100, 2: -100 });
  is('本金少也公平，未玩的人不計', pts(r), [
    [1, 2, 1],
    [2, 1, 2],
  ]);
  r = R0();
  K.rolled(r, 'dice', { 1: 100, 2: 1000, 3: -1100 });
  is('同樣賺五成就同分', pts(r), [
    [1, 3, 1],
    [2, 3, 1],
    [3, 1, 3],
  ]);
  K.closed(r);
  r.tb = { buy: { 1: 200 } };
  is(
    '收檔後再入座，本金加起來計',
    K.games(r)[0].r.map((x) => x.id),
    [2, 1, 3],
  );
  r = R0();
  is(
    '資料不對或者只剩一人就不計',
    [
      K.board(r, { ids: [1, 2], fw: [5] }, 1),
      K.board(r, { ids: [1, 2] }, 1),
      K.board(r, { ids: [1, 2], fw: [5, NaN] }, 1),
      K.board(r, { ids: [1, 2], fw: [5, 0], quit: [2] }, 1),
    ],
    [false, false, false, false],
  );
  K.board(r, { ids: [3, 1, 2], fw: [9000, 0, 100], quit: [1] }, 1);
  is('中途離開的人這一盤不計', pts(r), [
    [3, 2, 1],
    [2, 1, 2],
  ]);
  K.board(r, { ids: [2, 3], fw: [2, 1] }, 1);
  is(
    '同分同第一次數就並列',
    pts(r).map((x) => x[2]),
    [1, 1],
  );
  is('有分的人算有紀錄，沒有的不算', [K.used(r, 3), K.used(r, 9)], [true, false]);

  /* 真的房間 */
  const {
      L: [A, B, C],
      code,
    } = await party(['阿晴', '阿樂', '阿康'], { reducedMotion: 'reduce', deviceScaleFactor: 2 }),
    total = (p) => p.evaluate(() => LuckRules.total(NET.room).map((x) => [x.id, x.pt])),
    idle = (p) => p.waitForFunction(() => !pending().length);
  await go(A, 'luck');
  await A.waitForSelector('.lk0');
  is('未玩過不可以揭曉', await A.locator('[data-a=crown]').count(), 0);
  await A.screenshot({ path: 'rl_empty.png', fullPage: true });
  await A.evaluate(() => send({ k: 'crown' }));
  await idle(A);
  is('伺服器也不接受', await A.evaluate(() => !NET.room.lk?.show));
  // 魚蝦蟹一局：阿晴做莊
  for (const [p, v] of [
    [A, 1000],
    [B, 200],
    [C, 800],
  ]) {
    await p.evaluate((v) => send({ k: 'buyin', v }), v);
    await p.waitForFunction(() => NET.me in (NET.room.tb?.buy || {}));
  }
  await A.evaluate(() => send({ k: 'try', g: 'fish', n: 1, skip: 1 }));
  for (const p of [B, C]) {
    await p.waitForFunction(() => NET.room.tb.fish.open);
    await p.evaluate(() => send({ k: 'bet', g: 'fish', n: 1, b: { 0: 20 } }));
    await idle(p);
  }
  await A.waitForFunction(() => Object.keys(NET.room.tb.fish.b).length === 2);
  await A.evaluate(() => send({ k: 'roll', g: 'fish', n: 1 }));
  await C.waitForFunction(() => NET.room.lk);
  is(
    '輸贏記下來，總和是零',
    await C.evaluate(() => Object.values(NET.room.lk.fish).reduce((a, x) => a + x, 0) === 0 && Object.keys(NET.room.lk.fish).length),
    3,
  );
  const fish = await total(C);
  // 收檔之後分數仍在
  await A.evaluate(() => send({ k: 'close' }));
  await C.waitForFunction(() => !Object.keys(NET.room.tb.buy).length);
  is('收檔後分數不變', await total(C), fish);
  // 行大運玩到完場
  for (const p of [A, B, C]) await go(p, 'board');
  await A.click('[data-a=bstart]');
  for (const p of [A, B, C]) await p.waitForSelector('.crd.deal');
  for (const p of [A, B, C])
    await p.evaluate(() => {
      window.auto = setInterval(() => {
        if (anim || busy || !BD.on || BD.fly || BD.ask || S.board.ph === 'over') return;
        document.querySelector('dialog')?.close();
        S.board.round = S.board.max; // 只行最後一輪，不用等終局的動畫
        // 娛樂場和馬場要每人決定了才開
        const c = S.board.cas || S.board.race;
        if (c && !c.r) return c.rd[0] || document.querySelector('[data-a=croll]')?.click();
        if (S.board.ph === 'bill' ? S.board.turn === 0 : bdWho() === 0) bdAuto(0);
        if (S.board.ph === 'auc') document.querySelector('[data-a=nobid]')?.click();
      }, 25);
    });
  await A.waitForFunction(() => NET.room.bd.st?.ph === 'over', null, { timeout: 70000 });
  for (const p of [A, B, C]) {
    await p.waitForFunction(() => NET.room.lk?.bd.length === 1);
    await p.evaluate(() => clearInterval(window.auto));
  }
  is('三部手機分數一樣', [await total(B), await total(C)], [await total(A), await total(A)]);
  is(
    '名次和棋盤的總資產一致',
    await A.evaluate(() => {
      const r = LuckRules.games(NET.room).find((g) => g.g === 'board').r;
      return r[0].id === bdPid(bdRank()[0][0]);
    }),
  );
  await A.waitForSelector('.card a[href="#luck"]');
  // 揭曉：在首頁的手機即刻打開，正在玩的回到首頁才打開
  await go(A, 'luck');
  await go(B, 'home');
  await A.waitForSelector('.lkl li');
  await A.waitForTimeout(400);
  await A.screenshot({ path: 'rl_page.png', fullPage: true });
  is('只有開房的人可以由零開始', [await A.locator('[data-a=luck0]').count()], [1]);
  await A.emulateMedia({ colorScheme: 'dark' });
  await A.evaluate(() => Lang.set('cmn'));
  await A.screenshot({ path: 'rl_dark.png', fullPage: true });
  await A.evaluate(() => Lang.set('yue'));
  await A.emulateMedia({ colorScheme: 'light' });
  await A.click('[data-a=crown]');
  for (const p of [A, B]) await p.waitForSelector('#luckd .lki img');
  is('正在棋盤的手機不打擾', await C.locator('#luckd').count(), 0);
  await go(C, 'home');
  await C.waitForSelector('#luckd .lki img');
  await A.waitForTimeout(300);
  await A.screenshot({ path: 'rl_reveal.png' });
  const img = await A.evaluate(async () => {
    const i = document.querySelector('.lki img');
    await i.decode();
    return [i.naturalWidth, i.naturalHeight, i.src.slice(0, 22), i.src.length < 900000, i.alt, i.src];
  });
  is('圖是可以長按儲存的格式', img.slice(0, 4), [1080, 1440, 'data:image/jpeg;base64', true]);
  is('說明不包括房號', img[4].includes(code), false);
  require('fs').writeFileSync('rl_image.jpg', Buffer.from(img[5].split(',')[1], 'base64'));
  // 畫圖時用過的全部文字：不可以有房號、網址
  const said = await A.evaluate(async () => {
    const L = [],
      o = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (s, ...a) {
      L.push(s);
      return o.call(this, s, ...a);
    };
    await luckImage();
    CanvasRenderingContext2D.prototype.fillText = o;
    return L.join('|');
  });
  is('圖裡沒有房號、網址和麻將', [said.includes(code), /https?|:\d|麻將/.test(said), said.includes('今晚財神')], [false, false, true]);
  is('真房間的圖沒有測試標示', said.includes('測試'), false);
  await A.click('#luckd [data-x]');
  await A.reload();
  await A.waitForFunction(() => NET.st === 'on' && inRoom());
  await A.waitForTimeout(300);
  is('重新整理不會再彈出', await A.locator('#luckd').count(), 0);
  // 並列、很多人、長名字，另存圖片給人看
  for (const [n, tie] of [
    [2, 1],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 8],
  ]) {
    const src = await A.evaluate(
      async ([n, tie]) => {
        const own = NET.room;
        NET.room = {
          ...own,
          people: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: ['長長長長長名', '阿明', 'Wwwwww'][i % 3], av: i })),
        };
        NET.room.lk = {
          buy: {},
          fish: {},
          dice: {},
          show: null,
          bd: [{ at: 1, r: NET.room.people.map((p, i) => [p.id, i < tie ? 99 : 50 - i]) }],
        };
        const s = await luckImage();
        NET.room = own;
        return s;
      },
      [n, tie],
    );
    require('fs').writeFileSync(`rl_image_${n}_${tie}.jpg`, Buffer.from(src.split(',')[1], 'base64'));
  }
  // 由零開始：其他人不可以
  await go(B, 'luck');
  if (await B.locator('#luckd').count()) await B.click('#luckd [data-x]');
  is('其他人沒有這個掣', await B.locator('[data-a=luck0]').count(), 0);
  await B.evaluate(() => send({ k: 'luck0' }));
  await idle(B);
  is('伺服器也不准', await B.evaluate(() => !!NET.room.lk));
  await go(A, 'luck');
  await A.click('[data-a=luck0]');
  await A.click('[data-a=luck0]');
  for (const p of [A, B]) await p.waitForSelector('.lk0');
  is('全部手機由零開始', await B.evaluate(() => LuckRules.total(NET.room).length), 0);
});
