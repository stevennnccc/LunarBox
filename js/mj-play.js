// 麻雀直接打牌畫面（雞平／鬼牌，3 人／4 人桌），真人房間和單機試玩共用。
// 規則在 js/mj-play-rules.js，牌面向量圖在 js/mj-tiles.js。
// 只屬於這部手機：sel 選中準備打出的牌、chiOpen/kongOpen 展開多選、err 錯誤提示、bot/botT 電腦出牌計時
const MJP = {
  sel: null,
  chiOpen: 0,
  kongOpen: 0,
  err: '',
  t: -1,
  ph: '',
  since: 0,
  bot: 0,
  botT: null,
  late: 0,
  gone: 0,
};
const MPR = MjPlayRules;
const MP_WIND = ['東', '南', '西', '北'];
const MP_SEAT3 = ['下家', '上家'];
const MP_SEAT4 = ['下家', '對家', '上家'];
const MP_OWN = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const mpIsBot = (id) => id < 0;
const mpAv = (p) => `<span class="av" style="border-color:${p.col}" aria-hidden="true">${avp(p.av)}</span>`;
const mpErr = () => (MJP.err ? `<p class="lerr" role="alert">${E(MJP.err)}</p>` : '');

/* ---------- 狀態與通訊 ---------- */
const mpSolo = () => {
  if (!S.mjplay || !S.mjplay.mp) {
    const mp = MPR.fresh();
    S.mjplay = { mp, sec: MPR.hidden() };
    MPR.step(mp, { a: 'sit', t: mp.t }, 1);
    const n = mp.opt?.n || 4;
    for (let i = 1; i < n; i++) MPR.step(mp, { a: 'addbot', t: mp.t }, 1);
  }
  return S.mjplay;
};

const mpRoomObj = () => (inRoom() ? look().mp || MPR.fresh() : mpSolo().mp);

const mpNow = () => {
  if (!inRoom()) {
    const { mp, sec } = mpSolo();
    const me = 1;
    const raw = Array.isArray(sec?.h?.[me]) ? sec.h[me] : [];
    const drawn = sec?.drawn && MP_OWN(sec.drawn, me) && sec.drawn[me] >= 0 ? sec.drawn[me] : -1;
    return {
      mp,
      me,
      hand: raw,
      drawn,
      live: true,
      on: () => true,
      who: (id) =>
        mpIsBot(id)
          ? {
              name: mp.bots?.[id] || `電腦 ${Math.abs(id)}`,
              av: (Math.abs(id) + 3) % 8,
              col: COL0[(Math.abs(id) + 3) % COL0.length],
              bot: true,
            }
          : { name: S.names[0] || '我', av: S.av[0] || 0, col: COL0[0], bot: false },
    };
  }
  const mp = mpRoomObj();
  const me = NET.me;
  const pkt = NET.mp && Array.isArray(NET.mp.d) ? NET.mp : null;
  const hand = pkt ? pkt.d : [];
  const drawn = pkt && typeof pkt.drawn === 'number' && pkt.drawn >= 0 ? pkt.drawn : -1;
  return {
    mp,
    me,
    hand,
    drawn,
    live: NET.st === 'on',
    on: (id) => mpIsBot(id) || NET.online.includes(id),
    who: (id) => {
      if (mpIsBot(id))
        return {
          name: mp.bots?.[id] || `電腦 ${Math.abs(id)}`,
          av: (Math.abs(id) + 3) % 8,
          col: COL0[(Math.abs(id) + 3) % COL0.length],
          bot: true,
        };
      const w = roomWho(id, { name: '玩家', av: 0 });
      return { ...w, name: w.name || '玩家', bot: false };
    },
  };
};

// mp.dealer 和 mp.turn 都是座位索引（0..p.length-1），轉換成玩家 id
const mpDealerId = (mp) => (Array.isArray(mp.p) && mp.p[mp.dealer] !== undefined ? mp.p[mp.dealer] : 0);
const mpTurnId = (mp) => (Array.isArray(mp.p) && mp.p[mp.turn] !== undefined ? mp.p[mp.turn] : 0);

// 兼容兩種私人手牌表達：drawn 與 hand 分開，或者 drawn 暫時留在 hand 最後一張
const mpSplitHand = (G) => {
  const { mp, me } = G;
  const tiles = G.hand.slice();
  let drawn = G.drawn;
  const myTurnPlay = mp.ph === 'play' && mpTurnId(mp) === me;
  if (drawn < 0 && myTurnPlay && tiles.length % 3 === 2) drawn = tiles.pop();
  const g = mp.ghostTile >= 0 ? mp.ghostTile : -1;
  tiles.sort((a, b) => {
    const ga = a === g ? 0 : 1;
    const gb = b === g ? 0 : 1;
    if (ga !== gb) return ga - gb;
    const sa = mjSuit(a);
    const sb = mjSuit(b);
    return sa !== sb ? sa - sb : a - b;
  });
  return { tiles, drawn, full: drawn >= 0 ? [...tiles, drawn] : tiles.slice() };
};

const mpSend = (o) => {
  MJP.err = '';
  const { mp } = mpNow();
  if (inRoom()) {
    if (NET.st !== 'on') {
      MJP.err = '未連線，連線後才可以打牌';
      return;
    }
    send({ k: 'mp', t: mp.t, ...o });
    return;
  }
  const s = mpSolo();
  MJP.err = MPR.step(s.mp, { ...o, t: s.mp.t }, 1, { rnd: R, sec: s.sec, now: Date.now() }) || '';
  if (typeof keep === 'function') keep();
};

const mpName = (G, id) => (id === G.me ? '你' : E(G.who(id).name));
const mpBotTag = (id, name = '') => (mpIsBot(id) && !/^電腦/.test(name) ? '<span class="mjp-badge bot">電腦</span>' : '');

