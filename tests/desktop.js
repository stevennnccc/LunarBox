const NI = async (q) => {
    const p = await q;
    await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
    return p;
  },
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
const [W, H] = (process.argv[2] || '1440x860').split('x').map(Number);
(async () => {
  const b = await chromium.launch(),
    e = [];
  const p = await NI(b.newPage({ viewport: { width: W, height: H } }));
  p.on('pageerror', (x) => e.push(x.message));
  await p.goto(ROOT + '/index.html');
  await p.waitForTimeout(700);
  const pre = 'k' + W + '_';
  for (const h of ['home', 'join', 'players', 'mahjong', 'settle', 'fish', 'dice', 'tally', 'rules']) {
    await p.evaluate((h) => (location.hash = h), h);
    await p.waitForTimeout(200);
    if (h === 'fish' && (await p.locator('#bgo').count())) {
      await p.click('[data-a=bamt][data-i="500"]');
      await p.click('#bgo');
    }
    console.log(
      h,
      await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        document.documentElement.scrollHeight,
        [...app.children].map((x) => x.tagName + '.' + x.className).join(' '),
      ]),
    );
    await p.screenshot({ path: pre + h + '.png' });
  }
  await p.evaluate(() => (location.hash = 'board'));
  await p.waitForTimeout(200);
  await p.screenshot({ path: pre + 'pick.png' });
  await p.click('[data-a=bstart]');
  await p.waitForTimeout(400);
  await p.screenshot({ path: pre + 'deal.png' });
  await p.click('.crd [data-a=news]');
  await p.waitForTimeout(500);
  await p.screenshot({ path: pre + 'b1.png' });
  await p.click('[data-a=who][data-i="2"]');
  await p.waitForTimeout(600);
  await p.screenshot({ path: pre + 'who.png' });
  await p.click('[data-a=who][data-i="2"]');
  await p.hover('.cam');
  await p.click('[data-a=zoom]');
  await p.waitForTimeout(500);
  await p.screenshot({ path: pre + 'near.png' });
  const sc = () => p.evaluate(() => document.getElementById('wd').style.transform.match(/scale\(([\d.]+)/)[1]);
  console.log('near', await sc());
  await p.mouse.move(400, 450);
  await p.mouse.wheel(0, -600);
  await p.waitForTimeout(500);
  console.log('wheel', await sc());
  await p.hover('.cam');
  await p.click('[data-a=zout]');
  console.log('minus', await sc());
  await p.click('[data-a=zoom]');
  console.log('full', await sc());
  for (let k = 0; k < 5; k++) await p.mouse.wheel(0, -120);
  await p.mouse.move(200, 150);
  for (let k = 0; k < 5; k++) await p.mouse.wheel(0, -120);
  await p.waitForTimeout(500);
  console.log('full+', await sc());
  await p.screenshot({ path: pre + 'wheel.png' });
  await p.mouse.move(400, 450);
  await p.mouse.down();
  await p.mouse.move(250, 300, { steps: 4 });
  await p.mouse.up();
  await p.waitForTimeout(400);
  await p.screenshot({ path: pre + 'pan.png' });
  await p.click('[data-a=broll]');
  await p.waitForTimeout(1750);
  await p.screenshot({ path: pre + 'throw.png' });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: pre + 'land.png' });
  console.log('errs', e);
  await b.close();
})();
