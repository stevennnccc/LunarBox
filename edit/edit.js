// 編輯頁：左邊的欄位、修改紀錄和 commit
import { parse, plain, patch, merge, diff, same } from './source.js';
import * as gh from './github.js';
import * as pv from './preview.js';

const FILES = [
    'data/places.js',
    'data/cards.js',
    'data/festival.js',
    'data/odds.js',
    'data/money.js',
    'data/final.js',
    'data/eggs.js',
    'data/notice.js',
    'data/words.js',
    'css/style.css',
  ],
  DRAFT = 'lunarbox-edit-draft';
const $ = (id) => document.getElementById(id),
  E = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'),
  copy = (x) => JSON.parse(JSON.stringify(x));

// base 是 GitHub 上的版本，data 是加上了修改的版本。兩者都是 { C, GC, LOTS, … }
let base = null,
  data = null,
  tab = 'map',
  mode = 'pick',
  past = [],
  lastEdit = '';

const read = (text) =>
  Object.assign({}, ...FILES.map((p) => Object.fromEntries(Object.entries(parse(p, text[p])).map(([k, n]) => [k, plain(n)]))));
const get = (path, from = data) => path.split('.').reduce((o, k) => o?.[k], from);
const put = (path, v) => {
  const k = path.split('.'),
    last = k.pop();
  k.reduce((o, x) => o[x], data)[last] = v;
};

/* ---------- 內容的規則 ---------- */
const buyable = (i) => 'pt'.includes(data.C[i][1]);
// 這幾類格子的名稱也寫在遊戲程式和規則頁，只在這裡改會前後不一
const FIXED = 'sqgcfhk';
const KIND = {
  s: '起點',
  q: '差館',
  g: '抽利是',
  c: '求籤',
  f: '買道具',
  h: '賽馬',
  k: '魚蝦蟹',
  y: '贏走獎池',
  x: '繳費',
  b: '領車馬費',
  j: '去差館',
  t: '交通',
};
const EFF = {
  get: ['收錢', 'm', 1, '元'],
  pay: ['付錢', 'm', -1, '元'],
  all: ['每人付你', 'each', 1, '元'],
  treat: ['你付每人', 'each', -1, '元'],
  go: ['去某一格', 'go', 0],
  back: ['後退', 'back', 1, '格'],
  low: ['落後的一半人收（其他人收 100）', 'low', 1, '元'],
  fix: ['每層樓付', 'fix', 1, '元'],
  near: ['去最近的交通', 'near'],
  half: ['半價買一間舖', 'half'],
  up: ['免費起一層樓', 'up'],
  down: ['首富拆一層樓', 'down'],
  item: ['得一件道具', 'item'],
  free: ['得保釋紙', 'free'],
  jail: ['去差館', 'jail'],
  every: ['人人有份收', 'all', 1, '元'],
  last: ['派給總資產最低的人（自己最低就自己收）', 'last', 1, '元'],
  lots: ['自己每間舖收', 'lots', 1, '元'],
  rnd: ['碰運氣，抽中多少收多少', 'rnd'],
  pick: ['二選一', 'pick'],
  pot: ['取走獎池的一部分', 'pot', 1, '%'],
  swap: ['同第一名交換位置', 'swap'],
  home: ['去自己最貴的舖', 'home'],
  march: ['人人向前', 'march', 1, '格'],
  again: ['再擲一次', 'again'],
  slow: ['下次一粒骰', 'slow'],
  it: ['得到指定道具', 'it'],
};
// 新選這些效果時用的內容
const EFFNEW = {
  rnd: [0, 80, 150, 400],
  pick: [
    ['收 120', { m: 120 }],
    ['一半機會收 300', { rnd: [0, 300] }],
  ],
  it: 5,
  pot: 20,
  march: 3,
  back: 3,
  go: 0,
  lots: 30,
};
const effOf = (e) => {
  const [k, v] = Object.entries(e)[0];
  return [
    k === 'm' ? (v < 0 ? 'pay' : 'get') : k === 'each' ? (v < 0 ? 'treat' : 'all') : k === 'all' ? 'every' : k,
    typeof v === 'number' ? Math.abs(v) : v,
  ];
};
const TRIPLE = { fire: 'FIRE', food: 'FOOD' },
  TRIPLES = Object.values(TRIPLE);
const DECK = { LOTS: '求籤', LAIS: '利是' };
// 有「效果」的內容。broom 是「大掃除」的記號，年初一會換成 NOBROOM，改效果時要保留
const EFFECT = /^(?:(?:LOTS|LAIS|GIFT)\.\d+|NOBROOM)\.2/;
const setEff = (card, e) => (card[2] = card[2].broom ? { ...e, broom: 1 } : e);

// 改了三倍租金的舖位名單，文字裡的同一串名稱一齊改
function setTriple(k, list) {
  const old = data[k].join('、'),
    now = list.join('、');
  data[k] = list;
  if (!old || !now) return;
  for (const n of data.NEWS) n[1] = n[1].replace(old, now);
  for (const x in data.EVT) data.EVT[x] = data.EVT[x].replace(old, now);
}
// 改了終局的數字，標題下的說明和詳細說明裡第一個相同的數字跟著改（step 寫在 give 之後，所以改最後一個）
function setFinal(p, v) {
  const i = p.split('.')[1],
    old = get(p);
  put(p, v);
  for (const j of [1, 4]) {
    const q = `FINAL.${i}.${j}`;
    const num = new RegExp(`(^|[^\\d.])(${String(old).replace('.', '\\.')})(?![\\d.])`, 'g'),
      at = [...get(q).matchAll(num)].map((x) => x.index + x[1].length),
      n = p.endsWith('.step') ? at.at(-1) : at[0];
    if (n !== undefined) put(q, get(q).slice(0, n) + v + get(q).slice(n + String(old).length));
    const t = document.querySelector(`[data-p="${q}"]`);
    if (t) t.value = get(q);
  }
}
function rename(i, to) {
  const from = data.C[i][0];
  data.C[i][0] = to;
  if (buyable(i))
    for (const k of TRIPLES)
      if (data[k].includes(from))
        setTriple(
          k,
          data[k].map((x) => (x === from ? to : x)),
        );
}
// 原本的地名現在叫什麼？
const nowName = (n) => data.C[base.C.findIndex((c) => c[0] === n)]?.[0] ?? n;
// 三倍租金名單只是跟著改名，沒有另外增減舖位
const follows = (c) => {
  const k = c.path.split('.')[0];
  return TRIPLES.includes(k) && same(base[k].map(nowName), data[k]);
};
// 合併之後，名單裡可能有已經不存在的地名
const tidy = (d) => {
  for (const k of TRIPLES) d[k] = d[k].filter((n) => d.C.some((c) => c[0] === n));
  return d;
};
// 改名之後，還有哪些句子寫著舊名？
const texts = () => [
  ...['LOTS', 'LAIS', 'NEWS'].flatMap((k) => data[k].map((_, i) => `${k}.${i}.1`)),
  ...['EVT', 'BAN'].flatMap((k) => Object.keys(data[k]).map((i) => `${k}.${i}`)),
  ...data.ZOO.map((_, i) => `ZOO.${i}.2`),
  ...Object.keys(data.FDAY).map((k) => `FDAY.${k}.e`),
  ...data.GIFT.map((_, i) => `GIFT.${i}.1`),
];
const stale = (i) => {
  const old = base.C[i]?.[0];
  return !old || old === data.C[i][0] || data.C.some((c) => c[0] === old) ? [] : texts().filter((p) => get(p).includes(old));
};

