// 魚蝦蟹和賭大小的賭枱
/* ---------- 賭枱（魚蝦蟹、骰寶共用） ---------- */
const pairs = [];
for (let a = 1; a < 6; a++) for (let b = a + 1; b < 7; b++) pairs.push(`l${a}${b}`);
const six = [1, 2, 3, 4, 5, 6],
  QS = ['q1234', 'q2345', 'q2356', 'q3456'];
// 已押的每一格：「－」減一個籌碼，「✕」整格拿走。L 是 [格, 名, 金額]，step 是每次減多少
const betChips = (L, [less, del], step, g = '') =>
  L.length
    ? `<div class="undo" role="group" aria-label="改注">${L.map(([k, n, v]) => {
        const at = `data-g="${g}" data-i="${k}"`;
        return `<div><span>${n} <b>${f(v)}</b></span><button data-a="${less}" ${at} aria-label="${n}減 ${f(Math.min(step, v))}">−${f(Math.min(step, v))}</button><button data-a="${del}" ${at} aria-label="取消${n}">✕</button></div>`;
      }).join('')}</div><small class="rclk">用滑鼠：對住押咗嗰格撳右鍵，都可以減</small>`
    : '';
// 由一格的注減去 v。st 是逐次下注的紀錄（「收回」用），由最新的開始扣
const lessBet = (b, st, k, v) => {
  if (!b[k]) return;
  v = Math.min(v, b[k]);
  b[k] -= v;
  if (!b[k]) delete b[k];
  for (let i = st.length - 1; i >= 0 && v; i--) {
    if (st[i][0] !== k) continue;
    const x = Math.min(v, st[i][1]);
    v -= x;
    if (x === st[i][1]) st.splice(i, 1);
    else st[i] = [k, st[i][1] - x];
  }
};
const nm = (g, k) => {
  if (g === 'fish') return FACE[k];
  const v = k.slice(1),
    w = { big: '大', small: '小', odd: '單', even: '雙', all: '全圍' }[k];
  return (
    w ||
    { t: '圍骰 ' + v[0] + v[0] + v[0], d: '對子 ' + v + v, s: v + ' 點', l: '長牌 ' + v, n: '三軍 ' + v, q: '四選三 ' + v, c: '自選 ' + v }[
      k[0]
    ]
  );
};
const sum = (b) => Object.values(b || {}).reduce((a, x) => a + x, 0);
const onTable = () => S.names.map((_, i) => i).filter((i) => S.buy[i] != null && !S.out?.[i]);
const net = () => S.names.map((_, i) => (S.buy[i] == null ? 0 : S.chips[i] - S.buy[i]));
const allBets = (g, mine) => S.names.map((_, i) => (i ? S[g].o[i] : mine || S[g].b));
function others(g) {
  const o = S.names.map(() => null);
  S[g].o = o;
  const pool =
    g === 'fish' ? six.map((x) => x - 1) : ['big', 'small', 'odd', 'even', 'big', 'small', 'd3', 'n6', 's9', 's12', 'l25', 'q2345'];
  for (const i of onTable())
    if (i && i !== S.bank && S.chips[i] >= 10) {
      const v = Math.min(S.den[R(3)], S.chips[i], S.cap || 1e9);
      o[i] = { [pool[R(pool.length)]]: v };
      if (worst(g, o) > S.chips[S.bank]) o[i] = null;
    }
}
const clearBets = () => {
  for (const g of ['fish', 'dice']) Object.assign(S[g], { b: {}, st: [], o: null, done: 0, msg: '' });
};
const mini = (n) =>
  `<svg class="m" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#fff" stroke="#c9a7a2" stroke-width="3"/>${P[n].map((p) => `<circle cx="${14 + (p % 3) * 18}" cy="${14 + ((p / 3) | 0) * 18}" r="${n === 1 ? 10 : 7}" fill="${n === 1 || n === 4 ? '#d7192f' : '#33070f'}"/>`).join('')}</svg>`;
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- 開出什麼 ---------- */
// 結果用平面的骰面顯示，只見到向上那面，不會和立體骰子的側面混淆
const faces = (r, g) =>
  `<div class="fcs" role="img" aria-label="${r.map((n) => (g === 'fish' ? FACE[n] : n + ' 點')).join('、')}">${r.map((n) => `<span>${g === 'fish' ? ic(n) + `<em>${FACE[n]}</em>` : mini(n)}</span>`).join('')}</div>`;
