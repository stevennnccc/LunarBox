// 藏彩蛋：開局前藏、有人停低就打開、完場揭曉。規則在 js/egg-rules.js，範本在 data/eggs.js
const EGFX = {
  lai: ['派利是', '搵到嘅人收 88', '利是'],
  fire: ['全場煙花', '人人都收 38', '煙花'],
  card: ['抽利是卡', '搵到嘅人抽一份好彩', '籤'],
};
const EGART = ['利是', '屋', '蛋糕', '心', '麻將', '桃', '風車', '奶茶', '煲', '葡撻', '熊貓', '波鞋'];
const egIc = (a) => sv(Object.prototype.hasOwnProperty.call(IC, a) ? IC[a] : IC.彩蛋);
// 人員編號：房間用真的編號，單人試玩用座位加一
const egId = (B, i) => (B.ids ? bdPid(i) : i + 1);
const egMe = (i) => !i && !BD.spec;
const egSeat = (B, id) => S.names.findIndex((_, i) => egId(B, i) === id);
const egWho = (B, id) => {
  if (!id) return '新年彩蛋';
  if (RB()) return id === NET.me ? '你' : E(RoomRules.person(NET.room, id)?.name || '已離開');
  return egMe(egSeat(B, id)) ? '你' : E(S.names[egSeat(B, id)]);
};
// 已揭開的彩蛋和總數。房間由伺服器告訴我們，單人試玩看自己的棋局
const egOpen = (B) =>
  RB()
    ? { L: NET.eggs?.open || [], n: NET.eggs?.all || 0 }
    : { L: (B.eggs || []).filter((x) => x.f || B.ph === 'over'), n: B.eggs?.length || 0 };

/* ---------- 遊戲中 ---------- */
// 開局：帶入自己藏的，不夠就由系統補。局數愈長補得愈多
function eggStart() {
  const B = S.board,
    sys = EGG0.filter((t) => t.n === EGG0[0]?.n);
  B.eggs = S.eggs.map((x) => ({ ...x, by: 1, f: 0 }));
  EggRules.fill(B.eggs, EggRules.many(B.max), sys, R, B.big);
}
// 有人停在一格。單人試玩時，自己藏的自己也可以找到，方便試效果
function eggAt(i, c) {
  const B = S.board,
    x = B.eggs && EggRules.find(B.eggs, c, egId(B, i), R, 1);
  if (!x) return;
  B.egg = x;
  note('，搵到一個彩蛋');
}
// 抽利是卡只會抽到有着數的
const egCard = (x) => {
  const L = LAIS.filter(([, , e]) => (e.m > 0 && !e.broom) || e.item || e.free);
  return L.length ? L[(x.r || 0) % L.length] : ['利是', '收到一封利是', { m: 88 }];
};
function eggOk() {
  const B = S.board,
    x = B?.egg;
  if (!x) return;
  const i = Math.max(0, egSeat(B, x.f));
  B.egg = null;
  if (x.e === 'lai') B.cash[i] += 88;
  else if (x.e === 'fire') seatsIn().forEach((j) => (B.cash[j] += 38));
  else {
    const e = egCard(x)[2];
    if (e.m) B.cash[i] += e.m;
    if (e.free) B.free[i]++;
    if (e.item) {
      if (!itGet(i, x.r % IT.length)) B.cash[i] += RULE.card;
    }
  }
}
// 電腦玩家找到的，過一會自動收起
function eggRun() {
  const B = S.board,
    x = B.egg;
  if (cur() !== 'board' || !egSeat(B, x.f) || document.querySelector('dialog')) return;
  tm = setTimeout(() => {
    if (S.board !== B || B.egg !== x || document.querySelector('dialog')) return;
    eggOk();
    upd();
  }, 4200);
}
// 蛋殼裂開，圖案彈出來，再見到祝福和驚喜
let egLast = '',
  egTime = 0;
