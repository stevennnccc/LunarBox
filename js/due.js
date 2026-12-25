// 全晚總結算：結算頁、首頁的提示、忘了結算時的提醒。計算在 js/due-rules.js
const DUEKEY = 'lunarbox-due',
  DUEQUIET = 30 * 60000; // 這麼久沒有新的帳，就當作玩完
// 把人員編號換成畫面上的次序。畫面上 0 號是自己
const dueView = (D, at) => {
  const map = (o) => {
    const L = [];
    for (const id in o) L[at(+id)] = o[id];
    return L;
  };
  return {
    ...D,
    ids: D.edges,
    edges: D.edges.map(([a, b, v]) => [at(a), at(b), v]),
    pays: D.pays.map((x) => ({ ...x, f: at(x.f), t: at(x.t), by: at(x.by) })),
    src: D.src.map((x) => ({ ...x, net: map(x.net) })),
    all: map(D.all),
  };
};
// 測試模式：帳在 S，人的編號就是座位
// 測試模式的德州撲克，編號由 1 起
const duePk = (pk) => {
  const to0 = (o) => Object.fromEntries(Object.entries(o).map(([id, v]) => [id - 1, v]));
  return { buy: to0(pk.buy), chips: to0(pk.chips), put: to0(pk.put), last: pk.last };
};
const soloDue = () => ({
  tx: S.tx,
  tb: { buy: Object.fromEntries(S.buy.map((v, i) => [i, v]).filter((x) => x[1] != null)), chips: S.chips },
  pk: S.poker ? duePk(S.poker.pk) : undefined,
  due: S.due || undefined,
});
const dueSolo = () => dueView(DueRules.view(soloDue()), (i) => i);
const dueKeep = (k) => {
  const R = soloDue();
  DueRules.carry(R, k);
  S.due = R.due;
};
const dueNow = () => (inRoom() ? look().due : dueSolo()),
  dueMine = () => dueNow().edges.filter(([a, b]) => !a || !b);
const dueNames = () => (inRoom() ? look().people.map((p) => p.name + (p.out ? '（已離開）' : '')) : S.names);
// 自己要付誰、收誰
const dueSay = (L, N, esc = E) => L.map(([a, b, v]) => (a ? zh`${esc(N[a])}要付你 ${f(v)}` : zh`你要付${esc(N[b])} ${f(v)}`));

/* ---------- 結算頁 ---------- */
const dueArrow =
  '<svg viewBox="0 0 96 14" aria-label="付給" role="img"><path d="M0 7h84M78 1l10 6-10 6" fill="none" stroke="#e85d1c" stroke-width="3"/></svg>';
