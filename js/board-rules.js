// 行大運的規則
/* ---------- 行大運：規則 ---------- */
const N = 40, // 標準地圖的格數。大地圖多了 MORE，特大地圖再多 EXTRA，現在有幾多格要看 C.length
  wait = (t) => new Promise((r) => setTimeout(r, t)),
  R10 = (x) => Math.max(10, Math.round(x / 10) * 10);
let anim = 0,
  tm = 0,
  zoom = 1,
  drag = 0;
/* ---------- 地圖大小 ---------- */
// 地圖編號 big：0 標準、1 大地圖、2 特大地圖
// 格子編號：0 至 39 是標準地圖，40 起是 MORE，48 起是 EXTRA。編號不等於走路的次序
// ROUTE 是走路的次序，AT[c] 是第 c 格在路上的位置
const ROUTE = [],
  AT = [];
const mapMore = (big) => [...(big ? MORE : []), ...(big > 1 ? EXTRA : [])],
  // 第 c 格的資料，不理現在用哪張地圖
  cellOf = (c) => C[c] || mapMore(2)[c - N];
function mapSet(big) {
  const more = mapMore(big);
  C.length = N;
  C.push(...more);
  ROUTE.length = AT.length = 0;
  for (let c = 0; c < N; c++) ROUTE.push(c, ...more.map((_, k) => N + k).filter((x) => C[x][6] === c));
  ROUTE.forEach((c, k) => (AT[c] = k));
}
mapSet(0);
// 由第 c 格走 n 步（負數是後退）會到哪一格
const stepOf = (c, n) => ROUTE[(AT[c] + (n % ROUTE.length) + ROUTE.length) % ROUTE.length];
const all = (v) => S.names.map(() => v);
// 規則頁（js/board-guide.js）和規則讀同一份，所以改了這裡，說明也會跟着變
// jail 提早離開差館、tries 第幾個回合一定免費離開、port 大橋口岸、broke 破產重新領多少、card 道具滿了或未有舖時改領多少
// floor 拍賣底價、sell 拆賣一層、mort 按揭、redeem 贖回：都是舖價的比例。bill 搶埋單的最少和最多、half 起樓費
const RULE = {
  jail: 100,
  tries: 3,
  port: 100,
  broke: 500,
  card: 100,
  floor: 0.4,
  sell: 0.25,
  mort: 0.5,
  redeem: 0.55,
  build: 0.5,
  bill: [60, 160],
  items: 3,
  buys: 2, // 每次到花市最多買幾件
  // 逆轉：劫富濟貧拿走現金的幾成（最少多少）、大抽獎的獎金、沒有舖位可派時改派多少
  robin: [0.2, 200],
  draw: 800,
  lot: 400,
  goods: 5, // 花市每次擺幾款道具
  back: 3, // 炮仗嚇退幾格
  trap: 120, // 蕉皮賠多少
  scratch: [0, 50, 150, 300], // 刮刮樂：每次由這幾個抽一個
  pal: 130, // 雙份利是每人收多少
  duel: [250, 100], // 猜枚：贏收多少、輸賠多少
  refund: [0.1, 300], // 退稅日：退租金的幾成，最多多少
};
// 真人房間（js/board-net.js）：每個座位都是真人，0 號仍然是這部手機的人。測試模式只有 0 號是真人
const RB = () => BD.on,
  human = (i) => !i || RB();
