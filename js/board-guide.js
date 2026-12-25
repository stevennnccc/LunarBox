// 行大運的詳細規則：隨時可以打開，按一格也見到那格的說明
// 金額和名稱全部由遊戲的資料讀出（MONEY、RENT、RIDE、RULE、C、FINAL……），不要在這裡寫死數字
/* ---------- 每一格 ---------- */
const pct = (x) => `${Math.round(x * 100)}%`,
  who1 = (i) => (i || BD.spec ? E(S.names[i]) : '你'),
  // 同一種格的所有名稱
  spots = (k) => [...new Set(C.filter((x) => x[1] === k).map((x) => x[0]))],
  taxes = () => C.filter((x) => x[1] === 'x');
// 獎池的錢由哪裡來
const potFrom = () => {
  const bad = [...LOTS, ...LAIS].filter(([, , e]) => e.m < 0 || e.fix).map((x) => x[0]),
    evs = NEWS.filter((x) => ['rain', 'rate'].includes(x[2])).map((x) => x[0]);
  return [
    [
      '稅',
      taxes()
        .map(([n, , v]) => `停喺${n}，畀 ${v}`)
        .join('；'),
    ],
    ['差館', `畀 ${RULE.jail} 離開差館`],
    [
      '籤',
      `求籤、利是抽到要畀錢，例如${[...new Set(bad)]
        .slice(0, 3)
        .map((x) => `「${x}」`)
        .join('')}`,
    ],
    ['骰', `${[...spots('k'), ...spots('h')].join('、')}輸咗嘅注`],
    ['奶茶', `搶埋單嗰張單，${RULE.bill[0]} 至 ${RULE.bill[1]}`],
    ['傘', `全城大事：${evs.join('、')}`],
  ];
};
const potWin = () => {
  const F = FINAL.find((e) => e[5].pot);
  return [
    ['奶茶', `<b>啱啱好停喺${spots('y').join('、')}</b>，成個獎池即刻歸你。淨係經過就冇。`],
    ...(F
      ? [
          [
            F[3],
            `<b>終局「${F[0]}」</b>：${S.board.ph === 'pick' ? '完場之前' : `尾 ${finAt(F)} 輪`}，每人擲兩粒骰（排喺後面嗰半人擲三粒），獎池先加 ${F[5].pot}，再按點數分：${potShare()}。其他人都有得分，唔會一個人攞晒。`,
          ],
        ]
      : []),
  ];
};
const icList = (L) => `<ul class="gl">${L.map(([i, t]) => `<li>${sv(IC[i])}<span>${t}</span></li>`).join('')}</ul>`;
// 現在的獎池和最近的進出
function potLive() {
  const B = S.board,
    L = B.potL || [];
  return `<div class="potn">${sv(IC.奶茶)}<span><small>而家獎池有</small><b class="num">${f(B.pot)}</b></span></div>${
    L.length
      ? `<h3>最近邊個畀咗、邊個贏咗</h3><ul class="evr">${L.map(
          ({ i, v, y }) =>
            `<li>${tkn(i)}<b class="x">${who1(i)}<small>${E(y)}${v < 0 ? '，贏走獎池' : ''}</small></b><span class="${v < 0 ? 'win' : ''}">${v < 0 ? '攞走 ' : '＋'}${f(v)}</span></li>`,
        ).join('')}</ul>`
      : '<p>暫時未有人畀錢入獎池。</p>'
  }`;
}
// 未開局就三張地圖都寫
const goTxt = () => (S.board.ph === 'pick' ? `${MONEY.go}，大地圖派 ${MONEY.goBig}，特大地圖派 ${MONEY.goMax}` : f(goPay(0)));
const ABOUT = {
  s: () => `經過或者停低，都派你 ${goTxt()}。`,
  x: (c) =>
    `停低要畀 ${
      c === undefined
        ? taxes()
            .map((x) => `${x[2]}（${x[0]}）`)
            .join('、')
        : C[c][2]
    }，<b>錢會放入獎池</b>。`,
  y: () =>
    `停低就<b>贏走成個獎池</b>${S.board.ph === 'pick' ? '' : `，而家有 <b>${f(S.board.pot)}</b>`}。獎池嘅錢，係大家交${taxes()
      .map((x) => x[0])
      .join('、')}、輸咗嘅注、離開差館嗰啲錢儲埋嘅。之後全部人<b>搶埋單</b>：搶贏嗰個畀 ${RULE.bill[0]} 至 ${RULE.bill[1]}，再抽一份回禮。`,
  c: () => '抽一支籤，有好有壞：可能收錢、畀錢、去第二格、送樓或者去差館。',
  g: () => '抽一封利是，多數係收錢，間中要派返畀人。',
  f: () => `擺出 ${RULE.goods} 款道具，一次最多買 ${RULE.buys} 件。最多攞住 ${RULE.items} 件，滿咗就買唔到。`,
  k: () =>
    '全部人一齊玩一局魚蝦蟹。各自喺自己部手機落注，可以押幾格，合共最多係手上現金，亦可以唔參加。出一粒賠一倍，兩粒兩倍，三粒三倍，每格分開計；計埋輸咗嘅錢入獎池。',
  h: () => '全部人揀一隻馬。各自喺自己部手機落注，跑第一就 1 賠 3，輸咗嘅注入獎池。可以唔參加。',
  j: () => '即刻去差館，唔會收到起點嘅錢。',
  q: () => `自己行到嚟只係路過，冇事。俾人捉入嚟先要諗辦法走：擲到孖寶、畀 ${RULE.jail}，或者用保釋紙。坐監期間收唔到租。`,
  b: () => `順利過關，收 ${RULE.port} 車馬費。`,
};
// 舖位和交通以外，每一格的說明。c 是格號
const cellHelp = (c) => {
  const k = C[c][1];
  return `<p>${ABOUT[k] ? ABOUT[k](c) : ''}</p>${k === 'y' || k === 'x' ? '<button data-a="guide" data-i="pot">獎池點嚟？</button>' : ''}`;
};

