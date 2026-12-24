// 大話骰：規則、測試模式玩幾鋪、每個畫面大小的按鈕都不用滑就按得到、深色淺色
const { chromium } = require('playwright');
require('../js/liar-rules.js');
const L = globalThis.LiarRules,
  errs = [],
  is = (n, a, b = true) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : `\n  得到 ${JSON.stringify(a)}\n  應該 ${JSON.stringify(b)}`));
    if (!ok) errs.push(n);
  };

/* ---------- 規則 ---------- */
const table = (n = 3) => {
  const lr = L.fresh(),
    sec = { n: 0, h: {} };
  for (let i = 1; i <= n; i++) L.step(lr, { a: 'sit' }, i);
  lr.w = 0; // 等候時間另外測試
  let now = 1e6;
  const away = new Set(),
    c = () => ({ rnd: (k) => (Math.random() * k) | 0, sec, now, online: (i) => !away.has(i) });
  return { lr, sec, away, wait: (ms) => (now += ms), do: (by, a, o = {}) => L.step(lr, { a, t: lr.t, ...o }, by, c()) };
};
{
  const T = table(),
    { lr, sec } = T,
    call = (by, q, f, z) => T.do(by, 'call', { q, f, z });
  is('開始', T.do(2, 'go'), '');
  is('按開始的人先叫，每人五粒', [lr.turn, lr.in, Object.values(sec.h).map((x) => x.length)], [2, [1, 2, 3], [5, 5, 5]]);
  is('公開的資料沒有骰', JSON.stringify(lr).includes(JSON.stringify(sec.h[1])), false);
  is('起叫最少人數', !!call(2, 2, 3));
  is('未輪到不可以叫', !!call(1, 3, 3));
  is('起叫', call(2, 3, 4), '');
  is('一樣的不可以', !!call(3, 3, 4));
  is('點數細些不可以', !!call(3, 3, 3));
  is('同一個數，1 最大', L.callError(lr, { q: 3, f: 1 }), '');
  is(
    '轉叫齋可以少一個，點數任選，不可以少兩個',
    [L.callError(lr, { q: lr.call.q - 1, f: 2, z: true }), !!L.callError(lr, { q: lr.call.q - 2, f: 6, z: true })],
    ['', true],
  );
  is('數目多些，點數可以細些', call(3, 4, 2), '');
  is('超過全場的骰', !!L.callError(lr, { q: 16, f: 2 }));
  is(
    '奇怪的資料',
    [{}, { q: 5.5, f: 2 }, { q: 5, f: 7 }, { q: '5', f: 2 }].every((x) => !!L.callError(lr, x)),
  );
  is('叫 1 就是齋', [call(1, 4, 1), lr.call.z], ['', true]);
  is(
    '齋轉回飛，最少多兩個，點數任選',
    [L.callError(lr, { q: 6, f: 2, z: false }), !!L.callError(lr, { q: 5, f: 6, z: false }), !!L.callError(lr, { q: 6, f: 1, z: false })],
    ['', true, false],
  );
  sec.h = { 1: [1, 1, 1, 2, 2], 2: [1, 3, 3, 3, 3], 3: [2, 2, 2, 2, 2] };
  is('叫的人不可以開自己', [!!T.do(1, 'open'), !!T.do(1, 'cut')], [true, true]);
  is('未輪到不可以開', !!T.do(3, 'open'));
  is('舊的一步不算', !!L.step(lr, { a: 'open', t: lr.t - 1 }, 2, { rnd: () => 0, sec, now: 0 }));
  is('夠數，開的人輸', [T.do(2, 'open'), lr.last.real, lr.last.lose, lr.lost], ['', 4, 2, { 2: 1 }]);
  is('太快不可以下一鋪', !!T.do(2, 'go'));
  T.wait(3000);
  is('由輸的人開下一鋪', [!!T.do(1, 'go'), T.do(2, 'go'), lr.turn], [true, '', 2]);
  sec.h = { 1: [1, 4, 4, 2, 2], 2: [1, 3, 3, 3, 3], 3: [2, 2, 2, 2, 2] };
  call(2, 5, 4);
  is('劈：未輪到也可以，不夠數就叫的人輸 2 次', [T.do(1, 'cut'), lr.last.real, lr.last.lose, lr.lost], ['', 4, 2, { 2: 3 }]);
}
{
  const T = table(),
    { lr } = T;
  T.away.add(3);
  T.do(1, 'go');
  is('離線的人不派骰', lr.in, [1, 2]);
  T.do(1, 'call', { q: 2, f: 2 });
  T.do(1, 'late');
  is('在線的人未夠鐘，不會代叫', lr.turn, 2);
  T.away.add(2);
  T.do(1, 'late');
  is('離線未夠十秒，不會代叫', lr.turn, 2);
  T.wait(10000);
  is('離線十秒：代叫最細的數', [T.do(1, 'late'), lr.call, lr.turn], ['', { by: 2, q: 2, f: 3, z: false, late: true }, 1]);
  T.do(1, 'open');
  T.wait(3000);
  T.away.clear();
  T.do(lr.last.lose, 'go');
  const slow = lr.turn;
  is('夠鐘就代叫，連自己的手機都可以報', [T.wait(31000) > 0, T.do(slow, 'late'), lr.turn !== slow, lr.call.by], [true, '', true, slow]);
  Object.assign(lr, { call: { by: slow, q: L.most(lr), f: 1, z: true }, t: lr.t + 1, at: 0 });
  is('沒有更大的數就代開', [T.do(slow, 'late'), lr.ph, lr.last.late, lr.last.by !== slow], ['', 'show', true, true]);
  T.wait(3000);
  is('每人的時間只可以選幾種', [!!T.do(slow, 'limit', { s: 7 }), T.do(slow, 'limit', { s: 0 }), lr.s], [true, '', 0]);
  T.do(lr.last.lose, 'go');
  T.wait(31000);
  T.do(
    lr.in.find((id) => id !== lr.turn),
    'late',
  );
  is('不限時就不會夠鐘', lr.call, null);
  T.do(slow, 'limit', { s: 30 });
  is('未完不可以離座', !!T.do(2, 'up'));
  L.drop(lr, 2, T.sec);
  is('移除玩緊的人', [lr.ph, lr.p, T.sec.h], ['idle', [1, 3], {}]);
}
{
  // 叫完留時間給其他人決定
  const T = table(4),
    { lr } = T,
    call = (by, q, f) => T.do(by, 'call', { q, f });
  is('等候秒數只可以選幾種', [!!T.do(1, 'wait', { w: 60 }), T.do(1, 'wait', { w: 5 }), lr.w], [true, '', 5]);
  T.do(1, 'go');
  is('第一個叫不用等', call(1, 4, 2), '');
  is('開局後不可以改秒數', !!T.do(1, 'wait', { w: 0 }));
  is('要等的不計叫的人和下一位', L.undecided(lr), [3, 4]);
  is('未到時間，下一位不可以叫', !!call(2, 5, 2));
  T.do(3, 'ok');
  T.do(3, 'ok');
  T.do(2, 'ok');
  is('說了信就不用等他，重複按不會多計', [lr.ok, L.undecided(lr)], [[3], [4]]);
  T.away.add(4);
  is('離線的人不用等', call(2, 5, 2), '');
  T.away.clear();
  is('新的一叫由頭等過', [lr.ok, L.undecided(lr)], [[], [1, 4]]);
  T.wait(5000);
  is('時間到就可以叫', call(3, 6, 2), '');
  T.wait(6000);
  is('網絡慢，遲一秒的開仍然算', [T.do(1, 'open'), lr.last.by, lr.last.v], ['', 1, 1]);
  T.wait(3000);
  T.do(lr.last.lose, 'go');
  const a = lr.turn,
    other = lr.in.find((id) => id !== a && id !== L.asked(lr)[0] && id !== lr.in[(lr.in.indexOf(a) + 1) % 4]);
  call(a, 4, 2);
  T.wait(9000);
  is('過了時間，未輪到就不可以開，但可以劈', [!!T.do(other, 'open'), T.do(other, 'cut')], [true, '']);
  is(
    '舊房間沒有秒數和名單也可以玩',
    (() => {
      const o = table(2);
      delete o.lr.w;
      delete o.lr.ok;
      return [o.do(1, 'go'), o.do(1, 'call', { q: 2, f: 2 }), o.do(2, 'call', { q: 3, f: 2 }), o.lr.w];
    })(),
    ['', '', '', 3],
  );
}
{
  // 預先填好的一叫永遠合規則，而且一路叫到盡頭
  const T = table(2),
    { lr } = T;
  T.do(1, 'go');
  let n = 0,
    c,
    bad = 0;
  while ((c = L.next(lr)) && n < 200) {
    if (T.do(lr.turn, 'call', c)) bad++;
    n++;
  }
  is('一路叫到最大', [bad, lr.call.q, n < 200], [0, 10, true]);
}
{
  // 骰子平均
  const T = table(8),
    m = Array(7).fill(0);
  for (let i = 0; i < 500; i++) {
    T.lr.ph = 'idle';
    L.step(T.lr, { a: 'go', t: T.lr.t }, 1, { rnd: (k) => require('crypto').randomInt(k), sec: T.sec, now: 0 });
    Object.values(T.sec.h)
      .flat()
      .forEach((d) => m[d]++);
  }
  is(
    '每一點都差不多',
    m.slice(1).every((x) => Math.abs(x - 20000 / 6) < 350),
  );
}

