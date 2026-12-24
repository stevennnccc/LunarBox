// 行大運在手機上的手勢、行走和提示：兩部模擬手機（有觸控、有動畫）在真人房間
require('./room-server')(8795, async ({ party, go, is }) => {
  const {
    L: [A, B],
  } = await party(['阿晴', '阿樂'], { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  const P = [A, B];
  for (const p of P) await go(p, 'board');
  // 系統隨機補的彩蛋會蓋住畫面，這裡不找：不告訴伺服器停在哪一格
  for (const p of P)
    await p.evaluate(() => {
      const out = bdOut;
      bdOut = () => {
        const B = out();
        delete B.at;
        delete B.egg;
        return B;
      };
    });
  await A.waitForSelector('[data-a=bstart]');
  await A.click('[data-a=deal]').catch(() => {});
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  const T = (await A.evaluate(() => S.board.turn === 0)) ? A : B,
    O = T === A ? B : A;
  await T.click('.crd [data-a=news]');
  await O.waitForFunction(() => S.board.ph === 'roll');
  await O.waitForTimeout(400);

  /* ---------- 手勢 ---------- */
  const cdp = new Map();
  for (const p of P) cdp.set(p, await p.context().newCDPSession(p));
  const touch = (p, type, ...pts) =>
    cdp.get(p).send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const see = (p) =>
    p.evaluate(() => {
      const c = document.getElementById('cam').getBoundingClientRect();
      return { x: c.x + c.width / 2, y: c.y + c.height / 2, sy: scrollY, cam: camNow(), vs, view: S.board.view };
    });
  const slide = async (p, from, to, mid) => {
    const n = 10,
      at = (k) => from.map((a, i) => a.map((v, j) => v + ((to[i][j] - v) * k) / n));
    await touch(p, 'touchStart', ...from);
    for (let k = 1; k <= n; k++) {
      await touch(p, 'touchMove', ...at(k));
      if (k === 5) await mid?.();
      await p.waitForTimeout(16);
    }
    await p.waitForTimeout(120); // 停一停才放手，不要順勢滑動
    const r = await see(p);
    await touch(p, 'touchEnd');
    await p.waitForTimeout(350);
    return r;
  };
  await O.evaluate(() => scrollTo(0, 0));
  let a = await see(O);
  await slide(O, [[a.x, a.y]], [[a.x, a.y - 120]]);
  let b = await see(O);
  is('看全圖時，手指在地圖上掃可以捲動頁面', b.sy > 60);
  a = b;
  await slide(
    O,
    [
      [a.x - 40, a.y],
      [a.x + 40, a.y],
    ],
    [
      [a.x - 120, a.y],
      [a.x + 120, a.y],
    ],
  );
  b = await see(O);
  is('兩隻手指可以放大', b.vs > a.vs * 2);
  is('放大時頁面沒有捲動', b.sy, a.sy);
  a = b;
  b = await slide(O, [[a.x, a.y]], [[a.x - 60, a.y + 80]], () => O.evaluate(() => draw()));
  const moved = [0, 1].map((i) => Math.round(-(b.cam[i] - a.cam[i]) * a.vs));
  is('地圖貼住手指走，中途重畫也不斷', Math.abs(moved[0] + 60) <= 10 && Math.abs(moved[1] - 80) <= 10);
  is('拖動不會當作點了一格', b.view, -1);
  is('拖地圖時頁面沒有捲動', b.sy, a.sy);
  await O.evaluate(() => {
    camHome();
    draw();
  });

  /* ---------- 行走 ---------- */
  // 記住每一格畫面的倍率和棋子在畫面的位置。用慢四倍的手機試
  for (const p of P) await cdp.get(p).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await O.waitForTimeout(400);
  for (const p of P)
    await p.evaluate(() => {
      window.LOG = [];
      const f = () => {
        const w = document.getElementById('wd'),
          m = S.board?.mv,
          k = m && document.querySelector(`#tk${m.i} .tkn`);
        if (w && k && anim) {
          const r = k.getBoundingClientRect(),
            c = document.getElementById('cam').getBoundingClientRect(),
            d = document.querySelector('.dockb').getBoundingClientRect();
          LOG.push({
            t: performance.now(),
            z: w.style.transform,
            y: c.top,
            x: r.left - c.left,
            thr: !!document.querySelector('.thr'),
            in:
              r.top >= c.top - 2 &&
              r.bottom <= c.bottom + 2 &&
              r.top >= 0 &&
              r.bottom <= innerHeight &&
              !(d.top < r.bottom && d.top > c.top && d.top < c.bottom),
          });
        }
        requestAnimationFrame(f);
      };
      f();
    });
  // 按住 1.6 秒才放手
  const h = await T.locator('.thw').boundingBox(),
    at = [h.x + h.width / 2, h.y + h.height / 2];
  await touch(T, 'touchStart', at);
  await T.waitForTimeout(1600);
  is('按住時顯示力度', (await T.textContent('.thw')).includes('大力'));
  await touch(T, 'touchEnd');
  await O.waitForSelector('.thr');
  is('其他手機見到同樣力度', (await O.textContent('.tq')).includes('大力擲骰'));
  await Promise.all(P.map((p) => p.waitForFunction(() => S.board.mv && !anim, null, { timeout: 20000 })));
  for (const [n, p] of [
    ['行走的人', T],
    ['旁觀的人', O],
  ]) {
    const r = await p.evaluate(() => {
      const L = LOG.filter((x) => !x.thr);
      return {
        n: L.length,
        z: new Set(L.map((x) => x.z)).size,
        y: new Set(L.map((x) => Math.round(x.y))).size,
        in: L.every((x) => x.in),
        gap: Math.round(Math.max(...L.slice(1).map((x, i) => x.t - L[i].t))),
      };
    });
    console.log(n, JSON.stringify(r));
    is(`${n}：地圖沒有縮放或移動`, r.z, 1);
    is(`${n}：頁面沒有跳動`, r.y, 1);
    is(`${n}：棋子全程看得見`, r.in);
  }
  for (const p of P) await cdp.get(p).send('Emulation.setCPUThrottlingRate', { rate: 1 });

  /* ---------- 收錢提示 ---------- */
  // 由輪到的人停在對方的舖位：業主的手機要彈出收租，付錢的人不會彈出
  const sync = async (p, fn) => {
    const r = await p.evaluate(() => BD.rev);
    await p.evaluate(fn);
    await O.waitForFunction((r) => BD.rev > r && !BD.fly, r);
    await T.waitForFunction((r) => BD.rev > r && !BD.fly, r);
  };
  await sync(T, () => {
    Object.assign(S.board, {
      own: { 9: [1, 1, 0] },
      pos: [9, 0],
      ph: 'roll',
      turn: 0,
      cash: [1000, 1000],
      fx: '',
      again: 0,
      card: null,
      egg: null,
    });
    S.board.items = [[], []];
    S.board.zoo = [1, 1];
    land(0);
    draw();
  });
  const pop = await O.waitForSelector('#cashin').then((e) => e.textContent());
  const got = await O.evaluate(() => S.board.cash[0] - 1000);
  is('業主的手機彈出收租', pop.includes('收租') && pop.includes('紅街市') && pop.includes('+' + got));
  await O.waitForFunction(() =>
    document
      .getElementById('cashin')
      .getAnimations()
      .every((a) => a.playState !== 'running'),
  ); // 等它升到位才量
  is('付租的人沒有這個提示', await T.locator('#cashin').count(), 0);
  is(
    '提示蓋不住地圖中間的按鈕',
    await O.evaluate(() => {
      const [a, z] = ['#cashin', '.mapbtn'].map((q) => document.querySelector(q).getBoundingClientRect());
      return (
        a.bottom <= z.top ||
        a.top >= z.bottom ||
        a.right <= z.left ||
        a.left >= z.right ||
        [a, z].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round).join()).join(' 撞 ')
      );
    }),
  );
  await O.screenshot({ path: 'rm_rent.png' });
  await O.click('#cashin');
  is('點一下就收起', await O.locator('#cashin').count(), 0);
  // 鎖屏期間收到的錢，回來才顯示
  await O.evaluate(() => {
    window.hid = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.hid });
  });
  await sync(T, () => {
    S.board.ph = 'roll';
    land(0);
    draw();
  });
  is('畫面在背景時先不彈出', await O.locator('#cashin').count(), 0);
  await O.evaluate(() => {
    window.hid = false;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  is('回到畫面就補回', await O.locator('#cashin').count(), 1);
  // 經過起點：兩部手機都見到
  await O.evaluate(() => moneyOff());
  await T.evaluate(() => {
    Object.assign(S.board, { ph: 'roll', pos: [38, 0], again: 0, jail: [0, 0], fx: '' });
    turn();
  });
  await Promise.all(P.map((p) => p.waitForSelector('#cashin', { timeout: 15000 })));
  is('自己經過起點有提示', (await T.textContent('#cashin')).includes('經過起點'));
  is('旁觀的人也見到', (await O.textContent('#cashin')).includes('經過起點'));
  await T.screenshot({ path: 'rm_go.png' });
  await Promise.all(P.map((p) => p.waitForFunction(() => !anim)));
  is('兩部手機局勢一樣', await A.evaluate(() => JSON.stringify(bdOut())), await B.evaluate(() => JSON.stringify(bdOut())));
});
