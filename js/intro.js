// 開場介紹和語音
// 開場圖文介紹：每個遊戲第一次打開時自動出現，之後按「點玩？」重看；語音是預先錄好的粵語
const chip2 = (v, c) => `<i class="ic" style="--c:${c}">${v}</i>`,
  arw = '<i class="iaw">▶</i>',
  card2 = (svg, t, s = '') => `<span class="icd">${svg}<b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>`,
  tk2 = (k, c, you) => `<span class="tkn big itk" style="border-color:${c}">${avp(k)}${you ? '<b class="you2">你</b>' : ''}</span>`,
  // 頭像和下面的一張小牌，例如各人的本金；莊家右上角有「莊」
  who2 = (k, c, t) => `<span class="iwh">${tk2(k, c)}<b>${t}</b></span>`,
  bank2 = '<b class="ibk">莊</b>',
  // 大話骰：自己的骰看得到，別人的是問號
  hand2 = (k, c, you, D) => `<span class="ihd">${tk2(k, c, you)}<span>${D.map((n) => (n ? die1(n) : '<i>?</i>')).join('')}</span></span>`,
  // 開和劈：同一個樣，只有「幾時可以按」和「輸了計幾次」不同
  call2 = (k, when, n) =>
    `<span class="icl"><em>${when}</em><b class="${n > 1 ? 'cut' : ''}">${k}</b><span class="ix">${'<i>✕</i>'.repeat(n)}</span><small>輸了計 ${n} 次</small></span>`,
  // 四個人圍一張枱。自己在下面做東，右手邊是南，跟真的枱一樣逆時針
  table2 = () =>
    `<span class="itb"><span class="fel"></span>${['東', '南', '西', '北'].map((w, i) => `<span class="st s${i}">${tk2(i, COL[i], !i)}${i ? '' : bank2}</span><b class="wtl w${i}">${w}</b>`).join('')}</span>`;
