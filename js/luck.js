// 今晚財神：總排名頁、揭曉，和可以儲存的圖。計分在 js/luck-rules.js
const LKKEY = 'lunarbox-luck';
const LGAME = { fish: '魚蝦蟹', dice: '賭大小', board: '行大運' };
const lkName = (g) => LGAME[g.g] + (g.g === 'board' ? ` 第 ${g.i} 盤` : '');
// 測試模式的分數記在這部手機的 S.lk，格式和 room.lk 一樣，不會送去任何房間。人的 id 是座位號
// 示範資料是固定的，不會存起來
const LKT = { demo: 0, show: null };
const DEMO = () => ({
  people: FRESH().names.map((name, id) => ({ id, name, av: id })),
  tb: { buy: { 0: 500, 1: 2000, 2: 300, 3: 800 } },
  lk: {
    buy: {},
    fish: { 0: 200, 1: 300, 2: -180, 3: -320 },
    dice: { 0: 50, 1: -400, 2: 150, 3: 200 },
    bd: [{ at: 1, r: Object.entries([5200, 3100, 4300, 1800]).map(([i, v]) => [+i, v]) }],
    show: LKT.show,
  },
});
// 自己未入座（或者剛收檔）就不計桌上的本金，所以收檔之後分數不變
const lkSolo = () => ({
  people: S.names.map((name, id) => ({ id, name, av: S.av[id] })),
  tb: { buy: Object.fromEntries(S.buy[0] == null ? [] : S.buy.map((v, i) => [i, v || 0])) },
  lk: S.lk,
});
const lkRoom = () => (inRoom() ? NET.room : LKT.demo ? DEMO() : lkSolo()),
  lkMe = () => (inRoom() ? NET.me : 0);
const lkWho = (id) => RoomRules.person(lkRoom(), id) || { name: '已離開', av: 0 };
const lkCol = (id) =>
  COL0[
    Math.max(
      0,
      lkRoom().people.findIndex((p) => p.id === id),
    ) % COL0.length
  ];
const lkAv = (id) => `<span class="av" style="border-color:${lkCol(id)}" aria-hidden="true">${avp(lkWho(id).av)}</span>`;
const lkOut = (id) => (lkWho(id).out ? '<small class="away">已離開</small>' : '');