const mpDeckList = (opt) => {
  const out = [];
  for (let t = 0; t < 34; t++) {
    if (opt.noHonor && t >= 27) continue;
    if (opt.n === 3 && opt.dropWan28 && t >= 1 && t <= 7) continue;
    out.push(t);
  }
  return out;
};

const mpSafeKongOpts = (mp, me, full) => {
  if (!mp.wallLeft || typeof MPR.kongOptions !== 'function') return [];
  return MPR.kongOptions(full, mp.melds?.[me] || [], mp.ghostTile >= 0 ? mp.ghostTile : -1);
};

const mpSafeCanWin = (mp, full) => {
  if (full.length % 3 !== 2 || typeof MPR.canWin !== 'function') return false;
  return !!MPR.canWin(full, mp.ghostTile >= 0 ? mp.ghostTile : -1);
};

const mpSafeTenpai = (mp, tiles) => {
  if (tiles.length % 3 !== 1 || typeof MPR.tenpai !== 'function') return [];
  return MPR.tenpai(tiles.slice(), mp.ghostTile >= 0 ? mp.ghostTile : -1, mp.opt || {});
};

const mpPendingBots = (mp) => {
  if (!mp) return [];
  if (mp.ph === 'play') {
    const tid = mpTurnId(mp);
    return mpIsBot(tid) ? [tid] : [];
  }
  if (mp.ph === 'claim') {
    const claims = mp.claims || {};
    const passed = mp.passed || [];
    const chosen = mp.chosen || {};
    return (mp.p || []).filter((id) => mpIsBot(id) && MP_OWN(claims, id) && !passed.includes(id) && !MP_OWN(chosen, id));
  }
  return [];
};

/* ---------- 狀態追蹤與音效 ---------- */
function mpTrack(G) {
  const { mp, me } = G;
  const first = MJP.t < 0 || !document.querySelector('.mjp-wrap');
  if (MJP.t !== mp.t) {
    MJP.t = mp.t;
    MJP.since = Date.now();
    MJP.sel = null;
    MJP.chiOpen = 0;
    MJP.kongOpen = 0;
    MJP.err = '';
    if (!first && (mp.ph === 'play' || mp.ph === 'claim')) {
      const myTurn = mp.ph === 'play' && mpTurnId(mp) === me;
      const myClaim = mp.ph === 'claim' && MP_OWN(mp.claims || {}, me) && !(mp.passed || []).includes(me) && !MP_OWN(mp.chosen || {}, me);
      snd(myTurn || myClaim ? 'turn' : 'put');
    }
  }
  if (MJP.ph !== mp.ph) {
    const oldPh = MJP.ph;
    MJP.ph = mp.ph;
    if (!first && mp.ph === 'end' && oldPh !== 'end') {
      const d = mp.res?.delta?.[me] || 0;
      snd(mp.res?.type === 'draw' ? 'result' : d > 0 ? 'win' : d < 0 ? 'lose' : 'result');
    }
  }
}

/* ---------- 倒數 ---------- */
const mpTick = () => {
  if (typeof cur !== 'function' || cur() !== 'mahjong' || S.mjm !== 'play' || document.hidden) return;
  const wrap = document.querySelector('.mjp-wrap');
  if (!wrap) return;
  const G = mpNow();
  const { mp, me, on } = G;
  const sec = mp.opt?.sec || 0;
  const el = wrap.querySelector('.lsec');
  if (mp.ph !== 'play' || !sec) {
    if (el && el.textContent) el.textContent = '';
    return;
  }
  if (!inRoom() && document.querySelector('dialog, #intro')) return;
  const tid = mpTurnId(mp);
  const now = Date.now() + (inRoom() ? NET.skew || 0 : 0);
  const from = mp.turnAt || mp.at || now;
  const left = Math.max(0, from + sec * 1000 - now);
  const away = !on(tid);
  MJP.gone = away ? (MJP.gone ||= Date.now()) : 0;
  const leftS = Math.ceil(left / 1000);
  const txt = away || (tid !== me && left > sec * 1000 - 10000 && left > 10000) ? '' : zh`剩 ${leftS} 秒`;
  const hot = !!txt && leftS <= 5;
  if (el && el.textContent !== txt) {
    el.textContent = txt;
    if (hot && leftS && tid === me) snd('tick');
  }
  wrap.querySelector('.mjp-felt')?.classList.toggle('hot', hot);
  const mine = tid === me;
  if (left > (mine ? 0 : -900) || Date.now() - MJP.late < 2000) return;
  if (away && Date.now() - MJP.gone < 8000) return;
  if (!inRoom() && !mine) return;
  if (Date.now() - MJP.since < 1000) return;
  if (mpIsBot(tid)) return;
  MJP.late = Date.now();
  mpSend({ a: 'late' });
  if (!inRoom()) draw();
};

/* ---------- 牌組小件 ---------- */
const mpGhostLabel = (mp) => {
  if (mp.opt?.mode !== 'ghost') return '';
  const g = mp.opt?.ghost;
  if (g === 'flip') return mp.ghostTile >= 0 ? `鬼：${MJ_NAME(mp.ghostTile)}` : '翻鬼';
  if (typeof g === 'number' && g >= 0) return `鬼：${MJ_NAME(g)}`;
  return '無鬼牌';
};

const mpBtnTile = (t, { isGhost, sel, drawn, idx, disabled, label } = {}) => {
  const cls = ['mjp-t'];
  if (isGhost) cls.push('mjp-gh');
  if (sel) cls.push('sel');
  if (drawn) cls.push('drawn');
  const nm = MJ_NAME(t) + (isGhost ? '（鬼牌）' : '');
  const aria = label || (sel ? `${nm}，已選中，再點一次打出` : nm);
  const slot = drawn ? 'd' : idx;
  return `<button type="button" class="${cls.join(' ')}" data-a="mpsel" data-i="${slot}" data-t="${t}" aria-pressed="${!!sel}" aria-label="${E(aria)}"${disabled ? ' disabled' : ''}>${mjTileSvg(t)}${isGhost ? '<em class="mjp-gm">鬼</em>' : ''}</button>`;
};