/* ---------- 畫面 ---------- */
(async () => {
  const b = await chromium.launch();
  // 看得見的按鈕：在視窗內，而且沒有被其他東西蓋住
  const reach = (p) =>
    p.evaluate(() =>
      [...document.querySelectorAll('.ldk button')]
        .filter((e) => {
          const r = e.getBoundingClientRect(),
            t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return r.bottom > innerHeight || r.top < 0 || (t !== e && !e.contains(t));
        })
        .map((e) => e.dataset.a + (e.dataset.i || '')),
    );
  const tidy = (p) =>
    p.evaluate(() => {
      const L = [];
      if (document.documentElement.scrollWidth > innerWidth) L.push('左右捲動');
      for (const e of document.querySelectorAll('.ltb *, .ldk *, .lsc *'))
        if (
          !(e instanceof SVGElement) &&
          !e.matches('.now, .lhx') &&
          e.scrollWidth > e.clientWidth + 2 &&
          e.clientWidth &&
          getComputedStyle(e).display !== 'inline'
        )
          L.push(e.className + ' ' + e.textContent.slice(0, 12));
      const box = (e) => e.getBoundingClientRect(),
        c = box(document.querySelector('.lfe')),
        d = box(document.querySelector('.ldk'));
      if (c.bottom > d.top + 1 && c.right > d.left && !scrollY) L.push('面板蓋住枱 ' + Math.round(c.bottom - d.top));
      // 不同的人、中間的數，互相不可以疊住
      const P = [...document.querySelectorAll('.lrg .av, .lrg .ltg, .lrg .lcu, .lrg .lds, .lmid > *')].filter((e) => box(e).width);
      P.forEach((a, i) =>
        P.slice(i + 1).forEach((b) => {
          const x = box(a),
            y = box(b);
          if (
            a.closest('li') !== b.closest('li') &&
            x.left < y.right - 2 &&
            y.left < x.right - 2 &&
            x.top < y.bottom - 2 &&
            y.top < x.bottom - 2
          )
            L.push(a.textContent + ' 疊住 ' + b.textContent);
        }),
      );
      return L;
    });
  // 這一頁開着動畫，其他檢查都是減少動態效果
  {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
    await p.goto(process.env.ROOT + '/index.html#liar');
    await p.waitForSelector('[data-a=lgo]');
    await p.click('[data-a=lgo]');
    // 三款搖盅：枱上和操作面板同一款，搖的時間一樣
    await p.waitForSelector('.shk .cup');
    const shook = await p.evaluate(() => {
      const L = [...document.querySelectorAll('.lfe, .ldk > [class^=cup]')],
        want = [
          ['li-shake', 'sh'],
          ['cup-rock', 'cup-rock'],
          ['cup-hop', 'cup-hop'],
        ];
      return [
        new Set(L.map((e) => e.className.match(/cup\d/)[0])).size,
        want.every((w, i) => {
          L.forEach((e) => (e.className = e.className.replace(/cup\d/, 'cup' + i)));
          return ['.shk .cup', '.ldk .cup'].every((q, k) => getComputedStyle(document.querySelector(q)).animationName === w[k]);
        }),
      ];
    });
    is('三款搖盅，枱上和操作面板同一款', shook, [1, true]);
    await p.close();
  }
  await Promise.all(
    [
      [320, 568, 'dark'],
      [360, 620, 'light'],
      [402, 664, 'dark'],
      [1440, 860, 'light'],
    ].map(async ([width, height, colorScheme]) => {
      const p = await b.newPage({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' }),
        n = width + ' ',
        look = async (k) => {
          await p.waitForTimeout(60);
          is(n + k + '：按鈕不用滑就按到', await reach(p), []);
          is(n + k + '：沒有超出或蓋住', await tidy(p), []);
          await p.screenshot({ path: `liar_${width}_${k}.png` });
        };
      p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(process.env.ROOT + '/index.html#liar');
      await p.waitForSelector('[data-a=lgo]');
      // 最長的名字
      await p.evaluate(() => {
        S.names = ['我', '新年快樂又發', 'WWWWWW', '小美小美小美'];
        S.liar = null;
        draw();
      });
      await look('開始');
      await p.click('[data-a=lgo]');
      await p.waitForSelector('[data-a=lcall]');
      await look('先叫');
      const say = () => p.textContent('[data-a=lcall]');
      is(n + '預先填好最細的一叫', await say(), '叫 4 個 2');
      await p.click('[data-a=lf][data-i="1"]');
      is(n + '叫 1 自動變齋', [await say(), await p.isDisabled('[data-a=lz][data-i="0"]')], ['叫 4 個 1 齋', true]);
      await p.click('[data-a=lf][data-i="5"]');
      await p.click('[data-a=lq][data-i="1"]');
      is(n + '改點數和數目', await say(), '叫 5 個 5');
      await p.click('[data-a=lhide]');
      is(n + '蓋住骰', [await p.locator('.lmy .lq').count(), (await p.textContent('.ldk')).includes('你自己有')], [5, false]);
      await p.click('[data-a=lhide]');
      // 有人叫到很大，輪到自己
      await p.evaluate(() => {
        const { lr } = S.liar;
        lr.log = [1, 2, 3].map((by, i) => ({ by, q: 11 + i, f: 6, z: true }));
        lr.call = lr.log[2];
        lr.ok = [1, 2];
        lr.t++;
        draw();
      });
      await look('輪到你');
      is(n + '太細的點數會自動加數目', [await say(), await p.isDisabled('[data-a=lq][data-i="-1"]')], ['叫 14 個 6 齋', true]);
      await p.click('[data-a=lcut]');
      is(n + '劈要按兩次', await p.evaluate(() => S.liar.lr.ph), 'play');
      await p.click('[data-a=lcut]');
      await p.waitForSelector('.lres.up, .lres.dn');
      is(n + '結果和骰一樣', await p.evaluate(() => document.querySelectorAll('.lhs .lds .ok').length === S.liar.lr.last.real));
      is(n + '劈計兩次', await p.evaluate(() => S.liar.lr.lost), { 3: 2 });
      await look('開盅');
      // 重新整理：同一個結果
      await p.reload();
      await p.waitForSelector('.lres.up');
      await p.waitForTimeout(2600);
      await p.click('[data-a=lgo]');
      await p.waitForSelector('.ltb .lrg');
      // 二至八個人：叫完等人決定，和開盅，全部名字都看得到、不疊住
      for (const k of [2, 3, 5, 6, 7, 8]) {
        await p.evaluate((k) => {
          S.names = ['我', '新年快樂又發', 'WWWWWW', '小美小美小美', '阿康阿康阿康', '大文大文大文', 'Steven', '嫲嫲嫲嫲嫲嫲'].slice(0, k);
          S.av = S.names.map((_, i) => i);
          S.liar = null;
          const { lr, sec } = liSolo();
          LiarRules.step(lr, { a: 'go', t: lr.t }, 0, { rnd: R, sec, now: Date.now() });
          lr.at = Date.now() + 1e5; // 電腦對手先不要動
          lr.log = lr.in.slice(1).map((by, i) => ({ by, q: k * 4 + i - 1, f: 6, z: true }));
          lr.call = lr.log.at(-1);
          lr.turn = 0;
          lr.t++;
          draw();
          clearTimeout(LI.bot);
          LI.botT = null;
        }, k);
        await look(k + '人叫');
        // 未有人叫：輪到自己，和輪到名字最長的人
        for (const [turn, t] of [
          [0, '自己先叫'],
          [1, '別人先叫'],
        ]) {
          await p.evaluate((turn) => {
            const { lr } = S.liar;
            Object.assign(lr, { log: [], call: null, turn, t: lr.t + 1 });
            draw();
            clearTimeout(LI.bot);
            LI.botT = null;
          }, turn);
          is(n + k + '人' + t + '：只有他亮起', await p.locator('.lrg .now').count(), 1);
          await look(k + '人' + t);
        }
        await p.evaluate((k) => {
          const { lr } = S.liar;
          lr.log = lr.in.slice(1).map((by, i) => ({ by, q: k * 4 + i - 1, f: 6, z: true }));
        }, k);
        await p.evaluate(() => {
          const { lr } = S.liar;
          lr.call = lr.log[0];
          lr.log = lr.log.slice(0, 1);
          lr.turn = lr.in[2] ?? 0;
          lr.ok = [];
          lr.t++;
          draw();
          clearTimeout(LI.bot);
          LI.botT = null;
        });
        if (k > 3) is(n + k + '人：可以信、開、劈', await p.locator('.lok, .lop, .lct').count(), 3);
        await look(k + '人等');
        await p.evaluate(() => (LIA.lopen(), draw()));
        await p.waitForSelector('.lres.up, .lres.dn');
        await look(k + '人開盅');
      }
      await p.evaluate(() => {
        S.names = S.names.slice(0, 4);
        S.liar = null;
        LIA.lgo();
        draw();
      });
      if (width < 400) return p.close();
      // 跟電腦玩幾鋪：電腦叫的數全部合規則，一定會完
      await p.evaluate(() => {
        const go = window.setTimeout;
        window.setTimeout = (f, ms) => go(f, Math.min(ms, 30));
      });
      const r = await p.evaluate(async () => {
        const w = (t) => new Promise((ok) => setTimeout(ok, t));
        let done = 0,
          calls = 0,
          bad = 0;
        for (const t0 = Date.now(); Date.now() - t0 < 60000 && done < 6;) {
          const { lr } = S.liar;
          if (lr.ph === 'show') {
            done++;
            calls += lr.last ? 1 : 0;
            lr.at = 0;
            LIA.lgo();
            draw();
          } else if (lr.turn === 0) {
            const c = lr.call;
            lr.at = 0; // 不等
            if (c && c.q > 7) LIA.lopen();
            else LIA.lcall();
            if (LI.err) bad++;
            draw();
          } else {
            lr.at = 0;
            if (LiarRules.undecided(lr).includes(0)) (LIA.lok(), draw());
          }
          await w(5);
        }
        return [done, bad, done < 6 ? JSON.stringify([S.liar.lr, LI.botT, LI.err, calls]) : ''];
      });
      is(n + '跟電腦玩六鋪', r, [6, 0, '']);
      await p.close();
    }),
  );
  await b.close();
  console.log('errs', errs);
  if (errs.length) process.exit(1);
})();
