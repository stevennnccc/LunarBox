// 德州撲克的畫面：測試模式玩幾鋪、每個畫面大小的按鈕都不用滑就按得到、深色淺色。規則在 tests/poker-rules.js
const { chromium } = require('playwright');
const errs = [],
  is = (n, a, b = true) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : `\n  得到 ${JSON.stringify(a)}\n  應該 ${JSON.stringify(b)}`));
    if (!ok) errs.push(n);
  };
const NAMES = ['我', '新年快樂又發', 'WWWWWW', '小美小美小美', '阿康阿康阿康', '大文大文大文', 'Steven', '嫲嫲嫲嫲嫲嫲'];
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
      const L = [],
        box = (e) => e.getBoundingClientRect();
      if (document.documentElement.scrollWidth > innerWidth) L.push('左右捲動');
      for (const e of document.querySelectorAll('.ltb *, .ldk *, .lsc *'))
        if (
          !(e instanceof SVGElement) &&
          !e.matches('.now, .lhx, .pcd b') &&
          e.scrollWidth > e.clientWidth + 2 &&
          e.clientWidth &&
          getComputedStyle(e).display !== 'inline'
        )
          L.push(e.className + ' ' + e.textContent.slice(0, 12));
      const c = box(document.querySelector('.lfe')),
        d = box(document.querySelector('.ldk'));
      if (c.bottom > d.top + 1 && c.right > d.left && !scrollY) L.push('面板蓋住枱 ' + Math.round(c.bottom - d.top));
      // 每個座位的東西、中間的字和公共牌，互相不可以疊住，也不可以超出枱
      const P = [...document.querySelectorAll('.lrg .av, .lrg .ltg, .lrg .pch > *, .lrg .pnm, .pmd > *, .ppt, .pcs5')].filter(
        (e) => box(e).width && e.textContent.trim(),
      );
      P.forEach((a, i) => {
        const x = box(a);
        if (x.left < c.left - 1 || x.right > c.right + 1 || x.top < c.top - 1 || x.bottom > c.bottom + 1) L.push('超出枱 ' + a.textContent);
        P.slice(i + 1).forEach((b) => {
          const y = box(b);
          if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1)
            L.push(a.textContent + ' 疊住 ' + b.textContent);
        });
      });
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
          await p.screenshot({ path: `poker_${width}_${k}.png` });
        },
        // 擺好一個局面：k 個人，fn 改資料；電腦對手不動
        set = (k, fn, arg) =>
          p.evaluate(
            ([names, fn, arg]) => {
              S.names = names;
              S.av = names.map((_, i) => i);
              S.poker = null;
              S.sure = 0;
              const { pk, sec } = pkSolo(),
                c = { rnd: R, sec, now: Date.now() },
                step = (id, a, o = {}) => {
                  const e = PokerRules.step(pk, { a, t: pk.t, ...o }, id, c);
                  if (e) throw new Error(a + ' ' + e);
                };
              step(1, 'sit', { v: 88888 });
              new Function('pk', 'sec', 'step', 'c', 'arg', fn)(pk, sec, step, c, arg);
              pk.at = Date.now();
              draw();
              clearTimeout(PK.bot);
              PK.botT = pk.t;
            },
            [NAMES.slice(0, k), fn, arg],
          );
      p.on('pageerror', (e) => errs.push(n + e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(process.env.ROOT + '/index.html#poker');
      await p.waitForSelector('[data-a=pkbuy]');
      await p.evaluate(
        (L) => {
          S.names = L;
          S.poker = null;
          draw();
        },
        NAMES.slice(0, 4),
      );
      await look('入座');
      // 自己填本金，不用和其他人一樣
      await p.fill('#bamt', '350');
      await p.click('[data-a=pkbuy]');
      is(n + '自填本金', await p.evaluate(() => [S.poker.pk.buy[1], S.poker.pk.chips[1], S.poker.pk.buy[2]]), [350, 350, 2000]);
      await look('開始');
      await p.click('[data-a=pkdeal]');
      await p.waitForSelector('.pmy .pcd');
      is(n + '兩張底牌，公共牌未開', [await p.locator('.pmy .pcd').count(), await p.locator('.pbd .no').count()], [2, 5]);
      is(n + '中途不可以加本金', await p.isDisabled('.lsc ~ .row [data-a=pkadd]'));
      await p.click('[data-a=pkhide]');
      is(n + '蓋住底牌', [await p.locator('.pmy .bk').count(), await p.textContent('.pmy .x b')], [2, '已蓋住']);
      await p.click('[data-a=pkhide]');
      await p.click('[data-a=pkrank]');
      is(n + '牌型大小表', [await p.locator('#pkr .prk li').count(), await p.locator('#pkr .on').count()], [10, 1]);
      is(n + '牌型大小表沒有超出', await p.evaluate(() => pkr.scrollWidth <= pkr.clientWidth));
      await p.screenshot({ path: `poker_${width}_牌型.png` });
      await p.click('#pkr .go');
      // 二至八個人
      for (const k of [2, 3, 4, 5, 6, 7, 8]) {
        const mine = "step(1,'go'); while (pk.turn !== 1) step(pk.turn, 'call');";
        await set(k, mine);
        is(n + k + '人：只有自己亮起', await p.locator('.lrg .now').count(), 1);
        is(n + k + '人：中間寫輪到你', await p.textContent('.pmd .lfi'), '輪到你');
        await look(k + '人輪到你');
        await p.click('.prs[data-a=pkopen]');
        await look(k + '人加注');
        // 輪到名字最長的人，有人棄牌、有人全下
        await set(
          k,
          "step(1,'go'); pk.turn = pk.in.find((x) => x > 1); pk.act = {}; pk.in.forEach((id, i) => { pk.act[id] = [['raise', 88888], ['fold'], ['all', 77777], ['call', 88888]][i % 4]; pk.chips[id] = 88888; }); if (pk.in.length > 3) pk.fold = [pk.in[3]]; pk.put[1] = 555555;",
        );
        await look(k + '人等');
        // 全部全下：各人本金不同，有邊池
        await set(
          k,
          `pk.p.forEach((id, i) => { if (id > 1) { pk.chips[id] = pk.buy[id] = 1000 * id; } });
           step(1, 'go');
           const deck = [[48,49],[44,45],[40,41],[36,37],[32,33],[28,29],[24,25],[20,21]];
           pk.in.forEach((id) => (sec.h[id] = deck[(id + 6) % 8]));
           sec.d = [0, 1, 6, 13, 19];
           while (pk.ph === 'play') { const o = PokerRules.can(pk, pk.turn); step(pk.turn, o.raise ? 'raise' : 'call', o.raise ? { v: o.hi } : {}); }`,
        );
        await p.evaluate(() => {
          PK.t0 = 0;
          draw();
        });
        is(n + k + '人：寫明每個贏家收幾多', await p.locator('.pnm.got').count(), k > 2 ? k - 1 : 0);
        await look(k + '人邊池');
      }
      // 只有一個贏家：寫明牌型
      await set(
        4,
        "step(1,'go'); sec.h = {1:[48,49],2:[44,40],3:[36,29],4:[21,26]}; sec.d = [0,6,13,22,41]; while (pk.ph === 'play') step(pk.turn, 'call');",
      );
      await p.evaluate(() => {
        PK.t0 = 0;
        draw();
      });
      await look('贏了');
      is(n + '贏家亮起', await p.locator('.lrg .won').count(), 1);
      // 籌碼用完
      await set(4, 'pk.chips[1] = 0;');
      await look('輸光');
      await p.click('.ldk [data-a=pkadd]');
      await look('加本金');
      // 全下要按兩次
      await set(3, "pk.chips[1] = 300; step(1,'go'); while (pk.turn !== 1) step(pk.turn, 'call');");
      await p.click('.prs');
      await p.click('.pqk button:last-child');
      await p.click('#pkgo');
      is(n + '全下要再按一次', (await p.evaluate(() => S.poker.pk.chips[1])) > 0);
      await look('確定全下');
      await p.click('#pkgo');
      is(n + '全下了', await p.evaluate(() => S.poker.pk.chips[1]), 0);
      // 試玩的輸贏都計入總結算，收枱之後仍然在
      const due = await p.evaluate(() => {
        const { pk } = S.poker;
        Object.assign(S, { tx: [], buy: [], due: null }); // 不計示範用的帳
        Object.assign(pk, { ph: 'idle', put: {}, chips: { 1: 100, 2: 500, 3: 0 }, buy: { 1: 300, 2: 200, 3: 100 } });
        const L = () => JSON.stringify(dueNow().edges);
        const a = L();
        pkSend({ a: 'close' });
        return [a, L()];
      });
      is(n + '計入總結算，收枱之後仍然在', due, ['[[0,1,200],[2,1,100]]', '[[0,1,200],[2,1,100]]']);
      if (width !== 402) return p.close();
      // 一直沒有動作：時間過了一半提醒一次
      await set(3, "pk.s = 15; step(1,'go'); while (pk.turn !== 1) step(pk.turn, 'call');");
      is(
        n + '一直沒有動作就提醒',
        await p.evaluate(async () => {
          const old = Element.prototype.animate,
            t0 = Date.now();
          let hit = 0;
          Element.prototype.animate = function (...a) {
            if (this.matches('.lfi.me')) hit = Date.now() - t0;
            return old.apply(this, a);
          };
          while (!hit && Date.now() - t0 < 10000) await new Promise((ok) => setTimeout(ok, 100));
          Element.prototype.animate = old;
          return hit > 6500 && hit < 9500;
        }),
      );
      // 跟電腦玩很多鋪：每一步都合規則，錢沒有多也沒有少
      const r = await p.evaluate(async () => {
        const w = (t) => new Promise((ok) => setTimeout(ok, t));
        const go = window.setTimeout;
        window.setTimeout = (f, ms) => go(f, Math.min(ms, 15));
        S.names = ['我', '甲', '乙', '丙'];
        S.poker = null;
        pkSend({ a: 'sit', v: 2000 });
        let bad = 0,
          done = 0;
        const seen = {};
        for (const t0 = Date.now(); Date.now() - t0 < 60000 && done < 25;) {
          const { pk } = S.poker;
          pk.at = 0;
          if (pk.ph === 'play' && pk.turn === 1) {
            const o = PokerRules.can(pk, 1);
            pkSend(o.raise && Math.random() < 0.2 ? { a: 'raise', v: o.lo } : { a: 'call' });
          } else if (pk.ph !== 'play') {
            if (pk.ph === 'show') done++;
            const n = PokerRules.nets(pk);
            if (Object.values(n).reduce((a, x) => a + x, 0)) bad++;
            if (!pk.chips[1]) pkSend({ a: 'sit', v: 2000 });
            pkSend({ a: 'go' });
          }
          if (PK.err) bad++;
          for (const a of Object.values(S.poker.pk.act)) seen[a[0]] = 1;
          draw();
          await w(20);
        }
        return [done, bad, ['fold', 'raise', 'call', 'check'].filter((x) => !seen[x])];
      });
      is(n + '跟電腦玩 25 鋪', r, [25, 0, []]);
      await p.close();
    }),
  );
  await b.close();
  console.log('errs', errs);
  process.exit(errs.length ? 1 : 0);
})();