const mpMeldHtml = (m, ghostTile, owner) => {
  const typeLbl = { chi: '上', pon: '碰', ming: '明槓', an: '暗槓', add: '加槓' }[m.type] || '';
  const tiles =
    Array.isArray(m.tiles) && m.tiles.length
      ? m.tiles
      : m.type === 'chi'
        ? [m.t, m.t + 1, m.t + 2]
        : Array(m.type === 'pon' ? 3 : 4).fill(m.t);
  return `<span class="mjp-md" aria-label="${E(typeLbl + MJ_NAME(m.t))}">${tiles
    .map((t, i) => {
      const hidden = m.type === 'an' && (owner ? i === 1 || i === 2 : true);
      return mjTileHtml(hidden ? -1 : t, { cls: 'mini', ghost: !hidden && t === ghostTile });
    })
    .join('')}</span>`;
};

const mpMeldsStrip = (melds, ghostTile, owner, cls = 'mjp-melds') => {
  if (!melds || !melds.length) return '';
  return `<div class="${cls}">${melds.map((m) => mpMeldHtml(m, ghostTile, owner)).join('')}</div>`;
};

/* ---------- 準備／開局設定畫面 ---------- */
const mpOptPills = (k, items, curVal, disabled) =>
  `<div class="mjp-opt">${items
    .map(([v, lbl]) => {
      const active = String(curVal) === String(v);
      return `<button type="button" data-a="mpopt" data-k="${k}" data-v="${v}" aria-pressed="${active}"${disabled ? ' disabled' : ''}>${lbl}</button>`;
    })
    .join('')}</div>`;

const mpLobby = (G) => {
  const { mp, me, live } = G;
  const opt = mp.opt || {};
  const n = opt.n || 4;
  const mode = opt.mode || 'chicken';
  const seated = Array.isArray(mp.p) ? mp.p : [];
  const isSeated = seated.includes(me);
  const canStart = seated.length === n && live;
  const off = !live;
  const ghostVal = opt.ghost;
  const ghostPresetList = opt.noHonor
    ? [
        ['flip', '翻鬼'],
        ['custom', '自選…'],
      ]
    : [
        [33, '白板'],
        [31, '紅中'],
        [32, '發財'],
        ['flip', '翻鬼'],
        ['custom', '自選…'],
      ];
  const isCustomGhost = typeof ghostVal === 'number' && ghostVal >= 0 && (opt.noHonor || ![31, 32, 33].includes(ghostVal));

  const seatsHtml = Array.from({ length: n }, (_, i) => {
    const id = seated[i];
    if (id === undefined) {
      return `<div class="row mjp-sl emp" style="padding:6px 0"><span class="x"><b>空位 ${i + 1}</b></span>${!isSeated ? `<button type="button" data-a="mpsit"${off ? ' disabled' : ''}>入座</button>` : `<button type="button" data-a="mpaddbot"${off ? ' disabled' : ''}>加電腦</button>`}</div>`;
    }
    const p = G.who(id);
    const bot = mpIsBot(id);
    return `<div class="row mjp-sl${id === me ? ' me' : ''}" style="padding:6px 0">${mpAv(p)}<span class="x"><b>${id === me ? '我' : E(p.name)}</b> ${mpBotTag(id, p.name)}${!G.on(id) ? '<small class="lof">離線</small>' : ''}${mp.scores?.[id] ? ` <small class="num ${cl(mp.scores[id])}">${sg(mp.scores[id])}</small>` : ''}</span>${bot ? `<button type="button" data-a="mprmbot" data-i="${id}"${off ? ' disabled' : ''}>移除</button>` : id === me ? `<button type="button" data-a="mpleave"${off ? ' disabled' : ''}>離座</button>` : ''}</div>`;
  }).join('');

  return `<div class="mjp-wrap mjp-lobby">
${mpErr()}
<section class="card">
  <div class="row"><h2 class="x">打牌開局</h2><button type="button" data-a="mphelp">規則</button></div>
  <h3>玩法</h3>
  ${mpOptPills(
    'mode',
    [
      ['chicken', '雞平'],
      ['ghost', '鬼牌'],
    ],
    mode,
    off,
  )}
  <h3>人數</h3>
  ${mpOptPills(
    'n',
    [
      [3, '3 人桌'],
      [4, '4 人桌'],
    ],
    n,
    off,
  )}
  <h3>牌副設定</h3>
  <div class="mjp-opt">
    <button type="button" data-a="mpopt" data-k="noHonor" data-v="${opt.noHonor ? 0 : 1}" aria-pressed="${!!opt.noHonor}"${off ? ' disabled' : ''}>無風子</button>
    ${n === 3 ? `<button type="button" data-a="mpopt" data-k="dropWan28" data-v="${opt.dropWan28 ? 0 : 1}" aria-pressed="${!!opt.dropWan28}"${off ? ' disabled' : ''}>去二至八萬</button>` : ''}
  </div>
  ${
    mode === 'ghost'
      ? `<h3>鬼牌設定${isCustomGhost ? `（現選：${MJ_NAME(ghostVal)}）` : ''}</h3>
  <div class="mjp-opt">${ghostPresetList
    .map(([v, lbl]) => {
      if (v === 'custom') {
        return `<button type="button" data-a="mpghostpick" aria-pressed="${isCustomGhost}"${off ? ' disabled' : ''}>${isCustomGhost ? `自選：${MJ_NAME(ghostVal)}` : lbl}</button>`;
      }
      const active = String(ghostVal) === String(v);
      return `<button type="button" data-a="mpopt" data-k="ghost" data-v="${v}" aria-pressed="${active}"${off ? ' disabled' : ''}>${lbl}</button>`;
    })
    .join('')}</div>`
      : ''
  }
  <h3>底注</h3>
  ${mpOptPills(
    'base',
    (MPR.BASES || [1, 2, 5, 10, 20, 50]).map((v) => [v, v]),
    opt.base || 10,
    off,
  )}
  ${
    mode === 'chicken'
      ? `<h3>封頂</h3>${mpOptPills(
          'cap',
          (MPR.CAPS || [3, 5, 8, 10]).map((v) => [v, `${v} 番`]),
          opt.cap || 8,
          off,
        )}`
      : ''
  }
  <h3>買馬</h3>
  ${mpOptPills(
    'horses',
    (MPR.HORSES || [0, 2, 4, 6, 8]).map((v) => [v, v ? `${v} 隻` : '不買']),
    opt.horses || 0,
    off,
  )}
  ${
    (opt.horses || 0) > 0 || (opt.streakHorse || 0) > 0
      ? `<h3>馬錢</h3>${mpOptPills(
          'horseVal',
          (MPR.HORSE_VALS || [0, 2, 5, 10, 20, 50]).filter((v) => v > 0).map((v) => [v, v]),
          opt.horseVal || 10,
          off,
        )}`
      : ''
  }
  <h3>連莊加馬</h3>
  ${mpOptPills(
    'streakHorse',
    (MPR.STREAK_HORSES || [0, 1, 2]).map((v) => [v, v ? `+${v} 馬` : '不加']),
    opt.streakHorse || 0,
    off,
  )}
</section>
<section class="card">
  <div class="row"><h2 class="x">座位（${seated.length}／${n}）</h2>${!isSeated && seated.length < n ? `<button type="button" data-a="mpsit"${off ? ' disabled' : ''}>入座</button>` : seated.length < n ? `<button type="button" data-a="mpaddbot"${off ? ' disabled' : ''}>加電腦</button>` : ''}</div>
  <div class="mjp-seats">${seatsHtml}</div>
  <button type="button" class="go" data-a="mpgo"${canStart ? '' : ' disabled'}>${seated.length === n ? '開始打牌' : `還欠 ${n - seated.length} 位入座`}</button>
  ${Object.values(mp.scores || {}).some((v) => v) ? `<p class="pdu"><a class="b" href="#settle">全晚總結算</a></p>` : ''}
</section>
</div>`;
};

