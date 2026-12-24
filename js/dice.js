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
const cubes = (r, g, go) =>
  `<div class="cubes ${go ? 'go3' : ''}">${r
    .map((n, i) => {
      const k = i - (r.length - 1) / 2;
      return `<div class="dz" role="img" aria-label="${g === 'fish' ? FACE[n] : n + ' 點'}" style="--x:${(go === 'up' ? 0 : -150) - k * 50}px;--y:${go === 'up' ? -30 : 190}px;--d:${i * 0.09}s"><i class="sd"></i><div class="lf">${dieSvg(g === 'fish' ? n + 1 : n, g, i)}</div></div>`;
    })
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
// 翻滾：開始移動時逐格轉動，最後停在結果向上
addEventListener('animationstart', (e) => {
  if (e.animationName !== 'thx') return;
  const s = e.target.querySelector('.cb'),
    i = +s.dataset.i,
    yaw = +s.dataset.y,
    t0 = performance.now(),
    { t: len = 1, spin = 1 } = e.target.closest('.thr')?.dataset || {};
  const st = (t) => {
    if (!s.isConnected || s.closest('.trn')) return;
    const k = Math.min(1, (t - t0) / (1150 * len)),
      q = (1 - Math.max(0, k)) ** 2.2;
    dpaint(s, dframe(yaw + q * 3 * spin, -q * (12.5 + i * 2) * spin, q * (7 + i * 2) * spin));
    if (k < 1) requestAnimationFrame(st);
  };
  st(t0);
});
