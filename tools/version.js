// 按遊戲檔案的內容算出版本，寫入 version.json。wrangler 上線前會自動執行（見 wrangler.jsonc）
// 只改文件或編輯頁，版本不會變，玩家不用更新
const { createHash } = require('crypto'),
  { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const root = path.join(__dirname, '..'),
  h = createHash('sha256');
const add = (p) => {
  const f = path.join(root, p);
  if (fs.statSync(f).isDirectory())
    fs.readdirSync(f)
      .sort()
      .forEach((n) => add(p + '/' + n));
  else h.update(p).update(fs.readFileSync(f));
};
const GAME = ['index.html', 'manifest.webmanifest', 'sw.js', 'logo.webp', 'css', 'data', 'fonts', 'icons', 'js'];
GAME.forEach(add);
const v = h.digest('hex').slice(0, 12);
// 更新時間：最後一次改遊戲檔案的 commit。沒有 git 就用現在
let at = Date.now();
try {
  at = Date.parse(execFileSync('git', ['log', '-1', '--format=%cI', '--', ...GAME], { cwd: root, encoding: 'utf8' }).trim()) || at;
} catch {}
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({ v, at }) + '\n');
console.log('version', v);
