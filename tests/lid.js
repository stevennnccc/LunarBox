// 首頁糖果盒開蓋：只在打開網站、第一眼是首頁時播一次；按一下跳過；不阻人
const ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
const errs = [],
  is = (name, a, b) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ` 得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(b)}`));
    if (!ok) errs.push(name);
  };
(async () => {
  const b = await chromium.launch();
  // 記下蓋有沒有出現過。seen：已看過介紹
  const open = async (url, { seen = true, ...o } = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...o }),
      p = await c.newPage();
    p.on('pageerror', (x) => errs.push(x.message));
    await p.addInitScript((seen) => {
      if (seen && !localStorage.getItem('lunarbox-proto-1'))
        localStorage.setItem(
          'lunarbox-proto-1',
          JSON.stringify({ names: ['我', '阿明'], av: [0, 1], tx: [], buy: [], chips: [], seen: { home: 1 } }),
        );
      window.lids = 0;
      window.went = 0; // 開始掀起過
      new MutationObserver(() => document.documentElement?.classList.contains('lidgo') && (window.went = 1)).observe(document, {
        attributes: true,
        subtree: true,
        attributeFilter: ['class'],
      });
      new MutationObserver((L) => L.forEach((m) => m.addedNodes.forEach((n) => n.id === 'lid' && window.lids++))).observe(document, {
        childList: true,
        subtree: true,
      });
    }, seen);
    await p.goto(ROOT + url);
    await p.waitForSelector('.pg-home .box, .pg-rules, .pg-join', { state: 'attached' });
    return p;
  };
  const on = (p) => p.locator('#lid').count(),
    lids = (p) => p.evaluate(() => window.lids),
    gone = (p) => p.waitForFunction(() => !document.getElementById('lid'), null, { timeout: 8000 });

  for (const [name, o] of [
    ['手機', {}],
    ['電腦', { viewport: { width: 1440, height: 860 } }],
  ]) {
    const p = await open('/index.html', o);
    await p.waitForSelector('#lid');
    const d = await p.evaluate(() => {
      const [a, b] = ['#lid > div', '.box'].map((q) => document.querySelector(q).getBoundingClientRect());
      return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
    });
    is(name + '：蓋剛好蓋住圓盤', d < 3, true);
    // 中途重畫，蓋和格子的動畫照樣播完
    await p.evaluate(() => draw());
    is(name + '：重畫之後蓋仍在', await on(p), 1);
    await gone(p);
    is(name + '：沒有打橫捲動', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    is(name + '：完成後每格都看得見', await p.$$eval('.box a', (L) => L.map((e) => getComputedStyle(e).opacity)), [
      '1',
      '1',
      '1',
      '1',
      '1',
      '1',
    ]);
    await p.evaluate(() => (location.hash = 'rules'));
    await p.waitForSelector('.pg-rules');
    await p.evaluate(() => (location.hash = 'home'));
    await p.waitForSelector('.pg-home');
    is(name + '：返回首頁不重播', await lids(p), 1);
    await p.reload();
    await p.waitForSelector('.box');
    is(name + '：重新整理不重播', await lids(p), 0);
    await p.context().close();
  }

  // 三款開法：每款都播完、格子都出現；同一部手機連續兩次不同款
  {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }),
      ways = [];
    for (let i = 0; i < 8; i++) {
      const p = await c.newPage(); // 新分頁沒有 sessionStorage，等於再打開網站
      p.on('pageerror', (x) => errs.push(x.message));
      await p.addInitScript(() =>
        localStorage.setItem(
          'lunarbox-proto-1',
          JSON.stringify({ names: ['我', '阿明'], av: [0, 1], tx: [], buy: [], chips: [], seen: { home: 1 } }),
        ),
      );
      await p.goto(ROOT + '/index.html');
      await p.waitForSelector('.lidgo #lid');
      ways.push(
        await p.evaluate(() => [document.getElementById('lid').className, getComputedStyle(document.querySelector('.lcv')).animationName]),
      );
      await gone(p);
      is(
        '第 ' + (i + 1) + ' 次開蓋：格子都看得見',
        await p.$$eval('.box a', (L) => L.every((e) => getComputedStyle(e).opacity === '1')),
        true,
      );
      await p.close();
    }
    const name = { way0: 'lid-off', way1: 'lid-spin', way2: 'lid-flip' };
    is(
      '開法和動畫對得上',
      ways.every(([w, a]) => name[w] === a),
      true,
    );
    is(
      '連續兩次開蓋不同款',
      ways.every(([w], i) => w !== ways[i - 1]?.[0]),
      true,
    );
    await c.close();
  }

  let p = await open('/index.html');
  await p.waitForSelector('.lidgo #lid');
  await p.evaluate(() => document.querySelector('.lcv').click());
  is('按蓋一下就跳過', [await on(p), await p.evaluate(() => location.hash)], [0, '']);
  is('跳過後每格馬上看得見', await p.$$eval('.box a', (L) => L.map((e) => getComputedStyle(e).opacity)), ['1', '1', '1', '1', '1', '1']);
  await p.click('.box a[href="#dice"]');
  await p.waitForSelector('.pg-dice');
  await p.context().close();

  p = await open('/index.html');
  await p.waitForSelector('.lidgo #lid');
  await p.evaluate(() => document.querySelector('.foot a').click());
  await p.waitForSelector('.pg-rules');
  is('播放中按其他按鈕，照常打開', await on(p), 0);
  await p.context().close();

  p = await open('/index.html', { seen: false });
  await p.waitForSelector('#intro');
  await p.waitForTimeout(1600);
  is(
    '第一次來：看介紹時蓋未打開',
    await p.evaluate(() => [!!document.getElementById('lid'), document.documentElement.classList.contains('lidgo')]),
    [true, false],
  );
  await p.click('#intro [data-v=n]');
  is('翻介紹不會跳過開蓋', await on(p), 1);
  await p.click('#intro [data-v=n]');
  await p.click('#intro [data-v=n]');
  await p.waitForFunction(() => window.went);
  await gone(p);
  is('關了介紹就開蓋', await lids(p), 1);
  await p.context().close();

  for (const [name, url, o] of [
    ['掃碼或連結加入', '/index.html?r=123456', {}],
    ['直接打開其他頁', '/index.html#rules', {}],
    ['減少動態效果', '/index.html', { reducedMotion: 'reduce' }],
  ]) {
    p = await open(url, o);
    await p.evaluate(() => (location.hash = 'home'));
    await p.waitForSelector('.box');
    await p.waitForTimeout(200);
    is(name + '：沒有蓋', await lids(p), 0);
    await p.context().close();
  }
  console.log('errs', errs);
  await b.close();
})();
