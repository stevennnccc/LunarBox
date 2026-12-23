// 真人房間藏彩蛋：三部模擬手機各自藏，找到才揭開
require('./room-server')(8796, async ({ phone, go, is, ROOT }) => {
  // 記下每部手機收到的全部資料，確認未找到的彩蛋沒有傳過去
  const P = [],
    got = [];
  let code = '';
  for (const n of ['阿晴', '阿樂', '阿康']) {
    const p = await phone({ reducedMotion: 'reduce' }),
      log = [];
    p.on('websocket', (w) => w.on('framereceived', (f) => log.push(String(f.payload))));
    await p.goto(ROOT + '/' + (code ? '?r=' + code : ''));
    if (!code) await p.click('[data-a=jnew]');
    await p.fill('#jn', n);
    await p.click('[data-a=enter]');
    await p.waitForSelector('.qrs img');
    code ||= (await p.textContent('.code')).trim();
    P.push(p);
    got.push(log);
  }
  const [A, B, C] = P,
    knows = (i, w) => got[i].some((x) => x.includes(w)),
    settled = async () => {
      for (let i = 0; i < 60; i++) {
        const s = await Promise.all(
          P.map((p) => p.evaluate(() => (anim || BD.fly || !BD.on ? Math.random() + '' : BD.rev + JSON.stringify(bdOut())))),
        );
        if (new Set(s).size === 1) return true;
        await A.waitForTimeout(100);
      }
      return false;
    },
    turnOf = async () => {
      for (const p of P) if (await p.evaluate(() => S.board.turn === 0)) return p;
    },
    hide = async (p, c, w, e) => {
      await p.click('[data-a=egnew]');
      await p.click(`[data-g=c][data-i="${c}"]`);
      await p.fill('#egw', w);
      await p.click(`[data-g=e][data-i="${e}"]`);
      await p.click('[data-g=ok]');
    },
    // 輪到的人直接停在一格
    stop = async (p, c) => {
      await p.evaluate((c) => {
        S.board.pos[0] = c;
        land(0);
        draw();
      }, c);
      await settled();
    };
  for (const p of P) await go(p, 'board');
  await A.waitForSelector('[data-a=egnew]');
  await hide(A, 5, '甲嘅祝福', 'fire');
  await hide(B, 5, '乙嘅祝福', 'lai');
  await hide(C, 5, '丙嘅祝福', 'card');
  await hide(C, 9, '丙第二個', 'card');
  for (const p of P) await p.waitForFunction(() => Object.values(NET.eggs.n).reduce((a, b) => a + b, 0) === 4);
  is('見到其他人藏了幾個', (await A.textContent('.ego')).includes('阿康藏咗 2 個'), true);
  is('自己的內容仍在', (await C.locator('.egr').count()) === 2 && (await C.textContent('.egf')).includes('丙第二個'));
  await A.locator('.egf').scrollIntoViewIfNeeded();
  await A.screenshot({ path: 're_lobby.png' });
  // 改和刪
  await C.click('[data-a=egedit][data-i="1"]');
  await C.fill('#egw', '丙改咗');
  await C.click('[data-g=ok]');
  await C.reload();
  await C.waitForFunction(() => NET.eggs?.mine.length === 2);
  is('重新載入後仍在，修改已儲存', await C.evaluate(() => NET.eggs.mine[1].w), '丙改咗');
  await go(C, 'board');
  await C.click('[data-a=egedit][data-i="1"]');
  await C.click('[data-g=del]');
  await C.click('[data-g=del]');
  await A.waitForFunction(() => NET.eggs.n[3] === 1);
  // B 正在藏的時候，A 開局：B 寫好的留給下一盤
  await B.click('[data-a=egnew]');
  await B.click('[data-g=c][data-i="20"]');
  await B.fill('#egw', '留返下一盤');
  await A.click('[data-a=max][data-i="10"]');
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  is('開局後一致', await settled());
  await B.waitForFunction(() => !document.getElementById('egd') && NET.eggs.mine.length === 1);
  is('正在寫的留給下一盤', await B.evaluate(() => NET.eggs.mine[0].w), '留返下一盤');
  await (await turnOf()).click('.crd [data-a=news]');
  await settled();
  for (const p of P) is('三部手機都見到總數', (await p.textContent('.egn')).trim(), '彩蛋 0／3');
  is(
    '未找到之前，內容沒有傳給別人',
    [knows(1, '甲嘅祝福'), knows(2, '甲嘅祝福'), knows(0, '乙嘅祝福'), knows(2, '乙嘅祝福'), knows(0, '丙'), knows(1, '丙')],
    Array(6).fill(false),
  );
  // 停在第 5 格：自己藏的不算，找到別人的
  const T = await turnOf(),
    ti = P.indexOf(T),
    O = P.filter((p) => p !== T);
  await T.evaluate(() => {
    Object.assign(S.board, { zoo: null, own: { 5: [0, 0, 0] }, jail: [0, 0, 0], fx: '', cash: [1000, 1000, 1000] });
    S.board.items = [[], [], []];
  });
  await stop(T, 5);
  const g = await T.evaluate(() => S.board.egg);
  is('找到的不是自己藏的', !!g && g.by !== g.f && g.f === ti + 1);
  for (const p of P) await p.waitForSelector('.eggc');
  is('全部手機見到同一個彩蛋', new Set(await Promise.all(P.map((p) => p.textContent('.egw')))).size, 1);
  is('只有找到的人有按鈕', await Promise.all([T, ...O].map((p) => p.locator('[data-a=eggok]').count())), [1, 0, 0]);
  await O[0].waitForTimeout(500);
  await O[0].screenshot({ path: 're_other.png' });
  await T.screenshot({ path: 're_found.png' });
  const rev = await T.evaluate(() => BD.rev);
  await O[0].evaluate(() => action('eggok')({}));
  await O[0].waitForTimeout(200);
  is('別人硬按沒有效', await T.evaluate(() => NET.room.bd.rev), rev);
  // 彩蛋開了 6 秒才重新載入：彩蛋仍在，沒有因為稍為斷線就被代收，也不會加兩次錢
  for (const p of O) await p.evaluate(() => (BD.t0 = Date.now() - 6000));
  await T.reload();
  await T.waitForSelector('[data-a=eggok]');
  await O[0].waitForTimeout(1500);
  is('稍為斷線不會被代收', await O[0].evaluate(() => !!S.board.egg));
  await T.click('[data-a=eggok]');
  await settled();
  is('按多謝後，人人收起彩蛋', (await Promise.all(P.map((p) => p.evaluate(() => !S.board.egg)))).every(Boolean));
  const gain = await T.evaluate(() => S.board.cash.map((x) => x - 1000));
  is(
    '收到的錢正確',
    g.e === 'fire' ? gain : g.e === 'lai' ? gain.slice() : gain.slice(1),
    g.e === 'fire' ? [38, 38, 38] : g.e === 'lai' ? [88, 0, 0] : [0, 0],
  );
  is('之後照舊顯示停格的卡', await T.evaluate(() => S.board.ph), 'land');
  is('計數更新', (await O[1].textContent('.egn')).trim(), '彩蛋 1／3');
  // 找到的人離線：其他人的手機代他收起
  await T.evaluate(() => (S.board.ph = 'roll'));
  await stop(T, 5);
  is('同一格的第二個', !!(await T.evaluate(() => S.board.egg)));
  await T.context().setOffline(true);
  await T.evaluate(() => ws?.close());
  await O[0].waitForFunction((i) => !NET.online.includes(i), ti + 1);
  for (const p of O) await p.evaluate(() => (BD.t0 -= 60000));
  await O[0].waitForFunction(() => !S.board.egg);
  is('離線的人由系統代收起', true);
  await T.context().setOffline(false);
  await T.evaluate(() => connect());
  await T.waitForFunction(() => NET.st === 'on');
  is('重連後一致', await settled());
  // 完場揭曉全部
  const Z = await turnOf();
  await Z.evaluate(() => {
    S.board.ph = 'over';
    draw();
  });
  await settled();
  for (const p of P) await p.waitForFunction(() => document.querySelectorAll('.card .egls li').length === 3);
  is('完場揭曉，包括沒有人找到的', (await A.textContent('.egls')).includes('冇人搵到'));
  await A.locator('.egh').scrollIntoViewIfNeeded();
  await A.screenshot({ path: 're_over.png' });
  await A.locator('.card [data-a=again]').click();
  for (const p of P) await p.waitForSelector('[data-a=bstart]');
  is('下一盤只有未用過的彩蛋', await Promise.all(P.map((p) => p.locator('.egr').count())), [0, 1, 0]);
  for (const p of P) is('沒有左右捲動', (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
});
