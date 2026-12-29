// 即時表情：在真人房間的遊戲頁，按一下，房內每部手機都見到它由那個人的頭像彈出來
// 表情列（#rx）是畫面上獨立的一行，有自己的位置，所以不會蓋住棋盤、玩家資料、倒數和按鈕：
// 手機固定在最底，操作面板（.dock）升高一行；電腦放在標題下面，由 rxSlot() 預留空位
// 表情只傳一次，不存入房間。離線或畫面在背景時錯過了就算
const rxFace = (h, c = '#ffd23f') => `<circle cx="16" cy="16" r="13.500" fill="${c}" stroke="#8a4b00" stroke-width="1.500"/>${h}`,
  rxEye = (d) => `<path d="${d}" stroke="#4a2400" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  rxGrin =
    '<path d="M8.500 17.500h15q-1 8-7.500 8t-7.500-8Z" fill="#7d1315"/><path d="M12 23q4-2.500 8 0-1.500 2.500-4 2.500T12 23Z" fill="#ff8f86"/>';
// 次序是傳送用的編號，只可以加在最後。加一款要同時改 js/react-rules.js 的 KINDS
const RX = [
  [
    '恭喜',
    rxFace(
      `${rxEye('M8.500 13q2-3 4 0M19.500 13q2-3 4 0M12 17.500q4 3 8 0')}<path d="M10 22q6-4 12 0l-1.500 6.500q-4.500 2-9 0Z" fill="#ffe0b0" stroke="#8a4b00" stroke-width="1.300"/><path d="M16 21v8M12.500 23.500l3 1M19.500 23.500l-3 1" stroke="#8a4b00" stroke-width="1.200"/>`,
    ),
  ],
  [
    '發達啦',
    rxFace(
      `<g fill="#17614a"><circle cx="10.500" cy="12.500" r="4"/><circle cx="21.500" cy="12.500" r="4"/></g><g fill="#ffd23f"><path d="M9.200 11.200h2.600v2.600H9.200Z"/><path d="M20.200 11.200h2.600v2.600h-2.600Z"/></g>${rxGrin}`,
    ),
  ],
  [
    '好嘢',
    rxFace(
      `${rxEye('M8.500 12.500q2-3 4 0M19.500 12.500q2-3 4 0M10 17q3 4 7 3.500')}<path d="M19 22.500l2.500-5.500q2.500 0 2 2.500l-.5 2h4.500q2 .5 1.500 2.500l-1 4q-.5 1.500-2 1.500h-7Z" fill="#ffe0b0" stroke="#8a4b00" stroke-width="1.300" stroke-linejoin="round"/>`,
    ),
  ],
  [
    '哈哈',
    rxFace(
      `${rxEye('M7.500 10.500l4.500 2-4.500 2M24.500 10.500l-4.500 2 4.500 2')}${rxGrin}<path d="M6 15q-4 4-1.500 6t3.500-1.500ZM26 15q4 4 1.500 6t-3.500-1.500Z" fill="#5db7ee"/>`,
    ),
  ],
  [
    '哎呀',
    rxFace(
      `<g fill="#fff" stroke="#4a2400" stroke-width="1.200"><circle cx="10.500" cy="12.500" r="3.500"/><circle cx="21.500" cy="12.500" r="3.500"/></g><g fill="#4a2400"><circle cx="10.500" cy="12.500" r="1.300"/><circle cx="21.500" cy="12.500" r="1.300"/></g><ellipse cx="16" cy="22.500" rx="3.500" ry="4.500" fill="#7d1315"/><path d="M27 3q4 5 1 7t-3-2Z" fill="#5db7ee"/>`,
      '#ffc46b',
    ),
  ],
  [
    '快啲啦',
    rxFace(
      `${rxEye('M7.500 9.500l5 2M24.500 9.500l-5 2M11.500 19.500q4-2.500 7 0')}<g fill="#4a2400"><circle cx="11" cy="14" r="1.600"/><circle cx="21" cy="14" r="1.600"/></g><circle cx="24" cy="24" r="6.500" fill="#fff" stroke="#c9302b" stroke-width="1.800"/><path d="M24 20v4l2.500 1.500" stroke="#33070f" stroke-width="1.600" fill="none" stroke-linecap="round"/>`,
      '#ff9d5c',
    ),
  ],
];
const RXSHOW = 3500, // 一個表情留多久，毫秒
  RXPICK = 8000; // 打開了選擇但沒有按，多久後收起
const rxOn = () => NET.on && inRoom() && !NET.boot && SOLO.includes(cur());
// 電腦版的空位，放在標題下面
const rxSlot = (h) => (rxOn() ? h.replace('</header>', '</header><div class="rxs"></div>') : h);

const rx = (() => {
  let e = null,
    lane = null,
    open = 0, // 正在選表情
    openT = 0,
    coolT = 0,
    mine = [], // 自己最近按的時間
    L = []; // 正在顯示：{k 款式, by 人員編號, el, t 計時}
  const btn = () => e.querySelector('.rxt'),
    live = () => NET.st === 'on' && ws?.readyState === 1;

  function make() {
    e = document.createElement('div');
    e.id = 'rx';
    e.setAttribute('role', 'group');
    e.setAttribute('aria-label', '表情');
    e.innerHTML = `<button class="rxt" data-rx="t" aria-expanded="false">${sv(RX[3][1])}<b></b></button><div class="rxl" role="log"></div><div class="rxp">${RX.map(([n, s], k) => `<button data-rx="${k}">${sv(s)}<b>${n}</b></button>`).join('')}</div>`;
    lane = e.querySelector('.rxl');
    e.addEventListener('click', (v) => {
      const d = v.target.closest('[data-rx]')?.dataset.rx;
      if (d === 't') pick(!open);
      else if (d) send(+d);
    });
    document.body.append(e);
  }
  // 按鈕：平時寫「表情」，選擇時變成「收起」，按得太密就寫還要等幾多秒
  function face() {
    clearTimeout(coolT);
    const w = ReactRules.wait(mine, Date.now()),
      b = btn(),
      t = open ? '收起' : w ? `等 ${Math.ceil(w / 1000)} 秒` : '表情';
    b.disabled = !open && (!!w || !live());
    if (b.lastChild.textContent !== t) b.lastChild.textContent = t;
    if (w) coolT = setTimeout(face, w % 1000 || 1000);
  }
  function pick(on) {
    clearTimeout(openT);
    open = on ? 1 : 0;
    e.classList.toggle('open', !!open);
    btn().setAttribute('aria-expanded', !!open);
    if (open) openT = setTimeout(() => pick(0), RXPICK);
    else fit(L[L.length - 1]);
    face();
  }
  function send(k) {
    const now = Date.now();
    if (live() && !ReactRules.wait(mine, now)) {
      ws.send(JSON.stringify({ t: 'fx', k }));
      mine = [...mine, now].slice(-ReactRules.MOST);
    }
    pick(0);
  }
  function drop(x) {
    clearTimeout(x.t);
    x.el.remove();
    L = L.filter((y) => y !== x);
  }
  // 每人同時只有一個表情。幾個人按同一款就合併成一個，免得洗版
  function hear({ k, by }) {
    if (!rxOn() || document.hidden || !RX[k]) return;
    const p = RoomRules.person(NET.room, by);
    if (!p) return;
    if (!e) sync();
    for (const x of [...L]) {
      if (!x.by.includes(by)) continue;
      x.by = x.by.filter((i) => i !== by);
      if (!x.by.length) drop(x);
      else paint(x);
    }
    let x = L.find((y) => y.k === k);
    if (x) x.by.push(by);
    else {
      x = { k, by: [by], el: document.createElement('div') };
      x.el.className = 'rxi k' + k;
      L.push(x);
      lane.append(x.el);
    }
    paint(x);
    clearTimeout(x.t);
    x.t = setTimeout(() => drop(x), RXSHOW);
    fit(x);
    snd('react');
  }
  // 放不下就收起最舊的，留住剛收到的 x
  function fit(x) {
    while (L.length > 1 && lane.scrollWidth > lane.clientWidth + 1) drop(L.find((y) => y !== x));
  }
  function paint(x) {
    const P = x.by.map((i) => RoomRules.person(NET.room, i)).filter(Boolean),
      col = (p) => COL0[NET.room.people.indexOf(p) % COL0.length],
      n = P.length;
    x.el.innerHTML = `<span class="rxa">${P.slice(-3)
      .map((p) => `<i class="av" style="border-color:${col(p)}">${avp(p.av)}</i>`)
      .join(
        '',
      )}</span><span class="rxb">${sv(RX[x.k][1])}<span><b>${RX[x.k][0]}</b><small>${n > 1 ? `${n} 個人` : E(P[0].name)}</small></span></span>`;
  }
  function dockPad() {
    const dk = !bigScreen() && app.querySelector('.dock');
    const h = dk && getComputedStyle(dk).visibility !== 'hidden' ? Math.ceil(dk.offsetHeight) : 0;
    document.documentElement.style.setProperty('--dk', h ? h + 'px' : '0px');
  }
  // 每次重畫後：該不該出現，電腦版跟住預留的空位
  function sync() {
    const on = rxOn();
    document.documentElement.classList.toggle('rxon', on);
    if (!on) {
      if (e) {
        for (const x of [...L]) drop(x);
        pick(0);
        e.hidden = true;
      }
      dockPad();
      return;
    }
    if (!e) make();
    e.hidden = false;
    const d = document.querySelector('.dockb');
    app.classList.toggle('rxq', !!d && !d.querySelector('button') && !!document.querySelector('.cbox > .crd'));
    face();
    place();
    dockPad();
  }
  function place() {
    dockPad();
    const s = document.querySelector('.rxs');
    if (!e || e.hidden || !s) return;
    if (!bigScreen()) return (e.style.cssText = '');
    // 用 offset，不用 getBoundingClientRect：換頁動畫進行中，量到的位置會偏了
    let x = 0,
      y = 0;
    for (let o = s; o; o = o.offsetParent) {
      x += o.offsetLeft;
      y += o.offsetTop;
    }
    e.style.cssText = `left:${x}px;top:${y}px;width:${s.offsetWidth}px`;
  }
  addEventListener('resize', () => requestAnimationFrame(place));
  // 重畫之後才插入的橫條（例如「有新版本」）會推低預留的空位，表情按鈕要跟住移
  new MutationObserver(place).observe(app, { childList: true });
  window.ResizeObserver && new ResizeObserver(place).observe(app);
  // 換遊戲時不要留住上一頁的選擇
  addEventListener('hashchange', () => e && pick(0));
  return { hear, sync, tall: () => (e && !e.hidden && !bigScreen() ? e.offsetHeight : 0) };
})();
// 手機上，表情列以上才是可以用的畫面
const viewEnd = () => innerHeight - rx.tall();
// 手機一打開行大運：多了表情列，整張棋盤放不下，就先捲過標題那一行。倒數黏在頂部，所以仍然看得見
const boardTop = () => {
  const [bar, map, dock] = ['.tbar', '#wd', '.dockb'].map((q) => document.querySelector(q));
  if (!rx.tall() || !bar || !map || !dock) return 0;
  const low = viewEnd() - Math.max(dock.offsetHeight, 100); // 面板固定在表情列上面，開局通知收起後也放得下整張棋盤
  return map.getBoundingClientRect().bottom + scrollY > low ? Math.max(0, bar.offsetTop - 2) : 0;
};
