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
        return `<div><span>${n} <b class="num">${f(v)}</b></span><button data-a="${less}" ${at} aria-label="${n}減 ${f(Math.min(step, v))}">−${f(Math.min(step, v))}</button><button data-a="${del}" ${at} aria-label="取消${n}">✕</button></div>`;
      }).join('')}</div><small class="rclk mouse-only">用滑鼠：對住押咗嗰格撳右鍵，都可以減</small>`
    : '';
// 跟買 o 的每一格，自己已經有注的不再加。st 的第三項是同一次跟買的記號，「收回」會一次過收回
const followBet = (b, st, o, v) => {
  if (!v) return '先選每注金額';
  const ks = Object.keys(o || {}).filter((k) => !b[k]),
    id = Date.now();
  if (!ks.length) return '他的注改了，請再看一次';
  for (const k of ks) {
    b[k] = v;
    st.push([k, v, id]);
  }
  return '';
};
// 收回最近一次下的注
const backBet = (b, st) => {
  const x = st.pop() || Object.entries(b).pop();
  if (!x) return;
  const L = [x];
  while (x[2] && st.at(-1)?.[2] === x[2]) L.push(st.pop());
  for (const [k, v] of L) if (!((b[k] -= v) > 0)) delete b[k];
};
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
/* ---------- 其他人的注 ---------- */
// 格子上的小牌：每人一個，寫名字和金額。放不下就合併做「3人 150」，名字在下面的名單看。L 是 [人, 金額]
const betTags = (L, max = 1, name = nick) => {
  if (!L.length) return '';
  const tag = ([i, v]) => `<i style="background:${COL[i]}"><span>${E(name(S.names[i]))}</span> ${f(v)}</i>`,
    rest = L.length > max ? L.slice(max > 1 ? max - 1 : 0) : [];
  return `<span class="dots">${L.slice(0, L.length - rest.length)
    .map(tag)
    .join(
      '',
    )}${rest.length ? `<i class="grp"><span>${max > 1 ? '＋' : ''}${rest.length}人</span> ${f(rest.reduce((a, x) => a + x[1], 0))}</i>` : ''}</span>`;
};
// 名單的一行：頭像、名字、買了哪幾格、各多少。b 是已排好的 [格名, 金額, 中了沒有]，end 是右邊的按鈕或輸贏
const betRow = (icon, name, b, end = '') =>
  `<li>${icon}<div class="x"><b>${name}</b><p>${b
    .slice(0, 8)
    .map(([n, v, hit]) => `<span class="${hit ? 'hit' : ''}">${n} <b>${f(v)}</b>${hit ? ' 中' : ''}</span>`)
    .join('')}${b.length > 8 ? `<span>還有 ${b.length - 8} 格</span>` : ''}</p></div>${end}</li>`;
// 「跟買」：他買的每一格，自己也下一個籌碼。全部格都已經有自己的注，就寫「一齊買」
const followBtn = (a, at, who, done, off) =>
  done
    ? '<span class="did">一齊買</span>'
    : `<button data-a="${a}" ${at} ${off ? 'disabled' : ''} aria-label="跟${who}買同樣的格子">跟買</button>`;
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
// bank：看的人自己做莊。莊家不用下注，不可以叫他下注
const tolddemo = (g, r, bank) =>
  `<div class="cal">${called(r, g)}</div><strong class="dmo">試搖，不計輸贏</strong><span class="tap">${bank ? '你做莊，等大家下注' : '點一下，開始下注'}</span>`;

// 力度分成三級，動作（js/dice.js 的 throwPlan）和聲音（js/sound.js 的 roll）都跟這一級。-1 是普通
const throwLv = (pw) => (pw < 0 ? '' : pw < 34 ? 'soft' : pw < 75 ? 'mid' : 'hard');
// cup：賭枱（魚蝦蟹和賭大小）的開骰，行大運沒有
// 擲骰大畫面：固定在視窗中央，停定後顯示結果；關閉動畫的裝置直接顯示結果
// pw：擲骰力度 0 至 100，-1 是普通。愈大力，滾得愈遠、愈久、愈大聲
// hold：結果顯示多久，毫秒。立體骰子停定後會轉到正面，變成平面的大骰面（js/dice.js 的 faceOn）
// k：第幾次，全房間一樣，用來揀動作的款式（js/dice.js 的 castOf）
function showRoll(r, g, who, sum, cup, pw = -1, hold = 1500, k) {
  const e = document.createElement('div'),
    cm = calm(),
    lv = throwLv(pw),
    P = throwPlan(lv, pw),
    way = castOf('dice', k),
    t0 = cup && !cm ? { soft: 650, hard: 1150 }[lv] || 850 : 0,
    t1 = t0 + (cm ? 0 : P.T * 1000 + 260); // 停定後頓一頓，看清楚才轉
  e.className = `thr ${cup ? 'tb' : ''} ${lv} cup${castOf('cup', k)}`;
  e.style.cssText = `--l1:${P.at[0].t}s;--l2:${P.at[1].t}s`; // 頭兩次落地，震動和光圈跟這個時間
  e.dataset.way = way;
  e.setAttribute('role', 'status');
  e.innerHTML = `<div class="tq">${who}</div><div class="ts"></div><div class="tr"></div>`;
  document.querySelector('.thr')?.remove();
  document.body.append(e);
  notePlace(); // 骰子出現時，地圖上的通知先等一等
  const ts = e.querySelector('.ts'),
    tr = e.querySelector('.tr');
  return new Promise((ok) => {
    let d = 0,
      rest = () => {};
    const fin = () => {
        if (d) return;
        d = 1;
        e.remove();
        notePlace();
        ok();
      },
      go = () => {
        ts.className = 'ts';
        ts.innerHTML = cubes(r, g) + (lv === 'hard' && !cm ? '<i class="bang"></i><i class="bang b2"></i>' : '');
        if (cm) return;
        e.classList.add('fly');
        rest = throwDice(ts, P, way);
        snd('roll', r.length, lv, P);
        // 有震動功能的手機，大力落地時震一震
        if (lv === 'hard' && !S.mute) setTimeout(() => navigator.vibrate?.([70, 330, 40]), P.at[0].t * 1000);
      };
    if (t0) {
      ts.className = 'ts shake';
      ts.innerHTML = CUP;
      snd('shake', t0 / 750, { soft: 0.4, hard: 1.7 }[lv] || 1);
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
      } else {
        rest();
        faceOn(ts, flat, put, done);
      }
      e.onclick = fin;
    }, t1);
    e.fin = fin; // 中途離開就即刻完結，不用等（避免行大運 anim 卡住）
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
/* ---------- 下注限時 ---------- */
// 還有多少毫秒封盤，負數是已經封盤。房間裡用伺服器的時間，每部手機一致
const tbLeft = (G) => (G?.t0 && G.s ? Math.min(G.s * 1000, G.t0 + G.s * 1000 - Date.now() - (inRoom() ? NET.skew || 0 : 0)) : Infinity);
const secWord = (s) => (s ? `${s} 秒` : '不限時');
// 封盤了沒有。莊家封盤後太久沒有開骰（2），其他人可以代開
const tbShut = (G) => {
  const n = tbLeft(G);
  return n > 0 ? 0 : n > -RoomRules.STALL ? 1 : 2;
};
// 面板上的一行：未開始、剩幾多秒、封盤。高度不變，免得按錯格
const tbLine = (G) => {
  const n = tbLeft(G);
  if (n <= 0) return `<b>${G.done ? '下一局已經封盤' : '封盤了，不能再改注'}</b>`;
  if (n === Infinity) return `<span>有人下注就開始計，限時 ${S.bsec ?? RoomRules.SEC} 秒</span>`;
  const s = Math.ceil(n / 1000);
  return `<span>${G.done ? '下一局已經可以下注' : '下注時間'}</span><b class="bclk ${s <= 5 ? 'low' : ''}">剩 ${s} 秒</b>`;
};
// 正在看的賭枱，給倒數和提醒用。wait：我還可以下注而未下；sec：還剩幾多秒
function tbNow() {
  const g = cur();
  if ((g !== 'fish' && g !== 'dice') || S.pick) return null;
  const f = () => {
    const G = S[g];
    if (S.buy[0] == null) return null;
    return {
      g,
      n: G.n,
      done: G.done,
      t0: G.t0,
      shut: tbShut(G),
      sec: tbLeft(G) / 1000,
      all: (G.t0 && G.s) || Infinity,
      line: tbLine(G),
      bank: S.bank,
      bankOn: isOn(S.bank),
      wait: !G.done && S.bank !== 0 && !sum(G.b),
    };
  };
  return inRoom() ? withRoom(f) : NET.test || !NET.on ? f() : null;
}
let TT = { k: '', t: 0, s: 0, n: '' };
function tbTick() {
  const t = Date.now(),
    gap = TT.t ? t - TT.t : Infinity,
    room = inRoom(),
    away = document.hidden || busy || document.querySelector('dialog[open], #intro');
  TT.t = t;
  // 測試模式：沒有在看賭枱、看玩法或播動畫的時候停錶；重新開網頁就由頭計
  if (!room)
    for (const g of ['fish', 'dice'])
      if (S[g]?.t0 && (away || cur() !== g || S.pick || gap > 2000)) S[g].t0 = gap > 2000 ? t : S[g].t0 + gap;
  if (away) return;
  const T = tbNow();
  if (!T) return void (TT.k = '');
  const k = [room, T.g, T.n, T.done, T.t0, T.shut].join();
  if (TT.k !== k) {
    const was = TT.k;
    TT.k = k;
    if (was && T.shut) return draw(); // 剛剛封盤，或者莊家太久沒有開
  }
  const e = document.getElementById('btk');
  if (e && e.innerHTML !== T.line) e.innerHTML = T.line;
  // 還未下注，又一直沒有動作：早一點提醒一次（js/idle.js）
  const can = T.wait && !T.shut && document.querySelector('[data-a=put]:not(:disabled)');
  idleHint(can ? `bet/${T.g}/${T.n}/${T.t0 || 0}` : '', T.sec, T.all, '#btk, .dock .chips');
  const s = Math.ceil(T.sec);
  if (s !== TT.s && s > 0 && s <= 5 && !T.done && T.bank !== 0) snd('tick');
  TT.s = s;
  // 封盤後沒有真人莊家可以按：電腦做莊，或者莊家離線，就自動開骰
  if (T.done || T.sec > (room ? -2 : -0.8) || (room ? T.bankOn || NET.st !== 'on' : T.bank === 0)) return;
  const id = `${T.g}/${T.n}/${T.t0}`;
  if (TT.n === id) return;
  TT.n = id;
  if (!action('roll')({ g: T.g })) draw();
}
addEventListener('DOMContentLoaded', () => setInterval(tbTick, 250));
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
  const late = G.done ? 0 : tbShut(G), // 封盤了
    lock = G.done || S.bank === 0 || shut || late; // 不可以下注
  const mineB = S.bank === 0,
    n = sum(G.b),
    bc = Object.keys(G.b).filter((k) => G.b[k]).length,
    bk = S.chips[S.bank],
    left = S.chips[0] - (G.done ? 0 : n),
    hit = (k) => G.done && PAY[g](k, G.r) > 0;
  // 有注的格子：自己的注用一整條「我 50」，別人的用小牌寫名字。全部放在格名下面，不蓋住文字
  const mineOn = (k) => (G.b[k] ? `<span class="mine">我 <b class="num">${f(G.b[k])}</b>${hit(k) ? ' 中' : ''}</span>` : ''),
    // 闊的格子寫幾個人，窄的只夠寫一個
    theirs = (k) =>
      betTags(
        G.o.map((o, i) => [i, o?.[k]]).filter((x) => x[1]),
        g === 'fish' ? 3 : /^(big|small|odd|even|q|l|c)/.test(k) ? 2 : 1,
        g === 'fish' ? String : nick,
      );
  const cell = (k, h, c = '') => {
    const o = theirs(k);
    return `<button data-a="put" data-g="${g}" data-i="${k}" class="${c} ${hit(k) ? 'hit' : ''} ${G.b[k] ? 'my' : ''}" aria-label="${nm(g, k)}${G.b[k] ? `，你下了 ${G.b[k]}` : ''}" ${lock ? 'disabled' : ''}>${h}${mineOn(k)}${o}</button>`;
  };
  const w = G.done ? G.w[0] : 0;
  const room = inRoom(),
    bankOn = !room || mineB || isOn(S.bank),
    canRoll = !room || mineB || !bankOn || late > 1,
    ps = onTable().filter((i) => i !== S.bank),
    ready = ps.filter((i) => sum(i ? G.o[i] : G.b)).length,
    invite = room && !ps.length;
  const said = G.done
    ? ''
    : late
      ? mineB
        ? '你做莊，不用下注。封盤了，請開骰'
        : `封盤了，${n ? '' : '你這局沒有下注，'}${bankOn && late < 2 ? '等莊家開骰' : '可以代莊家開骰'}`
      : G.msg ||
        (invite
          ? '等其他人入座。最少要兩個人先玩得。'
          : shut
            ? canRoll
              ? `${mineB ? '你做莊，不用下注。' : ''}先試搖一把給大家看，不計輸贏`
              : `莊家 ${E(S.names[S.bank])}會先試搖一把，看完就可以下注`
            : mineB
              ? `你做莊，不用下注。${!room ? '可以開骰' : ready < ps.length ? `等大家下注：${ready}／${ps.length} 人` : '大家都下好注，可以開骰'}`
              : !bankOn
                ? `莊家 ${E(S.names[S.bank])}離線了，任何人都可以代開骰`
                : n && room
                  ? '已下注，等莊家開骰'
                  : '選金額，再點格子下注');
  // 有注時跟「收回、清除」排在同一行，面板矮一點
  const see =
    shut || invite || ps.every((i) => !i)
      ? ''
      : `<button class="see2" data-a="seebets">其他人的注 <b>${ps.filter((i) => i && sum(G.o[i])).length}人</b></button>`;
  const prev = G.demo && G.demo.n === G.n ? ['試搖結果', G.demo.r] : G.old ? ['上局結果', G.old] : null;
  const c = S.cmb,
    ck = c[0] === c[1] && c[1] === c[2] ? 't' + c[0] : 'c' + c.slice().sort().join('');
  const dcnt = [
    ['small', 'big', 'odd', 'even', ...Object.keys(SUM).map((k) => 's' + k)],
    [...six.map((k) => 'n' + k), ...six.map((k) => 'd' + k), ...six.map((k) => 't' + k), 'all'],
    [...pairs, ...QS, ...Object.keys(G.b).filter((k) => k[0] === 'c')],
  ].map((ks) => ks.filter((k) => G.b[k]).length);
  const dt = S.dtab ?? 0;
  const body =
    g === 'fish'
      ? `<div class="bets ${shut ? 'shut' : ''}">${FACE.map((x, i) => cell(i, ic(i) + `<span>${x}</span>`)).join('')}</div>`
      : `<div class="felt ${shut ? 'shut' : ''}" data-dtab="${dt}">