/* ---------- 欄位 ---------- */
// data-p 是內容的位置，data-s 是預覽要顯示的畫面
const txt = (p, label, { max = 40, area, cls = '' } = {}) =>
  `<label class="fd ${cls}" data-w="${p}"><span>${label}</span>${
    area
      ? `<textarea data-p="${p}" maxlength="${max}" rows="2">${E(get(p))}</textarea>`
      : `<input data-p="${p}" maxlength="${max}" value="${E(get(p))}">`
  }<em></em></label>`;
const num = (p, label, { min = 1, max = 9999, step = 1, unit = '', cls = '', dec = '' } = {}) =>
  `<label class="fd n ${cls}" data-w="${p}"><span>${label}</span><i><input data-p="${p}" data-min="${min}" data-max="${max}" data-step="${step}" ${dec && 'data-dec="1"'} inputmode="${dec ? 'decimal' : 'numeric'}" maxlength="5" value="${E(get(p))}">${unit}</i><em></em></label>`;
const pic = (p) =>
  `<button class="pic" data-do="pic" data-i="${p}" data-w="${p}" aria-label="更換圖案">${pv.icon(get(p))}<small>換圖</small></button>`;
const color = (p, label) =>
  `<label class="fd c" data-w="${p}"><span>${label}</span><input type="color" data-p="${p}" value="${full(get(p))}"><em></em></label>`;
const full = (c) => (c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c);

