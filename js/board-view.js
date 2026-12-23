// 行大運的畫面和彩蛋
/* ---------- 行大運：畫面 ---------- */
const ctr = (p) => {
  const s = (p / 10) | 0,
    k = p % 10,
    a = k ? 132 + 84 * (k - 1) + 42 : 66;
  return [
    [a, 66],
    [954, a],
    [1020 - a, 954],
    [66, 1020 - a],
  ][s];
};
const box = (p) => {
  const [x, y] = ctr(p),
    s = (p / 10) | 0,
    k = p % 10,
    w = !k || s % 2 ? 132 : 84,
    h = !k || !(s % 2) ? 132 : 84;
  return `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px`;
};
// 全圖時棋子站在格子內側，不蓋住舖名
const inn = (p) => {
  const s = (p / 10) | 0,
    [a, b] =
      p % 10
        ? [
            [0, 1],
            [-1, 0],
            [0, -1],
            [1, 0],
          ][s]
        : [
            [1.5, 0.85],
            [-1.5, 0.85],
            [-1.5, -0.85],
            [1.5, -0.85],
          ][s];
  const [c, d] =
    p % 10
      ? [
          [0, -58],
          [50, 14],
          [0, 62],
          [-50, 14],
        ][s]
      : [0, 0];
  return `--ix:${a * 126}px;--iy:${b * 126 + 34}px;--nx:${c}px;--ny:${d}px`;
};
const spot = (i) => {
  const B = S.board,
    p = B.pos[i],
    [x, y] = ctr(p),
    g = B.pos.map((q, j) => (q === p ? j : -1)).filter((j) => j >= 0),
    k = g.indexOf(i),
    n = g.length,
    w = Math.min(4, n);
  return `left:${x + ((k % 4) - (w - 1) / 2) * (n > 1 ? 27 : 0)}px;top:${y + 4 + ((k / 4) | 0) * 26}px;${inn(p)}`;
};
// 鏡頭：zf[1] 是全圖倍率，zf[0] 是近看倍率；電腦畫面大，近看會自動放大
const zf = [1, 1];
let vs = 1;
function view() {
  const w = document.getElementById('wd');
  if (!w) return;
  const B = S.board,
    cam = w.parentElement,
    [x, y] = zoom ? [510, 510] : ctr(B.view >= 0 ? B.view : B.foc >= 0 ? B.foc : B.pos[B.turn]),
    W = cam.clientWidth,
    H = cam.clientHeight,
    bar = B.who >= 0 ? 26 : 72,
    k = Math.max(1, Math.min(1.7, Math.min(W, H) / 520)),
    s = (vs = zoom ? Math.min(W / 1044, (H - bar) / 1044) * zf[1] : k * zf[0]);
  w.classList.toggle('ov', !!zoom);
  const cx = zoom ? x : x + (510 - x) * 0.3,
    cy = zoom ? y + (B.who >= 0 ? -bar / 2 : bar / 2) / s : y + (510 - y) * 0.3;
  const X = cx - pan[0],
    Y = cy - pan[1],
    r = (v) => Math.round(v * devicePixelRatio) / devicePixelRatio;
  w.style.transform = `translate(${r(W / 2 - X * s) - W / 2}px,${r(H / 2 - Y * s) - H / 2}px) scale(${s})`;
}
// 放大縮小；全圖時以滑鼠或手指位置為中心
function zoomBy(m, at) {
  const i = zoom ? 1 : 0,
    o = zf[i],
    n = (zf[i] = Math.max(i ? 1 : 0.6, Math.min(i ? 4 : 2.2, o * m)));
  if (i) {
    const c = document.getElementById('cam').getBoundingClientRect(),
      q = at ? [at[0] - c.left - c.width / 2, at[1] - c.top - c.height / 2] : [0, 0],
      s1 = (vs * n) / o;
    pan = n === 1 ? [0, 0] : pan.map((p, j) => Math.max(-480, Math.min(480, p - q[j] / vs + q[j] / s1)));
  }
  view();
}
const dies = (d) => d.map((n) => `<div class="die">${pip(n)}</div>`).join('');
const tkn = (i, c = '') => `<span class="tkn ${c}" style="border-color:${COL[i]}">${avp(S.av[i])}</span>`;
// 樓房：一層一層疊高，四級變大酒樓
const HOUSE = (l) => {
  const rim = 'stroke="#fff" stroke-width="3" stroke-linejoin="round"';
  if (l > 3)
    return `<svg viewBox="0 0 92 104" width="92" height="104" aria-hidden="true"><path d="M10 34h72v68H10Z" fill="#d7262b" ${rim}/><path d="M2 38 16 18h60l14 20Z" fill="#f2b92c" ${rim}/><path d="M22 18 32 3h28l10 15Z" fill="#f2b92c" ${rim}/><path d="M18 42h56v18H18Z" fill="#33070f"/><text x="46" y="57" text-anchor="middle" font-size="16" font-weight="900" fill="#ffd95e">大酒樓</text><path d="M18 66h11v12H18Zm45 0h11v12H63ZM18 84h11v12H18Zm45 0h11v12H63Z" fill="#fff0b0"/><path d="M36 68h20v34H36Z" fill="#33070f"/><circle cx="36" cy="68" r="5" fill="#ffd95e"/><circle cx="56" cy="68" r="5" fill="#ffd95e"/></svg>`;
  const h = l * 24 + 18;
  return `<svg viewBox="0 0 60 ${h}" width="60" height="${h}" aria-hidden="true"><path d="M8 14h44v${h - 16}H8Z" fill="#ffe6ad" ${rim}/><path d="M40 14h12v${h - 16}H40Z" fill="#e2b766"/><path d="M3 16 12 3h36l9 13Z" fill="#d7262b" ${rim}/>${[...Array(l - 1)].map((_, k) => `<path d="M14 ${21 + k * 24}h10v12H14Zm15 0h10v12H29Z" fill="#2f6fb5"/><path d="M8 ${38 + k * 24}h44" stroke="#b9822c" stroke-width="3"/>`).join('')}<path d="M6 ${h - 25}h48v8H6Z" fill="#17614a"/><path d="M14 ${h - 25}h8v8h-8Zm16 0h8v8h-8Zm16 0h8v8h-8Z" fill="#fff"/><path d="M14 ${h - 17}h12v15H14Z" fill="#33070f"/><path d="M31 ${h - 14}h15v8H31Z" fill="#2f6fb5"/></svg>`;
};
const lvTag = (l) => (l > 3 ? '酒樓' : l + '層');
const desc = {
  s: '經過或停低都領 200',
  c: '求一支籤，好壞看天意',
  g: '抽一封利是',
  f: '可以買一件道具',
  b: '過關順利，領車馬費 100',
  j: '即刻去差館',
  q: '路過沒有事。被捉就要擲孖寶、付 100，或者用保釋紙離開',
  y: '贏走獎池裡的所有錢',
  k: '全部人玩一局魚蝦蟹',
  h: '全部人賭一場賽馬，1 賠 3',
  x: '錢會放入獎池',
};
const deed = (c) => {
  const [n, k, v, g, a, b] = C[c],
    o = own(c);
  return `<div class="deed"><span style="background:${GC[g] || '#5a5560'}">${sv(IC[a])}</span><div><b>${n}</b>${k === 'p' ? `<br>${b}，${v} 元${o ? `，${E(S.names[o[0]])}的${LV[o[1]]}${o[2] ? '（按揭中）' : ''}` : ''}` : k === 't' ? `<br>交通，${v} 元${o ? `，${E(S.names[o[0]])}的${o[2] ? '（按揭中）' : ''}` : ''}` : `<br>${desc[k]}`}</div></div>${k === 'p' ? `<div class="rt">${LV.map((x, l) => `<span class="${o && o[1] === l ? 'on' : ''}">${x}<b>${baseRent(c, l)}</b></span>`).join('')}</div><small>起樓每層 ${bcost(c)}。同色有兩間就可以起樓，集齊而未起樓收雙倍租。</small>` : k === 't' ? `<div class="rt">${[40, 80, 160, 300].map((x, l) => `<span>有 ${l + 1} 條<b>${x}</b></span>`).join('')}</div>` : ''}`;
};
const stake = (c) => {
  const m = S.board.cash[0];
  return `<div class="row">${[100, 200, 300].map((v) => `<button class="x" data-a="camt" data-i="${v}" aria-pressed="${c.v === v}" ${m < v ? 'disabled' : ''}>${v}</button>`).join('')}</div><label class="cvl" for="cv">自訂金額<input id="cv" inputmode="numeric" enterkeyhint="done" maxlength="6" value="${c.v || ''}"></label><small id="cvm">最多 ${f(m)}（你的現金）</small>`;
};
const badBet = (c) => c.f >= 0 && (!c.v || c.v > S.board.cash[0]);
const wins = (c) =>
  `<p>${
    S.names
      .map((n, j) => (c.w[j] ? `<span class="nw">${E(n)} <b class="${cl(c.w[j])}">${sg(c.w[j])}</b></span>` : ''))
      .filter(Boolean)
      .join('　') || '沒有輸贏'
  }</p>`;
