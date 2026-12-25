// 動畫、加到主畫面、離線開啟和自動更新。自己開一個可以換版本、可以斷線的網站
const { chromium } = require('playwright'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '..'),
  TYPE = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.webmanifest': 'application/manifest+json',
  };
const errs = [],
  is = (name, a, b) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : `\n  得到 ${JSON.stringify(a)}\n  應該 ${JSON.stringify(b)}`));
    if (!ok) errs.push(name);
  };
const site = () =>
  new Promise((ok) => {
    const s = { v: 'one', title: '', down: false, slow: null };
    const srv = http.createServer((q, r) => {
      if (s.down) return q.socket.destroy();
      const u = new URL(q.url, 'http://x').pathname;
      if (u === '/version.json') return r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ v: s.v, at: s.at }));
      const f = path.join(root, u === '/' ? 'index.html' : u === '/edit' ? 'edit.html' : u);
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
      let b = fs.readFileSync(f);
      if (u === '/data/notice.js' && s.title) b += `\nwindow.MARK = '${s.title}';`;
      r.writeHead(200, {
        'content-type': TYPE[path.extname(f)] || 'application/octet-stream',
        'cache-control': 'public, max-age=0, must-revalidate',
      });
      r.end(b);
    });
    srv.listen(0, '127.0.0.1', () => ok(Object.assign(s, { srv, url: `http://127.0.0.1:${srv.address().port}` })));
  });
