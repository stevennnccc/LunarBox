// 德州撲克的規則：牌型、下注次序、加注限制、邊池、分池、離線、離開，再隨機玩幾千鋪對數
const { randomInt } = require('crypto');
require('../js/poker-rules.js');
const L = globalThis.PokerRules,
  errs = [],
  is = (n, a, b = true) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : `\n  得到 ${JSON.stringify(a)}\n  應該 ${JSON.stringify(b)}`));
    if (!ok) errs.push(n);
  };
// 寫法：'As Th 2c'。花色 s 葵扇、h 紅心、c 梅花、d 階磚
const card = (t) => ('23456789TJQKA'.indexOf(t[0]) << 2) | 'shcd'.indexOf(t[1]),
  cards = (t) => t.split(' ').map(card);
const table = (chips, sb = 5) => {
  const pk = L.fresh(),
    sec = L.hidden(),
    away = new Set();
  let now = 1e6;
  const T = {
    ...{ pk, sec, away },
    wait: (ms) => (now += ms),
    do: (by, a, o = {}) => L.step(pk, { a, t: pk.t, ...o }, by, { rnd: (k) => randomInt(k), sec, now, online: (i) => !away.has(i) }),
    // 指定底牌和公共牌，測試才不靠運氣
    set: (h, d) => {
      h.forEach((x, i) => x && (sec.h[i + 1] = cards(x)));
      if (d) sec.d = cards(d);
    },
    go(by = 1) {
      now += 60000;
      return T.do(by, 'go');
    },
  };
  chips.forEach((v, i) => T.do(i + 1, 'sit', { v }));
  pk.sb = sb;
  return T;
};
const sumOf = (pk) => L.total(pk.chips) + L.total(pk.put);

/* ---------- 牌型 ---------- */
{
  const n = (t) => L.nameOf(L.best(cards(t)).v);
  is('高牌', n('As Kd 9h 7c 5s 3d 2h'), '高牌 A');
  is('一對', n('Ks Kd 9h 7c 5s 3d 2h'), '一對 K');
  is('兩對，取最大兩對', n('Ks Kd 7h 7c 5s 5d 2h'), '兩對 K 和 7');
  is('三條', n('9s 9d 9h 7c 5s 3d 2h'), '三條 9');
  is('順子', n('9s 8d 7h 6c 5s 3d 2h'), '順子，最大 9');
  is('A2345 是最細的順子', n('As 2d 3h 4c 5s Kd Kh'), '順子，最大 5');
  is('10JQKA 是最大的順子', n('As Kd Qh Jc Ts 2d 2h'), '順子，最大 A');
  is('QKA23 不是順子', n('Qs Kd Ah 2c 3s 7d 8h'), '高牌 A');
  is('同花', n('As 9s 7s 4s 2s Kd Kh'), '同花，最大 A');
  is('葫蘆', n('Ks Kd Kh 7c 7s 3d 3h'), '葫蘆 K 帶 7');
  is('兩個三條也是葫蘆', n('Ks Kd Kh 7c 7s 7d 3h'), '葫蘆 K 帶 7');
  is('四條', n('9s 9d 9h 9c 7s 7d 7h'), '四條 9');
  is('同花順', n('9s 8s 7s 6s 5s Ad Ah'), '同花順，最大 9');
  is('同花 A2345 也是同花順', n('As 2s 3s 4s 5s Kd Kh'), '同花順，最大 5');
  is('皇家同花順', n('As Ks Qs Js Ts 9s 2h'), '皇家同花順');
  is('同花和順子不是同一組牌，就只計同花', n('9s 8s 7s 6d 5s 2s 3h'), '同花，最大 9');
  is('只有兩張也寫得出', [n('Ks Kd'), n('As 2d')], ['一對 K', '高牌 A']);
  is('六張', n('Ks Kd 7h 7c 5s 5d'), '兩對 K 和 7');
  const order = [
      ...['As Kd 9h 7c 5s', '2s 2d 3h 4c 5s', '3s 3d 2h 2c 4s', '2s 2d 2h 3c 4s', 'As 2d 3h 4c 5s', '6s 2d 3h 4c 5s'],
      ...['7s 5s 4s 3s 2s', '2s 2d 2h 3c 3s', '2s 2d 2h 2c 3s', 'As 2s 3s 4s 5s', 'As Ks Qs Js Ts'],
    ].map((t) => L.five(cards(t))),
    up = order.every((v, i) => !i || L.cmp(v, order[i - 1]) > 0);
  is('牌型大小次序', up);
  const c = (a, b) => Math.sign(L.cmp(L.best(cards(a)).v, L.best(cards(b)).v));
  is('同一對，比腳牌', c('Ks Kd Ah 7c 5s 3d 2h', 'Kh Kc Qh 7c 5s 3d 2h'), 1);
  is('第六張之後不比', c('As Ad Kh Qc Js 3d 2h', 'As Ad Kh Qc Js 4d 2h'), 0);
  is('花色不分大小', c('As Ks 9s 7s 5s', 'Ah Kh 9h 7h 5h'), 0);
  is('葫蘆先比三條', c('3s 3d 3h Ac As', '4s 4d 4h 2c 2s'), -1);
  // 逐一數完全部 2,598,960 手五張牌，每種牌型的數目是公認的
  const m = Array(10).fill(0);
  for (let a = 0; a < 52; a++)
    for (let b = a + 1; b < 52; b++)
      for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) m[L.five([a, b, c, d, e])[0]]++;
  is('全部五張牌的數目', m, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 36, 4]);
}

