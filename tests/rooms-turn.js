// 行大運：輪到你的提醒、獎池進出的提示、坐監的人收不到租。兩部模擬裝置在真人房間
require('./room-server')(8831, async ({ party, go, is }) => {
  const {
    L: [A, B],
  } = await party(['阿晴', '阿樂'], { viewport: { width: 1200, height: 800 } });
  const P = [A, B];
  for (const p of P) await go(p, 'board');
  // 不找彩蛋：不告訴伺服器停在哪一格
  for (const p of P)
    await p.evaluate(() => {
      const out = bdOut;
      bdOut = () => {
        const B = out();
        delete B.at;
        delete B.egg;
        return B;
      };
      window.heard = [];
      // 每種音效用的音高不同，靠音高認出播了哪一種
      const set = AudioParam.prototype.setValueAtTime;
      AudioParam.prototype.setValueAtTime = function (v, t) {
        window.heard.push(v);
        return set.call(this, v, t);
      };
    });
  await A.waitForSelector('[data-a=bstart]');
  await A.click('[data-a=deal]').catch(() => {});
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  const T = (await A.evaluate(() => S.board.turn === 0)) ? A : B,
    O = T === A ? B : A;
  await T.click('.crd [data-a=news]');

  /* ---------- 輪到你 ---------- */
  is('輪到自己：畫面寫「輪到你」', (await T.waitForSelector('#myturn')).textContent && (await T.textContent('#myturn')).includes('輪到你'));
  is('有提示音', await T.evaluate(() => window.heard.includes(1175)));
  is('其他人沒有這個提示', await O.locator('#myturn').count(), 0);
  is('其他人見到輪到誰', /準備擲骰|行動中/.test(await O.textContent('.dockb')));
  await T.waitForFunction(() => !document.getElementById('myturn'));
  is('同一個回合重畫不會再提', await T.evaluate(() => (draw(), !document.getElementById('myturn'))));

  /* ---------- 坐監收不到租 ---------- */
  const land = (jail) =>
    T.evaluate((jail) => {
      Object.assign(S.board, {
        ph: 'roll',
        pos: [9, 10],
        again: 0,
        jail: [0, jail],
        fx: '',
        own: { 9: [1, 2, 0] },
        zoo: [1, 1],
        items: [[], []],
        cash: [1000, 1000],
        card: null,
        land: null,
      });
      window.cards = land(0);
      const r = { cash: [...S.board.cash], t: S.board.land?.t || '' };
      draw();
      return r;
    }, jail);
  let r = await land(1);
  is('業主坐監：不用付租', r.cash, [1000, 1000]);
  is('寫明某人坐監，今次免租', /坐監，今次免租/.test(r.t));
  r = await land(0);
  is('業主離開差館：照樣收租', r.cash[1] > 1000 && r.cash[0] < 1000);

  /* ---------- 獎池 ---------- */
  await T.evaluate(() => {
    Object.assign(S.board, { ph: 'roll', pot: 300, land: null });
    draw();
  });
  await O.waitForFunction(() => S.board.pot === 300);
  is('地圖上寫着獎池金額', await O.textContent('.potm b'), '300');
  await T.evaluate(() => {
    pay(0, 120, -1, '交稅');
    draw();
  });
  await O.waitForSelector('.potm.up');
  is('有錢放入：其他人見到加了多少', await O.evaluate(() => document.querySelector('.potm').dataset.up), '+120');
  is('金額即時增加', await O.textContent('.potm b'), '420');
  await T.evaluate(() => {
    Object.assign(S.board, { pos: [30, 10], bill: null });
    land(0);
    draw();
  });
  const [mine, his] = await Promise.all(P.map((p) => p.waitForSelector('#potwin').then((e) => e.textContent()))).then((x) =>
    T === A ? x : x.reverse(),
  );
  is('贏走獎池：贏的人見到', mine.includes('你贏走獎池') && mine.includes('+420'));
  is('其他人見到誰贏、贏多少', his.includes('贏走獎池') && his.includes('+420') && !his.includes('你贏'));
  is('有獎池音效', await O.evaluate(() => window.heard.includes(1568)));
  await O.waitForFunction(() => document.querySelector('.potm b')?.textContent === '0');
  is('獎池歸零', 1, 1);
  await T.waitForFunction(() => !seeWait() && !BD.fly);

  /* ---------- 分頁在背景時輪到你 ---------- */
  await O.evaluate(() => {
    window.hid = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.hid });
  });
  await T.evaluate(() => {
    Object.assign(S.board, { ph: 'roll', land: null, bill: null, again: 0, round: 2 });
    end();
    if (S.board.ph !== 'roll') S.board.ph = 'roll';
    draw();
  });
  await O.waitForFunction(() => document.title === '輪到你！', null, { timeout: 10000 });
  is('背景分頁：標題寫「輪到你！」', 1, 1);
  await O.evaluate(() => {
    window.hid = false;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  is('回來之後標題還原，並補回提示', await O.evaluate(() => [document.title === TITLE, !!document.getElementById('myturn')]), [true, true]);
});