function duePage(D, table) {
  const n = D.edges.length,
    mine = D.edges.filter(([a, b]) => !a || !b),
    done = !n && D.pays.length,
    games = D.src.filter((x) => x.net.some((v) => v)),
    rows = S.names.map((_, i) => i).filter((i) => games.some((x) => x.net[i])),
    from = table ? 'dice' : ['mahjong', 'fish', 'dice', 'poker'].includes(dueFrom) ? dueFrom : 'home',
    sum = (i) => games.reduce((a, x) => a + (x.skip ? 0 : x.net[i] || 0), 0),
    cell = (v) => `<td class="num ${cl(v || 0)}">${v ? sg(v) : '0'}</td>`,
    msg = inRoom() ? NET.msg : S.msg;
  return `${head('全晚總結算', from)}
<section class="card duel"><h2>${n ? `還有 ${n} 筆未付` : done ? '✓ 全部付清' : '暫時沒有要付的錢'}</h2>${
    n
      ? `<p class="duem">${mine.length ? dueSay(mine, S.names).join('<br>') : '你不用付，也不用收'}</p>`
      : `<p>${done ? `${stamp(D.pays.at(-1).at)} 結清。之後再玩，會由零計起。` : '玩完麻雀、魚蝦蟹、賭大小或者德州撲克，這裡會列出誰付誰多少。'}</p>`
  }${D.edges
    .map(
      ([a, b, v], i) =>
        `<div class="pay"><div>${av(a)}<span class="nm">${E(S.names[a])}</span></div><div><b class="d">${f(v)}</b>${dueArrow}<span class="sm">付給</span></div><div>${av(b)}<span class="nm">${E(S.names[b])}</span></div><button data-a="duepay" data-i="${i}" aria-label="${E(S.names[a])}付給${E(S.names[b])} ${f(v)}，標記已付">標記已付</button></div>`,
    )
    .join(
      '',
    )}${n ? `<div class="g2 dueg"><button data-a="copy">複製結算文字</button><button class="go" data-a="dueall">${S.sure === 'dueall' ? '再按一次確定' : '全部標記已付'}</button></div><p class="sm" id="cm" role="status"></p>` : ''}${msg ? `<p class="hint" role="status">${E(msg)}</p>` : ''}</section>
<div class="duec">${
    D.pays.length
      ? `<section class="card"><h2>已付</h2>${D.pays.map((x) => `<div class="rd row"><div class="x">✓ ${zh`${E(S.names[x.f])}付給${E(S.names[x.t])} <b class="num nw">${f(x.v)}</b>`}<time class="when">${stamp(x.at)}${zh`，${E(S.names[x.by] || '有人')}標記`}</time></div><button data-a="dueundo" data-i="${x.id}" aria-label="取消這一筆已付">取消</button></div>`).join('')}</section>`
      : ''
  }${
    rows.length || S.mj?.n
      ? `<section class="card"><h2>每人輸贏</h2>${S.mj?.n ? `<p>這一場麻雀：打完 ${S.mj.q || 0} 圈，共 ${S.mj.n} 局。</p>` : ''}${
          rows.length
            ? `<table class="duet"><tr><th></th>${games.map((x) => `<th>${x.n.replace('、', '<br>')}${x.skip ? '<br>（不計）' : ''}</th>`).join('')}${games.length > 1 ? '<th>合計</th>' : ''}</tr>${rows.map((i) => `<tr><th>${E(S.names[i])}</th>${games.map((x) => cell(x.net[i])).join('')}${games.length > 1 ? cell(sum(i)) : ''}</tr>`).join('')}</table>`
            : ''
        }</section>`
      : ''
  }${games
    .filter((x) => x.opt)
    .map(
      (x) =>
        `<label class="card row mix"><input type="checkbox" id="mix-${x.k}" data-due="${x.k}" ${x.skip ? '' : 'checked'} ${D.open ? 'disabled' : ''}><span>連同${x.n}一起算${D.open ? '<small>已經有人付了錢，付清之後才可以改</small>' : ''}</span></label>`,
    )
    .join('')}
<p class="on-red">行大運用遊戲錢，不計入。這裡只計算金額，付款請用你們平常的方式。</p>${
    table
      ? `<p class="foot"><button class="ghost dng ${S.sure ? 'sure' : ''}" data-a="closeTable">${S.sure ? '再按一次，清走全部本金' : inRoom() ? '收檔，大家重新入座' : '收檔，重新入座'}</button></p>${n ? '<p class="on-red">收檔之後，未付的錢仍然留在總結算。</p>' : ''}`
      : ''
  }</div>`;
}
// 由哪一頁過來，返回就去哪一頁
let dueFrom = 'home';
addEventListener('hashchange', (e) => {
  if (location.hash === '#settle') dueFrom = e.oldURL.split('#')[1] || 'home';
});
const dueText = () => {
  const D = dueNow(),
    N = dueNames(),
    M = inRoom() ? NET.room.mj : S.mj;
  return [
    'LunarBox 全晚總結算',
    ...(M?.n ? [`麻雀打完 ${M.q || 0} 圈，共 ${M.n} 局`] : []),
    ...D.edges.map(([a, b, v]) => `${N[a]} 付給 ${N[b]}：${f(v)}`),
  ].join('\n');
};