const tag = (c, on, a) =>
  `<button class="pt" data-a="${a}" data-i="${c}" aria-pressed="${on}" ${free4(c) ? '' : 'disabled'}><i style="background:${GC[C[c][3]] || '#5a5560'}"></i>${C[c][0]}</button>`;
const zchip = (i) => {
  const z = S.board.zoo ? S.board.zoo[i] : -1;
  return z >= 0 ? `<i class="zc" title="屬${ZOO[z][0]}：${ZOO[z][2]}">${ZOO[z][0]}</i>` : '';
};
const dayBar = (k) => (k ? `<div class="fday"><b>${FDAY[k].t}　${FDAY[k].w}</b><span>${FDAY[k].e}</span></div>` : '');
// 開局前：選生肖和節日
const zooPick = () => `<h2>你屬咩？</h2><div class="zoo" role="group" aria-label="選生肖">${ZOO.map(
  ([n], k) => `<button data-a="zoo" data-i="${k}" aria-pressed="${S.zoo === k}">${n}</button>`,
).join('')}</div><p class="zt">${
  S.zoo < 0
    ? '每個生肖有一個小能力。唔揀就隨機派。'
    : `<b>屬${ZOO[S.zoo][0]}，${ZOO[S.zoo][1]}</b>：${ZOO[S.zoo][2]}。${ZOO[S.zoo][0] === lny()[1] ? '今年係你嘅本命年，開局另外收 100 平安利是同一個風車。' : ''}`
}</p>
<h2>今日係咩日子？</h2><div class="zoo dy" role="group" aria-label="選節日">${[
  ['auto', '跟日期'],
  ...Object.entries(FDAY).map(([k, x]) => [k, x.t.replace(/（.*/, '')]),
]
  .map(([k, t]) => `<button data-a="day" data-i="${k}" aria-pressed="${S.day === k}">${t}</button>`)
  .join('')}</div>${dayBar(today()) || '<p class="zt">到咗新年嗰幾日，會自動變成當日嘅玩法。想預先試，就撳其中一日。</p>'}`;
// 真人房間：等別人按的時候，用一句說明代替按鈕
const goOr = (a, t) =>
  bdLead() ? `<button class="go" data-a="${a}">${t}</button>` : `<small class="wt">等${E(S.names[S.board.turn])}按「${t}」</small>`;
