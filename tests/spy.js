// 誰是臥底：規則、詞庫、測試模式玩幾局、每個畫面大小的按鈕都按得到、深色淺色
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
require('../js/spy-rules.js');
const L = globalThis.SpyRules,
  WORDS = new Function(fs.readFileSync(path.join(__dirname, '../data/words.js'), 'utf8') + ';return WORDS')(),
  errs = [],
  is = (n, a, b = true) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : `\n  得到 ${JSON.stringify(a)}\n  應該 ${JSON.stringify(b)}`));
    if (!ok) errs.push(n);
  };

/* ---------- 規則 ---------- */
const table = (n, words = WORDS) => {
  const sp = L.fresh(),
    sec = L.hidden(),
    away = new Set();
  let now = 1e6;
  for (let i = 1; i <= n; i++) L.step(sp, { a: 'sit' }, i);
  const T = {
    sp,
    sec,
    away,
    wait: (ms) => (now += ms),
    do: (by, a, o = {}) =>
      L.step(sp, { a, t: sp.t, ...o }, by, { rnd: (k) => (Math.random() * k) | 0, sec, words, now, online: (i) => !away.has(i) }),
    talk() {
      while (sp.ph === 'talk') T.do(sp.q[0], 'said');
    },
    // votes：{ 誰: 投誰 }，沒有寫的人投 to
    vote(to, votes = {}) {
      for (const id of [...sp.live]) T.do(id, 'vote', { who: votes[id] || (to === id ? sp.live.find((x) => x !== id) : to) });
    },
    // 指定臥底，測試才不靠運氣
    fix(s) {
      sec.s = s;
      for (const id of sp.in) sec.w[id] = sec.pair[+s.includes(id)];
    },
  };
  return T;
};
{
  const T = table(4),
    { sp, sec } = T;
  is('兩個人不可以開始', !!table(2).do(1, 'go'));
  is('派詞', [T.do(1, 'go'), sp.ph, sp.in.length, sp.q.length], ['', 'talk', 4, 4]);
  is('一個臥底，只有他的詞不同', [sec.s.length, sp.in.filter((i) => sec.w[i] !== sec.pair[0])], [1, sec.s]);
  is('公開的資料沒有詞語和臥底', [sec.pair.some((w) => JSON.stringify(sp).includes(w)), 's' in sp], [false, false]);
  T.fix([4]);
  is('未輪到不可以按講完', !!T.do(sp.q[1], 'said'));
  is('在線的人不可以即刻跳過', !!T.do(sp.q[1], 'skip'));
  const first = sp.q[0];
  T.away.add(first);
  is('離線的人可以跳過', [T.do(sp.q[1], 'skip'), sp.q.includes(first), sp.live.includes(first)], ['', false, true]);
  T.away.clear();
  T.talk();
  is('講完就投票', sp.ph, 'vote');
  is(
    '不可以投自己、外人',
    [!!T.do(1, 'vote', { who: 1 }), !!T.do(1, 'vote', { who: 9 }), !!T.do(9, 'vote', { who: 1 })],
    [true, true, true],
  );
  T.do(1, 'vote', { who: 2 });
  is('公開的資料只寫誰投了，不寫投誰', [sp.did, sp.last], [[1], null]);
  T.do(1, 'vote', { who: 3 });
  is('可以改投', [sec.v, sp.did], [{ 1: 3 }, [1]]);
  is('有人在線而未投，不可以即刻點票', !!T.do(1, 'close'));
  for (const id of [2, 3, 4]) T.do(id, 'vote', { who: id === 3 ? 4 : 3 });
  is('最多票的出局，公布是平民', [sp.ph, sp.live, sp.out], ['out', [1, 2, 4], [{ id: 3, spy: false }]]);
  is('太快不可以繼續', !!T.do(1, 'on'));
  T.wait(3000);
  is('出局的人也可以按繼續', [T.do(3, 'on'), sp.r, sp.q.length], ['', 2, 3]);
  T.talk();
  is('出局的人不可以投票', !!T.do(3, 'vote', { who: 1 }));
  T.vote(1, { 1: 2, 2: 4, 4: 2 });
  is('平民投錯，剩兩個人就臥底贏', [sp.ph, sp.res.win, sp.res.s, sp.wins, L.card(sec, 1)], ['end', 'spy', [4], { 4: 1 }, undefined]);
}
{
  const T = table(5),
    { sp } = T;
  T.do(1, 'go');
  T.fix([5]);
  T.talk();
  T.vote(0, { 1: 2, 2: 1, 3: 1, 4: 2, 5: 3 });
  is('同票：沒有人出局，再投', [sp.ph, sp.last.tie, sp.last.again, sp.live.length], ['out', [1, 2], true, 5]);
  T.wait(3000);
  T.do(1, 'on');
  is('只有同票的人再講，輪數不變', [[...sp.q].sort(), sp.r], [[1, 2], 1]);
  T.talk();
  is('只可以投同票的人', [!!T.do(3, 'vote', { who: 5 }), L.targets(sp, 1)], [true, [2]]);
  T.away.add(5);
  T.vote(0, { 1: 2, 2: 1, 3: 1, 4: 2, 5: 9 });
  is('未投的人離線，可以點票', [sp.ph, T.do(1, 'close')], ['vote', '']);
  is('再次同票就沒有人出局', [sp.last.again, sp.last.tie, sp.live.length, sp.pk], [false, [1, 2], 5, []]);
  T.away.clear();
  T.wait(3000);
  T.do(1, 'on');
  is('去下一輪，全部人再講', [sp.r, sp.q.length], [2, 5]);
  T.talk();
  T.wait(61000);
  is('等很久沒有人投，也可以點票', [T.do(1, 'close'), sp.last.who, sp.last.tie], ['', 0, []]);
  T.wait(3000);
  T.do(1, 'on');
  T.talk();
  T.vote(5);
  is('找到臥底，平民全部贏一局', [sp.ph, sp.res.win, sp.wins], ['end', 'civ', { 1: 1, 2: 1, 3: 1, 4: 1 }]);
  T.wait(3000);
  is('舊的一步不算', !!L.step(sp, { a: 'go', t: sp.t - 1 }, 1, { rnd: () => 0 }));
  T.do(2, 'go');
  is('下一局由頭開始', [sp.n, sp.live.length, sp.out, sp.res], [2, 5, [], null]);
  is('玩緊不可以離座', !!T.do(1, 'up'));
  L.drop(sp, 1, T.sec);
  is('玩緊有人離開，這一局不計', [sp.ph, T.sec.w, !!sp.off], ['idle', {}, true]);
}
{
  const T = table(8),
    { sp, sec } = T;
  T.do(1, 'go');
  is('八個人有兩個臥底', [sp.k, new Set(sec.s).size], [2, 2]);
  T.fix([7, 8]);
  T.talk();
  T.vote(7);
  is('找到一個，仍然未完', [sp.ph, sp.out[0].spy], ['out', true]);
  L.drop(sp, 7, sec);
  is('出局的人離開，遊戲繼續', sp.ph, 'out');
  T.wait(3000);
  T.do(1, 'on');
  T.talk();
  T.vote(8);
  is('兩個都找到才算平民贏', [sp.ph, sp.res.win, sp.wins[7]], ['end', 'civ', undefined]);
}
{
  // 詞語不重複，臥底和詞語的分配平均
  const T = table(4),
    { sp, sec } = T,
    seen = [],
    m = {},
    side = [0, 0];
  for (let i = 0; i < WORDS.length; i++) {
    L.wipe(sec);
    sp.ph = 'idle';
    T.do(1, 'go');
    seen.push([...sec.pair].sort().join());
  }
  is('全部詞語用完之前不重複', new Set(seen).size, WORDS.length);
  for (let i = 0; i < 4000; i++) {
    sp.ph = 'idle';
    T.do(1, 'go');
    m[sec.s[0]] = (m[sec.s[0]] || 0) + 1;
    side[+WORDS.some((w) => w[0] === sec.pair[0] && w[1] === sec.pair[1])]++;
  }
  is(
    '每人做臥底的機會一樣',
    Object.values(m).every((x) => Math.abs(x - 1000) < 150),
  );
  is('兩個詞輪流給臥底', Math.abs(side[0] - 2000) < 250);
}
is('詞庫沒有問題', L.clean(WORDS).length, WORDS.length);
is('詞庫夠多，沒有重複', WORDS.length >= 60 && new Set(WORDS.map((x) => [...x].sort().join())).size === WORDS.length);
is(
  '每個詞最多 8 個字',
  WORDS.flat().filter((w) => w.length > 8),
  [],
);

