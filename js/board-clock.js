// 行大運的回合計時：頂部的倒數、改時間、時間到由系統代行
// 計算在 js/clock-rules.js。真人房間用伺服器送來的 CK，測試模式用這部手機自己計的 CKS
let CK = null,
  CKS = null,
  ckBeep = 0; // 上一次「滴」是剩幾多秒
const AWAY = 15, // 離線的人，多少秒後代行
  LAST = 12, // 拍賣沒有人再出價，多少秒後成交
  HURRY = 10, // 剩多少秒開始轉紅色
  NUDGE = 60, // 不限時的時候，多少秒沒有動作，其他人可以幫手行一步
  // 要按「繼續」或者等大家的階段，最多等多少秒。娛樂場和馬場下注另外計（ClockRules.BET）
  SHARED = { deal: 60, news: 30, offer: 30, cas2: 20, race2: 20 };
let BT = { k: '', used: 0, at: 0 }; // 測試模式：下注用了多少毫秒
const ckNow = () => (RB() ? CK : CKS),
  ckSec = () => ClockRules.sec(S.board),
  secName = (n) => (n ? `${n} 秒` : '不限時');
function clockTake(m) {
  if (m.time) CK = ClockRules.shift(m.time, Date.now());
}

/* ---------- 還有幾多秒 ---------- */
const bdWho = () => (S.board.egg ? Math.max(0, egSeat(S.board, S.board.egg.f)) : S.board.ph === 'offer' ? S.board.offer.j : S.board.turn);
// 娛樂場和馬場：下注還有多少秒。每部手機都用伺服器的時間，所以一齊夠鐘
const betOn = (B) => ClockRules.bets(B) && !B.egg;
function betLeft() {
  const B = S.board,
    c = ckNow();
  if (!RB()) return Math.max(0, ClockRules.BET - BT.used / 1000);
  return c?.g === B.gid ? Math.min(ClockRules.BET, ClockRules.BET - (Date.now() - c.pa) / 1000) : ClockRules.BET;
}
const betClock = () => (S.board.hold ? '已暫停' : `仲有 <b>${Math.max(0, Math.ceil(betLeft()))}</b> 秒`);
/* ---------- 大家看完才繼續 ----------
   每部手機見到卡片夠耐，就自動報「看完了」，不用按。全部在線的人看完，才可以去下一步。
   不等離線的人；分頁在背景的人最多等 ClockRules.SEE 秒 */
let SEE = { k: '', at: 0 };
const seeOn = (B) => !!B?.seen && !B.egg && B.seen.k === ClockRules.keyOf(B),
  // 這部手機由見到卡片到現在，多少秒
  seeAge = () => (SEE.at ? (Date.now() - SEE.at) / 1000 : 0),
  // 要看多少秒
  seeNeed = (B) =>
    B.ph === 'show'
      ? showTime(B.sh).all + (calm() ? 4 : 3)
      : B.ph === 'news'
        ? fin().on || B.hist?.[0]?.d.some(Boolean)
          ? 2.5
          : 1.5
        : B.cas || B.race
          ? 5 // 開骰或者跑馬約兩秒半，之後睇輸贏
          : B.bill?.won && !B.bill.s
            ? 3.2
            : 2,
  seeWait = () => {
    const B = S.board;
    if (!seeOn(B)) return false;
    return RB() ? ClockRules.unseen(bdTurnBack(B), CK, NET.online, Date.now()) : B.ph === 'show' && seeAge() < showTime(B.sh).all;
  };