(async () => {
  const b = await chromium.launch();
  {
    // 首頁的編輯頁入口：只在首頁最底，按了先到登入畫面，也回得到遊戲
    const s = await site(),
      p = await b.newPage({ viewport: { width: 390, height: 844 } });
    await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
    await p.goto(s.url + '/');
    await p.waitForSelector('#edl');
    is('入口在首頁最底', await p.evaluate(() => app.lastElementChild.id), 'edl');
    is('入口夠大，容易撳', await p.evaluate(() => document.getElementById('edl').offsetHeight >= 44), true);
    await p.locator('#edl').scrollIntoViewIfNeeded();
    await p.waitForTimeout(500);
    await p.screenshot({ path: 'pwa_edl.png' });
    await p.evaluate(() => (location.hash = 'rules'));
    await p.waitForSelector('.pg-rules');
    is('其他頁沒有入口', await p.locator('#edl').count(), 0);
    await p.evaluate(() => (location.hash = 'home'));
    await p.click('#edl');
    await p.waitForSelector('#login:not([hidden])');
    is('未登入見不到編輯欄位', await p.evaluate(() => [document.body.className, document.getElementById('form').childElementCount]), [
      'locked',
      0,
    ]);
    await p.screenshot({ path: 'pwa_edl2.png' });
    await p.click('#home');
    await p.waitForSelector('.pg-home');
    is('返回遊戲', new URL(p.url()).pathname, '/');
    await p.close();
    s.srv.close();
  }
  const phone = async (s, o = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...o }),
      p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
    await p.goto(s.url + '/' + (o.at || ''));
    return p;
  };
  // 等到新的一套完整留低，舊的刪走
  const kept = async (p, v) => {
    for (let i = 0; i < 80; i++) {
      const ok = await p.evaluate(
        async (n) => (await caches.keys()).join() === n && !!(await (await caches.open(n)).match('/')),
        'lunarbox:' + v,
      );
      if (ok) return;
      await p.waitForTimeout(100);
    }
    throw new Error('沒有留低 ' + v);
  };
  // 當作過了兩分鐘，再回到這一頁
  const later = (p) =>
    p.evaluate(() => {
      const t = Date.now() + 120000;
      Date.now = () => t;
      document.dispatchEvent(new Event('visibilitychange'));
    });
  const mark = (p) => p.evaluate(() => window.MARK);

  const jobs = {
    async 離線和更新() {
      const s = await site();
      s.title = 'one';
      const p = await phone(s);
      await kept(p, 'one');
      is(
        '留低的檔案包括全部程式',
        await p.evaluate(async () => {
          const c = await caches.open('lunarbox:one'),
            miss = [];
          for (const e of document.querySelectorAll('script[src],link[rel=stylesheet]')) {
            const u = new URL(e.src || e.href);
            if (u.origin === location.origin && !(await c.match(u.pathname))) miss.push(u.pathname);
          }
          return miss;
        }),
        [],
      );
      is(
        '留低花字',
        await p.evaluate(async () => (await (await caches.open('lunarbox:one')).keys()).some((q) => q.url.endsWith('.woff2'))),
        true,
      );
      is('程式未到先見到招牌', /<main id="app">\s*<div class="brand">/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8')), true);
      is(
        '開啟時不用等其他網站',
        await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => !r.name.startsWith(location.origin)).length),
        0,
      );
      is('留低 Logo', await p.evaluate(async () => !!(await (await caches.open('lunarbox:one')).match('/logo.webp'))), true);
      // 當作已經在一個房間裡
      await p.evaluate(() => {
        const room = RoomRules.newRoom('123456', Date.now());
        RoomRules.addPerson(room, '阿晴', 0);
        RoomRules.addPerson(room, '樂樂', 1);
        localStorage.setItem('lunarbox-net', JSON.stringify({ key: 'k'.repeat(64), code: '123456', room, me: 1 }));
      });
      s.down = true;
      await p.reload();
      await p.waitForSelector('.box a');
      is('斷線後仍然打得開', await p.locator('.box a').count(), 7);
      await p.evaluate(() => (location.hash = 'mahjong'));
      await p.click('[data-a=to] >> nth=0');
      await p.click('[data-a=amt] >> nth=0');
      await p.click('#give');
      is('斷線也可以記帳，標明等待送出', await p.locator('.rd .pend').count(), 1);
      // 恢復連線並換了新版本：離線打開的舊頁面會發現，返回首頁就更新
      Object.assign(s, { down: false, v: 'two', title: 'two' });
      await later(p);
      await p.waitForSelector('#newv');
      await Promise.all([p.waitForEvent('load'), p.click('header a')]);
      is('離線打開的舊頁面，有網絡後會更新', await mark(p), 'two');
      await kept(p, 'two');
      Object.assign(s, { v: 'three', title: 'three' });
      await p.reload();
      is('重新打開一定是最新版本', await mark(p), 'three');
      await kept(p, 'three');
      is('舊版本已經刪走', await p.evaluate(async () => caches.keys()), ['lunarbox:three']);
      s.srv.close();
    },
    async 玩到一半不打斷() {
      const s = await site();
      s.title = 'one';
      const p = await phone(s, { at: '#mahjong' });
      await kept(p, 'one');
      Object.assign(s, { v: 'two', title: 'two' });
      await later(p);
      await p.waitForSelector('#newv');
      is('記帳時只提示，不會自己重新載入', await mark(p), 'one');
      await p.screenshot({ path: 'pwa_new.png' });
      await Promise.all([p.waitForEvent('load'), p.click('header a')]);
      is('去到首頁就自動更新', await mark(p), 'two');
      is('更新後沒有提示', await p.locator('#newv').count(), 0);
      s.srv.close();
    },
    async 編輯頁不受影響() {
      const s = await site(),
        p = await phone(s);
      await kept(p, 'one');
      await p.reload(); // 現在由 service worker 控制
      const from = [];
      p.on('response', (r) => new URL(r.url()).origin === s.url && from.push([new URL(r.url()).pathname, r.fromServiceWorker()]));
      await p.reload();
      await p.waitForTimeout(300);
      is(
        '遊戲頁經過 service worker',
        from.some(([u, w]) => u === '/js/core.js' && w),
        true,
      );
      from.length = 0;
      await p.goto(s.url + '/?preview=1');
      await p.waitForTimeout(300);
      is(
        '預覽不經過',
        from.filter(([, w]) => w),
        [],
      );
      from.length = 0;
      await p.goto(s.url + '/edit');
      await p.waitForTimeout(500);
      is(
        '編輯頁不經過',
        from.filter(([, w]) => w),
        [],
      );
      s.srv.close();
    },
    async 頁頂不疊住狀態列() {
      const s = await site(),
        p = await phone(s, { at: '#rules' }),
        cdp = await p.context().newCDPSession(p);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
      const top = () => p.evaluate(() => [10, 195, 380].map((x) => document.elementFromPoint(x, 50).id));
      is('頁名在狀態列下面', await p.evaluate(() => document.querySelector('header').getBoundingClientRect().top >= 59), true);
      await p.screenshot({ path: 'pwa_top.png' });
      await p.evaluate(() => scrollTo(0, 200));
      await p.waitForTimeout(100);
      is('有捲動', await p.evaluate(() => scrollY > 50), true);
      is('捲上去的內容被底色遮住', await top(), ['sbar', 'sbar', 'sbar']);
      await p.screenshot({ path: 'pwa_top_scrolled.png' });
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
      is('沒有瀏海的手機不受影響', await p.evaluate(() => sbar.offsetHeight), 0);
      s.srv.close();
    },
    async 長按不會拉起圖片() {
      const s = await site(),
        c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
        p = await c.newPage();
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(s.url + '/');
      await kept(p, 'one');
      // 當作已經在一個房間裡，首頁才有 QR code
      await p.evaluate(() => {
        const room = RoomRules.newRoom('123456', Date.now());
        RoomRules.addPerson(room, '阿晴', 0);
        localStorage.setItem('lunarbox-net', JSON.stringify({ key: 'k'.repeat(64), code: '123456', room, me: 1 }));
      });
      s.down = true;
      await p.reload();
      await p.waitForSelector('.qrs img');
      const stopped = (sel) =>
        p.evaluate(
          (q) =>
            ['dragstart', 'contextmenu'].map(
              (t) => !document.querySelector(q).dispatchEvent(new Event(t, { bubbles: true, cancelable: true })),
            ),
          sel,
        );
      for (const q of ['.box a path', '.brand img', '.foot a']) is('長按沒有反應 ' + q, await stopped(q), [true, true]);
      is('QR code 可以長按', await stopped('.qrs img'), [false, false]);
      is('QR code 是清楚的圖片', await p.evaluate(() => document.querySelector('.qrs img').naturalWidth >= 200), true);
      const sel = (q) => p.evaluate((x) => getComputedStyle(document.querySelector(x)).userSelect, q);
      is('文字不會被選取，房號可以', [await sel('.brand p'), await sel('.code')], ['none', 'text']);
      // 點按不會出現框，用鍵盤才有
      is(
        '沒有點按的灰框',
        await p.evaluate(() => getComputedStyle(document.querySelector('.box a')).webkitTapHighlightColor),
        'rgba(0, 0, 0, 0)',
      );
      const ring = () => p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      await p.tap('#ver');
      await p.evaluate(() => evd.querySelector('.go').focus());
      is('點按後沒有焦點框', await ring(), 'none');
      await p.keyboard.press('Tab');
      await p.evaluate(() => evd.querySelector('.go').focus());
      is('用鍵盤有焦點框', await ring(), 'solid');
      s.srv.close();
    },
    async 版本號和最新內容() {
      const s = await site();
      s.at = new Date(2027, 1, 6, 9, 5).getTime();
      const p = await phone(s),
        n = await p.evaluate(() => UPDATES.length),
        ver = () => p.locator('#ver').innerText();
      await p.waitForFunction(() => document.querySelector('#ver small').textContent);
      is('首頁顯示版本號和更新時間', (await ver()).replace(/\s+/g, ' '), `版本 1.${n} 睇最新內容 2月6日 09:05 更新`);
      is('第一次來沒有提示', await p.locator('#wnew').count(), 0);
      await p.click('#ver');
      is('列出最近更新', await p.locator('#evd .upd > li').count(), Math.min(n, 8));
      is('由最頂開始看', await p.evaluate(() => evd.scrollTop), 0);
      is('最新的在最上面', await p.locator('#evd .upd > li > b').first().textContent(), await p.evaluate(() => UPDATES[0].t));
      await p.waitForTimeout(400);
      is(
        '不用滑就見到關閉',
        await p.evaluate(() => {
          const r = evd.querySelector('.go').getBoundingClientRect();
          return evd.scrollHeight > evd.clientHeight && r.top > 0 && r.bottom <= evd.getBoundingClientRect().bottom;
        }),
        true,
      );
      await p.screenshot({ path: 'pwa_updates.png' });
      await p.click('#evd .go');
      const back = async (hash = '') => {
        await p.evaluate((k) => {
          localStorage.setItem('lunarbox-news', UPDATES.length - 1);
          history.replaceState(null, '', '/' + k);
        }, hash);
        await p.reload();
        await p.waitForSelector('#app > *');
      };
      await back();
      is('更新後第一次打開有提示', await p.locator('#wnew').count(), 1);
      await p.screenshot({ path: 'pwa_wnew.png', fullPage: true });
      await p.click('[data-a=news0]');
      is('可以關掉', await p.locator('#wnew').count(), 0);
      await p.reload();
      await p.waitForSelector('#ver');
      is('只提示一次', await p.locator('#wnew').count(), 0);
      await back('#mahjong');
      is('玩的時候不提示', await p.locator('#wnew, #ver').count(), 0);
      is(
        '每項都有日期、標題和一至三點',
        await p.evaluate(
          () => UPDATES.filter((u) => !/^\d{4}-\d\d-\d\d$/.test(u.d) || !u.t || !(u.l.length >= 1 && u.l.length <= 3)).length,
        ),
        0,
      );
      s.srv.close();
    },
    async 安裝說明() {
      const s = await site(),
        UA = {
          wechat:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.60',
          iphone:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
        };
      for (const [k, word] of [
        ['wechat', '照樣玩得'],
        ['iphone', '加至主畫面'],
      ]) {
        const p = await phone(s, { userAgent: UA[k] });
        await p.click('#a2hs');
        is(k + ' 說明', (await p.locator('#evd').innerText()).includes(word), true);
        await p.waitForTimeout(400);
        await p.screenshot({ path: `pwa_${k}.png` });
        await p.click('#evd .go');
      }
      const m = await (await fetch(s.url + '/manifest.webmanifest')).json();
      is(
        '圖示都在',
        m.icons.every((i) => fs.existsSync(path.join(root, i.src))),
        true,
      );
      s.srv.close();
    },
    async 動畫() {
      const s = await site(),
        p = await phone(s);
      is('首頁有花瓣', (await p.locator('#fall i').count()) > 0, true);
      await p.evaluate(() => (location.hash = 'mahjong'));
      await p.waitForTimeout(50);
      is('換頁', await p.evaluate(() => app.dataset.go), 'in');
      is('離開首頁就拿走花瓣', await p.locator('#fall').count(), 0);
      await p.waitForTimeout(900);
      await p.click('[data-a=to] >> nth=0');
      is('金額欄浮入', await p.locator('.amr.m-in').count(), 1);
      await p.click('[data-a=amt][data-i="100"]');
      is('已經在畫面上的不會再動', await p.locator('.amr.m-in').count(), 0);
      await p.click('#give');
      is('只有新紀錄會動', await p.locator('.rd.m-row').count(), 1);
      is(
        '有變的數字會跳，但不彈出東西',
        await p.locator('.who .m-num').evaluateAll((L) => L.map((e) => getComputedStyle(e, '::after').content)),
        ['none'],
      );
      await p.click('header a');
      await p.waitForTimeout(50);
      is('返回', await p.evaluate(() => app.dataset.go), 'back');
      const q = await phone(s, { reducedMotion: 'reduce' });
      is('減少動態效果：沒有動畫', await q.evaluate(() => document.getAnimations().length + document.querySelectorAll('#fall').length), 0);
      s.srv.close();
    },
  };
  await Promise.all(Object.values(jobs).map((f) => f().catch((e) => errs.push(e.message))));
  await b.close();
  console.log('errs', JSON.stringify(errs));
  process.exit(errs.length ? 1 : 0);
})();