const INTRO = {
  home: [
    [
      () => '<img src="logo.webp" alt="" class="ilg">',
      '歡迎來到 LunarBox',
      '新年和親友一起玩的糖果盒。每人用自己的手機加入，選一個頭像就可以開始。',
      '歡迎嚟到 LunarBox！新年同親友一齊玩。每個人用自己部手機加入，揀個頭像就開始得。',
    ],
    [
      () =>
        `<div class="ig7">${card2(sv(TK[7][1]), '麻雀開枱')}${card2(ic(2), '魚蝦蟹')}${card2(die1(6), '賭大小')}${card2(die1(1), '大話骰')}${card2(sv(SPYPIC), '誰是臥底')}${card2(`<svg viewBox="0 0 92 76" aria-hidden="true">${PKPIC}</svg>`, '德州撲克')}${card2(sv(TK[0][1]), '行大運')}</div>`,
      '七樣東西',
      '點圓盤上的其中一格，就會打開麻雀開枱、魚蝦蟹、賭大小、大話骰、誰是臥底、德州撲克，或者桌遊行大運。',
      '入面有七樣嘢玩。有麻雀開枱、魚蝦蟹、賭大細。有大話骰、誰是臥底、德州撲克，仲有行大運。想玩邊樣，就撳嗰格。',
    ],
    [
      () => `${tk2(1, COL[1])}<span class="icd"><b class="big2">250</b>${arw}<small>轉給</small></span>${tk2(2, COL[2])}`,
      '最後一鍵結算',
      '玩完按結算，會直接列出誰轉多少錢給誰。網頁只記數，不會收錢。',
      '玩完撳結算，即刻話你知邊個要畀幾多錢邊個。呢度淨係幫你計數，唔會收錢。',
    ],
  ],
  mahjong: [
    [
      () => `${tk2(0, COL[0], 1)}${arw}${tk2(1, COL[1])}`,
      '第一步：點人',
      '你要給誰錢，就點那個人的頭像。代別人記帳，可以在上面改付錢的人。',
      '你要畀錢邊個，就撳嗰個人。幫人記數嘅話，喺上面改返邊個畀錢。',
    ],
    [
      () =>
        `<span class="icd"><small>出銃／自摸</small><b class="big2">100</b><small>記下</small></span>${arw}<span class="icd"><small>紀錄</small><b>我給阿明 100</b><small>${stamp(Date.now())}</small></span>`,
      '第二步：輸入金額',
      '先選出銃或自摸，再輸入金額，按記下就完成。自摸由一個人記一次，三家一起計。記錯了可以復原。',
      '先揀一個人畀，定係自摸三家畀。跟住打幾多錢，撳記下就搞掂。自摸一個人記一次就夠，三家一齊計。記錯咗都可以復原。',
    ],
    [
      () => `${tk2(2, COL[2])}<span class="icd"><b class="big2">250</b>${arw}<small>轉給</small></span>${tk2(1, COL[1])}`,
      '第三步：結算',
      '打完牌按結算，馬上看到誰轉多少錢給誰。',
      '打完牌撳結算，邊個畀幾多錢邊個，一眼睇晒。',
    ],
    [
      table2,
      '想記風位和莊家',
      '每人在自己手機選座位，坐齊四個人就可以抽莊，中途可以換位。之後誰收錢就算誰贏，風位和連莊會自動更新，只有流局要自己按。',
      '想記風位，就每個人喺自己手機揀座位。坐齊四個人可以抽莊，中途都可以換位。之後邊個收錢就當邊個贏，連莊會自動計。流局先至要自己撳。',
    ],
  ],
  fish: [
    [
      () => [500, 800, 2000].map((v, i) => who2(i, COL[i], v)).join(''),
      '先填本金',
      '按自己的預算填本金，每人可以不同，中途也可以加。',
      '先填今晚帶幾多錢玩。每個人可以唔同，中途都可以加。',
    ],
    [
      () => `${chip2(10, '#c9302b')}${arw}${card2(ic(2), '蟹', '下注 10')}`,
      '選金額，再點圖案',
      '先選籌碼金額，再點你想押的圖案，可以押多過一款。',
      '揀咗籌碼，再撳你想買嘅圖案。買幾多款都得。',
    ],
    [
      () => cubes([2, 2, 0], 'fish'),
      '開骰看結果',
      '三粒骰有幾粒是你押的圖案，就賠幾倍。一粒也沒有，就輸掉下注。',
      '開骰喇！三粒骰有幾多粒中你買嗰款，就賠幾多倍。一粒都冇，就輸咗。',
    ],
    [
      () =>
        `<span class="iwh">${tk2(1, COL[1])}${bank2}</span>${arw}<span class="iwh">${tk2(2, COL[2])}</span><span class="icd"><b>枱面設定</b><small>莊家、籌碼、上限</small></span>`,
      '輪流做莊',
      '按枱面設定可以選誰做莊，也可以改籌碼面額和每局上限。',
      '想換人做莊，撳枱面設定。籌碼幾錢、每局上限，都喺嗰度改。',
    ],
  ],
  dice: [
    [
      () => [500, 800, 2000].map((v, i) => who2(i, COL[i], v)).join(''),
      '先填本金',
      '按自己的預算填本金，每人可以不同。這筆本金和魚蝦蟹共用。',
      '先填今晚帶幾多錢玩。呢筆錢同魚蝦蟹一齊用。',
    ],
    [
      () =>
        `${card2('<b class="big2">小</b>', '4 至 10', '1 賠 ' + ODDS.大小單雙)}${card2('<b class="big2">大</b>', '11 至 17', '1 賠 ' + ODDS.大小單雙)}`,
      '最簡單：押大小',
      '三粒骰加起來，四至十點是小，十一至十七點是大。三粒一樣就大小都輸。',
      '最簡單就係買大細。三粒骰加埋，四至十點係細，十一至十七點係大。三粒一樣，就大細通殺。',
    ],
    [
      () =>
        `${card2(die1(6), '三軍')}${card2(die1(3) + die1(3), '對子', '1 賠 ' + ODDS.對子)}${card2('<b class="big2">10</b>', '總和', '1 賠 ' + SUM[10])}`,
      '想刺激一點',
      '也可以押單一點數、對子、圍骰或者總和。越難中，賠得越多，每格都寫了賠率。',
      '想刺激啲，可以買點數、對子、圍骰，或者總和。越難中，賠得越多。每一格都寫咗賠幾多。',
    ],
    [
      () => cubes([3, 5, 6], 'dice'),
      '開骰',
      '選好金額，點格子下注，再按開骰。中了的格子會變成黃色。',
      '先揀籌碼，再撳你想買嘅格。跟住撳開骰，中咗嗰格會變黃色。',
    ],
  ],
  liar: [
    [
      () => `<span class="ihs">${hand2(0, COL[0], 1, [1, 3, 4, 4, 6])}${hand2(1, COL[1], 0, [0, 0, 0, 0, 0])}</span>`,
      '每人五粒骰',
      '骰子只有自己的手機看得到。其他人手上有什麼，就要靠估。',
      '每個人有五粒骰仔，淨係自己睇到。其他人手上有咩，就要靠估。',
    ],
    [
      () =>
        `<span class="isy">${tk2(1, COL[1])}<span class="isb"><b>5 個</b>${die1(4)}</span></span><span class="iwd"><span>${[4, 4, 4, 4, 1].map(die1).join('')}</span><b>1 是百搭，當 4</b></span>`,
      '輪流叫數',
      '估全場最少有幾多粒。叫「5 個 4」，就是說全部人的骰加起來，最少有五粒 4。1 是百搭，當什麼都可以。',
      '輪住叫數，估全場有幾多粒。好似五個四，即係話全部人加埋，最少有五粒四。一點係百搭，當咩都得。',
    ],
    [
      () =>
        `<span class="i3c">${card2(`<b class="big2">5</b>${die1(4)}`, '上一個')}${arw}${card2(`<b class="big2">5</b>${die1(6)}`, '點數大些')}${card2(`<b class="big2">6</b>${die1(2)}`, '數目多些')}</span>`,
      '一定要叫大些',
      '數目多些，或者數目一樣而點數大些，1 最大。叫齋之後，1 就不再是百搭，數目可以少一個。',
      '跟住嗰個一定要叫大啲。數目多啲，或者點數大啲。叫齋嘅話，一點就唔再係百搭。',
    ],
    [
      () => `<span class="ics">${call2('開', '不信', 1)}${call2('劈', '不信，要玩大', 2)}</span>`,
      '不信就開',
      '每次有人叫完，有幾秒讓大家決定開不開，之後就只有下一位可以開。夠數，開的人輸；不夠，叫的人輸。劈是任何時候都可以，輸贏計雙倍。',
      '唔信就撳開，全部人即刻開盅。夠數，就開嗰個輸。唔夠數，就叫嗰個輸。想玩大啲就劈，輸贏計雙倍。',
    ],
  ],
  spy: [
    [
      () => `${card2('<b class="big2">蛋撻</b>', '平民')}${card2('<b class="big2">葡撻</b>', '臥底')}`,
      '每人一個詞語',
      '大部分人拿到同一個詞，臥底拿到的有少少不同。手機不會說你是哪一邊，要自己估。',
      '每個人會收到一個詞語。大部分人都一樣，得臥底嗰個有少少唔同。你係咪臥底，要自己估。',
    ],
    [
      () =>
        `<span class="ihs">${['是甜的', '圓形的'].map((t, i) => `<span class="isy">${tk2(i + 1, COL[i + 1])}<span class="isb"><b>${t}</b></span></span>`).join('')}</span>`,
      '輪流用口形容',
      '輪到你就講一句，不可以講出詞語裡的字。講得太白，臥底會知道；講得太含糊，別人會懷疑你。講完按「我講完了」。',
      '輪到你就講一句，形容你個詞語，但係唔可以講個詞語出嚟。講得太白，臥底就會知。講完就撳一下，到下一個。',
    ],
    [
      () => `${tk2(0, COL[0], 1)}${arw}${card2(sv(SPYPIC), '投票')}`,
      '投票找臥底',
      '全部人講完就投票，最多票的人出局，並公布他是平民還是臥底。同票的人再講一次，再投。',
      '全部人講完，就喺手機投票。最多票嗰個出局，即刻知佢係咪臥底。同票就再講多次，再投過。',
    ],
    [
      () => `${card2('<b class="big2">平民</b>', '找到全部臥底')}${card2('<b class="big2">臥底</b>', '留到最後')}`,
      '怎樣才算贏',
      '全部臥底出局，平民贏。剩下的臥底和平民一樣多，臥底贏。七個人或以上會有兩個臥底。',
      '搵晒啲臥底出嚟，就平民贏。剩返嘅臥底同平民一樣多，就臥底贏。七個人開始，會有兩個臥底。',
    ],
  ],
  poker: [
    [
      () =>
        `<span class="ipk"><span class="ipr">${[33, 50, 7].map((c) => pkCard(c)).join('')}${pkCard()}${pkCard()}</span><span class="ihd">${tk2(0, COL[0], 1)}<span>${pkCard(48)}${pkCard(45)}</span></span></span>`,
      '自己兩張，中間五張',
      '每人有兩張底牌，只有自己的手機看得到。枱中間會逐步開五張牌，大家一起用。',
      '每個人有兩張底牌，淨係自己睇到。枱中間會慢慢開五張牌，大家一齊用。',
    ],
    [
      () =>
        `<span class="ipk"><span class="ipr">${[48, 50, 45, 47, 46].map((c) => pkCard(c)).join('')}</span><b class="big2">葫蘆 K 帶 A</b></span>`,
      '用最好的五張比大小',
      '自己兩張加上枱中間五張，選最好的五張來比。手機會寫明你現在是什麼牌型，忘記大小就按「牌型大小」。',
      '你嗰兩張，加埋中間五張，揀最好嘅五張嚟比。唔識睇都唔緊要，手機會寫明你而家係咩牌。',
    ],
    [
      () =>
        `<span class="ipb">${['棄牌', '跟注', '加注'].map((k, i) => card2(`<b class="big2">${k}</b>`, ['不玩這一鋪', '放一樣多', '放多一些'][i])).join('')}</span>`,
      '輪到你，有三個選擇',
      '跟注是放和別人一樣多，加注是放多一些，棄牌是不玩這一鋪。沒有人下注時，可以過牌，不用放錢。',
      '輪到你，可以跟注、加注，或者棄牌。如果冇人落注，就可以過牌，唔使畀錢。',
    ],
    [
      () =>
        `<span class="ipk"><span class="ipw">${who2(1, COL[1], '本金 100')}${who2(2, COL[2], '本金 1000')}</span><b class="big2">最多贏 100</b></span>`,
      '本金不用一樣',
      '每人按自己的預算填本金，中途可以加。不夠錢跟也可以全下，但你放了多少，就最多贏每人多少。',
      '每個人帶幾多錢玩都得，中途都可以加。唔夠錢跟，可以全下。但係你放幾多，就最多贏每個人幾多。',
    ],
  ],
  board: [
    [
      () => [0, 9, 2, 3].map((k, i) => tk2(S.av[i] ?? k, COL[i], !i)).join(''),
      '目標：做最有錢的人',
      '輪流擲骰，由澳門北區出發，過大橋去香港玩，再坐船返澳門。玩完所有輪數，總資產最高的人就贏。',
      '大家輪流擲骰仔，由澳門出發，過大橋去香港玩，再坐船返嚟。玩到最後，最有錢嗰個就係贏家！',
    ],
    [
      () => `${sv(TK[4][1])}${arw}${card2(sv(IC[C[8][4]]), C[8][0], C[8][2] + ' 元')}`,
      '停在空舖：買不買？',
      '停在沒有主人的舖位，會問你要不要買。不買的話，就公開拍賣。',
      '停喺冇人買嘅舖，就會問你買唔買。你唔要，就拎出嚟拍賣。',
    ],
    [
      () => `${tk2(1, COL[1])}${chip2('租', '#c9302b')}${arw}${tk2(0, COL[0], 1)}`,
      '收租',
      '別人停在你的舖位，就要付租給你。你停在別人的舖位，也要付租。',
      '人哋停喺你間舖，就要交租畀你。你停喺人哋間舖，一樣要交租。',
    ],
    [
      () => [1, 2, 3, 4].map((l) => HOUSE(l)).join(''),
      '起樓，租金更高',
      '同一種顏色有兩間，就可以起樓，每回合起一層。最多三層，再起就變成大酒樓。輪到你又起得樓，畫面會提醒你。',
      '同一隻色有兩間舖，就起得樓，每個回合起一層。最多三層，再起就變大酒樓，收租收到笑。',
    ],
    [
      () => [1, 0, 4].map((i) => card2(sv(IC[NEWS[i][3]]), NEWS[i][0])).join(''),
      '每輪一件全城大事',
      '例如黃金周租金雙倍，八號風球全部停業。按看效果，就知道對你有什麼影響。',
      '每一輪都有件大事。好似黃金周，租金雙倍；八號風球，全部停業。撳入去睇，就知同你有咩關係。',
    ],
    [
      () =>
        `${card2(sv(IC[FINAL[0][3]]), '租金')}${arw}${FINAL.map((e) => e[5].rent)
          .filter(Boolean)
          .map((x, k) => chip2('×' + x, ['#e0a01f', '#e07b1f', '#c9302b'][k]))
          .join('')}`,
      '最後幾輪：收爐倒數',
      '租金愈來愈貴，還有清倉拍賣和搶獎池。落後的人有機會追上，最後一輪才分勝負。',
      '最後幾輪，叫做收爐倒數。租金愈嚟愈貴，仲有清倉拍賣同搶獎池。未到最後，都唔知邊個贏。',
    ],
    [
      () => `<span class="isq">${tk2(S.av[0], COL[0], 1)}</span>`,
      '你在哪裡？',
      '發光的格子，和掛著你字的棋子，就是你的位置。每人的位置也寫在上面的玩家欄。',
      '唔知自己喺邊？發光嗰格就係你。你隻棋上面有個「你」字。',
    ],
  ],
};
const NOI = (() => {
  try {
    return localStorage.getItem('lunarbox-nointro');
  } catch {
    return 0;
  }
})();
// 聲音：預先錄好的粵語／國語，檔名是 audio/[cmn/]遊戲名＋頁數.mp3。改了文字就要重新錄，見 docs/EDITING.md
const voice = (() => {
  const kept = {}; // 已下載的
  let src = null,
    turn = 0; // 換頁快時，只播最後要的那一段
  const load = (id) => {
    const k = (Lang.on() ? 'cmn/' : '') + id;
    return (kept[k] ||= fetch(`audio/${k}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => ac.decodeAudioData(b))
      .catch(() => delete kept[k] && null));
  };
  const v = {
    id: '',
    on: false,
    stop() {
      turn++;
      if (src) {
        src.onended = null;
        src.stop();
        src = null;
      }
      v.on = false;
      volSet('bgm', 1, 0.6);
    },
    // 瀏覽器不准網頁在使用者按過畫面之前發聲。被擋時回傳 false，由按鈕提示
    async play(id, next) {
      if (window.LB_ALONE || !audioOn()) return true; // 合成單檔沒有音檔，只顯示文字
      v.stop();
      const t = turn;
      if (ac.state !== 'running') await Promise.race([ac.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 300))]);
      if (ac.state !== 'running') return false;
      const buf = await load(id);
      if (!buf || t !== turn || document.hidden) return true;
      src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(outOf('say'));
      src.onended = v.stop;
      volSet('say', 1, 0.001);
      volSet('bgm', LOW, 0.12); // 朗讀時音樂調低
      src.start();
      Object.assign(v, { id, on: true });
      if (next) load(next);
      return true;
    },
  };
  document.addEventListener('visibilitychange', () => document.hidden && v.stop());
  return v;
})();
const LOW = 0.15; // 朗讀時，音樂剩下平時的幾成
const hush = () => voice.stop();
function introOpen(h) {
  if (!INTRO[h] || document.querySelector('dialog')) return;
  clearTimeout(tm);
  let n = 0;
  const L = INTRO[h],
    e = document.createElement('dialog');
  e.id = 'intro';
  e.setAttribute('aria-label', '玩法介紹');
  document.body.append(e);
  let held = false; // 自動讀被瀏覽器擋住，等使用者按
  const say = async (must) => {
      if (!must && !S.say) return;
      const ok = await voice.play(h + (n + 1), L[n + 1] && h + (n + 2));
      if (held !== !ok && e.isConnected) {
        held = !ok;
        show();
      }
    },
    show = () => {
      const [a, t, d0, y] = L[n];
      e.innerHTML = `<div class="ia">${a()}</div><div class="itx" aria-live="polite"><h2>${t}</h2><p>${Lang.on() ? d0 : y || d0}</p></div><div class="idt" aria-label="第 ${n + 1} 頁，共 ${L.length} 頁">${L.map((_, k) => `<i class="${k === n ? 'on' : ''}"></i>`).join('')}</div>${!window.LB_ALONE ? `<div class="row ivo"><button data-v="r" class="${held ? 'go x' : ''}">${held ? '撳一下，聽粵語介紹' : '再讀一次'}</button><button data-v="t" aria-pressed="${S.say}">自動讀：${S.say ? '開' : '關'}</button></div>` : ''}<div class="row"><button data-v="${n ? 'b' : 'x'}">${n ? '上一頁' : '跳過'}</button><button class="go x" data-v="n">${n < L.length - 1 ? '下一頁' : '開始玩'}</button></div>`;
    };
  e.addEventListener('click', (v) => {
    const b = v.target.closest('[data-v]');
    if (!b) return;
    const k = b.dataset.v;
    if (k === 'x' || (k === 'n' && n === L.length - 1)) return e.close();
    if (k === 'n' || k === 'b') {
      n += k === 'n' ? 1 : -1;
      hush();
      show();
      say();
    } else if (k === 't') {
      S.say = !S.say;
      keep();
      S.say ? say() : hush();
      show();
    } else say(1);
    e.querySelector(`[data-v="${k}"]`)?.focus();
  });
  e.addEventListener('close', () => {
    hush();
    e.remove();
    S.seen[h] = 1;
    keep();
    if (cur() === 'board' && !anim) upd();
  });
  show();
  e.showModal();
  e.querySelector('.go').focus();
  say();
}
const introAuto = () => {
  const h = cur();
  if (!NOI && INTRO[h] && !S.seen[h] && !busy && (h !== 'board' || (inRoom() ? !BD.on : !(NET.on && !NET.test) && S.board?.ph === 'pick')))
    introOpen(h);
};
addEventListener('hashchange', () => document.getElementById('intro')?.close());
