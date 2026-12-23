// 行大運的道具：用之前說明清楚，用完之後兩部手機都見到對誰有什麼效果
require('./room-server')(8797, async ({ party, go, is }) => {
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
  const name = await T.evaluate(() => S.names),
    fx = (p) => p.waitForSelector('#itfx').then((e) => e.textContent()),
    clear = () => Promise.all(P.map((p) => p.evaluate(() => (itOff(), moneyOff())))),
    // 輪到的那部手機改局勢，等另一部收到
    set = async (x) => {
      await clear();
      const r = await O.evaluate(() => BD.rev);
      await T.evaluate((x) => {
        const B = S.board;
        Object.assign(B, {
          ph: 'roll',
          turn: 0,
          fx: '',
          again: 0,
          dbl: 0,
          card: null,
          egg: null,
          block: -1,
          sub: '',
          pos: [0, 20],
          fast: 0,
          twice: 0,
          slow: [0, 0],
          shut: {},
        });
        Object.assign(B, { cash: [1000, 1500], own: {}, zoo: [1, 1], jail: [0, 0], broke: [0, 0], items: [[], []] }, x);
        draw();
      }, x);
      await O.waitForFunction((r) => BD.rev > r, r);
    };

  /* ---------- 手上的道具 ---------- */
  await set({ items: [[0, 4, 2], [1]] });
  is('自動的道具不是按鈕，寫明自動', (await T.locator('div.itc').innerText()).replace(/\s/g, ''), '桃花收雙倍租自動');
  is(
    '可以用的道具寫明效果和「用」',
    (await T.locator('button.itc').allInnerTexts()).map((x) => x.replace(/\s/g, '')),
    ['討利是攞現金用', '遙控骰自己揀步數用'],
  );
  is('未輪到自己也見到手上的道具', (await O.textContent('.ith')).includes('風車自動'));
  is('換手機資料時不當作剛用過', (await T.locator('#itfx').count()) + (await O.locator('#itfx').count()), 0);

  /* ---------- 討利是 ---------- */
  await T.click('[data-a=item][data-i="4"]');
  is('按之前先說明問誰', await T.textContent('[data-a=beg]'), `向${name[1]}攞 150`);
  is('未確認不會用掉', await T.evaluate(() => S.board.items[0].length), 3);
  await T.click('[data-a=beg]');
  let [t, o] = await Promise.all([fx(T), fx(O)]);
  is('用的人見到效果', t, `你用咗討利是問現金最多嘅${name[1]}攞你+150${name[1]}−150`);
  is('被問的人見到效果', o, `${name[0]}用咗討利是問現金最多嘅你攞${name[0]}+150你−150`);
  is('錢真的轉了', await O.evaluate(() => S.board.cash), [1350, 1150]);
  await O.screenshot({ path: 'ri_beg.png' });
  is('提示不會闊過畫面', await O.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await O.click('#itfx');
  is('點一下就收起', await O.locator('#itfx').count(), 0);

  /* ---------- 遙控骰和掘路牌 ---------- */
  await set({ items: [[2, 3], []], own: { 6: [1, 1, 0] } });
  await T.click('[data-a=item][data-i="3"]');
  await T.waitForSelector('.ihd');
  await T.evaluate(() => A.cell({ i: 6 }) ?? draw());
  is('兩部手機都說掘路牌放在哪裡', (await fx(O)).includes('祐漢街市'));
  is('掘路牌寫在格子旁邊', await O.locator('.sq[data-i="6"] q').textContent(), '停低');
  is('不蓋住地名', await O.locator('.blk3').count(), 0);
  await clear();
  await T.click('[data-a=item][data-i="2"]');
  is('遙控骰寫明去哪裡和結果', await T.textContent('[data-a=remote][data-i="6"]'), await T.evaluate(() => `6 步祐漢街市交租 ${rent(6)}`));
  is('會被掘路牌截停也寫明', (await T.textContent('[data-a=remote][data-i="9"]')).startsWith('9 步，掘路停低祐漢街市'));
  await T.screenshot({ path: 'ri_remote.png' });
  const early = Promise.all(P.map((p) => p.waitForFunction(() => anim && document.getElementById('itfx')?.textContent.includes('遙控骰'))));
  await T.click('[data-a=remote][data-i="9"]');
  await early;
  is('開始行之前，兩部手機都見到用了遙控骰', true);
  await Promise.all(P.map((p) => p.waitForFunction(() => document.getElementById('itfx')?.textContent.includes('撞到掘路牌'))));
  is('撞到掘路牌寫明是誰放、少行幾步', /你撞到掘路牌！你放嘅，少行 3 步你停喺祐漢街市/.test(await T.textContent('#itfx')));
  await Promise.all(P.map((p) => p.waitForFunction(() => !anim)));
  is('掘路牌用完就收走', await O.evaluate(() => S.board.block), -1);

  /* ---------- 自動的道具 ---------- */
  const landOn = () =>
    T.evaluate(() => {
      land(0);
      draw();
    });
  await set({ pos: [6, 20], own: { 6: [1, 1, 0] }, items: [[], [0]] });
  const r = await T.evaluate(() => rent(6));
  await landOn();
  is('桃花：付租的人見到雙倍', (await fx(T)).includes(`桃花開咗！祐漢街市今次租金雙倍${name[1]}+${2 * r}你−${2 * r}`));
  is('桃花：業主的收租提示寫明雙倍', (await O.waitForSelector('#cashin').then((e) => e.textContent())).includes('桃花開咗，收雙倍租'));
  is('業主不會同時見到兩個提示', await O.locator('#itfx').count(), 0);
  await set({ pos: [6, 20], own: { 6: [1, 1, 0] }, items: [[1], []] });
  await landOn();
  is('風車：慳了多少', (await fx(T)).includes(`你慳返 ${r}`));
  is('風車：業主知道為什麼沒有收到租', (await fx(O)).includes(`你收唔到 ${r}`));
  is('沒有扣錢', await O.evaluate(() => S.board.cash), [1500, 1000]);

  /* ---------- 得到道具 ---------- */
  await set({ ph: 'shop', pos: [14, 20], goods: [0, 1, 2, 3, 4] });
  is('花市寫明自動還是自己撳', await T.locator('.shop u').allTextContents(), ['自動', '自動', '自己撳', '自己撳', '自己撳']);
  await T.click('[data-a=shop][data-i="1"]');
  is('買到之後說明幾時有用', (await fx(T)).startsWith('你得到風車！'));
  is('別人的手機不彈', await O.locator('#itfx').count(), 0);

  /* ---------- 整蠱人的道具 ---------- */
  const pickOne = async (k, j) => {
      await T.click(`[data-a=item][data-i="${k}"]`);
      await T.click(`[data-a=aim][data-i="${j}"]`);
    },
    same = async (n, f, w) => {
      await Promise.all(P.map((p) => p.waitForFunction(() => !BD.fly && !anim)));
      is(n, await T.evaluate(f), w);
      // 另一部手機的座位次序相反
      is(n + '（另一部手機一樣）', await A.evaluate(() => JSON.stringify(bdOut())), await B.evaluate(() => JSON.stringify(bdOut())));
    };
  await set({ items: [[9], []] });
  await T.click('[data-a=item][data-i="9"]');
  is('炮仗：按之前寫明會退到哪裡', (await T.textContent('[data-a=aim]')).endsWith(await T.evaluate(() => `退到${C[17][0]}`)));
  await T.screenshot({ path: 'ri_aim.png' });
  await T.click('[data-a=aim]');
  is('炮仗：被嚇的人知道是誰', (await fx(O)).startsWith(`${name[0]}燒炮仗！嚇到你退後 3 格`));
  await same('炮仗：退後 3 格，不用交租', () => [S.board.pos, S.board.cash, S.board.ph], [[0, 17], [1000, 1500], 'roll']);

  await set({ items: [[9], [5]] });
  await T.click('[data-a=item][data-i="9"]');
  is('對方有平安符，先說明', (await T.textContent('[data-a=aim]')).endsWith('有平安符，會擋咗'));
  await T.click('[data-a=aim]');
  is('平安符擋住，雙方都見到', [(await fx(T)).includes('平安符擋咗炮仗'), (await fx(O)).includes('你嘅平安符擋咗炮仗')], [true, true]);
  await same('擋住之後沒有移動，兩件都用掉', () => [S.board.pos, S.board.items], [
    [0, 20],
    [[], []],
  ]);
  await set({ items: [[4], [5]] });
  await T.click('[data-a=item][data-i="4"]');
  await T.click('[data-a=beg]');
  await same('平安符也擋討利是', () => S.board.cash, [1000, 1500]);

  await set({ items: [[11], []] });
  await pickOne(11, 1);
  await same('換位符：交換位置', () => S.board.pos, [20, 0]);
  await set({ items: [[12], [1]] });
  await pickOne(12, 1);
  is('順手牽羊：寫明少了什麼', (await fx(O)).includes('−風車'));
  await same('順手牽羊：道具換了主人', () => S.board.items, [[1], []]);
  await set({ items: [[12], []] });
  is('沒有人有道具就按不到，寫明原因', [await T.isDisabled('.itc'), (await T.innerText('.itc')).includes('冇人有道具')], [true, true]);

  await set({ items: [[13], []], own: { 6: [1, 1, 0], 8: [1, 0, 0] } });
  await T.click('[data-a=item][data-i="13"]');
  await T.evaluate(() => A.cell({ i: 1 }) ?? draw());
  is('圍板：揀錯格不會用掉', await T.evaluate(() => [S.board.items[0], S.board.sub]), [[13], 'shut']);
  await T.click('.dockb [data-a=cell][data-i="6"]');
  is('圍板：另一部手機的格子寫明', (await fx(O)) && (await O.locator('.sq[data-i="6"] q').textContent()), '圍板');
  await same('圍板：沒有租收', () => [rent(6), rent(8) > 0], [0, true]);
  is(
    '圍板：一圈之後拆走',
    await T.evaluate(() => {
      const keep = JSON.stringify(S.board);
      end();
      const a = rent(6);
      end();
      S.board.fx = ''; // 新一輪可能抽到全城停工
      const b = rent(6) > 0;
      S.board = JSON.parse(keep);
      return [a, b];
    }),
    [0, true],
  );

  await set({ items: [[10], []] });
  await pickOne(10, 1);
  await same('塞車：記在對方身上', () => S.board.slow, [0, 1]);
  is(
    '塞車：只擲一粒，之後就沒有了',
    await O.evaluate(() => {
      const keep = JSON.stringify(S.board),
        sy = bdSync,
        pl = play;
      bdSync = play = () => {};
      S.board.turn = 0;
      turn(0, -1, [4, 5]);
      const r = [S.board.d, S.board.slow];
      S.board = JSON.parse(keep);
      bdSync = sy;
      play = pl;
      return r;
    }),
    [[4], [0, 0]],
  );

  /* ---------- 改走法 ---------- */
  await set({ items: [[6, 2], []] });
  await T.click('[data-a=item][data-i="6"]');
  await T.click('[data-a=ituse]');
  is(
    '飛天波鞋：擲骰之前寫明，遙控骰不能同時用',
    [(await T.innerText('.ith.on')).includes('今次行雙倍步數'), await T.isDisabled('[data-a=item][data-i="2"]')],
    [true, true],
  );
  const step = (d) =>
    T.evaluate((d) => {
      const pl = play,
        sy = bdSync;
      bdSync = play = () => {};
      turn(0, -1, d);
      play = pl;
      bdSync = sy;
      const B = S.board;
      return { pos: B.pos[0], n: B.mv.path.length, fast: B.fast, twice: B.twice };
    }, d);
  is('飛天波鞋：行雙倍，用一次', await step([1, 4]), { pos: 10, n: 10, fast: 0, twice: 0 });

  await set({ items: [[7], []] });
  await T.click('[data-a=item][data-i="7"]');
  await T.click('[data-a=ituse]');
  await step([4, 6]);
  is(
    '提神奶茶：行完仍然輪到自己，只多一次',
    await T.evaluate(() => {
      if (S.board.ph !== 'roll') end();
      const a = [S.board.turn, S.board.ph, S.board.twice];
      end();
      return [...a, S.board.turn];
    }),
    [0, 'roll', 0, 1],
  );

  await set({ items: [[8], []], pos: [20, 5], own: { 6: [0, 0, 0], 24: [0, 0, 0] } });
  await T.click('[data-a=item][data-i="8"]');
  await T.screenshot({ path: 'ri_taxi.png' });
  await T.click('.dockb [data-a=cell][data-i="6"]');
  is('的士：去到自己的舖，經過起點有錢', await T.evaluate(() => [S.board.pos[0], S.board.cash[0] - 1000 - goPay(0), S.board.ph]), [
    6,
    0,
    'land',
  ]);
  await set({ items: [[8, 6, 7], []], jail: [1, 0], pos: [10, 20], own: { 6: [0, 0, 0] } });
  is('在差館，改走法的道具用不到', await T.locator('.itc:disabled').count(), 3);

  await set({ items: [[14], []] });
  await T.click('[data-a=item][data-i="14"]');
  await T.click('[data-a=ituse]');
  is('大風吹：寫明每人去了哪裡', (await fx(O)).includes(`你去${await T.evaluate(() => C[0][0])}`));
  await same('大風吹：每人換到另一個人的位置', () => S.board.pos, [20, 0]);

  /* ---------- 三件一齊、最長的名稱 ---------- */
  await set({ items: [[6, 12, 13], [1]], own: { 6: [1, 1, 0] } });
  await T.screenshot({ path: 'ri_three.png' });
  is(
    '三件道具：名稱完整，不被「用」蓋住',
    await T.evaluate(() =>
      [...document.querySelectorAll('.itc')].every((e) => {
        const box = (q) => {
            const r = document.createRange();
            r.selectNodeContents(e.querySelector(q));
            return r.getBoundingClientRect();
          },
          u = e.querySelector('u').getBoundingClientRect(),
          me = e.getBoundingClientRect();
        return ['b', '.st'].every((q) => {
          const r = box(q);
          return r.right <= me.right - 2 && (r.right <= u.left || r.top >= u.bottom - 3);
        });
      }),
    ),
  );
  await set({ ph: 'shop', pos: [14, 20], goods: [6, 9, 11, 12, 13] });
  await T.screenshot({ path: 'ri_shop.png' });
  is('花市擺五款', await T.locator('.shop button').count(), 5);
  await T.click('[data-a=shop][data-i="-1"]');
  await Promise.all(P.map((p) => p.waitForFunction(() => !BD.fly)));
  is('兩部手機局勢一樣', await A.evaluate(() => JSON.stringify(bdOut())), await B.evaluate(() => JSON.stringify(bdOut())));
});