/* ---------- 首頁 ---------- */
// 未付清：一行提示，按一下就去結算。付清了就只留下面的入口
const dueBar = (D) => {
  const n = D.edges.length,
    mine = D.edges.filter(([a, b]) => !a || !b);
  return n
    ? `<a class="nowg dueb" id="dueb" href="#settle"><i></i><span><b>未結算：還有 ${n} 筆</b><small>${mine.length ? dueSay(mine.slice(0, 2), S.names).join('、') + (mine.length > 2 ? '…' : '') : '你不用付，也不用收'}</small></span><em>去結算</em></a>`
    : '';
};
const dueLink = (D) =>
  D.edges.length
    ? ''
    : `<a class="solo" href="#settle"><b>全晚總結算</b><small>${D.pays.length ? '✓ 全部付清' : '麻雀、賭枱、德州撲克一起算，誰付誰多少'}</small></a>`;

/* ---------- 提醒 ---------- */
// why 是 leave：正要離開房間；否則是很久沒有新的帳而未結算
function dueAsk(why) {
  if (document.querySelector('dialog')) return 1;
  const D = dueNow(),
    N = dueNames(),
    mine = dueMine(),
    e = document.createElement('dialog');
  e.id = 'duep';
  e.className = 'pop';
  e.setAttribute('aria-label', '還未結算');
  e.innerHTML = `<h2>${why ? '離開之前，還未結算' : '玩完了？還未結算'}</h2>${mine.length ? `<p class="duem">${dueSay(mine, N).join('<br>')}</p>` : ''}<p>全部人還有 ${D.edges.length} 筆未付。${why ? '離開之後，這些帳仍然會保留。' : ''}</p><button class="go" data-v="go">去總結算</button><button data-v="${why || 'x'}">${why ? '照樣離開' : '稍後再算'}</button>${why ? '<button data-v="x">取消</button>' : ''}`;
  e.addEventListener('click', (v) => {
    const k = v.target.closest('[data-v]')?.dataset.v;
    if (v.target !== e && !k) return;
    e.close();
    if (k === 'go') location.hash = 'settle';
    if (k === 'leave' && inRoom()) {
      S.sure = 'leave';
      RA.leave();
      draw();
    }
  });
  e.addEventListener('close', () => e.remove());
  document.body.append(e);
  e.showModal();
  return 1;
}
// 同一批帳每日最多提醒一次。早上六時前仍然當作同一晚
const dueNag = () => {
  if (!inRoom() || NET.st !== 'on' || busy || document.hidden) return;
  if (['settle', 'tally', 'board', 'liar', 'spy', 'poker'].includes(cur()) || S.to >= 0 || document.querySelector('dialog, .thr')) return;
  if (/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) return;
  const D = look().due,
    now = Date.now() + (NET.skew || 0);
  if (!D.edges.length || now - D.last < DUEQUIET) return;
  // 其他遊戲正在玩，就等玩完
  if (nowGames().some(([g, , , stop]) => ['board', 'liar', 'spy', 'poker'].includes(g) && !stop)) return;
  const mark = `${NET.code}:${D.last}:${new Date(now - 6 * 36e5).toDateString()}`;
  try {
    if (localStorage.getItem(DUEKEY) === mark) return;
    localStorage.setItem(DUEKEY, mark);
  } catch {
    return;
  }
  dueAsk();
};
// 等開場動畫和其他視窗先出
let dueT = 0;
const dueSoon = () => {
  clearTimeout(dueT);
  dueT = setTimeout(dueNag, 2500);
};
setInterval(dueNag, 60000);
document.addEventListener('visibilitychange', dueSoon);

/* ---------- 按鈕 ---------- */
const dueSend = (op) => {
  if (inRoom()) {
    note1('');
    return send({ k: 'due', ...op });
  }
  const R = soloDue();
  S.msg = DueRules.step(R, { id: newId(), ...op }, 0, Date.now());
  S.due = R.due;
};
const dueActs = {
  duepay(d) {
    const x = dueNow().ids[+d.i];
    if (x) dueSend({ a: 'pay', L: [x] });
  },
  dueall() {
    if (sure2('dueall')) dueSend({ a: 'all', L: dueNow().ids });
  },
  dueundo(d) {
    dueSend({ a: 'undo', p: d.i });
  },
  dueskip(d) {
    dueSend({ a: 'skip', g: d.g, v: d.v });
  },
};
Object.assign(RA, dueActs);
addEventListener('DOMContentLoaded', () => {
  Object.assign(A, dueActs); // actions.js 在之後才載入
  afterDraw.push(dueSoon);
});
