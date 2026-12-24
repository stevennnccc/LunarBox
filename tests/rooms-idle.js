// 輪到自己但一直沒有動作：提早提醒一次，只提醒輪到的人。用真的時間等，不改時鐘
const fs = require('fs'),
  path = require('path');
const { IdleRules: R } = new Function(
  'addEventListener',
  'document',
  fs.readFileSync(path.join(__dirname, '../js/idle.js'), 'utf8') + ';return { IdleRules }',
)(() => {}, { addEventListener() {} });
require('./room-server')(8837, async ({ party, go, is }) => {
  is(
    '等多久：一半，最多 30 秒；不限時 20 秒',
    [15, 30, 60, 180, Infinity, 0].map((n) => R.wait(n)),
    [7.5, 15, 30, 30, 20, 20],
  );
  is('不限時也會提醒', [R.due(19, Infinity, Infinity), R.due(20, Infinity, Infinity)], [false, true]);
  is('最後五秒由倒數聲提醒，不重複', [R.due(15, 6, 30), R.due(25, 5, 30)], [true, false]);
  const {
      L: [A, B],
    } = await party(['阿晴', '阿樂'], { viewport: { width: 390, height: 844 } }),
    P = [A, B],
    hints = () => Promise.all(P.map((p) => p.evaluate(() => HINTS.length))),
    clear = () => Promise.all(P.map((p) => p.evaluate(() => (HINTS.length = 0))));
  // 60 毫秒的震動只有這個提醒用；記下那一刻閃着什麼
  for (const p of P)
    await p.evaluate(() => {
      window.HINTS = [];
      Object.defineProperty(navigator, 'vibrate', {
        value: (n) =>
          n === 60 &&
          HINTS.push(
            [...document.querySelectorAll('#app *')]
              .filter((e) => e.getAnimations().some((a) => !a.animationName && a.effect.getKeyframes().some((k) => k.filter)))
              .map((e) => (e.id ? '#' + e.id : '.' + [...e.classList].join('.'))),
          ),
      });
    });

  /* ---------- 大話骰，每人 15 秒 ---------- */
  for (const p of P) {
    await go(p, 'liar');
    await p.click('[data-a=lsit]');
  }
  await A.waitForSelector('[data-a=lgo]:not(:disabled)');
  await A.evaluate(() => send({ k: 'lr', t: NET.room.lr.t, a: 'limit', s: 15 }));
  await A.waitForFunction(() => NET.room.lr.s === 15);
  await A.click('[data-a=lgo]');
  for (const p of P) await p.waitForSelector('.lmy svg');
  const turn = async () => ((await A.evaluate(() => NET.room.lr.turn === NET.me)) ? 0 : 1);
  let i = await turn();
  await P[i].waitForTimeout(5000);
  is('大話骰：未到一半不提醒', await hints(), [0, 0]);
  await P[i].waitForFunction(() => HINTS.length, null, { timeout: 6000 });
  is('大話骰：閃「輪到你」和按鈕', await P[i].evaluate(() => [HINTS[0].some((x) => /me/.test(x)), HINTS[0].some((x) => /lgo/.test(x))]), [
    true,
    true,
  ]);
  await P[i].screenshot({ path: 'idle_liar.png' });
  await P[i].waitForTimeout(2500);
  is('大話骰：只提醒輪到的人，只提醒一次', await hints(), i ? [0, 1] : [1, 0]);
  await P[i].click('[data-a=lcall]');
  await clear();
  // 下一位揀着數目，不算沒有動作
  i = 1 - i;
  await P[i].waitForSelector('.ldk.my [data-a=lcall]:not(:disabled)');
  for (let k = 0; k < 3; k++) {
    await P[i].waitForTimeout(3000);
    await P[i].click(`[data-a=lf][data-i="${k + 3}"]`);
  }
  is('大話骰：正在揀就不提醒', await hints(), [0, 0]);

  /* ---------- 行大運，每回合 30 秒 ---------- */
  for (const p of P) {
    await go(p, 'board');
    await p.waitForSelector('[data-a=bstart]');
  }
  await A.click('[data-a=sec][data-i="30"]');
  await A.click('[data-a=bstart]');
  for (const p of P) await p.waitForSelector('.crd.deal');
  i = (await A.evaluate(() => S.board.turn === 0)) ? 0 : 1;
  await clear();
  await P[i].click('.crd [data-a=news]');
  await P[i].waitForSelector('[data-a=broll]');
  await P[i].waitForTimeout(12000);
  is('行大運：未到一半不提醒', await hints(), [0, 0]);
  await P[i].waitForFunction(() => HINTS.length, null, { timeout: 7000 });
  is('行大運：閃倒數和擲骰', await P[i].evaluate(() => [HINTS[0].includes('#ck'), HINTS[0].some((x) => /thw/.test(x))]), [true, true]);
  await P[i].screenshot({ path: 'idle_board.png' });
  await P[i].waitForTimeout(3000);
  is('行大運：只提醒輪到的人，只提醒一次', await hints(), i ? [0, 1] : [1, 0]);
});