function billPop(B, x) {
  const b = B.bill,
    me = B.cash[0] >= b.v;
  if (b.s < 2)
    return x(
      `<small>${C[B.pos[B.turn]][0]}</small>${sv(IC.奶茶)}<b class="d">搶埋單！</b>${b.won ? `<p>${E(S.names[B.turn])}先贏走獎池 ${f(b.won)}</p>` : ''}<strong class="num">張單 ${f(b.v)} 元</strong><p>${b.s ? '快手撳！搶贏嗰個埋單，兼抽一份回禮。' : '伙記行緊過嚟，準備…'}</p><button class="go bl${b.s}" data-a="billme" ${b.s && me ? '' : 'disabled'}>${me ? '我嚟畀！' : '現金唔夠'}</button>${b.no?.[0] ? '<small class="wt">你讓咗，等其他人…</small>' : b.s ? '<button data-a="billno">今次讓畀你哋</button>' : ''}`,
      'bill',
    );
  if (b.w < 0) return x(`${sv(IC.奶茶)}<b class="d">冇人搶</b><p>今餐茶餐廳請客，多謝晒！</p>${goOr('billok', '好')}`, 'bill');
  const [t, d, e] = GIFT[b.g];
  return x(
    `${tkn(b.w, 'big')}<b class="d">${b.w ? E(S.names[b.w]) : '你'}搶贏咗！</b><p>「${BILLSAY[b.t]}」</p><strong class="num">埋單 −${f(b.v)}</strong><div class="gf">${sv(IC[e.item ? '風車' : '利是'])}<span><b>${t}${e.m ? ` +${e.m}` : ''}</b><br>${d}${b.it >= 0 ? `：${IT[b.it][0]}` : e.item ? '，但道具滿咗，改收 100' : ''}</span></div>${goOr('billok', '好')}`,
    'bill',
  );
}
function pop(B) {
  const i = B.turn,
    x = (h, c = '') => `<div class="crd ${c}" role="dialog">${h}</div>`;
  if (B.ph === 'deal')
    return x(
      `<b class="d">${B.deal ? '開局派舖' : '準備開局'}</b>${dayBar(B.day)}<div class="dl">${S.names
        .map(
          (n, j) =>
            `<div>${tkn(j)}<b>${E(n)}${zchip(j)}</b>${B.zoo ? `<small>${ZOO[B.zoo[j]][2]}${benming(j) ? '。本命年收 100 同風車' : ''}</small>` : ''}${mine(
              j,
            )
              .map((c) => `<span style="--g:${GC[C[c][3]]}">${sv(IC[C[c][4]])}${C[c][0]}<small>${C[c][2]}</small></span>`)
              .join('')}</div>`,
        )
        .join('')}</div>${goOr('news', '開始擲骰')}`,
      'deal',
    );
  if (B.ph === 'news') {
    const [t, d, , k] = NEWS[B.news];
    return x(
      `<small>第 ${B.round} 輪　全城大事</small><b class="d">${t}</b>${sv(IC[k])}<p>${d}</p>${((h) => (h ? `<strong class="fyi">你：${h}</strong>` : ''))((B.hist || [])[0]?.d[0])}<div class="row" style="align-self:stretch"><button class="x" data-a="ev" data-i="0">看效果</button>${bdLead() ? '<button class="go x" data-a="news">知道</button>' : `<small class="wt x">等${E(S.names[i])}繼續</small>`}</div>`,
      'news',
    );
  }
  if (B.ph === 'card') {
    const [k] = B.card,
      [t, d, e0] = cardOf(B.card),
      e = e0.m > 0 && zo(i, '龍') ? { ...e0, m: e0.m + ZV.籤 } : e0;
    return x(
      `${sv(IC[k === 'c' ? '籤' : '利是'])}<b class="d">${t}</b><p>${d}</p>${e.m ? `<strong class="num">${sg(e.m)}</strong>` : ''}${i ? `<small>${E(S.names[i])}抽到</small>` : '<button class="go" data-a="card">好</button>'}`,
      k,
    );
  }
  if (B.ph === 'bill') return billPop(B, x);
  // 自己停在一格：詢問買舖、起樓，或說明付了什麼
  if (B.ph === 'buy' && !i && !BD.spec) {
    const c = B.pos[0],
      [n, k, , g, a] = C[c],
      pr = ask(c),
      own2 = g ? mine(0, g).length : mine(0).filter((q) => C[q][1] === 't').length,
      tot = g ? grp(g).length : 4;
    return x(
      `<i class="gb" style="background:${GC[g] || '#5a5560'}"></i>${sv(IC[a])}<b class="d">買下${n}？</b><strong class="num">${f(pr)} 元</strong><div class="fx"><span>空舖租金<b>${k === 'p' ? baseRent(c, 0) : 40}</b></span><span>${g ? '同色已有' : '交通已有'}<b>${own2}／${tot}</b></span><span>買後現金<b>${f(B.cash[0] - pr)}</b></span></div>${g && own2 ? `<p>買下後同色有 ${own2 + 1} 間，可以起樓。</p>` : ''}<button class="go" data-a="buy">買下</button><button data-a="pass">不買，公開拍賣</button>`,
      'ask',
    );
  }
  if (B.ph === 'land' && !i && !BD.spec) {
    const L = B.land,
      c = L.c,
      [n, k, , g, a] = C[c],
      o = own(c),
      me = o && o[0] === 0,
      cb = me && canBuild(0, c),
      bc = me && g ? bcost(c) : 0,
      l = me ? o[1] : 0;
    if (cb)
      return x(
        `<i class="gb" style="background:${GC[g]}"></i>${l ? HOUSE(l) : sv(IC[a])}<b class="d">在${n}起樓？</b><strong class="num">${f(bc)} 元</strong><div class="fx"><span>現在<b>${LV[l]}</b></span><span>起完<b>${LV[l + 1]}</b></span><span>租金<b>${baseRent(c, l)}→${baseRent(c, l + 1)}</b></span></div><button class="go" data-a="landb" ${B.cash[0] < bc ? 'disabled' : ''}>${B.cash[0] < bc ? '現金不夠' : '起樓'}</button><button data-a="landok">今次不起</button>`,
        'ask',
      );
    return x(
      `${g ? `<i class="gb" style="background:${GC[g]}"></i>` : ''}${sv(IC[a])}<b class="d">${o && !me ? E(S.names[o[0]]) + '的' : me ? '你的' : ''}${n}</b>${L.d ? `<strong class="num">${sg(L.d)}</strong>` : ''}<p>${E(L.t) || (me ? (o[2] ? '這間舖按揭中，贖回後才可以收租。' : l > 3 ? '已經是大酒樓，坐定定收租。' : g ? '同色有兩間就可以起樓，而且要平均起。' : '擁有越多交通，租金越高。') : '')}</p><button class="go" data-a="landok">知道</button>`,
      'ask',
    );
  }
  if (B.ph === 'auc') {
    const A = B.auc;
    return x(
      `<small>公開拍賣，原價 ${C[A.c][2]}</small>${sv(IC[C[A.c][4]])}<b class="d">${C[A.c][0]}</b><strong class="num">${f(A.v)}</strong><p>${A.by < 0 ? '底價，未有人出價' : `${E(S.names[A.by])}出價最高`}</p>${
        RB() && A.by === 0
          ? '<small class="wt">你出價最高，等其他人…</small>'
          : RB() && A.out[0]
            ? '<small class="wt">你放棄了，等其他人…</small>'
            : `<div class="row">${[10, 50, 100].map((v) => `<button class="x" data-a="bid" data-i="${v}" ${B.cash[0] < A.v + v ? 'disabled' : ''}>+${v}</button>`).join('')}</div><button data-a="nobid">放棄</button>`
      }`,
    );
  }
  if (B.ph === 'offer') {
    const o = B.offer,
      L = (a) => a.map((c) => `<span class="pt"><i style="background:${GC[C[c][3]] || '#5a5560'}"></i>${C[c][0]}</span>`).join(''),
      pays = (v) => (v > 0 ? `<span class="pt"><b>${f(v)} 元</b></span>` : ''),
      none = '<small>沒有</small>';
    const deal = `<div class="dealx"><div><small>${o.i ? E(S.names[o.i]) : '你'}給出</small>${L(o.g) + pays(o.v) || none}</div><div><small>${o.j ? E(S.names[o.j]) : '你'}給出</small>${L(o.t) + pays(-o.v) || none}</div></div>`;
    if (o.j) return x(`<b class="d">等${E(S.names[o.j])}決定</b>${deal}${o.i ? '' : '<button data-a="offerx">取消交易</button>'}`, 'ask');
    const poor = B.cash[0] < -o.v;
    return x(
      `${tkn(o.i, 'big')}<b class="d">${E(S.names[o.i])}想和你交易</b>${deal}<p>${poor ? '你的現金不夠。' : '想清楚：對方可能因此集齊同色起樓。'}</p><div class="row"><button class="go x" data-a="offer" data-i="1" ${poor ? 'disabled' : ''}>成交</button><button class="x" data-a="offer" data-i="">拒絕</button></div>`,
      'ask',
    );
  }
  return '';
}
// 馬場和娛樂場：等其他人下注
const betWait = (c, t) =>
  `<div class="wait lite">${S.names.map((n, j) => `<span class="${c.rd[j] ? 'ok' : ''}">${tkn(j)}${E(n)}<b>${c.rd[j] ? '好了' : bdLive(j) ? '諗緊' : '離線'}</b></span>`).join('')}</div>${bdLead() ? `<button class="go" data-a="cgo">不等了，${t}</button>` : '<p class="sm">齊人就會自動開始。</p>'}`;