/* ---------- 次序和下注 ---------- */
{
  const T = table([1000, 1000, 1000, 1000]),
    { pk, sec } = T;
  is('未入座不可以發牌', !!T.do(9, 'go'));
  is('發牌', [T.go(), pk.btn, pk.bl, pk.turn], ['', 1, [2, 3], 4]);
  is('盲注', [pk.bet, pk.cur, pk.min], [{ 2: 5, 3: 10 }, 10, 10]);
  is(
    '每人兩張，餘下的在牌堆，沒有重複',
    [Object.values(sec.h).map((x) => x.length), sec.d.length, new Set([...sec.d, ...Object.values(sec.h).flat()]).size],
    [[2, 2, 2, 2], 44, 52],
  );
  is('公開的資料沒有底牌和牌堆', ['h', 'd'].some((k) => k in pk) || !!pk.board.length || !!pk.last, false);
  is('未輪到不可以跟', !!T.do(1, 'call'));
  is('玩緊不可以加籌碼、離座、改盲注', [!!T.do(4, 'sit', { v: 100 }), !!T.do(4, 'up'), !!T.do(4, 'blind', { v: 10 })], [true, true, true]);
  is(
    '加注最少是大盲的兩倍',
    [!!T.do(4, 'raise', { v: 19 }), !!T.do(4, 'raise', { v: 1001 }), !!T.do(4, 'raise', { v: 20.5 })],
    [true, true, true],
  );
  is('加注到 30', [T.do(4, 'raise', { v: 30 }), pk.min, pk.turn, pk.chips[4]], ['', 20, 1, 970]);
  is('舊的一步不算', !!T.do(1, 'call', { t: pk.t - 1 }));
  is('再加最少要多 20', [!!T.do(1, 'raise', { v: 49 }), T.do(1, 'fold')], [true, '']);
  is('棄牌之後可以加籌碼，下一鋪才用', [T.do(1, 'sit', { v: 500 }), pk.chips[1], pk.buy[1]], ['', 1500, 1500]);
  T.do(2, 'call');
  is('大盲跟注後開翻牌，由莊位左邊先', [T.do(3, 'call'), pk.st, pk.board.length, pk.turn, pk.cur, L.pots(pk)[0].v], ['', 1, 3, 2, 0, 90]);
  is('可以過牌', [L.can(pk, 2), T.do(2, 'call'), pk.act[2]], [{ call: 0, raise: true, lo: 10, hi: 970 }, '', ['check', 0]]);
  T.do(3, 'raise', { v: 50 });
  T.do(4, 'call');
  is('有人下注，過了牌的人要再決定', [pk.turn, L.can(pk, 2).call], [2, 50]);
  T.do(2, 'fold');
  is('轉牌', [pk.st, pk.board.length, pk.turn], [2, 4, 3]);
  T.do(3, 'call');
  T.do(4, 'call');
  is('河牌', [pk.st, pk.board.length], [3, 5]);
  T.do(3, 'raise', { v: 100 });
  is(
    '全部人棄牌就贏，不用開牌',
    [T.do(4, 'fold'), pk.ph, pk.last.h, pk.last.w, pk.chips[3]],
    ['', 'show', {}, { 1: 0, 2: -30, 3: 110, 4: -80 }, 1110],
  );
  is('分了勝負就清走底牌和牌堆', [sec.h, sec.d], [{}, []]);
  is('太快不可以發下一鋪', !!T.do(1, 'go'));
  is('莊位輪到下一位', [T.go(), pk.btn, pk.bl], ['', 2, [3, 4]]);
}
{
  const T = table([1000, 1000]),
    { pk } = T;
  T.go();
  is('兩個人：莊位是小盲，翻牌前先行動', [pk.btn, pk.bl, pk.turn], [1, [1, 2], 1]);
  T.do(1, 'call');
  is('大盲仍然可以加', [pk.turn, L.can(pk, 2)], [2, { call: 0, raise: true, lo: 20, hi: 1000 }]);
  T.do(2, 'call');
  is('翻牌後由大盲先', pk.turn, 2);
}
{
  // 本金不同：邊池
  const T = table([100, 300, 1000, 1000]),
    { pk } = T;
  T.go(); // 莊 1，盲注 2 和 3，4 先
  T.set(['As Ad', 'Ks Kd', 'Qs Qd', '7h 2c'], '3h 4c 8d 9s Jc');
  T.do(4, 'raise', { v: 1000 });
  T.do(1, 'call');
  T.do(2, 'call');
  is(
    '全下時跟不足也可以',
    [pk.act[1], pk.act[2]],
    [
      ['all', 100],
      ['all', 300],
    ],
  );
  T.do(3, 'call');
  is('全部全下，直接開到底', [pk.ph, pk.last.board.length, pk.last.from], ['show', 5, 0]);
  is('三層底池，每層由有份的人比', pk.last.pot, [
    { v: 400, top: 100, who: [1, 2, 3, 4], win: [1] },
    { v: 600, top: 300, who: [2, 3, 4], win: [2] },
    { v: 1400, top: 1000, who: [3, 4], win: [3] },
  ]);
  is(
    '淨輸贏加起來是零',
    [pk.last.w, L.total(pk.last.w), L.nets(pk)],
    [{ 1: 300, 2: 300, 3: 400, 4: -1000 }, 0, { 1: 300, 2: 300, 3: 400, 4: -1000 }],
  );
  T.wait(3000);
  is('輸光的人不派牌，再帶入先有份', [T.do(3, 'go') !== '', T.go(3), pk.in], [true, '', [1, 2, 3]]);
  is('輸光的人可以再帶入', [T.do(4, 'sit', { v: 200 }), pk.chips[4], pk.buy[4], L.nets(pk)[4]], ['', 200, 1200, -1000]);
}
{
  const T = table([1000, 50]),
    { pk } = T;
  T.go();
  T.set(['2s 3d', 'As Ad'], '9h Jc 8d 7s Kc');
  T.do(1, 'raise', { v: 1000 });
  T.do(2, 'call');
  is(
    '沒有人跟的部分退回',
    [pk.last.pot, pk.last.back, pk.chips],
    [[{ v: 100, top: 50, who: [1, 2], win: [2] }], [1, 950], { 1: 950, 2: 100 }],
  );
}
{
  // 打和平分，零頭給莊位左邊第一個
  const T = table([1000, 1000, 1000]),
    { pk } = T;
  T.go(); // 莊 1，小盲 2，大盲 3
  T.set(['As Kd', '2s 3d', 'Ah Kc'], 'Qh Jc Td 4s 5c');
  T.do(1, 'raise', { v: 33 });
  T.do(2, 'fold');
  T.do(3, 'call');
  while (pk.ph === 'play') T.do(pk.turn, 'call');
  is('平分，零頭由莊位左邊先', [pk.last.pot, pk.last.w], [[{ v: 71, top: 33, who: [1, 3], win: [3, 1] }], { 1: 2, 2: -5, 3: 3 }]);
}
{
  // 全下不夠一次加注：行動過的人只可以跟
  const T = table([1000, 1000, 1000, 140]),
    { pk } = T;
  T.go();
  T.do(4, 'call');
  T.do(1, 'raise', { v: 100 });
  T.do(2, 'call');
  T.do(3, 'call');
  is('全下 140，不夠一次完整加注', [T.do(4, 'raise', { v: 140 }), pk.min, pk.cur], ['', 90, 140]);
  is(
    '加過注的人只可以跟或棄',
    [pk.turn, L.can(pk, 1), !!T.do(1, 'raise', { v: 500 })],
    [1, { call: 40, raise: false, lo: 230, hi: 1000 }, true],
  );
}
{
  const T = table([7, 1000, 1000]),
    { pk } = T;
  pk.btn = 2; // 令 1 做大盲：莊 3、小盲 1……所以直接指定
  T.go(2);
  is('籌碼不夠盲注就全下', [pk.bl, pk.act[1], pk.cur], [[1, 2], ['sb', 5], 10]);
  T.do(3, 'fold');
  T.do(1, 'call');
  is('對手全下，不用再問大盲', [pk.ph, pk.last.board.length, L.total(pk.chips)], ['show', 5, 2007]);
}

