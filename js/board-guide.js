// 行大運的詳細規則：隨時可以打開，按一格也見到那格的說明
// 金額和名稱全部由遊戲的資料讀出（MONEY、RENT、RIDE、RULE、C、FINAL……），不要在這裡寫死數字
/* ---------- 排版 ----------
   全站規則同一個樣：粗體小標題寫「幾時」或者「做咩」，下面一句短句，數字放標籤 */
// 按標點分成短句：行尾盡量停在標點，不會把一個詞拆開兩行，也不會剩一兩個字一行
// 要先換好國語再拆，因為對照表是按整句寫的
const ph = (h) =>
  h
    .split(/(<[^>]*>)/)
    .map((x) => (x[0] === '<' || x.length < 8 ? x : Lang.t(x).replace(/[^，。；]+[，。；]*/g, '<span class="phr">$&</span>')))
    .join('');
// 規則清單：[小標題, 說明, 圖案]。標題或圖案可以留空
const rl = (L) =>
  `<ul class="rul">${L.map(([b, t, i]) => `<li>${i ? sv(IC[i]) : ''}<div>${b ? `<b class="ld">${b}</b>` : ''}<span class="tx">${ph(t)}</span></div></li>`).join('')}</ul>`;
const icList = (L) => rl(L.map(([i, b, t]) => [b, t, i]));
// 標籤：只放數字和誰受影響
const tags = (L) => (L.length ? `<span class="rtgs">${L.map((x) => `<i class="rtg">${x}</i>`).join('')}</span>` : '');
// 一句之後再分行寫的重點：[小標題, 說明]
const pts = (t, ...L) => `${t}${L.map(([b, x]) => `<span class="pt2"><b>${b}</b>${x}</span>`).join('')}`;
// 終局大事的重點，全部由 data/final.js 的數字拼出來
const finTags = ({ 5: x }) =>
  tags([
    ...(x.rent ? [`租金 ×${x.rent}`] : []),
    ...(x.go ? [`起點 ×${x.go}`] : []),
    ...(x.build ? [`每回合起 ${x.build} 層`] : []),
    ...(x.sale ? [`舖價 ${pct(RULE.floor)} 起拍`] : []),
    ...(x.give ? [`第一名收 ${x.give}`] : []),
    ...(x.step ? [`每低一名多 ${x.step}`] : []),
    ...(x.help ? [`最後一名收差距 ${x.gap || 0}%`, `最少收 ${x.help}`] : []),
    ...(x.duel ? ['只限第一名同最後一名'] : []),
    ...(x.pot ? [`獎池加 ${x.pot}`] : []),
    ...(x.share ? potShare().split('、') : []),
    ...(x.more ? [`後面半數人多擲 ${x.more} 粒`] : []),
  ]);
const finRow = (e, short) =>
  `<li>${sv(IC[e[3]])}<div><b class="ld">${finAt(e) > 1 || e[5].long > 1 ? `最後 ${short === undefined ? finAt(e) : e[5].long} 輪：` : ''}${e[0]}</b><span class="tx">${ph(e[4])}</span>${finTags(e)}${
    short === undefined || e[5].short === e[5].long
      ? ''
      : `<small class="rnb">${e[5].short ? `短局：最後 ${e[5].short} 輪先開始` : '短局冇呢項'}</small>`
  }</div></li>`;
const finList = (live) =>
  `<ul class="rul">${FINAL.filter((e) => !live || finAt(e))
    .map((e) => finRow(e, live ? undefined : 1))
    .join('')}</ul>`;