const EGGFX = { lai: '派利是', fire: '全場煙花', card: '抽利是卡' };
const FORM = {
  map() {
    const zone = [
      [0, 10, '上排'],
      [10, 20, '右排'],
      [20, 30, '下排'],
      [30, 40, '左排'],
    ];
    // K 是資料的名稱，at 是第一格在遊戲裡的編號
    const item = (K, i, at, name) => {
      const [n, k, v, g] = data[K][i];
      return `<div class="item" data-s="place:${at + i}" style="--g:${data.GC[g] || '#8a7f80'}">${pic(`${K}.${i}.4`)}<div class="fs">${
        FIXED.includes(k)
          ? `<div class="fixed"><b>${E(n)}</b><small>${name}，${KIND[k]}。遊戲程式也用到這個名稱，所以不能在這裡改名。</small></div>`
          : txt(`${K}.${i}.0`, `${name}${KIND[k] ? `，${KIND[k]}` : ''}`, { max: 6 })
      }${v ? num(`${K}.${i}.2`, k === 'x' ? '要付' : '舖價', { min: 20, max: 2000, step: 20, unit: '元' }) : ''}${k === 'p' ? txt(`${K}.${i}.5`, '生意', { max: 8 }) : ''}${K === 'C' ? `<p class="warn stale" data-old="${i}" hidden></p>` : ''}</div></div>`;
    };
    return `<p class="lead">在「點選修改」模式直接點遊戲地圖，就會跳到那一格。</p>${zone
      .map(
        ([a, b, t]) =>
          `<h2>${t}</h2>${data.C.slice(a, b)
            .map((_, j) => item('C', a + j, 0, `第 ${a + j + 1} 格`))
            .join('')}`,
      )
      .join('')}<h2>大地圖多出的格</h2><p class="lead">開局選「大地圖」或「特大地圖」才會出現。</p>${data.MORE.map((x, i) =>
      item('MORE', i, data.C.length, `在${E(data.C[x[6]][0])}之後`),
    ).join('')}<h2>特大地圖再多出的格</h2><p class="lead">只有開局選「特大地圖」才會出現。</p>${data.EXTRA.map((x, i) =>
      item('EXTRA', i, data.C.length + data.MORE.length, `在${E(data.C[x[6]][0])}之後`),
    ).join('')}<h2>顏色區</h2><p class="lead">同一種顏色有兩間就可以起樓。</p><div class="grid">${Object.keys(data.GC)
      .map(
        (g) =>
          `<div class="sw" data-s="map">${color(
            `GC.${g}`,
            [...data.C, ...data.MORE, ...data.EXTRA]
              .filter((x) => x[3] === g)
              .map((x) => E(x[0]))
              .join('、'),
          )}</div>`,
      )
      .join('')}</div>`;
  },
  LOTS: () => deck('LOTS'),
  LAIS: () => deck('LAIS'),
  news: () =>
    `<p class="lead">每輪開始時抽一件。這裡可以改文字和圖案，但金額和倍數由遊戲程式決定，改了文字不會改變效果。</p>${data.NEWS.map(
      (x, i) => {
        const k = x[2],
          t = TRIPLE[k];
        return `<div class="item" data-s="news:${i}">${pic(`NEWS.${i}.3`)}<div class="fs">${txt(`NEWS.${i}.0`, '標題', { max: 8 })}${txt(`NEWS.${i}.1`, '說明', { max: 40, cls: 'w' })}${txt(`EVT.${k}`, '按「看效果」時的詳細說明', { max: 90, area: 1, cls: 'w' })}${data.BAN[k] !== undefined ? txt(`BAN.${k}`, '地圖中間的提示', { max: 20, cls: 'w' }) : ''}${
          t
            ? `<fieldset class="w" data-w="${t}"><legend>哪些舖位租金三倍</legend>${data.C.map((c, j) => [c, j])
                .filter(([c]) => c[1] === 'p')
                .map(
                  ([c]) =>
                    `<button data-do="triple" data-i="${t}" data-n="${E(c[0])}" aria-pressed="${data[t].includes(c[0])}">${data[t].includes(c[0]) ? '✓ ' : ''}${E(c[0])}</button>`,
                )
                .join('')}</fieldset>`
            : ''
        }</div></div>`;
      },
    ).join('')}`,
  more: () =>
    `<h2>道具</h2><p class="lead">在年宵花市買。這裡可以改名稱、價錢和說明，效果由遊戲程式決定。</p>${data.IT.map(
      (x, i) =>
        `<div class="item" data-s="item">${pic(`IT.${i}.1`)}<div class="fs">${txt(`IT.${i}.0`, '名稱', { max: 5 })}${num(`IT.${i}.2`, '價錢', { min: 10, max: 2000, step: 10, unit: '元' })}${txt(`IT.${i}.3`, '說明', { max: 24, cls: 'w' })}</div></div>`,
    ).join('')}<h2>馬場的馬</h2>${data.HORSE.map(
      (x, i) =>
        `<div class="item flat" data-s="horse"><div class="fs">${txt(`HORSE.${i}.0`, `${i + 1} 號馬`, { max: 6 })}${color(`HORSE.${i}.1`, '顏色')}</div></div>`,
    ).join(
      '',
    )}<h2>樓層名稱</h2><div class="item flat" data-s="level"><div class="fs">${data.LV.map((x, i) => txt(`LV.${i}`, i ? (i > 3 ? '最高級' : `第 ${i} 級`) : '未起樓', { max: 5 })).join('')}</div></div>`,
  fest: () =>
    `<p class="lead">這裡改的是文字。生肖能力和節日效果的數字由遊戲程式決定，<b>改了文字不會改變效果</b>。年初一的日期跟天文台，不能在這裡改。</p><h2>節日</h2>${Object.entries(
      data.FDAY,
    )
      .map(
        ([k, x]) =>
          `<div class="item flat" data-s="fday:${k}"><div class="fs"><div class="fixed"><b>${E(x.t)}</b></div>${txt(`FDAY.${k}.w`, '賀詞', { max: 20, cls: 'w' })}${txt(`FDAY.${k}.e`, '特別效果的說明', { max: 50, area: 1, cls: 'w' })}</div></div>`,
      )
      .join(
        '',
      )}<h2>年初一抽到「大掃除」</h2><p class="lead">年初一不可以掃地，所以會換成這張。這裡的效果是真的，會改變遊戲。</p><div class="item flat" data-s="broom"><div class="fs">${card('NOBROOM')}</div></div><h2>生肖</h2>${data.ZOO.map(
      (x, i) =>
        `<div class="item flat" data-s="zoo:${i}"><div class="fs"><div class="fixed"><b>${E(x[0])}</b></div>${txt(`ZOO.${i}.1`, '祝福', { max: 6 })}${txt(`ZOO.${i}.2`, '能力的說明', { max: 24, cls: 'w' })}</div></div>`,
    ).join('')}<h2>搶埋單：搶贏的人講的話</h2><p class="lead">每次隨機一句。</p>${data.BILLSAY.map(
      (x, i) =>
        `<div class="item flat" data-s="say:${i}"><div class="fs">${txt(`BILLSAY.${i}`, `第 ${i + 1} 句`, { max: 16, cls: 'w' })}</div>${del('BILLSAY', i)}</div>`,
    ).join(
      '',
    )}<button class="add" data-do="add" data-i="BILLSAY">＋ 加一句</button><h2>搶埋單：回禮</h2><p class="lead">埋單的人隨機得到一份。這裡的效果是真的，會改變遊戲。</p>${data.GIFT.map(
      (x, i) =>
        `<div class="item flat" data-s="gift:${i}"><div class="fs">${card(`GIFT.${i}`, ['get', 'item', 'free'])}</div>${del('GIFT', i)}</div>`,
    ).join('')}<button class="add" data-do="add" data-i="GIFT">＋ 加一份回禮</button>`,
  money: () =>
    `<p class="lead">這些數字會真正改變遊戲。租金愈高，愈容易有人破產。</p><h2>本金和起點</h2><div class="item flat" data-s="start"><div class="fs">${num('MONEY.start', '開局本金', { min: 500, max: 9000, step: 100, unit: '元' })}${num('MONEY.go', '經過起點領', { min: 10, max: 2000, step: 10, unit: '元' })}${num('MONEY.goBig', '大地圖經過起點領', { min: 10, max: 2000, step: 10, unit: '元' })}${num('MONEY.goMax', '特大地圖經過起點領', { min: 10, max: 2000, step: 10, unit: '元' })}</div></div><h2>舖位租金</h2><p class="lead">是舖價的百分之幾。舖價在「地圖」分頁改。</p><div class="item flat" data-s="rent"><div class="fs">${data.RENT.map(
      (_, i) => num(`RENT.${i}`, data.LV[i], { min: 1, max: 500, unit: '%' }),
    ).join('')}</div></div><h2>交通租金</h2><div class="item flat" data-s="ride"><div class="fs">${data.RIDE.map((_, i) =>
      num(`RIDE.${i}`, `有 ${i + 1} 條`, { min: 10, max: 2000, step: 10, unit: '元' }),
    ).join(
      '',
    )}</div></div><h2>終局：收爐倒數</h2><p class="lead">改了數字，標題下的說明和規則頁的標籤會跟著改。和全城大事相乘之後，租金最多 ${data.RENTCAP} 倍。</p>${data.FINAL.map(
      (x, i) =>
        `<div class="item" data-s="final:${i}">${pic(`FINAL.${i}.3`)}<div class="fs">${txt(`FINAL.${i}.0`, '標題', { max: 8 })}${Object.keys(
          FINUM,
        )
          .filter((k) => x[5][k] !== undefined)
          .map((k) => num(`FINAL.${i}.5.${k}`, ...FINUM[k]))
          .join(
            '',
          )}${txt(`FINAL.${i}.1`, '說明', { max: 40, cls: 'w' })}${txt(`FINAL.${i}.4`, '規則和「看效果」的說明（不用寫數字）', { max: 90, area: 1, cls: 'w' })}</div></div>`,
    ).join(
      '',
    )}<h2>收爐獎金</h2><div class="item flat" data-s="start"><div class="fs">${num('FINBONUS.set', '每集齊一套同色', { min: 10, max: 2000, step: 10, unit: '元' })}${num('FINBONUS.hotel', '每間大酒樓', { min: 10, max: 2000, step: 10, unit: '元' })}</div></div>`,
  odds: () =>
    `<p class="lead">數字是「1 賠多少」。改了之後，計算、賭枱和規則頁會一起更新。規則頁寫明賠率跟澳門規章，改了就不再一樣。</p><h2>玩法</h2><div class="grid">${Object.keys(
      data.ODDS,
    )
      .map((k) => `<div class="item flat" data-s="odds">${num(`ODDS.${k}`, k, { max: 999, unit: '倍' })}</div>`)
      .join('')}</div><h2>點數總和</h2><div class="grid">${SUMS.map(
      (g) =>
        `<div class="item flat" data-s="odds">${num(`SUM.${g[0]}`, g.length > 2 ? '9 至 12' : g.join('、'), { max: 999, unit: '倍' })}</div>`,
    ).join('')}</div>`,
  egg: () =>
    `<p class="warn">這些內容會公開在 GitHub，請不要寫親友的真實姓名、地址或資料。寫給親友的祝福，請在遊戲開局前的「藏彩蛋」填，只會留在自己的手機。</p><p class="lead">玩家藏彩蛋時可以選的範本。同一個類別可以有幾句，按「換一句」會輪流出現。第一個類別也用來補位：玩家藏得不夠時，系統會自動藏幾個。</p>${data.EGG0.map(
      (x, i) =>
        `<div class="item" data-s="egg:${i}">${pic(`EGG0.${i}.a`)}<div class="fs">${txt(`EGG0.${i}.n`, '類別', { max: 6 })}<label class="fd" data-w="EGG0.${i}.e"><span>驚喜</span><select data-p="EGG0.${i}.e">${Object.entries(
          EGGFX,
        )
          .map(([k, n]) => `<option value="${k}" ${k === x.e ? 'selected' : ''}>${n}</option>`)
          .join('')}</select><em></em></label>${txt(`EGG0.${i}.w`, '祝福語', { max: 40, cls: 'w' })}</div>${del('EGG0', i)}</div>`,
    ).join('')}<button class="add" data-do="add" data-i="EGG0">＋ 加一句</button>`,
  words: () =>
    `<p class="lead">每組兩個詞，平民和臥底各拿一個，哪邊拿哪個由系統抽。選相似但不同的東西，最好兩個都可以用同一句話形容。</p><p class="warn">這些內容會公開在 GitHub，請不要寫親友的名字。</p>${data.WORDS.map(
      (_, i) =>
        `<div class="item flat" data-s="words:${i}"><div class="fs">${txt(`WORDS.${i}.0`, `第 ${i + 1} 組`, { max: 8 })}${txt(`WORDS.${i}.1`, '相似的詞', { max: 8 })}</div>${del('WORDS', i, 10)}</div>`,
    ).join('')}<button class="add" data-do="add" data-i="WORDS">＋ 加一組</button>`,
  notice: () =>
    `<p class="lead">顯示在規則頁。Commit 時會同時更新 README 裡的同一段。</p>${data.NOTICE.map(
      (x, i) =>
        `<div class="item flat" data-s="notice"><div class="fs">${txt(`NOTICE.${i}`, `第 ${i + 1} 點`, { max: 200, area: 1, cls: 'w' })}</div>${data.NOTICE.length > 1 ? `<button class="del" data-do="del" data-i="NOTICE.${i}">刪除</button>` : ''}</div>`,
    ).join('')}<button class="add" data-do="add" data-i="NOTICE">＋ 加一點</button>`,
  theme: () =>
    `<p class="lead">手機設定了深色模式的人，會看到深色那一組。</p>${['light', 'dark']
      .map(
        (m) =>
          `<h2>${m === 'light' ? '淺色模式' : '深色模式'}</h2><div class="grid">${Object.entries(THEMES)
            .map(([k, n]) => [`THEME.${k}${m === 'light' ? 0 : 1}`, n])
            .filter(([p]) => get(p))
            .map(([p, n]) => `<div class="sw" data-s="theme:${m}">${color(p, n)}</div>`)
            .join('')}</div>`,
      )
      .join('')}`,
};
// 終局可以改的數字
const FINUM = {
  rent: ['租金', { min: 1, max: 5, unit: '倍', dec: 1 }],
  give: ['每人派', { min: 10, max: 2000, step: 10, unit: '元' }],
  step: ['每低一個名次多派', { min: 10, max: 2000, step: 10, unit: '元' }],
  help: ['最後一名最少收', { min: 10, max: 2000, step: 10, unit: '元' }],
  gap: ['最後一名收差距的', { min: 1, max: 100, unit: '%' }],
  pot: ['獎池加', { min: 10, max: 2000, step: 10, unit: '元' }],
};
const THEMES = {
  red: '背景',
  deep: '深色按鈕',
  paper: '卡片底色',
  ink: '文字',
  soft: '次要文字',
  pink: '普通按鈕',
  line: '框線',
  gold: '主要按鈕（兩個模式共用）',
  win: '贏錢數字',
  lose: '輸錢數字',
};
const SUMS = [
  [9, 10, 11, 12],
  [8, 13],
  [7, 14],
  [6, 15],
  [5, 16],
  [4, 17],
];
const sumGroup = (n) => SUMS.find((g) => g.includes(+n)) || [+n];
const del = (k, i, min = 1) => (data[k].length > min ? `<button class="del" data-do="del" data-i="${k}.${i}">刪除</button>` : '');
// 一張有效果的卡片：標題、內容、效果。kinds 是可以選的效果
function card(p, kinds = Object.keys(EFF)) {
  const [e, v] = effOf(get(p)[2]),
    [, , sign, unit] = EFF[e] || [];
  return `${txt(`${p}.0`, '標題', { max: 8 })}${txt(`${p}.1`, '內容', { max: 28, cls: 'w' })}<label class="fd" data-w="${p}.2"><span>效果</span><select data-eff="${p}">${kinds
    .map((q) => `<option value="${q}" ${q === e ? 'selected' : ''}>${EFF[q][0]}</option>`)
    .join('')}</select><em></em></label>${
    e === 'go'
      ? `<label class="fd"><span>去哪裡</span><select data-go="${p}">${data.C.map((c, j) => `<option value="${j}" ${j === v ? 'selected' : ''}>${j + 1}．${E(c[0])}</option>`).join('')}</select><em></em></label>`
      : sign
        ? `<label class="fd n"><span>${{ 格: '步數', '%': '百分比' }[unit] || '金額'}</span><i><input data-amt="${p}" data-min="1" data-max="${{ 格: 12, '%': 100 }[unit] || 2000}" data-step="1" inputmode="numeric" maxlength="4" value="${v}">${unit}</i><em></em></label>`
        : e === 'it'
          ? `<label class="fd"><span>哪一件</span><select data-kind="${p}">${data.IT.map((x, j) => `<option value="${j}" ${j === v ? 'selected' : ''}>${E(x[0])}</option>`).join('')}</select><em></em></label>`
          : e === 'rnd'
            ? `<p class="note w">每次由 ${v.join('、')} 之中隨機抽一個。</p>`
            : e === 'pick'
              ? `<p class="note w">玩家二選一：${v.map(([t]) => `「${E(t)}」`).join('或')}。</p>`
              : ''
  }`;
}
const deck = (k) =>
  `<p class="lead">「效果」決定遊戲裡實際發生的事，「內容」只是文字。改了金額，內容裡相同的數字會跟著改。</p>${data[k]
    .map(
      (x, i) =>
        `<div class="item flat" data-s="${k}:${i}"><div class="fs">${card(`${k}.${i}`)}${x[2].broom ? '<p class="note w">年初一會換成另一張，可以在「節日」分頁改，所以這張不能刪除。</p>' : ''}</div>${x[2].broom ? '' : del(k, i, 5)}</div>`,
    )
    .join('')}<button class="add" data-do="add" data-i="${k}">＋ 加一張${DECK[k]}</button>`;