/* ---------- 時間、休息、離線、離開 ---------- */
{
  const T = table([1000, 1000, 1000, 1000]),
    { pk, sec } = T;
  T.away.add(4);
  T.go();
  is('離線的人不派牌', pk.in, [1, 2, 3]);
  T.do(2, 'late');
  is('未夠鐘不會代行', pk.fold, []);
  T.wait(31000);
  is('夠鐘要跟注就棄牌', [T.do(2, 'late'), pk.fold, pk.act[1]], ['', [1], ['fold', 0, 1]]);
  T.do(2, 'call');
  T.away.add(3);
  T.wait(11000);
  is('離線等十秒，可以過牌就代過牌', [T.do(2, 'late'), pk.st, pk.fold], ['', 1, [1]]);
  T.away.clear();
  T.do(pk.turn, 'raise', { v: 50 });
  T.do(pk.turn, 'fold');
  T.go();
  while (pk.turn !== 1) T.do(pk.turn, 'call');
  T.wait(31000);
  T.do(2, 'late');
  is('連續兩次夠鐘就當休息', pk.rest, [1]);
  while (pk.ph === 'play') T.do(pk.turn, 'call');
  T.go(2);
  is('休息的人不派牌', pk.in, [2, 3, 4]);
  is('回來就再有份', [T.do(1, 'rest', { on: 0 }), pk.rest], ['', []]);
  const all = sumOf(pk);
  // 輪到的人離開房間
  const gone = pk.turn;
  L.drop(pk, gone, sec, 2e9);
  is(
    '離開當棄牌，由下一位繼續，錢不會不見',
    [pk.ph, pk.fold, pk.p.includes(gone), sumOf(pk), gone in pk.buy],
    ['play', [gone], false, all, true],
  );
  const other = L.live(pk).find((id) => id !== pk.turn);
  L.drop(pk, other, sec, 2e9);
  is('只剩一個人就贏', [pk.ph, sumOf(pk), sec.d], ['show', all, []]);
  is('收枱清走籌碼，步數不重用', [T.do(1, 'close'), pk.buy, pk.p, pk.t > 5], ['', {}, [], true]);
  T.do(1, 'sit', { v: 100 });
  is(
    '設定要在鋪與鋪之間改',
    [T.do(1, 'blind', { v: 50 }), pk.sb, !!T.do(1, 'blind', { v: 0 }), !!T.do(1, 'limit', { s: 7 })],
    ['', 50, true, true],
  );
  is('離座再回來，籌碼照舊', [T.do(1, 'up'), pk.p.length, T.do(1, 'sit'), pk.p, pk.buy[1]], ['', 0, '', [1], 100]);
  is(
    '奇怪的金額',
    [-5, 1.5, '100', NaN, 1e9].every((v) => !!T.do(2, 'sit', { v })),
  );
  is(
    '手機沒有牌堆，不會自己發牌或者下注',
    [L.step(pk, { a: 'sit', v: 100 }, 2, {}), L.step(pk, { a: 'go', t: pk.t }, 1, {}), pk.ph],
    ['', '', 'idle'],
  );
}