const newsList = () => rl(NEWS.map(([n, d, , i]) => [n, d, i]));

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
        .map(([n]) => n)
        .join('、'),
      `停低要畀，${taxes()
        .map(([n, , v]) => `${n} ${v}`)
        .join('，')}。`,
    ],
    ['差館', '離開差館', `每次 ${RULE.jail}。`],
    [
      '籤',
      '求籤、利是',
      `抽到要畀錢嗰啲，例如${[...new Set(bad)]
        .slice(0, 3)
        .map((x) => `「${x}」`)
        .join('')}。`,
    ],
    ['骰', [...spots('k'), ...spots('h')].join('、'), '輸咗嘅注。'],
    ['奶茶', '搶埋單', `嗰張單 ${RULE.bill[0]} 至 ${RULE.bill[1]}。`],
    ['傘', '全城大事', `${evs.join('、')}。`],
  ];
};
const potWin = () => {
  const F = FINAL.find((e) => e[5].pot);
  return [
    ['奶茶', `啱啱好停喺${spots('y').join('、')}`, '成個獎池即刻歸你。淨係經過就冇。'],
    ...(F
      ? [
          [
            F[3],
            `終局「${F[0]}」`,
            `${S.board.ph === 'pick' ? '完場之前' : `最後 ${finAt(F)} 輪`}，獎池加 ${F[5].pot}，每人擲骰鬥大，按點數分：${potShare()}。`,
          ],
        ]
      : []),
  ];
};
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
    }，錢會放入獎池。`,
  y: () =>
    pts(`停低就贏走成個獎池${S.board.ph === 'pick' ? '' : `，而家有 <b>${f(S.board.pot)}</b>`}。`, [
      '搶埋單',
      `之後大家鬥快。搶贏嗰個畀 ${RULE.bill[0]} 至 ${RULE.bill[1]}，再抽一份回禮。`,
    ]),
  c: () => '抽一支籤，有好有壞。收錢、畀錢、去第二格、送樓、去差館都有。',
  g: () => '抽一封利是，多數係收錢，間中要派返畀人。',
  f: () => `擺出 ${RULE.goods} 款道具，一次最多買 ${RULE.buys} 件。最多攞住 ${RULE.items} 件，滿咗就買唔到。`,
  k: () =>
    pts(
      '全部人一齊玩一局魚蝦蟹，可以唔參加。',
      ['落注', '喺自己部手機落，可以押幾格，最多係手上現金。'],
      ['賠率', '出一粒賠一倍，兩粒兩倍，三粒三倍，每格分開計。'],
      ['輸咗', '注入獎池。'],
    ),
  h: () => pts('全部人揀一隻馬，可以唔參加。', ['落注', '喺自己部手機落。'], ['賠率', '跑第一就 1 賠 3。'], ['輸咗', '注入獎池。']),
  j: () => '即刻去差館，唔會收到起點嘅錢。',
  q: () => pts('自己行到嚟只係路過，冇事。', ['俾人捉入嚟', `擲到孖寶、畀 ${RULE.jail}，或者用保釋紙先走得。`], ['坐監期間', '收唔到租。']),
  b: () => `順利過關，收 ${RULE.port} 車馬費。`,
};
// 舖位和交通以外，每一格的說明。c 是格號
const cellHelp = (c) => {
  const k = C[c][1];
  return `<p>${ABOUT[k] ? ABOUT[k](c) : ''}</p>${k === 'y' || k === 'x' ? '<button data-a="guide" data-i="pot">獎池點嚟？</button>' : ''}`;
};

/* ---------- 規則 ---------- */
const guideClock = () =>
  `<h3>時間點計</h3>${rl([
    ['開始計', '輪到你就開始，買舖、起樓、諗交易都計在內。擲到孖寶會重新計過。'],
    [`剩 ${HURRY} 秒`, `會變紅色。想耐啲，可以撳一次「加 ${ClockRules.MORE} 秒」。`],
    ['夠鐘', '系統幫你擲骰，唔會幫你買舖同起樓。'],
    [
      `${spots('k')[0] || '娛樂場'}、${spots('h')[0] || '馬場'}`,
      `大家一齊落注，有 ${ClockRules.BET} 秒，個個落好就即刻開。夠鐘未落注當唔參加；擺咗注未撳「落好注」都照計。`,
    ],
    ['會停錶嘅時候', '拍賣、搶埋單、落注，同埋等人答交易。'],
    ['有人離線', `等 ${AWAY} 秒就由系統代行，返嚟照樣係你。想等佢，撳「等佢」暫停。`],
    ['揀咗「不限時」', `唔會催。有人 ${NUDGE} 秒冇郁，其他人可以撳「幫佢行一步」。`],
  ])}`;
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
  `<ul class="evr">${L.map((x) => `<li><span class="x"><b>${x[0]}</b><small>${ph(x[1])}</small></span><span class="nw">${cardAmt(x)}</span></li>`).join('')}</ul>`;
function guideParts() {
  const B = S.board,
    live = B.ph !== 'pick',
    rides = C.filter((x) => x[1] === 't'),
    pl = C.map((_, c) => c).filter((c) => C[c][1] === 'p'),
    eg = pl[0],
    B0 = FINAL.find((e) => e[5].build),
    kinds = Object.keys(ABOUT).filter((k) => spots(k).length),
    // 未開局就按地圖分開寫，不用在每個名稱後面重複
    all = Object.keys(GC).flatMap((g) => grp(g)),
    big = N + MORE.length,
    lots = (
      live
        ? [['全部舖位', all]]
        : [
            ['全部地圖都有嘅舖位', all.filter((c) => c < N)],
            ['大地圖同特大地圖先有', all.filter((c) => c >= N && c < big)],
            ['特大地圖先有', all.filter((c) => c >= big)],
          ]
    ).filter((x) => x[1].length);
  return [
    [
      'win',
      '關',
      '點先算贏？',
      `<p class="big">${ph(`玩完${live ? ` ${B.max} 輪` : '全部輪數'}，總資產最多嗰個贏。`)}</p>${icList([
        ['利是', '開局', `每人 ${f(MONEY.start)} 蚊，全部係遊戲錢，唔會計入結算。`],
        ['稅', '總資產', '現金，加舖價，加起樓嘅錢。按揭咗嘅舖當半價。'],
        ['梯', '完場獎金', tags([`每套同色加 ${FINBONUS.set}`, `每間大酒樓加 ${FINBONUS.hotel}`])],
      ])}`,
    ],
    [
      'turn',
      '骰',
      '輪到我要做咩？',
      `${rl([
        ['1. 擲骰之前', '可以起樓、按揭、交易，或者用道具。'],
        ['2. 擲骰', '行兩粒骰嘅總和。撳住可以大力啲，但點數唔會變。'],
        ['3. 停低', '睇嗰格做咩，跟住畫面撳。'],
        ['擲到孖寶（兩粒一樣）', '行完再擲多次。連續三次就去差館。'],
        ['經過起點', `派 ${goTxt()}。`],
      ])}${guideClock()}`,
    ],
    [
      'pot',
      '奶茶',
      `${spots('y')[0] || '獎池'}：獎池點嚟？`,
      `${live ? potLive() : ''}<h3>錢由邊度嚟</h3>${icList(potFrom())}<h3>點樣贏走</h3>${icList(potWin())}<h3>跟住仲有搶埋單</h3>${rl([
        ['鬥快', `有人停喺${spots('y').join('、')}，大家鬥快撳「我嚟畀！」。`],
        ['搶贏嗰個', `畀 ${RULE.bill[0]} 至 ${RULE.bill[1]} 入獎池，再抽一份回禮。`],
        [
          '回禮',
          tags(
            GIFT.filter((x) => x[2].m)
              .slice(0, 3)
              .map(([t, , e]) => `${t} ${e.m}`),
          ),
        ],
      ])}<p class="nt">${ph(`交租同派利是係直接畀嗰個人，唔會入獎池。`)}</p>`,
    ],
    [
      'shop',
      '煲',
      '買舖同收租',
      `${icList([
        ['利是', '停喺冇人嘅舖', `可以買。唔買或者唔夠錢，就公開拍賣，由舖價 ${pct(RULE.floor)} 起。`],
        ['菜籃', '停喺人哋間舖', '要交租。人哋停喺你間舖，就交租畀你。'],
        ['三燈', '集齊同一隻色', '未起樓嘅舖收雙倍租。'],
      ])}<h3>例如${C[eg][0]}（${C[eg][2]} 蚊）</h3><div class="rt">${LV.map((x, l) => `<span>${x}<b>${baseRent(eg, l)}</b></span>`).join('')}</div>