// unseen 用座位的原本次序；這裡只需要 ids 和 rd 對得上
const bdTurnBack = (B) => ({ ...B, ids: B.ids.map((_, i) => bdPid(i)) });
// 畫卡片時叫：第一次見到就開始計
function seeStart(B) {
  if (!seeOn(B) || document.hidden) return;
  const k = [B.gid, B.round, B.mv?.k, B.seen.k].join('/');
  if (SEE.k !== k) SEE = { k, at: Date.now() };
}
function seeTick(B) {
  if (BD.spec || !seeOn(B) || B.seen.rd[0] || document.hidden || ckOpen() || !document.querySelector('.cbox > .crd, .dockb .bres')) return;
  seeStart(B);
  if (seeAge() < seeNeed(B)) return;
  B.seen.rd[0] = 1;
  bdSync();
}
// 分頁在背景時出現的卡片，回來再由頭播
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.readyState !== 'loading' && cur() === 'board' && seeOn(S.board) && !anim) draw();
});
// 「繼續」的位置：未看完時寫明在等
const goSee = (a, t) => (seeWait() ? `<button class="go" disabled>${RB() ? '等大家睇完…' : '睇緊…'}</button>` : goOr(a, t));

// 這個階段的時限，未計離線
function ckLeft() {
  const B = S.board,
    c = ckNow(),
    n = ckSec(),
    now = Date.now();
  if (betOn(B)) return betLeft();
  if (!c || !n || c.g !== B.gid) return Infinity;
  const since = (now - c.pa) / 1000;
  if (ClockRules.runs(B)) {
    const x = ClockRules.left(c, now) / 1000;
    return x > 0 ? x : Math.min(0, x) + Math.max(0, 1.8 - since); // 代行時每一步停一停，大家看得清楚
  }
  if (!RB()) return Infinity;
  const max = SHARED[B.ph];
  return max ? max - since : Infinity;
}
// 還有多少秒代行。沒有倒數就回傳 Infinity
function bdLeft() {
  const B = S.board,
    now = Date.now(),
    since = (now - BD.t0) / 1000,
    gone = !bdLive(bdWho());
  // 離線由斷線那刻起計，否則稍為斷一斷線就會即時被代行
  BD.off = gone ? BD.off || now : 0;
  if (bdGone(B.turn) && ClockRules.runs(B)) return 1.5 - since;
  if (B.hold || B.ph === 'over') return Infinity;
  if (B.egg) return Math.min(15 - since, gone ? 5 - (now - Math.max(BD.t0, BD.off)) / 1000 : 15);
  if (seeWait()) return Math.max(0, ClockRules.SEE(B) - (now - (CK?.pa || now)) / 1000);
  if (B.ph === 'show') return 9 - since;
  // 個個在線的人都決定了，稍等一下就開始；離線的人不等
  if (betOn(B)) return S.names.some((_, j) => bdLive(j) && !(B.cas || B.race).rd[j]) ? betLeft() : 0.8 - since;
  if (B.ph === 'auc') return LAST - since;
  if (B.ph === 'bill' && B.bill.s < 2) return (B.bill.s ? 20 : 0.4) - since;
  if (B.ph === 'bill') return gone ? AWAY - since : 20 - since;
  return Math.min(ckLeft(), gone ? (B.auto ? 3 : AWAY) - (now - Math.max(BD.t0, BD.off)) / 1000 : Infinity);
}