/* ---------- 畫面 ---------- */
(async () => {
  const b = await chromium.launch();
  const tidy = (p) =>
    p.evaluate(() => {
      const L = [];
      if (document.documentElement.scrollWidth > innerWidth) L.push('左右捲動');
      for (const e of document.querySelectorAll('.ltb *, .ldk *, .syvs *, .lsc *'))
        if (!(e instanceof SVGElement) && e.scrollWidth > e.clientWidth + 2 && e.clientWidth && getComputedStyle(e).display !== 'inline')
          L.push(e.className + ' ' + e.textContent.slice(0, 12));
      // 名字不可以被擠成直排
      for (const e of document.querySelectorAll('.syg b, .lsc b:not(.num), .syvs .x > b'))
        if (e.textContent.length > 2 && e.getBoundingClientRect().height > 58) L.push('直排 ' + e.textContent);
      for (const e of document.querySelectorAll('.ldk button')) {
        const r = e.getBoundingClientRect(),
          t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (r.bottom > innerHeight || r.top < 0 || (t !== e && !e.contains(t))) L.push('按不到 ' + e.dataset.a);
      }
      const c = document.querySelector('.syn')?.getBoundingClientRect(),
        d = document.querySelector('.ldk')?.getBoundingClientRect();
      if (c && c.bottom > d.top && innerWidth < 1000) L.push('面板蓋住提示');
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
          is(n + k + '：沒有超出或蓋住', await tidy(p), []);
          await p.screenshot({ path: `spy_${width}_${k}.png` });
        },
        // 直接擺出一個局面
        put = (o) =>
          p.evaluate((o) => {
            Object.assign(S.spy.sp, { t: S.spy.sp.t + 1 }, o);
            draw();
            SY.since = 0;
            draw();
          }, o);
      p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(process.env.ROOT + '/index.html#spy');
      await p.waitForSelector('[data-a=sygo]');
      await p.evaluate(() => {
        S.names = ['我', '新年快樂又發', 'WWWWWW', '小美小美小美'];
        S.spy = null;
        draw();
      });
      await look('開始');
      await p.click('[data-a=sygo]');
      await p.waitForSelector('.syc');
      is(n + '詞語預設蓋住', await p.locator('.syw').count(), 0);
      await put({ q: [1, 2, 3, 4] });
      await p.click('[data-a=syopen]');
      is(n + '打開看到自己的詞', await p.textContent('.syw'), await p.evaluate(() => S.spy.sec.w[1]));
      await look('輪到你');
      await put({ ph: 'talk', q: [3, 4], pk: [3, 4] });
      await look('同票再講');
      await put({ ph: 'vote', q: [], pk: [], did: [2] });
      is(n + '投票的按鈕是其他人', await p.locator('[data-a=sypick]').count(), 3);
      is(n + '未選人不可以投', await p.isDisabled('[data-a=syvote]'));
      await p.click('[data-a=sypick][data-i="3"]');
      await look('投票');
      await p.click('[data-a=syvote]');
      is(n + '投了', await p.evaluate(() => S.spy.sec.v[1]), 3);
      const last = { v: { 1: 3, 2: 3, 3: 1, 4: 3 }, who: 3, tie: [] };
      await put({ ph: 'out', did: [], live: [1, 2, 4], out: [{ id: 3, spy: false }], last });
      await look('出局');
      await put({ last: { v: { 1: 3, 2: 3, 3: 1, 4: 1 }, who: 0, tie: [1, 3], again: true }, out: [], live: [1, 2, 3, 4] });
      await look('同票');
      for (const win of ['civ', 'spy']) {
        await put({ ph: 'end', last, out: [{ id: 3, spy: win === 'civ' }], res: { win, w: ['議事亭前地', '迪士尼樂園'], s: [3] } });
        await look('結局' + win);
        is(n + '輸贏寫清楚', await p.textContent('.sywl'), win === 'civ' ? '你贏了！' : '你輸了');
      }
      if (width < 400) return p.close();
      // 跟電腦玩幾局，一定會完
      await p.evaluate(() => {
        const go = window.setTimeout;
        window.setTimeout = (f, ms) => go(f, [2200, 700].includes(ms) ? 10 : ms); // 只加快電腦
      });
      const r = await p.evaluate(async () => {
        const w = (t) => new Promise((ok) => setTimeout(ok, t));
        let done = 0,
          bad = 0;
        for (const t0 = Date.now(); Date.now() - t0 < 60000 && done < 5;) {
          const { sp } = S.spy;
          sp.at = 0;
          if (sp.ph === 'end') {
            done++;
            SYA.sygo();
          } else if (sp.ph === 'out') SYA.syon();
          else if (sp.ph === 'talk' && sp.q[0] === 1) SYA.sysaid();
          else if (sp.ph === 'vote' && sp.live.includes(1) && !sp.did.includes(1)) {
            SYA.sypick({ i: SpyRules.targets(sp, 1)[0] });
            SYA.syvote();
          } else {
            await w(5);
            continue;
          }
          if (SY.err) bad++;
          draw();
        }
        return [done, bad];
      });
      is(n + '跟電腦玩五局', r, [5, 0]);
      await p.close();
    }),
  );
  await b.close();
  console.log('errs', errs);
  if (errs.length) process.exit(1);
})();