/* ---------- 規則 ---------- */
const guideClock = () => `<h3>時間點計</h3><ul class="gtm">
<li>輪到你就開始計，買舖、起樓、諗交易都計在內。擲到孖寶，會重新計過。</li>
<li>剩 ${HURRY} 秒會變紅色。想耐啲，可以撳一次「加 ${ClockRules.MORE} 秒」。</li>
<li>夠鐘系統代你行：幫你擲骰，唔會幫你買舖同起樓。</li>
<li>娛樂場同馬場：大家一齊落注，有 ${ClockRules.BET} 秒。個個落好就即刻開，唔會提早開。夠鐘未落注當唔參加，擺咗注未撳「落好注」都照計。離線嘅人唔等。</li>
<li>拍賣、搶埋單、落注同埋等人答交易嘅時候，你嘅時間會停。</li>
<li>離線嘅人，等 ${AWAY} 秒就由系統代行。返嚟會照樣係你，唔使重新入局。想等佢，撳「等佢」暫停。</li>
<li>揀「不限時」就唔會催。有人 ${NUDGE} 秒冇郁，其他人可以撳「幫佢行一步」。</li></ul>`;
const cardAmt = ([, , e]) =>
  e.pick
    ? '二選一'
    : e.rnd
      ? `${Math.min(...e.rnd)} 至 ${Math.max(...e.rnd)}`
      : e.all
        ? `人人 +${e.all}`
        : e.last
          ? `派 ${e.last}`
          : e.lots
            ? `每間 +${e.lots}`
            : e.pot
              ? `獎池 ${e.pot}%`
              : e.swap
                ? '換位置'
                : e.home
                  ? '返自己舖'
                  : e.march
                    ? `前 ${e.march} 格`
                    : e.again
                      ? '再擲'
                      : e.slow
                        ? '一粒骰'
                        : e.it !== undefined
                          ? IT[e.it][0]
                          : e.m
                            ? sg(e.m)
                            : e.low
                              ? `${sg(RULE.card)} 或 ${sg(e.low)}`
                              : e.each
                                ? `每人 ${sg(e.each)}`
                                : e.fix
                                  ? `每層 −${e.fix}`
                                  : e.go !== undefined
                                    ? `去${C[e.go][0]}`
                                    : e.back
                                      ? `退 ${e.back} 格`
                                      : e.jail
                                        ? '去差館'
                                        : e.free
                                          ? '保釋紙'
                                          : e.up
                                            ? '起一層'
                                            : e.down
                                              ? '拆一層'
                                              : e.near
                                                ? '去下個交通'
                                                : e.half
                                                  ? '半價買舖'
                                                  : e.item
                                                    ? '道具'
                                                    : '';