/* ---------- 牌局中畫面 ---------- */
const mpTopBar = (G) => {
  const { mp } = G;
  const opt = mp.opt || {};
  const ghostTxt = mpGhostLabel(mp);
  const flipTitle = opt.ghost === 'flip' && mp.flipTile >= 0 ? ` title="翻出指示牌：${MJ_NAME(mp.flipTile)}"` : '';
  const ghostPreview =
    opt.mode === 'ghost'
      ? mp.ghostTile >= 0
        ? `<span class="mjp-topg"${flipTitle}>${mjTileHtml(mp.ghostTile, { cls: 'mini', ghost: false })}<b>鬼</b></span>`
        : opt.ghost === 'flip'
          ? '<span class="mjp-topg"><b>翻鬼</b></span>'
          : `<span class="mjp-topg"><b>${ghostTxt}</b></span>`
      : `<span class="mjp-topg"><b>雞平</b></span>`;
  return `<div class="mjp-top">
    <span class="nw"><b>${MP_WIND[mp.wind || 0]}圈</b> 第 <b class="num">${mp.round || 1}</b> 局</span>
    <span class="nw">剩 <b class="num">${mp.wallLeft || 0}</b> 隻</span>
    ${ghostPreview}
    ${mp.streak > 0 ? `<span class="mjp-badge nw">連莊 ×${mp.streak}</span>` : ''}
    ${(opt.horses || 0) > 0 ? `<span class="mjp-badge nw">馬 ${opt.horses}</span>` : ''}
    <button type="button" class="mjp-helpb" data-a="mphelp" aria-label="查看打牌規則" style="min-height:28px;padding:2px 8px;font-size:12px;border-radius:999px;background:rgba(255,232,180,0.14);color:#fff6e0;border:1px solid rgba(232,190,92,0.48);box-shadow:none">規則</button>
  </div>`;
};

const mpRiverHtml = (mp, id, isLastRiver) => {
  const rv = mp.rivers?.[id] || [];
  if (!rv.length) return '<div class="mjp-rv empty" aria-hidden="true"></div>';
  return `<div class="mjp-rv">${rv
    .map((t, i) => {
      const isLast = isLastRiver && i === rv.length - 1 && mp.last?.by === id && mp.last?.t === t;
      return mjTileHtml(t, { cls: `mini${isLast ? ' mjp-last' : ''}`, ghost: t === mp.ghostTile });
    })
    .join('')}</div>`;
};

const mpSeatCard = (G, id, relLabel) => {
  const { mp } = G;
  const p = G.who(id);
  const dealer = mpDealerId(mp) === id;
  const active = mp.ph === 'play' && mpTurnId(mp) === id;
  const cnt = mp.handN?.[id] ?? 13;
  const melds = mp.melds?.[id] || [];
  const needBotBadge = mpIsBot(id) && !/^電腦/.test(p.name);
  return `<div class="mjp-seat${active ? ' now' : ''}"${active ? ' aria-current="true"' : ''}>
    <span class="avw">${mpAv(p)}${LRING}</span>
    <span class="nm">${E(p.name)}${dealer ? ' <em class="mjp-badge z">莊</em>' : ''}${needBotBadge ? ' <span class="mjp-badge bot">電腦</span>' : ''}${!G.on(id) ? ' <small class="lof">離線</small>' : ''}</span>
    <span class="meta"><span>${relLabel}</span><b class="num">${cnt}隻</b>${mp.scores?.[id] ? `<small class="num ${cl(mp.scores[id])}">${sg(mp.scores[id])}</small>` : ''}</span>
    ${mpMeldsStrip(melds, mp.ghostTile, false, 'melds')}
  </div>`;
};

