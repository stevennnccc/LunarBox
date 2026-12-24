// 行大運真人連線：三部模擬手機玩同一盤
require('./room-server')(8794, async ({ party, go, is, ROOT, phone }) => {
  const {
    L: [A, B, C],
    code,
  } = await party(['阿晴', '阿樂', '阿康'], { reducedMotion: 'reduce' });
  const P = [A, B, C],
    // 以伺服器的座位次序讀出局勢，三部手機應該一樣
    st = (p) => p.evaluate(() => JSON.stringify(bdOut())),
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
    late = [], // 中途加入的人，下一盤也會輪到他
    turnOf = async () => {
      // 可能輪到不在 P 的那個人（他沒有開手機），等系統代行
      for (let k = 0; k < 150; k++) {
        for (const p of [...P, ...late]) if (await p.evaluate(() => BD.on && !BD.spec && S.board.turn === 0)) return p;
        await P[0].waitForTimeout(200);
      }
    },
    // 由輪到的人設定一個局面，再同步
    set = async (o) => {
      const p = await turnOf();
      await p.waitForFunction(() => !seeWait() && !BD.fly); // 剛好出大事就先看完
      await p.evaluate((o) => {
        Object.assign(S.board, o);
        draw();
      }, o);
      await settled();
      return p;
    };
  for (const p of P) await go(p, 'board');
  // 系統隨機補的彩蛋會蓋住之後的卡，這裡不找：不告訴伺服器停在哪一格
  for (const p of P)
    await p.evaluate(() => {
      const out = bdOut;
      bdOut = () => {
        const b = out();
        delete b.at;
        return b;
      };
    });
  await B.waitForSelector('[data-a=bstart]');
  is('開局前沒有電腦', (await B.textContent('#app')).includes('阿明'), false);
  await B.click('[data-a=zoo][data-i="4"]');
  await A.waitForFunction(() => NET.room.people.some((p) => p.zoo === 4));
  await A.screenshot({ path: 'rb_lobby.png', fullPage: true });
  // B 選了大地圖，但由 A 開始，所以用 A 選的標準地圖
  await B.click('[data-a=big][data-i="1"]');
  await A.fill('#maxv', '7');
  is('輪數填錯，房間開始不到', await A.isDisabled('[data-a=bstart]'));
  await A.fill('#maxv', '10');
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  is('一個人開始，全部手機入局', await settled());
  is('用自己填的輪數', await B.evaluate(() => S.board.max), 10);
  is('自己揀的生肖有效', await B.evaluate(() => S.board.zoo[0]), 4);
  is('名單次序一樣而且自己排第一', await Promise.all(P.map((p) => p.evaluate(() => S.names[0]))), ['阿晴', '阿樂', '阿康']);
  is('每部手機顏色一樣', new Set(await Promise.all(P.map((p) => p.evaluate(() => COL[S.names.indexOf('阿樂')])))).size, 1);
  const cells = await Promise.all(P.map((p) => p.locator('.sq').count()));
  let T = await turnOf();
  await A.screenshot({ path: 'rb_deal.png' });
  is(
    '只有輪到的人可以開始',
    (await Promise.all(P.map((p) => p.locator('.crd [data-a=news]').count()))).reduce((a, b) => a + b),
    1,
  );
  await T.click('.crd [data-a=news]');
  await settled();
  // 不是自己的回合，不可以擲骰
  const O = P.find((p) => p !== T);
  is('未輪到沒有擲骰掣', await O.locator('[data-a=broll]').count(), 0);
  const r0 = await O.evaluate(() => BD.rev);
  await O.evaluate(() => action('broll')({}));
  await O.waitForTimeout(150);
  is('硬按也沒有效', await A.evaluate(() => NET.room.bd.rev), r0);
  await T.click('[data-a=broll]');
  await O.waitForFunction(() => S.board.mv?.k === 1);
  is('擲骰後局勢一致', await settled());
  await O.screenshot({ path: 'rb_other.png' });

  // 搶埋單：兩個人同時按，只有一個人贏，只扣一次
  T = await set({ ph: 'bill', bill: { v: 100, won: 0, s: 1, w: -1 }, cash: [1000, 1000, 1000], own: {}, jail: [0, 0, 0] });
  await Promise.all(P.map((p) => p.waitForSelector('[data-a=billme]:not([disabled])')));
  await T.screenshot({ path: 'rb_bill.png' });
  await Promise.all(P.map((p) => p.click('[data-a=billme]', { noWaitAfter: true, timeout: 2000 }).catch(() => {})));
  is('同時搶埋單後一致', await settled());
  const w = await Promise.all(P.map((p) => p.evaluate(() => bdPid(S.board.bill.w))));
  is('只有一個人搶贏', new Set(w).size, 1);
  is('輸了的人沒有扣錢', (await A.evaluate(() => S.board.cash.filter((x) => x === 1000).length)) >= 2);
  await T.click('[data-a=billok]');
  await settled();

  // 拍賣：同時出價不會漏，其他人放棄就成交
  T = await set({ ph: 'auc', auc: { c: 1, v: 40, by: -1, out: [0, 0, 0] }, cash: [1000, 1000, 1000], own: {} });
  await Promise.all(P.map((p) => p.waitForSelector('[data-a=bid]')));
  await T.screenshot({ path: 'rb_auc.png' });
  await Promise.all([A.click('[data-a=bid][data-i="50"]'), B.click('[data-a=bid][data-i="50"]')]);
  is('同時出價後一致', await settled());
  is('兩個出價都計算', await A.evaluate(() => S.board.auc.v), 140);
  for (let i = 0; i < 3; i++)
    for (const p of P)
      if (await p.evaluate(() => S.board.ph === 'auc' && S.board.auc.by !== 0 && !S.board.auc.out[0])) {
        await p.click('[data-a=nobid]');
        await settled();
      }
  is('成交', await A.evaluate(() => Object.keys(S.board.own)), ['1']);
  is('付了出價的金額', await A.evaluate(() => S.board.cash.slice().sort((a, b) => a - b)[0]), 860);

  // 交易：對方同意才成交
  T = await set({ ph: 'roll', own: { 1: [0, 0, 0], 3: [1, 0, 0] }, cash: [1000, 1000, 1000], jail: [0, 0, 0] });
  await T.click('[data-a=trade]');
  await T.locator('[data-a=tt]').first().click();
  await T.click('[data-a=tc][data-i="50"]');
  await T.click('[data-a=deal]');
  await settled();
  const J = P[(await Promise.all(P.map((p) => p.locator('[data-a=offer][data-i="1"]').count()))).indexOf(1)];
  is('只有對方可以答應', !!J && J !== T);
  await J.screenshot({ path: 'rb_offer.png' });
  await J.click('[data-a=offer][data-i="1"]');
  await settled();
  is('交易成交', await T.evaluate(() => [mine(0).length, S.board.cash[0]]), [2, 950]);

  // 馬場：各自下注，齊人自動開跑
  T = await set({ ph: 'race', race: { bt: [0, 0, 0], rd: [0, 0, 0], r: null } });
  for (const [i, p] of P.entries()) {
    await p.fill('#cv', '60');
    await p.click(`[data-a=cface][data-i="${i}"]`);
  }
  await Promise.all(P.map((p) => p.click('[data-a=croll]')));
  await Promise.all(P.map((p) => p.waitForFunction(() => S.board.ph === 'race2')));
  is('同時下注後一致', await settled());
  is('齊人自動開跑', await A.evaluate(() => S.board.ph), 'race2');
  is(
    '輸贏金額正確',
    await A.evaluate(() =>
      S.board.race.w
        .slice()
        .sort((a, b) => a - b)
        .every((x, i) => (i < 2 ? x === -60 : x === -60 || x === 180)),
    ),
  );
  await T.screenshot({ path: 'rb_race.png' });
  await T.click('[data-a=ccont]');
  await settled();

  // 斷線：其他人見到離線，倒數後代行；回來是同一個人、同一局勢
  T = await set({ ph: 'roll' });
  const other = P.find((p) => p !== T);
  await T.context().setOffline(true);
  await T.evaluate(() => ws?.close());
  await other.waitForFunction(() => !bdLive(S.board.turn));
  await other.waitForTimeout(600);
  is('顯示離線和倒數', (await other.textContent('#tbar')).includes('離線'));
  await other.screenshot({ path: 'rb_away.png' });
  const before = await other.evaluate(() => BD.rev);
  // 未輪到的人也可以改聲音設定
  await other.click('header [data-a=sound]');
  await other.click('#snds [data-v=x]');
  await other.click('[data-a=hold]');
  await other.waitForFunction((r) => BD.rev > r, before);
  await other.evaluate(() => ((BD.t0 -= 60000), (BD.off -= 60000)));
  await other.waitForTimeout(900);
  is('按「等佢」就不會代行', await other.evaluate(() => S.board.mv.k), await other.evaluate(() => NET.room.bd.st.mv.k));
  await other.locator('#idle [data-a=hold]').click();
  await other.waitForTimeout(500);
  const k = await other.evaluate(() => S.board.mv.k);
  for (const p of P) if (p !== T) await p.evaluate(() => ((BD.t0 -= 60000), (BD.off -= 60000)));
  await other.waitForFunction((k) => S.board.mv.k > k, k);
  is('時間到就代行', true);
  await T.context().setOffline(false);
  await T.evaluate(() => connect());
  await T.waitForFunction(() => NET.st === 'on');
  is('重連後局勢一致', await settled());
  // 重新掃碼（重新載入）也回到同一盤
  await T.goto(`${ROOT}/?r=${code}#board`);
  await T.waitForFunction(() => BD.on);
  is('重新載入後仍是同一盤', await settled());

  // 之後才加入的人只可以旁觀
  const D = await phone();
  await D.goto(`${ROOT}/?r=${code}`);
  await D.fill('#jn', '阿遲');
  await D.click('[data-a=enter]');
  await D.waitForSelector('.qrs img');
  await go(D, 'board');
  await D.waitForFunction(() => BD.on && BD.spec);
  late.push(D);
  is('遲來的人旁觀', (await D.textContent('#app')).includes('你在觀戰'));
  await D.screenshot({ path: 'rb_spec.png' });

  // 隨機亂按（不按「改注」，否則每次都要等足 30 秒；改注由 rooms-bets 檢查），直到完場。每部手機的局勢都要一樣
  await A.evaluate(() => 1);
  for (const p of P)
    await p.evaluate(() => {
      const o = setTimeout;
      window.setTimeout = (f, t, ...x) => o(f, t > 100 && t < 3000 ? 8 : t, ...x);
      window.auto = setInterval(() => {
        if (anim || busy || !BD.on || BD.fly || S.board.ph === 'over') return;
        document.querySelector('dialog')?.close();
        if (seeOn(S.board) && !S.board.seen.rd[0]) {
          S.board.seen.rd[0] = 1; // 不等，當作看完
          return bdSync();
        }
        const L = [
          ...document.querySelectorAll(
            '.crd button:not([disabled]),.dockb button:not([disabled]):not([data-a=cell]):not([data-a=man]):not([data-a=item]):not([data-a=trade])',
          ),
        ].filter((b) => !['ev', 'cedit'].includes(b.dataset.a));
        if (L.length) L[(Math.random() * L.length) | 0].click();
      }, 25);
    });
  const t0 = Date.now();
  let bad = 0;
  while (Date.now() - t0 < 75000 && !(await A.evaluate(() => S.board.ph === 'over'))) {
    await A.waitForTimeout(250);
    if (await A.evaluate(() => S.board.cash.some((x) => x < 0 || !Number.isInteger(x)))) bad++;
  }
  is('現金沒有負數或小數', bad, 0);
  is('可以玩到完場', await A.evaluate(() => S.board.ph), 'over');
  for (const p of P) await p.evaluate(() => clearInterval(auto));
  is('完場時三部手機一致', await settled());
  await A.screenshot({ path: 'rb_over.png', fullPage: true });
  await go(A, 'home');
  await A.waitForTimeout(100);
  is('離開棋盤後，自己的資料還原', await A.evaluate(() => S.board === null && S.names.length === 4));
  await go(A, 'board');
  await A.waitForSelector('[data-a=again]');
  await A.locator('.card [data-a=again]').click();
  for (const p of P) await p.waitForSelector('[data-a=bstart]');
  is('再玩一盤回到開局前', true);
  // 大地圖：B 選，全部手機一樣
  is('開始的人選標準地圖，大家都是 40 格', cells.join(), '40,40,40');
  await B.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  is('B 開始大地圖，三部手機都是 48 格', (await Promise.all(P.map((p) => p.locator('.sq').count()))).join(), '48,48,48');
  is('大地圖局勢一致', await settled());
  T = await turnOf();
  await T.click('.crd [data-a=news]');
  await settled();
  const n = await A.evaluate(() => S.names.length); // 之前有人中途加入，所以不一定是三個人
  await set({ pos: Array(n).fill(13), own: {} });
  T = await turnOf();
  await T.click('[data-a=broll]');
  for (const p of P) await p.waitForFunction(() => !anim && S.board.mv && S.board.pos.some((c) => c !== 13));
  await settled();
  is('新的格也同步', new Set(await Promise.all(P.map((p) => p.evaluate(() => JSON.stringify(bdOut().pos))))).size, 1);
  await go(A, 'board');
  await A.locator('.foot [data-a=again]').click();
  await A.locator('.foot [data-a=again]').click(); // 中途結束要按兩次
  for (const p of P) await p.waitForSelector('[data-a=bstart]');
  for (const w of [360, 1440]) {
    await A.setViewportSize({ width: w, height: 860 });
    const o = await A.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (o > 0) is(`開局前 ${w} 沒有左右捲動`, o, 0);
  }
  await A.screenshot({ path: 'rb_desk.png', fullPage: true });
});