const cardList = (L) =>
  `<ul class="evr">${L.map((x) => `<li><span class="x"><b>${x[0]}</b><small>${x[1]}</small></span><span class="nw">${cardAmt(x)}</span></li>`).join('')}</ul>`;
function guideParts() {
  const B = S.board,
    live = B.ph !== 'pick',
    rides = C.filter((x) => x[1] === 't'),
    pl = C.map((_, c) => c).filter((c) => C[c][1] === 'p'),
    eg = pl[0],
    B0 = FINAL.find((e) => e[5].build),
    kinds = Object.keys(ABOUT).filter((k) => spots(k).length);
  return [
    [
      'win',
      '關',
      '點先算贏？',
      `<p class="big">玩完${live ? ` ${B.max} 輪` : '開局揀嘅輪數'}，<b>總資產最多</b>嗰個贏。</p>${icList([
        ['利是', `開局每人 ${f(MONEY.start)} 蚊，全部係遊戲錢，唔會計入結算。`],
        ['稅', '總資產 ＝ 現金 ＋ 舖價 ＋ 起樓嘅錢。按揭咗嘅舖當半價。'],
        ['梯', `完場獎金：每集齊一套同色加 ${FINBONUS.set}，每間大酒樓加 ${FINBONUS.hotel}。`],
      ])}`,
    ],
    [
      'turn',
      '骰',
      '輪到我要做咩？',
      `<ol class="gs"><li><b>擲骰之前</b>：可以起樓、按揭、交易，或者用道具。</li><li><b>擲骰</b>：行兩粒骰嘅總和。撳住可以大力啲，但點數唔會變。</li><li><b>停低</b>：睇嗰格做咩，跟住畫面撳。</li><li><b>擲到孖寶</b>（兩粒一樣）：行完再擲多次。連續三次就去差館。</li></ol><p>經過起點派 ${goTxt()}。</p>${guideClock()}`,
    ],
    [
      'pot',
      '奶茶',
      `${spots('y')[0] || '獎池'}：獎池點嚟？`,
      `${live ? potLive() : ''}<h3>錢由邊度嚟</h3>${icList(potFrom())}<h3>點樣贏走</h3>${icList(potWin())}<h3>跟住仲有搶埋單</h3><p>有人停喺${spots('y').join('、')}，大家鬥快撳「我嚟畀！」。搶贏嗰個畀 ${RULE.bill[0]} 至 ${RULE.bill[1]} 入獎池，再抽一份回禮，例如${GIFT.slice(
        0,
        3,
      )
        .map(([t, , e]) => `${t}${e.m ? ` ${e.m}` : ''}`)
        .join('、')}。</p><p class="sm">交租同派利是係直接畀嗰個人，唔會入獎池。</p>`,
    ],
    [
      'shop',
      '煲',
      '買舖同收租',
      `${icList([
        ['利是', '停喺冇人嘅舖，可以買。唔買或者唔夠錢，就公開拍賣，由舖價 ' + pct(RULE.floor) + ' 起。'],
        ['菜籃', '人哋停喺你間舖，要交租畀你。你停喺人哋間舖，一樣要交。'],
        ['三燈', '集齊同一隻色，未起樓嘅舖收<b>雙倍租</b>。'],
      ])}<h3>例如${C[eg][0]}（${C[eg][2]} 蚊）</h3><div class="rt">${LV.map((x, l) => `<span>${x}<b>${baseRent(eg, l)}</b></span>`).join('')}</div>
<h3>${rides.map((x) => x[0]).join('、')}</h3><p>有得買，冇得起樓。揸得越多，車費越貴：</p><div class="rt">${RIDE.map((x, l) => `<span>有 ${l + 1} 條<b>${x}</b></span>`).join('')}</div>`,
    ],
    [
      'build',
      '梯',
      '點樣起樓？',
      `<div class="ghs">${[1, 2, 3, 4].map((l) => HOUSE(l)).join('')}</div>${icList([
        ['布', '同一隻色有<b>兩間或以上</b>，就起得，唔使集齊。'],
        ['稅', `每層係舖價嘅 ${pct(RULE.build)}。最多三層，再起就變大酒樓。`],
        ['鐘樓', `每個回合最多起 ${BUILDMAX} 層${B0 ? `，終局「${B0[0]}」之後可以起 ${B0[5].build} 層` : ''}。`],
        ['酒店', '要平均起，同色嘅舖相差唔可以多過一層。有舖按揭緊就起唔到。'],
      ])}`,
    ],
    [
      'broke',
      '稅',
      '唔夠錢點算？',
      `${icList([
        ['梯', `拆賣一層，攞返舖價 ${pct(RULE.sell)}。`],
        ['稅', `按揭間舖，攞舖價 ${pct(RULE.mort)}，期間冇租收。贖回要 ${pct(RULE.redeem)}。同色仲有樓就按唔到。`],
        ['骰', '要畀錢又唔夠，系統會自動幫你拆樓同按揭。'],
        [
          '利是',
          `都係唔夠就破產：舖位歸收錢嗰個（冇人收就充公），你攞返 ${RULE.broke} 重新開始，完場扣 ${RULE.broke}。<b>冇人會出局。</b>`,
        ],
      ])}`,
    ],
    [
      'jail',
      '差館',
      '差館點樣走？',
      `<p>踩中「${spots('j').join('、')}」、連續三次孖寶，或者抽中壞籤，就要入差館。</p>${icList([
        ['骰', `擲到孖寶即刻走，照行嗰個點數，但唔會再擲多次。`],
        ['鐘樓', `<b>唔畀錢都得</b>：最多等 ${RULE.tries - 1} 個回合，第 ${RULE.tries} 個回合擲到咩都免費離開，照點數行。`],
        ['利是', `唔想等，擲骰之前畀 ${RULE.jail} 即刻走，錢會入獎池。`],
        ['籤', '用保釋紙，唔使錢。'],
        ['菜籃', '<b>坐監期間收唔到租</b>，人哋踩中你間舖都免租。走得出嚟就照收返。自己行到差館只係探班，唔受影響。'],
      ])}`,
    ],
    [
      'cells',
      '塔',
      '每一格做咩？',
      `<p class="sm">玩緊嘅時候，撳地圖任何一格都見到說明。</p><ul class="gl cells">${kinds
        .map((k) => {
          const x = C.find((y) => y[1] === k);
          return `<li>${sv(IC[x[4]])}<span><b>${spots(k).join('、')}</b><br>${ABOUT[k]()}</span></li>`;
        })
        .join('')}</ul><h3>全部舖位</h3><ul class="evr">${Object.keys(GC)
        .flatMap((g) => grp(g))
        .map(
          (c) =>
            `<li><i class="sw" style="background:${GC[C[c][3]]}"></i><b class="x">${C[c][0]}${live || c < N ? '' : c < N + MORE.length ? '（大地圖同特大地圖）' : '（特大地圖）'}<small>空舖租 ${baseRent(c, 0)}，大酒樓租 ${baseRent(c, 4)}</small></b><span>${C[c][2]} 蚊</span></li>`,
        )
        .join('')}</ul>`,
    ],
    [
      'item',
      '風車',
      '道具有咩用？',
      `<p>喺${spots('f').join('、')}買，或者抽到。一共 ${IT.length} 款，花市每次隨機擺 ${RULE.goods} 款。最多攞住 ${RULE.items} 件。</p>${IKIND.map(
        ([h, L]) =>
          `<h3>${h}</h3><ul class="gl">${L.map((k) => [IT[k], k])
            .map(([[n, a, v, t], k]) => `<li>${sv(IC[a])}<span><b>${n}</b>（${v} 蚊）${itTag(k)}<br>${t}</span></li>`)
            .join('')}</ul>`,
      ).join('')}<p class="sm">俾炮仗、換位符同大風吹郁咗位，淨係郁棋子：唔使交租、唔會抽籤，經過起點亦冇錢收。</p>`,
    ],
    [
      'card',
      '籤',
      '求籤同利是有咩抽？',
      `<h3>求籤（${LOTS.length} 款）</h3>${cardList(LOTS)}<h3>利是（${LAIS.length} 款）</h3>${cardList(LAIS)}<p class="sm">全部抽過一次先會再重複。要畀嘅錢入獎池，寫明「每人」嘅就係直接畀其他人。</p>`,
    ],
    [
      'news',
      '傘',
      '全城大事',
      `<p>由第二輪起，每輪開始有一件。</p><p><b>落後都有得追：</b>有幾件大事專幫排喺後面嘅人。名次睇總資產；「排喺後面嗰半」即係四個人最尾兩個，兩至三個人就最尾一個。</p><ul class="evr all">${NEWS.map(([n, d, , i]) => `<li>${sv(IC[i])}<span class="x"><b>${n}</b><small>${d}</small></span></li>`).join('')}</ul>`,
    ],
    [
      'final',
      '煙花',
      `終局：收爐倒數`,
      `<p>${live ? `最後 ${finLen(B.max)} 輪` : FINLEN.map(([m, n], k) => `${FINLEN[k + 1] ? `玩 ${m} 至 ${FINLEN[k + 1][0] - 1} 輪` : `玩 ${m} 輪或以上`}，最後 ${n} 輪`).join('；')}，越嚟越刺激：</p><ul class="evr all">${FINAL.filter(
        (e) => !live || finAt(e),
      )
        .map(
          (e) =>
            `<li>${sv(IC[e[3]])}<span class="x"><b>尾 ${live || e[5].long === e[5].short ? finAt(e) : `${e[5].long}（${e[5].short ? `短終局尾 ${e[5].short}` : '短終局冇'}）`} 輪：${e[0]}</b><small>${e[4]}</small></span></li>`,
        )
        .join('')}</ul><p class="sm">幾個加租效果會相乘，最多 ${RENTCAP} 倍。</p>`,
    ],
    [
      'zoo',
      '燈',
      '生肖同節日',
      `<div class="gz">${ZOO.map(([n, , t], i) => `<div class="${live && !BD.spec && B.zoo?.[0] === i ? 'on' : ''}">${zpic(i)}<b>${n}</b><span>${t}${live && !BD.spec && B.zoo?.[0] === i ? '（你）' : ''}</span></div>`).join('')}</div><h3>新年嗰幾日</h3><ul class="evr">${Object.values(
        FDAY,
      )
        .map((x) => `<li><span class="x"><b>${x.t}</b><small>${x.e}</small></span></li>`)
        .join('')}</ul>`,
    ],
  ];
}
const guideBody = (open = 'win') =>
  guideParts()
    .map(
      ([k, i, t, h]) =>
        `<details class="gd1" data-k="${k}" ${k === open ? 'open' : ''}><summary>${sv(IC[i])}<b>${t}</b></summary><div>${h}</div></details>`,
    )
    .join('');