const mpTableView = (G) => {
  const { mp, me } = G;
  const seated = mp.p || [];
  const n = seated.length;
  const is3 = n === 3 || mp.opt?.n === 3;
  const myIdx = Math.max(0, seated.indexOf(me));
  const oppIds = [];
  for (let i = 1; i < n; i++) oppIds.push(seated[(myIdx + i) % n]);
  const labels = is3 ? MP_SEAT3 : MP_SEAT4;
  const turnId = mpTurnId(mp);
  const isMyTurn = mp.ph === 'play' && turnId === me;
  const dealerId = mpDealerId(mp);
  const activeWho = turnId ? mpName(G, turnId) : '';
  const hasLast = !!mp.last && (mp.ph === 'claim' || (mp.ph === 'play' && !mp.hasDrawn));
  const sec = mp.opt?.sec || 0;
  const now = Date.now() + (inRoom() ? NET.skew || 0 : 0);
  const leftMs = sec ? Math.max(0, (mp.turnAt || mp.at || now) + sec * 1000 - now) : 0;
  const ringStyle = mp.ph === 'play' && sec ? `--l:${sec}s;--g:-${Math.max(0, sec * 1000 - leftMs)}ms` : '--l:0s;--g:0ms';

  const oppSlot = (idx, posCls) => {
    const id = oppIds[idx];
    if (id === undefined) return `<div class="${posCls} empty"></div>`;
    return `<div class="${posCls}" style="display:grid;gap:4px;min-width:0">${mpSeatCard(G, id, labels[idx])}${mpRiverHtml(mp, id, hasLast || mp.last?.by === id)}</div>`;
  };

  const hubText =
    mp.ph === 'claim'
      ? `<b>${mp.last ? MJ_NAME(mp.last.t) : '等決定'}</b><small>${mp.last?.by ? `${mpName(G, mp.last.by)}${mp.last.kong ? '加槓' : '打出'}` : '決定中'}</small>`
      : isMyTurn
        ? '<b class="lfi me">輪到你</b><span class="lsec num"></span>'
        : `<small>輪到</small><b class="lfi">${activeWho}</b><span class="lsec num"></span>`;

  const myRiver = mpRiverHtml(mp, me, hasLast || mp.last?.by === me);
  const { tiles, drawn, full } = mpSplitHand(G);
  const canDiscard = isMyTurn && (mp.hasDrawn || drawn >= 0 || full.length % 3 === 2);
  const myClaim = mp.ph === 'claim' && !(mp.passed || []).includes(me) && !MP_OWN(mp.chosen || {}, me) ? mp.claims?.[me] || null : null;
  const canSelfWin = isMyTurn && canDiscard && mpSafeCanWin(mp, full);
  const kongOpts = isMyTurn && canDiscard ? mpSafeKongOpts(mp, me, full) : [];
  const tenpaiTiles = !canDiscard && tiles.length % 3 === 1 ? mpSafeTenpai(mp, tiles) : [];

  // 若先前選中的牌已不在當前位置，自動清掉
  if (MJP.sel) {
    const valid = MJP.sel.slot === 'd' ? drawn === MJP.sel.t : tiles[MJP.sel.slot] === MJP.sel.t;
    if (!valid || !canDiscard) MJP.sel = null;
  }

  let actHtml = '';
  if (myClaim) {
    const chiList = Array.isArray(myClaim.chi) ? myClaim.chi : [];
    actHtml = `<div class="mjp-act">
      ${myClaim.win ? `<button type="button" class="mjp-cta" data-a="mpwin">胡</button>` : ''}
      ${myClaim.kong ? `<button type="button" class="mjp-btn-k" data-a="mpkong">槓</button>` : ''}
      ${myClaim.pon ? `<button type="button" class="mjp-btn-p" data-a="mppon">碰</button>` : ''}
      ${chiList.length ? `<button type="button" class="mjp-btn-c" data-a="mpchi">上</button>` : ''}
      <button type="button" class="mjp-btn-pass" data-a="mppass">過</button>
    </div>`;
    if (MJP.chiOpen && chiList.length > 1) {
      actHtml += `<div class="mjp-chiopts">${chiList
        .map(
          (pair) =>
            `<button type="button" data-a="mpchi" data-a1="${pair[0]}" data-b1="${pair[1]}" aria-label="用${MJ_NAME(pair[0])}和${MJ_NAME(pair[1])}上">${mjTileHtml(pair[0], { cls: 'mini' })}${mjTileHtml(pair[1], { cls: 'mini' })}</button>`,
        )
        .join('')}</div>`;
    }
  } else if (mp.ph === 'claim') {
    actHtml = `<div class="mjp-act" role="status"><span class="hint">等待其他玩家決定…</span></div>`;
  } else if (isMyTurn && canDiscard) {
    const selName = MJP.sel ? MJ_NAME(MJP.sel.t) + (MJP.sel.t === mp.ghostTile ? '（鬼）' : '') : '';
    actHtml = `<div class="mjp-act">
      ${canSelfWin ? `<button type="button" class="mjp-cta" data-a="mpwin">自摸</button>` : ''}
      ${kongOpts.length ? `<button type="button" class="mjp-btn-k" data-a="mpkong">${kongOpts.length === 1 ? (kongOpts[0].type === 'add' ? '加槓' : '暗槓') : '槓'}</button>` : ''}
      ${MJP.sel ? `<button type="button" class="mjp-cta-sm" data-a="mpdisc">打出 ${selName}</button>` : `<span class="hint">點牌選中，再點打出</span>`}
    </div>`;
    if (MJP.kongOpen && kongOpts.length > 1) {
      actHtml += `<div class="mjp-chiopts">${kongOpts
        .map(
          (o) =>
            `<button type="button" data-a="mpkong" data-t="${o.t}" aria-label="${o.type === 'add' ? '加槓' : '暗槓'}${MJ_NAME(o.t)}">${mjTileHtml(o.t, { cls: 'mini' })}<small>${o.type === 'add' ? '加槓' : '暗槓'}</small></button>`,
        )
        .join('')}</div>`;
    }
  } else {
    actHtml = `<div class="mjp-act" role="status"><span class="hint">${turnId === me ? '摸牌中…' : `等待 ${activeWho} 出牌…`}${dealerId === me ? ' <em class="mjp-badge z">莊</em>' : ''}</span></div>`;
  }

  const tenpaiHtml = tenpaiTiles.length
    ? `<div class="mjp-tenpai" aria-label="聽牌：${tenpaiTiles.map((t) => MJ_NAME(t)).join('、')}"><b>聽</b>${tenpaiTiles.map((t) => mjTileHtml(t, { cls: 'mini', ghost: t === mp.ghostTile })).join('')}</div>`
    : '';

  const handHtml = seated.includes(me)
    ? `<div class="mjp-hand" role="group" aria-label="你的手牌">${tiles
        .map((t, idx) =>
          mpBtnTile(t, {
            isGhost: t === mp.ghostTile,
            sel: MJP.sel && MJP.sel.slot === idx && MJP.sel.t === t,
            idx,
          }),
        )
        .join('')}${
        drawn >= 0
          ? mpBtnTile(drawn, {
              isGhost: drawn === mp.ghostTile,
              sel: MJP.sel && MJP.sel.slot === 'd' && MJP.sel.t === drawn,
              drawn: true,
            })
          : ''
      }</div>`
    : `<div class="mjp-act"><span class="hint">你在旁觀</span></div>`;

  return `<div class="mjp-wrap">
  ${mpTopBar(G)}
  <div class="mjp-felt${is3 ? ' p3' : ''}" style="${ringStyle}">
    ${is3 ? oppSlot(1, 's-left') + oppSlot(0, 's-right') : oppSlot(1, 's-top') + oppSlot(2, 's-left') + oppSlot(0, 's-right')}
    <div class="mjp-hub" role="status">${hubText}</div>
    <div class="s-bot" style="display:grid;gap:4px;min-width:0">${myRiver}</div>
  </div>
  <div class="dock mjp-dk${isMyTurn || myClaim ? ' my' : ''}">
    ${mpErr()}
    ${actHtml}
    ${tenpaiHtml}
    ${mpMeldsStrip(mp.melds?.[me] || [], mp.ghostTile, true, 'mjp-mymelds')}
    ${handHtml}
  </div>
</div>`;
};