/* ---------- 頂部的一行 ---------- */
const CLOCK =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 1h6v4h-6Z" fill="currentColor"/><circle cx="16" cy="18" r="11" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16 11v7l5 3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
function ckFace() {
  const B = S.board,
    w = bdWho(),
    me = !w && !BD.spec,
    gone = !bdLive(w),
    left = RB() ? bdLeft() : ckLeft(),
    turn = ClockRules.runs(B),
    c = ckNow(),
    who = me ? '輪到你' : E(S.names[w]),
    s = Math.max(0, Math.ceil(left)),
    face = (t, d, cls = '', p = 1) => ({
      h: `${CLOCK}<span><small>${t}</small><b>${d}</b></span><i style="width:${(p * 100).toFixed(1)}%"></i>`,
      cls,
    });
  if (B.hold) return face(who, '已暫停', 'stop');
  if (B.egg) return face('搵到彩蛋', '等一等');
  if (B.ph === 'auc' && RB()) return face(B.auc.by < 0 ? '等人出價' : '一次…兩次…', `${s} 秒`, '', left / LAST);
  if (B.ph === 'bill') return face('新勝利', '搶埋單');
  if (B.ph === 'show') return face(NW(B.news)[0], '大家一齊睇');
  if (betOn(B)) {
    const n = Math.max(0, betLeft());
    return face('大家落注', `${Math.ceil(n)} 秒`, n <= HURRY ? 'low' : 'me', n / ClockRules.BET);
  }
  if (gone) return bdGone(w) ? face(`${who}已離開`, '轉下一位', 'stop') : face(`${who}離線`, `${s} 秒後代行`, 'stop');
  if (!turn || (!RB() && w)) return face(me ? '你' : who, me ? '睇一睇' : '行動中');
  if (left === Infinity) return face(who, '不限時', me ? 'me' : '');
  return face(who, `${s} 秒`, s <= HURRY ? 'low' : me ? 'me' : '', Math.max(0, Math.min(1, left / (ckSec() + (c?.add || 0) / 1000))));
}
// 中間的位置：平時是排名或獎池，有需要時換成按鈕，所以畫面不會上下跳
function ckMid() {
  const B = S.board,
    w = bdWho(),
    me = !w && !BD.spec,
    turn = ClockRules.runs(B),
    left = ckLeft(),
    b = (a, t) => `<button data-a="${a}">${t}</button>`;
  if (B.hold && !BD.spec) return b('hold', '繼續');
  if (!B.hold && !B.egg && turn && !BD.spec) {
    if (RB() && !bdLive(w) && !bdGone(w)) return b('hold', '等佢');
    if (left < 21 && me && !ckNow()?.add) return b('more', `加 ${ClockRules.MORE} 秒`);
    if (left < 21 && !me && RB()) return b('hold', '等佢');
  }
  if (
    RB() &&
    !BD.spec &&
    w &&
    !ckSec() &&
    !B.egg &&
    !['auc', 'bill', 'show', 'over', 'cas', 'race'].includes(B.ph) &&
    Date.now() - BD.t0 > NUDGE * 1000
  )
    return b('nudge', '幫佢行一步');
  // 手機：資產排名。電腦的排名在右邊；地圖上看得見獎池，就不用再寫一次
  if (!bigScreen()) return `<button class="rkb" data-a="ranks" aria-label="資產排名">排名</button>`;
  return zf[1] < 1.01 ? '' : `<button data-a="guide" data-i="pot">獎池 <b>${f(potLook())}</b></button>`;
}
function clockBar(B) {
  if (B.ph === 'over') return '';
  const x = ckFace();
  return `<div class="tbar" id="tbar"><button id="ck" class="ck ${x.cls}" data-a="clock" aria-label="回合時間，按一下可以改">${x.h}</button>${BD.spec ? '' : `<button class="myl" data-a="who" data-i="0" aria-pressed="${B.who === 0}">我的舖</button>`}<span id="idle">${ckMid()}</span><button data-a="guide" data-i="">規則</button></div>`;
}
function ckPaint() {
  const e = document.getElementById('ck'),
    m = document.getElementById('idle');
  for (const g of document.querySelectorAll('.crd [data-see], .dockb [data-see]')) {
    const [a, t] = g.dataset.see.split('|'),
      h = goSee(a, t);
    if (g._h !== h) g.innerHTML = g._h = h;
  }
  if (!e || !m) return;
  const x = ckFace(),
    h = ckMid();
  if (e._h !== x.h) e.innerHTML = e._h = x.h;
  e.className = 'ck ' + x.cls;
  if (m._h !== h) m.innerHTML = m._h = h;
  const t = document.getElementById('betT');
  if (t) {
    t.innerHTML = betClock();
    t.classList.toggle('low', betLeft() <= HURRY);
    const k = Math.ceil(betLeft());
    if (k <= 5 && k > 0 && k !== BT.beep && !S.board.hold) snd('tick');
    BT.beep = k;
  }
  idleTurn();
  // 自己快夠鐘：最後五秒「滴」，剩十秒時震一震
  const left = ckLeft(),
    s = Math.ceil(left);
  if (bdWho() || BD.spec || anim || S.board.hold || !ClockRules.runs(S.board) || s > HURRY || s < 1) return (ckBeep = 0);
  if (s === ckBeep) return;
  if (!ckBeep) {
    try {
      navigator.vibrate?.([80, 60, 80]);
    } catch {}
  }
  ckBeep = s;
  if (s <= 5) snd('tick');
}