const TABS = {
  map: ['地圖', ['C', 'MORE', 'EXTRA', 'GC']],
  LOTS: ['求籤', ['LOTS']],
  LAIS: ['利是', ['LAIS']],
  news: ['全城大事', ['NEWS', 'EVT', 'BAN', 'FIRE', 'FOOD']],
  fest: ['節日', ['FDAY', 'NOBROOM', 'ZOO', 'BILLSAY', 'GIFT']],
  more: ['道具和馬', ['IT', 'HORSE', 'LV']],
  money: ['租金和金額', ['MONEY', 'RENT', 'RIDE', 'FINAL', 'FINBONUS']],
  odds: ['骰寶賠率', ['ODDS', 'SUM']],
  egg: ['彩蛋', ['EGG0']],
  words: ['臥底詞語', ['WORDS']],
  notice: ['使用須知', ['NOTICE']],
  theme: ['顏色', ['THEME']],
};
const FIRST = {
  map: 'map',
  LOTS: 'LOTS:0',
  LAIS: 'LAIS:0',
  news: 'news:0',
  fest: 'fday:d1',
  more: 'item',
  money: 'rent',
  odds: 'odds',
  egg: 'egg:0',
  words: 'words:0',
  notice: 'notice',
  theme: 'theme:light',
};
// 可以刪除的內容，刪除後預覽顯示旁邊那一項
const NEXT = { LOTS: 'LOTS', LAIS: 'LAIS', BILLSAY: 'say', GIFT: 'gift', EGG0: 'egg', WORDS: 'words' };