/* ---------- 一局結算畫面 ---------- */
const mpEndView = (G) => {
  const { mp, me } = G;
  const res = mp.res || { type: 'draw', delta: {}, kongDelta: {}, horses: [] };
  const isDraw = res.type === 'draw';
  const seated = mp.p || [];
  const typeLabel = { zimo: '自摸', ron: '出銃', qiang: '搶槓胡', draw: '流局' }[res.type] || '胡牌';
  const winnerId = res.winner;
  const winner = !isDraw && winnerId !== undefined ? G.who(winnerId) : null;
  const winMelds = !isDraw && winnerId !== undefined ? res.melds || mp.melds?.[winnerId] || [] : [];
  const winHand = Array.isArray(res.hand) ? res.hand.slice() : [];
  const horses = Array.isArray(res.horses) ? res.horses : [];
  const hits = horses.filter((h) => h.hit).length;
  const opt = mp.opt || {};
  const delta = res.delta || {};
  const kongDelta = res.kongDelta || {};
  const zimoTxt = seated.length === 3 ? '兩家分付' : '三家分付';

  const sortedWinHand = winHand.slice();
  const winTileIdx = res.winTile >= 0 ? sortedWinHand.indexOf(res.winTile) : -1;
  if (winTileIdx >= 0) sortedWinHand.splice(winTileIdx, 1);
  sortedWinHand.sort((a, b) => {
    const ga = a === mp.ghostTile ? 0 : 1;
    const gb = b === mp.ghostTile ? 0 : 1;
    if (ga !== gb) return ga - gb;
    const sa = mjSuit(a);
    const sb = mjSuit(b);
    return sa !== sb ? sa - sb : a - b;
  });

  const rowsHtml = seated
    .map((id) => {
      const p = G.who(id);
      const d = delta[id] || 0;
      const kd = kongDelta[id] || 0;
      const tot = mp.scores?.[id] || 0;
      return `<div class="row${id === me ? ' me' : ''}">
        ${mpAv(p)}
        <span class="x"><b>${id === me ? '我' : E(p.name)}</b> ${mpBotTag(id, p.name)}${mpDealerId(mp) === id ? ' <em class="mjp-badge z">莊</em>' : ''}${kd ? ` <small class="num">槓 ${sg(kd)}</small>` : ''}</span>
        <span class="num">
          <b class="${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d ? sg(d) : '0'}</b>
          <br><small>總 ${sg(tot)}</small>
        </span>
      </div>`;
    })
    .join('');

  return `<div class="mjp-wrap mjp-end">
  ${mpTopBar(G)}
  ${mpErr()}
  <section class="card mjp-res">
    ${
      isDraw
        ? `<h2>流局</h2><p class="sm">牌牆已摸完，無人胡牌。</p>`
        : `<div class="row" style="justify-content:flex-start">${mpAv(winner)}<div class="x"><h2>${winnerId === me ? '你贏了' : zh`${E(winner.name)}贏了`} <span class="mjp-badge">${typeLabel}</span></h2><p class="sm">${res.type === 'zimo' ? zimoTxt : res.from !== undefined ? zh`${mpName(G, res.from)} 出銃` : ''}${opt.mode === 'chicken' ? ` · ${res.fan || 0} 番` : ''}</p></div></div>
    ${res.names?.length ? `<div class="row wrap" style="justify-content:flex-start">${res.names.map((nm) => `<span class="mjp-badge">${E(nm)}</span>`).join('')}</div>` : ''}
    <div class="mjp-winhand" style="display:grid;gap:6px">
      ${mpMeldsStrip(winMelds, mp.ghostTile, true, 'mjp-mymelds')}
      <div style="display:flex;flex-wrap:wrap;gap:2px;align-items:flex-end">${sortedWinHand.map((t) => mjTileHtml(t, { cls: 'mini', ghost: t === mp.ghostTile })).join('')}${res.winTile >= 0 ? mjTileHtml(res.winTile, { cls: 'mini mjp-last', drawn: true, ghost: res.winTile === mp.ghostTile }) : ''}</div>
    </div>
    ${
      horses.length
        ? `<h3>買馬開獎（中 ${hits} 隻 × ${opt.horseVal || 0}）</h3>
    <div class="mjp-horses">${horses
      .map(
        (h) =>
          `<div class="${h.hit ? 'hit' : ''}">${mjTileHtml(h.t, { cls: 'mini', ghost: h.t === mp.ghostTile })}${h.hit ? '<b>中馬</b>' : '<small>未中</small>'}</div>`,
      )
      .join('')}</div>`
        : ''
    }
    <div class="row wrap" style="justify-content:flex-start;font-size:13px">
      <span>底注 <b class="num">${opt.base || 0}</b></span>
      <span>${opt.mode === 'chicken' ? `番數 <b class="num">${res.fan || 0}</b>` : '鬼牌胡'}</span>
      ${res.basePay ? `<span>胡牌 <b class="num">${f(res.basePay)}</b></span>` : ''}
      ${res.horsePay ? `<span>馬錢 <b class="num">${f(res.horsePay)}</b></span>` : ''}
    </div>`
    }
    <h3>今局分數</h3>
    ${rowsHtml}
    <div class="row wrap">
      <button type="button" class="go x" data-a="mpnext"${G.live ? '' : ' disabled'}>下一局</button>
      <button type="button" class="ghost dng${S.sure === 'mpclose' ? ' sure' : ''}" data-a="mpclose"${G.live ? '' : ' disabled'}>${S.sure === 'mpclose' ? '再按一次收枱' : '收枱'}</button>
    </div>
    ${Object.values(mp.scores || {}).some((v) => v) ? `<p class="pdu"><a class="b" href="#settle">全晚總結算</a></p>` : ''}
  </section>
</div>`;
};