const isTri = (r) => r[0] === r[1] && r[1] === r[2];
// 一句講晒：13 點 大 單；魚蝦蟹就數每樣有幾多粒
const called = (r, g) => {
  if (g === 'fish')
    return [...new Set(r)]
      .map((x) => [x, r.filter((y) => y === x).length])
      .sort((a, b) => b[1] - a[1])
      .map(([x, n]) => `<b>${FACE[x]}${n > 1 ? ` × ${n}` : ''}</b>`)
      .join('');
  const s = r[0] + r[1] + r[2];
  return `<b>${s} 點</b>${isTri(r) ? '<i class="tri">圍骰</i>' : `<i class="${s > 10 ? 'big' : 'sml'}">${s > 10 ? '大' : '小'}</i><i>${s % 2 ? '單' : '雙'}</i>`}`;
};
const verdict = (me, on) =>
  on
    ? `<strong class="${me > 0 ? 'up' : me < 0 ? 'dn' : ''}">${me > 0 ? `你贏了 +${f(me)}` : me < 0 ? `你輸了 −${f(-me)}` : '你打平'}</strong>`
    : '<strong class="nb">你這局沒有下注</strong>';
// 自己中了哪幾格
const hits = (g, b, r) => {
  const L = Object.keys(b || {})
    .map((k) => [k, win(g, { [k]: b[k] }, r)])
    .filter((x) => x[1] > 0);
  return L.length
    ? `<p class="hts"><small>中了</small>${L.slice(0, 6)
        .map(([k, v]) => `<span>${nm(g, k)} +${f(v)}</span>`)
        .join('')}${L.length > 6 ? `<small>還有 ${L.length - 6} 格</small>` : ''}</p>`
    : '';
};
const told = (g, r, me, on, b) =>
  `<div class="cal">${called(r, g)}</div>${verdict(me, on)}${hits(g, b, r)}<span class="tap">點一下繼續</span>`;
const tolddemo = (g, r) =>
  `<div class="cal">${called(r, g)}</div><strong class="dmo">試搖，不計輸贏</strong><span class="tap">點一下，開始下注</span>`;

// 力度變成動畫的數值：lv 等級、t 時間倍數、amp 彈起高度、spin 轉幾多、v 聲音輕重
// 三級要一眼分得出，所以級與級之間有明顯的一跳，同級之內再按力度微調
const throwOf = (pw) =>
  pw < 0
    ? { lv: '', t: 1, amp: 1, spin: 1, v: 1 }
    : pw < 34
      ? { lv: 'soft', t: 0.75, amp: 0.15 + pw / 200, spin: 0.35, v: 0.4 }
      : pw < 75
        ? { lv: 'mid', t: 1.15, amp: 1.2 + (pw - 34) / 100, spin: 1.4, v: 1.1 }
        : { lv: 'hard', t: 1.8 + (pw - 75) / 125, amp: 1 + (pw - 75) / 125, spin: 3.2, v: 1.7 };