function egShow(x, who, by, still) {
  const [t, d, e] = x.e === 'card' ? egCard(x) : [];
  return `<div class="egx ${still ? 'still' : ''}"><div class="shell" aria-hidden="true"><i>${egIc('彩蛋')}</i><i>${egIc('彩蛋')}</i><span>${egIc(x.a)}</span></div><b class="d">${who}搵到彩蛋！</b><div class="egin"><p class="egw">「${E(x.w)}」</p><small>${by}${by === '新年彩蛋' ? '' : '藏喺'}${by === '新年彩蛋' ? '，' : ''}${C[x.c][0]}</small><div class="gf">${egIc(e?.item ? '風車' : EGFX[x.e][2])}<span><b>${x.e === 'lai' ? '利是 +88' : x.e === 'fire' ? '全場煙花，人人 +38' : `${t}${e.m ? ` +${e.m}` : ''}`}</b>${x.e === 'card' ? `<br>${d}` : ''}</span></div></div></div>`;
}
const eggPop = (B, x) => {
  const g = B.egg,
    me = egMe(egSeat(B, g.f));
  return x(
    egShow(g, egWho(B, g.f), egWho(B, g.by), egLast === g.id && Date.now() - egTime > 2500) +
      (me ? '<button class="go" data-a="eggok">多謝！</button>' : ''),
    'eggc',
  );
};
// 每次重畫後：新的彩蛋才播聲和放煙花
function eggFx() {
  // 正在藏的時候，其他人開了局：寫好的留給下一盤，然後入局
  if (ED?.el.open && BD.on && S.board?.ids) {
    ED.look = 0;
    EGD.ok();
    if (ED?.el.open) ED.el.close();
  }
  const g = onBoard() && S.board.egg;
  if (!g || g.id === egLast) return;
  egLast = g.id;
  egTime = Date.now();
  egBang(g.e);
}
// 編輯頁預覽用：直接顯示打開後的樣子，不播聲
const eggStill = (id) => {
  egLast = id;
  egTime = 0;
};
function egBang(e) {
  snd('card');
  setTimeout(() => snd(e === 'fire' ? 'party' : 'lucky'), 900);
  if (e === 'fire') setTimeout(fireworks, 900);
}
// 全場煙花：蓋在畫面最上，不擋按鈕，三秒後自己消失
function fireworks() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches || document.querySelector('.fwk')) return;
  const c = document.createElement('canvas'),
    g = c.getContext('2d'),
    q = Math.min(2, devicePixelRatio),
    w = innerWidth,
    h = innerHeight,
    dots = [],
    col = ['#ffd95e', '#ff6b5e', '#fff', '#7fe0b0', '#ff9fc4', '#8fd0ff'];
  c.className = 'fwk';
  c.width = w * q;
  c.height = h * q;
  g.scale(q, q);
  (document.querySelector('dialog[open]') || document.body).append(c);
  const t0 = performance.now();
  let n = 0,
    last = t0;
  const tick = (t) => {
    const s = t - t0,
      k = Math.min(3, (t - last) / 16.7);
    last = t;
    while (n < 9 && s > n * 260) {
      const x = w * (0.15 + 0.7 * Math.random()),
        y = h * (0.12 + 0.4 * Math.random()),
        a = col[n++ % col.length],
        v = 2.4 + Math.random() * 2;
      for (let i = 0; i < 44; i++) {
        const r = (i / 44) * 2 * Math.PI,
          u = v * (0.55 + 0.5 * Math.random());
        dots.push({ x, y, dx: Math.cos(r) * u, dy: Math.sin(r) * u, a, l: 1 });
      }
    }
    // 不完全擦走上一格，留下尾巴
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = s > 2900 ? 0.4 : 0.16;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    for (const d of dots) {
      if (d.l <= 0) continue;
      d.x += d.dx * k;
      d.y += d.dy * k;
      d.dy += 0.045 * k;
      d.dx *= 0.985 ** k;
      d.l -= 0.018 * k;
      g.globalAlpha = Math.max(0, d.l);
      g.fillStyle = d.a;
      g.beginPath();
      g.arc(d.x, d.y, 1.9, 0, 7);
      g.fill();
    }
    if (s < 3400 && c.isConnected) requestAnimationFrame(tick);
    else c.remove();
  };
  requestAnimationFrame(tick);
}
// 地圖中間：找到幾個，一按就看到是誰藏的
const eggCount = (B) =>
  egOpen(B).n
    ? `<button class="egn" data-a="eggs">${egIc('彩蛋')}<b>彩蛋 ${egOpen(B).L.filter((x) => x.f).length}／${egOpen(B).n}</b></button>`
    : '';