/* ---------- 主入口 ---------- */
function mjPlayView() {
  const G = mpNow();
  mpTrack(G);
  const { ph } = G.mp;
  const sw = typeof mjModeSw === 'function' ? mjModeSw() : '';
  const body = ph === 'play' || ph === 'claim' ? mpTableView(G) : ph === 'end' ? mpEndView(G) : mpLobby(G);
  return `${head('麻雀開枱')}${sw}${body}`;
}

/* ---------- 彈窗：自選鬼牌 & 規則 ---------- */
function mpOpenGhostPick() {
  const { mp } = mpNow();
  const opt = mp.opt || {};
  const list = mpDeckList(opt);
  const curG = opt.ghost;
  openPop(
    'mjpgp',
    '揀選鬼牌',
    `<h2>揀選鬼牌</h2><p class="sm">鬼牌可以當任何牌胡牌，但不可以上、碰或槓。</p>
    <div class="mjp-opt" style="margin-bottom:8px">
      <button type="button" data-v="flip" aria-pressed="${curG === 'flip'}">翻鬼（開局翻牌）</button>
      <button type="button" data-v="-1" aria-pressed="${curG === -1}">無鬼牌</button>
    </div>
    <div class="mjp-gpick">${list
      .map(
        (t) =>
          `<button type="button" data-v="${t}" aria-pressed="${curG === t}" aria-label="${MJ_NAME(t)}">${mjTileHtml(t, { cls: 'mini', ghost: curG === t })}<small>${MJ_NAME(t)}</small></button>`,
      )
      .join('')}</div>
    <button type="button" class="go" data-v="x" style="margin-top:10px">返回</button>`,
    {
      onPick: (v) => {
        if (!v || v === 'x') return;
        mpSend({ a: 'opt', ghost: v === 'flip' ? 'flip' : +v });
        draw();
      },
    },
  );
}

function mpOpenHelp() {
  openPop(
    'mjph',
    '打牌規則',
    `<h2>直接打牌規則</h2>
    <ul>
      <li><b>操作</b>：輪到自己時，點一下手牌會升起顯示牌名，再點同一隻或按「打出」即可出牌。</li>
      <li><b>雞平</b>：可以上、碰、槓、胡。按簡易廣東番表計分，受封頂番數限制。</li>
      <li><b>鬼牌</b>：鬼牌可充當任何牌胡牌（不可用來上、碰或槓），允許雞胡，不可上牌。</li>
      <li><b>買馬／連莊加馬</b>：胡牌後從牌牆翻開馬牌，對中贏家方位即計中馬獎金。</li>
      <li><b>電腦對手</b>：單機或真人房間都可自由加電腦補位，隨時開局。</li>
    </ul>
    <button type="button" class="go" data-v="x">知道了</button>`,
    { onPick: () => {} },
  );
}
addEventListener('hashchange', () => {
  document.getElementById('mjpgp')?.close();
  document.getElementById('mjph')?.close();
});