// 輪到自己擲骰、買舖或者落注，但一直沒動作：早一點提醒一次（js/idle.js）
function idleTurn() {
  const B = S.board,
    c = B.cas || B.race,
    bet = betOn(B) && !c.rd[0],
    mine = !BD.spec && !anim && !B.hold && (bet || (!bdWho() && ClockRules.runs(B)));
  idleHint(
    mine ? ['board', B.gid, B.round, B.ph, bet ? '' : B.mv?.k].join('/') : '',
    bet ? betLeft() : ckLeft(),
    bet ? ClockRules.BET : ckSec() || Infinity,
    '#ck, .crd .go, .dock .go',
  );
}

/* ---------- 輪到你 ----------
   輪到自己那一刻：叮噹兩聲、震一震、地圖中間寫「輪到你！」。分頁在背景時，標題會閃 */
const TITLE = document.title;
let myT = '', // 已經提過什麼：turn 是輪到你，bet 是落注
  myTab = 0;
const MYT = { turn: '輪到你！', bet: '大家落注！' };
function turnFx() {
  const B = S.board,
    c = B?.cas || B?.race,
    want =
      !onBoard() || BD.spec || ['over', 'pick'].includes(B.ph)
        ? ''
        : betOn(B)
          ? c.rd[0]
            ? ''
            : 'bet'
          : !B.turn && B.ph === 'roll'
            ? 'turn'
            : '';
  if (!want) {
    if (!onBoard() || B.turn || c) myT = '';
    return turnOff();
  }
  if (myT === want || anim) return;
  myT = want;
  snd('turn');
  try {
    if (!S.mute) navigator.vibrate?.([120, 80, 120]);
  } catch {}
  if (document.hidden) {
    let k = 0;
    clearInterval(myTab);
    const flip = () => (document.title = k++ % 2 ? TITLE : MYT[want]);
    flip();
    myTab = setInterval(flip, 1000);
  } else if (want === 'turn' || document.querySelector('dialog[open]')) turnShow();
  else noteOff('myturn'); // 落注的面板和倒數已經寫了，地圖不再彈一次
}
function turnShow() {
  document.getElementById('myturn')?.remove();
  const e = document.createElement('button');
  e.id = 'myturn';
  e.type = 'button';
  e.setAttribute('role', 'status');
  e.innerHTML = `${tkn(0, 'big')}<b>${MYT[myT] || MYT.turn}</b>`;
  e.onclick = turnOff;
  noteAdd(e, 1600, turnOff);
}
function turnOff() {
  clearInterval(myTab);
  if (document.title !== TITLE) document.title = TITLE;
  noteOff('myturn');
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || (document.title === TITLE && !myTab)) return;
  clearInterval(myTab);
  myTab = 0;
  document.title = TITLE;
  if (myT && onBoard()) turnShow();
});
addEventListener('hashchange', turnOff);

