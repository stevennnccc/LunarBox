// 沒有網絡時，用上次留下的一套檔案開啟。有網絡就一定用網站上的最新版本
// 不處理編輯頁（/edit）、編輯頁的預覽（?preview）和房間連線（/api/）
const PRE = 'lunarbox:';
const offline = new Set(); // 用留低的 index.html 開啟的頁面，其餘檔案也用同一套，不會新舊混雜

addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(Promise.all([clients.claim(), registration.navigationPreload?.enable()]).catch(() => {})));

const isGame = (u) => (u.pathname === '/' || u.pathname === '/index.html') && !u.searchParams.has('preview');
// 首頁最後才放入，所以有首頁的才是完整的一套
const whole = async (n) => !!(await (await caches.open(n)).match('/'));
const newest = async () => {
  for (const n of (await caches.keys()).filter((n) => n.startsWith(PRE)).reverse()) if (await whole(n)) return n;
};
const kept = async (path) => {
  const n = await newest();
  return n ? (await caches.open(n)).match(path) : undefined;
};

async function openPage(e) {
  const net = Promise.resolve(e.preloadResponse)
      .then((r) => r || fetch(e.request))
      .catch(() => null),
    old = await kept('/');
  if (!old) return (await net) || Response.error();
  const r = await Promise.race([net, new Promise((ok) => setTimeout(ok, 5000))]);
  if (r && r.status < 500) return r;
  offline.add(e.resultingClientId);
  return old;
}
async function openFile(e, path) {
  if (offline.has(e.clientId)) return (await kept(path)) || fetch(e.request);
  try {
    return await fetch(e.request);
  } catch (err) {
    const old = await kept(path);
    if (old) return old;
    throw err;
  }
}

addEventListener('fetch', (e) => {
  const q = e.request,
    u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (q.mode === 'navigate') {
    if (isGame(u)) e.respondWith(openPage(e));
    return;
  }
  if (u.pathname === '/version.json' && u.search === '?me' && offline.has(e.clientId))
    return e.respondWith(
      kept('/version.json').then(async (r) => r || new Response(JSON.stringify({ v: (await newest()).slice(PRE.length) }))),
    );
  // 聲音檔不留低，讓瀏覽器自己分段下載
  if (/^\/(api|audio)\//.test(u.pathname) || u.pathname === '/version.json') return;
  // 只處理遊戲頁自己要的檔案。不知道是誰要的，就不處理
  const from = q.referrer && new URL(q.referrer);
  if (from && from.origin === u.origin && isGame(from)) e.respondWith(openFile(e, u.pathname));
});

// 每個版本留一整套。檔案清單由 index.html 讀出來，加新檔案時不用改這裡
async function save(v) {
  const name = PRE + v,
    get = async (path) => {
      const r = await fetch(path, { cache: 'no-cache' });
      if (!r.ok) throw new Error(path);
      return r;
    };
  if ((await newest()) === name) return;
  const page = await get('/'),
    list = [...(await page.clone().text()).matchAll(/(?:src|href)="([^":]+)"/g)].map((m) => new URL(m[1], location.origin).pathname),
    files = await Promise.all([...new Set([...list, '/logo.webp'])].map(async (p) => [p, await get(p)]));
  // 下載期間網站剛好更新，就不要留這一套
  const ver = await get('/version.json');
  if ((await ver.clone().json()).v !== v) return;
  const c = await caches.open(name);
  try {
    await Promise.all([...files, ['/version.json', ver]].map(([p, r]) => c.put(p, r)));
    await c.put('/', page);
  } catch {
    return caches.delete(name);
  }
  for (const n of await caches.keys()) if (n.startsWith(PRE) && n !== name) await caches.delete(n);
}
let saving = Promise.resolve();
addEventListener('message', (e) => {
  if (e.data?.save) e.waitUntil((saving = saving.then(() => save(e.data.save)).catch(() => {})));
});
