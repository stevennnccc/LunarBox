// 收錢提示：別人付租給你、經過起點、派利是。規則把事件記在 B.inc，這裡負責顯示
let incOf = 0, // 正在看哪一盤
  incSeen = 0, // 已經顯示到第幾件
  incT = 0,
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
  if (cur() !== 'board' || !B?.gid) return moneyOff();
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
  clearTimeout(incT);
  incL = [];
  document.getElementById('cashin')?.remove();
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
  e.innerHTML = `${sum > 0 ? `<span class="rainc" aria-hidden="true">${'<i></i>'.repeat(7)}</span>` : ''}${tkn(incL[0].y === 'go' ? incL[0].i : incL[0].j, 'big')}<span class="x">${incL
    .map((x) => ((t) => `<span class="ci"><b>${E(t[0])}</b>${E(t[1])}${many ? ` <b>${sg(x.v)}</b>` : ''}</span>`)(incText(x)))
    .join('')}</span><strong>${many ? '<small>合共</small>' : ''}${sg(sum)}</strong>`;
  e.onclick = moneyOff;
  // 電腦版面：對正地圖，不要壓在兩欄之間
  const cam = document.getElementById('cam')?.getBoundingClientRect();
  if (cam) e.style.left = cam.left + cam.width / 2 + 'px';
  document.body.append(e);
  snd(sum > 0 ? 'cash' : 'pay');
  try {
    navigator.vibrate?.(sum > 0 ? [60, 50, 60] : 40);
  } catch {}
  clearTimeout(incT);
  incT = setTimeout(moneyOff, 3200 + incL.length * 600);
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
