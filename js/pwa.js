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
    made = 0, // 這個版本的更新時間
    next = '',
    last = 0;
  // ?me：這一頁自己的版本。離線開啟時由 sw.js 回答留低那一套的版本
  const version = (q = '') =>
    fetch('version.json' + q, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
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
    const top = app.querySelector('header'),
      brand = app.querySelector('.brand > div'); // 首頁：放在標題旁邊的空位，不推低下面的東西
    e.innerHTML = `<span>${brand ? '有新版本' : '有新版本，更新唔會冇咗紀錄'}</span><button>更新</button>`;
    e.querySelector('button').onclick = reload;
    if (brand) {
      document.getElementById('wnew')?.remove();
      brand.append(e);
    } else top ? top.after(e) : app.prepend(e);
  }
  async function check() {
    if (!mine || next || Date.now() - last < 6e4) return;
    last = Date.now();
    const { v } = await version();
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

  version('?me').then(({ v, at }) => {
    mine = v;
    made = at;
    stamp();
    last = Date.now();
    if (!v || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('sw.js', { updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then((r) => r.active.postMessage({ save: v }))
      .catch(() => {});
  });

  /* ---------- 版本號和最新內容（data/updates.js） ---------- */
  const NO = `1.${UPDATES.length}`,
    READ = 'lunarbox-news',
    two = (n) => String(n).padStart(2, '0'),
    day = (d) => d.replace(/^\d+-0?(\d+)-0?(\d+)$/, '$1月$2日'),
    when = () => {
      const d = new Date(made);
      return made ? `${d.getMonth() + 1}月${d.getDate()}日 ${two(d.getHours())}:${two(d.getMinutes())} 更新` : '';
    };
  // 以前玩過、而這部機未見過這個版本，就提示一次。第一次來的人不用
  let fresh = false;
  try {
    const n = localStorage.getItem(READ);
    fresh = n === null ? inRoom() || Object.keys(S.seen || {}).length > 0 : +n < UPDATES.length;
    localStorage.setItem(READ, UPDATES.length);
  } catch {}
  const stamp = () => {
    const e = document.querySelector('#ver small');
    if (e) e.textContent = when();
  };
  afterDraw.push((h) => {
    if (h !== 'home') return (fresh = false);
    const top = app.querySelector('.brand > div');
    if (!top) return; // 還在連線，首頁未畫好
    if (!document.getElementById('ver'))
      app.insertAdjacentHTML(
        'beforeend',
        `<button class="ghost" id="ver" data-a="news1"><b>版本 ${NO}</b><span>睇最新內容</span><small>${when()}</small></button>`,
      );
    // 給專案主人用，放在最底，不搶遊戲的位置。按了先到登入畫面，沒有 GitHub 寫入權限就進不了
    if (!document.getElementById('edl'))
      document.getElementById('ver').insertAdjacentHTML('afterend', '<a id="edl" href="edit.html">編輯遊戲（要登入）</a>');
    if (!fresh || document.querySelector('#wnew, #newv')) return;
    const e = document.createElement('div');
    e.id = 'wnew';
    e.setAttribute('role', 'status');
    e.innerHTML = `<span>啱啱更新咗</span><button data-a="news1">睇下</button><button data-a="news0" aria-label="關閉提示">✕</button>`;
    top.append(e); // 代替「選一格開始玩」那一行，不推低下面的東西
  });
  const hush = () => {
    fresh = false;
    document.getElementById('wnew')?.remove();
    return 1;
  };
  A.news0 = hush;
  A.news1 = () => {
    hush();
    const at = when();
    sheet(
      `<h2>最新內容</h2><p>你用緊版本 <b>${NO}</b>${at ? `，${at}` : ''}</p><ol class="upd">${UPDATES.slice(0, 8)
        .map(
          (u, i) =>
            `<li><b>${E(u.t)}</b><small>版本 1.${UPDATES.length - i} · ${day(u.d)}</small><ul>${u.l.map((x) => `<li>${E(x)}</li>`).join('')}</ul></li>`,
        )
        .join('')}</ol><button class="go" data-x="1">關閉</button>`,
      '最新內容',
    );
    const e = document.getElementById('evd');
    if (e) e.scrollTop = 0; // 瀏覽器會捲到「關閉」按鈕，要由最新的開始看
    return 1;
  };

  for (const f of afterDraw) f(cur()); // 第一個畫面在載入這個檔案之前已經畫好
})();
