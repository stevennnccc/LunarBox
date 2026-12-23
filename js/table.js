// 魚蝦蟹和賭大小的賭枱
/* ---------- 賭枱（魚蝦蟹、骰寶共用） ---------- */
const pairs = [];
for (let a = 1; a < 6; a++) for (let b = a + 1; b < 7; b++) pairs.push(`l${a}${b}`);
const six = [1, 2, 3, 4, 5, 6],
  QS = ['q1234', 'q2345', 'q2356', 'q3456'];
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
const onTable = () => S.names.map((_, i) => i).filter((i) => S.buy[i] != null);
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
// 擲骰大畫面：固定在視窗中央，停定後顯示結果；關閉動畫的裝置直接顯示結果
// pw：擲骰力度 0 至 100，-1 是普通。愈大力，滾得愈遠、愈久、愈大聲
// hold：停定後顯示多久，毫秒。大過一般時（行大運），立體骰子會換成平面的大骰面，只見到結果那一面
function showRoll(r, g, who, sum, cup, pw = -1, hold = 1500) {
  const e = document.createElement('div'),
    cm = calm(),
    t0 = cup && !cm ? 750 : 0,
    k = pw < 0 ? 1 : 0.6 + pw / 100, // 0.6 至 1.6
    t1 = t0 + (cm ? 0 : 1250 * k + 150);
  e.className = 'thr' + (pw >= 75 ? ' hard' : '');
  e.style.cssText = `--rt:${1.25 * k}s;--amp:${k}`;
  e.dataset.k = k;
  e.setAttribute('role', 'status');
  e.innerHTML = `<div class="tq">${who}</div><div class="ts"></div><div class="tr"></div>`;
  document.querySelector('.thr')?.remove();
  document.body.append(e);
  const ts = e.querySelector('.ts'),
    tr = e.querySelector('.tr');
  return new Promise((ok) => {
    let d = 0;
    const fin = () => {
        if (d) return;
        d = 1;
        e.remove();
        ok();
      },
      go = () => {
        ts.className = 'ts';
        ts.innerHTML = cubes(r, g, 'in');
        if (!cm) snd('roll', r.length, k);
      };
    if (t0) {
      ts.className = 'ts shake';
      ts.innerHTML = CUP;
      snd('shake');
      setTimeout(go, t0);
    } else go();
    setTimeout(() => {
      tr.innerHTML = sum;
      if (hold > 1500) {
        e.classList.add('flat');
        ts.innerHTML = `<div class="fd">${r.map((n) => `<div class="die">${pip(n)}</div>`).join('')}</div>`;
      }
      snd(/class="up"/.test(sum) ? (cup ? 'win' : 'lucky') : /class="dn"/.test(sum) ? 'lose' : 'result');
      e.onclick = fin;
    }, t1);
    setTimeout(fin, t1 + hold);
  });
}
addEventListener('hashchange', () => document.querySelector('.thr')?.remove());
const CUP = `<svg class="cup" viewBox="0 0 240 118" role="img" aria-label="骰盅蓋着"><ellipse cx="120" cy="101" rx="112" ry="15" fill="#3a070a"/><ellipse cx="120" cy="96" rx="112" ry="15" fill="#e0b43c"/><ellipse cx="120" cy="94" rx="98" ry="11" fill="#8e1a1c"/><path d="M42 93C42 30 78 16 120 16s78 14 78 77q-78 18-156 0Z" fill="#c9302b"/><path d="M150 19c30 6 48 24 48 74q-24 6-52 8 16-40 4-82Z" fill="#8e1a1c"/><path d="M42 84q78 18 156 0v9q-78 18-156 0Z" fill="#e0b43c"/><circle cx="120" cy="12" r="10" fill="#e0b43c"/><path d="M62 70q2-32 26-42" stroke="#f0857c" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="120" cy="56" r="19" fill="none" stroke="#e0b43c" stroke-width="3"/><path d="M112 49h16v14h-16Z" fill="none" stroke="#e0b43c" stroke-width="3"/></svg>`;
const buyForm = (t, btn, act) =>
  `<h2>${t}</h2><div class="quick">${[200, 500, 1000, 2000].map((c) => `<button data-a="bamt" data-i="${c}">${c.toLocaleString('en-US')}</button>`).join('')}</div><label for="bamt" class="sm">或者自己填金額</label><input id="bamt" class="amt" inputmode="numeric" enterkeyhint="done" maxlength="6" placeholder="0" value="${S.bamt}"><button class="go" id="bgo" data-a="${act}" ${+S.bamt ? '' : 'disabled'}>${btn}</button>`;
