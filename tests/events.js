// 行大運的差館、求籤、利是、全城大事和新道具：逐款執行一次，對照效果；舊局的編號照樣讀得到
const ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', (x) => errs.push(x.message));
  const is = (n, a, w = true) => {
    const ok = JSON.stringify(a) === JSON.stringify(w);
    console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ` 得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(w)}`));
  };
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(ROOT + '/index.html#board');
  await p.click('[data-a=bstart]');
  // 每次由同一個局面開始：四個人在不同位置，各有兩間舖。at 是要改的地方
  await p.evaluate(() => {
    clearTimeout(tm);
    play = async () => {};
    window.at = (o = {}) => {
      Object.assign(
        S.board,
        {
          ph: 'roll',
          turn: 0,
          round: 3,
          fx: '',
          hot: [],
          news: 0,
          pot: 500,
          cash: [1000, 1000, 1000, 1000],
          pos: [2, 12, 22, 32],
          jail: [0, 0, 0, 0],
          free: [0, 0, 0, 0],
          paid: [0, 0, 0, 0],
          items: [[], [], [], []],
          slow: [0, 0, 0, 0],
          zoo: null,
          day: '',
          own: {},
          its: [],
          trap: null,
          block: -1,
          twice: 0,
          fast: 0,
          again: 0,
          dbl: 0,
          egg: null,
          eggs: [],
          bill: null,
          auc: null,
        },
        o,
      );
      const L = C.map((_, c) => c).filter((c) => C[c][1] === 'p');
      if (!o.own) [0, 1, 2, 3, 0, 1, 2, 3].forEach((i, k) => (S.board.own[L[k]] = [i, 0, 0]));
      return S.board;
    };
    // 擲出指定的骰
    window.throwIt = (a, b) => turn(0, -1, [a, b]);
  });

  /* ---------- 差館 ---------- */
  const jail = await p.evaluate(() => {
    const B = at({ jail: [1, 0, 0, 0] }),
      j = 10,
      out = [];
    B.pos[0] = j;
    for (let k = 0; k < 3; k++) {
      Object.assign(B, { turn: 0, ph: 'roll', again: 0 });
      anim = 0;
      out.push([jailLeft(0), B.cash[0]]);
      throwIt(1, 2);
      out.push([B.jail[0], B.pos[0]]);
    }
    return { out, cash: B.cash[0], pot: B.pot };
  });
  is('差館：等兩個回合，第三個回合免費離開並照點數行', jail.out, [
    [2, 1000],
    [2, 10],
    [1, 1000],
    [3, 10],
    [0, 1000],
    [0, 13],
  ]);

  /* ---------- 每一張卡 ---------- */
  const cards = await p.evaluate(() => {
    const bad = [];
    for (const [k, L] of [
      ['c', LOTS],
      ['l', LAIS],
    ])
      L.forEach((x, n) =>
        (x[2].pick || [0]).forEach((_, ch) => {
          const B = at();
          B.ph = 'card';
          B.card = [k, n];
          card(ch);
          if (
            B.cash.some((v) => !(v >= 0)) ||
            B.pos.some((v) => !(v >= 0 && v < C.length)) ||
            !['land', 'buy', 'roll', 'card', 'shop', 'cas', 'race', 'bill'].includes(B.ph)
          )
            bad.push([x[0], x[1], B.ph]);
          (B.its || []).forEach((e) => {
            if (/undefined|NaN/.test(JSON.stringify(itText(e)))) bad.push([x[1], itText(e)]);
          });
        }),
      );
    return bad;
  });
  is('每張求籤和利是都做得到', cards, []);
  const eff = await p.evaluate(() => {
    const run = (e, o, ch) => {
      const B = at(o);
      LOTS.push(['試', '試', e]);
      B.ph = 'card';
      B.card = ['c', LOTS.length - 1];
      card(ch);
      LOTS.pop();
      return B;
    };
    let B;
    const o = {};
    o.人人 = run({ all: 80 }).cash;
    o.獎池 = ((B = run({ pot: 20 })), [B.cash[0], B.pot]);
    o.派最低 = run({ last: 100 }, { cash: [1000, 900, 500, 900] }).cash;
    o.自己最低 = run({ last: 100 }, { cash: [100, 900, 500, 900] }).cash[0];
    o.交換 = run({ swap: 1 }, { cash: [100, 900, 5000, 900] }).pos;
    o.坐監不換 = run({ swap: 1 }, { cash: [100, 900, 5000, 1900], jail: [0, 0, 1, 0] }).pos;
    o.舞龍 = run({ march: 3 }, { jail: [0, 1, 0, 0] }).pos;
    o.巡舖 = run({ lots: 30 }).cash[0];
    o.再擲 = run({ again: 1 }).turn;
    o.一粒 = run({ slow: 1 }).slow[0];
    o.指定 = run({ it: 5 }).items[0];
    o.二選一 = [
      run(
        {
          pick: [
            ['甲', { m: 10 }],
            ['乙', { m: 20 }],
          ],
        },
        {},
        1,
      ).cash[0],
      run({
        pick: [
          ['甲', { m: 10 }],
          ['乙', { m: 20 }],
        ],
      }).cash[0],
    ];
    o.屬龍 = run({ m: 100 }, { zoo: [4, 0, 1, 2] }).cash[0] - 1100 === ZV.籤;
    return o;
  });
  is('卡的效果', eff, {
    人人: [1080, 1080, 1080, 1080],
    獎池: [1100, 400],
    派最低: [900, 900, 600, 900],
    自己最低: 200,
    交換: [22, 12, 2, 32],
    坐監不換: [32, 12, 22, 2],
    舞龍: [5, 12, 25, 35],
    巡舖: 1060,
    再擲: 0,
    一粒: 1,
    指定: [5],
    二選一: [1020, 1010],
    屬龍: true,
  });
  await p.evaluate(() => {
    const B = at();
    B.ph = 'card';
    B.card = ['c', LOTS.findIndex((x) => x[2].pick)];
    upd();
    clearTimeout(tm);
  });
  is('二選一有兩個掣', await p.locator('.crd [data-a=card]').count(), 2);
  await p.click('.crd [data-a=card][data-i="0"]');
  is('揀完就收錢', await p.evaluate(() => S.board.cash[0]), 1150);

  /* ---------- 全城大事 ---------- */
  const news = await p.evaluate(() => {
    const run = (fx, o) => {
      const B = at({ turn: 3, z: 0, round: 3, max: 60, ...o });
      B.decks = { c: [], g: [], l: [], n: [NEWS.findIndex((x) => x[2] === fx)] };
      end();
      return B;
    };
    let B;
    const o = {};
    o.大風 =
      ((B = run('wind', { jail: [0, 0, 1, 0] })),
      [B.pos[2], [...B.pos].sort((a, b) => a - b), B.pos[0] !== 2 && B.pos[1] !== 12 && B.pos[3] !== 32]);
    o.退稅 = run('refund', { paid: [0, 500, 9000, 100] }).cash;
    o.道具 = ((B = run('items', { items: [[1, 2], [3], [], [4]] })), [B.items.map((x) => x.length), B.items.flat().sort()]);
    o.特赦 = ((B = run('free', { jail: [0, 2, 0, 0] })), [B.jail, B.free]);
    B = run('hot');
    o.打卡 = [B.hot.length, B.hot.every((c) => rentMul(c) === 3), C.filter((_, c) => own(c) && rentMul(c) === 3).length];
    const go = (fx, d, from = 38) => {
      const B = at({ fx, pos: [from, 12, 22, 32], own: { 1: [0, 0, 0] } });
      anim = 0;
      throwIt(...d);
      return [B.pos[0], B.cash[0]];
    };
    o.雙倍 = go('twice', [1, 2])[0];
    o.三倍 = go('go3', [1, 2]);
    o.倒後 = go('back', [1, 2], 9);
    return o;
  });
  is('全城大事的效果', news, {
    大風: [22, [2, 12, 22, 32], true],
    退稅: [1000, 1050, 1300, 1010],
    道具: [
      [2, 1, 0, 1],
      [1, 2, 3, 4],
    ],
    特赦: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
    ],
    打卡: [3, true, 3],
    雙倍: 4,
    三倍: [1, 1600],
    倒後: [6, 1000],
  });

  /* ---------- 新道具 ---------- */
  const it = await p.evaluate(() => {
    let B;
    const o = {};
    B = at({ items: [[4], [15, 5], [], []], cash: [1000, 3000, 900, 900] });
    use(0, 4);
    beg(0);
    o.反彈討錢 = [B.cash[0] < 1000, B.cash[1] > 3000, B.items[1]];
    B = at({ items: [[9], [15], [], []] });
    use(0, 9);
    prank(9, 0, 1);
    o.反彈炮仗 = B.pos.slice(0, 2);
    B = at();
    const c = 5;
    trap(0, c);
    slip(0, c);
    o.自己踩 = B.cash[0];
    slip(1, c);
    slip(2, c);
    o.別人踩 = [B.cash, B.trap];
    B = at();
    pals(0, 2);
    o.雙份 = B.cash;
    B = at();
    duel(0, 1);
    o.猜枚 = [
      [1250, 750],
      [900, 1100],
    ].some((x) => x.join() === B.cash.slice(0, 2).join());
    B = at();
    upFree(0);
    o.起樓 = [B.cash[0], mine(0).reduce((a, x) => a + own(x)[1], 0)];
    B = at();
    callSale(0);
    const was = B.turn;
    o.拍賣 = B.ph;
    closeAuc();
    o.拍完 = [B.ph, B.turn === was];
    // 每件道具的提示都寫得出，換座位後仍然指同一個人
    B = at();
    trap(0, c);
    const T = bdTurn({ ...B, ids: [1, 2, 3, 4] }, 1);
    o.轉座位 = T.trap.i;
    return o;
  });
  is('新道具的效果', it, {
    反彈討錢: [true, true, [5]],
    反彈炮仗: [39, 12],
    自己踩: 1000,
    別人踩: [[1120, 880, 1000, 1000], null],
    雙份: [1130, 1000, 1130, 1000],
    猜枚: true,
    起樓: [1000, 1],
    拍賣: 'auc',
    拍完: ['roll', true],
    轉座位: 3,
  });

  /* ---------- 舊局 ---------- */
  is(
    '舊局的終局大事仍然是同一件',
    await p.evaluate(() => {
      const B = newsId({ news: 19, hist: [{ n: 19 }, { n: 3 }] });
      return [NW(B.news)[0] === FINAL[4][0], B.hist.map((h) => h.n), newsId(B).news];
    }),
    [true, [104, 3], 104],
  );
  is(
    '洗牌之後不會即刻又抽到同一張',
    await p.evaluate(() => {
      at().decks = { c: [], g: [], l: [], n: [] };
      let was = -1;
      for (let i = 0; i < 3000; i++) {
        const x = draw1('c', 5);
        if (x === was) return i;
        was = x;
      }
      return 'ok';
    }),
    'ok',
  );
  is(
    '獎池按點數分，兩個人也分得晒',
    await p.evaluate(() => {
      const run = (n) => {
        at();
        const h = {
          y: 'pot',
          v: 640,
          plus: 500,
          q: [0, 1, 2, 3],
          t: [[[6, 6]], [[3, 3]], [[2, 3]], [[2, 3]]].map((x, j) => (j < n ? x : [])),
        };
        return potCut(h);
      };
      return [run(4), run(2)];
    }),
    [
      [570, 340, 0, 230],
      [710, 430, 0, 0],
    ],
  );
  console.log('errs', errs);
  await b.close();
})();
