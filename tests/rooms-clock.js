// 回合計時：以伺服器為準，兩部模擬手機
require('./room-server')(8799, async ({ party, go, is }) => {
  const {
    L: [A, B],
    code,
  } = await party(['阿晴', '阿樂'], { reducedMotion: 'reduce' });
  const P = [A, B],
    left = (p) => p.evaluate(() => ckLeft()),
    rev = (p) => p.evaluate(() => NET.room.bd.rev),
    same = async () => {
      for (let i = 0; i < 60; i++) {
        const s = await Promise.all(P.map((p) => p.evaluate(() => (anim || BD.fly || BD.ask || !BD.on ? Math.random() : BD.rev))));
        if (s[0] === s[1]) return;
        await A.waitForTimeout(100);
      }
      throw new Error('兩部手機不同步');
    };
  // 系統隨機補的彩蛋會停住時間，這裡不找
  const noEgg = () => {
    const out = bdOut;
    bdOut = () => {
      const b = out();
      delete b.at;
      delete b.egg;
      return b;
    };
  };
  for (const p of P) {
    await go(p, 'board');
    await p.waitForSelector('[data-a=bstart]');
    await p.evaluate(noEgg);
  }
  await A.click('[data-a=sec][data-i="30"]');
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  const T = (await A.evaluate(() => S.board.turn === 0)) ? A : B,
    O = T === A ? B : A;
  is('開局選的時間，兩部手機一樣', await Promise.all(P.map((p) => p.evaluate(() => ckSec()))), [30, 30]);
  await T.click('.crd [data-a=news]');
  await same();
  let x = await Promise.all(P.map(left));
  is('輪到的人開始倒數，兩部手機差不到一秒', x[0] > 25 && x[0] <= 30 && Math.abs(x[0] - x[1]) < 1);
  is('寫明輪到誰', (await T.textContent('#ck')).includes('輪到你') && /阿/.test(await O.textContent('#ck')));

  // 時間未到，別的手機不可以代行
  const r = await rev(O);
  await O.evaluate(() => bdAuto());
  await O.waitForTimeout(600);
  is('時間未到，伺服器不接受代行', await rev(T), r);
  is('被退回後仍然輪到同一個人', await T.evaluate(() => [S.board.turn, S.board.ph]), [0, 'roll']);

  // 重新載入不會重新計時
  await T.waitForTimeout(2500);
  const a = await left(T);
  await T.reload();
  await T.waitForFunction(() => BD.on && CK);
  await T.evaluate(noEgg);
  is('重新載入後時間沒有多了', (await left(T)) < a);

  // 規則：別人行動時不會被關掉
  await O.click('.tbar [data-a=guide][data-i=""]');
  // 暫停
  await T.evaluate(() => {
    action('hold')({});
    draw();
  });
  await same();
  is('別人行動時規則不會被關上', await O.locator('#evd.guide').count(), 1);
  await O.click('#evd .gh button');
  await O.waitForTimeout(400);
  is('寫明已暫停', (await O.textContent('#ck')).includes('已暫停'));
  const h = await T.evaluate(() => ClockRules.left(CK, Date.now()));
  await T.waitForTimeout(1200);
  is('暫停時不計', await T.evaluate(() => ClockRules.left(CK, Date.now())), h);
  await O.click('#idle [data-a=hold]');
  await same();

  // 加時一次
  const b0 = await left(T);
  for (let i = 0; i < 2; i++) {
    await T.evaluate(() => {
      action('more')({});
      draw();
    });
    await same();
  }
  const b1 = await left(T);
  is('加時只可以一次', b1 > b0 + 28 && b1 < b0 + 30.5);

  // 改時間：全部手機一齊改
  await O.click('#ck');
  await O.click('#evd [data-a=sec][data-i="90"]');
  await same();
  x = await Promise.all(P.map(left));
  is(
    '玩緊可以改時間，由頭計過',
    x.every((v) => v > 87 && v <= 90),
  );
  await O.click('#evd [data-a=sec][data-i="0"]');
  await same();
  is('不限時', await T.evaluate(() => ckLeft() === Infinity && document.querySelector('#ck').textContent.includes('不限時')));
  await O.click('#evd .go');
  is('不限時未夠一分鐘，沒有代行按鈕', await O.locator('[data-a=nudge]').count(), 0);
  const k = await O.evaluate(() => S.board.mv?.k || 0);
  await O.evaluate(() => (BD.t0 -= 61000));
  await O.click('[data-a=nudge]');
  await O.waitForFunction((k) => (S.board.mv?.k || 0) > k, k);
  await same();
  is('不限時可以幫人行一步', true);

  // 真的等到夠鐘：輪到的人在線但沒有動作
  const Q = (await A.evaluate(() => bdWho() === 0)) ? A : B;
  await Q.evaluate(() => {
    S.board.ph = 'roll';
    S.board.card = S.board.cas = S.board.race = S.board.bill = S.board.auc = null;
    S.board.jail = S.board.jail.map(() => 0);
    draw();
  });
  await same();
  const W = (await A.evaluate(() => S.board.turn === 0)) ? A : B,
    k2 = await A.evaluate(() => S.board.mv.k);
  await W.evaluate(() => {
    action('sec')({ i: 30 });
    draw();
  });
  await same();
  const t0 = Date.now();
  await W.waitForFunction(() => ckLeft() < 9.5, null, { timeout: 26000 }); // 動畫的時間不計，所以可能多幾秒
  await W.screenshot({ path: 'rc_low.png' });
  is(
    '剩十秒轉紅色，可以加時',
    await W.evaluate(() => !!document.querySelector('.ck.low') && !!document.querySelector('#idle [data-a=more]')),
  );
  await A.waitForFunction((k) => S.board.mv.k > k, k2, { timeout: 15000 });
  const s = (Date.now() - t0) / 1000;
  is('夠鐘就代行擲骰', s > 28.5 && s < 37);
  is('寫明系統代行', await A.evaluate(() => S.board.logs.some((x) => x.startsWith('系統代'))));

  // 獎池紀錄：兩部手機見到同一個人
  await same();
  const Z = (await A.evaluate(() => S.board.turn === 0)) ? A : B;
  await Z.evaluate(() => {
    pay(0, 50, -1, '測試');
    draw();
  });
  await same();
  const w = await Promise.all(P.map((p) => p.evaluate(() => S.names[S.board.potL[0].i] + S.board.potL[0].y)));
  is('獎池紀錄兩部手機一樣', w[0], w[1]);
});