function bet(g, t) {
  const G = S[g];
  if (S.buy[0] == null)
    return `${head(t)}<section class="card">${buyForm('今晚帶多少錢玩？', '入座', 'buyin')}<p class="sm" style="margin:12px 0 0">每人按自己的預算填，不用一樣，中途可以加。這裡只負責記數，完場才算誰要給誰多少。魚蝦蟹和賭大小共用這筆本金。</p></section>
<section class="card"><h2>已入座</h2>${seats()}</section>`;
  if (!G.o || G.o.length !== S.names.length) others(g);
  const mineB = S.bank === 0,
    n = sum(G.b),
    bk = S.chips[S.bank],
    left = S.chips[0] - (G.done ? 0 : n),
    hit = (k) => G.done && PAY[g](k, G.r) > 0;
  const cell = (k, h, c = '') =>
    `<button data-a="put" data-g="${g}" data-i="${k}" class="${c} ${hit(k) ? 'hit' : ''}" aria-label="${nm(g, k)}${G.b[k] ? `，已下 ${G.b[k]}` : ''}" ${G.done || mineB ? 'disabled' : ''}>${h}${G.b[k] ? `<span class="mine">${G.b[k]}</span>` : ''}<span class="dots">${G.o.map((o, i) => (o && o[k] ? `<i style="background:${COL[i]}">${o[k]}</i>` : '')).join('')}</span></button>`;
  const s = G.r[0] + G.r[1] + G.r[2],
    tri = G.r[0] === G.r[1] && G.r[1] === G.r[2],
    w = G.done ? G.w[0] : 0;
  const room = inRoom(),
    bankOn = !room || mineB || isOn(S.bank),
    canRoll = !room || mineB || !bankOn,
    ps = onTable().filter((i) => i !== S.bank),
    ready = ps.filter((i) => sum(i ? G.o[i] : G.b)).length,
    invite = room && !ps.length;
  const said = G.done
    ? `${g === 'fish' ? G.r.map((x) => FACE[x]).join('、') : `${s} 點，${tri ? '圍骰' : (s > 10 ? '大' : '小') + '、' + (s % 2 ? '單' : '雙')}`}。${mineB || n ? (w ? `你${w > 0 ? '贏' : '輸'}了 ${f(w)}` : '你打平') : '你這局沒下注'}`
    : G.msg ||
      (invite
        ? '等其他人入座。最少要兩個人先玩得。'
        : mineB
          ? `你做莊。${room ? `${ready}／${ps.length} 人已下注，下好就開骰` : '大家下好注就開骰'}`
          : !bankOn
            ? `莊家 ${E(S.names[S.bank])}離線了，任何人都可以代開骰`
            : n && room
              ? '已下注，等莊家開骰'
              : '選金額，再點格子下注');
  const c = S.cmb,
    ck = c[0] === c[1] && c[1] === c[2] ? 't' + c[0] : 'c' + c.slice().sort().join('');
  const body =
    g === 'fish'
      ? `<div class="bets">${FACE.map((x, i) => cell(i, ic(i) + `<span>${x}</span>`)).join('')}</div>`
      : `<div class="felt">
<div class="g4">${[
          ['small', '小', '4–10'],
          ['big', '大', '11–17'],
          ['odd', '單', '單數'],
          ['even', '雙', '雙數'],
        ]
          .map(([k, x, y]) => cell(k, `<b class="d">${x}</b><small>${y}</small>`))
          .join('')}</div>
<h3>點數總和</h3><div class="g7">${Object.keys(SUM)
          .map((k) => cell('s' + k, `<b>${k}</b><small>賠${SUM[k]}</small>`))
          .join('')}</div>
<h3>三軍 <small>出 1、2、3 粒賠 1、2、3 倍</small></h3><div class="g6">${six.map((k) => cell('n' + k, mini(k))).join('')}</div>
<h3>對子 <small>1 賠 ${ODDS.對子}</small></h3><div class="g6">${six.map((k) => cell('d' + k, `<span class="st">${mini(k)}${mini(k)}</span>`)).join('')}</div>
<h3>圍骰 <small>指定 1 賠 ${ODDS.指定圍骰}，全圍 1 賠 ${ODDS.全圍}</small></h3><div class="g7">${six.map((k) => cell('t' + k, `<span class="st">${mini(k).repeat(3)}</span>`)).join('')}${cell('all', '<b>全圍</b>')}</div>
<h3>長牌 <small>兩粒同時出現，1 賠 ${ODDS.長牌}</small></h3><div class="g5">${pairs.map((k) => cell(k, `<span class="hz">${mini(k[1])}${mini(k[2])}</span>`)).join('')}</div>
<h3>四選三 <small>三粒不同，全在四個數之內，1 賠 ${ODDS.四選三}</small></h3><div class="g2">${QS.map((k) => cell(k, `<span class="hz">${[...k.slice(1)].map(mini).join('')}</span>`)).join('')}</div>
<h3>自選三粒 <small>點骰子換點數</small></h3><div class="cmb">${c.map((x, i) => `<button data-a="cmb" data-i="${i}" aria-label="第 ${i + 1} 粒：${x} 點" ${G.done || mineB ? 'disabled' : ''}>${mini(x)}</button>`).join('')}<button class="x2 ${hit(ck) ? 'hit' : ''}" data-a="put" data-g="dice" data-i="${ck}" ${G.done || mineB ? 'disabled' : ''}>下注 1 賠 ${ck[0] === 't' ? ODDS.指定圍骰 : new Set(c).size === 3 ? ODDS.三粒不同 : ODDS.對子加一粒}</button></div>
${Object.keys(G.b)
  .filter((k) => k[0] === 'c')
  .map((k) => `<p class="tag ${hit(k) ? 'hit' : ''}">${nm(g, k)}：下了 ${G.b[k]}</p>`)
  .join('')}</div>`;
  return `${head(t)}<section class="table"><div class="row bk"><span class="x">莊家：<b>${E(S.names[S.bank])}</b>${pc(S.bank)} 有 ${f(bk)}<br><small>${S.cap ? `每人每局上限 ${f(S.cap)}` : '每局不設上限'}</small></span>${S.pick ? '' : '<button data-a="bankers">枱面設定</button>'}</div>${
    S.pick
      ? `<div class="set"><b>誰做莊？</b><div class="row wrap">${onTable()
          .map((i) => `<button data-a="bank" data-i="${i}" ${i === S.bank ? 'disabled' : ''}>${av(i)}${E(S.names[i])}${pc(i)}</button>`)
          .join(
            '',
          )}</div><b>籌碼面額</b><div class="g4">${S.den.map((x, i) => `<input id="den${i}" data-den="${i}" inputmode="numeric" maxlength="5" aria-label="第 ${i + 1} 個籌碼面額" value="${x}">`).join('')}</div><label for="cap"><b>每人每局下注上限</b></label><input id="cap" inputmode="numeric" maxlength="6" placeholder="不設上限" value="${S.cap || ''}"><small>留空就不設上限。</small><button class="go" data-a="bankers">完成</button></div></section>`
      : `
<div class="stage" id="dc">${G.done ? cubes(G.r, g) : CUP}</div><p class="res" role="status">${said}</p>
${g === 'dice' && G.hist.length ? `<div class="road" aria-label="最近開出">${G.hist.map(([a, b]) => `<i class="${b ? 'w' : a > 10 ? 'b' : 's'}"><b>${b ? '圍' : a > 10 ? '大' : '小'}</b>${a}</i>`).join('')}</div>` : ''}</section>${body}
${room && !G.done && !invite ? `<div class="wait" role="status">${ps.map((i) => `<span class="${sum(i ? G.o[i] : G.b) ? 'ok' : ''}">${av(i)}${E(S.names[i])}<b>${sum(i ? G.o[i] : G.b) ? '已下注' : isOn(i) ? '未下注' : '離線'}</b></span>`).join('')}</div>` : ''}
<div class="dock">${G.done ? '' : mineB ? '' : `<div class="chips">${S.den.map((x) => `<button data-a="chip" data-i="${x}" aria-pressed="${S.chip === x}" aria-label="每注 ${x}">${x}</button>`).join('')}<input id="chip" inputmode="numeric" maxlength="5" aria-label="自己填每注金額" placeholder="自填" value="${S.den.includes(S.chip) || !S.chip ? '' : S.chip}"></div>`}
<p class="mny">我有 <b class="num">${f(left)}</b>${n && !G.done ? `　已下注 <b class="num">${f(n)}</b>` : ''}</p><div class="row">${G.done || mineB ? '' : n ? `<button data-a="back" data-g="${g}">收回</button><button data-a="wipe" data-g="${g}">清除</button>` : sum(G.last) ? `<button data-a="same" data-g="${g}">照上局</button>` : ''}${G.done || canRoll ? `<button class="go sh" data-a="${G.done ? 'next' : 'roll'}" data-g="${g}" ${!G.done && room && !ready ? 'disabled' : ''}>${G.done ? '下一局' : bankOn ? '開骰' : '代莊家開骰'}</button>` : ''}</div></div>`
  }
<section class="card"><h2>各人本金和輸贏</h2>${seats()}<div class="row wrap" style="margin-top:14px"><button class="x" data-a="more">${S.adding ? '收起' : '加本金'}</button><a class="b x go" style="min-height:46px;font-size:16px;width:auto" href="#tally">完場結算</a></div>${S.adding ? `<div style="margin-top:16px">${buyForm('加多少本金？', '加入', 'topup')}</div>` : ''}</section>`;
}
// 單人試玩時，0 號以外都是電腦
const pc = (i) => (i && !inRoom() ? '<small class="pcs">電腦</small>' : '');
const seats = () => {
  const n = net();
  return `<div class="cash">${S.names.map((x, i) => `<div class="row">${av(i)}<div>${E(x)}${pc(i)}${i === S.bank && S.buy[i] != null ? '（莊）' : ''}<br>${S.buy[i] == null ? '<span class="sm">未入座</span>' : `<b class="num">${f(S.chips[i])}</b> <span class="num ${cl(n[i])}" style="font-size:14px">${n[i] ? sg(n[i]) : ''}</span>`}</div></div>`).join('')}</div>`;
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
<section class="card"><h2>總輸贏</h2><div class="tot">${S.names.map((n, i) => `<div>${E(n)}<b class="num ${cl(t[i])}">${sg(t[i])}</b></div>`).join('')}</div></section>
<p class="on-red">只計算金額，轉帳請用你們平常的方式。</p>${src === 'g' ? `<p class="foot"><button class="ghost" data-a="closeTable">${S.sure ? '再按一次，清走全部本金' : inRoom() ? '收檔，大家重新入座' : '收檔，重新入座'}</button></p>` : ''}`;
}
// 房間裡的賭枱
const isOn = (i) => i === 0 || !!S.on?.[i];
const tablePage = (g, t) => bet(g, t).replace('</header>', '</header>' + netBar());
