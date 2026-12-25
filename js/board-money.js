// 收錢提示（位置在 js/board-item.js 的 notePlace）：別人付租給你、經過起點、派利是。規則把事件記在 B.inc，這裡負責顯示
let incOf = 0, // 正在看哪一盤
  incSeen = 0, // 已經顯示到第幾件
  incL = [];
const incDone = new Set(); // 行走時已經即場顯示過
// 記一件事：i 收錢（或付錢）的人，j 對方，v 金額，y 種類，c 格號，x 桃花雙倍
function inc(i, j, v, y, c, x = 0) {
  const B = S.board;
  if (!v) return;
  B.incN = (B.incN || 0) + 1;
  (B.inc ||= []).push({ n: B.incN, i, j, v, y, c, x });
  if (B.inc.length > 16) B.inc.shift();
}
const incText = ({ i, j, y, c, v, x }) => {
  const me = !i && !BD.spec;
  if (y === 'go') return [me ? '經過起點！' : `${S.names[i]}經過起點`, '起點派錢'];
  if (y === 'rent') return [x ? `${IT[0][0]}開咗，收雙倍租！` : '收租！', `${S.names[j]}停咗喺你間${C[c][0]}`];
  return v > 0 ? ['收利是！', `${S.names[j]}畀你`] : ['派利是', `畀咗${S.names[j]}`];
};
// 每次重畫後：有新的錢就彈出來。畫面在背景時先留着，回來再顯示
function moneyFx() {
  const B = S.board;
  if (!onBoard()) {
    potOff();
    return moneyOff();
  }
  if (incOf !== B.gid) {
    incOf = B.gid;
    incSeen = B.incN || 0;
    incDone.clear();
    return moneyOff();
  }
  if (anim || document.hidden) return;
  const L = (B.inc || []).filter((e) => e.n > incSeen && !incDone.has(e.n) && !e.i && !BD.spec);
  incSeen = B.incN || 0;
  if (L.length) moneyShow(L);
}
function moneyOff() {
  incL = [];
  noteOff('cashin');
}
function moneyShow(L) {
  const old = document.getElementById('cashin');
  incL = old ? [...incL, ...L].slice(-4) : L.slice(-4);
  old?.remove();
  const e = document.createElement('button'),
    sum = incL.reduce((a, x) => a + x.v, 0),
    many = incL.length > 1;
  e.id = 'cashin';
  e.type = 'button';
  e.setAttribute('role', 'status');
  if (sum < 0) e.className = 'out';
  e.innerHTML = `${tkn(incL[0].y === 'go' ? incL[0].i : incL[0].j, 'big')}<span class="x">${incL
    .map((x) => ((t) => `<span class="ci"><b>${E(t[0])}</b>${E(t[1])}${many ? ` <b>${sg(x.v)}</b>` : ''}</span>`)(incText(x)))
    .join('')}</span><strong>${many ? '<small>合共</small>' : ''}${sg(sum)}</strong>`;
  e.onclick = moneyOff;
  noteAdd(e, 3200 + incL.length * 600, moneyOff);
  snd(sum > 0 ? 'cash' : 'pay');
  try {
    navigator.vibrate?.(sum > 0 ? [60, 50, 60] : 40);
  } catch {}
}
// 棋子行到起點那一刻，全部手機都即時見到；之後不再重複
async function goPass(i) {
  const e = (S.board.inc || []).find((x) => x.y === 'go' && x.i === i && x.n > incSeen && !incDone.has(x.n));
  if (!e) return;
  incDone.add(e.n);
  moneyShow([e]);
  if (!calm()) await wait(650);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.readyState !== 'loading') moneyFx();
});

/* ---------- 獎池 ----------
   地圖左下的空位一直寫着獎池有多少。有錢放入去，硬幣由棋子飛去獎池；有人贏走，全部人都見到大提示 */
const COINS =
  '<svg viewBox="0 0 48 40" aria-hidden="true"><g fill="#ffd23f" stroke="#8a4b00" stroke-width="2.5"><ellipse cx="16" cy="33" rx="13" ry="5"/><ellipse cx="16" cy="26" rx="13" ry="5"/><ellipse cx="16" cy="19" rx="13" ry="5"/><ellipse cx="33" cy="33" rx="13" ry="5"/><ellipse cx="33" cy="26" rx="13" ry="5"/></g><circle cx="35" cy="11" r="9" fill="#ffd23f" stroke="#8a4b00" stroke-width="2.5"/><path d="M32 8h6v6h-6Z" fill="#8a4b00"/></svg>';
let potOf = 0,
  potSeen = 0;