/* ---------- 隨機玩：錢不會多也不會少，一定會完，每人的機會一樣 ---------- */
{
  let bad = '',
    side = 0;
  const N = 4000,
    share = Array(9).fill(0),
    seen = Array(52).fill(0);
  for (let g = 0; g < N && !bad; g++) {
    const k = 2 + (g % 7),
      T = table(Array.from({ length: k }, () => 20 + randomInt(400))),
      { pk, sec } = T,
      all = sumOf(pk);
    T.go(1 + randomInt(k));
    Object.values(sec.h)
      .flat()
      .forEach((c) => seen[c]++);
    let i = 0;
    while (pk.ph === 'play' && i++ < 400) {
      const id = pk.turn,
        o = L.can(pk, id),
        x = randomInt(100);
      if (!L.live(pk).includes(id) || !pk.chips[id]) bad ||= '輪到不應該行動的人';
      if (x < 2 && k > 2) L.drop(pk, id, sec, 1e9);
      else {
        const e =
          x < 12
            ? T.do(id, 'fold')
            : x < 40 && o.raise
              ? T.do(id, 'raise', { v: x < 18 ? o.hi : o.lo + randomInt(o.hi - o.lo + 1) })
              : T.do(id, 'call');
        if (e) bad ||= e;
      }
      if (sumOf(pk) !== all) bad ||= '錢的總數變了';
      if (Object.values(pk.chips).some((v) => v < 0 || !Number.isInteger(v))) bad ||= '籌碼不對';
      if (L.total(L.nets(pk))) bad ||= '淨輸贏不是零';
    }
    if (pk.ph === 'play') bad ||= '沒有完';
    if (L.total(pk.last?.w)) bad ||= '這一鋪不是零';
    if (pk.last?.pot.some((x) => !x.win.length)) bad ||= '有底池沒有人贏';
    side += pk.last?.pot.length > 1;
    if (bad) console.log(bad, JSON.stringify(pk));
  }
  is('隨機玩四千鋪', bad, '');
  is('有試到邊池', side > 200);
  // 每張牌派到的機會一樣：卡方檢定，51 個自由度，超過 100 的機會少於萬分之一
  const mean = seen.reduce((a, b) => a + b) / 52,
    chi = seen.reduce((a, x) => a + (x - mean) ** 2 / mean, 0);
  is('每張牌派到的機會一樣', chi < 100);
  for (let g = 0; g < 6000; g++) {
    const T = table([100, 100, 100, 100], 50);
    T.go();
    while (T.pk.ph === 'play') T.do(T.pk.turn, 'call');
    T.pk.last.pot.forEach((p) => p.win.forEach((id) => (share[id] += p.v / p.win.length)));
  }
  const tot = L.total(share);
  is(
    '四個人全下，每人贏四分之一',
    share.slice(1, 5).every((x) => Math.abs(x / tot - 0.25) < 0.03),
  );
}
console.log('errs', errs);
if (errs.length) process.exit(1);
