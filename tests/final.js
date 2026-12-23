// 行大運的規則：起點派錢、起樓上限和提醒、終局、收爐獎金
const { chromium } = require('playwright'),
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
(async () => {
  const b = await chromium.launch(),
    p = await (await b.newContext({ viewport: { width: 390, height: 700 }, reducedMotion: 'reduce' })).newPage(),
    errs = [],
    is = (n, a, w = true) => {
      const ok = JSON.stringify(a) === JSON.stringify(w);
      console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ` 得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(w)}`));
      if (!ok) errs.push(n);
    };
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(ROOT + '/index.html#board');
  await p.click('[data-a=max][data-i="10"]');
  is('開局前寫明終局有幾多輪', (await p.textContent('.fh')).includes('最後 5 輪'));
  await p.click('[data-a=max][data-i="15"]');
  await p.click('[data-a=bstart]');
  await p.click('.crd [data-a=news]');
  const put = (o) =>
    p.evaluate((o) => {
      Object.assign(
        S.board,
        { ph: 'roll', turn: 0, fx: '', zoo: [1, 1, 1, 1].map(() => 5), day: '', cash: [2000, 2000, 2000, 2000], sale: -1 },
        o,
      );
      draw();
    }, o);

  // 起樓：每回合一層，提醒寫明邊間舖
  await put({ own: { 1: [0, 0, 0], 3: [0, 0, 0] }, round: 2, bn: 0 });
  is('提醒有兩間可以起', (await p.textContent('.upc')).includes('有 2 間舖可以起樓'));
  is('地圖標出兩格', await p.locator('.sq q', { hasText: '可起' }).count(), 2);
  await p.click('.upb');
  is('起了一層', await p.evaluate(() => own(1)[1] + own(3)[1]), 1);
  await p.evaluate(() => {
    A.build({ i: 1 });
    A.build({ i: 3 });
  });
  is('同一回合不可以再起', await p.evaluate(() => own(1)[1] + own(3)[1]), 1);
  is('寫明下個回合再起', (await p.textContent('.upx')).includes('下個回合'));
  is('地圖不再標出', await p.locator('.sq q', { hasText: '可起' }).count(), 0);
  is(
    '孖寶再擲仍是同一回合，換人才重新計',
    await p.evaluate(() => {
      S.board.again = 1;
      end();
      const x = buildLeft();
      end();
      return [x, buildLeft()];
    }),
    [0, 1],
  );
  await put({ own: {}, bn: 0 });
  is('沒有舖位可以起就不提醒', await p.locator('.upc').count(), 0);

  // 終局：逐輪開始，倍數愈來愈大
  const steps = (max) =>
    p.evaluate((max) => {
      const out = [];
      for (let r = 1; r <= max; r++) {
        S.board.max = max;
        S.board.round = r;
        const F = fin();
        out.push([F.rent, F.go, F.build, F.sale].join('/'));
      }
      return out.filter((x, i) => x !== out[i - 1]).map((x) => `${out.indexOf(x) + 1}:${x}`);
    }, max);
  is('15 輪的終局', await steps(15), ['1:1/1/1/0', '6:1.5/1/1/0', '9:1.5/1/1/1', '12:2/2/2/1', '15:2.5/2/2/1']);
  is('10 輪的終局', await steps(10), ['1:1/1/1/0', '6:1.5/1/1/0', '7:1.5/1/1/1', '8:2/2/2/1', '10:2.5/2/2/1']);
  is('自己填 42 輪的終局', await steps(42), ['1:1/1/1/0', '33:1.5/1/1/0', '36:1.5/1/1/1', '39:2/2/2/1', '42:2.5/2/2/1']);
  is('自己填 12 輪的終局', await steps(12), ['1:1/1/1/0', '8:1.5/1/1/0', '9:1.5/1/1/1', '10:2/2/2/1', '12:2.5/2/2/1']);
  is(
    '收爐獎金計算同色：大地圖的新區也計，標準地圖不多計',
    await p.evaluate(() => {
      const was = JSON.stringify(S.board),
        out = [1, 0].map((big) => {
          mapSet(big);
          Object.assign(S.board, {
            big,
            max: 15,
            round: 15,
            turn: S.names.length - 1,
            z: 0,
            again: 0,
            own: big ? { 40: [0, 0, 0], 41: [0, 0, 0], 43: [0, 0, 0] } : { 1: [0, 0, 0], 3: [0, 0, 0] },
          });
          end();
          return S.board.bonus.map((x) => x[0]).join();
        });
      S.board = JSON.parse(was);
      mapSet(S.board.big);
      return out;
    }),
    ['1,0,0,0', '1,0,0,0'],
  );
  is(
    '租金倍數有上限',
    await p.evaluate(() => {
      Object.assign(S.board, { max: 15, round: 15, fx: 'fire', own: { 37: [1, 1, 0] } });
      return rent(37) === R10(baseRent(37, 1) * RENTCAP);
    }),
  );

  // 每輪開始時的終局大事
  const to = (round, o = {}) =>
    p.evaluate(
      ([round, o]) => {
        Object.assign(
          S.board,
          {
            max: 15,
            round: round - 1,
            turn: 3,
            again: 0,
            ph: 'roll',
            own: {},
            cash: [900, 800, 700, 600],
            items: [[], [], [], []],
            pot: 0,
          },
          o,
        );
        end();
        draw();
        return { t: NW(S.board.news)[0], cash: S.board.cash, sale: S.board.sale, ph: S.board.ph, d: S.board.hist[0].d };
      },
      [round, o],
    );
  let r = await to(6);
  is('倒數十輪：每人派 200', [r.t, r.cash], ['收爐倒數', [1100, 1000, 900, 800]]);
  await p.screenshot({ path: 'fin_start.png' });
  r = await to(9);
  is('清倉拍賣選了一間未賣出的舖', r.t === '清倉拍賣' && r.sale >= 0);
  is('大事卡寫明拍賣哪一間', (await p.textContent('.crd')).includes('今輪拍賣'));
  await p.click('.crd [data-a=news]');
  is('看完大事就拍賣', await p.evaluate(() => S.board.ph), 'auc');
  await p.click('[data-a=nobid]');
  is('拍賣完由原本的人擲骰', await p.evaluate(() => [S.board.ph, S.board.turn]), ['roll', 0]);
  r = await to(12);
  is('加碼：最後一名收 500', [r.t, r.cash], ['終局加碼', [900, 800, 700, 1100]]);
  r = await to(14, { pot: 120 });
  is('搶獎池：一個人贏晒', r.t === '全城搶獎池' && r.cash.reduce((a, x) => a + x) === 3000 + 620);
  r = await to(15);
  is('最後一輪', r.t, '最後一輪');
  await p.click('.crd [data-a=ev]');
  is('詳情列出終局', (await p.textContent('#evd')).includes('尾 10 輪：收爐倒數'));
  await p.click('#evd [data-x]');
  is(
    '完場加收爐獎金',
    await p.evaluate(() => {
      Object.assign(S.board, { round: 15, turn: 3, again: 0, ph: 'roll', own: { 1: [0, 4, 0], 3: [0, 3, 0] }, cash: [100, 100, 100, 100] });
      end();
      draw();
      return [S.board.ph, S.board.cash];
    }),
    ['over', [400, 100, 100, 100]],
  );
  is('完場寫明獎金', (await p.textContent('.card')).includes('收爐獎金'));
  await p.screenshot({ path: 'fin_over.png', fullPage: true });

  // 起點
  is(
    '經過起點有錢，終局加碼後雙倍',
    await p.evaluate(() => {
      const out = [];
      for (const round of [2, 12]) {
        Object.assign(S.board, { ph: 'roll', round, cash: [0, 0, 0, 0] });
        S.board.logs = [''];
        passGo(0);
        out.push(S.board.cash[0]);
      }
      return out;
    }),
    [200, 400],
  );
  is(
    '大地圖的起點派多些',
    await p.evaluate(() => {
      Object.assign(S.board, { round: 2, big: 1 });
      const x = goPay(0);
      S.board.big = 0;
      return x;
    }),
    300,
  );
  // 力度不影響點數：同一串亂數，大力和細力擲出一樣
  is(
    '力度不影響點數',
    await p.evaluate(() => {
      const real = crypto.getRandomValues.bind(crypto),
        out = [];
      for (const pw of [0, 100, -1]) {
        let k = 0;
        crypto.getRandomValues = (a) => ((a[0] = 7 + k++), a);
        anim = 0;
        Object.assign(S.board, { ph: 'roll', turn: 0, pos: [0, 0, 0, 0], jail: [0, 0, 0, 0], fx: '', egg: null, own: {}, round: 2 });
        const B = S.board;
        turn(0, pw);
        out.push(B.d.join());
      }
      crypto.getRandomValues = real;
      return new Set(out).size;
    }),
    1,
  );
  console.log('errs', errs);
  await b.close();
})();