/* ---------- 按鈕動作 ---------- */
const MJPA = {
  mjm(d) {
    S.mjm = d.i === 'play' ? 'play' : 'book';
    MJP.sel = null;
    MJP.chiOpen = 0;
    MJP.kongOpen = 0;
    MJP.err = '';
    if (typeof keep === 'function') keep();
  },
  mpsit: () => mpSend({ a: 'sit' }),
  mpleave: () => mpSend({ a: 'leave' }),
  mpaddbot: () => mpSend({ a: 'addbot' }),
  mprmbot: (d) => mpSend({ a: 'rmbot', id: d.i !== undefined ? +d.i : undefined }),
  mpopt(d) {
    const k = d.k;
    let v = d.v;
    if (k === 'noHonor' || k === 'dropWan28') v = v === '1' || v === 'true';
    else if (k === 'ghost') v = v === 'flip' ? 'flip' : +v;
    else if (k !== 'mode') v = +v;
    mpSend({ a: 'opt', [k]: v });
  },
  mpgo: () => mpSend({ a: 'go' }),
  mpghostpick() {
    mpOpenGhostPick();
    return 1;
  },
  mphelp() {
    mpOpenHelp();
    return 1;
  },
  mpsel(d) {
    const G = mpNow();
    const { mp, me } = G;
    const { tiles, drawn, full } = mpSplitHand(G);
    const canDiscard = mp.ph === 'play' && mpTurnId(mp) === me && (mp.hasDrawn || drawn >= 0 || full.length % 3 === 2);
    if (!canDiscard) return;
    const slot = d.i === 'd' ? 'd' : +d.i;
    const t = +d.t;
    if (slot === 'd' ? drawn !== t : tiles[slot] !== t) return;
    if (MJP.sel && MJP.sel.slot === slot && MJP.sel.t === t) {
      MJP.sel = null;
      mpSend({ a: 'discard', tile: t });
      return;
    }
    MJP.sel = { slot, t };
    MJP.chiOpen = 0;
    MJP.kongOpen = 0;
    snd('step');
  },
  mpdisc() {
    if (!MJP.sel) return;
    const t = MJP.sel.t;
    MJP.sel = null;
    mpSend({ a: 'discard', tile: t });
  },
  mpwin: () => mpSend({ a: 'win' }),
  mppon: () => mpSend({ a: 'pon' }),
  mpkong(d) {
    const G = mpNow();
    const { mp, me } = G;
    if (mp.ph === 'claim') return void mpSend({ a: 'kong' });
    if (d.t !== undefined) {
      MJP.kongOpen = 0;
      return void mpSend({ a: 'kong', tile: +d.t });
    }
    const { full } = mpSplitHand(G);
    const opts = mpSafeKongOpts(mp, me, full);
    if (opts.length === 1) mpSend({ a: 'kong', tile: opts[0].t });
    else if (opts.length > 1) {
      MJP.kongOpen = MJP.kongOpen ? 0 : 1;
      MJP.chiOpen = 0;
    }
  },
  mpchi(d) {
    const { mp, me } = mpNow();
    const chiList = Array.isArray(mp.claims?.[me]?.chi) ? mp.claims[me].chi : [];
    if (d.a1 !== undefined && d.b1 !== undefined) {
      MJP.chiOpen = 0;
      return void mpSend({ a: 'chi', tiles: [+d.a1, +d.b1] });
    }
    if (chiList.length === 1) mpSend({ a: 'chi', tiles: chiList[0] });
    else if (chiList.length > 1) {
      MJP.chiOpen = MJP.chiOpen ? 0 : 1;
      MJP.kongOpen = 0;
    }
  },
  mppass: () => mpSend({ a: 'pass' }),
  mpnext: () => mpSend({ a: 'next' }),
  mpclose() {
    if (sure2('mpclose')) mpSend({ a: 'close' });
  },
};
Object.assign(RA, MJPA);

/* ---------- 電腦對手 ---------- */
function mjPlayBots(again) {
  if (cur() !== 'mahjong' || S.mjm !== 'play') {
    clearTimeout(MJP.bot);
    MJP.botT = null;
    return;
  }
  const G = mpNow();
  const { mp, live } = G;
  if (!live) {
    clearTimeout(MJP.bot);
    MJP.botT = null;
    return;
  }
  const pending = mpPendingBots(mp);
  if (!pending.length) {
    clearTimeout(MJP.bot);
    MJP.botT = null;
    return;
  }
  const t = mp.t;
  if (MJP.botT === t && again !== true) return;
  clearTimeout(MJP.bot);
  MJP.botT = t;
  const wait = inRoom() ? 600 : 550;
  MJP.bot = setTimeout(() => {
    if (cur() !== 'mahjong' || S.mjm !== 'play') return;
    if (!inRoom() && document.querySelector('dialog, #intro')) return mjPlayBots(true);
    const curG = mpNow();
    if (curG.mp.t !== t) return;
    const nowPending = mpPendingBots(curG.mp);
    if (!nowPending.length) return;
    MJP.botT = null;
    if (inRoom()) {
      if (NET.st === 'on') send({ k: 'mp', t, a: 'bot' });
      return;
    }
    const s = mpSolo();
    MPR.botStep(s.mp, s.sec, Date.now());
    if (typeof keep === 'function') keep();
    draw();
  }, wait);
}

const mjPlayTicks = () => typeof cur === 'function' && cur() === 'mahjong' && S.mjm === 'play' && mpTick();
addEventListener('DOMContentLoaded', () => {
  afterDraw.push(mjPlayBots, mjPlayTicks);
  setInterval(mpTick, 250);
});