const egRow = (B, x) =>
  `<li>${egIc(x.a)}<span class="x"><b>${C[x.c][0]}</b>　${egWho(B, x.by)}${x.by ? '藏' : ''}<br>「${E(x.w)}」<br><small>${x.f ? `${egWho(B, x.f)}搵到` : '冇人搵到'}</small></span></li>`;
function eggSheet() {
  const B = S.board,
    F = egOpen(B).L.filter((x) => x.f),
    n = egOpen(B).n - F.length;
  sheet(
    `<h2>彩蛋</h2><p>${n ? `仲有 <b>${n}</b> 個未搵到。行到嗰格停低，就會打開。` : '全部搵晒！'}</p>${F.length ? `<ul class="egls">${F.map((x) => egRow(B, x)).join('')}</ul>` : ''}<button class="go" data-x="1">關閉</button>`,
    '彩蛋',
  );
}
// 完場：找到最多的人，以及全部彩蛋揭曉
const eggAward = (B) => {
  const n = S.names.map((_, i) => egOpen(B).L.filter((x) => x.f === egId(B, i)).length),
    m = Math.max(...n);
  return m ? [['搵蛋王', n.indexOf(m), `搵到 ${m} 個彩蛋`]] : [];
};
const eggEnd = (B) =>
  egOpen(B).n
    ? `<h3 class="egh">彩蛋大揭曉</h3><ul class="egls">${egOpen(B)
        .L.map((x) => egRow(B, x))
        .join('')}</ul>`
    : '';

/* ---------- 開局前：藏 ---------- */
// 自己藏的：在房間就是伺服器那一份，單人試玩存在這部裝置
const egMine = () => (inRoom() ? NET.eggs?.mine || [] : S.eggs),
  egBy = () => (inRoom() ? NET.me : 1);
// 房間：先在手機改，再送給伺服器；伺服器回覆後以它為準
const egSend = (m) => inRoom() && ws.send(JSON.stringify({ t: 'egg', ...m }));
const egOffline = () => inRoom() && (NET.st !== 'on' || ws?.readyState !== 1);
const egOthers = () => {
  const L = NET.room.people.filter((p) => p.id !== NET.me && NET.eggs?.n[p.id]);
  return L.length ? `<p class="ego">${L.map((p) => `${E(p.name)}藏咗 ${NET.eggs.n[p.id]} 個`).join('，')}</p>` : '';
};
const eggForm = () =>
  `<h2>藏彩蛋</h2><p class="zt">揀一格，寫句祝福。開局之後有人行到嗰格停低，彩蛋就會打開。</p><div class="egf">${egMine()
    .map(
      (x, k) =>
        `<button class="egr" data-a="egedit" data-i="${k}"><i>${egIc(x.a)}</i><span class="x"><b>${cellOf(x.c)[0]}</b>　${EGFX[x.e][0]}<br><small>${C[x.c] ? '' : '今張地圖冇呢格，開局會自動搬去另一格。<br>'}「${E(x.w)}」</small></span><u>修改</u></button>`,
    )
    .join(
      '',
    )}${egMine().length < EggRules.EACH ? `<button class="egadd" data-a="egnew">${egIc('彩蛋')}<b>${egMine().length ? '藏多一個' : '藏一個彩蛋'}</b></button>` : ''}${inRoom() ? egOthers() : ''}<small>${inRoom() ? '其他人只會見到你藏咗幾多個，搵到先會揭開。自己藏嘅，自己搵唔到。' : '只會留喺你部機，搵到先會打開。'}藏得少，系統會幫手補幾個。</small></div>`;
let ED = null;
const egCats = () => [...new Set(EGG0.map((t) => t.n))];
const egBusy = (c) => egMine().some((x) => x.c === c && x.id !== ED.x.id);
// 地圖一圈：可以點，可以用手指沿住圈拖，也可以逐格按
const egRing = () =>
  // 用現在選的地圖。別人開局時選了另一張，沒有那格的彩蛋會自動搬去另一格
  `<div class="ering" style="aspect-ratio:${mapW()}/${mapH()}">${C.map(([n, , , g, a], c) => {
    const p = box(c).replace(
      /(\w+):([\d.]+)px/g,
      (_, k, v) => `${k}:${((v * 100) / (/^(left|width)$/.test(k) ? mapW() : mapH())).toFixed(3)}%`,
    );
    return `<button data-g="c" data-i="${c}" style="${p};--g:${GC[g] || '#8a7f80'}" aria-label="${n}" aria-pressed="${ED.x.c === c}" ${egBusy(c) ? 'disabled' : ''}>${sv(IC[a])}</button>`;
  }).join('')}<div class="emid"></div></div>`;