// 不在棋局時（「規則與賠率」頁）：用一盤未開始的局來讀數值
function guideStatic() {
  const old = S.board,
    big = EggRules.SIZES.indexOf(C.length);
  mapSet(2); // 三張地圖的舖位都列出來
  S.board = { ...newBoard(), max: old?.max || 15 };
  try {
    return guideBody('');
  } finally {
    S.board = old;
    mapSet(big);
  }
}
function guideOpen(k) {
  sheet(
    `<div class="gh"><h2>行大運點玩</h2><button data-x="1">關閉</button></div>${guideBody(k || 'win')}<button class="go" data-x="1">返回遊戲</button>`,
    '行大運規則',
    1,
  );
  const e = document.getElementById('evd');
  if (!e?.dataset.stay) return;
  e.classList.add('guide');
  // 一次只打開一項，並捲到那一項的標題
  const top = (d) => (e.scrollTop += d.getBoundingClientRect().top - e.getBoundingClientRect().top - 64);
  if (k) top(e.querySelector(`[data-k="${k}"]`));
  e.addEventListener('click', (v) => {
    const s = v.target.closest('summary');
    if (!s) return;
    v.preventDefault();
    const d = s.parentElement,
      on = !d.open;
    e.querySelectorAll('details').forEach((x) => (x.open = x === d && on));
    if (on) top(d);
  });
}
const GDA = {
  guide(d) {
    guideOpen(d.i);
    return 1;
  },
};