<div class="dtabs" role="tablist" aria-label="下注分類">${[
          [0, '大小·點數'],
          [1, '三軍·對子·圍骰'],
          [2, '長牌·自選'],
          [3, '全部玩法'],
        ]
          .map(
            ([k, lbl]) =>
              `<button type="button" role="tab" data-a="dtab" data-i="${k}" aria-selected="${dt === k}">${lbl}${k < 3 && dcnt[k] ? `<em>${dcnt[k]}</em>` : ''}</button>`,
          )
          .join('')}</div>
<div class="dsec" data-dg="0"><div class="g4">${[
          ['small', '小', '4–10'],
          ['big', '大', '11–17'],
          ['odd', '單', '單數'],
          ['even', '雙', '雙數'],
        ]
          .map(([k, x, y]) => cell(k, `<b class="d fun">${x}</b><small>${y}</small>`))
          .join('')}</div>
<h3>點數總和</h3><div class="g7">${Object.keys(SUM)
          .map((k) => cell('s' + k, `<b class="num">${k}</b><small class="nw num">賠${SUM[k]}</small>`))
          .join('')}</div></div>
<div class="dsec" data-dg="1"><h3>三軍 <small class="nw">出 1、2、3 粒賠 1、2、3 倍</small></h3><div class="g6">${six.map((k) => cell('n' + k, mini(k))).join('')}</div>
<h3>對子 <small class="nw">1 賠 ${ODDS.對子}</small></h3><div class="g6">${six.map((k) => cell('d' + k, `<span class="st">${mini(k)}${mini(k)}</span>`)).join('')}</div>
<h3>圍骰 <small><span class="nw">指定 1 賠 ${ODDS.指定圍骰}</span>，<span class="nw">全圍 1 賠 ${ODDS.全圍}</span></small></h3><div class="g7">${six.map((k) => cell('t' + k, `<span class="st">${mini(k).repeat(3)}</span>`)).join('')}${cell('all', `<b>全圍</b><small class="nw num">賠${ODDS.全圍}</small>`)}</div></div>
<div class="dsec" data-dg="2"><h3>長牌 <small>兩粒同時出現，<span class="nw">1 賠 ${ODDS.長牌}</span></small></h3><div class="g5">${pairs.map((k) => cell(k, `<span class="hz">${mini(k[1])}${mini(k[2])}</span>`)).join('')}</div>
<h3>四選三 <small>三粒不同，全在四個數之內，<span class="nw">1 賠 ${ODDS.四選三}</span></small></h3><div class="g2">${QS.map((k) => cell(k, `<span class="hz">${[...k.slice(1)].map(mini).join('')}</span>`)).join('')}</div>
<h3>自選三粒 <small>點骰子換點數</small></h3><div class="cmb">${c.map((x, i) => `<button data-a="cmb" data-i="${i}" aria-label="第 ${i + 1} 粒：${x} 點" ${G.done || mineB ? 'disabled' : ''}>${mini(x)}</button>`).join('')}<button class="x2 ${hit(ck) ? 'hit' : ''} ${G.b[ck] ? 'my' : ''}" data-a="put" data-g="dice" data-i="${ck}" ${lock ? 'disabled' : ''}>下注 <span class="nw num">1 賠 ${ck[0] === 't' ? ODDS.指定圍骰 : new Set(c).size === 3 ? ODDS.三粒不同 : ODDS.對子加一粒}</span>${mineOn(ck)}${theirs(ck)}</button></div>
${[...new Set([G.b, ...G.o].flatMap((b) => Object.keys(b || {})))]
  .filter((k) => k[0] === 'c')
  .map((k) => `<p class="tag ${hit(k) ? 'hit' : ''}">${nm(g, k)}${mineOn(k)}${theirs(k)}</p>`)
  .join('')}</div></div>`;
  return `${head(t)}<section class="table"><div class="row bk"><span class="x">莊家：<b>${E(S.names[S.bank])}</b>${pc(S.bank)} 有 <span class="num">${f(bk)}</span><br><small><span class="nw">${S.cap ? `每人每局上限 ${f(S.cap)}` : '每局不設上限'}</span> · <span class="nw">${(S.bsec ?? RoomRules.SEC) ? '下注限時 ' : '下注'}${secWord(S.bsec ?? RoomRules.SEC)}</span></small></span>${S.pick ? '' : '<button data-a="bankers">枱面設定</button>'}</div>${
    S.pick
      ? `<div class="set"><b>誰做莊？</b><div class="row wrap">${onTable()
          .map((i) => `<button data-a="bank" data-i="${i}" ${i === S.bank ? 'disabled' : ''}>${av(i)}${E(S.names[i])}${pc(i)}</button>`)
          .join(
            '',
          )}</div><b>籌碼面額</b><div class="g4">${S.den.map((x, i) => `<input id="den${i}" data-den="${i}" inputmode="numeric" maxlength="5" aria-label="第 ${i + 1} 個籌碼面額" value="${x}">`).join('')}</div><b>下注限時</b><div class="g4 secs" role="group" aria-label="下注限時">${RoomRules.SECS.map((x) => `<button data-a="bsec" data-i="${x}" aria-pressed="${(S.bsec ?? RoomRules.SEC) === x}">${secWord(x)}</button>`).join('')}</div><small>第一個人下注就開始計，時間到就封盤。玩到一半才改，下一局生效。</small><label for="cap"><b>每人每局下注上限</b></label><input id="cap" inputmode="numeric" maxlength="6" placeholder="不設上限" value="${S.cap || ''}"><small>留空就不設上限。</small><button class="go" data-a="bankers">完成</button></div></section>`
      : `
<div class="stage" id="dc">${G.done ? `<div class="rslt">${faces(G.r, g)}<div class="cal">${called(G.r, g)}</div>${verdict(w, G.in ?? (mineB || n))}${hits(g, G.b, G.r)}</div>` : CUP}</div><p class="res" role="status" ${said ? '' : 'hidden'}>${said}</p>
${!G.done && prev ? `<div class="prv"><small class="nw">${prev[0]}</small>${faces(prev[1], g)}<span class="cal">${called(prev[1], g)}</span></div>` : ''}
${g === 'dice' && G.hist.length ? `<div class="road" aria-label="最近開出"><span class="sm nw" style="flex:none;align-self:center;margin-right:2px">最近</span>${G.hist.map(([a, b], idx) => `<i class="${b ? 'w' : a > 10 ? 'b' : 's'} num${idx ? '' : ' now'}" aria-label="${idx ? '' : '最新：'}${b ? '圍骰' : a > 10 ? '大' : '小'} ${a} 點" title="${idx ? '' : '最新：'}${b ? '圍骰' : a > 10 ? '大' : '小'} ${a} 點"><b>${b ? '圍' : a > 10 ? '大' : '小'}</b>${a}</i>`).join('')}</div>` : ''}</section>${body}
${invite || shut ? '' : whoBet(g, ps)}
<div class="dock">${(G.done && tbLeft(G) === Infinity) || shut || invite || !(G.s && G.t0 ? G.s : (S.bsec ?? RoomRules.SEC)) || (!room && mineB) ? '' : `<p class="btk" id="btk">${tbLine(G)}</p>`}${lock ? '' : `<div class="chips">${S.den.map((x) => `<button data-a="chip" data-i="${x}" aria-pressed="${S.chip === x}" aria-label="每注 ${x}">${x}</button>`).join('')}<input id="chip" inputmode="numeric" maxlength="5" aria-label="自己填每注金額" placeholder="自填" value="${S.den.includes(S.chip) || !S.chip ? '' : S.chip}"></div>`}
${
  lock
    ? ''
    : betChips(
        Object.keys(G.b).map((k) => [k, nm(g, k), G.b[k]]),
        ['less', 'unbet'],
        S.chip || S.den[0],
        g,
      )
}<p class="mny">我有 <b class="num">${f(left)}</b>${n && !G.done ? `　<span class="nw">已下注 <b class="num">${f(n)}</b>（${bc} 格）</span>` : ''}${n && !lock && !canRoll ? '' : see}</p><div class="row">${shut ? (canRoll ? `<button data-a="free" data-g="${g}" ${invite ? 'disabled' : ''}>不試搖</button>${shake('try', g, '試搖一把', invite)}` : '') : ''}${!shut && !G.done && canRoll && !late && (room ? !ready : !n) ? `<button class="thw" data-a="try" data-g="${g}" ${invite ? 'disabled' : ''}><i class="pwr"></i><span>再試搖<small>按住蓄力</small></span></button>` : ''}${lock ? '' : n ? `<button data-a="back" data-g="${g}">收回</button><button data-a="wipe" data-g="${g}">清除</button>${canRoll ? '' : see}` : sum(G.last) ? `<button data-a="same" data-g="${g}">照上局</button>` : ''}${!shut && (G.done || canRoll) ? `${G.done ? `<button class="go sh" data-a="next" data-g="${g}">下一局</button>` : shake('roll', g, mineB || !room ? '開骰' : '代莊家開骰', room && !ready)}` : ''}</div></div>`
  }
