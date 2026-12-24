// 立體骰子轉成平面骰面（js/dice.js 的 faceOn）：位置和大小要連貫，結果要對，做完不留東西
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, ok, x = '') => {
      console.log((ok ? 'ok   ' : 'FAIL ') + n, ok ? '' : JSON.stringify(x));
      if (!ok) errs.push(n);
    };
  const phone = { width: 390, height: 844 },
    small = { width: 320, height: 568 },
    side = { width: 844, height: 390 },
    pc = { width: 1440, height: 900 };
  // 名稱、骰子、遊戲、有沒有骰盅、力度、畫面
  const CASES = [
    ['魚蝦蟹 普通', [0, 3, 5], 'fish', 1, 50, phone],
    ['賭大小 大力', [2, 6, 4], 'dice', 1, 100, phone],
    ['賭大小 細力 窄手機', [1, 1, 3], 'dice', 1, 5, small],
    ['行大運 兩粒 細力', [3, 5], 'dice', 0, 10, phone],
    ['行大運 兩粒 大力', [6, 2], 'dice', 0, 100, small],
    ['行大運 一粒', [4], 'dice', 0, -1, phone],
    ['行大運 打橫', [5, 1], 'dice', 0, 60, side],
    ['賭大小 電腦', [1, 2, 3], 'dice', 1, 50, pc],
    ['行大運 電腦', [6, 5], 'dice', 0, 100, pc],
  ];
  await Promise.all(
    [0, 1, 2].map(async (lane) => {
      for (const [name, r, g, cup, pw, viewport] of CASES.filter((_, i) => i % 3 === lane)) {
        const p = await b.newPage({ viewport });
        p.on('pageerror', (e) => errs.push(name + ' ' + e.message));
        await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
        await p.goto(process.env.ROOT + '/index.html');
        const R = await p.evaluate(
          async ([r, g, cup, pw]) => {
            const mid = (e) => {
                const q = e.getBoundingClientRect();
                return [q.left + q.width / 2, q.top + q.height / 2, q.width];
              },
              all = (s) => [...document.querySelectorAll(s)].map(mid),
              put = (n) => {
                const d = document.createElement('div');
                d.innerHTML = g === 'fish' ? ic(n) : pip(n);
                return d.firstChild.innerHTML;
              },
              o = { mid: 0 };
            let over = 0;
            const end = showRoll(r, g, '測試', cup ? told(g, r, 0, 0, {}) : rollSum(r, false, 1), cup, pw, 2300).then(() => (over = 1));
            let was = [],
              turning = 0;
            await new Promise((ok) => {
              const seen = new MutationObserver(() => {
                const e = document.querySelector('.thr');
                if (!turning && e.classList.contains('turn')) {
                  turning = 1;
                  o.t0 = performance.now();
                  o.from = was;
                  // 轉之前的位置，同轉的第一格比較
                  o.first = all('.trn');
                  o.hidden = getComputedStyle(e.querySelector('.tr')).opacity;
                  o.top = [...e.querySelectorAll('.trn .fc:first-of-type svg')].map((s) => s.innerHTML);
                } else if (turning && !e.classList.contains('turn')) {
                  seen.disconnect();
                  o.t1 = performance.now();
                  o.last = all('.trn');
                  o.flat = all('.thr .ts > :is(.fcs, .fd) > *');
                  o.side = [...e.querySelectorAll('.trn .fc:not([display])')].length;
                  ok();
                }
              });
              seen.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
              (function look() {
                if (turning) return;
                was = all('.thr .dz');
                requestAnimationFrame(look);
              })();
            });
            o.want = r.map(put);
            await new Promise((ok) => setTimeout(ok, 400));
            const e = document.querySelector('.thr');
            o.left = e.querySelectorAll('.trn, .dz').length;
            o.shown = [e.querySelector('.tr'), e.querySelector('.ts > :is(.fcs, .fd)')].map((x) => getComputedStyle(x).opacity).join();
            o.wide = o.flat.every(([x, , w]) => x - w / 2 >= 0 && x + w / 2 <= innerWidth);
            e.click();
            await end;
            o.over = over;
            return o;
          },
          [r, g, cup, pw],
        );
        const far = (a, b) => Math.max(...a.flatMap((x, i) => x.map((v, k) => Math.abs(v - b[i][k]))));
        is(name + '：由停定的位置和大小開始轉', R.from.length === r.length && far(R.from, R.first) < 3, [R.from, R.first]);
        is(name + '：轉完剛好疊在平面骰面上', R.last.length === r.length && far(R.last, R.flat) < 1.5, [R.last, R.flat]);
        is(name + '：轉到正面的就是結果', JSON.stringify(R.top) === JSON.stringify(R.want), [R.top, R.want]);
        is(name + '：轉完見不到側面', R.side === r.length, R.side);
        is(name + '：轉的時候未寫結果，轉完才寫', R.hidden === '0' && R.shown === '1,1', [R.hidden, R.shown]);
        is(name + '：做完不留立體骰子，沒有走出畫面', !R.left && R.wide && R.over, [R.left, R.wide]);
        is(name + '：半秒左右完成', R.t1 - R.t0 < 1500, R.t1 - R.t0);
        await p.close();
      }
    }),
  );
  // 三種力度：時間、高度和落地次數都不同；骰子不越過名字，也不互相重疊
  {
    const p = await b.newPage({ viewport: phone });
    p.on('pageerror', (e) => errs.push('力度 ' + e.message));
    await p.goto(process.env.ROOT + '/index.html');
    const L = await p.evaluate(async () => {
      const out = [];
      for (const pw of [10, 50, 95]) {
        const P = throwPlan(throwLv(pw), pw);
        showRoll([2, 6, 4], 'dice', '測試', '', 0, pw, 9e5);
        const e = document.querySelector('.thr'),
          t0 = performance.now();
        let up = 0,
          near = 9,
          tq = 1;
        const rest = e.querySelector('.dz').getBoundingClientRect().top;
        while (!e.classList.contains('turn') && performance.now() - t0 < 6000) {
          const q = [...e.querySelectorAll('.dz')].map((x) => x.getBoundingClientRect()),
            y = [...e.querySelectorAll('.lf')].map((x) => x.getBoundingClientRect().top);
          up = Math.max(up, rest - Math.min(...y));
          q.slice(1).forEach((a, i) => (near = Math.min(near, (a.left - q[i].left) / a.width)));
          if (Math.min(...y) < e.querySelector('.tq').getBoundingClientRect().bottom) tq = 0;
          await new Promise(requestAnimationFrame);
        }
        out.push([P.T, up, near, tq, P.at.length]);
        e.remove();
      }
      return out;
    });
    is('三種力度：愈大力愈久、愈高、彈得愈多', [0, 1, 4].every((k) => L[0][k] < L[1][k] && L[1][k] < L[2][k]) && L[2][0] < 2.2, L);
    is(
      '骰子不蓋住名字，不互相重疊',
      L.every((x) => x[3] && x[2] > 1.35),
      L,
    );
    await p.close();
  }
  // 減少動態效果：不轉，直接見到結果
  const p = await b.newPage({ viewport: phone, reducedMotion: 'reduce' });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.env.ROOT + '/index.html');
  const c = await p.evaluate(async () => {
    const o = [];
    for (const cup of [1, 0]) {
      showRoll(
        [2, 6, 4].slice(cup ? 0 : 1),
        'dice',
        '測試',
        cup ? told('dice', [2, 6, 4], 0, 0, {}) : rollSum([6, 4], false, 10),
        cup,
        100,
        2300,
      );
      await new Promise((ok) => setTimeout(ok, 60));
      const e = document.querySelector('.thr');
      o.push([e.classList.contains('turn'), e.querySelectorAll('.dz, .trn').length, e.querySelectorAll('.ts > * > *').length]);
      e.click();
    }
    return o;
  });
  is('減少動態效果：直接見到平面結果', JSON.stringify(c) === '[[false,0,3],[false,0,2]]', c);
  // 結果的每一段隔開一樣的距離，全部在畫面之內，字不貼住框邊
  await Promise.all(
    [pc, { width: 1000, height: 620 }, phone, small, side].map(async (viewport) => {
      const p = await b.newPage({ viewport, reducedMotion: 'reduce' });
      p.on('pageerror', (e) => errs.push('間隔 ' + e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(process.env.ROOT + '/index.html');
      for (const [name, r, g, cup] of [
        ['行大運 一粒', [4], 'dice', 0],
        ['行大運 孖寶', [3, 3], 'dice', 0],
        ['魚蝦蟹', [2, 2, 0], 'fish', 1],
        ['賭大小', [3, 5, 6], 'dice', 1],
      ]) {
        const o = await p.evaluate(
          async ([r, g, cup]) => {
            const bets = g === 'fish' ? { 2: 50, 0: 20 } : { big: 50, even: 100, n3: 20, n5: 20, n6: 10 };
            showRoll(r, g, '測試', cup ? told(g, r, 250, 1, bets) : rollSum(r, r[0] === r[1], 6), cup, -1, 9e5);
            const e = document.querySelector('.thr');
            while (!e.querySelector('.tr').children.length) await new Promise(requestAnimationFrame);
            const R = [...e.querySelectorAll('.tq, .fcs, .fd'), ...e.querySelector('.tr').children].map((x) => x.getBoundingClientRect()),
              gaps = R.slice(1).map((x, i) => x.top - R[i].bottom);
            return { gaps, top: R[0].top, end: innerHeight - R.at(-1).bottom };
          },
          [r, g, cup],
        );
        const at = `${viewport.width}×${viewport.height} ${name}`;
        is(at + ' 上下間隔一致', Math.max(...o.gaps) - Math.min(...o.gaps) < 1.5 && Math.min(...o.gaps) >= 8, o);
        is(at + ' 沒有走出畫面', o.top >= 0 && o.end >= 0, o);
      }
      await p.close();
    }),
  );
  await b.close();
  console.log('errs', errs);
})();