// cup：賭枱（魚蝦蟹和賭大小）的開骰，行大運沒有
// 擲骰大畫面：固定在視窗中央，停定後顯示結果；關閉動畫的裝置直接顯示結果
// pw：擲骰力度 0 至 100，-1 是普通。愈大力，滾得愈遠、愈久、愈大聲
// hold：結果顯示多久，毫秒。立體骰子停定後會轉到正面，變成平面的大骰面（js/dice.js 的 faceOn）
function showRoll(r, g, who, sum, cup, pw = -1, hold = 1500) {
  const e = document.createElement('div'),
    cm = calm(),
    F = throwOf(pw),
    t0 = cup && !cm ? 750 * Math.min(1.7, F.t) : 0,
    t1 = t0 + (cm ? 0 : 1250 * F.t + (F.lv === 'hard' ? 350 : 250)); // 停定後頓一頓，看清楚才轉
  e.className = `thr ${cup ? 'tb' : ''} ${F.lv}`;
  e.style.cssText = `--rt:${1.25 * F.t}s;--amp:${F.amp}`;
  Object.assign(e.dataset, { t: F.t, spin: F.spin });
  e.setAttribute('role', 'status');
  e.innerHTML = `<div class="tq">${who}</div><div class="ts"></div><div class="tr"></div>`;
  document.querySelector('.thr')?.remove();
  document.body.append(e);
  notePlace(); // 骰子出現時，地圖上的通知先等一等
  const ts = e.querySelector('.ts'),
    tr = e.querySelector('.tr');
  return new Promise((ok) => {
    let d = 0;
    const fin = () => {
        if (d) return;
        d = 1;
        e.remove();
        notePlace();
        ok();
      },
      go = () => {
        ts.className = 'ts';
        ts.innerHTML = cubes(r, g, 'in') + (F.lv === 'hard' && !cm ? '<i class="bang"></i><i class="bang b2"></i>' : '');
        e.classList.add('fly');
        if (!cm) snd('roll', r.length, F.t, F.v);
        // 有震動功能的手機，大力落地時震一震
        if (F.lv === 'hard' && !cm && !S.mute) setTimeout(() => navigator.vibrate?.([70, 330, 40]), 1250 * F.t * 0.4);
      };
    if (t0) {
      ts.className = 'ts shake';
      ts.innerHTML = CUP;
      snd('shake', F.t, F.v);
      setTimeout(go, t0);
    } else go();
    setTimeout(() => {
      const flat = cup ? faces(r, g) : `<div class="fd">${r.map((n) => `<div class="die">${pip(n)}</div>`).join('')}</div>`,
        put = () => {
          if (!cup) e.classList.add('flat');
          tr.innerHTML = sum;
        },
        done = () => snd(/class="up"/.test(sum) ? (cup ? 'win' : 'lucky') : /class="dn"/.test(sum) ? 'lose' : 'result');
      if (cm) {
        ts.innerHTML = flat;
        put();
        done();
      } else faceOn(ts, flat, put, done);
      e.onclick = fin;
    }, t1);
    if (cup) e.fin = fin; // 賭枱：中途離開就即刻完結，不用等
    setTimeout(fin, t1 + (cm ? 0 : TURN) + (cup ? 4000 : hold)); // 賭枱的結果要看清楚，留耐一點
  });
}
addEventListener('hashchange', () => {
  const e = document.querySelector('.thr');
  if (e?.fin) e.fin();
  else e?.remove();
});
const CUP = `<svg class="cup" viewBox="0 0 240 118" role="img" aria-label="骰盅蓋着"><ellipse cx="120" cy="101" rx="112" ry="15" fill="#3a070a"/><ellipse cx="120" cy="96" rx="112" ry="15" fill="#e0b43c"/><ellipse cx="120" cy="94" rx="98" ry="11" fill="#8e1a1c"/><path d="M42 93C42 30 78 16 120 16s78 14 78 77q-78 18-156 0Z" fill="#c9302b"/><path d="M150 19c30 6 48 24 48 74q-24 6-52 8 16-40 4-82Z" fill="#8e1a1c"/><path d="M42 84q78 18 156 0v9q-78 18-156 0Z" fill="#e0b43c"/><circle cx="120" cy="12" r="10" fill="#e0b43c"/><path d="M62 70q2-32 26-42" stroke="#f0857c" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="120" cy="56" r="19" fill="none" stroke="#e0b43c" stroke-width="3"/><path d="M112 49h16v14h-16Z" fill="none" stroke="#e0b43c" stroke-width="3"/></svg>`;
const buyForm = (t, btn, act) =>
  `<h2>${t}</h2><div class="quick">${[200, 500, 1000, 2000].map((c) => `<button data-a="bamt" data-i="${c}">${c.toLocaleString('en-US')}</button>`).join('')}</div><label for="bamt" class="sm">或者自己填金額</label><input id="bamt" class="amt" inputmode="numeric" enterkeyhint="done" maxlength="6" placeholder="0" value="${S.bamt}"><button class="go" id="bgo" data-a="${act}" ${+S.bamt ? '' : 'disabled'}>${btn}</button>`;
