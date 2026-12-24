// 今晚財神的測試模式：一個人試完整流程，而且不會影響真人房間
require('./room-server')(8871, async ({ ROOT, phone, party, go, is }) => {
  const total = (p) => p.evaluate(() => LuckRules.total(lkRoom()).map((x) => [x.id, x.pt])),
    // 畫圖時用過的全部文字
    said = (p) =>
      p.evaluate(async () => {
        const L = [],
          o = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (s, ...a) {
          L.push(s);
          return o.call(this, s, ...a);
        };
        await luckImage();
        CanvasRenderingContext2D.prototype.fillText = o;
        return L.join('|');
      }),
    reveal = async (p, name) => {
      await p.click('[data-a=crown]');
      await p.waitForSelector('#luckd .lki img');
      await p.waitForTimeout(300);
      await p.screenshot({ path: name + '.png' });
      const src = await p.getAttribute('.lki img', 'src');
      require('fs').writeFileSync(name + '.jpg', Buffer.from(src.split(',')[1], 'base64'));
      is(name + '：檔名寫明是測試', await p.getAttribute('#luckd a', 'download'), 'LunarBox-test.jpg');
      await p.click('#luckd [data-x]');
      is(name + '：圖寫明是測試', /測試圖片/.test(await said(p)));
    };
  /* 未開房：由首頁進入，用示範資料 */
  const p = await phone({ reducedMotion: 'reduce' });
  await p.goto(ROOT + '/');
  await p.click('[data-a=solo]');
  await p.click('#solo [data-v=luck]');
  await p.waitForSelector('.tst');
  is('未玩過就沒有分', await total(p), []);
  await p.screenshot({ path: 'rlt_empty.png', fullPage: true });
  await p.click('.lk0 [data-a=lkdemo]');
  await p.waitForSelector('.lkl li');
  is('示範有四個人', (await total(p)).length, 4);
  is('頁面標明是示範', await p.locator('text=示範資料，唔係真結果').count(), 1);
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'rlt_demo.png', fullPage: true });
  await reveal(p, 'rlt_demo_img');
  is('示範資料不會存起來', await p.evaluate(() => S.lk), null);
  await p.click('[data-a=lkdemo]');
  await p.waitForSelector('.lk0');
  /* 同電腦玩一局魚蝦蟹：自己做莊 */
  await go(p, 'fish');
  await p.waitForSelector('.tst');
  await p.evaluate(() => {
    S.bamt = 500;
    A.buyin();
    A.bank({ i: 0 });
    A.free({ g: 'fish' });
    draw();
    A.roll({ g: 'fish' });
  });
  await p.waitForFunction(() => !busy && S.fish.done);
  is('輸贏記下來，總和是零', await p.evaluate(() => Object.values(S.lk.fish).reduce((a, x) => a + x, 0) === 0 && 0 in S.lk.fish));
  const fish = await total(p);
  await go(p, 'tally');
  await p.waitForSelector('a[href="#luck"]');
  await p.click('[data-a=closeTable]');
  await p.click('[data-a=closeTable]');
  is('收檔後分數不變', await total(p), fish);
  /* 行大運完場 */
  await go(p, 'board');
  await p.click('[data-a=bstart]');
  await p.evaluate(() => {
    S.board.round = S.board.max;
    newRound();
    draw();
  });
  is('行大運完場只記一次', await p.evaluate(() => [S.board.ph, S.lk.bd.length]), ['over', 1]);
  await p.click('.card a[href="#luck"]');
  await p.waitForSelector('.lkl li');
  is('仍然是測試模式', await p.locator('.tst').count(), 1);
  is('標明是試玩', await p.locator('text=同電腦試玩嘅分數').count(), 1);
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'rlt_real.png', fullPage: true });
  await reveal(p, 'rlt_real_img');
  const mine = await total(p);
  await p.click('[data-a=lkdemo]');
  await p.click('[data-a=lkdemo]');
  is('看完示範，自己的分數仍在', await total(p), mine);
  await p.click('[data-a=luck0]');
  await p.click('[data-a=luck0]');
  await p.waitForSelector('.lk0');
  /* 在真房間裡試：不影響房間 */
  const {
    L: [A1, B1],
  } = await party(['阿晴', '阿樂'], { reducedMotion: 'reduce' });
  await go(A1, 'luck');
  await A1.click('[data-a=luckt]');
  await A1.click('.lk0 [data-a=lkdemo]');
  await reveal(A1, 'rlt_room_img');
  is('另一部手機沒有收到', [await B1.evaluate(() => !!NET.room.lk), await B1.locator('#luckd').count()], [false, 0]);
  await A1.click('[data-a=testoff]');
  await A1.waitForFunction(() => inRoom() && NET.st === 'on');
  await A1.waitForSelector('.code');
  is('返回房間，沒有測試的分', await A1.evaluate(() => [!!NET.room.lk, NET.room.people.length]), [false, 2]);
  await go(A1, 'luck');
  await A1.waitForSelector('.lk0 [data-a=luckt]');
});
