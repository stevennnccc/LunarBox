// 即時表情：全部手機都見到、不蓋住任何東西、不可以洗版、國語版
require('./room-server')(8814, async ({ party, go, is }) => {
  const names = ['阿晴', '阿樂', '小美', '志豪'],
    { L } = await party(names, { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }),
    [A, B, C, D] = L,
    all = (fn, x) => Promise.all(L.map((p) => p.evaluate(fn, x))),
    press = async (p, k) => {
      await p.click('#rx .rxt');
      await p.click(`#rx .rxp [data-rx="${k}"]`);
    },
    // 表情列有沒有和其他東西重疊。頁面可以捲動，所以只檢查固定或黏住的東西，和捲到最底時的最後一格
    clash = (p) =>
      p.evaluate(() => {
        const r = document.getElementById('rx').getBoundingClientRect(),
          out = [],
          hit = (q) => {
            for (const e of document.querySelectorAll(q)) {
              const b = e.getBoundingClientRect();
              if (b.height && b.right > r.left + 1 && b.left < r.right - 1 && b.bottom > r.top + 1 && b.top < r.bottom - 1)
                out.push(q + ' ' + e.className);
            }
          };
        hit('.dock');
        hit('.tbar');
        if (innerWidth < 1000) scrollTo(0, 1e6);
        hit('#app > :not(.rxs)');
        hit('.dock');
        scrollTo(0, 0);
        if (document.documentElement.scrollWidth > innerWidth) out.push('太闊');
        return out;
      });

  // 圖案和字離開按鈕的邊最少 5px
  const roomy = () => {
    const b = document.querySelector('#rx .rxt'),
      r = b.getBoundingClientRect(),
      w = document.createRange();
    w.selectNodeContents(b.lastChild);
    return [b.firstChild.getBoundingClientRect(), w.getBoundingClientRect()]
      .filter((x) => x.top - r.top < 5 || r.bottom - x.bottom < 5 || x.left - r.left < 5 || r.right - x.right < 5)
      .map((x) => [x.top - r.top, r.bottom - x.bottom, x.left - r.left, r.right - x.right]);
  };
  is('首頁沒有表情列', await A.locator('#rx:visible').count(), 0);
  // 四個人在四個不同的遊戲
  for (const [i, h] of ['mahjong', 'fish', 'dice', 'board'].entries()) await go(L[i], h);
  for (const p of L) await p.waitForSelector('#rx:visible');
  await press(B, 0);
  await Promise.all(L.map((p) => p.waitForSelector('.rxi')));
  is(
    '在不同遊戲的手機都見到誰按了什麼',
    await all(() => document.querySelector('.rxi').innerText.replace(/\s+/g, ' ').trim()),
    Array(4).fill('恭喜 阿樂'),
  );
  is('按完就收起選擇', await B.locator('#rx.open').count(), 0);
  is('要等一等才可以再按', [await B.isDisabled('.rxt'), (await B.innerText('.rxt')).includes('秒')], [true, true]);
  await Promise.all(L.map((p) => p.waitForSelector('.rxi', { state: 'detached' })));
  is('過一會自動收起', true);

  // 幾個人按同一款：合併成一個
  await Promise.all([A, C, D].map((p) => press(p, 3)));
  await A.waitForFunction(() => document.querySelector('.rxi small')?.innerText === '3 個人');
  is('同一款合併成一個', await A.locator('.rxi').count(), 1);
  // 不同款：放不下就收起最舊的，不會超出畫面
  await A.waitForSelector('.rxi', { state: 'detached' });
  await Promise.all(L.map((p, i) => p.evaluate((k) => ws.send(JSON.stringify({ t: 'fx', k })), i)));
  await A.waitForTimeout(500);
  is(
    '不會超出那一行',
    await A.evaluate(() => {
      const l = document.querySelector('.rxl');
      return l.childElementCount > 0 && l.scrollWidth <= l.clientWidth + 1;
    }),
  );

  // 不經按鈕直接狂送，伺服器也會擋住；亂寫的內容不理
  await A.waitForTimeout(3600);
  await A.waitForFunction(() => NET.st === 'on' && ws?.readyState === 1);
  const seen = await A.evaluate(
    () =>
      new Promise((ok) => {
        let n = 0;
        ws.addEventListener('message', (e) => e.data.includes('"t":"fx"') && n++);
        for (let i = 0; i < 30; i++) ws.send(JSON.stringify({ t: 'fx', k: 1 }));
        for (const k of [-1, 99, '1', null, '<b>']) ws.send(JSON.stringify({ t: 'fx', k }));
        setTimeout(() => ok(n), 800);
      }),
  );
  is('狂送 30 次只當一次', seen, 1);
  is('連線沒有斷', await A.evaluate(() => NET.st), 'on');

  // 位置：每個遊戲、手機和電腦
  for (const p of L) {
    await go(p, 'fish');
    await p.click('[data-a=bamt][data-i="500"]');
    await p.click('[data-a=buyin]');
  }
  for (const h of ['mahjong', 'settle', 'fish', 'dice', 'tally', 'board']) {
    await go(A, h);
    await A.waitForTimeout(150);
    is(`手機 ${h}：沒有重疊`, await clash(A), []);
    is(`手機 ${h}：表情按鈕上下有留白`, await A.evaluate(roomy), []);
  }
  for (const p of L) await go(p, 'board');
  await A.click('[data-a=bstart]');
  for (const p of L) await p.waitForSelector('.crd.deal');
  const turn = L[(await all(() => S.board.turn === 0)).indexOf(true)];
  // 402×714 是 iPhone 有網址列時的可見範圍
  await turn.setViewportSize({ width: 402, height: 714 });
  await go(turn, 'fish');
  await go(turn, 'board');
  await turn.waitForSelector('.crd.deal');
  await turn.waitForTimeout(200);
  is(
    '「開始擲骰」沒有被擋住',
    await turn.evaluate(() => {
      const r = document.querySelector('.crd [data-a=news]').getBoundingClientRect();
      return [r.top + 3, r.bottom - 3].every((y) => document.elementFromPoint(r.left + r.width / 2, y)?.closest('[data-a=news]'));
    }),
  );
  await turn.click('.crd [data-a=news]');
  await Promise.all(L.map((p) => p.waitForFunction(() => S.board.ph === 'roll')));
  // 開局可能有道具或者可以起樓，面板會高一點；這裡量度最基本的樣子
  await turn.evaluate(() => {
    S.board.items[0] = [];
    S.board.own = {};
    draw();
  });
  await turn.waitForTimeout(200);
  is(
    '一打開就見到整張棋盤和倒數',
    await turn.evaluate(() => {
      const r = (q) => document.querySelector(q).getBoundingClientRect();
      return [
        r('.tbar').top >= 0,
        r('.ply').top >= r('.tbar').bottom,
        [...document.querySelectorAll('.sq')].every((e) => e.getBoundingClientRect().bottom <= r('.dockb').top + 1),
      ];
    }),
    [true, true, true],
  );
  await turn.screenshot({ path: 'react-open.png' });
  await A.waitForTimeout(300);
  await press(A, 4);
  await Promise.all(L.map((p) => p.waitForSelector('.rxi')));
  is('行大運：沒有重疊', await Promise.all(L.map(clash)), [[], [], [], []]);
  is(
    '通知和表情列不重疊',
    await turn.evaluate(() => {
      const n = document.getElementById('myturn')?.getBoundingClientRect(),
        r = document.getElementById('rx').getBoundingClientRect();
      return !n || n.bottom <= r.top;
    }),
  );
  await turn.screenshot({ path: 'react-board.png' });
  // 開骰的大畫面出現時，一樣看得見
  await A.waitForTimeout(3600);
  await turn.evaluate(() => void showRoll([3, 4], '', '測試', '7 步', 0, -1, 3000));
  await press(B, 1);
  await turn.waitForSelector('.rxi');
  is(
    '擲骰時也看得見',
    await turn.evaluate(() => {
      const r = document.querySelector('.rxi').getBoundingClientRect();
      return !!document.elementFromPoint(r.left + 20, r.top + r.height / 2).closest('#rx');
    }),
  );
  // 電腦版面
  await B.setViewportSize({ width: 1280, height: 800 });
  for (const h of ['mahjong', 'settle', 'fish', 'dice', 'tally', 'board']) {
    await go(B, h);
    await B.waitForTimeout(150);
    is(`電腦 ${h}：沒有重疊`, await clash(B), []);
    is(`電腦 ${h}：表情按鈕上下有留白`, await B.evaluate(roomy), []);
    await B.screenshot({ path: `react-pc-${h}.png` });
  }

  // 國語版、窄手機
  await C.setViewportSize({ width: 320, height: 568 });
  await C.evaluate(() => Lang.set('cmn'));
  await C.click('#rx .rxt');
  await C.screenshot({ path: 'react-pick.png' });
  is('國語版', await C.innerText('.rxp [data-rx="5"]'), '快一點');
  is(
    '窄手機：六款都放得下',
    await C.evaluate(() =>
      [...document.querySelectorAll('.rxp button')].every(
        (b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= innerWidth,
      ),
    ),
  );
  // 橫條出現或收起時，表情按鈕跟住移，不蓋住字和按鈕
  let ver = 'a';
  await D.addInitScript(() => {
    delete Navigator.prototype.serviceWorker;
    const now = Date.now;
    Date.now = () => now() + (window.skew || 0);
  });
  await D.route(/version\.json/, (r) => r.fulfill({ json: { v: ver, at: 1 } }));
  for (const [t, width, height] of [
    ['電腦', 1280, 800],
    ['細電腦', 1000, 700],
    ['手機', 402, 714],
  ]) {
    await D.setViewportSize({ width, height });
    for (const h of ['mahjong', 'fish', 'dice', 'liar', 'spy', 'poker', 'board']) {
      ver = 'a';
      await go(D, h);
      const first = D.waitForResponse(/version\.json/);
      await D.reload();
      await first;
      await D.waitForSelector('#rx:visible');
      await D.waitForTimeout(200);
      ver = 'b';
      await D.evaluate(() => {
        window.skew = 7e4;
        dispatchEvent(new Event('online'));
        window.skew = 0;
      });
      await D.waitForSelector('#newv');
      await D.waitForTimeout(100);
      is(`${t} ${h}：有新版本，沒有重疊`, await clash(D), []);
      if (h === 'board') await D.screenshot({ path: `react-newv-${width}.png` });
      await D.evaluate(() => draw());
      await D.waitForTimeout(50);
      is(`${t} ${h}：重畫後，沒有重疊`, await clash(D), []);
      await D.evaluate(() => {
        NET.st = 'off';
        draw();
      });
      await D.waitForTimeout(50);
      is(`${t} ${h}：斷線提示，沒有重疊`, await clash(D), []);
      await D.evaluate(() => {
        NET.st = 'on';
        document.getElementById('newv').remove();
      });
      await D.waitForTimeout(50);
      is(`${t} ${h}：橫條收起，沒有重疊`, await clash(D), []);
    }
  }

  // 首頁：更新提示出現和收起，下面的東西都不移動；電腦不用捲動就見到房號、QR code 和傳連結的按鈕
  for (const [t, width, height] of [
    ['電腦', 1440, 860],
    ['細電腦', 1024, 700],
    ['手機', 402, 714],
  ]) {
    await D.setViewportSize({ width, height });
    ver = 'a';
    // 剛才已有新版本，去到首頁會自己重新載入，等它完成
    await D.evaluate(() => {
      localStorage.setItem('lunarbox-news', 1);
      location.hash = 'home';
    });
    await D.waitForTimeout(800);
    await D.evaluate(() => localStorage.setItem('lunarbox-news', 1));
    await D.reload();
    await D.waitForSelector('#wnew');
    await D.waitForSelector('.qrs');
    await D.waitForTimeout(200);
    const at = () => D.evaluate(() => (scrollTo(0, 0), [...app.children].map((e) => Math.round(e.getBoundingClientRect().top)).join())),
      seen = await at();
    await D.screenshot({ path: `react-home-${width}.png` });
    await D.click('[data-a=news0]');
    is(`${t} 首頁：更新提示收起，其他東西不移動`, await at(), seen);
    if (width < 1000) await D.click('[data-a=invite]');
    is(
      `${t} 首頁：見到房號、QR code 和傳連結`,
      await D.evaluate(() =>
        ['.rm .code', '.rm .qrs', '.rm [data-a=share]'].every((q) => {
          const r = document.querySelector(q).getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        }),
      ),
    );
  }

  // 首頁和測試模式沒有
  await go(A, 'home');
  await A.waitForTimeout(100);
  is('離開遊戲就收起', await A.locator('#rx:visible').count(), 0);
  await A.evaluate(() => (NET.test = 1));
  await go(A, 'fish');
  await A.waitForTimeout(150);
  is('跟電腦玩時沒有', await A.locator('#rx:visible').count(), 0);
});