<h3>${rides.map((x) => x[0]).join('、')}</h3><p>${ph(`有得買，冇得起樓。揸得越多，車費越貴。`)}</p><div class="rt">${RIDE.map((x, l) => `<span>有 ${l + 1} 條<b>${x}</b></span>`).join('')}</div>`,
    ],
    [
      'build',
      '梯',
      '點樣起樓？',
      `<div class="ghs">${[1, 2, 3, 4].map((l) => HOUSE(l)).join('')}</div>${icList([
        ['布', '幾時起得', '同一隻色有兩間或以上就得，唔使集齊。'],
        ['稅', '幾多錢', `每層係舖價嘅 ${pct(RULE.build)}。最多三層，再起就變大酒樓。`],
        ['鐘樓', '起得幾快', `每個回合最多 ${BUILDMAX} 層。${B0 ? `終局「${B0[0]}」之後，可以起 ${B0[5].build} 層。` : ''}`],
        ['酒店', '要平均起', '同色嘅舖，相差唔可以多過一層。有舖按揭緊就起唔到。'],
      ])}`,
    ],
    [
      'broke',
      '稅',
      '唔夠錢點算？',
      `${icList([
        ['梯', '拆樓', `每拆一層，攞返舖價 ${pct(RULE.sell)}。`],
        ['稅', '按揭', `攞舖價 ${pct(RULE.mort)}，期間冇租收。贖回要 ${pct(RULE.redeem)}。同色仲有樓就按唔到。`],
        ['骰', '自動幫你', '要畀錢又唔夠，系統會幫你拆樓同按揭。'],
        ['利是', '破產，但唔會出局', `舖位歸收錢嗰個，冇人收就充公。你攞返 ${RULE.broke} 重新開始，完場扣 ${RULE.broke}。`],
      ])}`,
    ],
    [
      'jail',
      '差館',
      '差館點樣走？',
      `<p>${ph(`踩中「${spots('j').join('、')}」、連續三次孖寶，或者抽中壞籤，就要入差館。`)}</p>${icList([
        ['鐘樓', '唔畀錢，等', `最多等 ${RULE.tries - 1} 個回合。第 ${RULE.tries} 個回合擲到咩都免費離開，照點數行。`],
        ['骰', '擲到孖寶', '即刻走，照行嗰個點數，但唔會再擲多次。'],
        ['利是', `畀 ${RULE.jail}`, '擲骰之前畀，即刻走，錢會入獎池。'],
        ['籤', '用保釋紙', '唔使錢。'],
        ['菜籃', '坐監期間收唔到租', '人哋踩中你間舖都免租，走得出嚟就照收返。自己行到差館只係探班，唔受影響。'],
      ])}`,
    ],
    [
      'cells',
      '塔',
      '每一格做咩？',
      `<p>${ph(`玩緊嘅時候，撳地圖任何一格都見到說明。`)}</p>${icList(kinds.map((k) => [C.find((y) => y[1] === k)[4], spots(k).join('、'), ABOUT[k]()]))}${lots
        .map(
          ([h, L]) =>
            `<h3>${h}</h3><ul class="evr">${L.map(
              (c) =>
                `<li><i class="sw" style="background:${GC[C[c][3]]}"></i><b class="x">${C[c][0]}<small>${ph(`空舖租 ${baseRent(c, 0)}，大酒樓租 ${baseRent(c, 4)}`)}</small></b><span>${C[c][2]} 蚊</span></li>`,
            ).join('')}</ul>`,
        )
        .join('')}`,
    ],
    [
      'item',
      '風車',
      '道具有咩用？',
      `<p>${ph(`喺${spots('f').join('、')}買，或者抽到。`)}</p>${tags([`一共 ${IT.length} 款`, `花市每次擺 ${RULE.goods} 款`, `最多攞住 ${RULE.items} 件`])}${IKIND.map(
        ([h, L]) =>
          `<h3>${h}</h3><ul class="rul">${L.map((k) => [IT[k], k])
            .map(
              ([[n, a, v, t], k]) =>
                `<li>${sv(IC[a])}<div><b class="ld">${n}</b><span class="tx">${ph(t)}</span></div><span class="nw">${v} 蚊</span></li>`,
            )
            .join('')}</ul>`,
      ).join('')}<p class="nt">${ph(`俾炮仗、換位符同大風吹郁咗位，淨係郁棋子：唔使交租、唔會抽籤，經過起點亦冇錢收。`)}</p>`,
    ],
    [
      'card',
      '籤',
      '求籤同利是有咩抽？',
      `<h3>求籤（${LOTS.length} 款）</h3>${cardList(LOTS)}<h3>利是（${LAIS.length} 款）</h3>${cardList(LAIS)}<p class="nt">${ph(`全部抽過一次先會再重複。要畀嘅錢入獎池，寫明「每人」嘅就係直接畀其他人。`)}</p>`,
    ],
    [
      'news',
      '傘',
      '全城大事',
      `<p>${ph(`由第二輪起，每輪開始有一件。`)}</p>${newsList()}<h3>落後都有得追</h3><p>${ph('有幾件大事專幫排喺後面嘅人。')}</p>${rl([['「排喺後面嗰半」係邊個？', '睇總資產。四個人即係最尾兩個，兩至三個人就最尾一個。']])}`,
    ],
    [
      'final',
      '煙花',
      `終局：收爐倒數`,
      `<p class="big">${ph(`越嚟越刺激，最後先見真章。`)}</p>${
        live
          ? tags([`最後 ${finLen(B.max)} 輪`])
          : `<div class="rt">${FINLEN.map(
              ([m, n], k) =>
                `<span>${FINLEN[k + 1] ? `短局（${m} 至 ${FINLEN[k + 1][0] - 1} 輪）` : `長局（${m} 輪或以上）`}<b>最後 ${n} 輪</b></span>`,
            ).join('')}</div>`
      }${finList(live)}<p class="nt">${ph(`幾個加租效果會相乘，最多 ${RENTCAP} 倍。`)}</p>`,
    ],
    [
      'zoo',
      '廟',
      '生肖同節日',
      `<div class="gz">${ZOO.map(([n, , t], i) => `<div class="${live && !BD.spec && B.zoo?.[0] === i ? 'on' : ''}">${zpic(i)}<b>${n}</b><span>${ph(t)}${live && !BD.spec && B.zoo?.[0] === i ? '（你）' : ''}</span></div>`).join('')}</div><h3>新年嗰幾日</h3>${rl(Object.values(FDAY).map((x) => [x.t, x.e]))}`,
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
