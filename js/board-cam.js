// 行大運的鏡頭和手勢：全圖、近看、拖動、雙指縮放、滾輪
// zoom：1 是全圖，0 是近看。pref 是玩家自己選的，其他動作暫時改了 zoom 之後會回到 pref
// cam0：玩家自己拖到的位置（地圖座標）；沒有就自動跟着棋子
// zf[1] 是全圖倍率，zf[0] 是近看倍率；電腦畫面大，近看會自動放大
const zf = [1, 1];
let zoomK = '', // 上次畫的是哪一種看法和倍率
  pref = 1,
  cam0 = null,
  vs = 1, // 現在的倍率
  live = 0; // 正在拖動或行走：不用過渡動畫，畫面緊貼手指或棋子
const camReset = () => {
  cam0 = null;
  zf[0] = zf[1] = 1;
};
const camHome = () => {
  zoom = pref;
  camReset();
};
const bigScreen = () => innerWidth >= 1000;
// 鏡頭中心不可以離開地圖。畫面比地圖大就放正中
const camLim = (v, len, size) => {
  const h = len / 2 / vs;
  return h * 2 >= size + 80 ? size / 2 : Math.max(h - 40, Math.min(size + 40 - h, v));
};
// 電腦的訊息列在地圖上面，要留位；手機的在地圖外面
const camBox = (e) => {
  const who = S.board.who >= 0,
    bar = !bigScreen() ? 0 : who ? 26 : 90;
  return { W: e.clientWidth, H: e.clientHeight, bar, dy: who ? bar / 2 : -bar / 2 };
};
function view() {
  const w = document.getElementById('wd');
  if (!w || !S.board) return;
  const B = S.board,
    { W, H, bar, dy } = camBox(w.parentElement.parentElement),
    k = Math.max(1, Math.min(1.7, Math.min(W, H) / 520));
  vs = zoom ? Math.min(W / (mapW() + 24), (H - bar) / (mapH() + 24)) * zf[1] : k * zf[0];
  const c = cam0 || (zoom ? [mapW() / 2, mapH() / 2] : walkAt || ctr(B.view >= 0 ? B.view : B.foc >= 0 ? B.foc : B.pos[B.turn])),
    X = camLim(c[0], W, mapW()),
    Y = camLim(c[1], H - bar, mapH());
  if (cam0) cam0 = [X, Y];
  const pan = w.parentElement,
    cam = pan.parentElement,
    r = (v) => Math.round(v * devicePixelRatio) / devicePixelRatio,
    free = !zoom || zf[1] > 1.01; // 放大了才可以拖；看全圖時，手指上下掃是捲動頁面
  w.classList.toggle('ov', !!zoom);
  cam.classList.toggle('free', free);
  // 外層只移動，內層只放大。移動時瀏覽器搬的是已經用現在倍率畫好的圖，所以行走和拖動途中字都清楚
  // 只有自己按放大、縮小才播縮放動畫。重畫、開關資產時大小變了就直接換，不會先糊一下再清楚
  const k1 = `scale(${vs.toFixed(5)})`,
    k0 = `${zoom}/${zf[zoom ? 1 : 0]}`,
    same = Math.abs(parseFloat(w.style.transform.slice(6)) - vs) < 2e-5; // 瀏覽器會改寫小數，不可以直接比較文字
  pan.style.transition = live || (!same && k0 === zoomK) ? 'none' : '';
  w.style.transition = live || same || k0 === zoomK ? 'none' : '';
  zoomK = k0;
  pan.style.willChange = live ? 'transform' : '';
  pan.style.transform = `translate(${r(W / 2 - X * vs) - W / 2}px,${r(H / 2 + dy - Y * vs) - H / 2}px)`;
  w.style.transform = k1;
  // 卡片對準地圖中間的空位：訊息列佔了下面一截，要扣起
  const cb = cam.parentElement;
  cb.style.setProperty('--cb', `${Math.max(0, cb.clientHeight - cam.offsetTop - cam.offsetHeight) + (dy < 0 ? bar : 0)}px`);
  const z = document.querySelector('.zm'),
    t = free ? '全圖' : mouse.matches && bigScreen() ? '近看' : '放大';
  if (z && z.dataset.t !== t) {
    z.dataset.t = t;
    z.innerHTML = t === '放大' ? LENS + t : t;
  }
  toolPlace(free);
  notePlace();
}
const mouse = matchMedia('(hover: hover) and (pointer: fine)'),
  LENS =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15.5 15.5 21 21M10 7v6M7 10h6"/></svg>';
