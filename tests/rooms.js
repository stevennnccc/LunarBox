// 多人房間：用真的房間伺服器（wrangler dev）和幾部模擬手機
const { chromium } = require('playwright'),
  { spawn } = require('child_process'),
  path = require('path'),
  fs = require('fs'),
  os = require('os');
const PORT = 8790,
  ROOT = `http://127.0.0.1:${PORT}`,
  root = path.join(__dirname, '..');
const errs = [],
  is = (name, a, b) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : `\n  得到 ${JSON.stringify(a)}\n  應該 ${JSON.stringify(b)}`));
    if (!ok) errs.push(name);
  };
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lunarbox-')),
    srv = spawn(
      process.execPath,
      [path.join(root, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', PORT, '--ip', '127.0.0.1', '--persist-to', dir],
      {
        cwd: root,
        env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
        detached: true,
      },
    );
  let slog = '';
  srv.stdout.on('data', (d) => (slog += d));
  srv.stderr.on('data', (d) => (slog += d));
  const stop = () => {
    try {
      process.kill(-srv.pid);
    } catch {}
  };
  try {
    for (let i = 0; ; i++) {
      if (
        await fetch(ROOT + '/api/health').then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      if (i > 80) throw new Error('伺服器未啟動\n' + slog);
      await new Promise((r) => setTimeout(r, 400));
    }
    const b = await chromium.launch();
    const phone = async (o = {}) => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...o }),
        p = await c.newPage();
      p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      return p;
    };
    const WX = {
      userAgent:
        'Mozilla/5.0 (Linux; Android 13; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.50',
    };
    const shot = (p, n) => p.screenshot({ path: `room_${n}.png` }),
      go = (p, h) => p.evaluate((h) => (location.hash = h), h),
      totals = (p) => p.evaluate(() => withRoom(() => Object.fromEntries(S.names.map((n, i) => [n, tots()[i]])))),
      give = async (p, who, v) => {
        await p.locator('.who button', { hasText: who }).click();
        await p.fill('#amt', String(v));
        await p.click('#give');
      };
    // 1 開房
    const A = await phone();
    await A.goto(ROOT + '/');
    await A.click('[data-a=jnew]');
    await A.fill('#jn', '阿晴');
    await shot(A, 'new');
    await A.click('[data-a=enter]');
    await A.waitForSelector('.qrs svg');
    const code = (await A.textContent('.code')).trim();
    is('房號是六個數字', /^\d{6}$/.test(code), true);
    is('網址帶房號', new URL(A.url()).search, '?r=' + code);
    // 2 WeChat 掃碼加入：沒有分享、複製和語音功能
    const B = await phone(WX);
    await B.addInitScript(() => {
      delete Navigator.prototype.share;
      delete Navigator.prototype.clipboard;
      delete window.speechSynthesis;
    });
    await B.goto(`${ROOT}/?r=${code}`);
    await B.waitForSelector('#jn');
    is('掃碼後不用再輸入房號', await B.inputValue('#jc'), code);
    is('開房的人頭像不可再選', await B.locator('[data-a=face][data-i="0"]').isDisabled(), true);
    await B.fill('#jn', '阿晴');
    await B.click('[data-a=enter]');
    await B.waitForSelector('[role=alert]');
    is('重名有提示', (await B.textContent('[role=alert]')).includes('已經有人叫'), true);
    await B.fill('#jn', '<b>樂</b>');
    await B.fill('#jn', '阿樂');
    await shot(B, 'join');
    await B.click('[data-a=enter]');
    await B.waitForSelector('.qrs svg');
    await B.click('[data-a=share]');
    await B.waitForFunction(() => document.getElementById('cm').textContent);
    is('WeChat 分享有替代方法', /複製/.test(await B.textContent('#cm')), true);
    // 3 手動輸入房號
    const C = await phone();
    await C.goto(ROOT + '/');
    await C.click('[data-a=jold]');
    await C.fill('#jc', code);
    await C.waitForSelector('#jn');
    await C.fill('#jn', '阿康');
    await C.click('[data-a=enter]');
    await C.waitForSelector('.qrs svg');
    await A.waitForFunction(() => NET.online.length === 3);
    await shot(A, 'home');
    // 4 同時記帳
    for (const p of [A, B, C]) await go(p, 'mahjong');
    await Promise.all([give(A, '阿樂', 100), give(B, '阿康', 60), give(C, '阿晴', 30)]);
    const want = { 阿晴: -70, 阿樂: 40, 阿康: 30 };
    for (const p of [A, B, C]) await p.waitForFunction(() => NET.room.tx.length === 3 && !pending().length);
    const same = async (name, want) => {
      for (const [n, p] of [
        ['A', A],
        ['B', B],
        ['C', C],
      ]) {
        const t = await totals(p);
        is(
          `${name}：${n}`,
          Object.keys(want).map((k) => t[k]),
          Object.values(want),
        );
      }
    };
    await same('三人同時記帳都保留', want);
    // 5 斷線時照樣記，連線後補回，而且不會重複
    await B.context().setOffline(true);
    await B.evaluate(() => ws?.onclose?.());
    await B.waitForSelector('.net.off');
    await give(B, '阿晴', 500);
    is('離線顯示等待送出', await B.locator('.pend').count(), 1);
    await shot(B, 'offline');
    await give(A, '阿康', 10);
    await A.waitForFunction(() => !pending().length);
    is('離線的一筆未到其他人', (await totals(A)).阿樂, 40);
    await B.context().setOffline(false);
    await B.waitForFunction(() => NET.st === 'on' && !pending().length, null, { timeout: 12000 });
    for (const p of [A, C]) await p.waitForFunction(() => NET.room.tx.length === 5);
    await same('補回後一致', { 阿晴: 420, 阿樂: -460, 阿康: 40 });
    // 送出後、收到確認前斷線：重送也只算一次
    await C.evaluate(() => {
      const id = send({ k: 'tx', f: [3], t: 1, v: 7 }),
        old = JSON.parse(localStorage.getItem('lunarbox-op:' + NET.code + ':' + id));
      window.keepOp = old;
    });
    await C.waitForFunction(() => !pending().length);
    await C.evaluate(() => {
      localStorage.setItem('lunarbox-op:' + NET.code + ':' + keepOp.op.id, JSON.stringify(keepOp));
      connect();
    });
    await C.waitForFunction(() => NET.st === 'on' && !pending().length);
    is('重送只算一次', await C.evaluate(() => NET.room.tx.filter((x) => x.v === 7).length), 1);
    // 6 重新整理，仍是同一人
    await B.reload();
    await B.waitForFunction(() => NET.st === 'on' && inRoom());
    is('重新整理後仍是自己', await B.evaluate(() => look().people[0].name), '阿樂');
    // 7 刪除、復原、改名
    await A.locator('[data-a=drop]').first().click();
    await B.waitForFunction(() => NET.room.tx.filter((x) => !x.x).length === 5);
    await A.click('[data-a=undo]');
    await B.waitForFunction(() => NET.room.tx.filter((x) => !x.x).length === 6);
    is('刪除和復原同步', await B.evaluate(() => look().tx.length), 6);
    await go(C, 'players');
    await C.fill('#n0', '康仔');
    await C.keyboard.press('Tab');
    await A.waitForFunction(() => look().people.some((p) => p.name === '康仔'));
    is('改名同步', true, true);
    // 8 代人加入，再用新手機認回
    await C.click('[data-a=add]');
    await A.waitForFunction(() => NET.room.people.length === 4);
    const D = await phone();
    await D.goto(`${ROOT}/?r=${code}`);
    await D.locator('[data-a=claim]', { hasText: '新朋友' }).click();
    await D.waitForSelector('.qrs svg');
    is('認回名字', await D.evaluate(() => look().people[0].name), '新朋友');
    is('人數沒有增加', await D.evaluate(() => NET.room.people.length), 4);
    await shot(C, 'players');
    // 9 結算一致
    for (const p of [A, D]) await go(p, 'settle');
    await A.waitForSelector('.pay');
    await D.waitForSelector('.pay');
    const pays = (p) => p.locator('.pay').evaluateAll((L) => L.map((x) => x.innerText.replace(/\s+/g, ' ')).sort());
    is(
      '結算每部手機一樣',
      (await pays(A)).map((s) => s.replace(/我/g, '')),
      await pays(D),
    );
    await shot(A, 'settle');
    // 單人試玩要標明對手是電腦
    await go(A, 'board');
    is('行大運標明單人試玩', (await A.textContent('.net')).includes('電腦'), true);
    // 10 離開後用同一房號回來；錯誤房號有提示
    await go(D, 'home');
    await D.click('[data-a=leave]');
    await D.click('[data-a=leave]');
    is('離開後網址沒有房號', new URL(D.url()).search, '');
    await D.click('[data-a=jold]');
    await D.fill('#jc', code === '999999' ? '999998' : '999999');
    await D.waitForSelector('[role=alert]');
    is('錯誤房號有提示', (await D.textContent('[role=alert]')).includes('找不到房間'), true);
    await D.fill('#jc', code);
    await D.waitForSelector('.qrs svg');
    is('輸入舊房號即回到自己', await D.evaluate(() => look().people[0].name), '新朋友');
    // 11 電腦版面和左右捲動
    for (const w of [360, 760, 1440]) {
      await D.setViewportSize({ width: w, height: 860 });
      for (const h of ['home', 'mahjong', 'settle', 'players']) {
        await go(D, h);
        await D.waitForTimeout(80);
        const o = await D.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (o > 0) is(`${h} ${w} 沒有左右捲動`, o, 0);
      }
    }
    await go(D, 'home');
    await shot(D, 'desk');
    await b.close();
  } catch (e) {
    errs.push(String(e.message).slice(0, 600));
  } finally {
    stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('rooms errs', errs);
  process.exit(errs.length ? 1 : 0);
})();
