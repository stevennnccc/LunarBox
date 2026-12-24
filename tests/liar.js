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
  is('同一個叫法，加齋就大些', L.callError(lr, { q: 3, f: 4, z: true }), '');
  is('數目多些，點數可以細些', call(3, 4, 2), '');
  is('超過全場的骰', !!L.callError(lr, { q: 16, f: 2 }));
  is(
    '奇怪的資料',
    [{}, { q: 5.5, f: 2 }, { q: 5, f: 7 }, { q: '5', f: 2 }].every((x) => !!L.callError(lr, x)),
  );
  is('叫 1 就是齋', [call(1, 4, 1), lr.call.z], ['', true]);
  is('齋之後不可以轉回', !!L.callError(lr, { q: 9, f: 3, z: false }));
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
  is('在線的人不可以即刻跳過', !!T.do(1, 'skip'));
  T.away.add(2);
  is('只剩叫的人，這一鋪不計', [T.do(1, 'skip'), lr.ph, lr.lost], ['', 'idle', {}]);
  T.away.clear();
  T.do(1, 'go');
  is('太久沒有叫就可以跳過', [T.wait(50000) > 0, T.do(2, 'skip'), lr.turn], [true, '', 2]);
  is('未完不可以離座', !!T.do(2, 'up'));
  L.drop(lr, 2, T.sec);
  is('移除玩緊的人', [lr.ph, lr.p, T.sec.h], ['idle', [1, 3], {}]);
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
      for (const e of document.querySelectorAll('.ltb *, .ldk *, .lhs *, .lsc *'))
        if (!(e instanceof SVGElement) && e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).display !== 'inline')
          L.push(e.className + ' ' + e.textContent.slice(0, 12));
      const c = document.querySelector('.lnow')?.getBoundingClientRect(),
        d = document.querySelector('.ldk')?.getBoundingClientRect();
      if (c && c.bottom > d.top && innerWidth < 1000) L.push('面板蓋住現在叫的數');
      return L;
    });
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
      is(n + '叫 1 自動變齋', [await say(), await p.isDisabled('[data-a=lz]')], ['叫 4 個 1 齋', true]);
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
        lr.t++;
        draw();
      });
      await look('輪到你');
      is(n + '太細的點數會自動加數目', [await say(), await p.isDisabled('[data-a=lq][data-i="-1"]')], ['叫 14 個 6 齋', true]);
      await p.click('[data-a=lcut]');
      is(n + '劈要按兩次', await p.evaluate(() => S.liar.lr.ph), 'play');
      await p.click('[data-a=lcut]');
      await p.waitForSelector('.lres.up, .lres.dn');
      is(n + '結果和骰一樣', await p.evaluate(() => document.querySelectorAll('.lhs .ok').length === S.liar.lr.last.real));
      is(n + '劈計兩次', await p.evaluate(() => S.liar.lr.lost), { 3: 2 });
      await look('開盅');
      // 重新整理：同一個結果
      await p.reload();
      await p.waitForSelector('.lres.up');
      await p.waitForTimeout(2600);
      await p.click('[data-a=lgo]');
      await p.waitForSelector('.ltb .lrg');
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
        for (let i = 0; i < 4000 && done < 6; i++) {
          const { lr } = S.liar;
          if (lr.ph === 'show') {
            done++;
            calls += lr.last ? 1 : 0;
            lr.at = 0;
            LIA.lgo();
            draw();
          } else if (lr.turn === 0) {
            const c = lr.call;
            if (c && c.q > 7) LIA.lopen();
            else LIA.lcall();
            if (LI.err) bad++;
            draw();
          }
          await w(5);
        }
        return [done, bad];
      });
      is(n + '跟電腦玩六鋪', r, [6, 0]);
      await p.close();
    }),
  );
  await b.close();
  console.log('errs', errs);
  if (errs.length) process.exit(1);
})();