const DOING = { roll: '準備擲骰', buy: '考慮買唔買', land: '睇緊呢格', shop: '揀緊道具' };
function dock(B) {
  const me = B.turn === 0,
    i = B.turn,
    p = B.pos[i];
  if (B.ph === 'cas' || B.ph === 'cas2') {
    const c = B.cas;
    return `<b>娛樂場：全部人玩一局魚蝦蟹</b>${
      c.r
        ? `${cubes(c.r, 'fish', 'up')}<div class="late l2s">${wins(c)}${goOr('ccont', '繼續')}</div>`
        : c.rd?.[0]
          ? betWait(c, '開骰')
          : `<div class="g6">${FACE.map((x, j) => `<button data-a="cface" data-i="${j}" aria-pressed="${c.f === j}">${ic(j)}<small>${x}</small></button>`).join('')}</div>${stake(c)}<button class="go" data-a="croll" ${badBet(c) ? 'disabled' : ''}>${RB() ? (c.f < 0 ? '這局不下注' : '下注') : c.f < 0 ? '不下注，直接開骰' : '開骰'}</button>`
    }`;
  }
  if (B.ph === 'race' || B.ph === 'race2') {
    const c = B.race;
    return `<b>馬場：揀一隻馬，跑第一 1 賠 3</b><div class="trk">${HORSE.map(([n, col], j) => `<button data-a="cface" data-i="${j}" aria-pressed="${c.f === j}" ${c.r ? 'disabled' : ''}><span>${n}${c.o.map((h, q) => (h === j ? `<i style="background:${COL[q]}">${E([...S.names[q]][0])}</i>` : '')).join('')}</span><em><u class="${c.r ? 'run' : ''}" style="--e:${c.r ? [100, 86, 74, 60][c.r.indexOf(j)] : 0}%;--s:${c.r ? 1.7 + c.r.indexOf(j) * 0.12 : 0}s;background:${col}">${sv(IC.馬)}</u></em></button>`).join('')}</div>${c.r ? `<div class="late"><p><b>${HORSE[c.r[0]][0]}</b>跑第一！</p>${wins(c)}${goOr('ccont', '繼續')}</div>` : c.rd?.[0] ? betWait(c, '起步') : `${stake(c)}<button class="go" data-a="croll" ${badBet(c) ? 'disabled' : ''}>${RB() ? (c.f < 0 ? '這局不下注' : '下注') : c.f < 0 ? '不下注，直接起步' : '起步'}</button>`}`;
  }
  if (['deal', 'news', 'card', 'auc', 'offer', 'bill'].includes(B.ph) || (['buy', 'land'].includes(B.ph) && me))
    return '<p class="sm">看看棋盤上的通知。</p>';
  if (!me)
    return `<div class="row">${tkn(i)}<b class="x">${E(S.names[i])}${RB() ? (bdLive(i) ? DOING[B.ph] || '行動中' : '離線') : '行動中'}…</b></div>`;
  if (B.ph === 'shop')
    return `<b>年宵花市，選一件道具</b><div class="shop">${IT.map(([n, a, , t], k) => `<button data-a="shop" data-i="${k}" ${B.cash[0] < shopv(k) ? 'disabled' : ''}>${sv(IC[a])}<span><b>${n} ${shopv(k)} 元</b><small>${t}</small></span></button>`).join('')}</div><button data-a="shop" data-i="-1">不買</button>`;
  const back = '<button data-a="unsub">返回</button>';
  if (B.sub === 'remote')
    return `<b>要走多少步？</b><div class="g6">${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => `<button data-a="remote" data-i="${n}">${n}</button>`).join('')}${back}</div>`;
  if (B.sub === 'place') return `<div class="row"><b class="x">點棋盤一格放掘路牌</b>${back}</div>`;
  if (B.sub === 'man') {
    const m = mine(0).sort((a, b) => a - b);
    return `<div class="row"><b class="x">我的舖位，現金 ${f(B.cash[0])}</b>${back}</div>${
      m.length
        ? m
            .map((c) => {
              const o = own(c);
              return `<div class="ml"><i style="background:${GC[C[c][3]] || '#5a5560'}"></i><span class="x"><b>${C[c][0]}</b><br><small>${C[c][1] === 't' ? '交通' : LV[o[1]]}${o[2] ? '，按揭中' : `，租 ${rent(c)}`}</small></span>${canBuild(0, c) ? `<button class="gd" data-a="build" data-i="${c}" ${B.cash[0] < bcost(c) ? 'disabled' : ''}>起樓 ${bcost(c)}</button>` : ''}${o[1] ? `<button data-a="sellh" data-i="${c}">拆賣 ${C[c][2] / 4}</button>` : o[2] ? `<button data-a="redeem" data-i="${c}" ${B.cash[0] < R10(C[c][2] * 0.55) ? 'disabled' : ''}>贖回 ${R10(C[c][2] * 0.55)}</button>` : canMort(0, c) ? `<button data-a="mort" data-i="${c}">按揭 ${C[c][2] / 2}</button>` : ''}</div>`;
            })
            .join('')
        : '<p>你還沒有舖位。</p>'
    }<small>同色有兩間就可以起樓，要平均起，每間差距不可多過一層。</small>`;
  }
  if (B.sub === 'trade') {
    const T = B.tr;
    return `<div class="row"><b class="x">和誰交易？</b>${back}</div><div class="row wrap">${S.names.map((n, j) => (j ? `<button data-a="tj" data-i="${j}" aria-pressed="${T.j === j}">${tkn(j)}${E(n)}</button>` : '')).join('')}</div><b>我給出</b><div class="row wrap">${
      mine(0)
        .map((c) => tag(c, T.g.includes(c), 'tg'))
        .join('') || '<small>沒有舖位</small>'
    }</div><b>${E(S.names[T.j])}給我</b><div class="row wrap">${
      mine(T.j)
        .map((c) => tag(c, T.t.includes(c), 'tt'))
        .join('') || '<small>沒有舖位</small>'
    }</div>
<div class="row"><button data-a="tc" data-i="-50" aria-label="少補 50">−50</button><b class="x" style="text-align:center">${T.v ? `${T.v > 0 ? '我補' : '對方補'} ${f(T.v)}` : '不補錢'}</b><button data-a="tc" data-i="50" aria-label="多補 50">+50</button></div>${B.msg ? `<p role="status"><b>${E(B.msg)}</b></p>` : ''}<button class="go" data-a="deal" ${T.g.length + T.t.length ? '' : 'disabled'}>提出交易</button>`;
  }
  const it = B.items[0];
  return `${it.length ? `<div class="row wrap">${it.map((k, z) => `<button class="itm" data-a="item" data-i="${k}" ${k < 2 || (k === 2 && B.jail[0]) ? 'disabled' : ''}>${sv(IC[IT[k][1]])}${IT[k][0]}</button>`).join('')}</div>` : ''}${B.msg ? `<p role="status"><b>${E(B.msg)}</b></p>` : ''}<div class="row"><button class="x" data-a="man">起樓／按揭</button><button class="x" data-a="trade">交易</button></div>${B.jail[0] ? `<div class="row"><button class="x" data-a="bail" ${B.cash[0] < 100 ? 'disabled' : ''}>付 100 離開</button>${B.free[0] ? '<button class="x" data-a="usefree">用保釋紙</button>' : ''}</div>` : ''}<button class="go" data-a="broll">${B.jail[0] ? '擲孖寶離開差館' : B.dbl ? '孖寶，再擲一次' : '擲骰'}</button>`;
}
function pick(B) {
  return `${head('行大運')}<section class="hero">${HERO}</section><section class="card"><h2>選你的頭像做棋子</h2>${avPick(0, S.av[0])}
<h2>玩多少輪？</h2><div class="row" style="margin-bottom:12px">${[10, 15, 25].map((n) => `<button class="x" data-a="max" data-i="${n}" aria-pressed="${B.max === n}">${n} 輪</button>`).join('')}</div><label class="row mix" style="margin-bottom:12px"><input type="checkbox" id="deal" ${B.deal ? 'checked' : ''}><span>開局每人派兩間舖，節奏快些</span></label>${zooPick()}${eggForm()}<button class="go" data-a="bstart">開始</button><p class="sm" style="margin:12px 0 0">買舖、起樓、拍賣、交易，每輪還有全城大事。遊戲入面的錢是虛擬的，不計入結算。</p></section>`;
}
// 局勢：排名、全部舖位、剛才發生的事
const lvl = (c) => {
  const [, l, m] = own(c);
  return `${l > 3 ? '<u class="ho">大酒樓</u>' : l ? `<u>${'<i></i>'.repeat(l)}</u>` : ''}${m ? '<small>按揭</small>' : ''}`;
};
function info(B, rank) {
  const t = B.tab || 'rank',
    mx = Math.max(1, ...rank.map((x) => x[1])),
    T = [
      ['rank', '資產排名'],
      ['shops', '全部舖位'],
      ['log', '剛才發生'],
    ];
  return `<section class="card"><div class="tabs">${T.map(([k, n]) => `<button data-a="tab" data-i="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</div>
${
  t === 'rank'
    ? rank
        .map(([i, w], q) => {
          const m = mine(i),
            h = m.reduce((a, c) => a + own(c)[1] * C[c][2] * 0.5, 0),
            p = m.reduce((a, c) => a + C[c][2] * (own(c)[2] ? 0.5 : 1), 0),
            W = (x) => Math.max(0, (x / mx) * 100).toFixed(1);
          return `<div class="rr"><i class="rk r${q}">${q + 1}</i>${tkn(i)}<div class="x"><div class="row"><b class="x">${E(S.names[i])}</b><b class="num" style="font-size:22px">${f(w)}</b></div><div class="bar"><i style="width:${W(B.cash[i])}%;background:#e0b43c"></i><i style="width:${W(p)}%;background:#1f58b5"></i><i style="width:${W(h)}%;background:#c9302b"></i></div><small>現金 ${f(B.cash[i])}、${m.length} 間舖 ${f(p)}、樓 ${f(h)}${B.broke[i] ? `、破產扣 ${500 * B.broke[i]}` : ''}</small></div></div>`;
        })
        .join('')
    : t === 'shops'
      ? [...'ABCDEFGH', '']
          .map(
            (g) =>
              `<div class="gr"><i style="background:${GC[g] || '#5a5560'}"></i><div>${C.map((x, c) => c)
                .filter((c) => (g ? C[c][3] === g : C[c][1] === 't'))
                .map((c) => {
                  const o = own(c);
                  return `<button data-a="cell" data-i="${c}" style="${o ? `border-color:${COL[o[0]]}` : ''}" class="${o ? '' : 'un'}"><span class="x"><b>${C[c][0]}</b><small>${o ? E(S.names[o[0]]) + '，租 ' + rent(c) : '未售，' + price(c)}</small></span>${o ? lvl(c) + tkn(o[0]) : ''}</button>`;
                })
                .join('')}</div></div>`,
          )
          .join('')
      : `${(B.hist || []).length ? `<h3>全城大事，點開看效果</h3><div class="evs">${B.hist.map((h, k) => `<button data-a="ev" data-i="${k}">${sv(IC[NEWS[h.n][3]])}<span><small>第 ${h.r} 輪</small>${NEWS[h.n][0]}</span></button>`).join('')}</div><h3>經過</h3>` : ''}<ul class="logs">${B.logs.map((x) => `<li>${E(x)}</li>`).join('')}</ul>`
}</section>`;
}
// 地圖標籤：全圖時每間有主的舖直接寫出舖名、主人顏色和樓層
const label = (c, B) => {
  const [x, y] = ctr(c),
    s = (c / 10) | 0,
    [o, l, m] = own(c),
    n = C[c][0],
    v = s % 2;
  return `<i class="lb ${v ? 'lh' : 'lv'} l${s} ${n.length > 3 ? 'n4' : ''} ${l ? 'bl' : ''} ${B.who >= 0 ? (B.who === o ? 'sel' : 'dim') : ''} ${(B.fl || []).includes(c) ? 'new' : ''}" style="left:${x - (v ? 66 : 42)}px;top:${y - (v ? 42 : 66)}px;--o:${COL[o]}"><b>${n}</b>${l ? `<span class="hb">${HOUSE(l)}<u class="${l > 3 ? 'top' : ''}">${lvTag(l)}</u></span>` : ''}${m ? '<s>按揭</s>' : ''}</i>`;
};
// 全城大事詳情
const off = (fn, c) => {
  const B = S.board,
    x = B.fx;
  B.fx = '';
  const r = fn(c);
  B.fx = x;
  return r;
};
const lasts = (x) => (['give', 'rain', 'rate', 'item', 'robin'].includes(x) ? '即時結算，只此一次' : '有效至本輪完結');
function evBody(k) {
  const B = S.board,
    h = (B.hist || [])[k] || { r: B.round, n: B.news, d: [] },
    [t, , x, ico] = NEWS[h.n],
    live = x === B.fx && h.r === B.round,
    rent3 = ['closed', 'gold', 'fire', 'food'].includes(x),
    pr = ['half', 'up'].includes(x);
  const cs = C.map((_, c) => c).filter(
    (c) =>
      'pt'.includes(C[c][1]) &&
      (x === 'fire' ? FIRE.includes(C[c][0]) : x === 'food' ? FOOD.includes(C[c][0]) : rent3 ? own(c) : pr ? !own(c) : 0),
  );
  const me =
    live && x !== 'one'
      ? rent3
        ? ((m) =>
            m.length ? `你有 ${m.length} 間受影響：${m.map((c) => C[c][0]).join('、')}。` : '你沒有舖位受影響，但停在別人的舖位時要留意。')(
            cs.filter((c) => own(c) && own(c)[0] === 0),
          )
        : pr
          ? `你有現金 ${f(B.cash[0])}，買得起 ${cs.filter((c) => price(c) <= B.cash[0]).length} 間未售的舖位。`
          : ''
      : '';
  return `<div class="row">${sv(IC[ico])}<div class="x"><small>第 ${h.r} 輪　全城大事</small><h2>${t}</h2><span class="lst">${live || (!rent3 && !pr && x !== 'one') ? lasts(x) : '已經完結'}</span></div></div><p>${EVT[x]}</p>${me ? `<p class="me">${me}</p>` : ''}
${h.d.some(Boolean) ? `<h3>各人結果</h3><ul class="evr">${S.names.map((n, j) => `<li>${tkn(j)}<b class="x">${E(n)}</b><span>${h.d[j]}</span></li>`).join('')}</ul>` : ''}
${
  cs.length && live
    ? `<h3>${pr ? '未售舖位的新價錢' : '受影響的舖位'}</h3><ul class="evr">${cs
        .map((c) => {
          const o = own(c),
            fn = pr ? price : rent;
          return `<li><button data-c="${c}">${o ? tkn(o[0]) : `<i class="sw" style="background:${GC[C[c][3]] || '#5a5560'}"></i>`}<b class="x">${C[c][0]}<small>${o ? E(S.names[o[0]]) + (o[2] ? '，按揭中' : '') : '未售'}</small></b><span>${o || pr ? `${pr ? '' : '租 '}<s>${off(fn, c)}</s> ${fn(c)}` : '租金 ×3'}</span></button></li>`;
        })
        .join('')}</ul>`
    : ''
}
<details><summary>全部 ${NEWS.length} 種大事</summary><ul class="evr all">${NEWS.map(([n, d, , i]) => `<li>${sv(IC[i])}<span class="x"><b>${n}</b><small>${d}</small></span></li>`).join('')}</ul></details><button class="go" data-x="1">關閉</button>`;
}
const evOpen = (k) => sheet(evBody(k), '全城大事詳情');
function sheet(h, name) {
  if (document.querySelector('dialog')) return;
  clearTimeout(tm);
  const e = document.createElement('dialog');
  e.id = 'evd';
  e.setAttribute('aria-label', name);
  e.innerHTML = h;
  document.body.append(e);
  e.addEventListener('close', () => {
    e.remove();
    if (!anim) upd();
  });
  e.addEventListener('click', (v) => {
    const c = v.target.closest('[data-c]');
    if (v.target === e || v.target.closest('[data-x]')) e.close();
    else if (c) {
      if (!anim && S.board.ph === 'roll') A.cell({ i: c.dataset.c });
      e.close();
    }
  });
  e.showModal();
}
addEventListener('hashchange', () => document.getElementById('evd')?.close());
// 彩蛋：地圖上藏了幾棟屋，每盤每棟可以拜年一次，全部拜訪過有團圓利是。地點和祝福由玩家自己填
const EGP = [
  [806, 268, '#5b6fa8'],
  [168, 612, '#b5654a'],
  [262, 650, '#4f8a7a'],
  [716, 268, '#8a5aa0'],
  [330, 268, '#a8823a'],
  [352, 575, '#3f7fa0'],
];
const EGG = () => S.eggs.map((e, k) => ({ ...e, k, c: EGP[k][2] })).filter((e) => e.n.trim());
const FLAT = (c) =>
  `<svg viewBox="0 0 60 80" aria-hidden="true"><path d="M8 8h44v72H8Z" fill="${c}"/><path d="M38 8h14v72H38Z" fill="#0003"/><path d="M5 4h50v6H5Z" fill="#f3e6cf"/><path d="M14 16h8v8h-8Zm12 0h8v8h-8Zm14 0h7v8h-7ZM14 30h8v8h-8Zm26 0h7v8h-7ZM14 44h8v8h-8Zm12 0h8v8h-8Z" fill="#ffe08a"/><path class="tw" d="M26 30h8v8h-8Zm14 14h7v8h-7Z" fill="#fff6c9"/><path d="M22 58h16v22H22Z" fill="#7d1216"/><path d="m30 60 6 6-6 6-6-6Z" fill="#e0b43c"/><path d="M17 58h4v18h-4Zm22 0h4v18h-4Z" fill="#e0392f"/></svg>`;
const eggs = () =>
  EGG()
    .map(
      ({ k, c }) =>
        `<button class="egg" data-a="egg" data-i="${k}" style="left:${EGP[k][0]}px;top:${EGP[k][1]}px" aria-label="一棟屋">${FLAT(c)}</button>`,
    )
    .join('');
function eggOpen(k) {
  const B = S.board,
    g = (B.egg ||= {}),
    L = EGG(),
    e = L.find((x) => x.k === k);
  if (!e) return;
  const n = E(e.n),
    first = !g[k];
  let all = 0;
  if (first) {
    g[k] = 1;
    B.cash[0] += 88;
    say(`${S.names[0]}去${e.n}拜年，得利是 88`);
    if (L.length > 1 && L.every((x) => g[x.k])) {
      all = 1;
      B.cash[0] += 188;
      say(`${S.names[0]}全部拜過年，團圓利是 188`);
    }
    keep();
  }
  const left = L.filter((x) => !g[x.k]).length;
  sheet(
    `<div class="eg ${all ? 'all3' : ''}">${all ? `<div class="cf">${'<i></i>'.repeat(24)}</div>` : ''}${all ? L.map((x) => FLAT(x.c)).join('') : FLAT(e.c)}<h2>${all ? '大團圓' : n + '拜年'}</h2><p>${all ? `${L.map((x) => E(x.n)).join('、')}都拜過年，一家人齊齊整整。` : first ? '一開門，全屋人已經坐好等你。' : '已經拜過年，入去坐低飲杯茶。'}</p>${first ? `${e.w.trim() ? `<p class="me">「${E(e.w)}」</p>` : ''}<strong class="num">利是 +88${all ? '<br>團圓利是 +188' : ''}</strong>` : ''}${left ? `<small>地圖上還有 ${left} 棟屋等你拜年</small>` : ''}</div><button class="go" data-x="1">${first ? '多謝' : '關閉'}</button>`,
    e.n + '拜年',
  );
}
const eggForm = () =>
  `<button class="egt" data-a="ego" aria-expanded="${!!S.ego}"><span class="x"><b>自訂彩蛋</b><br><small>地圖上藏了 ${EGG().length} 棟屋，地點和祝福可以自己寫</small></span><u>${S.ego ? '收起' : '修改'}</u></button>${S.ego ? `<div class="egf">${S.eggs.map((e, k) => `<div class="egr"><i>${FLAT(EGP[k][2])}</i><div class="x"><label for="en${k}">去哪裡拜年？</label><input id="en${k}" data-eg="${k}" data-f="n" maxlength="8" value="${E(e.n)}" placeholder="例如 外婆家"><label for="ew${k}">一句祝福</label><input id="ew${k}" data-eg="${k}" data-f="w" maxlength="24" value="${E(e.w)}" placeholder="例如 龍馬精神"></div><button data-a="egd" data-i="${k}" aria-label="刪除第 ${k + 1} 個彩蛋">刪除</button></div>`).join('')}${S.eggs.length < EGP.length ? '<button data-a="ega">加一個彩蛋</button>' : ''}<small>只存在這部裝置。填大概地區就可以，不用寫真實地址。</small></div>` : ''}`;
const chipsOf = (i) =>
  mine(i)
    .sort((a, b) => (C[a][3] || 'Z').localeCompare(C[b][3] || 'Z') || a - b)
    .map((c) => {
      const [, l, m] = own(c);
      return `<i style="--g:${GC[C[c][3]] || '#6b6672'}" class="${m ? 'mo' : ''}">${C[c][0]}${m ? '<u>押</u>' : l ? `<u>${l > 3 ? '酒<s>樓</s>' : l + '<s>層</s>'}</u>` : ''}</i>`;
    })
    .join('') + (mine(i).length > 4 ? `<em>＋${mine(i).length - 4} 間</em>` : '');
function folio(i, B, rank) {
  const m = mine(i).sort((a, b) => (C[a][3] || 'Z').localeCompare(C[b][3] || 'Z')),
    h = m.reduce((a, c) => a + own(c)[1] * C[c][2] * 0.5, 0);
  return `<div class="row">${tkn(i)}<div class="x"><b style="font-size:20px">${E(S.names[i])}的物業</b><br><small>第 ${rank.findIndex((x) => x[0] === i) + 1} 名，現金 ${f(B.cash[i])}，樓值 ${f(h)}</small></div><button data-a="who" data-i="${i}">關閉</button></div>
${
  m.length
    ? `<div class="fo">${m
        .map((c) => {
          const [, l, mo] = own(c),
            g = C[c][3];
          return `<button data-a="cell" data-i="${c}" style="--g:${GC[g] || '#5a5560'}"><b>${C[c][0]}</b><span class="pi">${l ? HOUSE(l) : sv(IC[C[c][4]])}</span><strong>${mo ? '按揭中' : C[c][1] === 't' ? '交通' : LV[l]}</strong><small>租 ${rent(c)}</small>${g ? `<small>同色 ${mine(i, g).length}／${grp(g).length}</small>` : ''}</button>`;
        })
        .join('')}</div>`
    : '<p>還沒有物業。</p>'
}${B.items[i].length || B.free[i] ? `<small>道具：${[...B.items[i].map((k) => IT[k][0]), ...Array(B.free[i]).fill('保釋紙')].join('、')}</small>` : ''}`;
}
// 只有個別舖位受影響時才在格旁標 ×3；影響全部舖位的大事寫在地圖中間一次
const mark = (c) => {
  const n = C[c][0],
    x = S.board.fx;
  return (x === 'fire' && FIRE.includes(n)) || (x === 'food' && FOOD.includes(n)) ? '×3' : '';
};
function boardView() {
  let B = S.board;
  if (B && B.who >= 0 && ((!B.turn && ['buy', 'shop', 'land'].includes(B.ph)) || /^(cas|race)/.test(B.ph))) B.who = -1;
  if (!B || B.v !== 3) B = S.board = newBoard();
  if (B.ph === 'pick') return pick(B);
  const over = B.ph === 'over',
    rank = S.names.map((_, i) => [i, worth(i)]).sort((a, b) => b[1] - a[1]),
    top = (a) => a.indexOf(Math.max(...a));
  return `${head('行大運')}<div class="ply">${S.names
    .map((n, i) => {
      const q = rank.findIndex((x) => x[0] === i);
      return `<button data-a="who" data-i="${i}" aria-pressed="${B.who === i}" style="--o:${COL[i]}" class="${i === B.turn && !over ? 'on' : ''}" aria-label="${E(n)}，第 ${q + 1} 名，總資產 ${f(worth(i))}，現金 ${f(B.cash[i])}"><i class="rk r${q}">${q + 1}</i>${tkn(i)}<span class="x"><span class="zn">${E(n)}${zchip(i)}</span>${bdLive(i) ? '' : '<i class="offl">離線</i>'}<b class="num">${f(worth(i))}</b></span><span class="cs"><small>現金 <span class="num">${f(B.cash[i])}</span>　在<b class="at" id="at${i}">${B.jail[i] ? '差館內' : C[B.pos[i]][0]}</b></small>${chipsOf(i)}</span></button>`;
    })
    .join('')}</div>
${B.news >= 0 && !over && !(B.who >= 0) ? `<button class="ev" data-a="ev" data-i="0">${sv(IC[NEWS[B.news][3]])}<span class="x"><b>今輪大事：${NEWS[B.news][0]}</b><br>${NEWS[B.news][1]}</span><u>看效果</u></button>` : ''}<div class="cam ${B.who >= 0 ? 'whom' : ''}" id="cam"><div class="world ${zoom ? 'ov' : ''}" id="wd"><div class="flat">${C.map(
    ([n, k, v, g, a], c) => {
      const o = own(c),
        s = c % 10 ? 'tblr'[[0, 3, 1, 2][(c / 10) | 0]] : 'z';
      return `<button class="sq ${k} e-${s} ${o ? 'ow' : ''} ${o && o[1] ? 'bt' : ''} ${B.who >= 0 && !(o && o[0] === B.who) ? 'dim' : ''}" data-a="cell" data-i="${c}" style="${box(c)};--g:${GC[g] || 'transparent'};${o ? `--o:${COL[o[0]]}` : ''}" aria-label="${n}${v ? `，${o ? `${E(S.names[o[0]])}擁有，租金 ${rent(c)}` : `${v} 元`}` : ''}"><span class="in">${o && o[1] ? HOUSE(o[1]) : sv(IC[a])}<b>${n.length > 5 ? n.slice(0, 3) + '<br>' + n.slice(3) : n}</b>${v ? `<small class="${'pt'.includes(k) && (o ? off(rent, c) !== rent(c) : off(price, c) !== price(c)) ? 'chg' : ''}">${o ? (o[2] ? '按揭中' : '租 ' + rent(c)) : k === 'x' ? '付 ' + v : price(c)}</small>` : k === 'y' ? `<small>獎池 ${f(B.pot)}</small>` : ''}</span>${o ? `<em>${E(S.names[o[0]])}</em>${o[1] ? `<strong class="${o[1] > 3 ? 'top' : ''}">${o[1] > 3 ? '大酒樓' : o[1] + ' 層樓'}</strong>` : ''}` : ''}${mark(c) ? `<q>${mark(c)}</q>` : ''}</button>`;
    },
  ).join(
    '',
  )}<div class="mid3">${MID}<span class="d ttl3">行大運</span>${BAN[B.fx] && !over ? `<span class="ban">${BAN[B.fx]}</span>` : ''}<span class="pile p1">${sv(IC.籤)}求籤</span><span class="pile p2">${sv(IC.利是)}利是</span></div>${eggs()}</div>
${Object.keys(B.own)
  .map((c) => label(+c, B))
  .join(
    '',
  )}${B.block >= 0 ? `<i class="pc blk3" style="left:${ctr(B.block)[0]}px;top:${ctr(B.block)[1] + 20}px">${sv(IC.掘路, '掘路')}</i>` : ''}
<i class="here" id="here" style="${box(B.pos[0])}"></i>${S.names.map((_, i) => `<i id="tk${i}" class="pc pw ${i === B.turn && !over ? 'on' : ''}" style="${spot(i)}">${tkn(i)}${i ? '' : '<b class="you">你</b>'}</i>`).join('')}</div>
<button class="zm" data-a="zoom" aria-pressed="${!!zoom}">${zoom ? '近看' : '全圖'}</button><div class="zb"><button data-a="zin" aria-label="放大">＋</button><button data-a="zout" aria-label="縮小">－</button><button class="fm" data-a="findme">找我</button></div><div class="dice" id="bd">${dies(B.d)}</div><div class="toast ${B.toast ? 'hot' : ''}" role="status"><b class="rn">第 ${B.round}／${B.max} 輪</b>${E(B.toast || B.logs[0])}</div>${B.toast && B.foc >= 0 && own(B.foc) && !pop(B) ? `<div class="bb" role="status">${HOUSE(own(B.foc)[1] || 1)}<span>${E(B.toast)}</span></div>` : ''}${pop(B)}</div>
${
  over
    ? `<section class="card"><h2>${E(S.names[rank[0][0]])}行大運！</h2><div class="ttl">${[
        ['本日財神', rank[0][0], `總資產 ${f(rank[0][1])}`],
        ['包租公包租婆', top(B.earn), `收租 ${f(Math.max(...B.earn))}`],
        ['過路提款機', top(B.paid), `付租 ${f(Math.max(...B.paid))}`],
        ['最大慈善家', rank[rank.length - 1][0], '總資產最低'],
      ]
        .map(([t, i, d]) => `<div>${tkn(i, 'big')}<b>${t}</b><span>${E(S.names[i])}</span><small>${d}</small></div>`)
        .join('')}</div><button class="go" data-a="again">再玩一盤</button></section>`
    : B.who >= 0
      ? `<div class="dock dockb">${folio(B.who, B, rank)}${!B.turn && B.ph === 'roll' ? '<button class="go" data-a="broll">擲骰</button>' : ''}</div>`
      : B.view >= 0 && B.ph !== 'buy'
        ? `<div class="dock dockb">${deed(B.view)}<button data-a="cell" data-i="${B.view}">關閉</button></div>`
        : `<div class="dock dockb">${dock(B)}</div>`
}
${info(B, rank)}<p class="foot"><a class="b ghost" href="#rules">看規則</a> <button class="ghost" data-a="again">重新開始</button></p>`;
}
