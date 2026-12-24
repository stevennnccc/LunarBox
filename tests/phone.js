// 行大運在手機：棋盤完整看到、按在哪裡都可以捲動、資產一按就看到、擲骰結果看得清楚
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, ok, x = '') => {
      console.log((ok ? 'ok   ' : 'FAIL ') + n, ok ? '' : x);
      if (!ok) errs.push(n);
    };
  // 402×714 是 iPhone 有網址列時的可見範圍
  const p = await b.newPage({ viewport: { width: 402, height: 714 }, isMobile: true, hasTouch: true });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(process.env.ROOT + '/index.html#board');
  await p.click('[data-a=bstart]');
  const set = (x = {}) =>
    p.evaluate((x) => {
      const B = S.board;
      Object.assign(B, {
        ph: 'roll',
        turn: 0,
        egg: null,
        eggs: [],
        news: 3,
        round: 4,
        who: -1,
        view: -1,
        sub: '',
        fx: '',
        again: 0,
        dbl: 0,
      });
      Object.assign(B, { items: [[1], [], [], []], own: { 1: [0, 0, 0], 8: [2, 0, 0] }, pos: [8, 13, 15, 18], jail: [0, 0, 0, 0] }, x);
      draw();
      clearTimeout(tm);
      scrollTo(0, 0);
    }, x);
  const box = (s) => p.evaluate((s) => document.querySelector(s).getBoundingClientRect().toJSON(), s);
  await set({ items: [[], [], [], []] });
  let w = await box('#wd'),
    d = await box('.dockb');
  is('一打開就見到整張棋盤，不被面板蓋住', w.top > 0 && w.bottom <= d.top + 1, [w.bottom, d.top]);
  await set();
  d = await box('.dockb');
  is('有一件道具時，面板不高過 130', d.height <= 130, d.height);
  is('沒有東西闊過畫面', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.screenshot({ path: 'phone.png' });

  const cdp = await p.context().newCDPSession(p),
    touch = (type, ...pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt.map(([x, y]) => ({ x, y })) }),
    swipe = async (s) => {
      await p.evaluate(() => scrollTo(0, 0));
      const r = await box(s),
        x = r.left + r.width / 2;
      let y = r.top + r.height / 2;
      await touch('touchStart', [x, y]);
      for (let k = 0; k < 10; k++) {
        await touch('touchMove', [x, (y -= 16)]);
        await p.waitForTimeout(16);
      }
      await touch('touchEnd');
      await p.waitForTimeout(250);
      return p.evaluate(() => scrollY);
    };
  for (const [n, s] of [
    ['棋盤', '#cam'],
    ['擲骰按鈕', '.thw'],
    ['道具', '.itc'],
    ['起樓按鈕', '[data-a=man]'],
    ['玩家卡', '.ply button'],
  ])
    is(`由${n}開始掃，頁面會捲動`, (await swipe(s)) > 60);
  is('掃過擲骰按鈕不會擲出', await p.evaluate(() => !anim && S.board.ph === 'roll' && S.board.turn === 0));

  await p.evaluate(() => scrollTo(0, 0));
  await p.click('[data-a=ranks]');
  is('資產排名一按就看到', (await p.locator('#evd .rr').count()) === 4 && (await p.locator('#evd .rr').last().isVisible()));
  await p.click('#evd [data-a=tab][data-i=shops]');
  is('可以在裡面轉去全部舖位', (await p.locator('#evd [data-i=shops]').getAttribute('aria-pressed')) === 'true');
  await p.click('#evd [data-x]');
  await p.waitForSelector('#evd', { state: 'detached', timeout: 2000 }).catch(() => {}); // 對話框收起後下一刻才移除
  is('返回棋盤', (await p.locator('#evd').count()) === 0);

  const cellW = (await box('.sq')).width;
  // 標準和大地圖都要逐格檢查
  for (const big of [0, 1, 2]) {
    const map = ['', '大地圖：', '特大地圖：'][big];
    await set({ big });
    // 每一格：最長的地名、樓層、租金、獎池都留在格內，近看和全圖都一樣
    const out = await p.evaluate(() => {
      const L = [],
        B = S.board;
      B.pot = 12345;
      B.round = 14;
      for (const z of [1, 0])
        for (const l of [-1, 0, 1, 4, 9]) {
          B.own = {};
          C.forEach((x, c) => {
            if (l >= 0 && 'pt'.includes(x[1])) B.own[c] = [c % 4, x[1] === 'p' && l < 9 ? l : 0, l === 9 ? 1 : 0];
          });
          zoom = pref = z;
          camReset();
          draw();
          clearTimeout(tm);
          const k = document.querySelector('.sq').getBoundingClientRect().width / 132;
          for (const e of document.querySelectorAll('.sq')) {
            const a = e.querySelector('.in').getBoundingClientRect();
            for (const t of e.querySelectorAll('.in svg, .in .tkn, .in > b, .in u, .in > small')) {
              const g = document.createRange();
              g.selectNodeContents(t);
              const q = (t.matches('svg, .tkn') ? t : g).getBoundingClientRect(),
                over = Math.max(a.left - q.left, q.right - a.right, a.top - q.top, q.bottom - a.bottom) / k;
              // 大字的行高比字本身高，所以容許多一點
              if (q.width && over > 1.5)
                L.push(`${z ? '全圖' : '近看'} ${l} ${e.textContent.slice(0, 12)} ${t.tagName} ${over.toFixed(1)}`);
            }
            // 全圖的地名要夠大：手機上最少 8 點幾，否則看不清楚
            const px = parseFloat(getComputedStyle(e.querySelector('b')).fontSize);
            if (z && px < 24) L.push(`全圖 ${e.textContent.slice(0, 8)} 字太細 ${px}`);
          }
        }
      return L;
    });
    is(map + '每格的圖案和字都在格內', !out.length, out.slice(0, 8).join('；'));
    // 四個棋子停在同一格：全部在格子外面。角落的站在格內，但不可以蓋住圖案和地名
    const hide = await p.evaluate(() => {
      const L = [];
      for (const z of [1, 0])
        for (let c = 0; c < C.length; c++) {
          S.board.pos = [c, c, c, c];
          zoom = pref = z;
          draw();
          clearTimeout(tm);
          const at = `.sq[data-i="${c}"]`,
            A = [...document.querySelectorAll(edge(c)[1] ? at : `${at} .in > *`)].map((e) => e.getBoundingClientRect());
          for (const t of document.querySelectorAll('.pw .tkn'))
            for (const a of A) {
              const q = t.getBoundingClientRect(),
                w = Math.min(a.right, q.right) - Math.max(a.left, q.left),
                h = Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top);
              if (w > 2 && h > 2) L.push(C[c][0]);
            }
        }
      zoom = pref = 1;
      camReset();
      return L;
    });
    is(map + '四個棋子同一格，也不蓋住那一格', !hide.length, hide.join('、'));

    if (big > 1) {
      // 整張地圖比畫面高：行到下面那一排，會捲到看得見
      const low = await p.evaluate(async () => {
        const B = S.board,
          at = ROUTE.findIndex((c) => C[c][1] === 'b') + 3;
        Object.assign(B, { ph: 'roll', turn: 0, pos: [ROUTE[at - 3], 0, 0, 0], own: {}, foc: -1 });
        zoom = pref = 1;
        camReset();
        draw();
        scrollTo(0, 0);
        document.querySelector('.cbox').scrollIntoView({ block: 'start' });
        B.pos[0] = ROUTE[at];
        draw();
        clearTimeout(tm);
        await new Promise((ok) => setTimeout(ok, 1200));
        const q = document.querySelector(`.sq[data-i="${ROUTE[at]}"]`).getBoundingClientRect(),
          d = document.querySelector('.dockb').getBoundingClientRect();
        return [q.top, q.bottom, d.top];
      });
      is('特大地圖：棋子停低的格不會被按鈕欄遮住', low[1] <= low[2] && low[0] > 0, low);
      is('特大地圖：格子和標準地圖一樣大', Math.abs((await box('.sq')).width - cellW) < 1, cellW);
      await p.screenshot({ path: 'phone_max.png' });
    }
    if (big === 1) {
      await p.evaluate(() => {
        draw();
        clearTimeout(tm);
        document.querySelector('.cbox').scrollIntoView({ block: 'start' });
      });
      await p.waitForTimeout(400); // 等縮放動畫
      const [m, k] = [await box('#wd'), await box('.dockb')];
      is('大地圖：捲到棋盤，整張看得到，不被面板蓋住', m.top >= -1 && m.bottom <= k.top + 1, [m.top, m.bottom, k.top]);
      is('大地圖：格子和標準地圖一樣大', Math.abs((await box('.sq')).width - cellW) < 1, cellW);
      await p.screenshot({ path: 'phone_big.png' });
    }
  }
  await set({ big: 0 });

  // 字色：每種卡片、面板和提示，淺色和深色都要讀得到
  const scan = require('./contrast');
  for (const cs of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: cs });
    const low = [];
    const n = await p.evaluate(() => [LOTS.length, LAIS.length, NEWS.length + FINAL.length]);
    const news = await p.evaluate(() => NEWS.length);
    const look = async (name, x) => {
      await p.evaluate((x) => {
        const B = S.board;
        itOff();
        moneyOff();
        Object.assign(B, { ph: 'roll', turn: 0, sub: '', who: -1, view: -1, round: 4, news: 3, card: null, msg: '', tr: null, toast: '' });
        Object.assign(B, { pos: [6, 13, 15, 18], cash: [2000, 2000, 2000, 2000], items: [[1, 2, 4], [], [], []], free: [1, 0, 0, 0] });
        Object.assign(B, { own: { 1: [0, 0, 0], 3: [2, 1, 0], 8: [0, 2, 0], 9: [0, 0, 0], 11: [1, 0, 1] }, jail: [0, 0, 0, 0] }, x);
        if (x.hit) {
          itLog(0, 'use', 1, 2, 240, 6);
          itLog(3, 'hit', 1, 0, 3, 24);
          inc(0, 1, 80, 'rent', 1);
        }
        draw();
        clearTimeout(tm);
      }, x);
      for (const t of await p.evaluate(
        scan,
        '#app .card, #app .dock, #app .crd, #app .ply, #app .evw, #app .fbar, .toast, .sq, .ban, #itfx, #cashin',
      ))
        low.push(`${name}：${t}`);
    };
    await look('擲骰前', {});
    for (const sub of ['remote', 'place', 'beg', 'man']) await look(sub, { sub });
    await look('交易', { sub: 'trade', tr: { j: 1, g: [], t: [], v: 0 } });
    await look('差館', { jail: [1, 0, 0, 0] });
    await look('等人', { turn: 1 });
    await look('花市', { ph: 'shop' });
    await look('買舖', { ph: 'buy' });
    await look('付租', { ph: 'land', land: { c: 6, d: -20, t: '付租金' } });
    await look('拍賣', { ph: 'auc', auc: { c: 6, v: 80, by: -1, out: [0, 0, 0, 0] } });
    await look('提示', { hit: 1 });
    await look('終局', { round: 13 });
    for (const who of [0, 1]) await look('物業', { who });
    for (const view of [0, 1, 4, 30]) await look('格子', { view });
    for (const tab of ['rank', 'shops', 'log']) await look(tab, { tab });
    for (let k = 0; k < n[2]; k++) await look('大事' + k, { ph: 'news', news: k, round: k > 11 ? 10 : 4 });
    await look('求籤', { ph: 'card', card: ['c', 0] });
    await look('利是', { ph: 'card', card: ['g', 0] });
    await look('開局', { ph: 'deal' });
    await look('埋單', { ph: 'bill', bill: { s: 1, v: 80, w: -1, t: 0, g: 0, no: [0, 0, 0, 0] } });
    // 彈出的視窗：外框和裡面要同一個底色，字要讀得到，內容不可以貼邊
    const win = async (name, open) => {
      await look(name, {});
      const L = await p.evaluate(
        ([open, scan]) => {
          S.board.hist = NEWS.map((_, n) => ({ r: 4, n, d: ['+100', '−50', '', '冇變'] }));
          S.board.logs = ['我擲出 3，到了荷蘭園', '全城大事：黑色暴雨'];
          S.board.eggs = [
            { c: 6, w: '身體健康', by: 1, a: 0, e: 0, f: 1 },
            { c: 8, w: '試', by: 1, a: 0, e: 0 },
          ];
          new Function(open)();
          const e = document.getElementById('evd'),
            bad = [];
          if (!e) return ['沒有打開'];
          e.querySelectorAll('details').forEach((d) => (d.open = true));
          const box = e.getBoundingClientRect(),
            paper = getComputedStyle(e).backgroundColor,
            card = e.querySelector('.card');
          if (card && !['rgba(0, 0, 0, 0)', paper].includes(getComputedStyle(card).backgroundColor)) bad.push('裡外底色不同');
          for (const x of e.querySelectorAll(
            '.rk, .num, .tabs button, .gr > i, .gr button, h2, h3, p, .evs button:first-child, .logs li',
          )) {
            const r = x.getBoundingClientRect();
            if (r.width && (r.left < box.left + 12 || r.right > box.right - 12)) bad.push(`${x.className || x.tagName} 貼邊`);
          }
          bad.push(...new Function('return ' + scan)()('#evd'));
          document.querySelectorAll('#evd').forEach((d) => d.remove());
          return bad;
        },
        [open, String(scan)],
      );
      low.push(...L.map((t) => `${name}視窗：${t}`));
    };
    for (const tab of ['rank', 'shops', 'log']) await win(tab, `S.board.tab = '${tab}'; rankOpen()`);
    for (let k = 0; k < news; k++) await win('大事詳情' + k, `S.board.fx = NEWS[${k}][2]; evOpen(${k})`);
    await win('時間', 'clockOpen()');
    await win('規則', 'guideOpen()');
    await win('彩蛋', 'eggSheet()');
    await look('完場', {
      ph: 'over',
      bonus: [
        [1, 0],
        [0, 1],
        [0, 0],
        [0, 0],
      ],
    });
    is(`字色清楚（${cs === 'dark' ? '深色' : '淺色'}）`, !low.length, [...new Set(low)].slice(0, 14).join('\n'));
    if (cs === 'dark') {
      await look('大事', { ph: 'news', news: await p.evaluate(() => NEWS.length), round: 6 });
      const [a, c] = await p.evaluate(() =>
        [...document.querySelectorAll('.crd .row button')].map((e) => e.getBoundingClientRect()).map((q) => [q.top, q.height]),
      );
      is('「看效果」和「知道」一樣高', a.join() === c.join(), [a, c]);
      await p.screenshot({ path: 'phone_last.png' });
    }
  }
  await p.evaluate(() => (itOff(), moneyOff()));

  // 擲骰結果：停定後看清楚，才開始行
  await set({ pos: [0, 13, 15, 18] });
  const r = await p.evaluate(async () => {
    const t = { from: 0, to: 0, text: '', moved: false };
    turn();
    const { d, path } = S.board.mv,
      wait = (f) =>
        new Promise((ok) =>
          (function go() {
            f() ? ok(performance.now()) : requestAnimationFrame(go);
          })(),
        );
    t.from = await wait(() => document.querySelector('.thr:not(.turn) .eq'));
    t.text = document.querySelector('.thr').innerText.replace(/\s+/g, '');
    t.size = parseFloat(getComputedStyle(document.querySelector('.thr .eq')).fontSize);
    t.moved = S.board.pos[0] !== 0;
    t.to = await wait(() => !document.querySelector('.thr'));
    t.want = `${d[0]}+${d[1]}=${d[0] + d[1]}`;
    t.step = `行${path.length}步`;
    return t;
  });
  is('大字寫明兩粒骰子、總和和步數', r.text.includes(r.want) && r.text.includes(r.step) && r.size >= 44, JSON.stringify(r));
  is('停定後最少顯示 1.7 秒，未開始行', r.to - r.from >= 1700 && !r.moved, r.to - r.from);
  await b.close();
  console.log('errs', errs);
})();