const potNew = () => (S.board.potL || []).filter((e) => e.n > potSeen).reverse();
// 地圖上的獎池看不見時（近看，或者有卡片），改用頂部那一個
function potSpot() {
  const m = document.querySelector('.potm');
  const i = document.getElementById('idle');
  return m && ((zoom && zf[1] < 1.01 && !document.querySelector('.cbox > .crd')) || !i?.offsetWidth) ? m : i;
}
// 畫面上應該寫的獎池金額：動畫還未播到的進出不計，不會早過骰子和棋子洩露結果
let potVal = null; // 動畫播放中寫着的數
const potLook = () => potVal ?? (potOf === S.board.gid ? Math.max(0, S.board.pot - potNew().reduce((a, e) => a + e.v, 0)) : S.board.pot);
const potText = (v) => {
  potVal = v;
  document.querySelectorAll('.potm b, #idle [data-i="pot"] b').forEach((e) => (e.textContent = f(v)));
};
function coinFly(a, b, n) {
  if (!a || !b || calm()) return;
  const [p, q] = [a, b].map((e) => {
    const r = e.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  });
  for (let k = 0; k < n; k++) {
    const e = document.createElement('i'),
      x = (Math.random() - 0.5) * 40,
      y = (Math.random() - 0.5) * 30;
    e.className = 'coinf';
    document.body.append(e);
    e.animate(
      [
        { transform: `translate(${p[0]}px, ${p[1]}px) scale(0.6)`, opacity: 0 },
        { transform: `translate(${p[0] + x}px, ${p[1] + y}px) scale(1.1)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${q[0]}px, ${q[1]}px) scale(0.8)`, opacity: 1 },
      ],
      { duration: 700, delay: k * 55, easing: 'ease-in-out', fill: 'backwards' },
    ).onfinish = () => e.remove();
  }
}
// 放錢入獎池：簡短，不出大提示
async function potIn({ i, v }, was) {
  const e = potSpot();
  potText(was);
  coinFly(document.querySelector(`#tk${i} .tkn`), e, 6);
  if (!calm()) await wait(750);
  potText(was + v);
  if (!e?.isConnected) return;
  e.classList.remove('up');
  void e.offsetWidth;
  e.dataset.up = '+' + f(v);
  e.classList.add('up');
  snd('coin');
  setTimeout(() => e.classList.remove('up'), 1600);
}
// 贏走獎池：全部手機都見到誰贏、贏多少，錢由獎池飛去那個人。終局搶獎池幾個人分，寫在同一張
function potGone(L, was) {
  const [{ i, v, y }, ...more] = L,
    end = FINAL.some((x) => x[0] === y),
    all = !end && y !== '求籤';
  potOff();
  const e = document.createElement('button'),
    n = -v,
    me = !i && !BD.spec;
  e.id = 'potwin';
  e.type = 'button';
  if (more.length) e.className = 'many';
  e.setAttribute('role', 'status');
  e.innerHTML = `${tkn(i, 'big')}<span class="x">${me ? '你' : E(S.names[i])}${all ? '贏走獎池！' : '分到獎池！'}<small>${more.length ? more.map((e) => `${e.i || BD.spec ? E(S.names[e.i]) : '你'} +${f(-e.v)}`).join('　') : end ? '擲到最大' : all ? `停喺${E(y)}` : '求籤抽中'}</small></span><strong>+${f(n)}</strong>`;
  e.onclick = potOff;
  noteAdd(e, 5000, potOff);
  potText(was);
  L.forEach((e, k) => coinFly(potSpot(), document.querySelector(`#tk${e.i} .tkn`), k ? 8 : 18));
  setTimeout(
    () => {
      if (S.board) potText(S.board.pot);
      potVal = null;
    },
    calm() ? 0 : 900,
  );
  app.querySelector(`.ply [data-i="${i}"]`)?.classList.add('ihit');
  snd('jackpot');
  try {
    if (me) navigator.vibrate?.([80, 60, 80, 60, 200]);
  } catch {}
}
function potOff() {
  noteOff('potwin');
}
async function potShow() {
  const L = potNew();
  if (!L.length) return;
  potSeen = S.board.potN;
  let was = S.board.pot - L.reduce((a, e) => a + e.v, 0);
  while (L.length) {
    const e = L.shift();
    let v = e.v;
    if (v < 0) {
      const G = [e];
      while (L[0]?.v < 0 && L[0].y === e.y) G.push(L.shift());
      v = G.reduce((a, x) => a + x.v, 0);
      potGone(G, was);
      if (!calm()) await wait(2600);
    } else await potIn(e, was);
    was = Math.max(0, was + v);
  }
  potVal = null;
}
// 棋子停低那一刻，未彈出卡片之前播放
async function potNow() {
  if (!document.hidden) await potShow();
}
function potFx() {
  const B = S.board;
  if (!onBoard()) return potOff();
  if (potOf !== B.gid) {
    potOf = B.gid;
    potSeen = B.potN || 0;
    return potOff();
  }
  if (!anim && !document.hidden) potShow();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.readyState !== 'loading' && cur() === 'board') potFx();
});