const egMid = () => {
  const c = ED.x.c;
  return `${sv(IC[C[c][4]])}<b class="d">${C[c][0]}</b><small>第 ${AT[c] + 1} 格</small><div class="row"><button data-g="step" data-i="-1" aria-label="上一格">‹</button><button data-g="step" data-i="1" aria-label="下一格">›</button></div>`;
};
function egDraw() {
  const { x, sure, msg, look } = ED,
    d = ED.el,
    top = d.scrollTop,
    a = document.activeElement?.dataset,
    q = a?.g && `[data-g="${a.g}"]${a.i !== undefined ? `[data-i="${a.i}"]` : ''}`;
  if (look) {
    d.innerHTML = `<p class="egtip">搵到嘅人會見到：</p>${egShow(x, '阿明', '你')}<button class="go" data-g="back">返去改</button>`;
    d.scrollTop = 0;
    return;
  }
  d.innerHTML = `<div class="row"><h2 class="x">${ED.old ? '改彩蛋' : '藏一個彩蛋'}</h2><button data-g="x">取消</button></div>
<h3>1　想講咩？</h3><div class="egt">${egCats()
    .map((n) => `<button data-g="t" data-i="${E(n)}" aria-pressed="${ED.cat === n}">${egIc(EGG0.find((t) => t.n === n).a)}${E(n)}</button>`)
    .join('')}</div>
<div class="row egl"><label class="x" for="egw">祝福語，可以自己改</label>${ED.cat && EGG0.filter((t) => t.n === ED.cat).length > 1 ? '<button data-g="next">換一句</button>' : ''}</div><textarea id="egw" rows="2" maxlength="${EggRules.WORDS}" placeholder="寫句祝福，或者笑話">${E(x.w)}</textarea>
<h3>2　藏喺邊格？</h3>${egRing()}
<h3>3　揀個圖案</h3><div class="ega">${[...new Set([x.a, ...EGART])]
    .slice(0, 12)
    .sort((p, r) => EGART.indexOf(p) - EGART.indexOf(r))
    .map((k) => `<button data-g="a" data-i="${E(k)}" aria-label="${E(k)}" aria-pressed="${x.a === k}">${egIc(k)}</button>`)
    .join('')}</div>
<h3>4　打開嗰陣有咩驚喜？</h3><div class="ege">${Object.entries(EGFX)
    .map(
      ([k, [t, s, i]]) =>
        `<button data-g="e" data-i="${k}" aria-pressed="${x.e === k}">${egIc(i)}<span><b>${t}</b><br><small>${s}</small></span></button>`,
    )
    .join('')}</div>
${ED.old ? `<button class="egd" data-g="del">${sure ? '再撳一次就刪除' : '刪除呢個彩蛋'}</button>` : ''}
<div class="egb"><p role="alert">${E(msg || '')}</p><div class="row"><button class="x" data-g="look">睇吓效果</button><button class="go x" data-g="ok">${ED.old ? '改好' : '藏好佢'}</button></div></div>`;
  d.querySelector('.emid').innerHTML = egMid();
  d.scrollTop = top;
  if (q) d.querySelector(q)?.focus({ preventScroll: true });
}
const egTpl = (n) => {
  const L = EGG0.filter((t) => t.n === n),
    t = L[(ED.k = ED.cat === n ? (ED.k + 1) % L.length : 0)];
  ED.cat = n;
  Object.assign(ED.x, { a: t.a || '利是', w: Lang.t(t.w), e: EGFX[t.e] ? t.e : 'lai' });
};
const egCell = (c) => {
  if (c === ED.x.c || egBusy(c)) return;
  ED.x.c = c;
  ED.el.querySelectorAll('.ering > button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.i === c));
  ED.el.querySelector('.emid').innerHTML = egMid();
};
const EGD = {
  x: () => ED.el.close(),
  t: (i) => egTpl(i),
  next: () => egTpl(ED.cat),
  c: (i) => {
    egCell(+i);
    return 1;
  },
  step(i) {
    let c = ED.x.c;
    do c = stepOf(c, +i);
    while (egBusy(c));
    egCell(c);
    ED.el.querySelector(`[data-g=step][data-i="${i}"]`).focus({ preventScroll: true });
    return 1;
  },
  a: (i) => {
    ED.x.a = i;
  },
  e: (i) => {
    ED.x.e = i;
  },
  look() {
    if (!ED.x.w.trim()) return void (ED.msg = '寫返句祝福先');
    ED.top = ED.el.scrollTop;
    ED.look = 1;
    ED.x.r = R(1000);
    egBang(ED.x.e);
  },
  back() {
    ED.look = 0;
    egDraw();
    ED.el.scrollTop = ED.top;
    return 1;
  },
  del() {
    if (!ED.sure) return void (ED.sure = 1);
    if (egOffline()) return void (ED.msg = '未連線，請等一等再試');
    EggRules.drop(egMine(), egBy(), ED.x.id);
    egSend({ drop: ED.x.id });
    ED.el.close();
  },
  ok() {
    if (egOffline()) return void (ED.msg = '未連線，請等一等再試');
    if ((ED.msg = EggRules.put(egMine(), egBy(), ED.x))) return;
    egSend({ egg: ED.x });
    snd('coin');
    ED.el.close();
  },
};
function eggEdit(k) {
  if (document.querySelector('dialog')) return;
  const old = egMine()[k],
    el = document.createElement('dialog');
  el.id = 'egd';
  el.setAttribute('aria-label', old ? '改彩蛋' : '藏一個彩蛋');
  ED = { el, old, k: 0, cat: '', x: old ? { ...old } : { id: newId(), c: 0, w: '', a: '利是', e: 'lai' } };
  if (!C[ED.x.c] || !old) {
    do ED.x.c = 1 + R(C.length - 1);
    while (egBusy(ED.x.c));
  }
  if (!old) {
    if (EGG0.length) egTpl(EGG0[0].n);
  }
  document.body.append(el);
  egDraw();
  el.addEventListener('close', () => {
    el.remove();
    ED = null;
    draw();
  });
  el.addEventListener('click', (v) => {
    const b = v.target.closest('[data-g]');
    if (!b || b.disabled) return;
    ED.msg = '';
    if (b.dataset.g !== 'del') ED.sure = 0;
    if (!EGD[b.dataset.g](b.dataset.i) && ED && el.open) egDraw();
  });
  el.addEventListener('input', (v) => {
    if (v.target.id === 'egw') ED.x.w = v.target.value;
  });
  // 手指沿住地圖拖，經過哪格就選哪格
  const slide = (v) => {
    const b = document.elementFromPoint(v.clientX, v.clientY)?.closest('.ering > button');
    if (b && !b.disabled) egCell(+b.dataset.i);
  };
  let on = 0;
  el.addEventListener('pointerdown', (v) => {
    if (!v.target.closest('.ering > button')) return;
    on = 1;
    v.target.closest('button').releasePointerCapture?.(v.pointerId);
    slide(v);
  });
  el.addEventListener('pointermove', (v) => on && slide(v));
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => (on = 0));
  el.showModal();
}
addEventListener('hashchange', () => document.getElementById('egd')?.close());
const EGA = {
  egnew: () => (eggEdit(-1), 1),
  egedit: (d) => (eggEdit(+d.i), 1),
  eggok: () => eggOk(),
  eggs: () => (drag || anim || eggSheet(), 1),
};
// 舊存檔的彩蛋是 { n: 地點, w: 祝福 }，換成新格式；沒有改過的舊例子不保留
function eggOld(o) {
  if (!o) return;
  if (o.board?.egg && !o.board.egg.id) delete o.board.egg;
  const L = Array.isArray(o.eggs) ? o.eggs : [],
    was = ['外婆家新年快樂，龍馬精神！', '舅父家身體健康，出入平安！', '老朋友家恭喜發財，心想事成！'];
  o.eggs = L.filter((x) => EggRules.FX.includes(x.e));
  for (const x of L)
    if (x.n?.trim() && !x.e && !was.includes(x.n + x.w)) {
      let c;
      do c = 1 + R(N - 1);
      while (o.eggs.some((y) => y.c === c));
      EggRules.put(o.eggs, 1, { id: newId(), c, a: '屋', w: `${x.n}拜年：${x.w || '新年快樂！'}`, e: 'lai' });
    }
  delete o.ego;
}
