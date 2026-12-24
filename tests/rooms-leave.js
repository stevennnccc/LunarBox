// 自己按「離開房間」：其他人的名單即時少一個人，遊戲不停住。關網頁和斷線才是「離線」
require('./room-server')(8851, async ({ party, go, is }) => {
  const {
    code,
    L: [A, B, C, D],
  } = await party(['阿晴', '阿樂', '阿康', '阿文'], { reducedMotion: 'reduce' });
  const room = (p) => p.evaluate(() => NET.room),
    idOf = (n) => A.evaluate((n) => NET.room.people.find((p) => p.name === n)?.id, n),
    // 首頁見到的名單
    list = async (p) => {
      await go(p, 'home');
      await p.waitForSelector('.qrs img');
      return p.locator('.ps > div > span:has(small)').evaluateAll((L) => L.map((x) => x.innerText.replace(/（你）|\s/g, '')).sort());
    },
    leave = async (p) => {
      await go(p, 'home');
      await p.waitForSelector('[data-a=leave]');
      await p.click('[data-a=leave]');
      // 自己還有錢未付或未收，會先問一次
      if (await p.locator('#duep').count()) await p.click('#duep [data-v=leave]');
      else await p.click('[data-a=leave]');
    },
    count = (p, n) => p.waitForFunction((n) => NET.room && RoomRules.members(NET.room).length === n, n),
    back = async (p) => {
      await go(p, 'home');
      await p.click(`[data-a=jback][data-i="${code}"]`);
      await p.waitForFunction(() => inRoom());
    };
  // 沒有紀錄的人離開：整個人消失
  await leave(D);
  for (const p of [A, B, C]) await count(p, 3);
  is('離開的人即時不在名單', await list(A), ['阿康在線', '阿晴在線', '阿樂在線'].sort());
  is('人數減少', (await A.textContent('#app')).includes('房裡有 3 人'));
  is('他自己見到已離開', (await D.evaluate(() => [NET.code, NET.me, byes().length])).join(), ',0,0');
  await A.screenshot({ path: 'rl_home.png', fullPage: true });
  await back(D);
  is('一按就用原名回來', (await list(D)).includes('阿文在線'));
  await count(A, 4);

  // 斷線和關網頁：仍然是「離線」
  await D.context().setOffline(true);
  await D.evaluate(() => ws.close());
  await A.waitForFunction(() => NET.online.length === 3);
  is('斷線的人仍然在名單，寫離線', (await list(A)).includes('阿文離線'));
  // 沒有網絡時按離開：連線後才通知
  await leave(D);
  is('未連線都可以離開', await D.evaluate(() => [inRoom(), byes().length]), [false, 1]);
  is('其他人暫時見到離線', (await room(A)).people.length, 4);
  await D.context().setOffline(false);
  await A.waitForFunction(() => RoomRules.members(NET.room).length === 3, null, { timeout: 20000 });
  is('有網絡後自動通知其他人', true);
  await back(D);
  await count(A, 4);

  // 四個人坐低打麻將，有帳，賭枱由阿康做莊，行大運輪到阿康
  const [a, b, c, d] = await Promise.all(['阿晴', '阿樂', '阿康', '阿文'].map(idOf));
  await A.evaluate(
    ([a, b, c, d]) => {
      [a, b, c, d].forEach((who, i) => send({ k: 'mj', a: 'sit', who, i, at: null }));
    },
    [a, b, c, d],
  );
  await A.waitForFunction(() => !NET.room.mj?.p.includes(null) && !pending().length);
  await A.evaluate(() => send({ k: 'mj', a: 'start', how: 'pick', d: 2, h: NET.room.mj.h }));
  await A.waitForFunction(() => NET.room.mj.on);
  await A.evaluate(([a, c]) => send({ k: 'tx', f: [c], t: a, v: 100 }), [a, c]);
  for (const p of [C, A, B]) {
    await p.evaluate(() => send({ k: 'buyin', v: 1000 }));
    await p.waitForFunction(() => NET.me in (NET.room.tb?.buy || {}));
  }
  await C.evaluate(() => send({ k: 'try', g: 'dice', n: 1, skip: 1 }));
  await B.waitForFunction(() => NET.room.tb.dice.open);
  await B.evaluate(() => send({ k: 'bet', g: 'dice', n: 1, b: { big: 50 } }));
  await A.waitForFunction(() => Object.keys(NET.room.tb.dice.b).length);
  const P = [A, B, C, D];
  for (const p of P) await go(p, 'board');
  await A.click('[data-a=bstart]');
  for (let i = 0; i < 250 && !(await C.evaluate(() => BD.on && S.board.turn === 0 && S.board.ph === 'roll' && !S.board.egg)); i++) {
    for (const p of P)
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
  await leave(C);
  for (const p of [A, B, D]) await count(p, 3);
  let r = await room(A);
  is('有帳的人保留紀錄，標明已離開', [r.people.find((p) => p.id === c).out, r.tx.length], [1, 1]);
  is('賭枱換了莊家，注已取消', [r.tb.bank !== c, Object.keys(r.tb.dice.b).length], [true, 0]);
  await A.waitForFunction((c) => NET.room.bd.st.ids[NET.room.bd.st.turn] !== c, c, { timeout: 15000 });
  is('行大運轉到下一位', (await room(A)).bd.st.ph !== 'over');
  is('首頁名單沒有他', (await list(A)).join().includes('阿康'), false);
  await go(A, 'settle');
  is('結算寫明已離開', (await A.textContent('#app')).includes('阿康（已離開）'));
  // 麻將照樣記帳，空了的位可以換人
  await go(A, 'mahjong');
  await A.locator('.who button', { hasText: '阿樂' }).click();
  await A.fill('#amt', '50');
  await A.click('#give');
  await B.waitForFunction(() => NET.room.tx.length === 2);
  is('麻將照樣記帳', (await room(B)).mj.n, 2);
  await A.screenshot({ path: 'rl_mahjong.png', fullPage: true });
  // 賭枱可以繼續
  const bank = (await room(A)).tb.bank === a ? A : B,
    other = bank === A ? B : A;
  await bank.evaluate(() => send({ k: 'try', g: 'dice', n: 1, skip: 1 }));
  await other.waitForFunction(() => NET.room.tb.dice.open);
  await other.evaluate(() => send({ k: 'bet', g: 'dice', n: 1, b: { small: 10 } }));
  await bank.waitForFunction(() => Object.keys(NET.room.tb.dice.b).length);
  await bank.evaluate(() => send({ k: 'roll', g: 'dice', n: 1 }));
  await other.waitForFunction(() => NET.room.tb.dice.last);
  is('賭枱可以繼續開骰', true);
  await back(C);
  is('回來是同一個人，帳目接回', await C.evaluate(() => [NET.me, withRoom(() => tots()[0])]), [c, -100]);
  await count(A, 4);

  // 開房的人離開：由下一位接手，他回來仍然是開房的人
  await leave(A);
  for (const p of [B, C, D]) await count(p, 3);
  await go(B, 'players');
  await B.waitForSelector('[data-a=del]');
  is('下一位可以管理房間', await B.locator('[data-a=del]').count(), 2);
  await B.screenshot({ path: 'rl_players.png', fullPage: true });
  await back(A);
  is('開房的人回來仍然是開房的人', await A.evaluate(() => RoomRules.boss(NET.room, NET.online) === NET.me && NET.me === 1));

  // 直接關網頁
  await D.close();
  await A.waitForFunction(() => NET.online.length === 3);
  await go(A, 'home');
  is('關網頁的人寫離線', (await list(A)).includes('阿文離線'));
  // 全部人離開，房間仍然可以回來
  await leave(C);
  await leave(B);
  await A.waitForFunction(() => NET.online.length === 1);
  is(
    '行大運剩下離線的人和自己，沒有停在已離開的人',
    await A.evaluate(() => {
      const s = NET.room.bd.st;
      return s.ph === 'over' || !s.quit.includes(s.ids[s.turn]) || s.ph === 'land';
    }),
  );
  await leave(A);
  await A.waitForFunction(() => !byes().length);
  await back(A);
  is('只有自己都可以回來', await A.evaluate(() => NET.me), 1);
});
