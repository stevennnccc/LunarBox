// 立體骰子
// 立體骰子：用 SVG 投影畫出，向上那面就是結果；外框和骰面同色系，所以沒有黑邊
const DA = (n) => (n <= 3 ? n : 7 - n),
  DS = (n) => (n <= 3 ? 1 : -1);
// 由向上那面和向前那面，求出右面（對面相加是 7）
const dright = (t, f) => {
  const a = DA(t),
    b = DA(f),
    c = 6 - a - b,
    p = (b - a + 3) % 3 === 1 ? 1 : -1;
  return DS(t) * DS(f) * p > 0 ? c : 7 - c;
};
// 每面：法線、向右、向下（x 向右，y 向上，z 向着玩家）
const DF = [
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, -1, 0],
  ],
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, -1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, -1, 0],
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, -1, 0],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
];
const DEL = 1.0,
  DYAW = [-0.44, 0.44, -0.44];
// del：鏡頭向下望的角度，平時是 DEL；FACE_ON 是由正上方望落去，只見到結果那一面
const FACE_ON = Math.PI / 2;
const drot = (yaw, al, be, del = DEL) => {
  const c = Math.cos,
    s = Math.sin;
  return ([x, y, z]) => {
    [x, z] = [x * c(yaw) + z * s(yaw), z * c(yaw) - x * s(yaw)];
    [x, y] = [x * c(be) - y * s(be), x * s(be) + y * c(be)];
    [y, z] = [y * c(al) - z * s(al), y * s(al) + z * c(al)];
    return [x, -(y * c(del) - z * s(del)), y * s(del) + z * c(del), y];
  };
};
const hull = (P) => {
  P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const h = (Q) => {
    const o = [];
    for (const p of Q) {
      while (o.length > 1) {
        const [a, b] = [o[o.length - 2], o[o.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) o.pop();
        else break;
      }
      o.push(p);
    }
    o.pop();
    return o;
  };
  return [...h(P), ...h([...P].reverse())];
};
const DC = [];
for (const x of [-42, 42]) for (const y of [-42, 42]) for (const z of [-42, 42]) DC.push([x, y, z]);
// 一格畫面：外框路徑，以及六面的位置和明暗。rd 是圓角，外框線的闊度要是它的兩倍
const dframe = (yaw, al, be, del, rd = 8) => {
  const R = drot(yaw, al, be, del),
    f = (n) => n.toFixed(2);
  return {
    d:
      'M' +
      hull(DC.map((p) => R(p.map((v) => (v * (50 - rd)) / 42))))
        .map((p) => f(p[0]) + ' ' + f(p[1]))
        .join('L') +
      'Z',
    f: DF.map(([n, u, w]) => {
      const N = R(n),
        U = R(u),
        W = R(w),
        l = Math.max(0, Math.min(1, 0.3 * Math.max(0, N[2]) + 0.7 * Math.max(0, N[3]) - 0.12 * N[0]));
      return {
        on: N[2] > 0.02,
        m: `matrix(${[U[0], U[1], W[0], W[1], N[0] * 50, N[1] * 50].map(f)})`,
        c: `rgb(${[236 + 19 * l, 222 + 33 * l, 210 + 45 * l].map(Math.round)})`,
      };
    }),
  };
};
const dieSvg = (top, g, i) => {
  const front = [1, 2, 3, 4, 5, 6].filter((n) => DA(n) !== DA(top))[(top + i) % 4],
    r = dright(top, front),
    F = dframe(DYAW[i] ?? 0.44, 0, 0);
  return `<svg class="cb" viewBox="-85 -85 170 170" aria-hidden="true" data-y="${DYAW[i] ?? 0.44}" data-i="${i}"><path class="hu" d="${F.d}"/>${[top, front, r, 7 - r, 7 - front, 7 - top].map((n, k) => `<g class="fc" transform="${F.f[k].m}"${F.f[k].on ? '' : ' display="none"'}><rect x="-43" y="-43" width="86" height="86" rx="7" fill="${F.f[k].c}"/>${(g === 'fish' ? ic(n - 1) : pip(n)).replace('<svg', '<svg x="-37" y="-37" width="74" height="74"')}</g>`).join('')}</svg>`;
};
const cubes = (r, g) =>
  `<div class="cubes">${r
    .map(
      (n, i) =>
        `<div class="dz" role="img" aria-label="${g === 'fish' ? FACE[n] : n + ' 點'}"><i class="sd"></i><div class="lf">${dieSvg(g === 'fish' ? n + 1 : n, g, i)}</div></div>`,
    )
    .join('')}</div>`;
// 把一格畫面套用到一粒骰
const dpaint = (s, F) => {
  s.querySelector('.hu').setAttribute('d', F.d);
  s.querySelectorAll('.fc').forEach((g, j) => {
    const f = F.f[j];
    if (f.on) {
      g.removeAttribute('display');
      g.setAttribute('transform', f.m);
      g.firstChild.setAttribute('fill', f.c);
    } else g.setAttribute('display', 'none');
  });
};
// 停定之後：同一粒骰轉到正面向着玩家，一路放大，剛好疊在平面骰面的位置，再由平面骰面接手
// ts 入面要有立體骰子；flat 是平面骰面的 HTML，put() 放好其他內容。TURN 毫秒後呼叫 done()
const TURN = 520;
function faceOn(ts, flat, put, done) {
  const box = ts.closest('.thr'),
    tq = box.querySelector('.tq'),
    cbs = [...ts.querySelectorAll('.cb')],
    from = cbs.map((s) => s.closest('.dz').getBoundingClientRect()),
    top0 = tq.getBoundingClientRect().top;
  ts.innerHTML = flat;
  put();
  box.classList.remove('fly'); // 名字由畫面頂回到結果上面
  box.classList.add('turn');
  const at = ts.getBoundingClientRect(),
    dy = top0 - tq.getBoundingClientRect().top,
    L = [...ts.firstElementChild.children].map((e, i) => {
      const r = e.getBoundingClientRect(),
        o = document.createElement('div'),
        s = cbs[i],
        ro = getComputedStyle(e).borderTopLeftRadius;
      o.className = 'trn';
      o.style.cssText = `left:${r.left - at.left}px;top:${r.top - at.top}px;width:${r.width}px;height:${r.height}px`;
      o.append(s);
      ts.append(o);
      return {
        o,
        s,
        yaw: +s.dataset.y,
        pic: s.querySelector('.fc svg'),
        side: [...s.querySelectorAll('.fc')].slice(1),
        to: (e.querySelector('svg').getBoundingClientRect().width / r.width) * 100, // 圖案佔骰面幾多
        rd: ro.endsWith('%') ? parseFloat(ro) : (parseFloat(ro) / r.width) * 100,
        x: from[i].left + from[i].width / 2 - r.left - r.width / 2,
        y: from[i].top + from[i].height / 2 - r.top - r.height / 2,
        k: from[i].width / r.width,
      };
    }),
    t0 = performance.now();
  const size = (e, w) => Object.entries({ x: -w / 2, y: -w / 2, width: w, height: w }).forEach(([k, v]) => e.setAttribute(k, v)),
    frame = (q) => {
      const mix = (a, b) => a + (b - a) * q;
      for (const d of L) {
        const rd = mix(8, d.rd),
          w = mix(74, d.to);
        d.o.style.transform = `translate(${mix(d.x, 0)}px,${mix(d.y, 0)}px) scale(${mix(d.k, 1)})`;
        dpaint(d.s, dframe(mix(d.yaw, 0), 0, 0, mix(DEL, FACE_ON), rd));
        const h = d.s.querySelector('.hu');
        h.style.strokeWidth = rd * 2;
        h.style.fill = h.style.stroke = `rgb(${[mix(248, 255), mix(238, 255), mix(228, 255)].map(Math.round)})`;
        size(d.pic, w);
        // 圓角變大，側面要跟着縮細，才不會凸出骰身
        for (const g of d.side) {
          size(g.firstChild, 2 * (50 - rd));
          size(g.lastChild, 74 * ((50 - rd) / 43));
        }
      }
      tq.style.transform = q < 1 ? `translateY(${mix(dy, 0)}px)` : '';
    },
    step = (t) => {
      if (!box.isConnected || !box.classList.contains('turn')) return;
      const k = Math.min(1, Math.max(0, (t - t0) / TURN));
      frame(k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
      if (k < 1) requestAnimationFrame(step);
    };
  frame(0);
  requestAnimationFrame(step);
  // 用計時器收尾：網頁在背景時 requestAnimationFrame 會停
  setTimeout(() => {
    if (!box.isConnected) return;
    frame(1);
    box.classList.remove('turn');
    done();
    setTimeout(() => L.forEach((d) => d.o.remove()), 220);
  }, TURN + 20);
}
// 擲骰的路線：全部由同一套重力算出，跳得愈高，留在空中就愈久
// 每次跳的時間是上一次的 HOP 倍，落地後橫移也慢下來，最後貼着枱面滾停
// lv：soft 近處輕輕滾兩下；mid 或普通，拋出來彈幾下；hard 由畫面外拋高，撞到對面的邊再彈回來
// up 是由低處向上拋（一個完整的弧），否則由手上落下（半個弧）。rise 是最高點佔可用高度幾多
const HOP = 0.52,
  THROWS = {
    soft: { rise: 0.1, hops: 1, roll: 0.62, far: 2.1, turns: 0 },
    mid: { rise: 0.55, hops: 3, roll: 0.36, far: 3.4, turns: 1.25 },
    hard: { rise: 1, hops: 4, roll: 0.26, far: 99, turns: 3, up: 1, wall: 1 },
  };
// 只計時間：T 全長（秒），hop 每次騰空的時間，at 每次落地的時間和輕重。點數不在這裡，力度改變不了結果
function throwPlan(lv, pw = 50) {
  const L = THROWS[lv] || THROWS.mid,
    // 同一級之內，按得愈耐就拋得高一點
    rise = L.rise * (lv === 'hard' ? 0.85 + 0.15 * ((pw - 75) / 25) : lv === 'mid' ? 0.85 + 0.3 * ((pw - 34) / 41) : 1),
    air = 0.86 * Math.sqrt(rise), // 升到 rise 再落下要多久
    hop = [L.up ? air : air / 2];
  for (let k = 1; k <= L.hops; k++) hop.push(air * HOP ** k);
  let t = 0;
  const at = hop.map((d, k) => ({ t: (t += d), v: Math.sqrt(rise) * HOP ** k }));
  return { ...L, rise, hop, at, T: t + L.roll };
}
/* ---------- 每次一款 ---------- */
// 擲骰、搖盅、開盅各有三款動作，由 0 至 2。只改變路線，時間、力度和聲音三款一樣，也和點數無關
// k 是第幾次（全部手機都有的編號），加上房號就算出款式，所以同一間房見到同一款，不用另外傳送
// 每一步向前跳一或兩款，所以不會連續兩次一樣。沒有 k 就自己數
const castMe = Math.random(); // 測試模式：每次打開網頁都不同
let castN = 0;
const castOf = (kind, k = ++castN) => {
  const salt = kind + (NET.code || castMe),
    hash = (t) => {
      let h = 2166136261;
      for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      return (h ^ (h >>> 13)) >>> 0;
    };
  let s = hash(salt);
  for (let j = 1; j <= k; j++) s += 1 + (hash(salt + '/' + j) % 2);
  return s % 3;
};
// 擲骰的三款路線：由一邊拋過來、由上面直落、由左右兩邊入中間
const [TOSS, DROP, MEET] = [0, 1, 2];
// 播放：每格直接畫出骰子的位置和轉到哪個角度，不縮放圖層，所以邊緣全程清晰
function throwDice(ts, P, way = TOSS) {
  const D = [...ts.querySelectorAll('.dz')].map((e, i) => ({
      e,
      lf: e.querySelector('.lf'),
      sd: e.querySelector('.sd'),
      s: e.querySelector('.cb'),
      i,
      dir: i % 2 ? -1 : 1,
    })),
    mid = (D.length - 1) / 2,
    // 每粒由哪一邊入來：-1 左、1 右、0 由枱的後面落下，再滾向玩家
    from = (i) => (way === DROP ? 0 : way === TOSS ? -1 : D.length > 1 ? Math.sign(i - mid) : 1),
    box = ts.closest('.thr'),
    q = D[0].e.getBoundingClientRect(),
    end = D.at(-1).e.getBoundingClientRect(),
    w = q.width,
    span = (end.right - q.left) / 2,
    high = Math.max(30, q.top - box.querySelector('.tq').getBoundingClientRect().bottom - w * 0.45), // 不會蓋住上面的名字
    wall = P.wall && way === TOSS ? Math.max(w * 0.15, innerWidth / 2 - span - w * 0.35) : 0,
    U = Math.min(P.far * w, innerWidth / 2 + (way === MEET && D.length > 1 ? w * 0.3 - span - mid * w * 0.5 : span * 0.7)) + 2 * wall,
    back = Math.min(Math.min(P.far, 2.2) * w * Math.sin(DEL), high * 0.4), // 由後面滾過來時，在畫面上高出幾多
    // 每一段走多遠：騰空時等速，每次落地剩六成，最後慢慢停
    go = P.hop.map((d, k) => d * 0.6 ** k),
    last = (P.roll * 0.6 ** P.hop.length) / 2,
    all = go.reduce((a, x) => a + x, last),
    spin = P.hop.reduce((a, d, k) => a + d * 0.7 ** k, 0),
    G = (8 * high) / 0.86 ** 2,
    t0 = performance.now(),
    // 光圈在落地的位置散開
    ring = (k, x) => box.style.setProperty(`--x${k}`, `${x}px`),
    draw = (t) => {
      // u 還要走多遠，a 還要翻幾多，h 離枱面多高
      let u = all,
        a = spin,
        at = 0,
        k = 0;
      for (; k < P.hop.length && t >= at + P.hop[k]; k++) {
        at += P.hop[k];
        u -= go[k];
        a -= P.hop[k] * 0.7 ** k;
      }
      const r = t - at;
      let h = 0;
      if (k < P.hop.length) {
        const d = P.hop[k],
          x = !k && !P.up ? r + d : r, // 由手上落下：由弧的最高點開始
          full = !k && !P.up ? 2 * d : d;
        h = (G / 2) * x * (full - x);
        u -= r * 0.6 ** k;
        a -= r * 0.7 ** k;
      } else {
        const z = Math.max(0, 1 - r / P.roll);
        u = last * z * z;
        a = 0;
      }
      u = (u / all) * U;
      const at0 = (side) => (wall ? (u < wall ? u : 2 * wall - u) : side * u);
      if (r === 0 && k && k < 3) ring(k, way === TOSS ? at0(-1) : 0);
      for (const o of D) {
        const side = from(o.i),
          x = at0(side),
          y0 = side ? 0 : (u / U) * back,
          be = (-x / w) * (Math.PI / 2),
          al = -(a / spin) * P.turns * 2 * Math.PI * o.dir * (1 + o.i * 0.12) - (y0 / Math.sin(DEL) / w) * (Math.PI / 2),
          yaw = +o.s.dataset.y + (a / spin) * P.turns * 0.9 * o.dir,
          R = drot(yaw, al, be),
          low = Math.min(...DC.map((c) => R(c)[3])) / 42; // 斜放時角會凸出，要升高一點才不會插入枱面
        dpaint(o.s, dframe(yaw, al, be));
        // 各粒的高度少少不同，看起來才自然
        const y = h * (1 - o.i * 0.09) * (side ? 1 : 1 - back / high) + (-low - 1) * (w / 2) * Math.cos(DEL),
          f = Math.min(1, h / (w * 2));
        o.e.style.transform = `translate(${x + (o.i - mid) * w * 0.5 * Math.min(1, u / (w * 4))}px, ${-y0}px)`;
        o.lf.style.transform = `translateY(${-y}px)`;
        o.sd.style.transform = `scale(${1 + f * 0.6})`;
        o.sd.style.opacity = 1 - f * 0.75;
        o.e.style.opacity = P.up && side ? 1 : Math.min(1, t / 0.12);
      }
    },
    step = (now) => {
      if (!ts.isConnected || !ts.contains(D[0].e) || box.classList.contains('turn')) return;
      const t = Math.min(P.T, Math.max(0, now - t0) / 1000);
      draw(t);
      if (t < P.T) requestAnimationFrame(step);
    };
  for (const x of [P.at[1].t, P.at[0].t, 0]) draw(x);
  requestAnimationFrame(step);
  return () => draw(P.T); // 轉到正面之前，一定已經停在結果
}