// 地圖按鈕放哪裏。放大了就在右上角。看全圖時不可以蓋住東西：
// 先找地圖外面的空位（右邊、上面），沒有就在地圖中間避開標題、彩蛋、橫額和獎池
function toolPlace(free) {
  const z = document.querySelector('.mapbtn'),
    w = document.getElementById('wd');
  if (!z) return;
  if (live) {
    z.style.cssText = toolAt;
    return;
  }
  if (S.board.gid !== toolGid) {
    // 開局先給人見到有這些按鈕，之後才淡出
    toolGid = S.board.gid;
    toolKeep = Date.now() + 6000;
    toolShow(6000);
  }
  toolAt = '';
  z.classList.remove('col');
  z.style.cssText = '';
  if (!z.offsetWidth) return;
  const { W, H, bar, dy } = camBox(w.parentElement.parentElement),
    left = W / 2 - (mapW() / 2) * vs,
    top = H / 2 + dy - (mapH() / 2) * vs,
    row = [z.offsetWidth, z.offsetHeight],
    col = Math.max(...[...z.children].map((b) => b.offsetWidth));
  if (free || left >= col + 20) return z.classList.toggle('col', bigScreen());
  if (top >= row[1] + 16) return;
  // 地圖正在縮放時量度也要對，所以由現在的大小換算成地圖座標
  const o = w.getBoundingClientRect(),
    k = o.width / mapW(),
    no = [...w.querySelectorAll('.ttl3, .potm, .egn, .ban')]
      .map((e) => e.getBoundingClientRect())
      .filter((q) => q.height)
      .map((q) => [q.left - o.left, q.top - o.top, q.right - o.left, q.bottom - o.top].map((v) => (v / k) * vs)),
    // 離獎池那一行最近的位置最好，棋子站的一圈（格子內側約 100 單位）也要避開
    in0 = 238 * vs,
    [x1, y1] = [mapW() * vs - in0 - row[0], mapH() * vs - in0 - row[1]],
    q0 = w.querySelector('.potm')?.getBoundingClientRect(),
    pot = q0?.height && [0, ((q0.top - o.top) / k) * vs, 0, ((q0.bottom - o.top) / k) * vs],
    want = pot ? (pot[1] + pot[3] - row[1]) / 2 : y1;
  let best;
  for (let a = 0; a <= 10; a++)
    for (let b = 0; b <= 40; b++) {
      const x = in0 + ((x1 - in0) * a) / 10,
        y = in0 + ((y1 - in0) * b) / 40,
        room = Math.min(12, ...no.map((q) => Math.max(q[0] - x - row[0], x - q[2], q[1] - y - row[1], y - q[3]))),
        cost = Math.abs(y - want) + Math.abs(x + row[0] / 2 - (mapW() / 2) * vs) / 2 + (12 - room) * (room < 4 ? 1e3 : 20);
      if (!best || cost < best[0]) best = [cost, x, y];
    }
  z.style.cssText = toolAt = `right:auto;left:${Math.round(left + best[1])}px;top:${Math.round(top + best[2])}px`;
}
// 電腦：滑鼠在地圖上移動，按鈕就出現；停一會或者離開就淡出
let toolT = 0,
  toolOut = 0, // 已經離開地圖，正在等淡出
  toolKeep = 0,
  toolAt = '',
  toolGid = '';
