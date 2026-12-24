// 行大運的提示和下注：減注不影響其他注、看完結果才派錢、看視窗時不彈通知、同一個通知不重複、棋子不重疊
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, a, w = true) => {
      const ok = JSON.stringify(a) === JSON.stringify(w);
      console.log((ok ? 'ok   ' : 'FAIL ') + n, ok ? '' : `得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(w)}`);
      if (!ok) errs.push(n);
    };
  const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(process.env.ROOT + '/index.html#board');
  await p.click('[data-a=bstart]');
  const set = (x) =>
    p.evaluate((x) => {
      turnOff();
      Object.assign(S.board, { ph: 'roll', turn: 0, cas: null, sub: '', fx: '', toast: '', foc: -1, jail: [0, 0, 0, 0] }, x);
      draw();
      clearTimeout(tm);
    }, x);

  /* ---------- 減注 ---------- */
  await set({
    ph: 'cas',
    cash: [1000, 1000, 1000, 1000],
    pot: 0,
    cas: { my: [100, 0, 150, 0, 0, 0], v: 50, rd: [0, 0, 0, 0], bt: [0, 0, 0, 0] },
  });
  const my = () => p.evaluate(() => S.board.cas.my);
  await p.click('[data-a=cless][data-i="2"]');
  is('「－」只減那一格，減一個籌碼', await my(), [100, 0, 100, 0, 0, 0]);
  await p.click('[data-a=cface][data-i="0"]', { button: 'right' });
  is('電腦按右鍵減一個籌碼', await my(), [50, 0, 100, 0, 0, 0]);
  await p.click('[data-a=cface][data-i="3"]', { button: 'right' });
  is('沒有押的格按右鍵不會變', await my(), [50, 0, 100, 0, 0, 0]);
  await p.click('[data-a=cdel][data-i="2"]');
  is('✕ 取消一格，其他照舊', await my(), [50, 0, 0, 0, 0, 0]);

  /* ---------- 看視窗時不彈通知 ---------- */
  await set({ turn: 1 });
  const notes = () => p.locator('#itfx, #bb, #cashin, #myturn, #potwin').count();
  await p.evaluate(() => rankOpen());
  await p.evaluate(() => {
    itShow([{ n: 99, k: 13, y: 'use', i: 1, j: 2, v: 0, c: 1 }]);
    moneyShow([{ y: 'go', i: 0, j: 0, v: 200 }]);
    Object.assign(S.board, { own: { 1: [1, 2, 0] }, toast: '阿明起到兩層', foc: 1 });
    draw();
    clearTimeout(tm);
  });
  is('看資產排名時沒有通知', await notes(), 0);
  await p.evaluate(() => {
    S.board.turn = 0;
    draw();
    clearTimeout(tm);
  });
  is('輪到自己：視窗頂寫明，不彈通知', [await p.locator('#evd .callb').count(), await notes()], [1, 0]);
  await p.evaluate(() => {
    S.board.turn = 1;
    document.getElementById('evd').close();
  });
  await p.waitForSelector('#evd', { state: 'detached' });
  await p.evaluate(() => (draw(), clearTimeout(tm)));
  is('關閉之後不會補播', await notes(), 0);

  /* ---------- 起樓的通知只出一次 ---------- */
  await set({ turn: 1, toast: '志豪起到三層', foc: 1 });
  is('起樓有通知', await p.locator('#bb').count(), 1);
  await p.waitForTimeout(3500);
  await p.evaluate(() => (draw(), clearTimeout(tm)));
  is('再重畫不會重複', await p.locator('#bb').count(), 0);

  /* ---------- 棋子、箭嘴、「你」和框 ----------
     量三種地圖：同一格 1 至 6 人、相鄰格、四個角和角落旁邊 */
  await p.evaluate(() => {
    S.names = ['我', '阿明', '小美', '志豪', '外婆', '表弟'];
    S.icons = S.names.map((_, i) => i);
    S.chips = S.buy = S.names.map(() => 1000);
  });
  for (const big of [0, 1, 2]) {
    const bad = await p.evaluate((big) => {
      S.big = big;
      S.board = null;
      S.board = newBoard();
      const B = S.board;
      Object.assign(B, { big, ph: 'roll', turn: 1, news: -1, fx: '', toast: '' });
      mapSet(big);
      draw();
      clearTimeout(tm);
      const n = C.length,
        out = [],
        css = document.createElement('style');
      css.textContent = '*{transition:none!important;animation:none!important}';
      document.head.append(css);
      const corner = C.map((_, c) => c).filter((c) => !edge(c)[1]),
        cases = [];
      for (let c = 0; c < n; c++) cases.push([c, c, c, c, c, c], [c, (c + 1) % n, (c + 2) % n, c, (c + 1) % n, (c + 3) % n]);
      for (const c of corner) {
        const [a, b] = [(c + n - 1) % n, (c + 1) % n];
        cases.push(
          [a, b, c, c, c, c],
          [a, b, a, b, c, c],
          [a, a, a, b, b, b],
          [a, a, a, a, a, b],
          [b, a, c, (b + 1) % n, (a + n - 1) % n, b],
        );
      }
      for (const pos of cases)
        for (const m of [2, 4, 6]) {
          const all = (B.pos = pos.slice(0, m));
          pcDraw();
          const say = (t) => out.length < 6 && out.push(`${t}：${all.join()}`),
            R = (e) => e.getBoundingClientRect(),
            sq = [...document.querySelectorAll('.sq')].map(R),
            K = vs,
            mid = (r) => [r.x + r.width / 2, r.y + r.height / 2],
            T = [...document.querySelectorAll('.pw .tkn')].slice(0, m).map(R),
            hit = (a, r) =>
              Math.min(a.right, r.right) - Math.max(a.left, r.left) > 1.5 * K &&
              Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 1.5 * K;
          T.forEach((a, i) => {
            const [x, y] = mid(a);
            T.slice(i + 1).forEach((c) => {
              const [u, v] = mid(c);
              if (Math.hypot(x - u, y - v) < (a.width + c.width) / 2 - 1) say('頭像重疊');
            });
            // 角落的站在自己格內，其他的不碰任何格
            sq.forEach((r, c) => {
              if (c === all[i] && !edge(c)[1]) {
                if (a.left < r.left || a.right > r.right || a.bottom > r.bottom)
                  say('頭像走出角落 ' + [a.left - r.left, r.right - a.right, r.bottom - a.bottom].map((x) => Math.round(x)));
              } else if (hit(a, r)) say('頭像蓋住格子');
            });
          });
          const y0 = R(document.querySelector('.pw .you')),
            me = T[0];
          if (y0.left < me.left - 6 * K || y0.right > me.right + 6 * K || y0.bottom > me.bottom + 4 * K) say('「你」走出自己的頭像');
          // 箭嘴：橫直對正，尖端在自己的格內，不碰到頭像
          for (const e of document.querySelectorAll('#tips .tip')) {
            const r = sq[+e.dataset.p],
              t = R(e),
              s = edge(+e.dataset.p)[0],
              [x, y] = mid(t),
              tip = [
                [x, t.top],
                [t.right, y],
                [x, t.bottom],
                [t.left, y],
              ][s];
            if (tip[0] < r.left || tip[0] > r.right || tip[1] < r.top || tip[1] > r.bottom) say('箭嘴沒有指住自己的格');
            if (Math.abs(+/rotate\((-?\d+)/.exec(e.style.transform)[1] % 90)) say('箭嘴歪了');
          }
          // 角落的地名和圖案不被頭像蓋住
          for (const c of corner)
            for (const e of document.querySelectorAll(`.sq[data-i="${c}"] :is(svg, b, small)`))
              if (T.some((a) => hit(a, R(e)))) say(`${C[c][0]}被頭像蓋住`);
        }
      css.remove();
      return out;
    }, big);
    is(`${['標準', '大', '特大'][big]}地圖：頭像不重疊、不蓋格子，箭嘴垂直指住自己的格`, bad, []);
    // 所有框都在自己的格內，框和地名、圖案、標籤不重疊
    const ring = await p.evaluate(() => {
      const out = [];
      // 空舖、有樓、酒樓、按揭，再加「租×3」「圍板」等標籤
      for (const z of [1, 0])
        for (const fx of ['', 'fire', 'food', 'shut'])
          for (const l of [-1, 0, 3, 4]) {
            zoom = pref = z;
            const B = S.board;
            B.fx = fx === 'shut' ? '' : fx;
            B.shut = {};
            B.own = {};
            C.forEach((q, c) => {
              if (l >= 0 && 'pt'.includes(q[1])) B.own[c] = [1, q[1] === 'p' ? l : 0, 0];
              if (fx === 'shut' && 'pt'.includes(q[1])) B.shut[c] = 2;
            });
            draw();
            clearTimeout(tm);
            const css = document.createElement('style');
            css.textContent = '*{transition:none!important;animation:none!important}';
            document.head.append(css);
            document.querySelectorAll('.sq').forEach((q, c) => {
              if (!edge(c)[1]) return;
              q.classList.add('rg');
              const a = q.getBoundingClientRect(),
                k = a.width / q.offsetWidth;
              for (const e of q.querySelectorAll('.in > *')) {
                const r = e.getBoundingClientRect(),
                  d = [r.left - a.left, a.right - r.right, r.top - a.top, a.bottom - r.bottom].map((x) => Math.round(x / k));
                if (r.width && Math.min(...d) < 4) out.push(`${z ? '全圖' : '近看'} ${fx} ${l} ${C[c][0]} ${e.tagName} ${d}`);
              }
              q.classList.remove('rg');
            });
            css.remove();
          }
      Object.assign(S.board, { fx: '', shut: {}, own: {} });
      zoom = pref = 1;
      for (const k of ['here', 'here oth', 'sq sel', 'sq new', 'sq upg']) {
        const e = document.createElement('i');
        e.className = k;
        document.querySelector('.flat').append(e);
        for (const w of [null, '::after'])
          for (const x of getComputedStyle(e, w).boxShadow.split(/,(?![^(]*\))/))
            if (x !== 'none' && !/inset/.test(x)) out.push(k + ' 畫到格子外面');
        e.remove();
      }
      return [...new Set(out)];
    });
    is(`${['標準', '大', '特大'][big]}地圖：框在格內，不蓋住字和圖`, ring, []);
  }
  // 重畫、關閉視窗：地圖不可以再播縮放，否則會先糊一下再清楚
  const moving = () =>
    p.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.effect.target.id === 'wd')
        .map((a) => a.transitionProperty),
    );
  await p.evaluate(() => (draw(), clearTimeout(tm)));
  await p.waitForTimeout(500);
  await p.evaluate(() => (draw(), clearTimeout(tm)));
  is('重畫時地圖沒有過渡動畫', await moving(), []);
  await p.click('.tbar [data-a=guide]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#evd', { state: 'detached' });
  is('關閉視窗後地圖沒有過渡動畫', await moving(), []);
  await p.click('.myl');
  is('打開「我的舖」：地圖直接換大小', await moving(), []);
  await p.click('.myl');
  is('關閉「我的舖」：地圖直接換大小', await moving(), []);
  await p.evaluate(() => {
    S.names.length = 4;
    S.big = 0;
    S.board = null;
    S.board = newBoard();
    mapSet(0);
    draw();
    clearTimeout(tm);
  });

  /* ---------- 我的舖 ---------- */
  await set({ turn: 1, pos: [0, 0, 0, 0], own: { 1: [0, 3, 0], 8: [1, 4, 0] } });
  await p.click('.myl');
  is(
    '「我的舖」：自己的亮起，其他變暗，中間寫總數',
    await p.evaluate(() => [
      document.querySelectorAll('.sq.sel').length,
      document.querySelectorAll('.sq.dim').length === C.length - 1,
      document.querySelector('.asum').textContent.includes('舖位 1 間') && document.querySelector('.asum').textContent.includes('樓 3 層'),
      getComputedStyle(document.querySelector('.sq.sel small')).display,
    ]),
    [1, true, true, 'block'],
  );
  await p.click('.myl');
  is('再按一次就回復', await p.locator('.asum').count(), 0);
  await p.click('.myl');
  await set({ turn: 0 });
  is('輪到自己擲骰就自動回復', await p.locator('.asum').count(), 0);

  /* ---------- 起樓、花市 ---------- */
  await p.evaluate(() => {
    S.board.own[1][1] = 4;
    built(0, 1);
    draw();
    clearTimeout(tm);
  });
  is(
    '起樓：那一格發光，寫明由幾多層到幾多層',
    [await p.locator('.sq.upg').count(), /3層.*大酒樓/.test(await p.textContent('#bb'))],
    [1, true],
  );
  await set({ ph: 'shop', goods: [0, 1, 2, 3, 4], items: [[], [], [], []], sn: 0, cash: [1000, 1000, 1000, 1000] });
  await p.click('[data-a=shop][data-i="0"]');
  is(
    '買完一件，可以再買一件',
    await p.evaluate(() => [S.board.ph, document.querySelector('.nowl').textContent.includes('仲可以買 1 件')]),
    ['shop', true],
  );
  await p.click('[data-a=shop][data-i="1"]');
  is('買夠兩件就完結', await p.evaluate(() => [S.board.ph !== 'shop', S.board.items[0].length]), [true, 2]);
  await p.evaluate(() => (itOff(), clearTimeout(tm)));

  /* ---------- 大事卡 ---------- */
  await set({ ph: 'news', news: 0, pos: [0, 0, 0, 0] });
  const card = await p.evaluate(() => {
    const a = document.querySelector('.cbox > .crd'),
      q = a.getBoundingClientRect(),
      c = document.getElementById('cam').getBoundingClientRect();
    draw();
    clearTimeout(tm);
    const e = document.querySelector('.cbox > .crd');
    return [Math.abs(q.left + q.width / 2 - c.left - c.width / 2) < 3, getComputedStyle(e).animationName];
  });
  is('卡片置中，重畫時不會再彈一次', card, [true, 'none']);
  console.log('errs', errs);
  await b.close();
})();