<section class="card"><h2>各人本金和輸贏</h2>${seats()}<div class="row wrap" style="margin-top:14px"><button class="x" data-a="more">${S.adding ? '收起' : '加本金'}</button><a class="b x go" style="min-height:46px;font-size:16px;width:auto" href="#tally">完場結算</a></div>${S.adding ? `<div style="margin-top:16px">${buyForm('加多少本金？', '加入', 'topup')}</div>` : ''}</section>`;
}
// 其他人買了什麼：每人一行，可以跟買。未下注的人排在最後，一行寫完
function whoBet(g, ps) {
  const G = S[g],
    L = ps.filter((i) => i),
    has = L.filter((i) => sum(G.o[i])),
    not = G.done ? [] : L.filter((i) => !sum(G.o[i])),
    can = !G.done && S.bank !== 0 && !tbShut(G);
  if (!has.length && !not.length) return '';
  return `<section class="card byl" id="byl"><h2>其他人買了什麼</h2>${
    can && has.length && S.chip ? `<p class="sm">點「跟買」：他買的每一格，你也下 ${f(S.chip)}。</p>` : ''
  }<ul>${has
    .map((i) => {
      const o = G.o[i],
        ks = Object.keys(o).sort((a, b) => o[b] - o[a]);
      return betRow(
        av(i),
        E(S.names[i]),
        ks.map((k) => [nm(g, k), o[k], G.done && PAY[g](k, G.r) > 0]),
        G.done
          ? `<b class="num ${cl(G.w[i])}">${G.w[i] ? sg(G.w[i]) : '打和'}</b>`
          : can
            ? followBtn(
                'follow',
                `data-g="${g}" data-i="${i}"`,
                E(S.names[i]),
                ks.every((k) => G.b[k]),
              )
            : '',
      );
    })
    .join(
      '',
    )}</ul>${not.length ? `<div class="wait lite">${not.map((i) => `<span>${av(i)}${E(S.names[i])}<b>${isOn(i) ? '未下注' : '離線'}</b></span>`).join('')}</div>` : ''}</section>`;
}
// 單人試玩時，0 號以外都是電腦
const pc = (i) => (i && !inRoom() ? '<small class="pcs">電腦</small>' : '');
const seats = () => {
  const n = net();
  return `<div class="cash">${S.names.map((x, i) => (S.out?.[i] && S.buy[i] == null ? '' : `<div class="row">${av(i)}<div>${i === S.bank && S.buy[i] != null ? '<small class="pcs bk">莊</small>' : ''}${E(x)}${pc(i)}<br>${S.buy[i] == null ? '<span class="sm">未入座</span>' : `<b class="num">${f(S.chips[i])}</b> <span class="num ${cl(n[i])}" style="font-size:14px">${n[i] ? sg(n[i]) : ''}</span>`}</div></div>`)).join('')}</div>`;
};
// 房間裡的賭枱
const isOn = (i) => i === 0 || !!S.on?.[i];
const tablePage = (g, t) => bet(g, t).replace('</header>', '</header>' + netBar());
