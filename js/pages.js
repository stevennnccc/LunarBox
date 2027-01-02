// 首頁、加入、麻將、規則等畫面
// 自摸時誰要付錢：已經抽了莊就只計同枱的人，旁觀的不用付
const allPay = () => {
  const P = S.mj?.on && S.mj.p.includes(S.to) ? S.mj.p : S.names.map((_, i) => i);
  return P.filter((i) => i !== S.to && !S.out?.[i]).sort((a, b) => a - b);
};
const payOk = () => (S.zm && S.vs ? Object.values(S.vs).every((v) => +v) : !!+S.amt);
const payReset = () => Object.assign(S, { to: -1, amt: '', zm: 0, vs: null, dup: 0 });
// 記帳前最後檢查。回傳怎樣記；剛才已經記了同一個人自摸，就先提示一次
const payPlan = () => {
  if (S.to < 0 || !payOk()) return;
  const t = S.mjid ? S.mjid[S.to] : S.to,
    all = inRoom() ? NET.room.tx : S.tx;
  if (!S.dup && MjRules.again(all, t, Date.now())) {
    S.dup = 1;
    return;
  }
  const L = S.zm ? allPay() : [S.from],
    vs = S.zm && S.vs ? L.map((i) => +S.vs[i]) : undefined;
  return (go) => go(L, vs);
};
// 選了收錢的人之後的一格
const payForm = (n) => {
  const T = S.to,
    L = allPay(),
    zimo = n > 2;
  return `${zimo ? `<div class="g2 zmo"><button data-a="zm" data-i="0" aria-pressed="${!S.zm}"><b>出銃</b><small>${zh`${E(S.names[S.from])}一個人給`}</small></button><button data-a="zm" data-i="1" aria-pressed="${!!S.zm}"><b>自摸</b><small>${L.length} 個人都給，記一次</small></button></div>` : ''}${
    S.zm && S.vs
      ? L.map(
          (i) =>
            `<div class="row vsr"><label class="x" for="vs${i}">${zh`${E(S.names[i])}給`}${S.mj?.on && S.mj.p[S.mj.d] === i ? '（莊）' : ''}</label><input id="vs${i}" data-vs="${i}" inputmode="numeric" maxlength="7" placeholder="0" value="${S.vs[i]}"></div>`,
        ).join('')
      : `<div class="amr row"><label for="amt"><b>${S.zm ? '每人給' : zh`給${E(S.names[T])}`}</b></label><input id="amt" class="amt x" inputmode="numeric" enterkeyhint="done" maxlength="7" placeholder="0" value="${S.amt}"></div><div class="quick">${[50, 100, 200, 500].map((c) => `<button class="num" data-a="amt" data-i="${c}">${c}</button>`).join('')}</div>`
  }
${S.dup ? zh`<p class="hint win" role="alert">剛才已經記了${E(S.names[T])}自摸，三家都已計算。同一局就不用再記。</p>` : ''}<button class="go" id="give" data-a="give" ${payOk() ? '' : 'disabled'}>${S.dup ? '是新的一局，照記' : '記下'}</button>${S.zm ? `<button data-a="vary" class="mjf">${S.vs ? '每人一樣' : '各人金額不同'}</button>` : ''}`;
};
const V = {
  home: () => `<div class="brand"><img src="logo.webp" width="400" height="507" alt=""><div><h1>LunarBox</h1><p>選一格開始玩</p></div></div><div class="home-bar">${muteB('home')}</div>${BOX()}
<section class="card"><div class="row"><div class="x"><h2 style="margin:0">房號</h2><b class="d code">${S.code}</b></div><div class="qr">上線後這裡是加入用的 QR code</div></div>
<div class="ps">${S.names.map((n, i) => `<div>${av(i)}${E(n)}</div>`).join('')}</div>
<div class="row wrap"><a class="b x" href="#players">成員和頭像</a><a class="b x" href="#join">親友加入畫面</a></div></section>
<p class="on-red">這是操作樣板：其他玩家由程式模擬，未連接真實房間。</p><p class="foot"><a class="b ghost" href="#rules">規則與賠率</a> ${themeB()}${langB()}</p>`,
  join: () =>
    `${head('加入房間')}<img class="jl" src="logo.webp" width="400" height="507" alt="LunarBox"><section class="card"><p>親友打開連結或掃 QR code 後，會看到這一頁。不用下載，也不用註冊。</p><p><label for="jc">房號</label><input id="jc" inputmode="numeric" maxlength="4" value="${S.code}"></p><p><label for="jn">你的名字</label><input id="jn" maxlength="6" placeholder="例如：Steven" value="${E(S.me)}"></p><h3>選一個頭像</h3>${avPick(-1, S.jav >= 0 && !S.av.includes(S.jav) ? S.jav : freeAv())}<p class="hint win" id="jm" role="status"></p><button class="go" data-a="join">加入</button></section>`,
  players: () =>
    `${head('房間成員')}<section class="card">${S.names
      .map((n, i) => {
        const used = (S.buy[i] != null && S.chips[i] !== S.buy[i]) || S.tx.some((x) => x.t === i || x.f.includes(i));
        return `<div class="row" style="margin-bottom:10px"><button class="fpb" data-a="fp" data-i="${i}" aria-expanded="${S.fp === i}" aria-label="更換 ${E(n)} 的頭像">${av(i)}<small>換</small></button><input class="x" id="n${i}" data-n="${i}" maxlength="6" aria-label="第 ${i + 1} 位的名字" value="${E(n)}">${i && S.names.length > 2 ? `<button data-a="del" data-i="${i}" ${used ? 'disabled' : ''} aria-label="移除 ${E(n)}">移除</button>` : ''}</div>${S.fp === i ? avPick(i, S.av[i]) : ''}`;
      })
      .join(
        '',
      )}<p class="sm">點頭像可以更換。已有輸贏紀錄的人不能移除，以免帳目對不上。最多 8 人。</p><button class="go" data-a="add" ${S.names.length > 7 ? 'disabled' : ''}>加一位</button></section>`,
  mahjong() {
    const t = tots(),
      F = S.from,
      T = S.to,
      n = S.names.filter((_, i) => !S.out?.[i]).length;
    return `${head('麻雀開枱')}${mjCard()}
<section class="card led"><div class="row pf"><h2 class="x">點收錢的人</h2><label for="from">付錢</label><select id="from" aria-label="付錢的人">${S.names.map((n, i) => (S.out?.[i] ? '' : `<option value="${i}" ${i === F ? 'selected' : ''}>${E(n)}</option>`)).join('')}</select></div>
<div class="who ${n > 4 ? 'w4' : ''}">${S.names.map((n, i) => (i === F || S.out?.[i] ? '' : `<button data-a="to" data-i="${i}" aria-pressed="${i === T}">${av(i)}${E(n)}<span class="num ${cl(t[i])}">${sg(t[i])}</span></button>`)).join('')}</div>
${T < 0 ? '' : payForm(n)}
<div class="row" role="status">${S.msg ? `<span class="x">${E(S.msg)}</span>${S.gone ? '<button data-a="undo">復原</button>' : ''}` : ''}</div></section>
<p><a class="b go" href="#settle">結算：最後誰轉給誰</a></p>
<section class="card log"><h2>紀錄</h2>${
      S.tx
        .map(
          (x, i) =>
            `<div class="rd row"><div class="x">${x.z ? zh`${E(S.names[x.t])}自摸，${x.vs ? x.f.map((i, k) => zh`${E(S.names[i])}給 <b class="num nw">${f(x.vs[k])}</b>`).join('、') : `每人給 <b class="num nw">${f(x.v)}</b>`}` : zh`${E(x.f.length > 1 && x.f.length === n - 1 ? '每人' : who(x))}給${E(S.names[x.t])} <b class="num nw">${x.f.length > 1 ? '各 ' : ''}${f(x.v)}</b>`}${x.pend ? '<em class="pend">等待送出</em>' : x.at ? `<time class="when">${stamp(x.at)}${x.by !== undefined && !x.f.includes(x.by) ? zh`，${E(S.names[x.by])}記` : ''}</time>` : ''}</div><button data-a="drop" data-i="${i}" aria-label="刪除：${E(who(x))}給${E(S.names[x.t])} ${f(x.v)}">刪</button></div>`,
        )
        .reverse()
        .join('') || '<p>還沒有紀錄。</p>'
    }</section>
<p class="foot"><button class="ghost dng ${S.sure ? 'sure' : ''}" data-a="clear" ${S.tx.length ? '' : 'disabled'}>${S.sure ? '再按一次，清空全部紀錄' : '開新的一場'}</button></p>`;
  },
  settle: () => duePage(dueSolo()),
  tally: () => duePage(dueSolo(), 1),
  fish: () => bet('fish', '魚蝦蟹'),
  dice: () => bet('dice', '賭大小'),
  board: boardView,
  rules: () => `${head('規則與賠率')}
<section class="card rls"><h2>本金與做莊</h2><p>${ph(`魚蝦蟹和賭大小共用。`)}</p>${rl([
    ['本金', '入座時按自己的預算填，不用一樣，中途可以加。'],
    ['做莊', '在「枱面設定」選人，中途也可以換。閒家輸的歸莊家，贏的由莊家賠。'],
    ['籌碼', '面額可以自訂，也可以設定每人每局的下注上限。'],
    ['下注限時', '第一個人下注就開始計，時間到就封盤，之後開骰。預設 30 秒，在「枱面設定」可以改，也可以不限時。'],
    ['不會賒數', '莊家賠不起的注不能下。'],
    ['完場', '按「完場結算」，會列出誰轉多少給誰，麻雀的帳也一起算。'],
    ['只記數', '網頁不會收錢或轉帳。'],
  ])}</section>
<section class="card rls"><h2>全晚總結算</h2>${rl([
    ['計哪些', '這間房的麻雀、魚蝦蟹、賭大小和德州撲克加起來，用最少次數列出誰付誰。不想計賭枱或者撲克，可以取消剔選。'],
    ['付了一筆', '按「標記已付」，每部手機都會見到。按錯可以取消。'],
    ['全部付清', '之後再玩，會由零計起。'],
    ['未付的錢', '開新的一場、收檔或者有人離開，都會留住。清空房間才會清走。'],
    ['不計入', '行大運用遊戲錢，大話骰和誰是臥底不計錢。「今晚財神」只是比運氣。'],
  ])}</section>
<section class="card rls"><h2>麻雀開枱</h2>${rl([
    ['選位', '每人在自己手機點自己坐的位，中途可以換。'],
    ['抽莊', '坐齊四個人就可以抽，由系統隨機決定，全部手機一起看到。'],
    ['記帳', '誰要付錢，就點收錢的人，輸入金額。不計番數。'],
    ['出銃或自摸', '給錢時選一個。自摸由一個人記一次就夠，各人金額不同也可以分開填。'],
    ['局數', '每記一次算一局，誰收錢就算誰贏。莊家、場風、風位和連莊自動更新。'],
    ['流局', '沒有人贏，就按「流局」。'],
    ['一炮多響', '逐個記，再按「跟上一局是同一局」。'],
    ['莊家計錯', '按「上一步」，只改莊家和風位，不會刪帳。'],
    ['金額記錯', '馬上按復原，或者在紀錄裡刪除。刪了剛剛那筆，那一局也會取消。'],
    ['打法不同', '在「更改」逐項開關，也可以選流局之後誰做莊。'],
  ])}</section>
<section class="card rls"><h2>魚蝦蟹</h2><p>${ph(`擲三粒骰，押中的圖案出現幾粒，就賠幾倍。`)}</p><table><tr><td>出現 1 粒<td>1 賠 1<tr><td>出現 2 粒<td>1 賠 2<tr><td>出現 3 粒<td>1 賠 3<tr><td>沒有出現<td>輸掉下注</table></section>
<section class="card rls"><h2>賭大小（骰寶）</h2><p>${ph(`跟從澳門政府的骰寶規章。`)}</p><table><tr><td>大、小、單、雙<small>圍骰通殺</small><td>1 賠 ${ODDS.大小單雙}<tr><td>三軍<small>指定點數出 1、2、3 粒</small><td>1 賠 1、2、3<tr><td>長牌<small>指定兩個點數都出現</small><td>1 賠 ${ODDS.長牌}<tr><td>四選三<td>1 賠 ${ODDS.四選三}<tr><td>對子（短牌）<td>1 賠 ${ODDS.對子}<tr><td>全圍<small>任何三粒相同</small><td>1 賠 ${ODDS.全圍}<tr><td>自選三粒不同點數<td>1 賠 ${ODDS.三粒不同}<tr><td>自選對子加一粒<td>1 賠 ${ODDS.對子加一粒}<tr><td>指定圍骰<td>1 賠 ${ODDS.指定圍骰}${[
    [9, 12],
    [8, 13],
    [7, 14],
    [6, 15],
    [5, 16],
    [4, 17],
  ]
    .map(([a, b]) => `<tr><td>總和 ${a === 9 ? '9 至 12' : a + '、' + b}<td>1 賠 ${SUM[a]}`)
    .join(
      '',
    )}</table><p class="nt">${ph(`規章即第 57/2004 號批示，容許總和 5、16 賠 18 至 30，總和 6、15 賠 14 至 18，這裡取最高。`)}</p></section>
<section class="card rls"><h2>大話骰</h2><p>${ph(`輪流估全場有多少個同一點數，不信就開。`)}</p>${rl([
    ['人數和骰', '二至八個人。每人五粒骰，只有自己的手機看得到。'],
    ['叫數', '叫數目和點數，例如「5 個 3」，即是估全場最少有這麼多。第一個叫的人，最少由人數叫起：四個人就由 4 個叫起。'],
    ['要愈叫愈大', '數目多些，或者數目一樣而點數大些。點數由細到大是 2、3、4、5、6、1。'],
    ['1 是百搭', '可以當任何點數。有人叫「齋」或者叫 1 之後，1 就只是 1。'],
    ['飛和齋', '「飛」是 1 做百搭，「齋」是不做。飛轉齋，數目可以少一個；齋轉回飛，最少要多兩個。點數任選。'],
    ['開或信', '有人叫完，不信就按「開」，否則按「信」。幾秒之後，只有輪到的人可以開。'],
    ['誰輸', '全場夠數，開的人輸；不夠，叫的人輸。輸的人先叫下一鋪。'],
    ['劈', '任何時候都可以，要按兩次。劈輸了計 2 次。'],
    ['時間', '每人預設 30 秒，剩 5 秒會提示。時間到或者離線，系統會代叫最細的數。時間可以改，也可以不限時。'],
    ['計分', '只記輸了幾次，不計錢，也不計入今晚財神。'],
  ])}</section>
<section class="card rls"><h2>誰是臥底</h2><p>${ph(`臥底的詞語和大家有一點不同，靠形容找他出來。`)}</p>${rl([
    ['人數', '三至八個人，四人或以上更好玩。三至六人有 1 個臥底，七至八人有 2 個。'],
    ['看詞語', '每人的手機收到一個詞語。手機不會說你是平民還是臥底。'],
    ['輪流形容', '每次用口講一句，不可以講出詞語裡的字。'],
    ['投票', '全部人講完就投，投完才公布誰投了誰。未公布前可以改。'],
    ['出局', '最多票的人出局，並公布身份。之後不再投票，也不可以提示其他人。'],
    ['同票', '同票的人再講一次，只可以投他們。再次同票，這一輪沒有人出局。'],
    ['誰贏', '全部臥底出局，平民贏。剩下的臥底不少於平民，臥底贏。'],
    ['有人離線', '離線或者一分鐘未講完，其他人可以跳過；等不到投票，也可以直接點票。未出局的人離開房間，那一局不計。'],
    ['計分', '只記贏了幾局，不計入今晚財神。'],
  ])}</section>
<section class="card rls"><h2>德州撲克</h2><p>${ph(`用自己兩張底牌，加枱中間五張，選最好的五張來比。`)}</p>${rl([
    ['人數', '二至八個人，用一副牌。'],
    ['底牌', '每人兩張，只有自己的手機看得到。'],
    ['公共牌', '枱中間分三次開：先三張，再一張，再一張。'],
    ['本金', '按自己的預算填，不用一樣。兩鋪之間可以加，玩到一半不可以。籌碼和魚蝦蟹、賭大小分開。'],
    ['盲注', '每一鋪由莊家左邊兩個人先放小盲和大盲。莊家每一鋪順時針換人。'],
    ['輪到你', '可以過牌、跟注、加注或者棄牌。跟注是放和別人一樣多。'],
    ['全下', '不夠錢跟也可以全下。你放了多少，就最多贏每人多少。多出的錢由其他人再比，沒有人跟的會退回。'],
    ['誰贏', '牌型最大的人贏，一樣大就平分。其他人全部棄牌，剩下的人就贏，不用開牌。'],
    ['時間', '每人預設有 30 秒。時間到了，可以過牌就過牌，否則棄牌。連續兩次這樣，就當他休息。'],
    ['有人離線', '約 10 秒後代他行動。離開房間當棄牌，已經放了的錢留在底池。'],
    ['計分', '輸贏計入全晚總結算，不計入今晚財神。'],
  ])}<h3>牌型大小</h3>${pkRanks()}</section>
<section class="card rls"><h2>行大運</h2><p>${ph(`玩緊嘅時候，撳頂部「規則」隨時睇到。`)}</p>${guideStatic()}</section>
<section class="card rls" id="notice"><h2>使用須知</h2>${rl(
    NOTICE.map((x) => {
      const k = x.indexOf('：');
      return k > 0 && k < 9 ? [x.slice(0, k), x.slice(k + 1)] : ['', x];
    }),
  )}</section>
<section class="card rls"><h2>本機存檔與除錯</h2><p class="sm">如果跟電腦試玩卡住或者想重頭試過，可以清走呢部手機嘅試玩存檔。唔會影響你喺真人房間嘅位置同帳目。</p><button class="dng ${S.sure === 'soloreset' ? 'sure' : ''}" data-a="soloreset" style="width:100%">${S.sure === 'soloreset' ? '再按一次，重設試玩存檔' : '重設本機試玩存檔'}</button></section>`,
};
