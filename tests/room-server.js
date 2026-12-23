// 測試用：啟動真的房間伺服器（wrangler dev），開幾部模擬手機
const { chromium } = require('playwright'),
  { spawn } = require('child_process'),
  path = require('path'),
  fs = require('fs'),
  os = require('os');
const root = path.join(__dirname, '..');
module.exports = async (port, run) => {
  const ROOT = `http://127.0.0.1:${port}`,
    errs = [],
    is = (name, a, b = true) => {
      const ok = JSON.stringify(a) === JSON.stringify(b);
      console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : `\n  得到 ${JSON.stringify(a)}\n  應該 ${JSON.stringify(b)}`));
      if (!ok) errs.push(name);
    },
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lunarbox-')),
    srv = spawn(
      process.execPath,
      [
        path.join(root, 'node_modules/wrangler/bin/wrangler.js'),
        'dev',
        '--port',
        port,
        '--ip',
        '127.0.0.1',
        '--inspector-port',
        port + 1000,
        '--persist-to',
        dir,
      ],
      { cwd: root, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, detached: true },
    );
  let log = '';
  srv.stdout.on('data', (d) => (log += d));
  srv.stderr.on('data', (d) => (log += d));
  const pages = [];
  try {
    for (let i = 0; ; i++) {
      const up = await fetch(ROOT + '/api/health').then(
        (r) => r.ok,
        () => false,
      );
      if (up) break;
      if (i > 80) throw new Error('伺服器未啟動\n' + log);
      await new Promise((r) => setTimeout(r, 400));
    }
    const b = await chromium.launch();
    const phone = async (o = {}) => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...o }),
        p = await c.newPage();
      p.setDefaultTimeout(12000);
      p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      pages.push(p);
      return p;
    };
    const go = (p, h) => p.evaluate((h) => (location.hash = h), h);
    // 第一個名字開房，其餘的人用連結加入
    const party = async (names, o) => {
      const L = [];
      let code = '';
      for (const n of names) {
        const p = await phone(o);
        await p.goto(ROOT + '/' + (code ? '?r=' + code : ''));
        if (!code) await p.click('[data-a=jnew]');
        await p.fill('#jn', n);
        await p.click('[data-a=enter]');
        await p.waitForSelector('.qrs img');
        code ||= (await p.textContent('.code')).trim();
        L.push(p);
      }
      await L[0].waitForFunction((n) => NET.online.length === n, names.length);
      return { L, code };
    };
    await run({ ROOT, phone, party, go, is });
    await b.close();
  } catch (e) {
    errs.push(String(e.stack || e).slice(0, 900));
    for (const [i, p] of pages.entries()) await p.screenshot({ path: `room-fail-${port}-${i}.png` }).catch(() => {});
  } finally {
    try {
      process.kill(-srv.pid);
    } catch {}
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('errs', errs);
  process.exit(errs.length ? 1 : 0);
};
