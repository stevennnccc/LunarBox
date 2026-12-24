// 行大運的娛樂場和馬場：等大家在自己的手機下注，有倒數。三部模擬手機在真人房間
require('./room-server')(8833, async ({ party, go, is }) => {
  const { L: P } = await party(['阿晴', '阿樂', '阿詩'], { viewport: { width: 390, height: 664 } });
  for (const p of P) await go(p, 'board');
  await P[0].waitForSelector('[data-a=bstart]');
  await P[0].click('[data-a=deal]').catch(() => {});
  await P[0].click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  const seat = async () => {
    const t = await Promise.all(P.map((p) => p.evaluate(() => S.board.turn === 0)));
    return P[t.indexOf(true)];
  };
  const same = async () => {
    for (let i = 0; i < 60; i++) {
      const L = await Promise.all(P.map((p) => p.evaluate(() => (BD.fly || anim ? Math.random() : JSON.stringify(bdOut())))));
      if (new Set(L).size === 1) return true;
      await P[0].waitForTimeout(100);
    }
    return false;
  };
  await (await seat()).click('.crd [data-a=news]');
  await same();
  // 由輪到的人停在娛樂場或馬場
  const start = async (ph, x = {}) => {
    const T = await seat();
    await T.waitForFunction(() => !seeWait() && !BD.fly); // 剛好出大事就先看完
    await T.evaluate(
      ([ph, x]) => {
        Object.assign(
          S.board,
          { ph, cas: null, race: null, card: null, bill: null, land: null, pot: 0, cash: [2000, 2000, 2000], fx: '', again: 0 },
          { [ph]: { bt: [0, 0, 0], rd: [0, 0, 0], r: null } },
          x,
        );
        draw();
      },
      [ph, x],
    );
    await Promise.all(P.map((p) => p.waitForFunction((ph) => S.board.ph === ph && !BD.fly, ph)));
    return T;
  };
  const left = (p) => p.evaluate(() => Math.round(betLeft()));
  const put = (p, ...k) =>
    p.evaluate((k) => {
      for (const i of k) action('cface')({ i });
      draw();
    }, k);

  for (const ph of ['cas', 'race']) {
    const name = ph === 'cas' ? '娛樂場' : '馬場';
    /* ---------- 一齊下注 ---------- */
    let T = await start(ph, { sec: ph === 'race' ? 0 : 60 }); // 馬場這次用「不限時」，一樣要有倒數
    is(`${name}：全部手機都可以下注`, await Promise.all(P.map((p) => p.locator('[data-a=croll]').count())), [1, 1, 1]);
    const n = await Promise.all(P.map(left));
    is(`${name}：全部手機同一個倒數`, Math.max(...n) - Math.min(...n) <= 1 && n[0] > 25 && n[0] <= 30, true);
    await put(P[0], 1, 1);
    await P[0].click('[data-a=croll]');
    await P[1].waitForFunction(() => (S.board.cas || S.board.race).rd.filter(Boolean).length === 1);
    is(`${name}：其他人見到他落好注`, (await P[1].textContent('.dockb .byl')).includes('200'));
    // 還有人未決定：伺服器不肯開，直接要求也不行
    await T.waitForTimeout(1200);
    await T.evaluate(() => {
      window.got = [];
      if (window.hooked !== ws) ws.addEventListener('message', (e) => e.data[0] === '{' && window.got.push(JSON.parse(e.data).t));
      window.hooked = ws;
      ws.send(JSON.stringify({ t: 'bdr', base: BD.rev, auto: 0 }));
      ws.send(JSON.stringify({ t: 'bdr', base: BD.rev, auto: 1 }));
      const st = bdOut();
      st.ph += '2';
      st[st.cas ? 'cas' : 'race'].r = [0, 1, 2, 3];
      ws.send(JSON.stringify({ t: 'bd', base: BD.rev, st, auto: 0 }));
    });
    await T.waitForTimeout(500);
    is(
      `${name}：未齊人，要求提早開會被拒絕`,
      await T.evaluate(() => [window.got.filter((x) => x === 'bdno').length, window.got.includes('bdr'), window.got.includes('bdok')]),
      [3, false, false],
    );
    is(`${name}：仍然在等`, await P[2].evaluate(() => S.board.ph), ph);
    // 改注
    await P[0].click('[data-a=cedit]');
    await P[0].waitForSelector('[data-a=croll]');
    await P[1].waitForFunction(() => (S.board.cas || S.board.race).rd.every((x) => !x));
    await put(P[0], 2);
    await P[0].click('[data-a=croll]');
    await put(P[1], 0);
    await Promise.all([P[1].click('[data-a=croll]'), P[2].click('[data-a=croll]')]);
    await Promise.all(P.map((p) => p.waitForFunction((ph) => S.board.ph === ph + '2', ph, { timeout: 8000 })));
    is(`${name}：齊人就開，全部手機一樣`, await same());
    const out = await Promise.all(P.map((p) => p.evaluate(() => (S.board.cas || S.board.race).r.join())));
    is(`${name}：同一個結果`, new Set(out).size, 1);
    is(
      `${name}：改了的注計到`,
      await P[0].evaluate(() => (S.board.cas || S.board.race).bt[0].filter(Boolean)),
      ph === 'cas' ? [200, 100] : [200],
    );
    const txt = await P[1].textContent('.dockb');
    is(
      `${name}：文字寫明結果和沒有參加的人`,
      (ph === 'cas' ? /押 (魚|蝦|蟹|雞|葫蘆|金錢)/ : /跑第一/).test(txt) && txt.includes('今局冇參加'),
    );
    await P[0].screenshot({ path: `rbets_${ph}.png` });
    T = await seat();
    // 全部人看完、按「派彩，繼續」之後才派錢，而且只派一次
    const due = await T.evaluate(() => {
      const c = S.board.cas || S.board.race;
      return [S.board.cash.join(), S.board.cash.map((v, i) => v + c.w[i]).join()];
    });
    await T.click('[data-a=ccont]');
    await same();
    is(`${name}：派錢一次`, await T.evaluate(() => S.board.cash.join()), due[1]);

    /* ---------- 夠鐘、離線 ---------- */
    T = await start(ph);
    const X = P.find((p) => p !== T),
      Y = P.find((p) => p !== T && p !== X);
    // X 離線；T 擺了注但沒有按「落好注」；Y 什麼都沒有做
    await X.context().setOffline(true);
    await X.evaluate(() => ws?.close());
    await T.waitForFunction(() => S.names.some((_, j) => !bdLive(j)));
    await put(T, 1);
    const t0 = Date.now(),
      n0 = await left(T);
    await T.waitForFunction((ph) => S.board.ph === ph + '2', ph, { timeout: 40000 });
    const took = (Date.now() - t0) / 1000;
    is(`${name}：Y 未決定，等到夠鐘才開`, took > n0 - 3 && took < n0 + 4, true);
    is(`${name}：擺了注未確定，照樣計`, await T.evaluate(() => (S.board.cas || S.board.race).bt[0][1]), 100);
    is(`${name}：沒有下注當作不參加`, await Y.evaluate(() => (S.board.cas || S.board.race).bt[0]), 0);
    await X.context().setOffline(false);
    await X.waitForFunction(() => NET.st === 'on' && BD.on && ['cas2', 'race2', 'roll', 'news'].includes(S.board.ph), null, {
      timeout: 20000,
    });
    await T.click('[data-a=ccont]').catch(() => {});
    await same();

    // 有人離線，其他人決定了就開，不等他
    T = await start(ph);
    const Z = P.find((p) => p !== T);
    await Z.context().setOffline(true);
    await Z.evaluate(() => ws?.close());
    await T.waitForFunction(() => S.names.some((_, j) => !bdLive(j)));
    const t1 = Date.now();
    await Promise.all(P.filter((p) => p !== Z).map((p) => p.click('[data-a=croll]')));
    await T.waitForFunction((ph) => S.board.ph === ph + '2', ph, { timeout: 8000 });
    is(`${name}：不等離線的人`, Date.now() - t1 < 6000);
    await Z.context().setOffline(false);
    await Z.waitForFunction(() => NET.st === 'on', null, { timeout: 20000 });
    await T.click('[data-a=ccont]').catch(() => {});
    await same();
  }
});
