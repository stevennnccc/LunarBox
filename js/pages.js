// 首頁、加入、麻將、規則等畫面
const V = {
  home: () => `<div class="brand"><img src="logo.png" width="400" height="507" alt=""><div><h1>LunarBox</h1><p>選一格開始玩</p></div></div>${BOX()}
<section class="card"><div class="row"><div class="x"><h2 style="margin:0">房號</h2><b class="d code">${S.code}</b></div><div class="qr">上線後這裡是加入用的 QR code</div></div>
<div class="ps">${S.names.map((n, i) => `<div>${av(i)}${E(n)}</div>`).join('')}</div>
<div class="row wrap"><a class="b x" href="#players">成員和頭像</a><a class="b x" href="#join">親友加入畫面</a></div></section>
<p class="on-red">這是操作樣板：其他玩家由程式模擬，未連接真實房間。</p><p class="foot"><a class="b ghost" href="#rules">規則與賠率</a> ${muteB()}${themeB()}</p>`,
  join: () =>
    `${head('加入房間')}<img class="jl" src="logo.png" width="400" height="507" alt="LunarBox"><section class="card"><p>親友打開連結或掃 QR code 後，會看到這一頁。不用下載，也不用註冊。</p><p><label for="jc">房號</label><input id="jc" inputmode="numeric" maxlength="4" value="${S.code}"></p><p><label for="jn">你的名字</label><input id="jn" maxlength="6" placeholder="例如：阿晴" value="${E(S.me)}"></p><h3>選一個頭像</h3>${avPick(-1, S.jav >= 0 && !S.av.includes(S.jav) ? S.jav : freeAv())}<p class="hint win" id="jm" role="status"></p><button class="go" data-a="join">加入</button></section>`,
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
      v = +S.amt;
    return `${head('麻將記帳')}
<section class="card"><div class="row" style="margin-bottom:14px"><label class="x" for="from"><b>付錢的人</b></label><select id="from">${S.names.map((n, i) => `<option value="${i}" ${i === F ? 'selected' : ''}>${E(n)}</option>`).join('')}</select></div>
<h2>點一下要給錢的人</h2><div class="who">${S.names.map((n, i) => (i === F ? '' : `<button data-a="to" data-i="${i}" aria-pressed="${i === T}">${av(i)}${E(n)}<span class="num ${cl(t[i])}">${sg(t[i])}</span></button>`)).join('')}</div>
${
  T < 0
    ? ''
    : `<label for="amt"><b>給${E(S.names[T])}多少？</b></label><input id="amt" class="amt" inputmode="numeric" enterkeyhint="done" maxlength="7" placeholder="0" value="${S.amt}"><div class="quick">${[50, 100, 200, 500].map((c) => `<button data-a="amt" data-i="${c}">${c}</button>`).join('')}</div>
<button class="go" id="give" data-a="give" ${v ? '' : 'disabled'}>記下</button>${S.names.length > 2 ? `<button id="all" data-a="all" style="width:100%;margin-top:8px" ${v ? '' : 'disabled'}>自摸：每人都給${E(S.names[T])}</button>` : ''}`
}
<div class="row" role="status" ${S.msg ? 'style="margin-top:12px"' : ''}>${S.msg ? `<span class="x">${E(S.msg)}</span>${S.gone ? '<button data-a="undo">復原</button>' : ''}` : ''}</div></section>
<p><a class="b go" href="#settle">結算：最後誰轉給誰</a></p>
<section class="card"><h2>紀錄</h2>${
      S.tx
        .map(
          (x, i) =>
            `<div class="rd row"><div class="x">${E(x.f.length > 1 && x.f.length === S.names.length - 1 ? '每人' : who(x))}給${E(S.names[x.t])} <b class="num nw">${x.f.length > 1 ? '各 ' : ''}${f(x.v)}</b>${x.pend ? '<em class="pend">等待送出</em>' : x.at ? `<time class="when">${stamp(x.at)}${x.by !== undefined && !x.f.includes(x.by) ? `，${E(S.names[x.by])}記` : ''}</time>` : ''}</div><button data-a="drop" data-i="${i}" aria-label="刪除：${E(who(x))}給${E(S.names[x.t])} ${f(x.v)}">刪</button></div>`,
        )
        .reverse()
        .join('') || '<p>還沒有紀錄。</p>'
    }</section>
<p class="foot"><button class="ghost" data-a="clear" ${S.tx.length ? '' : 'disabled'}>${S.sure ? '再按一次，清空全部紀錄' : '開新的一場'}</button></p>`;
  },
  settle: () => bill('m'),
  tally: () => bill('g'),
  fish: () => bet('fish', '魚蝦蟹'),
  dice: () => bet('dice', '賭大小'),
  board: boardView,
  rules: () => `${head('規則與賠率')}
<section class="card"><h2>魚蝦蟹和賭大小：本金與做莊</h2><ul><li>每人入座時按自己的預算填本金，不用一樣，中途可以加。兩個遊戲共用。</li><li>在「枱面設定」選誰做莊，中途也可以換。閒家輸的歸莊家，閒家贏的由莊家賠。</li><li>籌碼面額可以自訂，也可以設定每人每局的下注上限。</li><li>莊家賠不起的注不能下，所以不會有人欠下還不到的數。</li><li>完場按「完場結算」，會列出誰轉多少給誰，也可以連同麻將一起算。</li><li>網頁只記數，不會收錢或轉帳。</li></ul></section>
<section class="card"><h2>麻將記帳</h2><ul><li>誰要付錢，就點收錢的人，輸入金額。不計番數。</li><li>自摸時可以一次記下每人都給贏家同一金額。</li><li>記錯可以馬上復原，也可以在紀錄裡刪除。</li></ul></section>
<section class="card"><h2>魚蝦蟹</h2><p>擲三粒骰，押中的圖案出現幾粒就賠幾倍。</p><table><tr><td>出現 1 粒<td>1 賠 1<tr><td>出現 2 粒<td>1 賠 2<tr><td>出現 3 粒<td>1 賠 3<tr><td>沒有出現<td>輸掉下注</table></section>
<section class="card"><h2>賭大小（骰寶）</h2><p>玩法和賠率跟從澳門政府公佈的骰寶規章（第 57/2004 號批示）。</p><table><tr><td>大、小、單、雙（圍骰通殺）<td>1 賠 ${ODDS.大小單雙}<tr><td>三軍：指定點數出 1、2、3 粒<td>1 賠 1、2、3<tr><td>長牌：指定兩個點數都出現<td>1 賠 ${ODDS.長牌}<tr><td>四選三<td>1 賠 ${ODDS.四選三}<tr><td>對子（短牌）<td>1 賠 ${ODDS.對子}<tr><td>全圍：任何三粒相同<td>1 賠 ${ODDS.全圍}<tr><td>自選三粒不同點數<td>1 賠 ${ODDS.三粒不同}<tr><td>自選對子加一粒<td>1 賠 ${ODDS.對子加一粒}<tr><td>指定圍骰<td>1 賠 ${ODDS.指定圍骰}${[
    [9, 12],
    [8, 13],
    [7, 14],
    [6, 15],
    [5, 16],
    [4, 17],
  ]
    .map(([a, b]) => `<tr><td>總和 ${a === 9 ? '9 至 12' : a + '、' + b}<td>1 賠 ${SUM[a]}`)
    .join('')}</table><p class="sm">規章容許總和 5、16 賠 18 至 30，總和 6、15 賠 14 至 18，這裡取最高。</p></section>
<section class="card"><h2>行大運</h2><ul><li>每人 ${f(MONEY.start)} 元虛擬本金，擲兩粒骰，由澳門北區出發，經大橋去香港，再坐船回氹仔和路環。經過起點領 ${MONEY.go}，大地圖領 ${MONEY.goBig}。</li><li>停在空舖可以買。不買就公開拍賣，人人可以出價。</li><li>同色有兩間就可以起樓，最多三層，再起就是大酒樓。要平均起，每間差距不可多過一層。</li><li>同色集齊而未起樓，收雙倍租。</li><li>${C.filter(
    (x) => x[1] === 't',
  )
    .map((x) => x[0])
    .join(
      '、',
    )}，擁有越多條，車費越貴。</li><li>輪到自己擲骰前，可以起樓、拆賣、按揭、贖回，或者和任何人交易舖位和現金。</li><li>道具最多揸三件：${IT.map(([n, , , t], j) => `${n}（${t}，${IAUTO[j] ? '自動' : '擲骰前自己撳'}）`).join('、')}。</li><li>擲到孖寶可以再擲，連續三次就去差館。在差館可以擲孖寶、付 100 或用保釋紙離開。</li><li>由第二輪起，每輪有一件全城大事，例如八號風球、樓市大跌、煙花匯演，影響所有人。</li><li>收爐倒數：玩 15 輪或以上，最後 10 輪是終局；玩 10 輪，最後 5 輪是終局。${FINAL.map((e) => e[0] + '（' + e[1] + '）').join('、')}。完場時每集齊一套同色加 ${FINBONUS.set}，每間大酒樓加 ${FINBONUS.hotel}。</li><li>每回合最多起 ${BUILDMAX} 層樓，終局加碼之後可以起多些。可以起樓時，擲骰的上面會提醒你。</li><li>擲骰可以按住蓄力，選細力、中力或大力。力度只影響動畫和聲音，點數一樣是隨機。</li><li>稅、罰款和維修費會放入獎池，停在${C.find((x) => x[1] === 'y')[0]}的人全部贏走。</li><li>停在娛樂場或馬場，全部人一齊玩一局。</li><li>有人停在獎池格，全部人可以鬥快搶埋單。搶贏的人付錢，再抽一份回禮。</li><li>開局可以選生肖，每個有一個小能力。除夕至人日有特別玩法。</li><li>付不出錢時，會自動拆樓和按揭。仍然不夠就破產，舖位歸債主，親友夾 500 給你重新開始，最後總資產扣 500。沒有人會出局。</li><li>地圖上藏了幾棟屋，點一下可以拜年收利是。開局前可以自己寫地點和祝福。</li><li>走完指定輪數，現金、舖位和樓加起來最多的人贏。</li></ul></section>
<section class="card" id="notice"><h2>使用須知</h2><ul>${NOTICE.map((x) => `<li>${x}</li>`).join('')}</ul></section>`,
};
