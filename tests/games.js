const NI = async (q) => {
    const p = await q;
    await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
    return p;
  },
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
const mode = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const p = await NI(c.newPage());
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/\/(api\/health|version\.json)(\?|$)/.test(m.location().url) && errs.push(m.text()));
  const go = async (h) => {
      await p.evaluate((h) => (location.hash = h), h);
      await p.waitForTimeout(200);
    },
    shot = (n, o = {}) => p.screenshot({ path: n + '.png', fullPage: true, ...o });
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('lunarbox-proto-1')));
  await p.goto(ROOT + '/index.html');
  await p.waitForTimeout(900);
  if (mode === 'logic') {
    console.log(
      await p.evaluate(() => {
        const { dicePay, fishPay, settle, worst } = LB,
          ev = {};
        const ks = [
          'big',
          'small',
          'odd',
          'even',
          'all',
          't4',
          'd2',
          'l25',
          'n3',
          'q2356',
          'c123',
          'c122',
          ...[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((x) => 's' + x),
        ];
        for (const k of ks) {
          let s = 0,
            h = 0;
          for (let a = 1; a < 7; a++)
            for (let b = 1; b < 7; b++)
              for (let c = 1; c < 7; c++) {
                const v = dicePay(k, [a, b, c]);
                s += v;
                if (v > 0) h++;
              }
          ev[k] = h + '/216 ' + (s / 2.16).toFixed(1) + '%';
        }
        return JSON.stringify(ev) + ' worst ' + worst('dice', [{ big: 100 }, { small: 50 }]) + ' ' + worst('dice', [{ t1: 10, all: 10 }]);
      }),
    );
  }
  if (mode === 'table') {
    await go('dice');
    await shot('gate');
    await p.click('[data-a=bamt][data-i="500"]');
    await p.click('#bgo');
    await p.click('[data-a=free]');
    await shot('dice');
    await p.click('[data-a=dtab][data-i="1"]');
    await p.click('[data-i=t6][data-a=put]');
    console.log('t6x10:', (await st()).dice.b);
    await p.click('[data-a=bankers]');
    await p.fill('#den3', '88');
    await p.fill('#cap', '60');
    await shot('set');
    await p.click('[data-a=bankers]');
    console.log('den', (await st()).den, (await st()).cap, (await st()).dice.b);
    await p.click('[data-a=chip][data-i="88"]');
    await p.click('[data-a=dtab][data-i="0"]');
    await p.click('[data-i=big][data-a=put]');
    console.log('cap:', await p.textContent('.res'));
    await p.click('[data-a=bankers]');
    await p.fill('#cap', '');
    await p.click('[data-a=bankers]');
    await p.click('[data-a=chip][data-i="10"]');
    await p.click('[data-a=dtab][data-i="1"]');
    await p.click('[data-i=t6][data-a=put]');
    await p.click('[data-a=chip][data-i="50"]');
    await p.click('[data-i=t6][data-a=put]');
    console.log('msg', await p.textContent('.res'));
    await p.click('[data-a=dtab][data-i="3"]');
    for (const k of ['big', 'l12', 'n3', 'q1234', 's9']) await p.click(`[data-a=put][data-i=${k}]`);
    await p.fill('#chip', '15');
    await p.click('.cmb .x2');
    console.log((await st()).dice.b, await p.textContent('.res'));
    await p.click('[data-a=back]');
    console.log((await st()).dice.b);
    await shot('dice1');
    // 連玩很多局，不等動畫
    await p.emulateMedia({ reducedMotion: 'reduce' });
    let bad = 0;
    await p.evaluate(() => {
      const o = setTimeout;
      window.setTimeout = (f, t) => o(f, t > 100 ? 5 : t);
    });
    for (let i = 0; i < 120; i++) {
      const g = i % 2 ? 'fish' : 'dice';
      await go2(g);
      if (i % 17 === 0) {
        await p.click('[data-a=bankers]');
        const bs = p.locator('[data-a=bank]:not([disabled])');
        await bs.nth(Math.floor(Math.random() * (await bs.count()))).click();
        await p.click('[data-a=bankers]');
      }
      if (await p.locator('[data-a=free]').count()) await p.click('[data-a=free]');
      const put = p.locator('[data-a=put]:not([disabled])');
      const n = await put.count();
      for (let k = 0; k < 3 && n; k++) await put.nth(Math.floor(Math.random() * n)).click();
      await p.click('[data-a=roll]');
      await p.waitForTimeout(30);
      if (await p.locator('[data-a=next]').count()) await p.click('[data-a=next]');
      const s = await st();
      if (process.argv[3] && i === 119) console.log('rounds', i + 1);
      const net = s.buy.reduce((a, x, j) => a + (x == null ? 0 : s.chips[j] - x), 0);
      if (net || s.chips.some((x) => x < 0)) bad++;
    }
    async function go2(h) {
      await p.evaluate((h) => (location.hash = h), h);
      await p.waitForTimeout(8);
    }
    console.log('unbalanced', bad, (await st()).chips);
    await go('dice');
    if (await p.locator('[data-a=put]:not([disabled])').count())
      await p
        .locator('[data-a=put]:not([disabled])')
        .first()
        .click()
        .catch(() => {});
    await p.click('[data-a=roll]').catch(() => {});
    await p.waitForTimeout(50);
    await shot('dice2');
    await go('fish');
    await shot('fish');
    await go('tally');
    await p.check('#mix-g').catch(() => console.log('nomix'));
    await shot('tally');
    await go('home');
    await shot('home');
    await go('rules');
    await shot('rules');
  }
  if (mode === 'board') {
    await go('board');
    await p.click('[data-a=bstart]');
    await p.click('[data-a=news]');
    await p.waitForTimeout(500);
    const nf = { fullPage: false };
    await shot('b1', nf);
    await p.evaluate(() => {});
    await p.click('[data-a=broll]');
    for (const [k, w] of [
      [1, 300],
      [2, 400],
      [3, 300],
      [4, 900],
    ]) {
      await p.waitForTimeout(w);
      await shot('r_' + k, nf);
    }
    await p.waitForTimeout(2800);
    await shot('b2', nf);
    await go('fish');
    await go('dice');
    await p.click('[data-a=bamt][data-i="500"]');
    await p.click('#bgo');
    await p.click('[data-a=free]');
    await p.click('[data-i=big][data-a=put]');
    await p.click('[data-a=roll]');
    for (const [k, w] of [
      [1, 850],
      [2, 200],
      [3, 900],
      [4, 900],
    ]) {
      await p.waitForTimeout(w);
      await shot('d_' + k, nf);
    }
    await go('fish');
    await p.click('[data-a=free]');
    await p.locator('[data-a=put]:not([disabled])').first().click();
    await p.click('[data-a=roll]');
    await p.waitForTimeout(3200);
    await shot('d_5', nf);
  }
  if (mode === 'sim') {
    const seed = process.argv[3] || '';
    await p.addInitScript(() => {
      const o = setTimeout;
      window.setTimeout = (f, t) => o(f, t > 100 ? 1 : t);
    });
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.reload();
    await go('board');
    // 種子 3 或以上用大地圖
    const big = +(seed > 2);
    await p.click(`[data-a=big][data-i="${big}"]`);
    await p
      .locator('[data-a=max]')
      .nth(seed % 3)
      .click();
    await p.click('[data-a=bstart]');
    const seen = {},
      t0 = Date.now();
    let games = 0,
      bad = [],
      n = 0;
    while (Date.now() - t0 < 45000 && games < 6) {
      n++;
      const B = (await st()).board;
      if (B.cash.some((x) => x < 0 || x % 1) || Object.values(B.own).some((o) => o[1] < 0 || o[1] > 4 || o[0] < 0 || o[0] > 3) || B.pot < 0)
        bad.push(JSON.stringify([B.cash, B.own, B.logs[0]]));
      // 彩蛋蓋在上面，要先收好才可以繼續
      if (B.egg) {
        await p.click('[data-a=eggok]', { timeout: 400 }).catch(() => p.waitForTimeout(3));
        continue;
      }
      const k =
        B.ph === 'card'
          ? 'card' + B.card[0]
          : B.ph === 'land'
            ? 'land' + ((await p.locator('[data-a=landb]').count()) ? 'b' : B.land.d < 0 ? 'r' : '')
            : B.ph;
      if (!seen[k] && (B.turn === 0 || !['roll', 'buy', 'shop', 'cardc', 'cardg'].includes(k))) {
        seen[k] = 1;
        await shot('p_' + k, { fullPage: false });
      } else if (seen[k]) seen[k]++;
      if (B.ph === 'news' && !seen['e' + B.fx]) {
        seen['e' + B.fx] = 1;
        await p.click('.crd [data-a=ev]');
        await p.waitForTimeout(120);
        await shot('e_' + B.fx, { fullPage: false });
        if ((await p.textContent('#evd')).match(/undefined|NaN|null/)) bad.push('ev ' + B.fx);
        await p.click('#evd [data-x]');
      }
      if (B.ph === 'over') {
        games++;
        console.log(
          B.max,
          '輪',
          B.cash.join(),
          'own',
          Object.keys(B.own).length,
          '樓',
          Object.values(B.own).reduce((a, o) => a + o[1], 0),
          'broke',
          B.broke.join(),
          'pot',
          B.pot,
        );
        if (games === 1) await shot('p_overF');
        await p.click('[data-a=again]');
        await p.click('[data-a=bstart]');
        continue;
      }
      if (B.turn === 0 && B.ph === 'roll' && !B.sub && n % 7 === 0) {
        await p.click('[data-a=man]').catch(() => {});
        for (let q = 0; q < 4; q++) {
          const g = p.locator('.gd:not([disabled])');
          if (await g.count()) await g.first().click();
          else break;
        }
        const o = p.locator('[data-a=redeem]:not([disabled]),[data-a=mort]');
        if (n % 3 === 0 && (await o.count())) await o.first().click();
        if (!seen.man && B.round > 5) {
          seen.man = 1;
          await shot('p_man');
        }
        await p.click('[data-a=unsub]').catch(() => {});
        await p.click('[data-a=trade]').catch(() => {});
        const a = p.locator('[data-a=tt]:not([disabled])');
        if (await a.count()) {
          await a.first().click();
          for (let q = 0; q < 8; q++) await p.click('[data-a=tc][data-i="50"]');
          if (!seen.trade) {
            seen.trade = 1;
            await shot('p_trade');
          }
          await p.click('[data-a=deal]');
        }
        if (await p.locator('[data-a=unsub]').count()) await p.click('[data-a=unsub]');
      }
      if (B.sub) {
        await p.click('[data-a=unsub]').catch(() => {});
        continue;
      }
      if (B.toast && !seen.toast && B.turn) {
        seen.toast = 1;
        await shot('p_toast', { fullPage: false });
      }
      if (B.round > 8 && !seen.tabs && B.ph === 'roll' && !B.turn) {
        seen.tabs = 1;
        await shot('p_rank');
        await p.click('[data-a=tab][data-i=shops]');
        await shot('p_shops');
        await p.evaluate(() => scrollTo(0, 0));
        await p.waitForTimeout(400);
        await shot('p_zoom', { fullPage: false });
        await p.click('button.ev');
        await p.waitForTimeout(200);
        await shot('p_ev', { fullPage: false });
        await p.click('[data-x]');
        await p.click('[data-a=who][data-i="1"]');
        await p.waitForTimeout(700);
        await shot('p_who', { fullPage: false });
        await p.setViewportSize({ width: 900, height: 900 });
        await p.waitForTimeout(500);
        await shot('p_wide', { fullPage: false });
        await p.setViewportSize({ width: 390, height: 844 });
        await p.click('.fo button >> nth=0').catch(() => {});
        await shot('p_near', { fullPage: false });
        await p.click('.dockb [data-a=cell]').catch(() => {});
      }
      const act = {
        roll: n % 5 ? '[data-a=broll]' : '[data-a=item]:not([disabled]),[data-a=broll]',
        buy: n % 4 ? '[data-a=buy]' : '[data-a=pass]',
        shop: '[data-a=shop]:not([disabled])',
        card: '[data-a=card]',
        land: n % 2 ? '[data-a=landb]:not([disabled]),[data-a=landok]' : '[data-a=landok]',
        cas: '[data-a=croll]',
        cas2: '[data-a=ccont]',
        race: '[data-a=croll]',
        race2: '[data-a=ccont]',
        bill: '[data-a=billok],[data-a=billme]:not([disabled])',
        news: '[data-a=news]',
        show: '[data-a=showok]',
        deal: '[data-a=news]',
        auc: n % 2 ? '[data-a=bid]:not([disabled]),[data-a=nobid]' : '[data-a=nobid]',
        offer: n % 2 ? '.crd [data-i="1"]' : '.crd [data-i=""]',
      }[B.ph];
      if (['cas', 'race'].includes(B.ph) && n % 2)
        await p
          .locator('[data-a=cface]')
          .nth(n % 4)
          .click();
      if (B.turn === 0 || !['roll', 'buy', 'shop', 'card'].includes(B.ph)) {
        const x = p.locator(act);
        if (await x.count())
          await x
            .first()
            .click({ timeout: 400 })
            .catch(() => {});
        if ((await st()).board.sub === 'place') {
          await p.evaluate(() => document.querySelector('[data-a=cell][data-i="13"]').click());
        } else if ((await st()).board.sub === 'remote') await p.click('[data-a=remote][data-i="7"]').catch(() => {});
      } else await p.waitForTimeout(3);
    }
    console.log(JSON.stringify(seen), 'bad', bad.length, bad[0] || '', 'games', games, 'steps', n);
  }
  if (mode === 'width') {
    for (const h of ['home', 'join', 'players', 'mahjong', 'settle', 'dice', 'fish', 'board', 'rules', 'tally', 'luck'])
      for (const w of [360, 720]) {
        await p.setViewportSize({ width: w, height: 800 });
        await go(h);
        if ((await p.locator('#bgo').count()) && h === 'dice' && w === 360) {
          await p.click('[data-a=bamt][data-i="500"]');
          await p.click('#bgo');
        }
        if (await p.locator('[data-a=bstart]').count()) await p.click('[data-a=bstart]');
        const o = await p.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          [...document.querySelectorAll('main *')]
            .filter(
              (e) =>
                !e.closest('svg') &&
                e.clientWidth &&
                e.scrollWidth > e.clientWidth + 2 &&
                getComputedStyle(e).overflowX === 'visible' &&
                !e.querySelector('.mine'),
            )
            .map((e) => (e.className || e.tagName) + ':' + e.textContent.slice(0, 8))
            .slice(0, 5),
        ]);
        if (o[0] > 0 || o[1].length) console.log(h, w, JSON.stringify(o));
        if (h === 'board' || h === 'dice') await shot(h + w);
      }
  }
  console.log(mode, 'errs', errs);
  await b.close();
})();