/* ---------- 修改清單 ---------- */
const cut = (v) => {
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return s.length > 60 ? s.slice(0, 60) + '…' : s;
};
const effText = (e) => {
  const [k, v] = effOf(e),
    [n, , sign, unit] = EFF[k] || [k];
  return k === 'go'
    ? `去${data.C[v]?.[0]}`
    : k === 'it'
      ? `得到${data.IT[v]?.[0]}`
      : k === 'rnd'
        ? `由 ${v.join('、')} 抽一個`
        : k === 'pick'
          ? `二選一：${v.map((x) => x[0]).join('／')}`
          : sign
            ? `${n} ${v} ${unit}`
            : n;
};
function describe({ path, from, to }) {
  const [k, i, j] = path.split('.'),
    row = (list, n) => `${n}「${list[i]?.[0] ?? ''}」`;
  if (Array.isArray(from) && Array.isArray(to) && (from.length !== to.length || path === 'WORDS')) {
    const name =
        {
          LOTS: '求籤',
          LAIS: '利是',
          EGG0: '彩蛋範本',
          NOTICE: '使用須知',
          WORDS: '誰是臥底的詞語',
          BILLSAY: '搶埋單的話',
          GIFT: '回禮',
          FIRE: '煙花匯演三倍租金',
          FOOD: '美食節三倍租金',
        }[k] || k,
      show = (x) => (k === 'WORDS' ? x.join('／') : typeof x === 'string' ? x : Array.isArray(x) ? x[0] : `${x.n}「${x.w}」`),
      less = from.filter((x) => !to.some((y) => same(x, y))).map(show),
      more = to.filter((x) => !from.some((y) => same(x, y))).map(show);
    return [
      name,
      less.length ? `少了或改了：${less.join('、')}` : `${from.length} 項`,
      more.length ? `加了或改成：${more.join('、')}` : `${to.length} 項`,
    ];
  }
  const label = {
    C: () => `${row(base.C, `第 ${+i + 1} 格`)}${{ 0: '名稱', 2: '價錢', 4: '圖案', 5: '生意' }[j]}`,
    MORE: () => `${row(base.MORE, '大地圖')}${{ 0: '名稱', 2: '價錢', 4: '圖案', 5: '生意' }[j]}`,
    EXTRA: () => `${row(base.EXTRA, '特大地圖')}${{ 0: '名稱', 2: '價錢', 4: '圖案', 5: '生意' }[j]}`,
    GC: () => '顏色區',
    LV: () => '樓層名稱',
    LOTS: () => `${row(base.LOTS, '求籤')}${['標題', '內容', '效果'][j]}`,
    LAIS: () => `${row(base.LAIS, '利是')}${['標題', '內容', '效果'][j]}`,
    NEWS: () => `${row(base.NEWS, '大事')}${{ 0: '標題', 1: '說明', 3: '圖案' }[j]}`,
    EVT: () => `大事「${base.NEWS.find((x) => x[2] === i)?.[0]}」詳細說明`,
    BAN: () => `大事「${base.NEWS.find((x) => x[2] === i)?.[0]}」地圖提示`,
    FIRE: () => '煙花匯演三倍租金',
    FOOD: () => '美食節三倍租金',
    FDAY: () => `節日「${base.FDAY[i]?.t}」${{ w: '賀詞', e: '效果說明' }[j]}`,
    NOBROOM: () => `年初一的「大掃除」${['標題', '內容', '效果'][i]}`,
    ZOO: () => `${row(base.ZOO, '生肖')}${{ 1: '祝福', 2: '能力說明' }[j]}`,
    BILLSAY: () => `搶埋單的話第 ${+i + 1} 句`,
    GIFT: () => `${row(base.GIFT, '回禮')}${['標題', '內容', '效果'][j]}`,
    IT: () => `${row(base.IT, '道具')}${{ 0: '名稱', 1: '圖案', 2: '價錢', 3: '說明' }[j]}`,
    HORSE: () => `${row(base.HORSE, '馬')}${['名稱', '顏色'][j]}`,
    MONEY: () => ({ start: '開局本金', go: '經過起點領', goBig: '大地圖經過起點領', goMax: '特大地圖經過起點領' })[i],
    RENT: () => `「${base.LV[i]}」租金（舖價的 %）`,
    RIDE: () => `有 ${+i + 1} 條交通的租金`,
    FINAL: () => `${row(base.FINAL, '終局')}${{ 0: '標題', 1: '說明', 3: '圖案', 4: '詳細說明' }[j] || FINUM[path.split('.')[3]]?.[0]}`,
    FINBONUS: () => `收爐獎金：${{ set: '同色', hotel: '大酒樓' }[i]}`,
    ODDS: () => `賠率「${i}」`,
    SUM: () => `總和 ${sumGroup(i).join('、')} 的賠率`,
    EGG0: () => `第 ${+i + 1} 個彩蛋範本${{ n: '類別', a: '圖案', w: '祝福語', e: '驚喜' }[j]}`,
    WORDS: () => `誰是臥底第 ${+i + 1} 組詞語`,
    NOTICE: () => `使用須知第 ${+i + 1} 點`,
    THEME: () => `顏色「${THEMES[i.replace(/\d+$/, '')] || i}」${/0$/.test(i) ? '' : '（深色模式）'}`,
  }[k];
  const eff = EFFECT.test(path);
  return [label ? label() : path, eff ? effText(from) : cut(from), eff ? effText(to) : cut(to)];
}
// 卡片效果例如 { m: 100 } 改成 { m: 200 } 時，當作整個效果改了
const changes = () => {
  const seen = new Set(),
    all = diff(base, data),
    // 加一組又刪一組，之後每一組的位置都變了：當作一項修改，不要逐組列出
    moved = all.filter((d) => d.path.startsWith('WORDS.')).length > 12;
  if (moved)
    all.splice(0, all.length, ...all.filter((d) => !d.path.startsWith('WORDS')), { path: 'WORDS', from: base.WORDS, to: data.WORDS });
  return all.flatMap((d) => {
    const eff = EFFECT.exec(d.path);
    if (/^THEME\.\w+?2$/.test(d.path) || (d.path.startsWith('SUM.') && !SUMS.some((g) => g[0] === +d.path.slice(4)))) return [];
    if (!eff) return [d];
    if (seen.has(eff[0])) return [];
    seen.add(eff[0]);
    return [{ path: eff[0], from: get(eff[0], base), to: get(eff[0]) }];
  });
};

/* ---------- 畫面 ---------- */
function render() {
  $('tabs').innerHTML = Object.entries(TABS)
    .map(
      ([k, [n, own]]) =>
        `<button data-tab="${k}" aria-pressed="${k === tab}">${n}${own.some((x) => !same(base[x], data[x])) ? '<i title="有修改"></i>' : ''}</button>`,
    )
    .join('');
  $('form').innerHTML = FORM[tab]();
  marks();
}
// 標出改過的欄位，更新上面的數目
function marks() {
  document.querySelectorAll('[data-w]').forEach((e) => {
    const old = get(e.dataset.w, base),
      on = !same(old, get(e.dataset.w));
    e.classList.toggle('chg', on);
    const em = e.querySelector('em');
    if (em && !e.classList.contains('bad'))
      em.textContent = on && old !== undefined && typeof old !== 'object' && !String(old).startsWith('#') ? `原本：${cut(old)}` : '';
  });
  document.querySelectorAll('[data-tab]').forEach((b) => {
    const on = TABS[b.dataset.tab][1].some((x) => !same(base[x], data[x]));
    if (on !== !!b.querySelector('i')) on ? b.insertAdjacentHTML('beforeend', '<i title="有修改"></i>') : b.querySelector('i').remove();
  });
  // 改了地名，提示還有哪些文字寫著舊名
  document.querySelectorAll('[data-old]').forEach((e) => {
    const i = +e.dataset.old,
      n = stale(i).length;
    e.hidden = !n;
    e.innerHTML = n
      ? `還有 ${n} 句文字寫著「${E(base.C[i][0])}」。<button data-do="fixname" data-i="${i}">一起改成「${E(data.C[i][0])}」</button>`
      : '';
  });
  const n = changes().length;
  $('review').disabled = !n;
  $('review').textContent = n ? `檢查並 Commit（${n}）` : '檢查並 Commit';
  $('undo').disabled = !past.length;
  if (n) status(`有 ${n} 項修改未 commit，已暫存在這部裝置`);
  else if (past.length || $('state').textContent.startsWith('有 ')) status('沒有未 commit 的修改');
}
const status = (t) => ($('state').textContent = t);
let tipT = 0;
function tip(t, hot) {
  $('tip').textContent = t;
  $('tip').classList.toggle('hot', !!hot);
  clearTimeout(tipT);
  if (hot) tipT = setTimeout(tip0, 5000);
}
const tip0 = () =>
  tip(mode === 'pick' ? '點地圖、卡片或賠率，就會跳到要改的地方。' : '試玩中，可以照常按遊戲的按鈕。這裡不會影響真正的房間和存檔。');

