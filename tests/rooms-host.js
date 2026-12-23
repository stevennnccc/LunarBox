// 房間管理：開房的人移除離線的人，帳目和遊戲都要繼續對
require('./room-server')(8806, async ({ party, go, is, phone, ROOT }) => {
  const {
    code,
    L: [A, B, C],
  } = await party(['阿晴', '阿樂', '阿康'], { reducedMotion: 'reduce' });
  const idOf = (n) => A.evaluate((n) => NET.room.people.find((p) => p.name === n)?.id, n),
    tx = (p, from, to, v) =>
      p.evaluate(
        ([a, b, v]) => {
          const id = (n) => NET.room.people.find((p) => p.name === n).id;
          send({ k: 'tx', f: [id(a)], t: id(b), v });
        },
        [from, to, v],
      ),
    totals = (p) => p.evaluate(() => withRoom(() => Object.fromEntries(S.names.map((n, i) => [n, tots()[i]])))),
    kick = async (p, n) => {
      await go(p, 'players');
      const b = p.locator(`[data-a=del][aria-label="移除 ${n}"]`);
      await b.click();
      is(`移除${n}要按兩次`, await b.textContent(), '再按一次');
      await b.click();
      await p.waitForFunction((n) => !RoomRules.members(NET.room).some((x) => x.name === n), n);
    },
    room = (p) => p.evaluate(() => NET.room);
  const c = await idOf('阿康');
  // 阿康有麻將帳、在賭枱做莊、又正在玩行大運
  await tx(A, '阿康', '阿晴', 100);
  await tx(B, '阿樂', '阿康', 30);
  await C.waitForFunction(() => NET.room.tx.length === 2);
  for (const p of [C, A, B]) {
    await p.evaluate(() => send({ k: 'buyin', v: 1000 }));
    await p.waitForFunction(() => NET.me in (NET.room.tb?.buy || {}));
  }
  await C.evaluate(() => send({ k: 'try', g: 'dice', n: 1, skip: 1 }));
  await B.waitForFunction(() => NET.room.tb.dice.open);
  await B.evaluate(() => send({ k: 'bet', g: 'dice', n: 1, b: { big: 50 } }));
  await C.waitForFunction(() => Object.keys(NET.room.tb.dice.b).length);
  await C.evaluate(() => send({ k: 'roll', g: 'dice', n: 1 }));
  await A.waitForFunction(() => NET.room.tb.dice.last);
  const chips = (await room(A)).tb.chips[c];
  is('賭枱已經有輸贏', chips !== 1000);
  for (const p of [A, B, C]) await go(p, 'board');
  await A.click('[data-a=bstart]');
  for (const p of [A, B, C]) await p.waitForSelector('.crd.deal');
  await go(B, 'players');
  is('其他人沒有移除掣', await B.locator('[data-a=del]').count(), 0);
  is('寫明找誰移除', (await B.textContent('#app')).includes('請找阿晴'));
  await B.evaluate((who) => send({ k: 'rm', who }), c);
  await B.waitForFunction(() => !pending().length);
  is('伺服器也不准其他人移除', (await room(B)).people.length, 3);
  await go(B, 'board');
  // 由阿康行到一半時離線：最容易卡住的情況
  for (let i = 0; i < 200 && !(await C.evaluate(() => S.board.turn === 0 && S.board.ph === 'roll' && !S.board.egg)); i++) {
    for (const p of [A, B, C])
      await p.evaluate(() => {
        if (
          BD.on &&
          !anim &&
          !BD.fly &&
          !BD.ask &&
          bdWho() === 0 &&
          !(S.board.turn === 0 && S.board.ph === 'roll' && S.names[0] === '阿康')
        )
          bdAuto(0);
      });
    await A.waitForTimeout(60);
  }
  is('輪到阿康', await C.evaluate(() => S.board.turn === 0 && S.board.ph), 'roll');
  is('阿康有舖', await A.evaluate(() => Object.values(NET.room.bd.st.own).some((o) => NET.room.bd.st.ids[o[0]] === NET.room.people[2].id)));
  await C.context().setOffline(true);
  await C.evaluate(() => ws.close());
  await A.waitForFunction(() => NET.online.length === 2);
  await kick(A, '阿康');
  let r = await room(A);
  is('麻將帳和本金保留', [r.tx.filter((x) => !x.x).length, r.tb.buy[c], r.tb.chips[c]], [2, 1000, chips]);
  is('莊家換成在線的人', r.tb.bank !== c && r.tb.bank in r.tb.buy);
  is('舖位放回市場', Object.values(r.bd.st.own).filter((o) => r.bd.st.ids[o[0]] === c).length, 0);
  is('總數不變', await totals(A), { 阿晴: 100, 阿樂: -30, '阿康（已離開）': -70 });
  await A.screenshot({ path: 'rh_players.png', fullPage: true });
  await go(A, 'mahjong');
  is('不可以再選已離開的人', (await A.locator('.who button').allTextContents()).join().includes('阿康'), false);
  await go(A, 'settle');
  is('結算仍然有他', (await A.textContent('#app')).includes('阿康（已離開）'));
  await A.screenshot({ path: 'rh_settle.png', fullPage: true });
  await go(A, 'dice');
  await A.waitForSelector('.dock');
  await A.screenshot({ path: 'rh_dice.png', fullPage: true });
  // 棋局自己轉到下一位，然後兩個人玩到完場
  await go(A, 'board');
  await A.waitForFunction((c) => NET.room.bd.st.ids[NET.room.bd.st.turn] !== c, c, { timeout: 15000 });
  is('棋局沒有停住，已轉到下一位', true);
  await A.waitForTimeout(200);
  await A.screenshot({ path: 'rh_board.png', fullPage: true });
  // 縮短到 6 輪。另一部手機可能剛好快一步，所以要確認伺服器收到
  for (let k = 0; k < 20 && (await room(A)).bd.st.max !== 6; k++) {
    await A.evaluate(() => {
      S.board.max = 6;
      draw();
    });
    await A.waitForTimeout(300);
  }
  let was = 0;
  const auto = () => {
    window.auto = setInterval(() => {
      if (anim || busy || !BD.on || BD.fly || BD.ask || S.board.ph === 'over') return;
      document.querySelector('dialog')?.close();
      if (seeOn(S.board) && !S.board.seen.rd[0]) {
        S.board.seen.rd[0] = 1; // 不等，當作看完
        return bdSync();
      }
      if (seeWait()) return;
      if (/^(cas|race)$/.test(S.board.ph)) {
        /* 大家都不下注，倒數完就開 */
      } else if (S.board.ph === 'bill' ? S.board.turn === 0 : bdWho() === 0) bdAuto(0);
      const bets = S.board.cas || S.board.race;
      if (/^(cas|race)$/.test(S.board.ph) && !bets.rd[0]) {
        bets.rd[0] = 1; // 這局不下注
        bdSync();
      }
      if (S.board.ph === 'auc') document.querySelector('[data-a=nobid]')?.click();
      // 娛樂場和馬場要等齊人，否則每次等 30 秒
      if (['cas', 'race'].includes(S.board.ph) && !(S.board.cas || S.board.race).rd[0]) document.querySelector('[data-a=croll]')?.click();
    }, 25);
  };
  for (const p of [A, B]) await p.evaluate(auto);
  for (const t0 = Date.now(); Date.now() - t0 < 75000;) {
    const s = (await room(A)).bd.st;
    if (s.ids[s.turn] === c || Object.values(s.own).some((o) => s.ids[o[0]] === c) || s.cash[s.ids.indexOf(c)]) {
      was++;
      console.log('仍然有他', s.ph, s.ids[s.turn] === c, JSON.stringify(s.own), s.cash);
    }
    if (s.ph === 'over') break;
    await A.waitForTimeout(100);
  }
  for (const p of [A, B]) await p.evaluate(() => clearInterval(window.auto));
  is('之後沒有再輪到他，也沒有錢和舖位', was, 0);
  const end = (await room(A)).bd.st;
  is('可以玩到完場', end.ph === 'over' || [end.ph, end.round, end.turn, end.egg, end.bill, end.auc], true);
  await A.waitForTimeout(300);
  await A.screenshot({ path: 'rh_over.png', fullPage: true });
  // 阿康回來：先見到說明，用原名再加入就接回舊帳
  await C.context().setOffline(false);
  await C.waitForSelector('[role=alert]');
  is('被移除的人見到說明', (await C.textContent('[role=alert]')).includes('移出這個房間'));
  await C.screenshot({ path: 'rh_kicked.png', fullPage: true });
  await C.fill('#jn', '阿康');
  await C.click('[data-a=enter]');
  await C.waitForFunction(() => inRoom());
  is('接回同一個人', await C.evaluate(() => NET.me), c);
  is('帳目一樣', await totals(C), { 阿康: -70, 阿晴: 100, 阿樂: -30 });
  // 完場後開新一盤，移除到只剩一人就完場
  await go(C, 'board');
  await C.click('[data-a=again]');
  await C.waitForSelector('[data-a=bstart]');
  await C.click('[data-a=bstart]');
  await A.waitForFunction(() => NET.room.bd.st?.ph === 'deal');
  is('可以再一齊玩', (await room(A)).bd.st.ids.length, 3);
  // 開房的人離線，由下一位代管
  await A.context().setOffline(true);
  await A.evaluate(() => ws.close());
  await go(B, 'players');
  await B.waitForSelector('[data-a=del]');
  is('代管的人有說明', (await B.textContent('#app')).includes('由你代為管理'));
  await kick(B, '阿晴');
  await kick(B, '阿康');
  is('只剩一個人，這盤完場', (await room(B)).bd.st.ph, 'over');
  // 在線的人被移除，即時退回加入頁
  await C.waitForSelector('[role=alert]');
  is('在線的人即時退回加入頁', await C.evaluate(() => cur() === 'join' && !inRoom()));
  await B.evaluate(() => (location.hash = 'board'));
  await B.waitForSelector('.card [data-a=again]');
  is(
    '總數仍然平衡',
    Object.values(await totals(B)).reduce((a, x) => a + x, 0),
    0,
  );
  // 清空房間：只有開房的人可以，先列明會清走什麼
  await C.fill('#jn', '阿康');
  await C.click('[data-a=enter]');
  await C.waitForFunction(() => inRoom());
  await C.evaluate(() => send({ k: 'reset' }));
  await C.waitForFunction(() => !pending().length);
  is('其他人不能清空', (await room(B)).tx.length, 2);
  await go(C, 'players');
  is('其他人沒有清空掣', await C.locator('[data-a=wipeask]').count(), 0);
  await A.context().setOffline(false);
  await A.waitForSelector('[role=alert]');
  await A.fill('#jn', '阿晴');
  await A.click('[data-a=enter]');
  await A.waitForFunction(() => inRoom());
  is('開房的人回來仍然是開房的人', await A.evaluate(() => RoomRules.boss(NET.room, NET.online) === NET.me));
  await go(A, 'players');
  await A.click('[data-a=wipeask]');
  const t = await A.textContent('#wipe');
  is(
    '列明會清走什麼',
    ['麻將紀錄：2 項', '3 人的本金', '行大運', '阿康'].every((x) => t.includes(x)),
  );
  await A.screenshot({ path: 'rh_wipe.png' });
  await A.click('#wipe [data-v=x]');
  is('取消就沒有清', (await room(A)).tx.length, 2);
  await A.click('[data-a=wipeask]');
  await A.click('#wipe [data-v=y]');
  await B.waitForFunction(() => !inRoom());
  is('其他人見到說明', (await B.textContent('[role=alert]')).includes('清空了這個房間'));
  await A.waitForFunction(() => !pending().length);
  const r2 = await room(A);
  is('全部清走，房號不變', [r2.people.map((p) => p.name), r2.tx, r2.tb || 0, r2.bd.st, r2.code], [['阿晴'], [], 0, null, code]);
  await A.screenshot({ path: 'rh_wiped.png', fullPage: true });
  await B.fill('#jn', '阿樂');
  await B.click('[data-a=enter]');
  await B.waitForFunction(() => inRoom());
  is('再加入由零開始', await totals(B), { 阿樂: 0, 阿晴: 0 });
  // 清空後賭枱第一局的結果照樣顯示
  for (const p of [A, B]) {
    await p.evaluate(() => send({ k: 'buyin', v: 500 }));
    await p.waitForFunction(() => NET.me in (NET.room.tb?.buy || {}));
    await go(p, 'dice');
  }
  await A.click('[data-a=free]');
  await B.click('[data-a=put][data-i=big]:not([disabled])');
  await A.click('[data-a=roll]:not([disabled])');
  await B.waitForSelector('.rslt');
  is('清空後第一局照常', true);
  // 自選房號
  const D = await phone();
  await D.goto(ROOT + '/');
  await D.click('[data-a=jnew]');
  await D.fill('#jn', '新人');
  await D.fill('#rc', '88');
  await D.click('[data-a=enter]');
  is('不夠六個數字有提示', (await D.textContent('[role=alert]')).includes('六個數字'));
  await D.fill('#rc', code);
  await D.click('[data-a=enter]');
  await D.waitForFunction(() => /已經有人用/.test(NET.err));
  is('有人用緊的房號不會入錯房', await D.evaluate(() => [NET.code, NET.me]), ['', 0]);
  is('原本的房間沒有變', (await room(A)).people.length, 2);
  await D.screenshot({ path: 'rh_code.png', fullPage: true });
  await D.fill('#rc', '888888');
  await D.click('[data-a=enter]');
  await D.waitForSelector('.qrs img');
  is('用自選房號開到房', (await D.textContent('.code')).trim(), '888888');
  await D.click('[data-a=leave]');
  await D.click('[data-a=leave]');
  await D.waitForSelector('[data-a=jback][data-i="888888"]');
  await D.screenshot({ path: 'rh_recent.png', fullPage: true });
  await D.click('[data-a=jback]');
  await D.waitForSelector('.qrs img');
  is('一按返回最近的房間', await D.evaluate(() => look().people[0].name), '新人');
  // 未加入的人見不到在線的人叫什麼名
  const X = await phone();
  await X.goto(ROOT + '/?r=888888');
  await X.waitForSelector('#jn');
  is('未加入的人見不到在線的名字', (await X.textContent('#app')).includes('新人'), false);
});
