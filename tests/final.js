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
        const wait = [S.board.cash.join(), S.board.ph]; // 看完才派錢：未按之前現金不變
        if (o.go !== 0 && (S.board.due || S.board.sh)) {
          newsOk();
          if (S.board.ph === 'show') showEnd();
        }
        return { wait, t: NW(S.board.news)[0], cash: S.board.cash, sale: S.board.sale, ph: S.board.ph, d: S.board.hist[0].d };
      },
      [round, o],
    );
  let r = await to(6);
  is('倒數十輪：排得愈後派得愈多', [r.t, r.cash], ['收爐倒數', [1100, 1100, 1100, 1100]]);
  is('派錢之前先公布', r.wait, ['900,800,700,600', 'news']);
  await to(6, { go: 0 });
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
  r = await to(12, { cash: [5000, 800, 700, 600] });
  is('加碼：落後多，就收返差距的四成', r.cash, [5000, 800, 700, 2360]);
  const won = new Set();
  for (let k = 0; k < 40 && won.size < 2; k++) {
    r = await to(13);
    const w = r.cash[3] !== 600;
    won.add(w);
    if (r.t !== '首尾對決' || JSON.stringify(r.cash) !== JSON.stringify(w ? [750, 800, 700, 750] : [900, 800, 700, 600])) won.add('錯');
  }
  is('首尾對決：贏了平分現金，輸了沒有損失', [...won].sort(), [false, true]);
  is('短終局沒有首尾對決', (await to(8, { max: 10 })).t, '終局加碼');
  r = await to(14, { pot: 120 });
  is('搶獎池：三個人分晒', r.t === '全城搶獎池' && r.cash.reduce((a, x) => a + x) === 3000 + 620);
  const dice = r.d.map((x) => +x.match(/擲出 (\d+)/)[1]);
  is(
    '搶獎池：前兩名擲兩粒，後兩名擲三粒',
    dice.every((x, j) => (j < 2 ? x >= 2 && x <= 12 : x >= 3 && x <= 18)),
  );

  is('搶獎池：未看完之前沒有派錢', r.wait, ['900,800,700,600', 'news']);
  // 測試模式：公布、一齊看擲骰、看完才可以繼續
  await to(14, { pot: 120, go: 0 });
  await p.click('.crd [data-a=news]');
  is('擲骰時未派錢', await p.evaluate(() => [S.board.ph, S.board.pot, S.board.cash.join()]), ['show', 120, '900,800,700,600']);
  is('未播完不可以跳過', await p.locator('[data-a=showok]').count(), 0);
  await p.waitForSelector('[data-a=showok]', { timeout: 20000 });
  await p.screenshot({ path: 'fin_show.png' });
  const txt = await p.textContent('.crd.show');
  is(
    '寫明獎池、誰贏和為什麼',
    /獎池 120 ＋ 加碼 500 ＝ 620/.test(txt) &&
      /擲到 \d+ 點，(最大|再擲贏咗)/.test(txt) &&
      txt.includes('最大 50%、第二 30%、第三 20%') &&
      ['+310', '+190', '+120'].every((x) => txt.includes(x)),
  );
  await p.click('[data-a=showok]');
  is('看完就派錢', await p.evaluate(() => [S.board.pot, S.board.cash.reduce((a, x) => a + x)]), [0, 3620]);

  // 幫落後的人追上的全城大事
  const news = async (fx, o = {}) =>
    to(3, { decks: await p.evaluate((fx) => ({ c: [], g: [], n: [NEWS.findIndex((x) => x[2] === fx)] }), fx), ...o });
  r = await news('robin', { cash: [4000, 800, 700, 600] });
  is('劫富濟貧：畀兩成現金', r.cash, [3200, 800, 700, 1400]);
  is('劫富濟貧：最少 200', (await news('robin')).cash, [700, 800, 700, 800]);
  r = await news('draw');
  is(
    '大抽獎：一個人得 800',
    r.cash.reduce((a, x) => a + x),
    3800,
  );
  is(
    '大抽獎：寫明各人有幾張籌',
    r.d.map((x) => parseInt(x)),
    [1, 2, 3, 4],
  );
  await news('lot');
  is('政府配舖：最後一名得一間舖', await p.evaluate(() => Object.values(S.board.own)), [[3, 0, 0]]);
  r = await news('lot', {
    own: await p.evaluate(() => Object.fromEntries(C.map((x, c) => [c, [0, 0, 0]]).filter(([c]) => C[c][1] === 'p'))),
  });
  is('政府配舖：全部賣晒就派錢', r.cash, [900, 800, 700, 1000]);
  await news('small', { own: { 1: [0, 0, 0], 8: [3, 0, 0] } });
  is('撐小店：後一半人的租金雙倍', await p.evaluate(() => [rentMul(1), rentMul(8), mark(1).join(), mark(8).join(), S.board.low]), [
    1,
    2,
    '',
    '租×2',
    [0, 0, 1, 1],
  ]);
  is(
    '已離開的人不當作最後一名',
    await p.evaluate(() => {
      Object.assign(S.board, { ids: ['a', 'b', 'c', 'd'], quit: ['d'], own: {}, cash: [900, 800, 700, 0] });
      BD.on = true;
      BD.me = 0;
      const r = [ranks(), lagging()];
      BD.on = false;
      delete S.board.quit;
      delete S.board.ids;
      return r;
    }),
    [[0, 1, 2], [2]],
  );
  await news('small', { own: { 1: [0, 0, 0], 8: [3, 0, 0] } });
  is(
    '轉換座位之後，撐小店仍然跟住原本的人',
    await p.evaluate(() => {
      const t = bdTurn({ ...S.board, ids: [1, 2, 3, 4] }, 3);
      return [t.low, t.own[8][0]];
    }),
    [[1, 0, 0, 1], 0],
  );
  is(
    '補運的卡：落後的人收多些',
    await p.evaluate(() => {
      const x = LOTS.findIndex((x) => x[2].low);
      return [900, 500].map((v) => {
        Object.assign(S.board, { ph: 'card', card: ['c', x], turn: 0, own: {}, cash: [v, 800, 700, 600] });
        card();
        return S.board.cash[0] - v;
      });
    }),
    [100, 500],
  );
  r = await to(15);
  is('最後一輪', r.t, '最後一輪');
  await p.click('.crd [data-a=ev]');
  is('詳情列出終局', (await p.textContent('#evd')).includes('最後 10 輪：收爐倒數'));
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