/* ---------- 排名頁 ---------- */
const lkRules = () => `<section class="card"><h2>點樣計分</h2><ul>
<li>每個遊戲各自排名次。幾多人玩，第一名就攞幾多分，之後每名少 1 分。例如 4 個人玩：4、3、2、1 分。</li>
<li>魚蝦蟹、賭大小：睇你賺咗本金嘅幾多成，唔係睇銀碼。帶 200 贏 100，同帶 2,000 贏 1,000 一樣。兩個遊戲分開計，由頭計到尾。</li>
<li>行大運：睇完場嘅總資產，每盤計一次。中途結束或者離開嘅嗰盤唔計。</li>
<li>同分就睇邊個攞得多第一名，再一樣就一齊做財神。</li>
<li>遲咗嚟嘅人，由佢玩嘅第一場開始計。早走嘅人，攞咗嘅分照留。</li>
<li>麻將、大話骰、誰是臥底同德州撲克唔計入，亦都唔會出現喺張圖。</li></ul></section>`;
function luckPage() {
  const L = LuckRules.total(lkRoom()),
    G = LuckRules.games(lkRoom()),
    host = NET.st === 'on' && RoomRules.boss(lkRoom(), NET.online) === lkMe();
  if (!L.length)
    return `${head('今晚財神')}${netBar()}<section class="card lk0">${sv(IC.利是)}<h2>仲未有分</h2><p>大家去玩魚蝦蟹、賭大小或者行大運，呢度會自動將每個遊戲嘅名次加埋，最高分嗰個就係今晚財神。</p><p class="sm">每個遊戲最少要兩個人玩先計。</p><a class="b go" href="#home">去揀遊戲</a><button data-a="luckt">一個人試試</button></section>${lkRules()}`;
  return `${head('今晚財神')}${netBar()}${lkTop(L, `<button class="go" data-a="crown" ${NET.st === 'on' ? '' : 'disabled'}>揭曉今晚財神</button><p class="sm">撳咗之後，全部人嘅手機都會見到，仲有張圖可以發去 WeChat。</p>`)}${lkList(L, G)}${lkRules()}${
    host
      ? `<p class="foot"><button class="ghost" data-a="luck0">${S.sure === 'luck0' ? '再按一次，全部分數由零開始' : '新一晚，分數由零開始'}</button></p>`
      : ''
  }`;
}
// 領先的人和揭曉按鈕、總排名、每場的分：真人房間和測試模式共用
const lkTop = (L, act) => {
  const top = L.filter((x) => x.no === 1);
  return `<section class="card lkt"><p class="sm">暫時領先</p><div class="lkw">${top
    .map((x) => `<div>${lkAv(x.id)}<b>${E(lkWho(x.id).name)}</b></div>`)
    .join(
      '',
    )}</div><p class="lkp"><b class="num">${top[0].pt}</b> 分</p>${act}${lkRoom().lk.show ? '<button data-a="lkimg">再睇張圖</button>' : ''}</section>`;
};
const lkList = (L, G) => `<section class="card"><h2>總排名</h2><ol class="lkl">${L.map(
  (x) =>
    `<li class="${x.no === 1 ? 'one' : ''}"><i>${x.no}</i>${lkAv(x.id)}<span class="x"><b>${E(lkWho(x.id).name)}</b>${x.id === lkMe() ? '<small>你</small>' : ''}${lkOut(x.id)}<small>玩咗 ${x.n} 場</small></span><b class="num">${x.pt} 分</b></li>`,
).join('')}</ol></section>
<section class="card"><h2>每場攞咗幾多分</h2>${G.map(
  (g) =>
    `<div class="lkg"><h3>${lkName(g)}</h3><p>${g.r.map((x) => `<span>${E(lkWho(x.id).name)} <b>+${x.pt}</b></span>`).join('')}</p></div>`,
).join('')}</section>`;
// 測試模式：一個人都睇到成個流程
function luckTest() {
  const L = LuckRules.total(lkRoom()),
    G = LuckRules.games(lkRoom()),
    bar = NET.on ? testBar() : '',
    demo = LKT.demo,
    games = `<div class="row wrap">${SOLOS.filter(([k]) => !['luck', 'liar', 'spy', 'poker'].includes(k))
      .map(([k, n]) => `<a class="b x" href="#${k}">${n}</a>`)
      .join('')}</div>`;
  if (!L.length)
    return `${head('今晚財神')}${bar}<section class="card lk0">${sv(IC.利是)}<h2>測試今晚財神</h2><p>用示範資料，即刻睇到排名、揭曉同埋張圖。</p><button class="go" data-a="lkdemo">用示範資料試試</button><p class="sm">或者同電腦玩一場，用真嘅輸贏計分：</p>${games}</section>${lkRules()}`;
  return `${head('今晚財神')}${bar}<p class="on-red" role="status"><b>${demo ? '而家睇緊示範資料，唔係真結果。' : '呢啲係同電腦試玩嘅分數，唔係真結果。'}</b></p>${lkTop(L, '<button class="go" data-a="crown">揭曉今晚財神</button><p class="sm">測試只有你自己見到，張圖會寫明係測試。喺真房間撳，全部人嘅手機都會見到。</p>')}${lkList(L, G)}<section class="card"><h2>繼續試</h2>${
    demo
      ? `<button data-a="lkdemo" style="width:100%">${LuckRules.total(lkSolo()).length ? '返去我嘅試玩分數' : '收起示範資料'}</button>`
      : `<p class="sm">再同電腦玩一場，分數會加上去：</p>${games}<button data-a="lkdemo" style="width:100%;margin-top:10px">用示範資料試試</button>`
  }</section>${lkRules()}${
    demo
      ? ''
      : `<p class="foot"><button class="ghost" data-a="luck0">${S.sure === 'luck0' ? '再按一次，全部分數由零開始' : '試玩分數由零開始'}</button></p>`
  }`;
}
// 首頁和完場畫面的入口
const luckB = () => {
  const L = LuckRules.total(inRoom() ? NET.room : lkSolo()).filter((x) => x.no === 1);
  return `<a class="solo" href="#luck"><b>${inRoom() ? '今晚財神' : '測試今晚財神'}</b><small>${L.length ? `暫時領先：${L.map((x) => E(lkWho(x.id).name)).join('、')}` : '幾個遊戲加埋計，睇下邊個最好運'}</small></a>`;
};
// 行大運完場：放在「再玩一盤」上面
const luckEnd = (html) => html.replace('<button class="go" data-a="again">再玩一盤</button>', (x) => luckB() + x);