// 莊家的搖骰掣：點一下就搖，按住可以蓄力（js/board-throw.js）
const shake = (a, g, t, off) =>
  `<button class="go sh thw" data-a="${a}" data-g="${g}" ${off ? 'disabled' : ''}><i class="pwr"></i><span>${t}<small>按住蓄力，放手搖骰</small></span></button>`;
// 例如「莊家 阿明大力開骰」
const shook = (name, pw, t) => `莊家 ${E(name)}${pw >= 0 ? forceName(pw) : ''}${t}`;
// 格子很窄，名字只寫一個字：中文用最後一個字，其他用第一個字
const nick = (x) => {
  const a = Array.from(x);
  return /[\u3400-\u9fff]/.test(a.at(-1)) ? a.at(-1) : a[0];
};
function bet(g, t) {
  const G = S[g];
  if (S.buy[0] == null)
    return `${head(t)}<section class="card">${buyForm('今晚帶多少錢玩？', '入座', 'buyin')}<p class="sm" style="margin:12px 0 0">每人按自己的預算填，不用一樣，中途可以加。這裡只負責記數，完場才算誰要給誰多少。魚蝦蟹和賭大小共用這筆本金。</p></section>
<section class="card"><h2>已入座</h2>${seats()}</section>`;
  // 未開枱：莊家先試搖一把，大家看完才下注
  const shut = !G.done && G.open !== S.bank;
  if (shut) G.o = S.names.map(() => null);
  else if (!G.o || G.o.length !== S.names.length || (!inRoom() && G.shut)) others(g);
  G.shut = shut;
  const mineB = S.bank === 0,
    n = sum(G.b),
    bk = S.chips[S.bank],
    left = S.chips[0] - (G.done ? 0 : n),
    hit = (k) => G.done && PAY[g](k, G.r) > 0;
  // 有注的格子：自己的注用一整條「我 50」，別人的用小牌寫名字。全部放在格名下面，不蓋住文字
  const mineOn = (k) => (G.b[k] ? `<span class="mine">我 <b>${f(G.b[k])}</b>${hit(k) ? ' 中' : ''}</span>` : ''),
    theirs = (k) => G.o.map((o, i) => (o && o[k] ? `<i style="background:${COL[i]}">${E(nick(S.names[i]))} ${f(o[k])}</i>` : '')).join('');
  const cell = (k, h, c = '') => {
    const o = theirs(k);
    return `<button data-a="put" data-g="${g}" data-i="${k}" class="${c} ${hit(k) ? 'hit' : ''} ${G.b[k] ? 'my' : ''}" aria-label="${nm(g, k)}${G.b[k] ? `，你下了 ${G.b[k]}` : ''}" ${G.done || mineB || shut ? 'disabled' : ''}>${h}${mineOn(k)}${o ? `<span class="dots">${o}</span>` : ''}</button>`;
  };
  const w = G.done ? G.w[0] : 0;
  const room = inRoom(),
    bankOn = !room || mineB || isOn(S.bank),
    canRoll = !room || mineB || !bankOn,
    ps = onTable().filter((i) => i !== S.bank),
    ready = ps.filter((i) => sum(i ? G.o[i] : G.b)).length,
    invite = room && !ps.length;
  const said = G.done
    ? ''
    : G.msg ||
      (invite
        ? '等其他人入座。最少要兩個人先玩得。'
        : shut
          ? canRoll
            ? `${mineB ? '你做莊。' : ''}先試搖一把給大家看，不計輸贏`
            : `莊家 ${E(S.names[S.bank])}會先試搖一把，看完就可以下注`
          : mineB
            ? `你做莊。${room ? `${ready}／${ps.length} 人已下注，下好就開骰` : '大家下好注就開骰'}`
            : !bankOn
              ? `莊家 ${E(S.names[S.bank])}離線了，任何人都可以代開骰`
              : n && room
                ? '已下注，等莊家開骰'
                : '選金額，再點格子下注');
  const prev = G.demo && G.demo.n === G.n ? ['試搖結果', G.demo.r] : G.old ? ['上局結果', G.old] : null;
  const c = S.cmb,
    ck = c[0] === c[1] && c[1] === c[2] ? 't' + c[0] : 'c' + c.slice().sort().join('');
  const body =
    g === 'fish'
      ? `<div class="bets ${shut ? 'shut' : ''}">${FACE.map((x, i) => cell(i, ic(i) + `<span>${x}</span>`)).join('')}</div>`
      : `<div class="felt ${shut ? 'shut' : ''}">
<div class="g4">${[
          ['small', '小', '4–10'],
          ['big', '大', '11–17'],
          ['odd', '單', '單數'],
          ['even', '雙', '雙數'],
        ]
          .map(([k, x, y]) => cell(k, `<b class="d fun">${x}</b><small>${y}</small>`))
          .join('')}</div>
<h3>點數總和</h3><div class="g7">${Object.keys(SUM)
          .map((k) => cell('s' + k, `<b>${k}</b><small>賠${SUM[k]}</small>`))
          .join('')}</div>
<h3>三軍 <small>出 1、2、3 粒賠 1、2、3 倍</small></h3><div class="g6">${six.map((k) => cell('n' + k, mini(k))).join('')}</div>
<h3>對子 <small>1 賠 ${ODDS.對子}</small></h3><div class="g6">${six.map((k) => cell('d' + k, `<span class="st">${mini(k)}${mini(k)}</span>`)).join('')}</div>
<h3>圍骰 <small>指定 1 賠 ${ODDS.指定圍骰}，全圍 1 賠 ${ODDS.全圍}</small></h3><div class="g7">${six.map((k) => cell('t' + k, `<span class="st">${mini(k).repeat(3)}</span>`)).join('')}${cell('all', '<b>全圍</b>')}</div>
<h3>長牌 <small>兩粒同時出現，1 賠 ${ODDS.長牌}</small></h3><div class="g5">${pairs.map((k) => cell(k, `<span class="hz">${mini(k[1])}${mini(k[2])}</span>`)).join('')}</div>
<h3>四選三 <small>三粒不同，全在四個數之內，1 賠 ${ODDS.四選三}</small></h3><div class="g2">${QS.map((k) => cell(k, `<span class="hz">${[...k.slice(1)].map(mini).join('')}</span>`)).join('')}</div>
<h3>自選三粒 <small>點骰子換點數</small></h3><div class="cmb">${c.map((x, i) => `<button data-a="cmb" data-i="${i}" aria-label="第 ${i + 1} 粒：${x} 點" ${G.done || mineB ? 'disabled' : ''}>${mini(x)}</button>`).join('')}<button class="x2 ${hit(ck) ? 'hit' : ''} ${G.b[ck] ? 'my' : ''}" data-a="put" data-g="dice" data-i="${ck}" ${G.done || mineB || shut ? 'disabled' : ''}>下注 1 賠 ${ck[0] === 't' ? ODDS.指定圍骰 : new Set(c).size === 3 ? ODDS.三粒不同 : ODDS.對子加一粒}${mineOn(ck)}</button></div>
${Object.keys(G.b)
  .filter((k) => k[0] === 'c')
  .map((k) => `<p class="tag ${hit(k) ? 'hit' : ''}">${nm(g, k)}${mineOn(k)}</p>`)
  .join('')}</div>`;
  return `${head(t)}<section class="table"><div class="row bk"><span class="x">莊家：<b>${E(S.names[S.bank])}</b>${pc(S.bank)} 有 ${f(bk)}<br><small>${S.cap ? `每人每局上限 ${f(S.cap)}` : '每局不設上限'}</small></span>${S.pick ? '' : '<button data-a="bankers">枱面設定</button>'}</div>${
    S.pick
      ? `<div class="set"><b>誰做莊？</b><div class="row wrap">${onTable()
          .map((i) => `<button data-a="bank" data-i="${i}" ${i === S.bank ? 'disabled' : ''}>${av(i)}${E(S.names[i])}${pc(i)}</button>`)
          .join(
            '',
          )}</div><b>籌碼面額</b><div class="g4">${S.den.map((x, i) => `<input id="den${i}" data-den="${i}" inputmode="numeric" maxlength="5" aria-label="第 ${i + 1} 個籌碼面額" value="${x}">`).join('')}</div><label for="cap"><b>每人每局下注上限</b></label><input id="cap" inputmode="numeric" maxlength="6" placeholder="不設上限" value="${S.cap || ''}"><small>留空就不設上限。</small><button class="go" data-a="bankers">完成</button></div></section>`
      : `
<div class="stage" id="dc">${G.done ? `<div class="rslt">${faces(G.r, g)}<div class="cal">${called(G.r, g)}</div>${verdict(w, mineB || n)}${mineB ? '' : hits(g, G.b, G.r)}</div>` : CUP}</div><p class="res" role="status" ${said ? '' : 'hidden'}>${said}</p>
${!G.done && prev ? `<div class="prv"><small>${prev[0]}</small>${faces(prev[1], g)}<span class="cal">${called(prev[1], g)}</span></div>` : ''}
${g === 'dice' && G.hist.length ? `<div class="road" aria-label="最近開出">${G.hist.map(([a, b]) => `<i class="${b ? 'w' : a > 10 ? 'b' : 's'}"><b>${b ? '圍' : a > 10 ? '大' : '小'}</b>${a}</i>`).join('')}</div>` : ''}</section>${body}
${room && !G.done && !invite && !shut ? `<div class="wait" role="status">${ps.map((i) => `<span class="${sum(i ? G.o[i] : G.b) ? 'ok' : ''}">${av(i)}${E(S.names[i])}<b>${sum(i ? G.o[i] : G.b) ? '已下注' : isOn(i) ? '未下注' : '離線'}</b></span>`).join('')}</div>` : ''}
<div class="dock">${G.done || shut ? '' : mineB ? '' : `<div class="chips">${S.den.map((x) => `<button data-a="chip" data-i="${x}" aria-pressed="${S.chip === x}" aria-label="每注 ${x}">${x}</button>`).join('')}<input id="chip" inputmode="numeric" maxlength="5" aria-label="自己填每注金額" placeholder="自填" value="${S.den.includes(S.chip) || !S.chip ? '' : S.chip}"></div>`}
${
  G.done || mineB || shut
    ? ''
    : betChips(
        Object.keys(G.b).map((k) => [k, nm(g, k), G.b[k]]),
        ['less', 'unbet'],
        S.chip || S.den[0],
        g,
      )
}<p class="mny">我有 <b class="num">${f(left)}</b>${n && !G.done ? `　已下注 <b class="num">${f(n)}</b>` : ''}</p><div class="row">${shut ? (canRoll ? `<button data-a="free" data-g="${g}" ${invite ? 'disabled' : ''}>直接下注</button>${shake('try', g, '試搖一把', invite)}` : '') : ''}${!shut && !G.done && canRoll && (room ? !ready : !n) ? `<button class="thw" data-a="try" data-g="${g}" ${invite ? 'disabled' : ''}><i class="pwr"></i><span>再試搖<small>按住蓄力</small></span></button>` : ''}${G.done || mineB || shut ? '' : n ? `<button data-a="back" data-g="${g}">收回</button><button data-a="wipe" data-g="${g}">清除</button>` : sum(G.last) ? `<button data-a="same" data-g="${g}">照上局</button>` : ''}${!shut && (G.done || canRoll) ? `${G.done ? `<button class="go sh" data-a="next" data-g="${g}">下一局</button>` : shake('roll', g, bankOn ? '開骰' : '代莊家開骰', room && !ready)}` : ''}</div></div>`
  }
<section class="card"><h2>各人本金和輸贏</h2>${seats()}<div class="row wrap" style="margin-top:14px"><button class="x" data-a="more">${S.adding ? '收起' : '加本金'}</button><a class="b x go" style="min-height:46px;font-size:16px;width:auto" href="#tally">完場結算</a></div>${S.adding ? `<div style="margin-top:16px">${buyForm('加多少本金？', '加入', 'topup')}</div>` : ''}</section>`;
}
// 單人試玩時，0 號以外都是電腦
const pc = (i) => (i && !inRoom() ? '<small class="pcs">電腦</small>' : '');
const seats = () => {
  const n = net();
  return `<div class="cash">${S.names.map((x, i) => (S.out?.[i] && S.buy[i] == null ? '' : `<div class="row">${av(i)}<div>${i === S.bank && S.buy[i] != null ? '<small class="pcs bk">莊</small>' : ''}${E(x)}${pc(i)}<br>${S.buy[i] == null ? '<span class="sm">未入座</span>' : `<b class="num">${f(S.chips[i])}</b> <span class="num ${cl(n[i])}" style="font-size:14px">${n[i] ? sg(n[i]) : ''}</span>`}</div></div>`)).join('')}</div>`;
};
/* ---------- 結算 ---------- */
function bill(src) {
  const m = tots(),
    g = net(),
    a = src === 'm' ? m : g,
    b = src === 'm' ? g : m,
    has = b.some((x) => x),
    t = a.map((v, i) => v + (S.mix && has ? b[i] : 0)),
    p = settle(t);
  return `${head('結算', src === 'm' ? 'mahjong' : 'dice')}${has ? `<label class="card row mix"><input type="checkbox" id="mix" ${S.mix ? 'checked' : ''}><span>連同${src === 'm' ? '魚蝦蟹、賭大小' : '麻將'}一起算</span></label>` : ''}
<section class="card"><h2>${p.length ? `只要轉 ${p.length} 次就清帳` : '大家打平，不用轉帳'}</h2>${p.map(([a, b, v]) => `<div class="pay"><div>${av(a)}<span class="nm">${E(S.names[a])}</span></div><div><b class="d">${f(v)}</b><svg viewBox="0 0 96 14" aria-label="轉給" role="img"><path d="M0 7h84M78 1l10 6-10 6" fill="none" stroke="#e85d1c" stroke-width="3"/></svg><span class="sm">轉給</span></div><div>${av(b)}<span class="nm">${E(S.names[b])}</span></div></div>`).join('')}
${p.length ? `<button class="go" data-a="copy" data-i="${src}">複製結算文字</button><p class="sm" id="cm" role="status" style="margin-top:8px"></p>` : ''}</section>
<section class="card"><h2>總輸贏</h2>${src === 'm' && S.mj?.n ? `<p>這一場麻雀：打完 ${S.mj.q || 0} 圈，共 ${S.mj.n} 局。</p>` : ''}<div class="tot">${S.names.map((n, i) => `<div>${E(n)}<b class="num ${cl(t[i])}">${sg(t[i])}</b></div>`).join('')}</div></section>
<p class="on-red">只計算金額，轉帳請用你們平常的方式。</p>${src === 'g' ? `<p class="foot"><button class="ghost" data-a="closeTable">${S.sure ? '再按一次，清走全部本金' : inRoom() ? '收檔，大家重新入座' : '收檔，重新入座'}</button></p>` : ''}`;
}
// 房間裡的賭枱
const isOn = (i) => i === 0 || !!S.on?.[i];
const tablePage = (g, t) => bet(g, t).replace('</header>', '</header>' + netBar());