const store = () => {
  try {
    if (same(base, data)) localStorage.removeItem(DRAFT);
    else localStorage.setItem(DRAFT, JSON.stringify({ base, data }));
  } catch {
    status('這部裝置的儲存空間滿了，關閉前請先 commit');
  }
};
// 同一欄連續打字，當作一次修改來復原
function edit(id, fn, redraw) {
  if (id !== lastEdit || redraw) past.push(JSON.stringify(data));
  if (past.length > 200) past.shift();
  lastEdit = redraw ? '' : id;
  fn();
  store();
  if (redraw) keepPlace(render);
  else marks();
  pv.push(data);
}
const keepPlace = (fn) => {
  const f = document.querySelector('.form'),
    y = f.scrollTop,
    w = scrollY;
  fn();
  f.scrollTop = y;
  scrollTo(0, w);
};
function open(t, focus) {
  tab = t;
  render();
  document.querySelector('.form').scrollTop = 0;
  if (!focus) return pv.show(FIRST[t], data);
  pane('form');
  const e =
      document.querySelector(`[data-p="${CSS.escape(focus)}"]`) ||
      document.querySelector(`[data-w^="${CSS.escape(focus.replace(/\.\w+$/, '.'))}"]`),
    item = e?.closest('.item');
  item?.scrollIntoView({ block: 'center' });
  item?.classList.add('flash');
  e?.focus({ preventScroll: true });
  // 視窗不在最前面時不會觸發 focusin，所以直接切換預覽
  if (item?.dataset.s) pv.show(item.dataset.s, data);
}
const pane = (k) => {
  document.querySelector('.panes').dataset.show = k;
  document.querySelectorAll('[data-pane]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pane === k));
  if (k === 'game') fit();
};

/* ---------- 輸入 ---------- */
// 會被放進遊戲的 HTML，所以把有特別意思的半形符號換成全形
const clean = (s) => s.replace(/[<>&"]/g, (c) => ({ '<': '＜', '>': '＞', '&': '＆', '"': '”' })[c]).replace(/\s*\n\s*/g, '');
function check(e) {
  const p = e.dataset.p || '',
    v = e.value.trim();
  if (e.dataset.min) {
    const { min, max, step } = e.dataset;
    if (e.dataset.dec) return /^\d(\.\d)?$/.test(v) && +v >= +min && +v <= +max ? '' : `請填 ${min} 至 ${max}，最多一個小數位`;
    if (!/^\d+$/.test(v) || +v < +min || +v > +max) return `請填 ${min} 至 ${max} 的整數`;
    return +v % +step ? `要是 ${step} 的倍數` : '';
  }
  if (!v) return '不可以留空';
  const w = /^WORDS\.(\d+)\.([01])$/.exec(p);
  if (w && data.WORDS[w[1]][1 - w[2]] === clean(v)) return '兩個詞不可以一樣';
  return /^(C|MORE|EXTRA)\.\d+\.0$/.test(p) && ['C', 'MORE', 'EXTRA'].some((k) => data[k].some((c, i) => `${k}.${i}.0` !== p && c[0] === v))
    ? '已經有同名的格子'
    : '';
}
function onInput(e) {
  const p = e.dataset.p,
    amt = e.dataset.amt,
    box = e.closest('.fd');
  if (!p && !amt) return;
  const bad = e.type === 'color' ? '' : check(e);
  box.classList.toggle('bad', !!bad);
  if (bad) {
    box.querySelector('em').textContent = bad + '，暫時未套用';
    return;
  }
  const v = e.dataset.min ? +e.value : clean(e.value.trim());
  edit(p || amt, () => {
    if (amt) {
      const card = get(amt),
        [k, old] = effOf(card[2]),
        [, key, sign] = EFF[k];
      setEff(card, { [key]: v * sign });
      card[1] = card[1].replace(new RegExp(`(^|\\D)${old}(?!\\d)`), `$1${v}`);
      const t = document.querySelector(`[data-p="${amt}.1"]`);
      if (t) t.value = card[1];
    } else if (/^C\.\d+\.0$/.test(p)) rename(+p.split('.')[1], v);
    else if (/^FINAL\.\d+\.5\./.test(p)) setFinal(p, v);
    else if (p.startsWith('SUM.')) for (const n of sumGroup(p.slice(4))) data.SUM[n] = v;
    else if (/^THEME\.\w+1$/.test(p)) {
      put(p, v);
      if (get(p.slice(0, -1) + '2')) put(p.slice(0, -1) + '2', v);
    } else put(p, v);
  });
}
$('form').addEventListener('input', (e) => !e.isComposing && onInput(e.target));
$('form').addEventListener('compositionend', (e) => onInput(e.target));
$('form').addEventListener('change', (e) => {
  const t = e.target,
    c = t.dataset.eff || t.dataset.go || t.dataset.kind;
  if (c)
    edit(
      c,
      () => {
        const card = get(c);
        if (t.dataset.go) return setEff(card, { go: +t.value });
        if (t.dataset.kind) return setEff(card, { it: +t.value });
        const [, key, sign] = EFF[t.value],
          was = effOf(card[2])[1];
        setEff(card, { [key]: structuredClone(EFFNEW[key]) ?? (sign ? sign * (was > 9 ? was : 100) : 1) });
      },
      1,
    );
});
$('form').addEventListener('focusin', (e) => {
  const s = e.target.closest('[data-s]');
  if (s && mode === 'pick') pv.show(s.dataset.s, data);
});
// 填錯了又離開，就換回仍然有效的值
$('form').addEventListener('focusout', (e) => {
  const b = e.target.closest('.bad');
  if (!b) return;
  b.classList.remove('bad');
  e.target.value = e.target.dataset.p ? get(e.target.dataset.p) : effOf(get(e.target.dataset.amt)[2])[1];
  marks();
});

const NEW = {
  LOTS: () => ['上籤', '寫下發生什麼事', { m: 100 }],
  LAIS: () => ['利是', '寫下發生什麼事', { m: 100 }],
  BILLSAY: () => '新的一句',
  GIFT: () => ['回禮', '寫下收到什麼', { m: 100 }],
  EGG0: () => ({ n: data.EGG0.at(-1)?.n || '拜年', a: '利是', w: '新年快樂！', e: 'lai' }),
  NOTICE: () => '新的一點',
  WORDS: () => ['新詞語', '相似的詞'],
};
const DO = {
  add(k) {
    edit(k, () => data[k].push(NEW[k]()), 1);
    const e = [...document.querySelectorAll('#form .item input, #form .item textarea')].filter((x) =>
      x.dataset.p?.startsWith(k + '.' + (data[k].length - 1)),
    )[0];
    e?.focus();
    e?.select();
  },
  del(p) {
    const [k, i] = p.split('.');
    edit(p, () => data[k].splice(+i, 1), 1);
    pv.forget();
    pv.show(NEXT[k] ? `${NEXT[k]}:${Math.min(+i, data[k].length - 1)}` : FIRST[tab], data);
  },
  triple(k, b) {
    const n = b.dataset.n,
      has = data[k].includes(n);
    if (has && data[k].length === 1) return tip('最少要有一間舖。', 1);
    edit(k, () => setTriple(k, has ? data[k].filter((x) => x !== n) : [...data[k], n]), 1);
  },
  fixname(i) {
    const old = base.C[i][0];
    edit('fix' + i, () => stale(+i).forEach((p) => put(p, get(p).replaceAll(old, data.C[i][0]))), 1);
  },
  pic(p) {
    box(
      `<h2>選一個圖案</h2><div class="icons">${pv
        .icons()
        .map((k) => `<button data-ic="${E(k)}" aria-pressed="${k === get(p)}">${pv.icon(k)}<small>${E(k)}</small></button>`)
        .join('')}</div><button data-x>取消</button>`,
    ).onclick = (e) => {
      const b = e.target.closest('[data-ic]');
      if (!b) return;
      edit(p, () => put(p, b.dataset.ic), 1);
      $('box').close();
    };
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('x' in d) $('box').close();
  else if (d.tab) open(d.tab);
  else if (d.do) DO[d.do](d.i, b);
  else if (d.pane) pane(d.pane);
  else if (d.mode) {
    mode = d.mode;
    seg(b);
    tip0();
    pv.forget();
    if (mode === 'pick') pv.show(FIRST[tab], data);
  } else if (d.size) {
    $('stage').dataset.size = d.size;
    seg(b);
    fit();
  }
});
const seg = (b) => b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
$('undo').onclick = () => {
  if (!past.length) return;
  data = JSON.parse(past.pop());
  lastEdit = '';
  store();
  keepPlace(render);
  pv.push(data);
};

/* ---------- 預覽 ---------- */
function fit() {
  const s = $('stage'),
    f = $('game'),
    desk = s.dataset.size === 'desk',
    k = desk ? Math.min(1, s.clientWidth / 1200) : 1;
  f.style.width = desk ? '1200px' : '';
  f.style.height = desk ? s.clientHeight / k + 'px' : '';
  f.style.transform = desk ? `scale(${k})` : '';
}
addEventListener('resize', fit);
function loaded() {
  try {
    pv.attach($('game'));
  } catch (e) {
    console.error(e);
    return tip('預覽暫時用不到，但仍然可以修改和 commit。', 1);
  }
  const doc = $('game').contentDocument;
  doc.addEventListener(
    'click',
    (e) => {
      if (mode !== 'pick') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      // 地圖的放大縮小在點選模式也要可以用
      if (e.target.closest('.zm,.zb')) return pv.camera(e.target.closest('button').dataset.a);
      if (pv.moved()) return;
      const hit = pv.pick(e.target);
      if (hit) open(hit.tab, hit.focus);
      else tip('這部分不能在這裡改。想按遊戲的按鈕，請切換到「試玩」。', 1);
    },
    true,
  );
  pv.forget();
  if (data) {
    if ($('form').firstChild) keepPlace(render);
    pv.show(FIRST[tab], data);
  }
}
$('reload').onclick = () => $('game').contentWindow.location.reload();

/* ---------- 視窗和 commit ---------- */
function box(html) {
  const b = $('box');
  b.innerHTML = html;
  b.onclick = null;
  if (!b.open) b.showModal();
  return b;
}
const TITLE = {
  C: 'places',
  MORE: 'places',
  EXTRA: 'places',
  GC: 'colours',
  LV: 'places',
  LOTS: 'cards',
  LAIS: 'cards',
  NEWS: 'events',
  EVT: 'events',
  BAN: 'events',
  FIRE: 'events',
  FOOD: 'events',
  FDAY: 'festival',
  NOBROOM: 'festival',
  ZOO: 'festival',
  BILLSAY: 'festival',
  GIFT: 'festival',
  IT: 'items',
  HORSE: 'horses',
  ODDS: 'odds',
  SUM: 'odds',
  MONEY: 'money',
  RENT: 'rent',
  RIDE: 'rent',
  FINAL: 'final rounds',
  FINBONUS: 'final rounds',
  EGG0: 'egg templates',
  NOTICE: 'notice',
  WORDS: 'undercover words',
  THEME: 'colours',
};
const message = () => `content: update ${[...new Set(changes().map((c) => TITLE[c.path.split('.')[0]]))].join(', ')}`;

function review(note = '') {
  const L = changes();
  if (!L.length) return $('box').close();
  const pub = L.some((c) => /^(EGG0|WORDS)/.test(c.path));
  box(`<h2>檢查 ${L.length} 項修改</h2>${note}<ul class="diff">${L.map((c, i) => {
    const [n, a, b] = describe(c),
      sw = (x) => (/^#[0-9a-f]{3,8}$/i.test(x) ? `<i style="background:${x}"></i>` : '');
    return `<li><div><b>${E(n)}</b><span><s>${sw(a)}${E(a)}</s> → <ins>${sw(b)}${E(b)}</ins></span></div>${follows(c) ? '<small>跟著地名更新</small>' : `<button data-back="${i}">還原</button>`}</li>`;
  }).join('')}</ul>${pub ? '<p class="warn">彩蛋和詞語會公開在 GitHub，請確認沒有親友的真實資料。</p>' : ''}
<label class="fd w"><span>Commit 訊息（英文）</span><input id="msg" maxlength="100" value="${E(message())}"></label>
<p class="err" id="err" role="alert"></p><div class="row"><button data-x>繼續修改</button><button class="go" id="send">Commit 到 GitHub</button></div>`).onclick =
    (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.back) {
        const c = L[b.dataset.back];
        edit(
          c.path,
          () => {
            const [k, i, j] = c.path.split('.');
            if (TRIPLES.includes(k)) return setTriple(k, base[k].map(nowName));
            if (k === 'C' && j === '0') return rename(+i, c.from);
            if (k === 'SUM') return sumGroup(i).forEach((n) => (data.SUM[n] = base.SUM[n]));
            put(c.path, copy(c.from));
            if (/^THEME\.\w+1$/.test(c.path) && get(c.path.slice(0, -1) + '2')) put(c.path.slice(0, -1) + '2', c.from);
          },
          1,
        );
        review();
      } else if (b.id === 'send') send($('msg').value.trim() || message());
    };
}
$('review').onclick = () => review();

const limited = (x) => [403, 429].includes(x.status) && /rate limit/i.test(x.message);
const why = (x) =>
  x.status === 401
    ? '權杖無效或已過期，請重新開一條。'
    : limited(x)
      ? 'GitHub 暫時限制了次數，過一會再試。'
      : x.status === 403 || x.status === 404
        ? `這條權杖不可以寫入這個 repo。請檢查第 2 步有沒有選 ${gh.REPO.split('/')[1]}。`
        : `未能完成：${x.message}`;

// 把修改放到 GitHub 最新版本上，回傳要更新的檔案
async function prepare() {
  const now = await gh.latest([...FILES, 'README.md']),
    theirs = read(now.text),
    clash = [],
    mine = tidy(copy(merge(base, data, theirs, clash))),
    files = {};
  for (const p of FILES) {
    const t = patch(p, now.text[p], mine);
    if (t !== now.text[p]) files[p] = t;
  }
  if (!same(mine.NOTICE, theirs.NOTICE)) {
    const md = (L) => L.map((x) => `- ${x}`).join('\n'),
      t = now.text['README.md'].replace(md(theirs.NOTICE), () => md(mine.NOTICE));
    if (t !== now.text['README.md']) files['README.md'] = t;
  }
  return { sha: now.sha, theirs, mine, clash, files };
}
async function send(msg, again) {
  box('<h2>正在 Commit…</h2><p>請不要關閉這一頁。</p>').onclick = null;
  try {
    const r = await prepare();
    if (r.clash.length) {
      // 兩邊改了同一項：先給使用者看，由他決定
      const seen = r.clash.map((p) => describe({ path: p, from: get(p, r.theirs) ?? '', to: get(p, r.mine) ?? '' })[0]);
      take(r);
      return review(
        `<p class="warn">你修改期間，有人在 GitHub 改了同一項：<b>${E([...new Set(seen)].join('、'))}</b>。下面劃掉的是 GitHub 上的最新內容。再按一次 Commit 就用你的，按「還原」就用對方的。</p>`,
      );
    }
    if (!Object.keys(r.files).length) {
      take(r);
      return box('<h2>不用 Commit</h2><p>GitHub 上已經是同樣的內容。</p><button class="go" data-x>關閉</button>');
    }
    const c = await gh.commit(r.sha, r.files, msg);
    base = copy(r.mine);
    data = copy(r.mine);
    past = [];
    lastEdit = '';
    store();
    render();
    pv.push(data);
    status('已 commit');
    box(
      `<h2>已 Commit</h2><p>${Object.keys(r.files).map(E).join('、')} 已經更新。網站連接了 GitHub 的話，一般過一兩分鐘就會看到新版本。</p><div class="row"><a class="b" href="${E(c.url)}" target="_blank" rel="noopener">在 GitHub 看這次修改</a><button class="go" data-x>完成</button></div>`,
    );
  } catch (x) {
    // 剛好有人同時推了新版本：重新合併一次
    if (x.status === 422 && !again) return send(msg, 1);
    if (x.status === 401) {
      gh.token.clear();
      return lock(why(x) + ' 你的修改仍然保留，登入後可以繼續。');
    }
    review();
    $('err').textContent = why(x) + ' 你的修改仍然保留在這裡。';
  }
}
function take(r) {
  base = copy(r.theirs);
  data = copy(r.mine);
  past = [];
  lastEdit = '';
  store();
  keepPlace(render);
  pv.push(data);
}

/* ---------- 啟動 ---------- */
async function start() {
  let theirs,
    from = '';
  try {
    theirs = read((await gh.latest(FILES)).text);
  } catch (x) {
    // 連不上 GitHub 就用網站自己的版本，照樣可以修改；commit 時會再讀一次最新版本
    console.warn(x);
    const text = {};
    for (const p of FILES) text[p] = await (await fetch(p, { cache: 'no-store' })).text();
    theirs = read(text);
    from = '暫時連不上 GitHub，現在顯示網站上的版本';
  }
  let d = null;
  try {
    d = JSON.parse(localStorage.getItem(DRAFT));
  } catch {}
  const clash = [];
  base = theirs;
  // 舊草稿沒有後來才加的項目，用現在的補上
  if (d?.base && d?.data) for (const k of Object.keys(theirs)) if (!(k in d.base)) d.base[k] = d.data[k] = theirs[k];
  data = d?.base && d?.data ? tidy(copy(merge(d.base, d.data, theirs, clash))) : copy(theirs);
  store();
  status(from || '已載入 GitHub 上的最新內容');
  render();
  if (from) status(from);
  tip0();
  pv.show(FIRST[tab], data);
}

/* ---------- 深色模式 ---------- */
// editTheme 和 THEME_NAMES 在 edit/theme.js，要在畫面出現之前載入
const night = matchMedia('(prefers-color-scheme: dark)');
function shade(next) {
  const k = editTheme(next);
  $('theme').textContent = `深色：${THEME_NAMES[k]}`;
  pv.shade(k === 'auto' ? (night.matches ? 'dark' : 'light') : k, data);
}
$('theme').onclick = () => {
  const all = Object.keys(THEME_NAMES);
  shade(all[(all.indexOf(editTheme()) + 1) % all.length]);
};
night.addEventListener('change', () => shade());
shade();

/* ---------- 登入 ---------- */
// 這裡只決定顯示哪個畫面。真正把關的是 GitHub：權杖沒有寫入權限，就算繞過這一頁也 commit 不到
let begun = false;
function lock(msg) {
  $('box').close();
  document.body.classList.add('locked');
  $('why').textContent = msg;
  $('login').hidden = false;
  $('ok').disabled = false;
}
async function unlock(t, mem) {
  $('why').textContent = '正在向 GitHub 確認權限…';
  $('ok').disabled = true;
  try {
    await gh.checkToken(t);
  } catch (x) {
    // 只是連不上或次數太多，就保留已記住的權杖，讓他再試
    if ([401, 403, 404].includes(x.status) && !limited(x)) gh.token.clear();
    return lock(why(x) + (gh.token.get() ? ' 可以直接再按「登入」重試。' : ''));
  }
  if (mem !== undefined) gh.token.set(t, mem);
  $('tok').value = '';
  document.body.classList.remove('locked');
  if (begun) return fit();
  begun = true;
  $('game').addEventListener('load', loaded);
  $('game').src = 'index.html?preview=1';
  start().catch((x) => {
    console.error(x);
    status('讀不到內容：' + x.message);
  });
}
$('mk').href = gh.TOKEN_URL;
$('rp').textContent = gh.REPO.split('/')[1];
$('login').onsubmit = (e) => {
  e.preventDefault();
  const v = $('tok').value.trim(),
    old = gh.token.get();
  if (!v && old) return unlock(old);
  // 舊式權杖（ghp_）可以改你所有的 repo，權限太大，所以不收
  if (!/^github_pat_\w+$/.test(v)) return ($('why').textContent = '這串字不像第 1 步開的權杖。請複製 github_pat_ 開頭的整串字再貼一次。');
  unlock(v, $('mem').checked);
};
$('logout').onclick = () => {
  gh.token.clear();
  location.reload();
};
// 在另一個分頁登出，這一頁也要登出
addEventListener('storage', (e) => {
  if (e.key === gh.TOKEN_KEY && !e.newValue && !gh.token.get()) location.reload();
});
if (gh.token.get()) unlock(gh.token.get());
else lock('你還未登入。');
