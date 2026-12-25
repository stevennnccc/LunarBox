// 藏彩蛋：規則和私隱、藏和修改、打開、完場揭曉、舊存檔
const { chromium } = require('playwright');
const ROOT = process.env.ROOT || 'http://127.0.0.1:8123',
  K = 'lunarbox-proto-1',
  errs = [];
require('../js/egg-rules.js');
const ok = (n, x, more = '') => {
  console.log((x ? 'ok   ' : 'FAIL ') + n, x ? '' : more);
  if (!x) errs.push(n);
};
// 1. 規則：不用瀏覽器
{
  const { put, drop, find, fill, step, tell, room, EACH } = globalThis.EggRules,
    L = [],
    rnd = (n) => Math.floor(Math.random() * n),
    egg = (o) => ({ id: 'egg-aaaa', c: 5, a: '利是', w: '恭喜發財', e: 'lai', ...o });
  ok('藏好一個', put(L, 1, egg()) === '' && L.length === 1);
  ok('同一編號是修改', put(L, 1, egg({ c: 6 })) === '' && L.length === 1 && L[0].c === 6);
  ok('不可以改別人的', put(L, 2, egg()) !== '' && L[0].by === 1);
  ok(
    '格號、驚喜、空白祝福都會檢查',
    [{ c: 60 }, { c: 1.5 }, { e: 'x' }, { w: '  ' }, { id: '<b>' }].every((o) => put(L, 1, egg({ id: 'egg-bbbb', ...o }))),
  );
  put(L, 3, egg({ id: 'egg-long', c: 9, w: '福'.repeat(99), by: 1, f: 3 }));
  ok('不可以冒認或預先標明找到，字數有上限', L[1].by === 3 && L[1].f === 0 && [...L[1].w].length === 40);
  for (let i = 0; i < 9; i++) put(L, 4, egg({ id: 'egg-many-' + i }));
  ok('每人有上限', L.filter((x) => x.by === 4).length === EACH);
  L.length = 2;
  const v = tell(Object.assign(room(), { pool: L }), 2);
  ok('別人只看到每人藏了幾個', v.mine.length === 0 && !/恭喜|福|"c"/.test(JSON.stringify(v)) && v.n[1] === 1 && v.n[3] === 1);
  ok('自己找不到自己的', find(L, 6, 1, rnd) === null);
  ok('別人停低就找到', find(L, 6, 2, rnd)?.f === 2 && find(L, 6, 3, rnd) === null);
  ok('找到後不可以改', put(L, 1, egg()) !== '');
  drop(L, 1, 'egg-long');
  ok('不可以刪別人的', L.length === 2);
  fill(L, 5, [{ a: '利是', w: '新年快樂', e: 'lai' }], rnd);
  ok('系統補夠，位置不重複', L.length === 5 && new Set(L.map((x) => x.c)).size === 5);
  // 三張地圖不同大小：藏在沒有的格，開局會搬，中途結束就還原
  ok('格數和地圖資料一樣', EggRules.SIZES.join() === [40, 48, 60].join());
  for (const [big, n] of [40, 48, 60].entries()) {
    const X = room(),
      s0 = { ids: [1, 2], max: 10, ph: 'roll', big };
    put(X.pool, 1, egg({ id: 'egg-xxl', c: 55 }));
    step(X, null, s0, [{ a: '利是', w: '系統', e: 'lai' }], rnd);
    ok(`${n} 格地圖：彩蛋全部在地圖內`, X.hunt.length === 3 && X.hunt.every((x) => x.c > 0 && x.c < n) && (n < 60 || X.hunt[0].c === 55));
    step(X, s0, null, [], rnd);
    ok(`${n} 格地圖：中途結束，還原藏的位置`, X.pool.length === 1 && X.pool[0].c === 55 && !X.pool[0].o);
  }
  // 房間：一盤由開始到結束
  const H = room(),
    T = [{ a: '利是', w: '系統祝福', e: 'lai' }],
    st = (o) => ({ ids: [1, 2], max: 10, ph: 'roll', ...o }),
    go = (was, now) => (step(H, was, now, T, rnd), now);
  put(H.pool, 1, egg({ id: 'egg-one', c: 5, w: '一號' }));
  put(H.pool, 1, egg({ id: 'egg-two', c: 6, w: '二號' }));
  const a = go(null, st({ egg: { w: '假的' } }));
  ok('手機不可以自己造彩蛋', !a.egg && H.hunt.length === 3 && !H.pool.length);
  ok('開局後，未找到的只有總數', tell(H, 2).open.length === 0 && tell(H, 2).all === 3 && tell(H, 1).mine.length === 0);
  const b0 = go(a, st({ at: { k: 1, p: 2, c: 5 } }));
  ok('停格由伺服器寫入彩蛋', b0.egg?.w === '一號' && b0.egg.f === 2 && tell(H, 1).open.length === 1);
  const c0 = go(b0, st({ at: { k: 1, p: 2, c: 5 }, egg: b0.egg }));
  ok('未按多謝之前保留', c0.egg?.w === '一號');
  ok('完場全部揭曉', tell(H, 2, true).open.length === 3);
  step(H, c0, null, T, rnd);
  ok('中途結束，未找到的還給主人', H.pool.length === 1 && H.pool[0].w === '二號' && !H.hunt.length);
  const d0 = go(null, st({}));
  step(H, { ...d0, ph: 'over' }, null, T, rnd);
  ok('完場之後要重新藏', !H.pool.length && !H.hunt.length);
}
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    [
      [390, 844, 'm'],
      [1440, 860, 'd'],
    ].map(async ([w, h, t]) => {
      const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(),
        s = (n) => p.screenshot({ path: `g_${t}_${n}.png` }),
        // 網頁剛打開時已經有存檔，不可以每次重新整理都蓋掉
        eggs = () => p.evaluate(() => S.eggs);
      p.on('pageerror', (e) => errs.push(t + e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(ROOT + '/index.html');
      // 2. 舊存檔：改過的換成新格式，沒有改過的例子不保留
      await p.evaluate((K) => {
        const s = JSON.parse(localStorage.getItem(K));
        s.eggs = [
          { n: '外婆家', w: '新年快樂，龍馬精神！' },
          { n: '測試屋', w: '<b>你好</b>' },
          { n: '', w: '' },
        ];
        S.eggs = s.eggs;
        keep();
      }, K);
      await p.goto(ROOT + '/index.html?again#board');
      await p.waitForSelector('.egf');
      let L = await eggs();
      ok(t + ' 舊彩蛋換成新格式', L.length === 1 && L[0].w === '測試屋拜年：<b>你好</b>' && L[0].a === '屋', JSON.stringify(L));
      ok(t + ' 輸入的文字不會變成 HTML', (await p.locator('.egr b b, .egr small b').count()) === 0);
      // 3. 刪除要按兩次
      await p.click('[data-a=egedit]');
      await p.click('[data-g=del]');
      ok(t + ' 按一次未刪除', (await eggs()).length === 1);
      await p.click('[data-g=del]');
      ok(t + ' 按兩次就刪除', (await eggs()).length === 0);
      // 4. 藏一個：範本、點格、拖動、逐格、圖案、驚喜、預覽
      await p.click('[data-a=egnew]');
      await p.click('[data-g=t][data-i="生日"]');
      const w1 = await p.inputValue('#egw');
      await p.click('[data-g=next]');
      ok(t + ' 換一句', (await p.inputValue('#egw')) !== w1);
      await p.locator('.ering').scrollIntoViewIfNeeded();
      await p.click('[data-g=c][data-i="13"]');
      const nm = (c) => p.evaluate((c) => C[c][0], c),
        mid = () => p.textContent('.emid b');
      ok(t + ' 點地圖選格', (await mid()) === (await nm(13)));
      await p.click('[data-g=step][data-i="1"]');
      ok(t + ' 逐格移動', (await mid()) === (await nm(14)));
      const at = async (c) => {
          const r = await p.locator(`[data-g=c][data-i="${c}"]`).boundingBox();
          return [r.x + r.width / 2, r.y + r.height / 2];
        },
        [from, to] = [await at(12), await at(17)];
      await p.mouse.move(...from);
      await p.mouse.down();
      await p.mouse.move(...to, { steps: 8 });
      await p.mouse.up();
      ok(t + ' 沿住地圖拖', (await mid()) === (await nm(17)));
      await p.click('[data-g=a][data-i="心"]');
      await p.click('[data-g=e][data-i="card"]');
      await p.fill('#egw', '   ');
      await p.click('[data-g=ok]');
      ok(t + ' 沒有祝福不可以藏', /祝福/.test(await p.textContent('#egd [role=alert]')) && (await eggs()).length === 0);
      await p.fill('#egw', '測試祝福 <i>1</i>');
      await s('edit');
      await p.click('[data-g=look]');
      ok(t + ' 預覽', (await p.textContent('#egd .egw')).includes('測試祝福 <i>1</i>'));
      await p.click('[data-g=back]');
      await p.click('[data-g=ok]');
      L = await eggs();
      ok(t + ' 藏好', L.length === 1 && L[0].c === 17 && L[0].a === '心' && L[0].e === 'card', JSON.stringify(L));
      await p.reload();
      ok(t + ' 重新整理後仍在', (await eggs()).length === 1);
      // 5. 同一格不可以再藏，藏滿就沒有「藏多一個」
      await p.click('[data-a=egnew]');
      ok(t + ' 已用的格不可以再選', await p.locator('[data-g=c][data-i="17"]').isDisabled());
      await p.click('[data-g=ok]');
      for (let i = 0; i < 3; i++) {
        await p.click('[data-a=egnew]');
        await p.click('[data-g=ok]');
      }
      // 對話框收起後約十幾毫秒才重畫清單，要等它
      await p.waitForFunction(() => !document.getElementById('egd'));
      ok(t + ' 藏滿', (await eggs()).length === 5 && (await p.locator('[data-a=egnew]').count()) === 0);
      await p.evaluate(() => {
        S.eggs.length = 1;
        draw();
      });
      await s('form');
      // 6. 開局：補夠，停低就打開，按「多謝」才加錢，之後原本的卡照舊出現
      await p.click('[data-a=bstart]');
      await p.waitForSelector('.sq');
      ok(t + ' 系統補夠四個', (await p.evaluate(() => S.board.eggs.length)) === 4);
      await p.click('.crd [data-a=news]');
      await p.evaluate(() => {
        S.board.zoo = null;
        S.board.eggs = S.board.eggs.map((x) => (x.by ? { ...x, e: 'fire' } : { ...x, c: 39 }));
        S.board.pos[0] = 17;
        land(0);
        draw();
      });
      ok(t + ' 打開彩蛋', (await p.textContent('.eggc')).includes('測試祝福 <i>1</i>'));
      const c0 = await p.evaluate(() => S.board.cash);
      await p.waitForTimeout(1900);
      await s('pop');
      ok(t + ' 全場煙花', await p.locator('.fwk').count());
      const r = await p.evaluate(() => {
        const a = document.querySelector('.eggc').getBoundingClientRect(),
          c = document.querySelector('.cbox').getBoundingClientRect();
        return a.top >= c.top - 1 && a.bottom <= c.bottom + 1 && document.documentElement.scrollWidth <= innerWidth;
      });
      ok(t + ' 彩蛋卡沒有被切掉', r);
      await p.click('[data-a=eggok]');
      ok(t + ' 人人收 38', await p.evaluate((c) => S.board.cash.every((x, i) => x === c[i] + 38), c0));
      ok(t + ' 之後照舊抽利是', (await p.evaluate(() => S.board.ph)) === 'card' && (await p.locator('.crd [data-a=card]').count()) === 1);
      // 7. 派利是、抽卡只會有着數；電腦找到的會自動收起
      const good = await p.evaluate(() => {
        const B = S.board,
          val = () => B.cash[0] + 1000 * (B.free[0] + B.items[0].length);
        B.ph = 'roll';
        for (let r = 0; r < 200; r++) {
          const v = val();
          B.items[0] = B.items[0].slice(0, r % 4);
          const u = val();
          B.egg = { id: 'x' + r, by: 0, c: 1, a: '利是', w: 'x', e: 'card', f: 1, r };
          eggOk();
          if (val() <= u) return 'r' + r;
        }
        const v = B.cash[0];
        B.egg = { id: 'lai', by: 0, c: 1, a: '利是', w: 'x', e: 'lai', f: 1, r: 1 };
        eggOk();
        return B.cash[0] === v + 88 && !B.egg;
      });
      ok(t + ' 抽利是卡一定有着數', good === true, good);
      await p.evaluate(() => {
        S.board.ph = 'buy';
        S.board.turn = 1;
        S.board.egg = { id: 'bot', by: 1, c: 1, a: '不存在', w: '電腦搵到', e: 'lai', f: 2, r: 1 };
        draw();
      });
      ok(t + ' 電腦找到時沒有按鈕', (await p.locator('.eggc').count()) === 1 && (await p.locator('.eggc button').count()) === 0);
      await p.waitForFunction(() => !S.board.egg, null, { timeout: 7000 });
      // 8. 清單和完場
      await p.evaluate(() => {
        S.board.turn = 0;
        S.board.ph = 'roll';
        clearTimeout(tm);
        draw();
        A.eggs();
      });
      const list = await p.textContent('#evd');
      ok(t + ' 清單只有已找到的', list.includes('測試祝福') && /仲有 3 個/.test(list) && (await p.locator('#evd li').count()) === 1);
      await p.click('#evd [data-x]');
      await p.evaluate(() => {
        S.board.ph = 'over';
        draw();
      });
      ok(t + ' 完場全部揭曉', (await p.locator('.egls li').count()) === 4 && (await p.textContent('.ttl')).includes('搵蛋王'));
      await p.locator('.ttl').scrollIntoViewIfNeeded();
      await s('over');
      // 9. 舊的棋局沒有彩蛋，也可以繼續
      await p.evaluate(() => {
        delete S.board.eggs;
        S.board.egg = { 0: 1 };
        S.board.ph = 'over';
        keep();
      });
      await p.reload();
      ok(t + ' 舊棋局照舊打開', (await p.locator('.ttl').count()) === 1 && (await p.locator('.eggc').count()) === 0);
    }),
  );
  await b.close();
  console.log('eggs errs', errs);
  process.exit(errs.length ? 1 : 0);
})();
