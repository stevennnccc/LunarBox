// 開一個本機網站，同時跑所有檢查。用法：npm test
const { spawn } = require('child_process'),
  http = require('http'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const root = path.join(__dirname, '..'),
  out = path.join(__dirname, 'out');
const TYPE = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};
const JOBS = [
  ['games', 'logic'],
  ['random'],
  ['events'],
  ['games', 'table'],
  ['games', 'board'],
  ['games', 'width'],
  ['games', 'sim', '1'],
  ['games', 'sim', '3'],
  ['intro'],
  ['lid'],
  ['music'],
  ['people'],
  ['align'],
  ['mj-gaps'],
  ['gaps'],
  ['bets'],
  ['board-clear'],
  ['board-states'],
  ['desktop'],
  ['dice-turn'],
  ['rooms'],
  ['rooms-table'],
  ['rooms-follow'],
  ['rooms-limit'],
  ['rooms-host'],
  ['rooms-due'],
  ['rooms-leave'],
  ['rooms-code'],
  ['rooms-now'],
  ['rooms-mahjong'],
  ['liar'],
  ['rooms-liar'],
  ['spy'],
  ['rooms-spy'],
  ['poker-rules'],
  ['poker'],
  ['rooms-poker'],
  ['rooms-luck'],
  ['rooms-lucktest'],
  ['rooms-board'],
  ['phone'],
  ['notes', '402'],
  ['notes', '360'],
  ['notes', '1440'],
  ['notes', '1100'],
  ['bigmap'],
  ['rooms-move'],
  ['rooms-turn'],
  ['rooms-bets'],
  ['rooms-show'],
  ['rooms-old'],
  ['rooms-items'],
  ['rooms-random'],
  ['rooms-clock'],
  ['rooms-idle'],
  ['guide'],
  ['final'],
  ['rooms-eggs'],
  ['festival'],
  ['pwa'],
  ['readable'],
  ['eggs'],
  ['editor'],
  ['lang'],
  ['rooms-lang'],
  ['rooms-react'],
];
const only = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
srv.listen(0, '127.0.0.1', async () => {
  const ROOT = `http://127.0.0.1:${srv.address().port}`;
  const jobs = JOBS.filter((j) => !only.length || only.includes(j[0]) || only.includes(j.join(':')));
  // 不要全部一齊跑：每項都會開瀏覽器，太多會互相拖慢到超時
  const bad = [],
    one = ([n, ...a]) =>
      new Promise((ok) => {
        let log = '';
        const c = spawn(process.execPath, [path.join(__dirname, n + '.js'), ...a], {
          cwd: out,
          env: { ...process.env, ROOT },
          timeout: 150000,
        });
        c.stdout.on('data', (d) => (log += d));
        c.stderr.on('data', (d) => (log += d));
        c.on('close', (code) => {
          const name = [n, ...a].join('-'),
            pass = code === 0 && /err(or)?s \[\]/.test(log) && !/bad [1-9]|overflow/.test(log);
          fs.writeFileSync(path.join(out, name + '.txt'), log);
          console.log((pass ? '通過 ' : '失敗 ') + name + (pass ? '' : '\n' + log.slice(-1200)));
          ok(!pass);
        });
      }),
    lane = async () => {
      while (jobs.length) bad.push(await one(jobs.shift()));
    };
  await Promise.all(Array.from({ length: os.cpus().length }, lane));
  srv.close();
  process.exit(bad.some(Boolean) ? 1 : 0);
});
