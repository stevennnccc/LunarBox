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
    ]
      .filter(([, w]) => !process.argv[2] || +process.argv[2] === w) // 每個大小分開跑，免得超時
      .map(async ([name, width, height]) => {
        const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: width < 999 });
        p.on('pageerror', (e) => errs.push(e.message));
        await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
        await p.goto(process.env.ROOT + '/index.html#board');
        for (const big of [0, 1, 2]) {
          await p.evaluate((big) => {
            S.board = Object.assign(newBoard(), { big });
            mapSet(big);
            Object.assign(S.board, { ph: 'roll', round: 4, news: 3, zoo: [1, 2, 3, 4], own: { 11: [1, 3, 0] } });
            moneyFx();
            itemFx();
            draw();
            clearTimeout(tm);
          }, big);
          for (const near of [0, 1, 2]) {
            const bad = await p.evaluate(async (mode) => {
              // 0 看全圖，1 近看，2 有卡片打開
              const near = mode === 1,
                card = mode === 2;
              const L = [],
                B = S.board,
                snap = () => new Promise((ok) => setTimeout(ok, 0)),
                kinds = {
                  派錢: () => inc(1, 1, 350, 'go', 0),
                  收租: () => inc(0, 1, 1200, 'rent', 11),
                  起樓: () => Object.assign(B, { toast: '巧克力巧克力在祐漢街市起到大酒樓', foc: 11 }),
                  道具: () => itLog(0, 'use', 1, 2, 240, 11),
                  撞牌: () => itLog(3, 'hit', 1, 0, 3, 24),
                  炮仗: () => itLog(9, 'use', 1, 0, 0, 11),
                  換位符: () => itLog(11, 'use', 1, 2, 24, 11),
                  順手牽羊: () => itLog(12, 'use', 1, 2, 6, -1),
                  平安符: () => itLog(12, 'ward', 1, 2, 0, -1),
                  圍板: () => itLog(13, 'use', 1, 2, 0, 11),
                  大風吹: () => (itLog(14, 'use', 1, -1, 0, -1), (B.its[B.its.length - 1].p = [...B.pos])),
                  收租加道具: () => (inc(0, 1, 1200, 'rent', 11), itLog(3, 'hit', 1, 0, 3, 24)),
                };
              // 後加的道具用同一個通知，抽查較少格
              const itMore = ['炮仗', '換位符', '順手牽羊', '平安符', '圍板', '大風吹'];
              for (const [n, fn] of Object.entries(kinds))
                for (const at of ROUTE.filter((_, k) => k % (itMore.includes(n) ? 9 : B.big > 1 ? 5 : 3) === 0)) {
                  itOff();
                  moneyOff();
                  turnOff();
                  potOff();
                  Object.assign(B, { toast: '', foc: -1, pos: [at, at, at, at], turn: 1 });
                  zoom = pref = near ? 0 : 1;
                  camReset();
                  draw();
                  if (card) Object.assign(B, { ph: 'land', turn: 0, land: { c: at, d: 0, t: '試' } });
                  else B.ph = 'roll';
                  if (n === '派錢') moneyShow([{ y: 'go', i: 1, j: 1, v: 350 }]);
                  else fn();
                  draw();
                  clearTimeout(tm);
                  for (const e of document.querySelectorAll('.pan, #wd')) e.style.transition = 'none';
                  const c = document.querySelector('.cbox');
                  scrollTo(0, near && at % 2 ? 0 : scrollY + c.getBoundingClientRect().top - 60);
                  await snap();
                  noteSee();
                  await snap();
                  notePlace();
                  const N = [...document.querySelectorAll('#itfx, #bb, #cashin, #myturn, #potwin')]
                    .filter((e) => getComputedStyle(e).visibility !== 'hidden')
                    .map((e) => [e, e.getBoundingClientRect()]);
                  // 起樓的內容，下面寫消息的一行本身有寫
                  if (!N.length && n !== '起樓') L.push(n + ' 沒有出現');
                  const hit = (a, r) =>
                    Math.min(a.right, r.right) - Math.max(a.left, r.left) > 2 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 2;
                  const cam = document.getElementById('cam').getBoundingClientRect(),
                    pot = document.querySelector('.potm').getBoundingClientRect();
                  // 地圖上的獎池也不可以蓋住東西
                  if (!mode)
                    for (const o of document.querySelectorAll('.sq, .pw .tkn, .mapbtn button'))
                      if (hit(pot, o.getBoundingClientRect()))
                        L.push(`${C[at][0]} 獎池蓋住 ${o.textContent.trim().slice(0, 8) || o.id || o.className}`);
                  for (const [e, a] of N) {
                    if (a.top < 0 || a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) L.push(`${n} ${C[at][0]} ${e.id} 出界`);
                    for (const o of document.querySelectorAll(
                      '.sq, .pw .tkn, .mapbtn button, .tbar button, .ply > button, .dockb, .crd, #bd',
                    )) {
                      const r = o.getBoundingClientRect();
                      if (card && o.closest('.cam')) continue; // 卡片本身已經蓋住地圖
                      // 近看時，畫面外的格子不計
                      const v = !o.closest('.cam')
                        ? r
                        : {
                            left: Math.max(r.left, cam.left),
                            right: Math.min(r.right, cam.right),
                            top: Math.max(r.top, cam.top),
                            bottom: Math.min(r.bottom, cam.bottom),
                          };
                      if (v.right > v.left && v.bottom > v.top && hit(a, v))
                        L.push(`${n} ${C[at][0]} ${e.id} 蓋住 ${o.textContent.trim().slice(0, 8) || o.className}`);
                    }
                    for (const [f, r] of N) if (f !== e && hit(a, r)) L.push(`${n} 兩個通知重疊`);
                    if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
                      L.push(`${n} ${e.id} ${e.className} 文字走出通知`);
                  }
                }
              return [...new Set(L)];
            }, near);
            is(
              `${name}${['', '大地圖', '特大地圖'][big]}${['全圖', '近看', '有卡片'][near]}：通知不蓋住格子、棋子、按鈕和玩家資料`,
              !bad.length,
              `${bad.length} 項：${bad.slice(0, 6).join('；')}`,
            );
            await p.screenshot({ path: `notes_${width}_${big}_${near}.png` });
          }
        }
        // 地圖按鈕：看全圖時不可以蓋住格子、棋子、標題、彩蛋、橫額和獎池，那幾樣自己也不可以重疊
        for (const big of [0, 1, 2]) {
          const bad = await p.evaluate((big) => {
            S.board = Object.assign(newBoard(), { big });
            mapSet(big);
            Object.assign(S.board, {
              ph: 'roll',
              round: 4,
              news: 3,
              zoo: [1, 2, 3, 4],
              pot: 12500,
              toast: '',
              eggs: Array.from({ length: 10 }, (_, k) => ({ c: k + 1, w: '試', by: 1, f: 1 })),
            });
            zoom = pref = 1;
            camReset();
            const L = [];
            for (const fx of ['closed', ...Object.keys(BAN), '']) {
              S.board.fx = fx;
              S.board.round = fx ? 4 : S.board.max; // 終局的租金寫在頂部那一行，地圖上沒有橫額
              draw();
              clearTimeout(tm);
              turnOff();
              for (const e of document.querySelectorAll('.pan, #wd')) e.style.transition = 'none';
              view();
              const cam = document.getElementById('cam').getBoundingClientRect(),
                get = (q) => [...document.querySelectorAll(q)].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.height),
                mid = get('.mapbtn, .egn, .ban, .potm'),
                hit = (a, r) =>
                  Math.min(a.right, r.right) - Math.max(a.left, r.left) > 1 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 1;
              if (mid.length !== (fx ? 4 : 3)) L.push(`${fx} 只有 ${mid.map(([e]) => e.className)}`);
              for (const [e, a] of mid) {
                if (a.left < cam.left || a.right > cam.right || a.top < cam.top || a.bottom > cam.bottom)
                  L.push(`${fx} ${e.className} 出界`);
                for (const [o, r] of [...mid, ...get('.sq, .pw .tkn, .ubar .toast, #bd')])
                  if (o !== e && hit(a, r)) L.push(`${fx} ${e.className} 蓋住 ${o.textContent.trim().slice(0, 8) || o.className}`);
              }
            }
            return [...new Set(L)];
          }, big);
          is(
            `${name}${['', '大地圖', '特大地圖'][big]}：地圖按鈕、橫額、彩蛋和獎池互不重疊，也不蓋住格子`,
            !bad.length,
            `${bad.length} 項：${bad.slice(0, 6).join('；')}`,
          );
        }
        // 手機只有一個按鈕，按一下就放大；電腦的四個平時隱藏，滑鼠或鍵盤可以叫出來
        {
          const seen = () =>
              p.evaluate(() => {
                const z = document.querySelector('.mapbtn');
                return (
                  +getComputedStyle(z).opacity &&
                  [...z.children]
                    .filter((e) => e.offsetWidth)
                    .map((e) => e.textContent)
                    .join()
                );
              }),
            at = (q, v) => is(`${name}：${q}`, v[0] === v[1], v.join(' / '));
          await p.evaluate(() => scrollTo(0, 0));
          if (width < 999) {
            at('看全圖只有「放大」', [await seen(), '放大']);
            await p.click('.zm');
            at('放大後有「全圖」和「找我」', [await seen(), '全圖,找我']);
            await p.click('.zm');
            at('按「全圖」就回去', [await seen(), '放大']);
          } else {
            const box = await p.locator('.cam').boundingBox(),
              x = box.x + box.width / 2,
              y = box.y + box.height / 2;
            await p.mouse.move(x, y);
            at('滑鼠在地圖上有四個按鈕', [await seen(), '近看,＋,－,找我']);
            await p.waitForTimeout(2800);
            at('停一會就隱藏', [await seen(), 0]);
            await p.mouse.move(x + 9, y);
            await p.evaluate(() => (toolKeep = 0));
            await p.mouse.move(2, 2);
            await p.waitForTimeout(500);
            at('離開地圖就隱藏', [await seen(), 0]);
            await p.evaluate(() => document.querySelector('.potm').focus());
            await p.keyboard.press('Tab');
            for (let k = 0; k < 90 && !(await p.evaluate(() => !!document.activeElement.closest('.mapbtn'))); k++)
              await p.keyboard.press('Tab');
            at('用 Tab 鍵選到就出現', [await seen(), '近看,＋,－,找我']);
            await p.keyboard.press('Enter');
            at('Enter 可以放大', [await p.evaluate(() => zoom), 0]);
            await p.evaluate(() => document.activeElement.blur());
          }
        }
        // 電腦版右邊欄：有多少項都好，排名要緊接在操作區下面
        if (width > 999) {
          const gaps = await p.evaluate(() =>
            [0, 1, 2, 3, 4, 5].map((n) => {
              Object.assign(S.board, { round: S.board.max - 2, turn: n % 2 });
              draw();
              clearTimeout(tm);
              const d = document.querySelector('.dockb');
              for (let k = 0; k < n; k++) d.before(document.createElement('div'));
              const a = d.getBoundingClientRect(),
                b = [...document.querySelectorAll('#app > *, .evw > *')]
                  .map((e) => e.getBoundingClientRect())
                  .filter((r) => r.height && r.left >= a.left - 20 && r.top >= a.bottom);
              return Math.round(Math.min(...b.map((r) => r.top)) - a.bottom);
            }),
          );
          is(`${name}：操作區下面緊接其他內容，沒有大空位`, Math.max(...gaps) < 40, gaps.join());
        }
        // 頂部的計時框：兩行字不貼邊，也不被進度條蓋住。生肖標籤的圖和字也要留在標籤裡面
        {
          const bad = await p.evaluate(() => {
            const L = [],
              B = S.board,
              box = (e) => e.getBoundingClientRect(),
              words = (e) => {
                const r = document.createRange();
                r.selectNodeContents(e);
                return box(r);
              };
            S.names[1] = '巧克力巧克力';
            for (const [n, x] of [
              ['自己', { turn: 0, ph: 'roll', hold: 0 }],
              ['別人', { turn: 1, ph: 'roll', hold: 0 }],
              ['暫停', { turn: 1, ph: 'roll', hold: 1 }],
            ]) {
              Object.assign(B, x, { zoo: [0, 4, 6, 11] });
              zoom = pref = 1;
              draw();
              clearTimeout(tm);
              const c = box(document.getElementById('ck')),
                bar = box(document.querySelector('#ck i')),
                [a, b] = ['#ck small', '#ck b'].map((q) => box(document.querySelector(q)));
              if (a.top - c.top < 4) L.push(`${n} 上面貼邊 ${(a.top - c.top).toFixed(1)}`);
              if (bar.top - b.bottom < 1) L.push(`${n} 進度條蓋住字 ${(bar.top - b.bottom).toFixed(1)}`);
              for (const z of document.querySelectorAll('.ply .zc')) {
                const r = box(z),
                  t = words(z.lastChild);
                if (box(z.firstChild).top - r.top < 2 || r.bottom - t.bottom < 0) L.push(`${n} 生肖標籤貼邊 ${z.textContent}`);
              }
              const u = box(document.querySelector('.ubar')),
                d = box(document.querySelector('.dockb'));
              if (innerWidth < 600 && (u.left < d.left - 0.5 || u.right > d.right + 0.5)) L.push(`${n} 訊息列在按鈕欄兩邊露出來`);
            }
            B.hold = 0;
            return [...new Set(L)];
          });
          is(`${name}：計時框、生肖標籤和按鈕欄的字不貼邊`, !bad.length, bad.join('；'));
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
        // 擲骰結果的黃色框：一顆、兩顆、一位和兩位數都要置中
        const mid = await p.evaluate(() =>
          [
            [[5], 5],
            [[5, 3], 8],
            [[6, 6], 12],
          ].map(([d, n]) => {
            showRoll(d, 'dice', '阿明擲骰', rollSum(d, false, n), 0, -1, 2300);
            document.querySelector('.thr .tr').innerHTML = rollSum(d, false, n);
            const e = document.querySelector('.thr .eq'),
              g = document.createRange();
            g.selectNodeContents(e);
            const [a, b] = [e, g].map((x) => x.getBoundingClientRect());
            document.querySelector('.thr').remove();
            return Math.round(b.left - a.left - (a.right - b.right));
          }),
        );
        is(`${name}：擲骰結果在框內置中`, Math.max(...mid.map(Math.abs)) <= 2, mid.join());
        // 格子色條上的「×3」「可起」「停低」：四邊都不可以走出格子，闊身字型也一樣
        const tag = await p.evaluate(() => {
          const L = [];
          for (const t of ['×3', '×10', '可起', '停低', '圍板'])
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
        // 高亮框畫在格子裏面，不會壓住隔籬；格內的字縮細，不被框蓋住
        const ring = await p.evaluate(() => {
          const h = document.getElementById('here').getBoundingClientRect(),
            q = document.querySelector(`.sq[data-i="${S.board.pos[0]}"]`).getBoundingClientRect();
          return (
            [h.left - q.left, h.top - q.top, h.right - q.right, h.bottom - q.bottom].every((x) => Math.abs(x) < 1) &&
            !/(^|, )rgb[^,]*,[^,]*,[^)]*\)(?!.*inset)/.test(getComputedStyle(document.getElementById('here')).boxShadow)
          );
        });
        is(`${name}：高亮框在格子裏面`, ring);
        is(`${name}：色條上的標籤不走出格子`, !tag.length, tag.slice(0, 6).join('；'));
        await p.close();
      }),
  );
  await b.close();
  console.log('errs', errs);
  process.exit(errs.length ? 1 : 0);
})();