const shuf = (a) => {
  for (let i = a.length; i > 1;) {
    const j = R(i--);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const newBoard = () => ({
  v: 3,
  nv: 1,
  gid: R(1e9) + 1,
  ph: 'pick',
  tok: S.names.map((_, i) => i),
  max: 15,
  sec: S.sec,
  big: 0,
  deal: true,
  pos: all(0),
  cash: all(MONEY.start),
  jail: all(0),
  free: all(0),
  broke: all(0),
  earn: all(0),
  paid: all(0),
  items: S.names.map(() => []),
  own: {},
  pot: 0,
  block: -1,
  turn: 0,
  round: 1,
  dbl: 0,
  again: 0,
  d: [3, 5],
  logs: ['新年行大運，由你先擲骰'],
  card: null,
  cas: null,
  race: null,
  auc: null,
  offer: null,
  tr: null,
  news: -1,
  fx: '',
  decks: { c: [], g: [], n: [] },
  sub: '',
  msg: '',
  view: -1,
});
// 抽一張：decks 只記住還剩哪些，抽的一刻才決定是哪一張，所以沒有人可以預先知道下一張
const draw1 = (k, n) => {
  const D = S.board.decks;
  D[k] = D[k].filter((x) => x < n);
  const was = D[k + 'z']; // 上一張：整疊抽完重新洗過，不會即刻又抽到同一張
  let L = D[k];
  if (!L.length) {
    D[k] = [...Array(n).keys()];
    L = n > 1 ? D[k].filter((x) => x !== was) : D[k];
  }
  const x = L[R(L.length)];
  D[k].splice(D[k].indexOf(x), 1);
  return (D[k + 'z'] = x);
};
// 節日和生肖。沒有生肖的舊存檔會當作沒有能力
const ZV = { 起點: 70, 籤: 50, 孖寶: 60, 三輪: 20, 食福: 70, 收租: 15, 交租: 15, 買舖: 0.75, 起樓: 0.9, 十輪: 100, 遙控: 20 };
const YMD = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
const lny = (now = new Date()) => LNY.find(([t]) => YMD(now) < Date.parse(t) / 864e5 + 300) || LNY[LNY.length - 1];
// 今日是哪個節日：由玩家指定，或者按裝置日期
const today = (now = new Date()) => {
  if (S.day !== 'auto') return FDAY[S.day] ? S.day : '';
  const n = YMD(now) - Date.parse(lny(now)[0]) / 864e5;
  return Object.keys(FDAY).find((k) => FDAY[k].d === n) || '';
};
const zo = (i, n) => S.board.zoo && S.board.zoo[i] >= 0 && ZOO[S.board.zoo[i]][0] === n;
// 本命年：和今年生肖一樣的人，開局收平安利是和風車
const benming = (i) => zo(i, lny()[1]);
/* ---------- 終局 ---------- */
// 大事編號：NEWS 由 0 數起，終局的 FINAL 由 100 數起，所以 NEWS 加了新的，舊局的編號也不會變
const FN = 100,
  NW = (k) => (k >= FN ? FINAL[k - FN] : NEWS[k]),
  evt = (x) => EVT[x] || FINAL.find((e) => e[2] === x)?.[4] || '';
// 舊局：終局大事的編號接在當時的 15 款大事之後，換成新的編號
const newsId = (B) => {
  if (!B.nv) {
    const x = (k) => (k >= 15 && k < FN ? k - 15 + FN : k);
    B.news = x(B.news);
    for (const h of B.hist || []) h.n = x(h.n);
    B.nv = 1;
  }
  return B;
};
const finLen = (max) => ([...FINLEN].reverse().find(([m]) => m <= max) || [0, 5])[1],
  finLeft = () => S.board.max - S.board.round + 1,
  finAt = (e) => e[5][finLen(S.board.max) > 5 ? 'long' : 'short'];
// 已經開始的終局大事合起來的效果。未到終局就全部是原本的數值
const fin = () =>
  FINAL.filter((e) => S.board.ph !== 'pick' && finAt(e) >= finLeft()).reduce(
    (a, [, , , , , x]) => ({ on: 1, rent: x.rent || a.rent, go: x.go || a.go, build: x.build || a.build, sale: x.sale || a.sale }),
    { on: 0, rent: 1, go: 1, build: BUILDMAX, sale: 0 },
  );
// 這個回合還可以起多少層
const buildLeft = () => Math.max(0, fin().build - (S.board.bn || 0));
const canBuildNow = (i) => mine(i).filter((c) => canBuild(i, c) && S.board.cash[i] >= bcost(c));
// 按總資產由多至少排座位，已離開的人不計
const ranks = () => seatsIn().sort((a, b) => worth(b) - worth(a));
// 排在後面的一半人（三個人就是最尾那個）。「撐小店」整輪用開始時的名次
const lagging = () => ((r) => r.slice(Math.ceil(r.length / 2)))(ranks()),
  behind = (i) => !!S.board.low?.[i];
// 這一格的租金倍數（大事和終局相乘，有上限）
const rentMul = (c) => {
  const x = S.board.fx,
    n = C[c][0],
    e =
      x === 'gold' || (x === 'small' && behind(own(c)?.[0]))
        ? 2
        : (x === 'hot' && S.board.hot?.includes(c)) || (x === 'fire' && FIRE.includes(n)) || (x === 'food' && FOOD.includes(n))
          ? 3
          : 1;
  return Math.min(RENTCAP, e * fin().rent);
};
// 經過起點收多少
const goPay = (i) =>
  [MONEY.go, MONEY.goBig, MONEY.goMax][+S.board.big || 0] * fin().go * (S.board.fx === 'go3' ? 3 : 1) +
  (zo(i, '鼠') ? ZV.起點 : 0) +
  (S.board.day === 'd1' ? 88 : 0);
const passGo = (i) => {
  const x = goPay(i);
  inc(i, i, x, 'go', 0);
  S.board.cash[i] += x;
  note(`，過起點領 ${x}`);
};
const shopv = (k) => IT[k][2] * (S.board.day === 'eve' ? 0.5 : 1);
const cardOf = ([k, x]) => {
  const c = (k === 'c' ? LOTS : LAIS)[x];
  return c[2].broom && S.board.day === 'd1' ? NOBROOM : c;
};
const own = (c) => S.board.own[c],
  mine = (i, g) => C.map((x, c) => c).filter((c) => own(c) && own(c)[0] === i && (!g || C[c][3] === g));
const grp = (g) => C.map((x, c) => c).filter((c) => C[c][3] === g),
  full = (i, g) => mine(i, g).length === grp(g).length;
const mul = () => ({ half: 0.5, up: 1.3 })[S.board.fx] || 1,
  price = (c) => R10(C[c][2] * mul()),
  bcost = (c) => R10(C[c][2] * RULE.build * mul() * (own(c) && zo(own(c)[0], '牛') ? ZV.起樓 : 1));
const baseRent = (c, l) => R10((C[c][2] * RENT[l]) / 100);
function rent(c) {
  const B = S.board,
    [o, l, m] = own(c);
  if (m || B.fx === 'closed' || B.shut?.[c]) return 0;
  let r =
    C[c][1] === 't'
      ? RIDE[C.filter((x, j) => x[1] === 't' && own(j) && own(j)[0] === o).length - 1]
      : baseRent(c, l) * (!l && full(o, C[c][3]) ? 2 : 1);
  r *= rentMul(c);
  if (B.day === 'd3') r *= 0.8;
  return R10(r) + (r && zo(o, '虎') ? ZV.收租 : 0);
}
// 仍然在玩的座位
const seatsIn = () => S.names.map((_, j) => j).filter((j) => !bdGone(j));
const worth = (i) =>
  S.board.cash[i] -
  RULE.broke * S.board.broke[i] +
  mine(i).reduce((a, c) => a + C[c][2] * (own(c)[2] ? 0.5 : 1) + own(c)[1] * C[c][2] * 0.5, 0);
const note = (t) => {
    S.board.logs[0] += t;
  },
  say = (t) => {
    const L = S.board.logs;
    L.unshift(t);
    L.length = Math.min(6, L.length);
  };
const use = (i, k) => {
  const a = S.board.items[i],
    x = a.indexOf(k);
  if (x < 0) return 0;
  a.splice(x, 1);
  return 1;
};
const canBuild = (i, c) => {
  const o = own(c),
    g = C[c][3];
  if (!o || o[0] !== i || !g || o[1] > 3 || o[2]) return 0;
  const m = mine(i, g);
  return m.length > 1 && !m.some((x) => own(x)[2]) && o[1] <= Math.min(...m.map((x) => own(x)[1]));
};
const canMort = (i, c) => own(c) && own(c)[0] === i && !own(c)[2] && (!C[c][3] || mine(i, C[c][3]).every((x) => !own(x)[1]));
// 獎池的進出，最近幾筆寫在規則的「獎池」。v 是正數即放入，負數即贏走；y 是原因
function potLog(i, v, y) {
  if (v) (S.board.potL ||= []).unshift({ n: (S.board.potN = (S.board.potN || 0) + 1), i, v, y });
  if (S.board.potL?.length > 8) S.board.potL.length = 8;
}
// to 是收錢的人；沒有就放入獎池，why 是放入獎池的原因
function pay(i, v, to = -1, why = '') {
  const B = S.board;
  if (bdGone(i)) return 0;
  v = Math.round(v);
  let sold = 0;
  const mg = [];
  while (B.cash[i] < v) {
    const m = mine(i),
      h = m.filter((c) => own(c)[1]).sort((a, b) => own(b)[1] - own(a)[1] || C[a][2] - C[b][2])[0];
    if (h !== undefined) {
      own(h)[1]--;
      B.cash[i] += C[h][2] * RULE.sell;
      sold++;
      continue;
    }
    const q = m.filter((c) => !own(c)[2]).sort((a, b) => C[a][2] - C[b][2])[0];
    if (q === undefined) break;
    own(q)[2] = 1;
    B.cash[i] += C[q][2] * RULE.mort;
    mg.push(C[q][0]);
  }
  if (sold) note(`，${S.names[i]}拆賣 ${sold} 層樓`);
  if (mg.length) note(`，${S.names[i]}按揭${mg.join('、')}`);
  const x = Math.min(v, B.cash[i]);
  B.cash[i] -= x;
  if (to >= 0) B.cash[to] += x;
  else {
    B.pot += x;
    potLog(i, x, why);
  }
  if (x < v) {
    for (const c of mine(i))
      if (to >= 0) B.own[c] = [to, 0, own(c)[2]];
      else delete B.own[c];
    B.broke[i]++;
    B.cash[i] = RULE.broke;
    note(`，${S.names[i]}破產，舖位${to >= 0 ? '歸' + S.names[to] : '充公'}，親友夾 ${RULE.broke} 給他重新開始`);
  }
  return x;
}
const each = (i, v) =>
  S.names.forEach((_, j) => {
    if (j === i || bdGone(j)) return;
    const x = v > 0 ? pay(j, v, i) : pay(i, -v, j);
    inc(j, i, v > 0 ? -x : x, 'gift');
  });
// 還要等幾個回合就免費離開（0 是今個回合擲到什麼都可以走）
const jailLeft = (i) => Math.max(0, RULE.tries - S.board.jail[i]);
// 電腦玩家：自己每輪收得到租、又不是下一次就免費，才付錢早走；沒有舖又缺錢就慢慢等
const jailGo = (i) => jailLeft(i) > 0 && S.board.cash[i] > 700 && (mine(i).some((c) => own(c)[1]) || unsold().length > C.length / 8);
function toJail(i) {
  const B = S.board;
  B.pos[i] = 10;
  B.jail[i] = 1;
  B.again = 0;
  B.dbl = 0;
  B.fast = B.twice = 0;
  note('，要去差館協助調查');
}
function gotoCell(i, c) {
  const B = S.board;
  if (AT[c] <= AT[B.pos[i]]) passGo(i);
  B.pos[i] = c;
}
// 先算好整個回合的結果，再播動畫。所以動畫中途斷線或離開，局勢都不會停在一半
// pw 是力度（0 至 100），只影響骰子動畫和聲音。點數在真人房間由伺服器擲（v），測試模式由 R() 決定
function turn(n, pw = -1, v = null) {
  const B = S.board;
  if (anim || B.egg || B.ph !== 'roll') return;
  if (RB() && !n && !v) return bdRoll((v) => turn(0, pw, v));
  const i = B.turn,
    from = B.pos[i],
    slow = B.slow?.[i] && !B.jail[i] && !n,
    one = slow || (B.fx === 'one' && !B.jail[i] && !n);
  Object.assign(B, { sub: '', view: -1, msg: '', foc: -1, toast: '', fl: [] });
  B.d = n ? [n - Math.max(1, n - 6), Math.max(1, n - 6)] : (v || [R(6) + 1, R(6) + 1]).slice(0, one ? 1 : 2);
  if (slow) B.slow[i] = 0;
  if (n) itLog(2, 'use', i, -1, n, destOf(i, n));
  const two = !n && !one && B.d[0] === B.d[1],
    path = walk(i, two, n);
  B.mv = { k: (B.mv?.k || 0) + 1, i, d: B.d, two: +two, from, path, pw, rc: n || 0 };
  if (RB()) bdSync();
  return play(B.mv);
}
// 計算一次擲骰：回傳經過的格子。n 是用遙控骰揀的步數
function walk(i, two, n) {
  const B = S.board,
    sum = B.d.reduce((a, b) => a + b),
    s = (B.fast || (B.fx === 'twice' && !n)) && !B.jail[i] ? sum * 2 : sum,
    dir = B.fx === 'back' ? -1 : 1,
    path = [];
  say(`${S.names[i]}擲出 ${sum}`);
  if (s > sum) note(B.fast ? `，著住${IT[6][0]}行 ${s} 步` : `，行雙倍，${s} 步`);
  if (dir < 0) note('，向後行');
  B.fast = 0;
  B.again = 0;
  if (B.jail[i]) {
    if (two) {
      B.jail[i] = 0;
      note('，擲到孖寶，即時離開差館');
    } else if (++B.jail[i] > RULE.tries) {
      B.jail[i] = 0;
      note('，等夠喇，免費離開差館');
    } else {
      note(`，擲不到孖寶，留在差館，再等 ${jailLeft(i)} 個回合就免費離開`);
      end();
      return path;
    }
  } else if (two) {
    if (++B.dbl > 2) {
      note('，連續三次孖寶');
      toJail(i);
      end();
      return path;
    }
    B.again = 1;
    note('，孖寶可以再擲');
    if (zo(i, '馬')) {
      B.cash[i] += ZV.孖寶;
      note(`，屬馬收 ${ZV.孖寶}`);
    }
  }
  for (let k = 0; k < s; k++) {
    const p = (B.pos[i] = stepOf(B.pos[i], dir));
    path.push(p);
    if (!p && dir > 0) passGo(i);
    if (B.block === p) {
      B.block = -1;
      note('，遇上掘路要停低');
      itLog(3, 'hit', B.bby ?? -1, i, s - k - 1, p);
      break;
    }
  }
  land(i);
  return path;
}
// 擲骰結果：3 + 5 = 8，行 8 步。被掘路牌截停或在差館，步數會不同
const rollSum = (d, two, n) =>
  `<b class="eq">${d.length > 1 ? `<span>${d.join(' + ')} =</span><i>${d[0] + d[1]}</i>` : `<i>${d[0]}</i>`}</b><strong class="${two ? 'up' : ''}">${two ? '孖寶！' : ''}${n ? `行 ${n} 步` : '留在原位'}</strong>`;
// 播放一次擲骰和行走。局勢已經是最後結果，這裡只是暫時把棋子放回路上
async function play({ k, i, d, two, from, path, pw = -1, rc = 0 }) {
  let fin = 0;
  const B = S.board,
    real = B.pos[i],
    foc = B.foc,
    still = calm(),
    q = () => document.getElementById('bd'),
    s = d.reduce((a, b) => a + b),
    done = () => {
      if (fin) return S.board === B;
      fin = 1;
      B.pos[i] = real;
      B.foc = foc;
      walkAt = null;
      walkI = -1;
      live = anim = 0;
      return S.board === B;
    };
  document.querySelector('#evd.rks')?.close();
  turnOff(); // 已經擲了骰，「輪到你」不可以在走棋時再彈出來
  anim = 1;
  try {
    B.pos[i] = B.foc = from;
    if (!i) {
      // 自己行：回到自己選的看法，看得到棋子。別人行：不動你拖好的位置
      B.who = -1;
      if (cam0 && !zoom) camReset();
    }
    // 行走時，底部的按鈕欄不蓋住地圖，並先捲到看得見整張地圖（骰子正蓋住畫面，不會見到捲動）
    app.classList.add('moving');
    document.querySelector('.cbox')?.scrollIntoView({ block: B.big && !bigScreen() ? 'start' : 'nearest' });
    app.querySelectorAll('.dockb button').forEach((b) => (b.disabled = true));
    view();
    // 擲骰之前用的道具，先給大家看清楚
    await itNow((e) => ['use', 'ward'].includes(e.y) && e.k > 1, 1300);
    if (itL.length) itOff(); // 看完才擲骰，通知不留在骰子上面
    if (S.board !== B || cur() !== 'board') return done();
    if (q())
      await showRoll(
        d,
        'dice',
        `${tkn(i, 'big')}${E(S.names[i])}${rc ? `用${IT[2][0]}` : `${pw < 0 ? '' : forceName(pw)}擲骰`}`,
        rollSum(d, two, path.length),
        0,
        pw,
        1800,
        k,
      );
    if (S.board !== B || cur() !== 'board') return done();
    if (q()) q().innerHTML = dies(d);
    const go = path.length && !still;
    let was = from;
    if (go) {
      walkI = i;
      pcDraw();
    }
    for (const [k, p] of path.entries()) {
      if (go) {
        live = 1;
        await hopTo(i, was, p, 200, k === path.length - 1);
        if (S.board !== B || cur() !== 'board') return done();
        snd('step');
      }
      was = p;
      B.pos[i] = B.foc = p;
      const at = document.getElementById('at' + i),
        hr = document.getElementById(i ? 'step' : 'here');
      if (at) at.textContent = C[p][0];
      if (hr) hr.style.cssText = box(p) + `;--o:${COL[i]}`;
      if (k === path.length - 1) walkI = -1;
      pcDraw();
      if (!p) await goPass(i);
      if (S.board !== B || cur() !== 'board') return done();
    }
    // 停低之後定一定，看清楚到了哪一格，才彈出下一張卡
    await itNow((e) => e.y === 'hit', 900);
    if (S.board !== B || cur() !== 'board') return done();
    if (go) await wait(380);
    await potNow();
    if (S.board !== B || cur() !== 'board') return done();
  } catch (err) {
    console.error('board play error:', err);
  } finally {
    done();
  }
  if (S.board !== B || cur() !== 'board') return;
  if (RB()) bdNext();
  else upd();
}
const upd = () => (cur() === 'board' ? draw() : keep());
function land(i) {
  const B = S.board,
    cash0 = B.cash[i],
    p = B.pos[i],
    [n, k, v] = C[p],
    o = own(p);
  note(`，到了${n}`);
  // 彩蛋：單人試玩在這裡找，房間由伺服器找。at 記錄誰停在哪一格，k 每次加一
  if (RB()) B.at = { k: (B.at?.k || 0) + 1, p: bdPid(i), c: p };
  else eggAt(i, p);
  B.ph = 'roll';
  B.disc = 0;
  slip(i, p);
  if (k === 'p' || k === 't') {
    if (!o) {
      if (B.cash[i] >= price(p)) {
        B.ph = 'buy';
        return;
      }
      note('，錢不夠');
      return auction(p);
    }
    if (o[0] !== i) {
      let r = rent(p);
      if (r && B.jail[o[0]]) note(`，${S.names[o[0]]}坐監，今次免租`);
      else if (!r) note(o[2] ? '，舖頭按揭中，不用付租' : B.shut?.[p] ? '，舖頭圍咗板裝修，唔使交租' : '，停工免租');
      else if (use(i, 1)) {
        note('，風車擋了租金');
        itLog(1, 'use', i, o[0], r, p);
      } else {
        if (zo(i, '狗')) r = Math.max(0, r - ZV.交租);
        const two = use(o[0], 0);
        if (two) {
          r *= 2;
          note(`，${S.names[o[0]]}的桃花開了`);
        }
        note(`，付${S.names[o[0]]}租金 ${r}`);
        const x = pay(i, r, o[0]);
        B.paid[i] += x;
        B.earn[o[0]] += x;
        inc(o[0], i, x, 'rent', p, two);
        if (two) itLog(0, 'use', o[0], i, x, p);
      }
    }
  } else if (k === 'c' || k === 'g') {
    B.card = [k, draw1(k, (k === 'c' ? LOTS : LAIS).length)];
    B.ph = 'card';
    return;
  } else if (k === 'f') {
    B.goods = goodsOut();
    B.sn = 0;
    if (B.items[i].length < RULE.items && B.goods.some((k) => B.cash[i] >= shopv(k))) {
      B.ph = 'shop';
      return;
    }
    note('，逛了一圈');
  } else if (k === 'k') {
    B.ph = 'cas';
    B.cas = newBets(6);
    return;
  } else if (k === 'h') {
    B.ph = 'race';
    B.race = newBets(4);
    return;
  } else if (k === 'x') {
    if (zo(i, '雞')) note('，屬雞唔使交');
    else {
      note(`，付 ${v} 入獎池`);
      pay(i, v, -1, n);
    }
  } else if (k === 'j') toJail(i);
  else if (k === 'q') note('，只是路過探班');
  else if (k === 'b') {
    B.cash[i] += RULE.port;
    note(`，過關順利，領車馬費 ${RULE.port}`);
  } else if (k === 'y') {
    if (B.pot) {
      B.cash[i] += B.pot;
      note(`，贏走獎池 ${B.pot}`);
      potLog(i, -B.pot, n);
      B.pot = 0;
    } else note('，獎池還是空的，歎杯奶茶');
    S.names.forEach((_, j) => {
      if (zo(j, '豬') && !bdGone(j)) {
        B.cash[j] += ZV.食福;
        note(`，${S.names[j]}有食福，收 ${ZV.食福}`);
      }
    });
    if (openBill(B.cash[i] - cash0)) return;
  }
  if (human(i)) {
    B.land = { c: p, d: B.cash[i] - cash0, t: B.logs[0].split(`，到了${n}`).pop().replace(/^，/, '') };
    B.ph = 'land';
    return;
  }
  end();
}
// ch 是二選一時揀了哪一個。結果涉及其他人，或者要揀要抽的，全部手機都會彈出一張結果
function card(ch = 0) {
  const B = S.board,
    i = B.turn,
    [h, t, e0] = cardOf(B.card),
    was = [[...B.cash], B.items.map((a) => a.length), [...B.pos]],
    pick = e0.pick?.[ch] || e0.pick?.[0],
    e = pick ? pick[1] : e0,
    ic = B.card[0] === 'c' ? '籤' : '利是';
  B.card = null;
  note(`，${t}`);
  if (pick) note(`，揀咗${pick[0]}`);
  if (zo(i, '龍')) {
    B.cash[i] += ZV.籤;
    note(`，屬龍收 ${ZV.籤}`);
  }
  cardDo(i, e, t);
  if (pick || ['rnd', 'all', 'last', 'lots', 'pot', 'swap', 'march', 'it', 'again', 'slow', 'each', 'low'].some((x) => x in e))
    cardLog(i, h, pick ? pick[0] : t, ic, was);
  cardGo(i, e);
}
// 比較抽卡前後，寫明每個人多了或少了什麼
function cardLog(i, t, d, a, [cash, had, pos]) {
  const B = S.board,
    r = [];
  seatsIn().forEach((j) => {
    const v = B.cash[j] - cash[j];
    if (v) r.push([j, v > 0 ? `+${v}` : `−${-v}`, +(v > 0)]);
    if (B.items[j].length > had[j]) r.push([j, `+${IT[B.items[j].at(-1)][0]}`, 1]);
    if (B.pos[j] !== pos[j]) r.push([j, `去${C[B.pos[j]][0]}`, 1]);
  });
  if (!r.length) r.push([i, B.twice ? '再擲一次' : B.slow?.[i] ? '下次一粒骰' : '今次冇中', +!!B.twice]);
  itLog(0, 'card', i, -1, 0, -1);
  Object.assign(B.its.at(-1), { t, d, a, r });
}
const upBest = (i) =>
  mine(i)
    .filter((c) => C[c][3] && own(c)[1] < 4 && !own(c)[2])
    .sort((a, b) => C[b][2] - C[a][2])[0];
function cardDo(i, e, t) {
  const B = S.board,
    get = (v, why) => {
      B.cash[i] += v;
      note(`${why}，收 ${v}`);
    };
  if (e.rnd) {
    const v = e.rnd[R(e.rnd.length)];
    if (v) get(v, '，中咗');
    else note('，冇中');
  }
  if (e.all) seatsIn().forEach((j) => (B.cash[j] += e.all));
  if (e.lots) {
    const n = mine(i).length;
    get(n ? n * e.lots : RULE.card, n ? `，${n} 間舖` : '，未有舖');
  }
  if (e.pot) {
    const v = Math.min(B.pot, R10((B.pot * e.pot) / 100));
    B.pot -= v;
    potLog(i, -v, '求籤');
    get(v, '，獎池');
  }
  if (e.last) {
    const j = ranks().at(-1);
    if (j === i) get(e.last, '，最低係自己');
    else note(`，${S.names[j]}收 ${pay(i, e.last, j)}`);
  }
  if (e.swap) {
    const j = ranks().find((j) => j !== i && !B.jail[j]);
    if (j === undefined) get(RULE.card, '，冇人可以換');
    else {
      [B.pos[i], B.pos[j]] = [B.pos[j], B.pos[i]];
      note(`，同${S.names[j]}交換咗位置`);
    }
  }
  if (e.march) seatsIn().forEach((j) => !B.jail[j] && (B.pos[j] = stepOf(B.pos[j], e.march)));
  if (e.again) B.twice = 1;
  if (e.slow) (B.slow ||= all(0))[i] = 1;
  if (e.it !== undefined) {
    if (itGet(i, e.it)) note(`：${IT[e.it][0]}`);
    else get(RULE.card, '，道具滿咗');
  }
  if (e.m > 0) B.cash[i] += e.m;
  else if (e.m) pay(i, -e.m, -1, t);
  if (e.each) each(i, e.each);
  if (e.fix) pay(i, e.fix * mine(i).reduce((a, c) => a + own(c)[1], 0), -1, t);
  if (e.low) {
    const v = lagging().includes(i) ? e.low : RULE.card;
    B.cash[i] += v;
    note(`，收 ${v}`);
  }
  if (e.free) B.free[i]++;
  if (e.item) {
    const z = R(IT.length);
    if (itGet(i, z)) note(`：${IT[z][0]}`);
    else B.cash[i] += RULE.card;
  }
  if (e.up) {
    const c = upBest(i);
    if (c !== undefined) {
      own(c)[1]++;
      note(`，${C[c][0]}加建一層`);
    } else {
      B.cash[i] += RULE.card;
      note(`，未有舖，改領 ${RULE.card}`);
    }
  }
  if (e.down) {
    const r = seatsIn().sort((a, b) => worth(b) - worth(a))[0],
      c = mine(r)
        .filter((c) => own(c)[1])
        .sort((a, b) => own(b)[1] - own(a)[1])[0];
    if (c !== undefined) {
      own(c)[1]--;
      note(`，${S.names[r]}的${C[c][0]}拆了一層`);
    } else note('，沒有樓可以拆');
  }
}
// 要去另一格的，最後才行
function cardGo(i, e) {
  const B = S.board;
  if (e.home) {
    const c = mine(i).sort((a, b) => C[b][2] - C[a][2])[0];
    if (c !== undefined) {
      gotoCell(i, c);
      return land(i);
    }
    B.cash[i] += RULE.card;
    note(`，未有舖，改領 ${RULE.card}`);
  }
  if (e.jail) {
    toJail(i);
    return end();
  }
  if (e.back) {
    B.pos[i] = stepOf(B.pos[i], -e.back);
    return land(i);
  }
  if (e.near) {
    let c = B.pos[i];
    do c = stepOf(c, 1);
    while (C[c][1] !== 't');
    gotoCell(i, c);
    return land(i);
  }
  if (e.go !== undefined) {
    gotoCell(i, e.go);
    return e.go ? land(i) : end();
  }
  if (e.half) {
    const f = C.map((x, c) => c).filter((c) => C[c][1] === 'p' && !own(c));
    if (f.length) {
      const c = f[R(f.length)];
      if (B.cash[i] >= R10(price(c) / 2)) {
        B.disc = 1;
        B.pos[i] = c;
        B.ph = 'buy';
        note(`：${C[c][0]}`);
        return;
      }
      note('，可惜錢不夠');
    }
  }
  end();
}
const ask = (c) => R10((S.board.disc ? price(c) / 2 : price(c)) * (zo(S.board.turn, '蛇') ? ZV.買舖 : 1));
function buy(y) {
  const B = S.board,
    i = B.turn,
    c = B.pos[i];
  if (y) {
    B.cash[i] -= ask(c);
    take(i, c);
    note('，買下了');
    return end();
  }
  B.disc = 0;
  note('，不買，公開拍賣');
  auction(c);
}
function take(i, c) {
  S.board.own[c] = [i, 0, 0];
  if (C[c][3] && full(i, C[c][3])) note('，同色集齊');
}
// 拍賣：對手各有心理價位
const lim = (j, c) =>
  Math.min(S.board.cash[j] - 100, Math.round((C[c][2] * (0.6 + R(50) / 100) * (C[c][3] && mine(j, C[c][3]).length ? 1.4 : 1)) / 10) * 10);
// sale：每輪開始的清倉拍賣，完成後由原本那個人擲骰，不會跳過他
function auction(c, sale) {
  const B = S.board,
    v = R10(C[c][2] * RULE.floor);
  if (RB()) {
    B.auc = { c, v, by: -1, out: all(0), sale };
    B.ph = 'auc';
    return aucCheck();
  }
  B.auc = { c, v, by: -1, sale, l: S.names.map((_, j) => (j ? lim(j, c) : 0)) };
  B.ph = 'auc';
  raise();
  if (B.cash[0] < B.auc.v + 10 && B.auc.by !== 0) closeAuc();
}
function raise() {
  const A = S.board.auc,
    w = A.l.map((x, j) => j).filter((j) => j && j !== A.by && A.l[j] >= A.v + (A.by < 0 ? 0 : 10));
  if (!w.length) return 0;
  A.by = w[R(w.length)];
  A.v += A.by >= 0 && A.bid ? 10 : 0;
  A.bid = 1;
  return 1;
}
// 真人拍賣：仍然可以出價的人。沒有就成交
const aucOpen = () => {
  const B = S.board,
    A = B.auc;
  return S.names.map((_, j) => j).filter((j) => j !== A.by && !A.out[j] && B.cash[j] >= A.v + 10 && bdLive(j));
};
const aucCheck = () => {
  if (!aucOpen().length) closeAuc();
};
function bid(x) {
  const B = S.board,
    A = B.auc,
    v = A.v + x;
  if (v > B.cash[0]) return;
  A.v = v;
  A.by = 0;
  if (RB()) return aucCheck();
  A.bid = 1;
  if (!raise()) closeAuc();
}
function closeAuc() {
  const B = S.board,
    A = B.auc;
  if (A.l && A.by !== 0) {
    const r = A.l
      .map((x, j) => [x, j])
      .filter(([x, j]) => j && x >= A.v)
      .sort((a, b) => b[0] - a[0]);
    if (r.length) {
      A.by = r[0][1];
      A.v = Math.max(A.v, r[1] ? Math.min(r[0][0], r[1][0] + 10) : A.v);
    }
  }
  if (A.by >= 0 && B.cash[A.by] >= A.v) {
    B.cash[A.by] -= A.v;
    note(`，${S.names[A.by]}以 ${A.v} 投得${C[A.c][0]}`);
    take(A.by, A.c);
  } else note('，沒有人出價');
  B.auc = null;
  if (A.sale) B.ph = 'roll';
  else end();
}
// 搶埋單：有人停在茶餐廳，全部人鬥快。s：0 等張單，1 可以搶，2 有結果
// 付錢的人抽一份回禮。won 是剛贏走的獎池，寫在通知上
function openBill(won) {
  const B = S.board,
    v = RULE.bill[0] + R((RULE.bill[1] - RULE.bill[0]) / 10 + 1) * 10;
  if (!B.cash.some((x) => x >= v)) return 0;
  B.bill = { v, won, s: 0, w: -1 };
  B.ph = 'bill';
  see(); // 個個都見到張單，才可以開始搶
  return 1;
}
const billBots = () => S.names.map((_, j) => j).filter((j) => j && S.board.cash[j] >= S.board.bill.v);
function billWin(w) {
  const B = S.board,
    b = B.bill;
  if (B.ph !== 'bill' || b.s !== 1) return;
  b.s = 2;
  b.w = w;
  see();
  if (w < 0) {
    note('，冇人埋單，茶餐廳請客');
    return;
  }
  b.t = R(BILLSAY.length);
  b.g = R(GIFT.length);
  pay(w, b.v, -1, '搶埋單');
  const [, t, e] = GIFT[b.g];
  note(`，${S.names[w]}搶贏埋單，付 ${b.v}，${t}`);
  if (e.m) B.cash[w] += e.m;
  if (e.free) B.free[w]++;
  if (e.item) {
    const z = R(IT.length);
    if (itGet(w, z)) b.it = z;
    else B.cash[w] += RULE.card;
  }
}
let bt = 0;
function billRun() {
  clearTimeout(bt);
  const B = S.board;
  if (cur() !== 'board' || !B || B.ph !== 'bill' || B.bill.s > 1 || document.querySelector('dialog')) return;
  const first = !B.bill.s,
    L = billBots();
  if (!first && !L.length) return;
  bt = setTimeout(
    () => {
      if (S.board !== B || B.ph !== 'bill') return;
      if (first) {
        B.bill.s = 1;
        snd('coin');
      } else billWin(L[R(L.length)]);
      upd();
    },
    first ? 1800 + R(1200) : 1600 + R(1600),
  );
}
// 開局每人派兩間舖
function dealOut() {
  const D = shuf(C.map((x, c) => c).filter((c) => C[c][1] === 'p'));
  S.names.forEach((_, i) => {
    for (let k = 0; k < 2; k++) S.board.own[D.pop()] = [i, 0, 0];
  });
}
const rabbit = (i) => {
  S.board.free[i]++;
  S.board.cash[i] += ZV.十輪;
};
// 開局：派生肖，發節日和本命年的禮物
function festive(zoos = [S.zoo]) {
  const B = S.board,
    left = shuf(ZOO.map((_, k) => k).filter((k) => !zoos.includes(k)));
  B.zoo = S.names.map((_, i) => (zoos[i] >= 0 ? zoos[i] : left.pop()));
  B.day = today();
  S.names.forEach((_, i) => {
    if (B.day === 'eve') B.cash[i] += 100;
    if (B.day === 'd2') B.items[i].push(R(IT.length));
    if (zo(i, '兔')) rabbit(i);
    if (zo(i, '猴')) B.items[i].push(2);
    if (benming(i)) {
      B.cash[i] += 100;
      B.items[i].push(1);
    }
  });
}
function shop(k) {
  const B = S.board,
    i = B.turn;
  if (k >= 0) {
    B.cash[i] -= shopv(k);
    itGet(i, k);
    note(`，買了${IT[k][0]}`);
    B.sn = (B.sn || 0) + 1;
    // 未買夠，又放得下、買得起，就可以再買
    if (B.sn < RULE.buys && B.items[i].length < RULE.items && B.goods.some((k) => B.cash[i] >= shopv(k))) return;
  }
  B.sn = 0;
  end();
}
function beg(i) {
  const B = S.board,
    t0 = begWho(i),
    back = mirrored(4, i, t0);
  if (!back && warded(4, i, t0)) return;
  const t = back ? i : t0;
  if (back) i = t0;
  const x = begSum(t);
  B.cash[t] -= x;
  B.cash[i] += x;
  say(`${S.names[i]}向${S.names[t]}討了 ${x} 利是`);
  itLog(4, 'use', i, t, x, -1);
}
// 放掘路牌。全場只有一塊，bby 是放的人
function block(i, c) {
  const B = S.board;
  B.block = c;
  B.bby = i;
  say(`${S.names[i]}在${C[c][0]}放了掘路牌`);
  itLog(3, 'use', i, -1, 0, c);
}
// 花市每次隨機擺幾款，全部手機見到的一樣
const goodsOut = () =>
  shuf(IT.map((_, k) => k))
    .slice(0, RULE.goods)
    .sort((a, b) => a - b);
/* ---------- 對人用的道具 ---------- */
// 對方有平安符就擋住，兩件都用掉
function warded(k, i, j) {
  if (!use(j, 5)) return 0;
  say(`${S.names[j]}的${IT[5][0]}擋住了${S.names[i]}的${IT[k][0]}`);
  itLog(k, 'ward', i, j, 0, -1);
  return 1;
}
// 對方有反彈鏡：效果掉轉，變成對方用在自己身上。兩件都用掉
function mirrored(k, i, j) {
  if (!use(j, 15)) return 0;
  say(`${S.names[j]}的${IT[15][0]}把${S.names[i]}的${IT[k][0]}彈返轉頭`);
  itLog(15, 'use', j, i, k, -1);
  return 1;
}
// 這件道具可以對誰用。在差館的人不會被移動
const aimAt = (i, k) => {
  const B = S.board;
  return seatsIn().filter(
    (j) =>
      j !== i &&
      (k === 18 || k === 21
        ? 1
        : k === 12
          ? B.items[j].length
          : !B.jail[j] && (k !== 10 || !B.slow?.[j]) && (k !== 11 || B.pos[j] !== B.pos[i])),
  );
};
// 炮仗、塞車、換位符、順手牽羊。只是移動棋子，不當作停在那一格，所以不用交租也不會抽籤
function prank(k, i, j) {
  const B = S.board;
  if (k === 18) return pals(i, j);
  if (k === 21) return duel(i, j);
  if (mirrored(k, i, j)) {
    [i, j] = [j, i];
    if (k === 11 || (k === 12 && !B.items[j].length)) return; // 換位彈返就等於冇郁
  } else if (warded(k, i, j)) return;
  let v = 0,
    c = -1;
  if (k === 9) c = B.pos[j] = stepOf(B.pos[j], -RULE.back);
  if (k === 10) (B.slow ||= all(0))[j] = 1;
  if (k === 11) {
    [B.pos[i], B.pos[j]] = [B.pos[j], B.pos[i]];
    v = B.pos[i];
    c = B.pos[j];
  }
  if (k === 12) {
    v = B.items[j].splice(R(B.items[j].length), 1)[0];
    B.items[i].push(v);
  }
  say(`${S.names[i]}對${S.names[j]}用了${IT[k][0]}`);
  itLog(k, 'use', i, j, v, c);
}
// 裝修圍板：可以圍的舖位，租金最貴的先。圍到用的人下一個回合為止
const shutAt = (i) =>
  C.map((_, c) => c)
    .filter((c) => own(c) && own(c)[0] !== i && rent(c))
    .sort((a, b) => rent(b) - rent(a));
function shutUp(i, c) {
  const B = S.board;
  let j = own(c)[0];
  if (mirrored(13, i, j)) {
    // 彈返：改為圍自己最貴那間
    [i, j] = [j, i];
    c = mine(j)
      .filter((x) => rent(x))
      .sort((a, b) => rent(b) - rent(a))[0];
    if (c === undefined) return;
  } else if (warded(13, i, j)) return;
  (B.shut ||= {})[c] = seatsIn().length;
  say(`${S.names[i]}圍了${C[c][0]}裝修`);
  itLog(13, 'use', i, j, 0, c);
}
// 大風吹：不在差館的人，每人都換到另一個人的位置
const windAt = () => seatsIn().filter((j) => !S.board.jail[j]);
function windBlow() {
  const B = S.board,
    L = shuf(windAt()),
    was = L.map((j) => B.pos[j]);
  L.forEach((j, x) => (B.pos[j] = was[(x + 1) % L.length]));
}
// 交換禮物：全部道具洗勻再派，每人件數不變
function itemMix() {
  const B = S.board,
    all = shuf(B.items.flat());
  B.items = B.items.map((a) => all.splice(0, a.length));
}
const taxBack = (j) => (bdGone(j) || !S.board.paid[j] ? 0 : Math.min(RULE.refund[1], R10(S.board.paid[j] * RULE.refund[0])));
// 蕉皮：全場只有一塊。放的人自己踩到沒有事，皮仍然在
function trap(i, c) {
  const B = S.board;
  B.trap = { c, i };
  say(`${S.names[i]}在${C[c][0]}放了${IT[16][0]}`);
  itLog(16, 'use', i, -1, 0, c);
}
function slip(i, c) {
  const B = S.board,
    x = B.trap;
  if (!x || x.c !== c || x.i === i) return;
  B.trap = null;
  if (bdGone(x.i)) return;
  const v = pay(i, RULE.trap, x.i);
  note(`，踩中${S.names[x.i]}的${IT[16][0]}，賠 ${v}`);
  itLog(16, 'slip', x.i, i, v, c);
}
function scratch(i) {
  const v = RULE.scratch[R(RULE.scratch.length)];
  S.board.cash[i] += v;
  say(`${S.names[i]}刮${IT[17][0]}，${v ? `中 ${v}` : '冇中'}`);
  itLog(17, 'use', i, -1, v, -1);
}
function pals(i, j) {
  S.board.cash[i] += RULE.pal;
  S.board.cash[j] += RULE.pal;
  say(`${S.names[i]}同${S.names[j]}分${IT[18][0]}，各收 ${RULE.pal}`);
  itLog(18, 'use', i, j, RULE.pal, -1);
}
function upFree(i) {
  const c = upBest(i);
  own(c)[1]++;
  say(`${S.names[i]}用${IT[19][0]}，${C[c][0]}起到${lvName(own(c)[1])}`);
  itLog(19, 'use', i, -1, own(c)[1], c);
}
const lvName = (l) => (l > 3 ? '大酒樓' : `${l} 層`);
const unsold = () => C.map((_, c) => c).filter((c) => C[c][1] === 'p' && !own(c));
// 即場拍賣：拍完照樣輪到自己擲骰
function callSale(i) {
  const L = unsold(),
    c = L[R(L.length)];
  say(`${S.names[i]}叫${IT[20][0]}：${C[c][0]}`);
  itLog(20, 'use', i, -1, 0, c);
  auction(c, 1);
}
// 猜枚：兩個人各擲一粒，打和就再擲。c 記住兩個點數
function duel(i, j) {
  let a, b;
  do [a, b] = [R(6) + 1, R(6) + 1];
  while (a === b);
  const [w, l] = RULE.duel,
    v = a > b ? pay(j, w, i) : -pay(i, l, j);
  say(`${S.names[i]}同${S.names[j]}${IT[21][0]}，${a} 比 ${b}`);
  itLog(21, 'use', i, j, v, a * 10 + b);
}
// 只影響自己或者全枱、不用揀人揀格的道具
function selfItem(i, k) {
  if (k === 14) wind(i);
  else if (k === 17) scratch(i);
  else if (k === 19) upFree(i);
  else if (k === 20) callSale(i);
  else boost(i, k);
}
function wind(i) {
  const B = S.board;
  windBlow();
  say(`${S.names[i]}用了${IT[14][0]}，大家換了位置`);
  itLog(14, 'use', i, -1, 0, -1);
  B.its[B.its.length - 1].p = [...B.pos];
}
// 的士：代替擲骰，坐去自己一間舖。經過起點照樣收錢
const taxiTo = (i) =>
  mine(i)
    .filter((c) => c !== S.board.pos[i])
    .sort((a, b) => C[b][2] - C[a][2]);
function taxi(i, c) {
  const B = S.board;
  say(`${S.names[i]}坐${IT[8][0]}`);
  itLog(8, 'use', i, -1, 0, c);
  gotoCell(i, c);
  land(i);
}
// 只影響這次擲骰的：飛天波鞋、提神奶茶
function boost(i, k) {
  S.board[k === 6 ? 'fast' : 'twice'] = 1;
  say(`${S.names[i]}用了${IT[k][0]}`);
  itLog(k, 'use', i, -1, 0, -1);
}
// 為什麼現在用不到。可以用就回傳空白
function itNo(i, k) {
  const B = S.board;
  if (B.jail[i] && [2, 6, 7, 8, 11].includes(k)) return '在差館用不到';
  if (B.fast && [2, 6, 8].includes(k)) return `已經用咗${IT[6][0]}`;
  if (k === 7 && B.twice) return `已經用咗${IT[7][0]}`;
  if (k === 6 && B.fx === 'twice') return '今輪已經行雙倍';
  if (k === 19 && upBest(i) === undefined) return '未有舖可以起';
  if (k === 20 && !unsold().length) return '全部賣晒';
  if (k === 8 && !taxiTo(i).length) return '未有舖可以去';
  if (IAIM.includes(k) && !aimAt(i, k).length) return k === 12 ? '冇人有道具' : '而家冇人用得';
  if (k === 13 && !shutAt(i).length) return '未有舖可以揀';
  if (k === 14 && new Set(windAt().map((j) => B.pos[j])).size < 2) return '而家冇人用得';
  return '';
}
// 蕉皮放哪裏最多人踩：其他人前面 7 步的格，掘路牌那格更好
const trapAt = (i) => {
  const B = S.board,
    j = seatsIn().find((j) => j !== i && !B.jail[j]);
  return B.block >= 0 ? B.block : stepOf(B.pos[j ?? i], 7);
};
// 電腦對手（和 tools/balance.js）用一件道具。遙控骰在擲骰時才用。回傳有沒有用到
function botItem(i) {
  const B = S.board,
    safe = (j) => !B.items[j].some((k) => k === 5 || k === 15),
    rich = (L) => L.filter(safe).sort((a, b) => worth(b) - worth(a))[0];
  for (const k of [...B.items[i]]) {
    if (IAUTO[k] || k === 2 || itNo(i, k)) continue;
    // 雙份利是分給最窮的；其他的對付最有錢的
    const j =
        k === 18 || k === 21
          ? ranks()
              .filter((x) => x !== i)
              .at(k === 18 ? -1 : 0)
          : IAIM.includes(k)
            ? rich(aimAt(i, k))
            : -1,
      c = k === 13 ? shutAt(i).find((c) => safe(own(c)[0])) : -1;
    if (j === undefined || c === undefined || (k === 4 && !(begSum(begWho(i)) && safe(begWho(i))))) continue;
    use(i, k);
    if (k === 3) block(i, mine(i).sort((a, b) => rent(b) - rent(a))[0] ?? stepOf(B.pos[i], -10));
    else if (k === 4) beg(i);
    else if (k < 8) boost(i, k);
    else if (k === 8) taxi(i, taxiTo(i)[0]);
    else if (IAIM.includes(k)) prank(k, i, j);
    else if (k === 13) shutUp(i, c);
    else if (k === 16) trap(i, trapAt(i));
    else selfItem(i, k);
    return 1;
  }
  return 0;
}
/* ---------- 娛樂場和馬場 ----------
   v 是每次加多少、my 是這部手機正在擺的注（未確定，不送出）。bt 是每人確定了的注，每格一個金額；rd 是誰已經決定；r 是結果；w 是每人輸贏 */
const newBets = (n) => ({
  v: 100,
  my: Array(n).fill(0),
  // 測試模式的電腦玩家：隨便押一格，魚蝦蟹有時押兩格
  bt: S.names.map((_, j) => {
    if (human(j) || S.board.cash[j] < 200) return 0;
    const b = Array(n).fill(0);
    b[R(n)] += 100;
    if (n > 4 && R(2)) b[R(n)] += 50;
    return b;
  }),
  rd: S.names.map((_, j) => (human(j) ? 0 : 1)),
  r: null,
});
const betSum = (b) => (b || []).reduce((a, x) => a + x, 0);
// 一個人的輸贏：每格分開計，再加埋
const betWin = (cas, b, r) => b.reduce((a, v, k) => a + (!v ? 0 : cas ? win('fish', { [k]: v }, r) : r[0] === k ? v * 3 : -v), 0);
// 決定了：由這一刻起，其他人見到你準備好
function betDone() {
  const c = S.board.cas || S.board.race,
    n = betSum(c.my);
  c.bt[0] = n && n <= S.board.cash[0] ? c.my.slice() : 0;
  c.rd[0] = 1;
}
function game(v) {
  const B = S.board,
    c = B.cas || B.race,
    cas = !!B.cas;
  if (!c || c.r) return;
  if (RB() && !v) return bdRoll(game);
  c.r = v || (cas ? [R(6), R(6), R(6)] : shuf([0, 1, 2, 3]));
  c.bt = S.names.map((_, i) => (c.bt?.[i] && betSum(c.bt[i]) <= B.cash[i] ? c.bt[i] : 0));
  c.w = c.bt.map((b) => (b ? betWin(cas, b, c.r) : 0));
  c.due = 1;
  B.ph += '2';
  see(); // 個個都見到結果，才可以派彩
}
// 派彩：結果公布完、按了繼續才動錢。之前現金、獎池、排名和「剛才發生」都不變，不會提早洩露結果
function betPay() {
  const B = S.board,
    c = B.cas || B.race,
    cas = !!B.cas;
  if (!c?.r || !c.due) return;
  c.due = 0;
  say(cas ? `娛樂場開：${c.r.map((x) => FACE[x]).join('、')}` : `馬場：${HORSE[c.r[0]][0]}跑第一`);
  c.w.forEach((v, i) => {
    if (v > 0) B.cash[i] += v;
    else if (v) pay(i, -v, -1, cas ? '娛樂場' : '馬場');
  });
}
function end() {
  const B = S.board;
  B.ph = 'roll';
  B.disc = 0;
  if (B.again && !bdGone(B.turn)) {
    B.again = 0;
    return;
  }
  // 提神奶茶：再擲一次。tea 是這盤飲了幾杯，計時用來分辨是新的一次擲骰
  if (B.twice && !bdGone(B.turn)) {
    B.twice = B.dbl = 0;
    B.tea = (B.tea || 0) + 1;
    note('，再擲一次');
    return;
  }
  B.fast = B.twice = 0;
  for (const c in B.shut || {}) if (--B.shut[c] < 1) delete B.shut[c];
  B.again = B.dbl = B.bn = 0;
  // 跳過已離開的人。經過先行的座位就是新一輪，那個座位沒有人也一樣
  let lap = 0,
    k = S.names.length;
  do {
    B.turn = (B.turn + 1) % S.names.length;
    if (B.turn === (B.z || 0)) lap = 1;
  } while (bdGone(B.turn) && --k);
  if (lap) newRound();
  // 全體都有的派錢和道具，已離開的人不計
  S.names.forEach((_, j) => {
    if (!bdGone(j)) return;
    B.cash[j] = 0;
    B.items[j] = [];
  });
}
function newRound() {
  const B = S.board;
  if (!cam0) zoom = pref;
  if (++B.round > B.max) {
    B.round = B.max;
    B.bonus = S.names.map((_, j) => {
      const s = Object.keys(GC).filter((g) => grp(g).length && full(j, g)).length,
        h = mine(j).filter((c) => own(c)[1] > 3).length;
      B.cash[j] += s * FINBONUS.set + h * FINBONUS.hotel;
      return [s, h];
    });
    B.ph = 'over';
    // 測試模式：記入這部手機的今晚財神。真人房間由伺服器記
    if (!RB()) LuckRules.board(S, { ids: S.names.map((_, j) => j), fw: S.names.map((_, j) => worth(j)) }, Date.now());
    return;
  }
  if (B.round % 3 === 0) S.names.forEach((_, j) => (B.cash[j] += (zo(j, '羊') ? ZV.三輪 : 0) + (B.day === 'd7' ? 70 : 0)));
  if (B.round % 10 === 1) S.names.forEach((_, j) => zo(j, '兔') && !bdGone(j) && rabbit(j));
  if (B.round % ZV.遙控 === 1) S.names.forEach((_, j) => zo(j, '猴') && !bdGone(j) && itGet(j, 2));
  // 終局大事在指定的輪數出現，其餘照舊抽。終局不會抽到停收租和一粒骰，免得冷場
  const F = FINAL.findIndex((e) => finAt(e) === finLeft()),
    calmed = (k) => fin().on && ['closed', 'one'].includes(NEWS[k][2]);
  if (F >= 0) B.news = FN + F;
  else
    for (let k = 0; k < 9; k++) {
      B.news = draw1('n', NEWS.length);
      if (!calmed(B.news)) break;
    }
  const [t, , fx, , , X = {}] = NW(B.news),
    r = ranks(),
    last = r[r.length - 1];
  B.fx = fx;
  B.low = fx === 'small' ? S.names.map((_, j) => +lagging().includes(j)) : null;
  say(`全城大事：${t}`);
  B.ph = 'news';
  see();
  const fl = S.names.map((_, j) => mine(j).reduce((a, c) => a + own(c)[1], 0)),
    mo = S.names.map((_, j) => mine(j).filter((c) => own(c)[2]).length),
    had = B.items.map((x) => x.length);
  if (fx === 'give') S.names.forEach((_, j) => (B.cash[j] += 200));
  if (fx === 'rain') S.names.forEach((_, j) => pay(j, 40 * mine(j).reduce((a, c) => a + own(c)[1], 0), -1, t));
  if (fx === 'rate') S.names.forEach((_, j) => pay(j, 50 * mine(j).filter((c) => own(c)[2]).length, -1, t));
  if (fx === 'wind') windBlow();
  if (fx === 'items') itemMix();
  if (fx === 'refund') S.names.forEach((_, j) => (B.cash[j] += taxBack(j)));
  if (fx === 'hot') B.hot = shuf(C.map((_, c) => c).filter((c) => C[c][1] === 'p' && own(c) && !own(c)[2])).slice(0, 3);
  const jailed = [...B.jail];
  if (fx === 'free')
    S.names.forEach((_, j) => {
      B.jail[j] = 0;
      B.free[j]++;
    });
  if (fx === 'item') S.names.forEach((_, j) => itGet(j, R(IT.length)));
  const fd = all('');
  if (fx === 'robin') {
    const v = pay(r[0], R10(Math.max(RULE.robin[1], B.cash[r[0]] * RULE.robin[0])), last);
    fd.fill('沒有影響');
    fd[r[0]] = `−${v}`;
    fd[last] = `+${v}`;
  }
  if (fx === 'wind') S.names.forEach((_, j) => (fd[j] = B.jail[j] ? '喺差館，唔使郁' : `去${C[B.pos[j]][0]}`));
  if (fx === 'items') S.names.forEach((_, j) => (fd[j] = B.items[j].map((k) => IT[k][0]).join('、') || '冇道具'));
  if (fx === 'refund') S.names.forEach((_, j) => (fd[j] = taxBack(j) ? `+${taxBack(j)}` : '未交過租'));
  if (fx === 'free') S.names.forEach((_, j) => (fd[j] = jailed[j] ? '放監，+保釋紙' : '+保釋紙'));
  if (fx === 'hot')
    S.names.forEach((_, j) => {
      const L = B.hot.filter((c) => own(c)[0] === j).map((c) => C[c][0]);
      fd[j] = L.length ? `${L.join('、')} ×3` : '沒有影響';
    });
  if (fx === 'small') S.names.forEach((_, j) => (fd[j] = behind(j) ? '租金 ×2' : '租金不變'));
  // 大抽獎：排第一的有一張籌，之後每個名次多一張
  if (fx === 'draw') {
    const L = r.flatMap((j, k) => Array(k + 1).fill(j)),
      w = L[R(L.length)];
    B.cash[w] += RULE.draw;
    r.forEach((j, k) => (fd[j] = `${k + 1} 張籌${j === w ? `，中獎 +${RULE.draw}` : ''}`));
  }
  if (fx === 'lot') {
    const L = C.map((_, c) => c).filter((c) => C[c][1] === 'p' && !own(c)),
      c = L[R(L.length || 1)];
    fd.fill('沒有影響');
    if (L.length) {
      B.own[c] = [last, 0, 0];
      fd[last] = `得到${C[c][0]}`;
    } else {
      B.cash[last] += RULE.lot;
      fd[last] = `+${RULE.lot}`;
    }
  }
  // 終局大事即時結算的部分
  if (F >= 0) {
    // 每人派錢；step 是每低一個名次再多幾多
    // 錢在大家看完這張卡之後才派（B.due）
    const due = all(0);
    if (X.give)
      r.forEach((j, k) => {
        due[j] += X.give + k * (X.step || 0);
        fd[j] = `+${due[j]}`;
      });
    if (X.help) {
      const v = R10(Math.max(X.help, ((worth(r[0]) - worth(last)) * (X.gap || 0)) / 100));
      due[last] += v;
      fd[last] = `貴人相助 +${v}`;
    }
    B.due = due.some(Boolean) ? due : null;
    // 要擲骰的：先公布，之後全部手機一齊看擲骰，看完才派錢
    B.sh = X.duel && r.length > 1 ? duelShow(r[0], last) : X.pot ? potShowdown(X) : null;
    if (B.sh) B.sh.t.forEach((t, j) => (fd[j] = t.length ? `會擲 ${t[0].length} 粒骰` : '沒有參加'));
  }
  // 清倉拍賣：看完大事就開始
  const left = C.map((_, c) => c).filter((c) => C[c][1] === 'p' && !own(c));
  B.sale = fin().sale && left.length ? left[R(left.length)] : -1;
  (B.hist ||= []).unshift({
    r: B.round,
    n: B.news,
    d: S.names.map((_, j) =>
      bdGone(j)
        ? '已離開'
        : fx === 'give'
          ? '+200'
          : fx === 'rain'
            ? fl[j]
              ? `${fl[j]} 層樓，−${40 * fl[j]}`
              : '沒有樓，不用付'
            : fx === 'rate'
              ? mo[j]
                ? `${mo[j]} 間按揭，−${50 * mo[j]}`
                : '沒有按揭，不用付'
              : fx === 'item'
                ? B.items[j].length > had[j]
                  ? `得到${IT[B.items[j][had[j]]][0]}`
                  : '道具已滿 3 件'
                : // 有人受影響時，其他人也要寫明，不要留空
                  fd[j] || (fd.some(Boolean) ? '沒有影響' : ''),
    ),
  });
}
// 看完大事：有清倉拍賣就先拍賣，否則開始擲骰
// 這一步要等在線的人都看完
function see() {
  S.board.seen = { k: ClockRules.keyOf(S.board), rd: all(0) };
}
/* ---------- 終局擲骰：首尾對決、全城搶獎池 ----------
   B.sh：y 種類、t 每人每次擲到的骰（沒有參加就是空的）、v 獎池原有、plus 加碼、a 和 z 是對決的第一名和最後一名
   點數在開始時已經定了，大家看完才派錢 */
const sumOf = (d) => d.reduce((a, x) => a + x, 0),
  facesOf = (n) => Array.from({ length: n }, () => R(6) + 1);
// 打和的人再擲，直到分到勝負
function throwAll(L, n) {
  const t = S.names.map(() => []);
  do {
    for (const j of L) t[j].push(facesOf(n(j)));
    const m = Math.max(...L.map((j) => sumOf(t[j].at(-1))));
    L = L.filter((j) => sumOf(t[j].at(-1)) === m);
  } while (L.length > 1);
  return t;
}
const duelShow = (a, z) => ({ y: 'duel', a, z, t: throwAll([a, z], () => 2) });
function potShowdown(X) {
  const more = X.more ? lagging() : []; // 排在後面的人多擲一粒
  const r = ranks(); // q 是總資產名次，同點時排後面的人先
  return {
    y: 'pot',
    v: S.board.pot,
    plus: X.pot,
    q: S.names.map((_, j) => r.indexOf(j)),
    t: throwAll(seatsIn(), (j) => (more.includes(j) ? 3 : 2)),
  };
}
// 由大至小排：先比第一次，打和就比下一次，再一樣就總資產少的人排前。擲完才離開的人不計
function showOrder(h) {
  const L = h.t.map((_, j) => j).filter((j) => h.t[j].length && !bdGone(j)),
    beat = (p, q) => {
      for (let k = 0; k < Math.max(h.t[p].length, h.t[q].length); k++) {
        const d = sumOf(h.t[p][k] || []) - sumOf(h.t[q][k] || []);
        if (d) return d;
      }
      return 0;
    };
  return L.sort((p, q) => beat(q, p) || (h.q ? h.q[q] - h.q[p] : 0));
}
const showWin = (h) => showOrder(h)[0] ?? -1;
// 獎池按點數分：每人分到多少。人數少過份數就按比例分晒，零頭歸第一
function potCut(h) {
  const L = showOrder(h),
    v = h.v + h.plus,
    P = (FINAL.find((e) => e[5].pot)?.[5].share || [100]).slice(0, L.length),
    sum = sumOf(P),
    out = all(0);
  P.forEach((p, k) => k && (out[L[k]] = R10((v * p) / sum)));
  if (L.length) out[L[0]] = v - sumOf(out);
  return out;
}
// 對決平分現金，要搬多少錢。守住或有人離開就是 0
const duelSum = (h) => (showWin(h) === h.z && !bdGone(h.a) ? Math.max(0, Math.floor((S.board.cash[h.a] - S.board.cash[h.z]) / 2)) : 0);
function showEnd() {
  const B = S.board,
    h = B.sh,
    w = showWin(h),
    d = B.hist[0].d,
    said = (j) => `擲出 ${h.t[j].map(sumOf).join('，再擲 ')}`;
  if (h.y === 'duel') {
    const v = duelSum(h),
      won = w === h.z;
    B.cash[h.a] -= v;
    B.cash[h.z] += v;
    d[h.z] = `${said(h.z)}${won ? `，贏了，+${v}` : '，輸了，沒有損失'}`;
    d[h.a] = `${said(h.a)}${won ? `，輸了，−${v}` : '，贏了，守住現金'}`;
    note(won ? `，${S.names[h.z]}贏了，平分現金` : `，${S.names[h.a]}守住現金`);
  } else {
    h.t.forEach((t, j) => t.length && (d[j] = said(j)));
    if (w >= 0) {
      const L = potCut(h);
      B.pot = 0;
      showOrder(h).forEach((j) => {
        if (!L[j]) return;
        potLog(j, -L[j], NW(B.news)[0]);
        B.cash[j] += L[j];
        d[j] += `，分到 +${L[j]}`;
        note(`，${S.names[j]}分到 ${L[j]}`);
      });
    }
  }
  B.sh = null;
  saleGo();
}
// 看完大事：先派錢，要擲骰的就一齊看，之後才開始這一輪
function newsOk() {
  const B = S.board;
  B.due?.forEach((v, j) => bdGone(j) || (B.cash[j] += v));
  B.due = null;
  if (!B.sh) return saleGo();
  B.ph = 'show';
  see();
}
function saleGo() {
  const B = S.board,
    c = B.sale;
  B.sale = -1;
  B.ph = 'roll';
  if (!(c >= 0) || own(c)) return;
  say(`清倉拍賣：${C[c][0]}`);
  auction(c, 1);
}
/* 交易：對方按自己的得失決定 */
const tv = (j, c, get) => {
  const g = C[c][3],
    n = g ? mine(j, g).filter((x) => x !== c).length : 0;
  return C[c][2] * (own(c)[2] ? 0.5 : 1) * (1 + (n ? (n + 1 === grp(g).length ? 0.9 : 0.5) : 0)) * (get ? 1 : 1.15);
};
const free4 = (c) => !C[c][3] || grp(C[c][3]).every((x) => !own(x) || !own(x)[1]);
const okFor = (j, give, get, cash) => get.reduce((a, c) => a + tv(j, c, 1), 0) + cash >= give.reduce((a, c) => a + tv(j, c, 0), 0);
function swap(i, j, g, t, v) {
  const B = S.board;
  g.forEach((c) => (own(c)[0] = j));
  t.forEach((c) => (own(c)[0] = i));
  B.cash[i] -= v;
  B.cash[j] += v;
  say(
    `${S.names[i]}和${S.names[j]}成交：${[...g, ...t].map((c) => C[c][0]).join('、')}${v ? `，${v > 0 ? S.names[i] : S.names[j]}補 ${f(v)}` : ''}`,
  );
}
/* 電腦玩家 */
function built(i, c) {
  const B = S.board,
    t = `${S.names[i]}在${C[c][0]}起到${LV[own(c)[1]]}`;
  say(t);
  B.toast = t;
  B.foc = c;
  B.bn = (B.bn || 0) + 1;
  (B.fl ||= []).push(c);
}
function botPlan(i) {
  const B = S.board;
  let did = 0;
  while (buildLeft()) {
    const c = mine(i)
      .filter((c) => canBuild(i, c) && B.cash[i] >= bcost(c) + 350)
      .sort((a, b) => C[b][2] - C[a][2])[0];
    if (c === undefined) break;
    B.cash[i] -= bcost(c);
    own(c)[1]++;
    built(i, c);
    did = 1;
  }
  const m = mine(i).find((c) => own(c)[2]);
  if (m !== undefined && B.cash[i] > C[m][2] * RULE.redeem + 500) {
    B.cash[i] -= R10(C[m][2] * RULE.redeem);
    own(m)[2] = 0;
    say(`${S.names[i]}贖回${C[m][0]}`);
  }
  if (R(100) < 40) {
    const w = C.map((x, c) => c).filter((c) => C[c][3] && own(c) && own(c)[0] !== i && mine(i, C[c][3]).length && free4(c));
    if (w.length) {
      const c = w[R(w.length)],
        j = own(c)[0],
        v = R10(C[c][2] * 1.5);
      if (B.cash[i] > v + 200) {
        if (j) {
          if (okFor(j, [c], [], v)) {
            swap(i, j, [], [c], v);
          }
        } else {
          B.offer = { i, j, g: [], t: [c], v };
          B.ph = 'offer';
          return 1;
        }
      }
    }
  }
  return did;
}
function bots() {
  clearTimeout(tm);
  tm = 0;
  if (RB() || !onBoard()) return;
  if (S.board?.egg) return eggRun();
  billRun();
  const B = S.board;
  if (document.querySelector('dialog') || anim || cur() !== 'board' || !B || !B.turn || !['roll', 'buy', 'shop', 'card'].includes(B.ph))
    return;
  tm = setTimeout(
    () => {
      tm = 0;
      const i = B.turn,
        c = B.pos[i];
      if (S.board !== B || document.querySelector('dialog') || anim || cur() !== 'board') return;
      try {
        if (B.ph === 'buy') buy(B.cash[i] >= ask(c) + 120);
        else if (B.ph === 'card') card();
        else if (B.ph === 'shop') {
          const k = B.goods[R(B.goods.length)];
          shop(B.cash[i] > shopv(k) + 400 ? k : -1);
        } else {
          if (B.planned !== B.round + '-' + i) {
            B.planned = B.round + '-' + i;
            try {
              if (botPlan(i)) {
                upd();
                return;
              }
            } catch (err) {
              console.error('botPlan error:', err);
            }
          }
          // 每個回合最多用一件，先給大家看清楚，下一步才擲骰
          if (B.itk !== B.round + '-' + i) {
            B.itk = B.round + '-' + i;
            try {
              if (botItem(i)) {
                upd();
                return;
              }
            } catch (err) {
              console.error('botItem error:', err);
            }
          }
          if (B.jail[i]) {
            if (B.free[i]) {
              B.free[i]--;
              B.jail[i] = 0;
              say(`${S.names[i]}用了保釋紙`);
            } else if (jailGo(i)) {
              pay(i, RULE.jail, -1, '離開差館');
              B.jail[i] = 0;
              say(`${S.names[i]}付 ${RULE.jail} 離開差館`);
            }
          }
          turn(!B.jail[i] && !B.fast && use(i, 2) ? R(11) + 2 : 0);
          return;
        }
      } catch (err) {
        console.error('bots error:', err);
        anim = 0;
      }
      upd();
    },
    B.ph === 'card' ? 2300 : B.toast ? 1900 : 1100,
  );
}
// 手機切去別的 App 再回來時，確保電腦回合繼續
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.readyState !== 'loading' && cur() === 'board' && !RB()) bots();
});
