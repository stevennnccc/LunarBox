// 房號：隨機四位數，自選四位或六位，亂試太多次會被擋，但房裡的人不受影響
require('./room-server')(8861, async ({ ROOT, phone, party, go, is }) => {
  const {
    code,
    L: [A, B],
  } = await party(['阿晴', '阿樂']);
  is('隨機房號是四位數', /^[1-9]\d{3}$/.test(code));
  // 直接連一個房號，看伺服器怎樣回答
  const knock = (p, c, key = 'x'.repeat(40)) =>
    p.evaluate(
      ([c, key]) =>
        new Promise((ok) => {
          const w = new WebSocket(`ws://${location.host}/api/rooms/${c}/ws`);
          w.onopen = () => w.send(JSON.stringify({ t: 'hello', key }));
          w.onmessage = (e) => {
            ok(JSON.parse(e.data).t);
            w.close();
          };
          w.onerror = () => ok('error');
        }),
      [c, key],
    );
  const make = (c) =>
    A.evaluate(
      (c) =>
        fetch('/api/rooms', { method: 'POST', body: JSON.stringify({ code: c }) }).then(async (r) => [
          r.status,
          (await r.json()).code || '',
        ]),
      c,
    );
  is('有人用的房號不會覆蓋', await make(code), [409, '']);
  is('可以自選六位數', await make('406888'), [200, '406888']);
  is('不可以開五位數', (await make('12345'))[0], 400);
  is('自選的六位數找得到', await knock(A, '406888'), 'guest');
  is('奇怪的房號不收', (await make(['8888']))[0] !== 500);
  is('六位數照樣找', await knock(A, '406999'), 'gone');
  is('五位數不收', await knock(A, '12345'), 'error');
  is('未加入的人找到房間', await knock(A, code), 'guest');
  // 輸入框：打四個數字就找，打六個數字不會停在頭四個
  const C = await phone();
  await C.goto(ROOT + '/');
  await C.click('[data-a=jold]');
  await C.locator('#jc').pressSequentially(code + '99', { delay: 60 });
  await C.waitForSelector('[role=alert]');
  is('六位數不會誤入頭四位的房間', (await C.textContent('[role=alert]')).includes(code + '99'));
  await C.fill('#jc', code);
  await C.waitForSelector('#jn');
  is('四位數自動找到房間', await C.evaluate(() => NET.code), code);
  await C.screenshot({ path: 'rc_join.png', fullPage: true });
  // 亂試
  let last = '';
  for (let i = 0; i < 25 && last !== 'slow'; i++) last = await knock(A, String(100000 + i));
  is('試錯太多次就擋住', last, 'slow');
  is('擋住之後，有沒有房間都是同一個答案', [await knock(A, code), await knock(A, '100099')], ['slow', 'slow']);
  is('擋住之後不可以開房', (await make('5151'))[0], 429);
  await B.reload();
  await B.waitForFunction(() => inRoom() && NET.st === 'on');
  is('房裡的人照常重連', true);
  await A.evaluate(() => send({ k: 'tx', f: [1], t: 2, v: 10 }));
  await B.waitForFunction(() => NET.room.tx.length === 1);
  is('照常記帳', true);
  const D = await phone();
  await D.goto(ROOT + '/?r=' + code);
  await D.waitForSelector('[role=alert]');
  is('被擋的人見到說明', (await D.textContent('[role=alert]')).includes('等十分鐘'));
  await D.screenshot({ path: 'rc_slow.png', fullPage: true });
  await go(D, 'home');
  await D.click('[data-a=jnew]');
  await D.screenshot({ path: 'rc_new.png', fullPage: true });
});