/* ---------- 圖 ---------- */
// 財神帽，畫在贏家頭像上面。原創圖案
const HAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="800" height="400"><path d="M58 70Q20 48 4 62q-4 14 10 18 24 4 46-2ZM142 70q38-22 54-8 4 14-10 18-24 4-46-2Z" fill="#8e1a1c" stroke="#e0b43c" stroke-width="4"/><path d="M52 88Q46 40 70 34 76 6 100 6t30 28q24 6 18 54-48 14-96 0Z" fill="#c9302b" stroke="#e0b43c" stroke-width="4"/><path d="M50 74q50 14 100 0v16q-50 14-100 0Z" fill="#e0b43c"/><circle cx="100" cy="46" r="15" fill="#ffd23f" stroke="#a67c17" stroke-width="3"/><path d="M94 40h12v12H94Z" fill="#8e1a1c"/><circle cx="66" cy="85" r="4" fill="#c9302b"/><circle cx="100" cy="90" r="5" fill="#17614a"/><circle cx="134" cy="85" r="4" fill="#c9302b"/></svg>`;
const lkPic = (svg) =>
  new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null); // 少一個圖案也照樣出圖
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
const lkFace = (av) =>
  lkPic(
    avp(av)
      .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"')
      .replace(/ aria-hidden="true"/, ''),
  );
// 圖裡只有暱稱、分數和日期。不可以放房號、網址、銀碼或麻將，因為圖會傳到群組以外
async function luckImage() {
  const W = 1080,
    H = 1440,
    L = LuckRules.total(lkRoom()),
    top = L.filter((x) => x.no === 1).slice(0, 8),
    // 最後一名不寫名次，只放在「一齊玩」
    pod = L.filter((x) => x.no > 1 && x.no < 4 && L.some((y) => y.no > x.no)).slice(0, 2),
    rest = L.filter((x) => !top.includes(x) && !pod.includes(x)),
    // 過了零時仍然算同一晚，清晨六時才轉日子
    d = new Date((lkRoom().lk.show?.at || Date.now()) - 6 * 36e5),
    t = (s) => Lang.t(s),
    name = (x) => lkWho(x.id).name,
    title = t('今晚財神'),
    test = !inRoom(), // 測試的圖要一眼看得出，免得誤發給親友
    fancy = '"LB Num","LB Display","LB Round","PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif',
    plain = '"LB Num","LB Round","PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  const words = title + '恭喜發財LunarBox';
  await Promise.race([
    Promise.all(
      [
        document.fonts?.load('800 100px "LB Display"', words),
        document.fonts?.load('700 40px "LB Round"', words),
        document.fonts?.load('800 100px "LB Num"', 'LunarBox2027'),
      ].map((x) => Promise.resolve(x).catch(() => {})),
    ),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  const [hat, lamp, ...pics] = await Promise.all([
      lkPic(HAT),
      lkPic(sv(IC.利是).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"')),
      ...[...top, ...pod].map((x) => lkFace(lkWho(x.id).av)),
    ]),
    c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = W;
  c.height = H;
  const text = (s, x, y, size, col, font = plain, w = 700, max = W - 140) => {
      g.font = `${w} ${size}px ${font}`;
      while (size > 20 && g.measureText(s).width > max) g.font = `${w} ${(size -= 2)}px ${font}`;
      g.fillStyle = col;
      g.fillText(s, x, y);
    },
    face = (im, x, y, r, col) => {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = '#fff';
      g.fill();
      g.lineWidth = r * 0.1;
      g.strokeStyle = col;
      g.stroke();
      if (im) g.drawImage(im, x - r * 0.68, y - r * 0.68, r * 1.36, r * 1.36);
    };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // 底：紅色和金光
  g.fillStyle = '#a81c1c';
  g.fillRect(0, 0, W, H);
  const cy = 640;
  g.save();
  g.translate(W / 2, cy);
  g.fillStyle = 'rgba(255,205,90,.13)';
  for (let i = 0; i < 24; i += 2) {
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 1100, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12);
    g.fill();
  }
  g.restore();
  const glow = g.createRadialGradient(W / 2, cy, 60, W / 2, cy, 520);
  glow.addColorStop(0, 'rgba(255,214,110,.75)');
  glow.addColorStop(1, 'rgba(255,214,110,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#e0b43c';
  g.lineWidth = 10;
  g.strokeRect(30, 30, W - 60, H - 60);
  g.lineWidth = 3;
  g.strokeRect(48, 48, W - 96, H - 96);
  if (lamp) for (const x of [80, W - 200]) g.drawImage(lamp, x, 90, 120, 120);
  text(title, W / 2, 165, 150, '#ffdf7e', fancy, 400, W - 440);
  text(
    `${test ? t('測試') + '　' : ''}${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`,
    W / 2,
    278,
    40,
    '#ffe9e4',
    plain,
    500,
  );
  // 贏家：一個人就很大，並列就排成一至兩行
  const n = top.length,
    cols = n > 4 ? 4 : n,
    rows = Math.ceil(n / cols),
    r = n === 1 ? 160 : n === 2 ? 135 : rows > 1 ? 66 : n === 3 ? 105 : 88;
  top.forEach((x, i) => {
    const row = (i / cols) | 0,
      inRow = Math.min(cols, n - row * cols),
      gap = 900 / inRow,
      X = W / 2 + ((i % cols) - (inRow - 1) / 2) * gap,
      Y = rows > 1 ? 470 + row * 265 : cy;
    face(pics[i], X, Y, r, '#e0b43c');
    if (hat) g.drawImage(hat, X - r * 1.15, Y - r * 1.85, r * 2.3, r * 1.15);
    text(name(x), X, Y + r + (n === 1 ? 74 : rows > 1 ? 40 : 52), n === 1 ? 92 : n < 4 ? 58 : 42, '#fff', plain, 900, gap - 20);
  });
  text(t(`${top[0].pt} 分`), W / 2, n === 1 ? 956 : 940, 54, '#ffdf7e', plain, 900);
  // 第二、三名
  let y = 1010;
  pod.forEach((x, i) => {
    const X = pod.length === 1 ? W / 2 : i ? 780 : 300;
    g.fillStyle = 'rgba(70,5,12,.55)';
    g.beginPath();
    g.rect(X - 215, y, 430, 130);
    g.fill();
    face(pics[n + i], X - 145, y + 65, 44, lkCol(x.id));
    g.textAlign = 'left';
    text(name(x), X - 80, y + 45, 42, '#fff', plain, 700, 280);
    text(`${t(x.no === 2 ? '第二名' : '第三名')}　${t(`${x.pt} 分`)}`, X - 80, y + 95, 32, '#ffdf7e', plain, 500, 280);
    g.textAlign = 'center';
  });
  if (rest.length) text(`${t('一齊玩')}：${rest.map(name).join('、')}`, W / 2, 1195, 34, '#ffe9e4', plain, 500);
  if (test) {
    g.fillStyle = '#ffd23f';
    g.fillRect(0, 1225, W, 90);
    text(t('測試圖片，唔係真結果'), W / 2, 1272, 54, '#5a0a10', plain, 900);
  } else text(t('恭喜發財'), W / 2, 1275, 72, '#ffdf7e', fancy, 400);
  text('LunarBox', W / 2, 1350, 34, '#ffe9e4', plain, 500);
  // 用 data: 圖片：WeChat 內置瀏覽器不能下載，也不認得 blob:，但可以長按儲存
  return c.toDataURL('image/jpeg', 0.92);
}
function luckOpen(fresh) {
  if (!lkRoom()?.lk?.show || document.querySelector('dialog')) return;
  const e = document.createElement('dialog');
  e.id = 'luckd';
  e.className = 'pop';
  e.setAttribute('aria-label', '今晚財神');
  e.innerHTML = `<div class="lki"><p role="status">整緊張圖…</p></div><p class="lkh" hidden><b>長按張圖，揀「儲存圖片」或者「發送給朋友」</b></p>${WECHAT ? '' : '<a class="b go" hidden>下載張圖</a>'}<button data-x>關閉</button>`;
  e.addEventListener('click', (v) => (v.target === e || v.target.closest('[data-x]')) && e.close());
  e.addEventListener('close', () => e.remove());
  document.body.append(e);
  e.showModal();
  const wait = calm() || !fresh ? 0 : 900; // 揭曉之前留一下懸念
  Promise.all([luckImage(), new Promise((r) => setTimeout(r, wait))])
    .then(([src]) => {
      if (!e.isConnected) return;
      const im = new Image(),
        a = e.querySelector('a');
      im.alt = `${LuckRules.total(lkRoom())
        .filter((x) => x.no === 1)
        .map((x) => lkWho(x.id).name)
        .join('、')}係今晚財神`;
      im.src = src;
      e.querySelector('.lki').replaceChildren(im);
      e.querySelector('.lkh').hidden = false;
      if (a) Object.assign(a, { href: src, download: inRoom() ? 'LunarBox.jpg' : 'LunarBox-test.jpg', hidden: false });
      if (fresh) {
        snd('party');
        fireworks();
      }
    })
    .catch(() => {
      if (e.isConnected) e.querySelector('.lki').textContent = '整唔到張圖，請關閉再試。';
    });
}
// 有人按了揭曉：不在遊戲中的手機即刻打開；正在玩的人，回到這些頁才打開
const afterLuck = () => {
  if (!inRoom() || NET.st !== 'on') return;
  const mark = `${NET.code}:${NET.room.lk?.show?.at || 0}`;
  let was = '';
  try {
    was = localStorage.getItem(LKKEY) || '';
  } catch {}
  if (was === mark) return;
  const known = was.startsWith(NET.code + ':'), // 剛入房的人不用補看上一次
    open = known && !!NET.room.lk?.show;
  if (open && (busy || document.querySelector('dialog, .thr') || !['home', 'luck', 'settle', 'tally', 'players'].includes(cur()))) return;
  try {
    localStorage.setItem(LKKEY, mark);
  } catch {
    return;
  }
  if (open) luckOpen(1);
};

/* ---------- 接上房間 ---------- */
ROOMY.push('luck');
NAME.luck = '今晚財神';
V.luck = luckTest;
LV0.luck = () =>
  NET.test
    ? luckTest()
    : `${head('今晚財神')}${roomCard()}<p class="on-red">要先開房，同親友一齊玩先會計分。</p><button class="solo" data-a="luckt"><b>一個人試試</b><small>睇排名、揭曉同埋張圖，唔使開房</small></button>${lkRules()}`;
RV.luck = luckPage;
Object.assign(RA, {
  crown() {
    send({ k: 'crown' });
  },
  lkimg() {
    luckOpen();
    return 1;
  },
  luck0() {
    if (sure2('luck0')) send({ k: 'luck0' });
  },
});
JA.luckt = () => {
  NET.test = 1;
  scrollTo(0, 0);
};
// 測試模式的按鈕，只改這部手機的資料
const lkTestActs = {
  crown() {
    const show = { at: Date.now(), by: 0 };
    if (LKT.demo) LKT.show = show;
    else S.lk.show = show;
    luckOpen(1);
  },
  lkimg: RA.lkimg,
  luck0() {
    if (sure2('luck0')) S.lk = null;
  },
  lkdemo() {
    LKT.demo = +!LKT.demo;
    LKT.show = null;
    scrollTo(0, 0);
  },
};
// motion.js 在這個檔案之後才載入
addEventListener('DOMContentLoaded', () => {
  Object.assign(A, lkTestActs); // actions.js 也在之後
  afterDraw.push(afterLuck);
});
