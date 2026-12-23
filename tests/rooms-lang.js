// 同一盤行大運：一部手機用粵語，一部用國語，局勢一樣、名字不變
require('./room-server')(8803, async ({ party, go, is }) => {
  const {
    L: [A, B],
  } = await party(['阿晴', '阿樂'], { reducedMotion: 'reduce' });
  await B.click('.lgs [data-i=cmn]');
  is('首頁有轉', [await A.innerText('[data-a=intro]'), await B.innerText('[data-a=intro]')], ['點玩？', '怎麼玩？']);
  for (const p of [A, B]) await go(p, 'board');
  is('開局前', [await A.innerText('.card h2 >> nth=0'), await B.innerText('.card h2 >> nth=0')], ['邊個一齊玩？', '誰一起玩？']);
  await B.click('[data-a=bstart]');
  for (const p of [A, B]) await p.waitForSelector('.crd.deal');
  const st = (p) => p.evaluate(() => JSON.stringify(bdOut()));
  is('局勢一樣', (await st(A)) === (await st(B)));
  is('名字不變', await B.evaluate(() => [...S.names].sort()), ['阿晴', '阿樂'].sort());
  for (const p of [A, B]) await p.evaluate(() => guideOpen('pot'));
  is('規則', await Promise.all([A, B].map((p) => p.innerText('.potn small'))), ['而家獎池有', '現在獎池有']);
  await A.waitForTimeout(100);
  is('A 仍然是粵語', await A.evaluate(() => S.lang), 'yue');
});