/* ---------- 每四分一秒看一次 ---------- */
// 打開規則或者改時間的時候，不阻其他人繼續
const ckOpen = () => document.querySelector('dialog:not([data-stay])');
function clockTick() {
  const B = S?.board;
  if (!onBoard() || ['pick', 'over'].includes(B.ph)) return;
  if (!RB()) {
    // 測試模式：看規則、離開畫面、播動畫時都不計時
    if (NET.on && inRoom()) return;
    CKS = ClockRules.step(CKS, B, Date.now(), {
      live: !B.turn && !anim && !document.hidden && !document.querySelector('dialog'),
      auto: !!BD.auto,
      anim: false,
    });
    if (B.turn) {
      BD.auto = 0;
      if (!tm && !anim && !document.hidden && !document.querySelector('dialog') && !B.egg && ['roll', 'buy', 'shop', 'card'].includes(B.ph))
        bots();
    }
    if (betOn(B)) {
      const k = `${B.gid}/${B.mv?.k}/${B.ph}`,
        now = Date.now();
      if (BT.k !== k) BT = { k, used: 0, at: now };
      else if (!anim && !document.hidden && !document.querySelector('dialog')) BT.used += Math.min(1000, now - BT.at);
      BT.at = now;
      ckPaint();
      if (betLeft() <= 0) {
        A.croll();
        draw();
      }
      return;
    }
    ckPaint();
    if (!B.turn && ClockRules.runs(B) && !anim && !document.hidden && !document.querySelector('dialog') && ckLeft() <= 0) bdAuto();
    return;
  }
  if (anim || BD.fly || NET.st !== 'on') return;
  if (BD.ask) return Date.now() - BD.ask.at > 4000 && bdAsk();
  seeTick(B);
  if (BD.fly) return;
  const left = bdLeft();
  ckPaint();
  if (BD.spec) return;
  // 夠鐘前一刻：擺了注而未按「落好注」，當作落好
  const c = betOn(B) && (B.cas || B.race);
  if (c && !c.rd[0] && !B.hold && betSum(c.my) && left < 1.6 && !BD.fly) {
    action('croll')({});
    return draw();
  }
  // 幾部手機錯開半秒，由最先的一部代行
  const seats = RoomRules.seated(B).filter((id) => NET.online.includes(id)),
    rank = Math.max(0, seats.indexOf(NET.me));
  if (left <= -rank * 0.6 && !ckOpen()) bdAuto();
}
addEventListener('DOMContentLoaded', () => setInterval(clockTick, 250)); // 等全部檔案載入

/* ---------- 選時間 ---------- */
const secBtns = (now) =>
  `<div class="row wrap secs" role="group" aria-label="每回合時間">${ClockRules.OPTIONS.map((n) => `<button data-a="sec" data-i="${n}" aria-pressed="${now === n}">${secName(n)}</button>`).join('')}</div>`;
// 開局前
const secPick = () =>
  `<h2>每回合幾多時間？</h2>${secBtns(ClockRules.sec(S))}<p class="fh">${
    ClockRules.sec(S) ? `夠鐘未行，系統會代你行。真係諗唔切，可以加 ${ClockRules.MORE} 秒。玩緊都可以改。` : '唔會催人，玩緊都可以改。'
  }</p>`;
function clockOpen() {
  const B = S.board,
    now = ckSec();
  sheet(
    `<h2>每回合幾多時間？</h2>${BD.spec ? `<p>而家係${secName(now)}。</p>` : secBtns(now)}<p>${RB() ? '改咗之後，全部人即刻用新時間，今個回合由頭計過。' : '改咗之後，今個回合由頭計過。'}</p>${guideClock()}<button class="go" data-x="1">返回遊戲</button>`,
    '每回合時間',
    1,
  );
  document.getElementById('evd')?.addEventListener('click', (v) => {
    const b = v.target.closest('[data-a=sec]');
    if (!b) return;
    if (!action('sec')(b.dataset)) draw();
    document.querySelectorAll('#evd [data-a=sec]').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.i === ckSec()));
  });
}
const CKA = {
  sec(d) {
    const B = S.board,
      n = +d.i;
    S.sec = n;
    if (!B || (RB() ? 0 : inRoom()) || (B.sec === n && B.ph !== 'pick')) return;
    B.sec = n;
    if (B.ph !== 'pick') say(`${S.names[0]}將每回合時間改做${secName(n)}`);
  },
  clock() {
    clockOpen();
    return 1;
  },
  hold() {
    S.board.hold = S.board.hold ? 0 : 1;
  },
  more() {
    if (ClockRules.runs(S.board) && !S.board.turn) S.board.more = (S.board.more || 0) + 1;
  },
  nudge() {
    if (!ckSec() && Date.now() - BD.t0 > NUDGE * 1000) bdAuto(0);
    return 1;
  },
};
