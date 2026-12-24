// 首頁顯示哪個遊戲正在玩；行大運開局後才來的人可以觀戰，而且不用等他
require('./room-server')(8862, async ({ ROOT, phone, party, go, is }) => {
  const {
      code,
      L: [A, B],
    } = await party(['阿晴', '阿樂'], { reducedMotion: 'reduce' }),
    bar = (p) => p.evaluate(() => document.querySelector('#now').innerText.replace(/\s+/g, ' ').trim());
  is('沒有人在玩就不顯示', await bar(A), '');
  await go(A, 'board');
  await A.click('[data-a=bstart]');
  await B.waitForSelector('.nowg');
  is('在首頁的人即時見到', await bar(B), '行大運進行中 第 1 輪，2 人在玩 返回遊戲');
  // 遲來的人
  const D = await phone({ reducedMotion: 'reduce' });
  await D.goto(`${ROOT}/?r=${code}`);
  await D.fill('#jn', '阿遲');
  await D.click('[data-a=enter]');
  await D.waitForSelector('.nowg');
  is('遲來的人見到去觀戰', await bar(D), '行大運進行中 第 1 輪，2 人在玩 去觀戰');
  await D.screenshot({ path: 'rn_home.png' });
  await D.click('.nowg');
  await D.waitForFunction(() => BD.on && BD.spec);
  await B.click('.nowg');
  await B.waitForFunction(() => BD.on && !BD.spec);
  is('寫明在觀戰', (await D.textContent('.spb')).includes('你在觀戰'));
  // 開局卡：兩個玩的人看完就可以繼續，不等觀戰的人
  const lead = async () => {
      for (const p of [A, B]) if (await p.evaluate(() => S.board.turn === 0)) return p;
    },
    same = (rev) => D.waitForFunction((r) => BD.rev >= r && !anim, rev),
    set = async (o) => {
      const p = await lead();
      await p.waitForFunction(() => !anim && !BD.fly && !seeWait());
      await p.evaluate((o) => {
        const now = S.board;
        Object.assign(now, o);
        draw();
      }, o);
      await p.waitForFunction(() => !BD.fly);
      await same(await p.evaluate(() => BD.rev));
      await D.waitForTimeout(150);
    },
    // 觀戰的人見到的按鈕，全部都應該是只看不改的
    acts = () =>
      D.evaluate(() =>
        [...document.querySelectorAll('.crd button, .dockb button, .foot button, .tbar button')]
          .filter((b) => b.offsetParent && !VIEWS.includes(b.dataset.a))
          .map((b) => b.dataset.a),
      ),
    you = () => D.evaluate(() => [...document.querySelectorAll('.crd, .dockb, .pw')].some((e) => /你(?!在觀戰)/.test(e.innerText)));
  const p0 = await lead();
  await p0.waitForSelector('.crd [data-a=news]');
  await D.waitForTimeout(300);
  await D.screenshot({ path: 'rn_deal.png' });
  await p0.waitForFunction(() => !seeWait());
  is('不用等觀戰的人看完', true);
  const base = { egg: null, seen: null, news: -1, auc: null, offer: null, cas: null, race: null, bill: null, land: null };
  // 娛樂場先測：兩個玩的人落好注就開骰
  for (const [name, o] of [
    ['擲骰', { ph: 'roll' }],
    ['買舖', { ph: 'buy' }],
    ['拍賣', { ph: 'auc', auc: { c: 1, v: 50, by: -1, out: [0, 0] } }],
    ['交易', { ph: 'offer', offer: { i: 1, j: 0, g: [], t: [], v: 50 } }],
    ['搶埋單', { ph: 'bill', bill: { s: 1, v: 100, w: -1, no: [0, 0], t: 0, g: 0, it: -1 } }],
  ]) {
    await set({ ...base, ...o });
    is(`${name}：觀戰的人沒有操作按鈕`, await acts(), []);
    is(`${name}：不會當觀戰的人是玩家`, await you(), false);
    await D.screenshot({ path: `rn_${o.ph}.png` });
  }
  await set({ ...base, ph: 'cas', cas: { bt: [0, 0], rd: [0, 0], r: null, w: [0, 0] } });
  is('娛樂場：觀戰的人沒有操作按鈕', await acts(), []);
  await D.screenshot({ path: 'rn_cas.png' });
  const t0 = Date.now();
  for (const p of [A, B]) await p.click('[data-a=croll]');
  await D.waitForFunction(() => S.board.cas?.r, null, { timeout: 15000 });
  is('玩的人齊了就開骰，不等觀戰的人', Date.now() - t0 < 15000);
  await D.waitForFunction(() => !anim);
  is('娛樂場結果：不會當觀戰的人是玩家', await you(), false);
  await D.screenshot({ path: 'rn_cas2.png', fullPage: true });
  // 資產排名：不是自己的回合都看得到
  await D.waitForFunction(() => !anim);
  await D.click('[data-a=ranks]');
  is('觀戰的人可以看排名', await D.isVisible('#evd.rks'));
  await D.keyboard.press('Escape');
  for (const p of [A, B]) {
    await p.waitForFunction(() => !anim);
    await p.evaluate(() => document.querySelector('[data-a=ranks]').click());
    is('玩的人任何時候都可以看排名', await p.isVisible('#evd.rks'));
    await p.keyboard.press('Escape');
  }
  // 觀戰的人直接送出局勢，伺服器不收
  const rev = await A.evaluate(() => BD.rev);
  await D.evaluate(() => ws.send(JSON.stringify({ t: 'bd', base: BD.rev, st: { ...NET.room.bd.st, pot: 99999 } })));
  await D.waitForTimeout(400);
  is('觀戰的人改不到局勢', await A.evaluate(() => [BD.rev, S.board.pot === 99999]), [rev, false]);
  // 表情
  await D.click('.rxt');
  await D.locator('#rx [data-k], #rx button:not(.rxt)').first().click();
  await A.waitForSelector('.rxp, .rxl > *', { timeout: 4000 }).catch(() => {});
  is('觀戰的人可以發表情', await A.evaluate(() => document.body.innerHTML.includes('阿遲')));
  // 完場
  await set({ ...base, ph: 'over' });
  await D.screenshot({ path: 'rn_over.png' });
  await D.click('[data-a=again]');
  await D.waitForSelector('[data-a=bstart]');
  is('下一盤預設有他份', await D.evaluate(() => bdSeats().length), 3);
  await go(D, 'home');
  is('完場後不再顯示', await bar(D), '');
  // 其他遊戲
  await go(A, 'home');
  await A.evaluate(() => send({ k: 'buyin', v: 500 }));
  await B.evaluate(() => send({ k: 'buyin', v: 500 }));
  await A.waitForFunction(() => Object.keys(NET.room.tb?.buy || {}).length === 2);
  is('只是入座未算開始', await bar(D), '');
  await A.evaluate(() => send({ k: 'try', g: 'fish', n: 1 }));
  await A.evaluate(() => send({ k: 'lr', a: 'sit' }));
  await B.evaluate(() => send({ k: 'lr', a: 'sit' }));
  await D.waitForFunction(() => NET.room.lr?.p.length === 2);
  await A.evaluate(() => send({ k: 'lr', a: 'go', t: NET.room.lr.t }));
  await D.waitForFunction(() => document.querySelectorAll('.nowg').length === 2);
  is('幾個遊戲同時進行', await bar(D), '大話骰進行中 第 1 鋪，2 人在玩 去看看 魚蝦蟹進行中 第 1 局，2 人入座 去看看');
  is('觀戰的人收不到未開的骰', await D.evaluate(() => [NET.hand === undefined, JSON.stringify(NET.room).includes('"h"')]), [true, false]);
  await D.screenshot({ path: 'rn_two.png' });
  // 誰是臥底：要三個人，所以再加一位玩，阿遲只看
  const C = await phone({ reducedMotion: 'reduce' });
  await C.goto(`${ROOT}/?r=${code}`);
  await C.fill('#jn', '阿康');
  await C.click('[data-a=enter]');
  await C.waitForSelector('#now');
  for (const p of [A, B, C]) await p.evaluate(() => send({ k: 'sp', a: 'sit' }));
  await D.waitForFunction(() => NET.room.sp?.p.length === 3);
  await A.evaluate(() => send({ k: 'sp', a: 'go', t: NET.room.sp.t }));
  await D.waitForFunction(() => document.querySelector('.nowg[href="#spy"]'));
  is('誰是臥底也會顯示', (await bar(D)).includes('誰是臥底進行中 第 1 局第 1 輪，3 人在玩 去看看'));
  const w = await A.evaluate(() => NET.card.w);
  await D.click('.nowg[href="#spy"]');
  await D.waitForSelector('.pg-spy .sys');
  is('觀戰的人收不到任何詞語', await D.evaluate((w) => [NET.card === undefined, JSON.stringify(NET.room).includes(w)], w), [true, false]);
});