function toolShow(ms = 2500) {
  app.classList.add('zton');
  toolOut = 0;
  clearTimeout(toolT);
  toolT = setTimeout(() => {
    if (document.querySelector('.mapbtn:hover')) toolShow();
    else app.classList.remove('zton');
  }, ms);
}
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (e.target.closest?.('.cam')) toolShow();
  else if (app.classList.contains('zton') && !toolOut && Date.now() > toolKeep) {
    toolShow(300);
    toolOut = 1;
  }
});
// 放大縮小，以 at（滑鼠或兩指中間）為中心，那一點不會移位
function zoomBy(m, at) {
  const e = document.getElementById('cam');
  if (!e) return;
  const i = zoom ? 1 : 0,
    n = Math.max(i ? 1 : 0.6, Math.min(i ? 4 : 2.2, zf[i] * m));
  if (n === 1 && i) cam0 = null;
  else {
    const c = e.getBoundingClientRect(),
      { dy } = camBox(e),
      q = at ? [at[0] - c.left - c.width / 2, at[1] - c.top - c.height / 2 - dy] : [0, 0],
      now = camNow(),
      s1 = (vs * n) / zf[i];
    cam0 = now.map((p, j) => p + q[j] / vs - q[j] / s1);
  }
  zf[i] = n;
  view();
}
// 畫面中心現在是地圖的哪一點
function camNow() {
  if (cam0) return cam0.slice();
  const e = document.getElementById('cam'),
    m = /translate\((-?[\d.]+)px, ?(-?[\d.]+)px\)/.exec(document.getElementById('wd').parentElement.style.transform);
  return m ? [-m[1] / vs, (camBox(e).dy - m[2]) / vs] : [mapW() / 2, mapH() / 2];
}

/* ---------- 手勢 ---------- */
// 監聽放在 document，並由 #app 接管手指：拖到一半地圖被重畫（別人行動），也不會斷
{
  const pts = new Map();
  let last = null, // 上次的中心點和兩指距離
    start = null,
    vel = [0, 0],
    at = 0,
    fling = 0;
  const root = document.getElementById('app'),
    sum = () => {
      const L = [...pts.values()],
        n = L.length;
      return {
        x: L.reduce((a, p) => a + p[0], 0) / n,
        y: L.reduce((a, p) => a + p[1], 0) / n,
        g: n > 1 ? Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1]) : 0,
      };
    },
    free = () => document.getElementById('cam')?.classList.contains('free'),
    slide = (dx, dy) => {
      const c = camNow();
      cam0 = [c[0] - dx / vs, c[1] - dy / vs];
      view();
    },
    stop = () => {
      cancelAnimationFrame(fling);
      fling = 0;
      if (!anim) live = 0;
    };
  // 第二隻手指放下時叫停瀏覽器自己的捲動，否則看全圖時不能用兩指放大
  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 1 && e.cancelable && e.target.closest?.('.cam')) e.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) {
      drag = 0;
      pts.clear();
    }
    if (!e.target.closest?.('.cam') || e.target.closest('.mapbtn')) return;
    if (e.pointerType === 'mouse' && e.button) return;
    stop();
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    start = last = sum();
    vel = [0, 0];
    at = performance.now();
  });
  document.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !document.getElementById('cam')) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const n = sum();
    if (!drag) {
      if (pts.size < 2 && Math.hypot(n.x - start.x, n.y - start.y) < 8) return;
      drag = 1; // 之後放手不會當作點了一格
      last = n;
      if (free() || pts.size > 1) for (const id of pts.keys()) root.setPointerCapture?.(id);
    }
    if (pts.size < 2 && !free()) return;
    live = 1;
    const now = performance.now(),
      dt = Math.max(1, now - at),
      d = [n.x - last.x, n.y - last.y];
    vel = vel.map((v, i) => v * 0.6 + (d[i] / dt) * 0.4);
    at = now;
    if (n.g && last.g) zoomBy(n.g / last.g, [last.x, last.y]);
    if (free()) slide(...d);
    last = n;
  });
  const up = (e) => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size) {
      last = sum();
      vel = [0, 0];
      return;
    }
    // 放手後順勢再滑一小段
    let v = e.type === 'pointerup' && performance.now() - at < 60 && !calm() ? vel : [0, 0],
      t = performance.now();
    if (!drag || !free() || Math.hypot(...v) < 0.15) {
      stop();
      view();
      return;
    }
    const go = (now) => {
      const dt = Math.min(40, now - t);
      t = now;
      v = v.map((x) => x * 0.95 ** (dt / 16));
      if (!document.getElementById('cam') || Math.hypot(...v) < 0.03) {
        stop();
        return view();
      }
      slide(v[0] * dt, v[1] * dt);
      fling = requestAnimationFrame(go);
    };
    fling = requestAnimationFrame(go);
  };
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', up);
  document.addEventListener(
    'wheel',
    (e) => {
      if (!e.target.closest?.('.cam')) return;
      e.preventDefault();
      zoomBy(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) / 500), [e.clientX, e.clientY]);
    },
    { passive: false },
  );
}
addEventListener('resize', () => {
  // 還未載入完就轉向或改大小：之後第一次畫畫面自然會對
  if (document.readyState !== 'loading' && cur() === 'board') {
    // 視窗由闊變窄（或者相反），特大地圖要轉方向
    if (!anim && S.board && S.board.ph !== 'pick' && wideMap !== +(S.board.big > 1 && bigScreen())) draw();
    else view();
  }
});

