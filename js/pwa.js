// 加到主畫面、離線開啟、自動更新。編輯頁的預覽和合成單一檔案的版本都不會用到
(() => {
  if (parent !== window || !window.isSecureContext || !/^https?:$/.test(location.protocol)) return;
  const UA = navigator.userAgent,
    IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1),
    ANDROID = /Android/.test(UA),
    installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  /* ---------- 加到主畫面 ---------- */
  let ask = null; // 瀏覽器提供的安裝視窗，只有 Chrome、Edge、三星等有
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ask = e;
    button(cur());
  });
  addEventListener('appinstalled', () => {
    ask = null;
    document.getElementById('a2hs')?.remove();
  });
  const button = (h) => {
    if (h !== 'home' || installed() || !(ask || IOS || ANDROID || WECHAT) || document.getElementById('a2hs')) return;
    app
      .querySelector('.foot')
      ?.insertAdjacentHTML('beforeend', '<button class="ghost" id="a2hs" data-a="install">加到主畫面，好似 App 咁開</button>');
  };
  afterDraw.push(button);

  const step = (L) => `<ol class="stp">${L.map((x) => `<li><span>${x}</span></li>`).join('')}</ol>`;
  const guide = () => {
    if (WECHAT)
      return `<p>WeChat 入面裝唔到，不過<b>照樣玩得</b>，唔裝都得。想裝就：</p>${step([
        '撳右上角「<b>…</b>」',
        `揀用<b>瀏覽器</b>打開（${IOS ? '可能寫住 Safari' : '例如 Chrome'}）`,
        '喺瀏覽器再撳一次「加到主畫面」',
      ])}`;
    if (IOS)
      return step([
        '撳瀏覽器嘅<b>分享</b>掣（一個方格加向上箭咀）。見唔到就先撳「<b>…</b>」',
        '向下掃，揀<b>加至主畫面</b>',
        '撳右上角<b>加入</b>',
      ]);
    return step(['撳瀏覽器右上角嘅 <b>⋮</b> 選單', '揀<b>加到主畫面</b>或者<b>安裝應用程式</b>', '撳<b>安裝</b>']);
  };
  A.install = () => {
    if (ask) {
      ask.prompt();
      ask = null; // 每個安裝視窗只可以用一次
      return 1;
    }
    const code = IOS && inRoom() ? `<p class="me">第一次由主畫面打開，要再輸入房號 <b>${NET.code}</b>，跟住撳返自己個名。</p>` : '';
    sheet(`<h2>加到主畫面</h2>${guide()}${code}<button class="go" data-x="1">知道</button>`, '加到主畫面');
    return 1;
  };

  /* ---------- 狀態列顏色跟背景 ---------- */
  afterDraw.push(() => {
    const m = document.querySelector('meta[name="theme-color"]'),
      c = getComputedStyle(document.body).backgroundColor;
    if (m.content !== c) m.content = c;
  });

  /* ---------- 新版本 ---------- */
  // version.json 在每次上線時產生（tools/version.js）。沒有這個檔案，就當作在電腦上試，不做以下的事
  const CALM_PAGES = ['home', 'rules', 'settle', 'tally'],
    AGAIN = 'lunarbox-reload';
  let mine = '',
    next = '',
    last = 0;
  // ?me：這一頁自己的版本。離線開啟時由 sw.js 回答留低那一套的版本
  const version = (q = '') =>
    fetch('version.json' + q, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .then((j) => j.v || '')
      .catch(() => '');
  // 正在打字、擲骰、看介紹或玩到一半，就不要自己重新載入
  const free = () =>
    CALM_PAGES.includes(cur()) && !busy && !document.querySelector('dialog, .thr') && !/INPUT|SELECT/.test(document.activeElement?.tagName);
  const reload = () => {
    try {
      sessionStorage.setItem(AGAIN, Date.now());
    } catch {}
    location.reload();
  };
  const justDid = () => {
    try {
      return Date.now() - sessionStorage.getItem(AGAIN) < 6e4;
    } catch {
      return true;
    }
  };
  // 提示放在頁名下面，不蓋住任何按鈕。每次重畫都要再放一次
  function offer() {
    if (!next || document.getElementById('newv')) return;
    if (free() && !justDid()) return reload();
    const e = document.createElement('div');
    e.id = 'newv';
    e.setAttribute('role', 'status');
    e.innerHTML = '<span>有新版本，更新唔會冇咗紀錄</span><button>更新</button>';
    e.querySelector('button').onclick = reload;
    const top = app.querySelector('header');
    top ? top.after(e) : app.prepend(e);
  }
  async function check() {
    if (!mine || next || Date.now() - last < 6e4) return;
    last = Date.now();
    const v = await version();
    if (v && v !== mine) {
      next = v;
      offer();
    }
  }
  document.addEventListener('visibilitychange', () => document.hidden || check());
  addEventListener('online', check);
  setInterval(() => document.hidden || check(), 6e5);
  // 有新版本而未更新，去到首頁或結算就自動更新
  afterDraw.push(() => (next ? offer() : check()));

  version('?me').then((v) => {
    mine = v;
    last = Date.now();
    if (!v || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('sw.js', { updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then((r) => r.active.postMessage({ save: v }))
      .catch(() => {});
  });

  for (const f of afterDraw) f(cur()); // 第一個畫面在載入這個檔案之前已經畫好
})();
