// 行大運的通知（收錢、起樓、道具）：不可以蓋住格子、棋子和地圖上的按鈕。手機和電腦、兩張地圖都檢查
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, ok, x = '') => {
      console.log((ok ? 'ok   ' : 'FAIL ') + n, ok ? '' : x);
      if (!ok) errs.push(n);
    };
  await Promise.all(
    [
      ['手機', 402, 714],
      ['細手機', 360, 640],
      ['電腦', 1440, 860],
      ['細電腦', 1100, 700],
    ].map(async ([name, width, height]) => {
      const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 999 });
      p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(process.env.ROOT + '/index.html#board');
      for (const big of [0, 1]) {
        await p.evaluate((big) => {
          S.board = Object.assign(newBoard(), { big });
          mapSet(big);
          Object.assign(S.board, { ph: 'roll', round: 4, news: 3, zoo: [1, 2, 3, 4], own: { 11: [1, 3, 0] } });
          moneyFx();
          itemFx();
          draw();
          clearTimeout(tm);
        }, big);
        for (const near of [0, 1]) {
          const bad = await p.evaluate(async (near) => {
            const L = [],
              B = S.board,
              snap = () => new Promise((ok) => setTimeout(ok, 0)),
              kinds = {
                派錢: () => inc(1, 1, 350, 'go', 0),
                收租: () => inc(0, 1, 1200, 'rent', 11),
                起樓: () => Object.assign(B, { toast: '巧克力巧克力在祐漢街市起到大酒樓', foc: 11 }),
                道具: () => itLog(0, 'use', 1, 2, 240, 11),
                撞牌: () => itLog(3, 'hit', 1, 0, 3, 24),
                收租加道具: () => (inc(0, 1, 1200, 'rent', 11), itLog(3, 'hit', 1, 0, 3, 24)),
              };
            for (const [n, fn] of Object.entries(kinds))
              for (const at of ROUTE.filter((_, k) => k % 3 === 0)) {
                itOff();
                moneyOff();
                Object.assign(B, { toast: '', foc: -1, pos: [at, at, at, at], turn: 1 });
                zoom = pref = near ? 0 : 1;
                camReset();
                draw();
                if (n === '派錢') moneyShow([{ y: 'go', i: 1, j: 1, v: 350 }]);
                else fn();
                draw();
                clearTimeout(tm);
                document.getElementById('wd').style.transition = 'none';
                const c = document.querySelector('.cbox');
                scrollTo(0, near ? 0 : scrollY + c.getBoundingClientRect().top - 60);
                await snap();
                notePlace();
                const N = [...document.querySelectorAll('#itfx, #bb, #cashin')].map((e) => [e, e.getBoundingClientRect()]);
                if (!N.length) L.push(n + ' 沒有出現');
                const hit = (a, r) =>
                  Math.min(a.right, r.right) - Math.max(a.left, r.left) > 2 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 2;
                const cam = document.getElementById('cam').getBoundingClientRect();
                for (const [e, a] of N) {
                  if (a.top < 0 || a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) L.push(`${n} ${C[at][0]} ${e.id} 出界`);
                  for (const o of document.querySelectorAll('.sq, .pw .tkn, .cam > .zm, .cam > .zb button')) {
                    const r = o.getBoundingClientRect();
                    // 近看時，畫面外的格子不計
                    const v = {
                      left: Math.max(r.left, cam.left),
                      right: Math.min(r.right, cam.right),
                      top: Math.max(r.top, cam.top),
                      bottom: Math.min(r.bottom, cam.bottom),
                    };
                    if (v.right > v.left && v.bottom > v.top && hit(a, v))
                      L.push(`${n} ${C[at][0]} ${e.id} 蓋住 ${o.textContent.trim().slice(0, 8) || o.className}`);
                  }
                  for (const [f, r] of N) if (f !== e && hit(a, r)) L.push(`${n} 兩個通知重疊`);
                  if (e.scrollWidth > e.clientWidth + 1) L.push(`${n} 文字走出通知`);
                }
              }
            return [...new Set(L)];
          }, near);
          is(
            `${name}${big ? '大地圖' : ''}${near ? '近看' : '全圖'}：通知不蓋住格子、棋子和按鈕`,
            !bad.length,
            `${bad.length} 項：${bad.slice(0, 6).join('；')}`,
          );
          if (!near) await p.screenshot({ path: `/tmp/notes_${width}_${big}.png` });
        }
      }
      // 只有一顆骰子時，文字框和骰子位不可以移動
      const dice = await p.evaluate(() =>
        [[5], [5, 3]].map((d) => {
          S.board.d = d;
          draw();
          clearTimeout(tm);
          const [t, b] = ['.ubar .toast', '#bd'].map((q) => document.querySelector(q).getBoundingClientRect());
          return [t.left, t.width, b.left, b.width].map(Math.round).join();
        }),
      );
      is(`${name}：一顆骰子和兩顆骰子，版面位置一樣`, dice[0] === dice[1], dice.join(' / '));
      // 格子色條上的「×3」「可起」「停低」：四邊都不可以走出格子，闊身字型也一樣
      const tag = await p.evaluate(() => {
        const L = [];
        for (const t of ['×3', '×10', '可起', '停低'])
          for (const q of document.querySelectorAll('.sq')) {
            q.querySelector('q')?.remove();
            const e = document.createElement('q');
            e.textContent = t;
            e.style.letterSpacing = '4px';
            q.append(e);
            const a = e.getBoundingClientRect(),
              r = q.getBoundingClientRect();
            if (
              e.scrollWidth > e.clientWidth + 1 ||
              a.left < r.left - 2 ||
              a.right > r.right + 2 ||
              a.top < r.top - 2 ||
              a.bottom > r.bottom + 2
            )
              L.push(`${t} ${q.className}`);
          }
        return L;
      });
      is(`${name}：色條上的標籤不走出格子`, !tag.length, tag.slice(0, 6).join('；'));
      await p.close();
    }),
  );
  await b.close();
  console.log('errs', errs);
  process.exit(errs.length ? 1 : 0);
})();