// 手機玩特大地圖：整張地圖比畫面高。行完一步，如果停的那格被頂部或按鈕欄遮住，就捲到看得見
let seenAt = '';
function camSee() {
  const B = S.board;
  if (!B) return;
  const now = String([B.gid, B.pos]);
  if (anim || now === seenAt) return;
  const first = !seenAt.startsWith(B.gid + ',');
  seenAt = now;
  if (first || !(B.big > 1) || !zoom || bigScreen() || BD.spec) return;
  const q = document.querySelector(`.sq[data-i="${B.foc >= 0 ? B.foc : B.pos[B.turn]}"]`)?.getBoundingClientRect(),
    top = (document.querySelector('.tbar')?.getBoundingClientRect().bottom || 0) + 8,
    end = Math.min(innerHeight, document.querySelector('.dockb')?.getBoundingClientRect().top || innerHeight) - 8;
  if (!q || end - top < q.height) return;
  const by = q.top < top ? q.top - top : q.bottom > end ? q.bottom - end : 0;
  if (by) scrollBy({ top: by, behavior: 'smooth' });
}

/* ---------- 棋子行走 ---------- */
let walkAt = null; // 行走中的棋子在地圖的位置，近看時鏡頭跟着它
// 等下一格畫面。分頁在背景時沒有畫面更新，所以同時用計時器
const frame = () =>
  new Promise((ok) => {
    const f = () => {
      cancelAnimationFrame(a);
      clearTimeout(t);
      ok(performance.now());
    };
    const a = requestAnimationFrame(f),
      t = setTimeout(f, 100);
  });
// 由一格行到下一格，棋子和鏡頭用同一個時鐘，所以不會一個快一個慢
// end：最後一步，直接停在自己的位置
async function hopTo(i, a, b, ms, end) {
  const ov = () => (zoom ? 1 : 0),
    fin = end && pcLay().spots[i],
    B = S.board,
    t0 = performance.now();
  for (let k = 0; k < 1;) {
    k = Math.min(1, ((await frame()) - t0) / ms);
    if (S.board !== B) return;
    const e = document.getElementById('tk' + i);
    if (!e) continue;
    const [o, p, q] = [track(a), track(a), fin ? [fin.x, fin.y] : track(b)],
      c = [ctr(a), ctr(b)];
    if (e.dataset.at !== String(a)) {
      e.dataset.at = a;
      e.style.cssText = spotCss({ x: o[0], y: o[1], s: TRACK });
      e.classList.add('go2');
    }
    const lift = Math.sin(Math.PI * k) * (ov() ? 30 : 18);
    e.style.transform = `translate(${p[0] + (q[0] - p[0]) * k - o[0]}px,${p[1] + (q[1] - p[1]) * k - o[1] - lift}px)`;
    walkAt = [c[0][0] + (c[1][0] - c[0][0]) * k, c[0][1] + (c[1][1] - c[0][1]) * k];
    if (!zoom && !cam0) view();
  }
}
