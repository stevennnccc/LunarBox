// 行大運真人房間：骰子由伺服器擲，擲了就不可以重來，斷線和搶快都不會換結果
require('./room-server')(8798, async ({ party, go, is }) => {
  const {
    L: [A, B, C],
  } = await party(['阿晴', '阿樂', '阿康'], { reducedMotion: 'reduce' });
  const P = [A, B, C],
    settled = async () => {
      for (let i = 0; i < 80; i++) {
        const s = await Promise.all(
          P.map((p) => p.evaluate(() => (anim || BD.fly || BD.ask || !BD.on ? 0 : BD.rev + JSON.stringify(bdOut())))),
        );
        if (s[0] && new Set(s).size === 1) return true;
        await A.waitForTimeout(80);
      }
      return false;
    },
    turnOf = async () => {
      for (const p of P) if (await p.evaluate(() => S.board.turn === 0)) return p;
    },
    set = async (o) => {
      // 賭局的結果要全部人看完，伺服器才讓棋局繼續；這裡逐部手機當作已經看完
      for (const p of P) {
        await p.evaluate(() => {
          if (!seeOn(S.board)) return;
          S.board.seen.rd[0] = 1;
          bdSync();
        });
        await settled();
      }
      const p = await turnOf();
      await p.evaluate((o) => {
        delete S.board.egg;
        Object.assign(S.board, { own: {}, items: [[], [], []], jail: [0, 0, 0], fx: '', again: 0, dbl: 0 }, o);
        draw();
      }, o);
      await settled();
      return p;
    },
    // 直接問伺服器，不經過畫面
    ask = (p) =>
      p.evaluate(
        () =>
          new Promise((ok) => {
            const h = (e) => {
              const m = JSON.parse(e.data);
              if (m.t !== 'bdr' && m.t !== 'bdno') return;
              ws.removeEventListener('message', h);
              ok(m.v || m.t);
            };
            ws.addEventListener('message', h);
            ws.send(JSON.stringify({ t: 'bdr', base: BD.rev }));
          }),
      );
  for (const p of P) await go(p, 'board');
  await A.waitForSelector('[data-a=bstart]');
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  await settled();
  is('未到擲骰時，伺服器不會擲', await ask(await turnOf()), 'bdno');
  let T = await set({ ph: 'roll', pos: [0, 0, 0] });
  const O = P.find((p) => p !== T);
  const v = await ask(T);
  is('伺服器擲兩粒骰', v.length === 2 && v.every((x) => x >= 1 && x <= 6));
  is('再問都是同一個結果', [await ask(T), await ask(O)], [v, v]);
  // 知道結果之後，不可以改骰、不可以當沒擲過
  const rev = await T.evaluate(() => BD.rev);
  for (const fake of [{ mv: { k: 99, i: 0, d: v.map((x) => (x % 6) + 1), path: [], from: 0 } }, { cash: [9, 9, 9] }]) {
    await T.evaluate((f) => bdPost({ ...JSON.parse(BD.last), ...f }), fake);
    await T.waitForTimeout(200);
  }
  is('改骰子或者當沒擲過都不接受', await T.evaluate(() => [BD.rev, NET.room.bd.rev]), [rev, rev]);
  await O.evaluate(() => {
    action('hold')({});
    draw();
  });
  await O.waitForTimeout(300);
  await T.click('[data-a=broll]');
  await T.waitForFunction(() => !anim && !BD.ask && !BD.fly && S.board.mv);
  is('按擲骰得到的就是伺服器那個結果', await T.evaluate(() => S.board.mv.d), v);
  is('全部手機一樣', await settled());
  is('全部手機的骰子一樣', await Promise.all(P.map((p) => p.evaluate(() => S.board.mv.d.join()))), Array(3).fill(v.join()));

  // 問了之後斷線：重連後補回，只擲一次
  T = await set({ ph: 'roll', pos: [0, 0, 0] });
  await T.waitForFunction(() => NET.st === 'on' && ws); // 電腦忙的時候可能剛好在重連，要先連好才測試斷線
  const k0 = await T.evaluate(() => S.board.mv.k);
  await T.evaluate(() => {
    action('broll')({});
    ws.close();
  });
  await T.waitForFunction((k) => S.board.mv.k === k + 1 && !anim && !BD.ask && !BD.fly, k0, { timeout: 15000 });
  is('擲骰時斷線會補回，只擲一次', [await settled(), await T.evaluate(() => S.board.mv.k)], [true, k0 + 1]);

  // 同一刻有人按暫停：不會播了一個結果又要重擲
  for (let i = 0; i < 6; i++) {
    T = await set({ ph: 'roll', pos: [0, 0, 0] });
    const X = P.find((p) => p !== T),
      k = await T.evaluate(() => S.board.mv.k);
    await Promise.all([
      X.evaluate(() => {
        action('hold')({});
        draw();
      }),
      T.evaluate(() => {
        window.saw = [];
        const f = showRoll;
        window.unhook = () => (showRoll = f);
        showRoll = (d, ...a) => (saw.push(d.join()), f(d, ...a));
        action('broll')({});
      }),
    ]);
    await T.waitForFunction((k) => S.board.mv.k > k && !anim && !BD.ask && !BD.fly, k);
    const ok = await settled(),
      r = await T.evaluate(() => (unhook(), [saw, S.board.mv.d.join(), S.board.mv.k]));
    if (!ok || r[0].length !== 1 || r[0][0] !== r[1] || r[2] !== k + 1) is('搶快時結果一致', [ok, r, k], '');
  }
  is('同時有其他動作，擲骰仍然只有一個結果', true);

  // 娛樂場和馬場：全部人落完注才擲，賠付和結果對得上
  for (const [f, ph] of [
    ['cas', 'cas'],
    ['race', 'race'],
  ])
    for (let i = 0; i < 6; i++) {
      T = await set({
        ph,
        cas: null,
        race: null,
        hold: 0,
        cash: [2000, 2000, 2000],
        [f]: { bt: [0, 0, 0], rd: [0, 0, 0], r: null },
      });
      await Promise.all(
        P.map((p, j) =>
          p.evaluate(
            ([f, j]) => {
              S.board[f].my = S.board[f].my.map((_, k) => (k === j ? 100 * (j + 1) : 0));
              if (!action('croll')({})) draw();
            },
            [f, j],
          ),
        ),
      );
      await Promise.all(P.map((p) => p.waitForFunction((ph) => S.board.ph === ph + '2', ph)));
      const ok = await settled(),
        out = await Promise.all(
          P.map((p, j) =>
            p.evaluate(
              ([f, j]) => {
                const c = S.board[f],
                  hit = f === 'cas' ? c.r.filter((x) => x === j).length || -1 : c.r[0] === j ? 3 : -1;
                return c.bt[0][j] === 100 * (j + 1) && c.w[0] === hit * 100 * (j + 1) && S.board.cash[0] === 2000; // 看完結果才派錢
              },
              [f, j],
            ),
          ),
        );
      if (!ok || out.includes(false)) is(f + ' 同時下注', [ok, out], '');
    }
  is('三個人同時下注，全部都計到，賠付正確', true);
});
