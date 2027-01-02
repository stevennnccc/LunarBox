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
  evSeq: -1,
  shout: null,
  shoutT: 0,
  claimSndT: 0,
  tenpaiCache: { k: '', map: null },
  since: 0,
  bot: 0,
  botT: null,
  auto: false,
  autoTimer: 0,
  autoT: null,
  drawnAnimT: -1,
  dropAnimSeq: -1,
  selAt: 0,
  swallowClickUntil: 0,
  wasMyTurn: false,
  horseRev: { key: '', shown: [], shaking: -1, just: -1, timer: 0 },
  late: 0,
  gone: 0,
};
const mpClearHorseTimer = () => {
  clearTimeout(MJP.horseRev.timer);
  MJP.horseRev.timer = 0;
};
let mpHidePeek = () => {};
const MPR = MjPlayRules;
const MP_WIND = ['東', '南', '西', '北'];
const MP_SEAT3 = ['下家', '上家'];
const MP_SEAT4 = ['下家', '對家', '上家'];
const MP_HORSE_LBL3 = ['莊', '下', '上'];
const MP_HORSE_LBL4 = ['莊', '下', '對', '上'];
const MP_ACT_VERB = {
  discard: '打出',
  chi: '上',
  pon: '碰',
  ming: '明槓',
  an: '暗槓',
  add: '加槓',
  win: '胡牌',
  draw: '流局',
};
const MP_CALL_ACTS = ['chi', 'pon', 'ming', 'an', 'add'];
const MP_OWN = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const mpIsBot = (id) => id < 0;
const mpAv = (p) => `<span class="av" style="border-color:${p.col}" aria-hidden="true">${avp(p.av)}</span>`;
const mpErr = () => (MJP.err ? `<p class="lerr" role="alert">${E(MJP.err)}</p>` : '');
const mpGhostLocked = (mp, full, t) =>
  mp.opt?.mode === 'ghost' && mp.ghostTile >= 0 && t === mp.ghostTile && Array.isArray(full) && full.some((x) => x !== mp.ghostTile);
const mpSpokenTile = (t) => (t >= 27 && t <= 30 ? ['東風', '南風', '西風', '北風'][t - 27] : MJ_NAME(t));
const mpSpokenAct = (a) => {
  const cmn = typeof Lang === 'object' && Lang.on();
  const yue = { chi: '上', pon: '碰', ming: '槓', an: '暗槓', add: '加槓', zimo: '自摸', ron: '食胡', qiang: '搶槓胡', draw: '流局' };
  const man = { chi: '吃', pon: '碰', ming: '槓', an: '暗槓', add: '加槓', zimo: '自摸', ron: '胡了', qiang: '搶槓胡', draw: '流局' };
  return (cmn ? man : yue)[a] || '';
};

/* ---------- 報牌語音（優先播預錄 MP3 音檔 audio/[cmn/]mj/{tiles,calls}.mp3，載唔到先退回 speechSynthesis） ---------- */
const mpSpeak = (() => {
  const SLOT = 2;
  const CALL_IDX = { chi: 0, pon: 1, ming: 2, an: 3, add: 4, zimo: 5, ron: 6, qiang: 7, draw: 8 };
  const got = new Map();
  let now = null;
  let cachedVoices = [];
  const loadVoices = () => {
    try {
      if (typeof speechSynthesis !== 'undefined' && typeof speechSynthesis.getVoices === 'function') {
        cachedVoices = speechSynthesis.getVoices() || [];
      }
    } catch {
      cachedVoices = [];
    }
  };
  try {
    if (typeof speechSynthesis !== 'undefined') {
      loadVoices();
      if (typeof speechSynthesis.addEventListener === 'function') speechSynthesis.addEventListener('voiceschanged', loadVoices);
      else speechSynthesis.onvoiceschanged = loadVoices;
    }
  } catch {}
  const pickVoice = (cmn) => {
    if (!cachedVoices.length) loadVoices();
    const re = cmn ? /^zh-(TW|CN|SG)/i : /^(yue|zh-HK)/i;
    return cachedVoices.find((v) => re.test(v.lang)) || cachedVoices.find((v) => /^zh/i.test(v.lang)) || null;
  };
  const sayAllowed = () => !S.mute && S.say !== false && S.mpv !== false && !document.hidden && !document.querySelector('#intro');
  const mp3Can = () => !window.LB_ALONE && sayAllowed() && typeof audioOn === 'function' && !!audioOn();
  const load = (name) => {
    const pre = typeof Lang === 'object' && Lang.on() ? 'cmn/' : '';
    const key = `${pre}${name}`;
    const b =
      got.get(key) ||
      fetch(`audio/${pre}mj/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((x) => {
          const ctx = typeof audioOn === 'function' ? audioOn() : null;
          if (!ctx) throw new Error('no-audio');
          return ctx.decodeAudioData(x);
        })
        .catch(() => {
          setTimeout(() => got.delete(key), 2e4);
          return null;
        });
    got.set(key, b);
    return b;
  };
  // 每格實際有聲的起點和長度，與 js/liar.js 保持一致
  const cut = (buf, i) => {
    const x = buf.getChannelData(0);
    const a = Math.round(i * SLOT * buf.sampleRate);
    const b = Math.min(x.length, a + Math.round(SLOT * buf.sampleRate));
    let from = a;
    let to = b - 1;
    while (from < b && Math.abs(x[from]) < 0.012) from++;
    while (to > from && Math.abs(x[to]) < 0.006) to--;
    return { from: Math.max(a, from - 900) / buf.sampleRate, len: Math.max(0, to - from + 2700) / buf.sampleRate };
  };
  const stop = () => {
    if (now?.gain && typeof ac !== 'undefined' && ac) {
      try {
        now.gain.gain.setTargetAtTime(0, ac.currentTime, 0.015);
      } catch {}
    }
    now = null;
    try {
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    } catch {}
  };
  const say = (text) => {
    if (!text || !sayAllowed()) return false;
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return false;
    try {
      const cmn = typeof Lang === 'object' && Lang.on();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice(cmn);
      if (v) u.voice = v;
      u.lang = cmn ? 'zh-TW' : 'zh-HK';
      u.rate = 1.12;
      u.volume = Math.max(0.15, Math.min(1, (S.vol?.say ?? 80) / 100));
      speechSynthesis.cancel();
      if (typeof music === 'object' && music?.duck) music.duck('call');
      speechSynthesis.speak(u);
      return true;
    } catch {
      return false;
    }
  };
  const playSlot = async (name, idx, fallbackText) => {
    if (!sayAllowed() || !(idx >= 0)) return false;
    if (mp3Can()) {
      const buf = await Promise.race([load(name), new Promise((ok) => setTimeout(() => ok(null), 700))]);
      if (buf && sayAllowed() && typeof ac !== 'undefined' && ac && ac.state === 'running') {
        try {
          volSet('say', 1, 0.001);
          if (typeof music === 'object' && music?.duck) music.duck('call');
          const c = cut(buf, idx);
          if (c.len > 0.04) {
            const t0 = ac.currentTime + 0.02;
            const t = Math.min(Math.max(t0, (now?.end || 0) + 0.06), t0 + 0.8);
            if (now?.end > t && now.gain) now.gain.gain.setTargetAtTime(0, t - 0.04, 0.02);
            const gain = ac.createGain();
            gain.connect(outOf('say'));
            const s = ac.createBufferSource();
            s.buffer = buf;
            s.connect(gain);
            s.start(t, c.from, c.len);
            now = { gain, end: t + c.len };
            return true;
          }
        } catch {}
      }
    }
    return say(fallbackText);
  };
  const ready = () => {
    if (!mp3Can()) return;
    load('tiles');
    load('calls');
  };
  const tile = (t) => (t >= 0 && t < 34 ? playSlot('tiles', t, mpSpokenTile(t)) : false);
  const act = (a) => (MP_OWN(CALL_IDX, a) ? playSlot('calls', CALL_IDX[a], mpSpokenAct(a)) : false);
  return { ready, tile, act, say, stop };
})();
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.hidden && mpSpeak.stop());
}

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
          : { name: S.names[0] || '你', av: S.av[0] || 0, col: COL0[0], bot: false },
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
const mpSeatWind = (mp, id) => {
  const seated = mp.p || [];
  const idx = seated.indexOf(id);
  const n = seated.length || mp.opt?.n || 4;
  return idx >= 0 ? MP_WIND[(idx - (mp.dealer || 0) + n) % n] : '';
};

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

// 枱面公開可見張數（牌河＋明副露＋翻鬼指示牌，絕不計算別人暗槓）
const mpTableCounts = (mp) => {
  const c = new Int8Array(34);
  if (mp.flipTile >= 0 && mp.flipTile < 34) c[mp.flipTile]++;
  const rivers = mp.rivers || {};
  for (const k of Object.keys(rivers)) {
    const rv = rivers[k];
    if (!Array.isArray(rv)) continue;
    for (let i = 0; i < rv.length; i++) if (rv[i] >= 0 && rv[i] < 34) c[rv[i]]++;
  }
  const melds = mp.melds || {};
  for (const k of Object.keys(melds)) {
    const ms = melds[k];
    if (!Array.isArray(ms)) continue;
    for (const m of ms) {
      if (m.type === 'an') continue;
      const ts =
        Array.isArray(m.tiles) && m.tiles.length
          ? m.tiles
          : m.type === 'chi'
            ? [m.t, m.t + 1, m.t + 2]
            : Array(m.type === 'pon' ? 3 : 4).fill(m.t);
      for (const t of ts) if (t >= 0 && t < 34) c[t]++;
    }
  }
  return c;
};

// 個人可見總數（枱面公開＋自己手牌＋自己暗槓），用作計算聽牌剩餘張數
const mpVisibleCounts = (mp, me, full) => {
  const c = mpTableCounts(mp);
  const myMelds = mp.melds?.[me] || [];
  for (const m of myMelds) {
    if (m.type !== 'an') continue;
    if (m.t >= 0 && m.t < 34) c[m.t] += 4;
  }
  for (let i = 0; i < full.length; i++) if (full[i] >= 0 && full[i] < 34) c[full[i]]++;
  return c;
};

// 計算打出每一張手牌後會聽什麼（每步快取一次；鬼牌不可打出時略過）
const mpDiscardTenpaiMap = (mp, full) => {
  if (full.length % 3 !== 2 || typeof MPR.tenpai !== 'function') return {};
  const key = `${mp.t}|${mp.ghostTile}|${mp.opt?.mode || ''}|${full.join(',')}`;
  if (MJP.tenpaiCache.k === key && MJP.tenpaiCache.map) return MJP.tenpaiCache.map;
  const map = {};
  const seen = new Set();
  for (let i = 0; i < full.length; i++) {
    const t = full[i];
    if (seen.has(t) || mpGhostLocked(mp, full, t)) continue;
    seen.add(t);
    const rest = full.slice();
    rest.splice(i, 1);
    const waits = mpSafeTenpai(mp, rest);
    if (waits.length) map[t] = waits;
  }
  MJP.tenpaiCache = { k: key, map };
  return map;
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

/* ---------- 狀態追蹤、叫牌橫幅與語音／音效 ---------- */
function mpTrack(G) {
  const { mp, me } = G;
  const first = MJP.t < 0 || !document.querySelector('.mjp-wrap');
  const ev = mp.ev || null;
  const evSeq = ev?.seq || 0;
  let handledEv = false;

  if (first) {
    MJP.evSeq = evSeq;
    MJP.drawnAnimT = mp.t;
    MJP.dropAnimSeq = evSeq;
    MJP.shout = null;
  } else if (ev && evSeq !== MJP.evSeq) {
    MJP.evSeq = evSeq;
    handledEv = true;
    const myClaim = mp.ph === 'claim' && MP_OWN(mp.claims || {}, me) && !(mp.passed || []).includes(me) && !MP_OWN(mp.chosen || {}, me);
    if (ev.a === 'discard') {
      snd('mjTile');
      mpSpeak.tile(ev.t);
      if (myClaim) {
        clearTimeout(MJP.claimSndT);
        MJP.claimSndT = setTimeout(() => snd('mjClaim'), 180);
      }
    } else if (MP_CALL_ACTS.includes(ev.a)) {
      MJP.shout = { ...ev, until: Date.now() + 1850, painted: false };
      clearTimeout(MJP.shoutT);
      MJP.shoutT = setTimeout(() => {
        if (MJP.shout && Date.now() >= MJP.shout.until) {
          MJP.shout = null;
          document.querySelector('.mjp-shout')?.remove();
        }
      }, 1900);
      snd('mjCall', ev.a);
      mpSpeak.act(ev.a);
    } else if (ev.a === 'win') {
      MJP.shout = null;
      snd('mjWin');
      mpSpeak.act(ev.type || 'ron');
    } else if (ev.a === 'draw') {
      MJP.shout = null;
      snd('result');
      mpSpeak.act('draw');
    }
  }

  if (MJP.t !== mp.t) {
    MJP.t = mp.t;
    MJP.since = Date.now();
    MJP.sel = null;
    MJP.chiOpen = 0;
    MJP.kongOpen = 0;
    MJP.err = '';
    if (mp.ph !== 'play' && mp.ph !== 'claim') MJP.shout = null;
  }
  const isMyNow = mp.ph === 'play' && mpTurnId(mp) === me;
  if (!first && isMyNow && !MJP.wasMyTurn) {
    if (handledEv) setTimeout(() => snd('hint'), 260);
    else snd('turn');
    if (!S.mute) {
      try {
        navigator.vibrate?.(18);
      } catch {}
    }
  }
  MJP.wasMyTurn = isMyNow;
  if (MJP.ph !== mp.ph) {
    const oldPh = MJP.ph;
    MJP.ph = mp.ph;
    if (!first && !handledEv && mp.ph === 'end' && oldPh !== 'end') {
      const d = mp.res?.delta?.[me] || 0;
      snd(mp.res?.type === 'draw' ? 'result' : d > 0 ? 'mjWin' : d < 0 ? 'lose' : 'result');
    }
  }
}

/* ---------- 倒數（含出牌與鳴牌窗口） ---------- */
const mpTick = () => {
  if (typeof cur !== 'function' || cur() !== 'mahjong' || S.mjm !== 'play' || document.hidden) return;
  const wrap = document.querySelector('.mjp-wrap');
  if (!wrap) return;
  const G = mpNow();
  const { mp, me, on } = G;
  const sec = mp.opt?.sec || 0;
  const el = wrap.querySelector('.lsec');
  if ((mp.ph !== 'play' && mp.ph !== 'claim') || !sec) {
    if (el && el.textContent) el.textContent = '';
    wrap.querySelector('.mjp-felt')?.classList.remove('hot');
    return;
  }
  if (!inRoom() && document.querySelector('dialog, #intro')) return;
  const now = Date.now() + (inRoom() ? NET.skew || 0 : 0);

  if (mp.ph === 'claim') {
    const deadline = typeof MPR.due === 'function' ? MPR.due(mp, false) : (mp.turnAt || mp.at || now) + Math.min(sec, 15) * 1000;
    const left = Math.max(0, deadline - now);
    const leftS = Math.ceil(left / 1000);
    const myClaim = MP_OWN(mp.claims || {}, me) && !(mp.passed || []).includes(me) && !MP_OWN(mp.chosen || {}, me);
    const txt = zh`剩 ${leftS} 秒`;
    const hot = leftS <= 5;
    if (el && el.textContent !== txt) {
      el.textContent = txt;
      if (hot && leftS && myClaim) snd('tick');
    }
    wrap.querySelector('.mjp-felt')?.classList.toggle('hot', hot);
    const claimants = Object.keys(mp.claims || {}).map(Number);
    const hasHumanWait = claimants.some((id) => !mpIsBot(id) && !(mp.passed || []).includes(id) && !MP_OWN(mp.chosen || {}, id));
    if (!hasHumanWait || left > 0 || Date.now() - MJP.late < 2000 || Date.now() - MJP.since < 900) return;
    MJP.late = Date.now();
    mpSend({ a: 'late' });
    if (!inRoom()) draw();
    return;
  }

  const tid = mpTurnId(mp);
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

const mpBtnTile = (t, { isGhost, locked, sel, drawn, idx, disabled, label, canTenpai, freshDrawn } = {}) => {
  const cls = ['mjp-t'];
  if (isGhost) cls.push('mjp-gh');
  if (locked) cls.push('mjp-glock');
  if (sel && !locked) cls.push('sel');
  if (drawn) cls.push('drawn');
  if (freshDrawn) cls.push('mjp-new');
  const nm = MJ_NAME(t) + (locked ? '（鬼牌，不可以打出）' : isGhost ? '（鬼牌）' : '') + (canTenpai && !locked ? '（打出聽牌）' : '');
  const aria = label || (locked ? nm : sel ? `${nm}，已選中，再點一次打出` : nm);
  const slot = drawn ? 'd' : idx;
  const tdot = canTenpai && !locked ? '<i class="mjp-tdot" aria-hidden="true">聽</i>' : '';
  const ndot = drawn ? '<i class="mjp-ndot" aria-hidden="true">摸</i>' : '';
  return `<button type="button" class="${cls.join(' ')}" data-a="mpsel" data-i="${slot}" data-t="${t}" aria-pressed="${!locked && !!sel}"${locked ? ' aria-disabled="true"' : ''} aria-label="${E(aria)}"${disabled ? ' disabled' : ''}>${mjTileSvg(t)}${tdot}${ndot}${isGhost ? '<em class="mjp-gm">鬼</em>' : ''}</button>`;
};

const mpMeldHtml = (m, ghostTile, owner, { cls = 'mini', hiTile = -1, fresh = false } = {}) => {
  const typeLbl = { chi: '上', pon: '碰', ming: '明槓', an: '暗槓', add: '加槓' }[m.type] || '';
  const tiles =
    Array.isArray(m.tiles) && m.tiles.length
      ? m.tiles
      : m.type === 'chi'
        ? [m.t, m.t + 1, m.t + 2]
        : Array(m.type === 'pon' ? 3 : 4).fill(m.t);
  return `<span class="mjp-md${fresh ? ' fresh' : ''}" aria-label="${E(typeLbl + MJ_NAME(m.t))}">${tiles
    .map((t, i) => {
      const hidden = m.type === 'an' && (owner ? i === 1 || i === 2 : true);
      const match = !hidden && hiTile >= 0 && t === hiTile;
      return mjTileHtml(hidden ? -1 : t, { cls: `${cls}${match ? ' mjp-match' : ''}`, ghost: !hidden && t === ghostTile });
    })
    .join('')}</span>`;
};

const mpMeldsStrip = (melds, ghostTile, owner, cls = 'mjp-melds', opts = {}) => {
  if (!melds || !melds.length) return '';
  return `<div class="${cls}">${melds.map((m, idx) => mpMeldHtml(m, ghostTile, owner, { ...opts, fresh: !!opts.freshLast && idx === melds.length - 1 })).join('')}</div>`;
};

/* ---------- 準備／開局設定畫面 ---------- */
const mpOptPills = (k, items, curVal, disabled) =>
  `<div class="mjp-opt">${items
    .map(([v, lbl]) => {
      const active = String(curVal) === String(v);
      return `<button type="button" data-a="mpopt" data-k="${k}" data-v="${v}" aria-pressed="${active}"${disabled ? ' disabled' : ''}>${lbl}</button>`;
    })
    .join('')}</div>`;

const MP_HONOR_SHORT = { 27: '東', 28: '南', 29: '西', 30: '北', 31: '中', 32: '發', 33: '白' };
const mpHorseParts = (horseMode, horseCustom, noHonor) => {
  const presets = MPR.HORSE_PRESETS || {
    fixed159: { nums: [1, 5, 9], honors: [27, 31] },
    fixed26: { nums: [2, 6], honors: [28, 32] },
    fixed37: { nums: [3, 7], honors: [29, 33] },
    fixed48: { nums: [4, 8], honors: [30] },
    fixedOdd: { nums: [1, 3, 5, 7, 9], honors: [27, 29, 31, 33] },
    fixedEven: { nums: [2, 4, 6, 8], honors: [28, 30, 32] },
  };
  const spec = presets[horseMode];
  if (spec) return { nums: spec.nums, honors: noHonor ? [] : spec.honors };
  if (horseMode === 'custom') {
    const list = typeof MPR.normalizeHorseCustom === 'function' ? MPR.normalizeHorseCustom(horseCustom, !!noHonor) : [1, 5, 9, 27, 31];
    return { nums: list.filter((v) => v <= 9), honors: list.filter((v) => v >= 27) };
  }
  return { nums: [], honors: [] };
};
const mpHorseRuleTxt = (horseMode, horseCustom, noHonor) => {
  if (!horseMode || horseMode === 'seat') return '跟莊方位';
  const { nums, honors } = mpHorseParts(horseMode, horseCustom, noHonor);
  const parts = [...nums.map(String), ...honors.map((h) => MP_HONOR_SHORT[h] || '')].filter(Boolean);
  if (horseMode === 'fixedOdd') return `單數 ${parts.join('・')}`;
  if (horseMode === 'fixedEven') return `雙數 ${parts.join('・')}`;
  if (horseMode === 'custom') return `自選 ${parts.join('・')}`;
  return `固定 ${parts.join('・')}`;
};
const mpHorseNote = (opt) => {
  const mode = opt.horseMode || 'seat';
  const noH = !!opt.noHonor;
  if (mode === 'seat') {
    if (opt.n === 3) {
      return noH ? '按贏家方位：莊 1/4/7，下家 2/5/8，上家 3/6/9' : '按贏家方位：莊 1/4/7·東·中，下家 2/5/8·南·發，上家 3/6/9·西·北·白';
    }
    return noH
      ? '按贏家方位：莊 1/5/9，下家 2/6，對家 3/7，上家 4/8'
      : '按贏家方位：莊 1/5/9·東·中，下家 2/6·南·發，對家 3/7·西·白，上家 4/8·北';
  }
  const { nums, honors } = mpHorseParts(mode, opt.horseCustom, noH);
  const segs = [];
  if (nums.length) segs.push(`萬筒條 ${nums.join('・')}`);
  if (honors.length)
    segs.push(
      honors
        .map((h) => MP_HONOR_SHORT[h] || '')
        .filter(Boolean)
        .join('・'),
    );
  return `不論莊閒，開出 ${segs.join('、')} 即中馬`;
};
const mpCustomHorseBtnLabel = (opt) => {
  if (opt.horseMode !== 'custom') return '自選…';
  const { nums, honors } = mpHorseParts('custom', opt.horseCustom, !!opt.noHonor);
  const parts = [...nums.map(String), ...honors.map((h) => MP_HONOR_SHORT[h] || '')].filter(Boolean);
  return parts.length <= 4 ? `自選：${parts.join('・')}` : `自選（${parts.length} 項）`;
};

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
    return `<div class="row mjp-sl${id === me ? ' me' : ''}" style="padding:6px 0">${mpAv(p)}<span class="x"><b>${id === me ? '你' : E(p.name)}</b> ${mpBotTag(id, p.name)}${!G.on(id) ? '<small class="lof">離線</small>' : ''}${mp.scores?.[id] ? ` <small class="num ${cl(mp.scores[id])}">${sg(mp.scores[id])}</small>` : ''}</span>${bot ? `<button type="button" data-a="mprmbot" data-i="${id}"${off ? ' disabled' : ''}>移除</button>` : id === me ? `<button type="button" data-a="mpleave"${off ? ' disabled' : ''}>離座</button>` : ''}</div>`;
  }).join('');

  return `<div class="mjp-wrap mjp-lobby">
${mpErr()}
<section class="card">
  <div class="row"><h2 class="x">打牌開局</h2><button type="button" data-a="mphelp">規則</button></div>
  <div class="mjp-form">
    <div class="mjp-field">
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
    </div>
    <div class="mjp-field">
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
    </div>
    <div class="mjp-field">
      <h3>牌副設定</h3>
      <div class="mjp-opt">
        <button type="button" data-a="mpopt" data-k="noHonor" data-v="${opt.noHonor ? 0 : 1}" aria-pressed="${!!opt.noHonor}"${off ? ' disabled' : ''}>無風子</button>
        ${n === 3 ? `<button type="button" data-a="mpopt" data-k="dropWan28" data-v="${opt.dropWan28 ? 0 : 1}" aria-pressed="${!!opt.dropWan28}"${off ? ' disabled' : ''}>去二至八萬</button>` : ''}
      </div>
    </div>
    ${
      mode === 'ghost'
        ? `<div class="mjp-field">
      <h3>鬼牌設定${isCustomGhost ? `（現選：${MJ_NAME(ghostVal)}）` : ''}</h3>
      <div class="mjp-opt">${ghostPresetList
        .map(([v, lbl]) => {
          if (v === 'custom') {
            return `<button type="button" data-a="mpghostpick" aria-pressed="${isCustomGhost}"${off ? ' disabled' : ''}>${isCustomGhost ? `自選：${MJ_NAME(ghostVal)}` : lbl}</button>`;
          }
          const active = String(ghostVal) === String(v);
          return `<button type="button" data-a="mpopt" data-k="ghost" data-v="${v}" aria-pressed="${active}"${off ? ' disabled' : ''}>${lbl}</button>`;
        })
        .join('')}</div>
    </div>
    <p class="mjp-mode-note mjp-full">鬼牌規則：鬼牌不可以打出；只可以自摸或搶槓胡，不可以食別人出銃。有買馬時預設有鬼胡少 2 馬、無鬼胡多 2 馬。</p>`
        : ''
    }
    <div class="mjp-field">
      <h3>底注</h3>
      ${mpOptPills(
        'base',
        (MPR.BASES || [1, 2, 5, 10, 20, 50]).map((v) => [v, v]),
        opt.base || 10,
        off,
      )}
    </div>
    ${
      mode === 'chicken'
        ? `<div class="mjp-field"><h3>封頂</h3>${mpOptPills(
            'cap',
            (MPR.CAPS || [3, 5, 8, 10]).map((v) => [v, `${v} 番`]),
            opt.cap || 8,
            off,
          )}</div>`
        : ''
    }
    <div class="mjp-field">
      <h3>買馬</h3>
      ${mpOptPills(
        'horses',
        (MPR.HORSES || [0, 2, 4, 6, 8]).map((v) => [v, v ? `${v} 隻` : '不買']),
        opt.horses || 0,
        off,
      )}
    </div>
    ${
      (opt.horses || 0) > 0 || (opt.streakHorse || 0) > 0
        ? `<div class="mjp-field"><h3>馬錢</h3>${mpOptPills(
            'horseVal',
            (MPR.HORSE_VALS || [0, 2, 5, 10, 20, 50]).filter((v) => v > 0).map((v) => [v, v]),
            opt.horseVal || 10,
            off,
          )}</div>
    <div class="mjp-field mjp-full"><h3>馬位方式</h3><div class="mjp-opt">${[
      ['seat', '跟莊方位'],
      ['fixed159', '1・5・9'],
      ['fixed26', '2・6'],
      ['fixed37', '3・7'],
      ['fixed48', '4・8'],
      ['fixedOdd', '單數'],
      ['fixedEven', '雙數'],
    ]
      .map(
        ([v, lbl]) =>
          `<button type="button" data-a="mpopt" data-k="horseMode" data-v="${v}" aria-pressed="${(opt.horseMode || 'seat') === v}"${off ? ' disabled' : ''}>${lbl}</button>`,
      )
      .join(
        '',
      )}<button type="button" data-a="mphorsepick" aria-pressed="${opt.horseMode === 'custom'}"${off ? ' disabled' : ''}>${mpCustomHorseBtnLabel(opt)}</button></div><p class="mjp-mode-note">${mpHorseNote(opt)}</p></div>`
        : ''
    }
    <div class="mjp-field">
      <h3>連莊加馬</h3>
      ${mpOptPills(
        'streakHorse',
        (MPR.STREAK_HORSES || [0, 1, 2]).map((v) => [v, v ? `+${v} 馬` : '不加']),
        opt.streakHorse || 0,
        off,
      )}
    </div>
    ${
      mode === 'ghost' && opt.ghost !== -1 && ((opt.horses || 0) > 0 || (opt.streakHorse || 0) > 0)
        ? `<div class="mjp-field"><h3>鬼牌馬數</h3><div class="mjp-opt"><button type="button" data-a="mpopt" data-k="ghostHorseMod" data-v="${opt.ghostHorseMod !== false ? 0 : 1}" aria-pressed="${opt.ghostHorseMod !== false}"${off ? ' disabled' : ''}>有鬼 -2／無鬼 +2 馬</button></div></div>`
        : ''
    }
  </div>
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
  const voiceOn = S.mpv !== false && !S.mute && S.say !== false;
  const sndOn = typeof soundAny === 'function' ? soundAny() : !S.mute;
  const sndIc = typeof SND_IC_ON === 'string' ? (sndOn ? SND_IC_ON : SND_IC_OFF) : '';
  const twoRow = S.mp2r !== false;
  const flipTitle = opt.ghost === 'flip' && mp.flipTile >= 0 ? ` title="翻出指示牌：${MJ_NAME(mp.flipTile)}"` : '';
  const ghostPreview =
    opt.mode === 'ghost'
      ? mp.ghostTile >= 0
        ? opt.ghost === 'flip' && mp.flipTile >= 0
          ? `<span class="mjp-topg"${flipTitle}>翻${mjTileHtml(mp.flipTile, { cls: 'mini', ghost: false })}→${mjTileHtml(mp.ghostTile, { cls: 'mini', ghost: false })}<b>鬼</b></span>`
          : `<span class="mjp-topg"${flipTitle}>${mjTileHtml(mp.ghostTile, { cls: 'mini', ghost: false })}<b>鬼</b></span>`
        : opt.ghost === 'flip'
          ? '<span class="mjp-topg"><b>翻鬼</b></span>'
          : `<span class="mjp-topg"><b>${ghostTxt}</b></span>`
      : `<span class="mjp-topg"><b>雞平</b></span>`;
  return `<div class="mjp-top">
    <a class="mjp-topb mjp-lback" href="#home" aria-label="返回首頁">← 返回</a>
    <span class="nw"><b>${MP_WIND[mp.wind || 0]}圈</b> 第 <b class="num">${mp.round || 1}</b> 局</span>
    <span class="nw">剩 <b class="num">${mp.wallLeft || 0}</b> 隻</span>
    ${ghostPreview}
    ${mp.streak > 0 ? `<span class="mjp-badge nw">連莊 ×${mp.streak}</span>` : ''}
    ${(opt.horses || 0) > 0 ? `<span class="mjp-badge nw">${(opt.horseMode || 'seat') !== 'seat' ? '固定馬' : '馬'} ${opt.horses}</span>` : ''}
    <span class="mjp-top-acts">
      <button type="button" class="mjp-topb mjp-sndb ${sndOn ? 'on' : 'off'}" data-a="mpsound" aria-label="${sndOn ? '聲音設定（目前開啟）' : '聲音設定（目前靜音）'}">${sndIc}<span>${sndOn ? '聲音' : '靜音'}</span></button>
      <button type="button" class="mjp-topb" data-a="mpvoice" aria-pressed="${voiceOn}" aria-label="報牌語音開關">${voiceOn ? '報牌：開' : '報牌：關'}</button>
      <button type="button" class="mjp-topb mjp-rowb" data-a="mprow" aria-pressed="${twoRow}" aria-label="切換大牌兩排或單排">${twoRow ? '兩排' : '單排'}</button>
      <button type="button" class="mjp-topb" data-a="mplog" aria-label="查看本局紀錄">紀錄</button>
      <button type="button" class="mjp-topb" data-a="mphelp" aria-label="查看打牌規則">規則</button>
    </span>
  </div>`;
};

const mpEvMeta = (G, ev) => {
  if (!ev) return null;
  const verb = ev.a === 'win' ? { zimo: '自摸', ron: '食胡', qiang: '搶槓胡' }[ev.type] || '胡牌' : MP_ACT_VERB[ev.a] || '';
  const hasTile = ev.a !== 'an' && ev.a !== 'draw' && ev.t >= 0;
  const p = ev.by ? G.who(ev.by) : null;
  return {
    verb,
    hasTile,
    tileName: hasTile ? MJ_NAME(ev.t) : ev.a === 'an' ? '暗槓' : '',
    who: ev.by ? mpName(G, ev.by) : '',
    p,
    cls: MP_CALL_ACTS.includes(ev.a) ? `act-${ev.a}` : ev.a === 'win' ? 'act-win' : '',
  };
};

const mpRiverHtml = (mp, id, hiTile = -1, freshDrop = false) => {
  const rv = mp.rivers?.[id] || [];
  if (!rv.length) return '<div class="mjp-rv empty" aria-hidden="true"></div>';
  return `<div class="mjp-rv">${rv
    .map((t, i) => {
      const isLast = !mp.last?.kong && mp.last?.by === id && i === rv.length - 1 && mp.last?.t === t;
      const isMatch = hiTile >= 0 && t === hiTile;
      const cls = `mini${isLast ? ' mjp-last' : ''}${isLast && freshDrop ? ' mjp-drop' : ''}${isMatch ? ' mjp-match' : ''}`;
      return mjTileHtml(t, { cls, ghost: t === mp.ghostTile });
    })
    .join('')}</div>`;
};

const mpSeatCard = (G, id, relLabel, hiTile = -1) => {
  const { mp } = G;
  const p = G.who(id);
  const dealer = mpDealerId(mp) === id;
  const wind = mpSeatWind(mp, id);
  const active = mp.ph === 'play' && mpTurnId(mp) === id;
  const cnt = mp.handN?.[id] ?? 13;
  const melds = mp.melds?.[id] || [];
  const needBotBadge = mpIsBot(id) && !/^電腦/.test(p.name);
  const freshCall = mp.ev && mp.ev.by === id && MP_CALL_ACTS.includes(mp.ev.a);
  const callLbl = freshCall ? (mp.ev.a === 'ming' ? '槓' : MP_ACT_VERB[mp.ev.a]) : '';
  return `<div class="mjp-seat${active ? ' now' : ''}"${active ? ' aria-current="true"' : ''}>
    <span class="avw">${mpAv(p)}${LRING}</span>
    <span class="nm">${E(p.name)}${dealer ? ' <em class="mjp-badge z">莊</em>' : ''}${needBotBadge ? ' <span class="mjp-badge bot">電腦</span>' : ''}${freshCall ? ` <em class="mjp-badge act">${callLbl}！</em>` : ''}${!G.on(id) ? ' <small class="lof">離線</small>' : ''}</span>
    <span class="meta"><span>${wind ? `${wind}·` : ''}${relLabel}</span><span><b class="num">${cnt}</b>隻</span>${mp.scores?.[id] ? `<small class="num ${cl(mp.scores[id])}">${sg(mp.scores[id])}</small>` : ''}</span>
    ${mpMeldsStrip(melds, mp.ghostTile, false, 'melds', { hiTile, freshLast: !!freshCall })}
  </div>`;
};

const mpShoutHtml = (G) => {
  const sh = MJP.shout;
  if (!sh || Date.now() >= sh.until) return '';
  const meta = mpEvMeta(G, sh);
  if (!meta) return '';
  const held = sh.painted ? ' held' : '';
  sh.painted = true;
  const stamp = { chi: '上！', pon: '碰！', ming: '明槓！', an: '暗槓！', add: '加槓！' }[sh.a] || meta.verb;
  const tile =
    sh.a === 'an' ? mjTileHtml(-1, { cls: 'spot' }) : meta.hasTile ? mjTileHtml(sh.t, { cls: 'spot', ghost: sh.t === G.mp.ghostTile }) : '';
  return `<div class="mjp-shout ${meta.cls}${held}" role="status" aria-live="polite">
    <div class="mjp-shout-card">
      ${meta.p ? mpAv(meta.p) : ''}
      <div class="mjp-shout-tx"><b>${stamp}</b><small>${meta.who}${meta.hasTile ? ` · ${meta.tileName}` : ''}</small></div>
      ${tile}
    </div>
  </div>`;
};

const mpSideHtml = (G, evMeta) => {
  const { mp, me } = G;
  const seated = mp.p || [];
  const log = Array.isArray(mp.log) ? [...mp.log].reverse() : [];
  const spotHtml =
    evMeta && mp.ev && mp.ev.a !== 'draw'
      ? `<div class="mjp-side-spot ${evMeta.cls}">
          ${mp.ev.a === 'an' ? mjTileHtml(-1, { cls: 'winbig' }) : evMeta.hasTile ? mjTileHtml(mp.ev.t, { cls: 'winbig', ghost: mp.ev.t === mp.ghostTile }) : ''}
          <div class="x">
            <div class="mjp-side-who">${evMeta.p ? mpAv(evMeta.p) : ''}<b>${evMeta.who}</b></div>
            <p><em class="mjp-badge ${evMeta.cls}">${evMeta.verb}</em> ${evMeta.hasTile ? `<b>${evMeta.tileName}</b>` : ''}</p>
          </div>
        </div>`
      : `<p class="sm">開局 · 莊家先出牌</p>`;
  const logHtml = log.length
    ? `<ol class="mjp-log">${log
        .map((row) => {
          const m = mpEvMeta(G, row);
          if (!m) return '';
          const mini =
            row.a === 'an'
              ? mjTileHtml(-1, { cls: 'mini' })
              : m.hasTile
                ? mjTileHtml(row.t, { cls: 'mini', ghost: row.t === mp.ghostTile })
                : '';
          return `<li><span class="who">${m.who}</span><em class="mjp-badge ${m.cls}">${m.verb}</em>${mini}<span class="tn">${m.hasTile ? m.tileName : ''}</span></li>`;
        })
        .join('')}</ol>`
    : '<p class="sm">未有出牌紀錄</p>';
  const scoreHtml = seated
    .map((id) => {
      const p = G.who(id);
      const wind = mpSeatWind(mp, id);
      const dealer = mpDealerId(mp) === id;
      const tot = mp.scores?.[id] || 0;
      const cnt = mp.handN?.[id] ?? 13;
      const act = mp.ph === 'play' && mpTurnId(mp) === id;
      return `<li class="${act ? 'now' : ''}${id === me ? ' me' : ''}">${mpAv(p)}<span class="x"><b>${id === me ? '你' : E(p.name)}</b>${dealer ? ' <em class="mjp-badge z">莊</em>' : ''}<br><small>${wind ? `${wind}位 · ` : ''}${cnt}隻</small></span><b class="num ${cl(tot)}">${sg(tot)}</b></li>`;
    })
    .join('');
  return `<aside class="mjp-side" aria-label="牌局實況">
    <section class="mjp-scard"><h3>最新出牌／動作</h3>${spotHtml}</section>
    <section class="mjp-scard"><h3>實況紀錄</h3>${logHtml}</section>
    <section class="mjp-scard"><h3>各家分數</h3><ul class="mjp-scores">${scoreHtml}</ul></section>
  </aside>`;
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
  const sec = mp.opt?.sec || 0;
  const now = Date.now() + (inRoom() ? NET.skew || 0 : 0);
  const leftMs = sec
    ? Math.max(
        0,
        mp.ph === 'claim' && typeof MPR.due === 'function' ? MPR.due(mp, false) - now : (mp.turnAt || mp.at || now) + sec * 1000 - now,
      )
    : 0;
  const ringStyle = mp.ph === 'play' && sec ? `--l:${sec}s;--g:-${Math.max(0, sec * 1000 - leftMs)}ms` : '--l:0s;--g:0ms';

  const { tiles, drawn, full } = mpSplitHand(G);
  const canDiscard = isMyTurn && (mp.hasDrawn || drawn >= 0 || full.length % 3 === 2);
  const myClaim = mp.ph === 'claim' && !(mp.passed || []).includes(me) && !MP_OWN(mp.chosen || {}, me) ? mp.claims?.[me] || null : null;
  const canSelfWin = isMyTurn && canDiscard && mpSafeCanWin(mp, full);
  const kongOpts = isMyTurn && canDiscard ? mpSafeKongOpts(mp, me, full) : [];
  const tenpaiTiles = !canDiscard && tiles.length % 3 === 1 ? mpSafeTenpai(mp, tiles) : [];
  const discardTenpai = isMyTurn && canDiscard && full.length % 3 === 2 ? mpDiscardTenpaiMap(mp, full) : {};
  const tableCnt = mpTableCounts(mp);
  const visCnt = mpVisibleCounts(mp, me, full);

  // 若先前選中的牌已不在當前位置或變成鎖定鬼牌，自動清掉
  if (MJP.sel) {
    const valid = MJP.sel.slot === 'd' ? drawn === MJP.sel.t : tiles[MJP.sel.slot] === MJP.sel.t;
    if (!valid || !canDiscard || mpGhostLocked(mp, full, MJP.sel.t)) MJP.sel = null;
  }
  const hiTile = MJP.sel ? MJP.sel.t : -1;
  const evMeta = mpEvMeta(G, mp.ev);
  const freshDrop = !!(mp.ev && mp.ev.a === 'discard' && mp.ev.seq !== MJP.dropAnimSeq);
  if (freshDrop) MJP.dropAnimSeq = mp.ev.seq;
  const freshDrawn = !!(isMyTurn && drawn >= 0 && MJP.drawnAnimT !== mp.t);
  if (freshDrawn) MJP.drawnAnimT = mp.t;

  const oppSlot = (idx, posCls) => {
    const id = oppIds[idx];
    if (id === undefined) return `<div class="${posCls} empty"></div>`;
    return `<div class="${posCls} mjp-slot">${mpSeatCard(G, id, labels[idx], hiTile)}${mpRiverHtml(mp, id, hiTile, freshDrop)}</div>`;
  };

  const turnHeadline = mp.ph === 'claim' ? (myClaim ? '請決定鳴牌' : '等待決定…') : isMyTurn ? '輪到你' : zh`輪到 ${activeWho}`;

  const spotTile =
    evMeta && mp.ev && mp.ev.a !== 'draw'
      ? mp.ev.a === 'an'
        ? mjTileHtml(-1, { cls: 'spot' })
        : evMeta.hasTile
          ? mjTileHtml(mp.ev.t, { cls: `spot${freshDrop ? ' mjp-drop' : ''}`, ghost: mp.ev.t === mp.ghostTile })
          : ''
      : '';
  const hubSpot =
    evMeta && mp.ev && mp.ev.a !== 'draw'
      ? `<div class="mjp-spot${myClaim ? ' claim' : ''} ${evMeta.cls}">
          ${spotTile}
          <div class="mjp-spot-tx">
            <span class="mjp-dot" style="background:${evMeta.p?.col || '#ffd23f'}" aria-hidden="true"></span>
            <b>${evMeta.who}</b><span>${evMeta.verb}</span>
            ${evMeta.hasTile ? `<em>${evMeta.tileName}</em>` : ''}
          </div>
        </div>`
      : `<div class="mjp-spot empty"><small>開局 · 莊家先出牌</small></div>`;

  const myRiver = mpRiverHtml(mp, me, hiTile, freshDrop);

  let actHtml = '';
  if (myClaim) {
    const chiList = Array.isArray(myClaim.chi) ? myClaim.chi : [];
    const targetTile = mp.last ? mp.last.t : -1;
    const clt =
      mp.last && targetTile >= 0
        ? `<span class="mjp-clt">${mjTileHtml(targetTile, { cls: 'mini', ghost: targetTile === mp.ghostTile })}<b>${mpName(G, mp.last.by)}${mp.last.kong ? '加槓' : '打'} ${MJ_NAME(targetTile)}</b></span>`
        : '';
    actHtml = `<div class="mjp-act">
      <em class="mjp-myturn claim">可鳴牌</em>
      ${clt}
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
    const seenSpan = MJP.sel ? `<span class="mjp-seen">場上已見 <b class="num">${tableCnt[MJP.sel.t]}</b></span>` : '';
    const drawnCue =
      !MJP.sel && drawn >= 0
        ? `<span class="mjp-drawn-cue">摸到 <b>${MJ_NAME(drawn)}${drawn === mp.ghostTile ? '（鬼）' : ''}</b></span><span class="hint">選牌打出</span>`
        : `<span class="hint">選牌上拖或按打出</span>`;
    actHtml = `<div class="mjp-act">
      <em class="mjp-myturn">輪到你</em>
      ${canSelfWin ? `<button type="button" class="mjp-cta" data-a="mpwin">自摸</button>` : ''}
      ${kongOpts.length ? `<button type="button" class="mjp-btn-k" data-a="mpkong">${kongOpts.length === 1 ? (kongOpts[0].type === 'add' ? '加槓' : '暗槓') : '槓'}</button>` : ''}
      ${MJP.sel ? `<button type="button" class="mjp-cta-sm" data-a="mpdisc">打出 ${selName}</button>${seenSpan}` : drawnCue}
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
    actHtml = `<div class="mjp-act" role="status"><span class="hint">${turnId === me ? '摸牌中…' : zh`等待 ${activeWho} 出牌…`}${dealerId === me ? ' <em class="mjp-badge z">莊</em>' : ''}</span></div>`;
  }

  const autoBarHtml =
    MJP.auto && seated.includes(me)
      ? `<div class="mjp-auto-bar" role="status"><span>託管中，將自動出牌</span><button type="button" data-a="mpauto">取消託管</button></div>`
      : '';

  const selWaits = MJP.sel && discardTenpai[MJP.sel.t] ? discardTenpai[MJP.sel.t] : [];
  const showWaits = selWaits.length ? selWaits : !canDiscard ? tenpaiTiles : [];
  const waitLbl = selWaits.length ? '打出聽' : '聽牌';
  const tenpaiHtml = showWaits.length
    ? `<div class="mjp-tenpai" aria-label="${waitLbl}：${showWaits.map((t) => MJ_NAME(t)).join('、')}"><b>${waitLbl}</b>${showWaits
        .map((t) => {
          const rem = Math.max(0, 4 - visCnt[t]);
          return `<span class="mjp-wt">${mjTileHtml(t, { cls: 'mini', ghost: t === mp.ghostTile })}<em>剩${rem}</em></span>`;
        })
        .join('')}</div>`
    : Object.keys(discardTenpai).length
      ? '<div class="mjp-tenpai idle"><small>點選標有「聽」字的牌可預覽叫糊</small></div>'
      : '';

  const myInfo = seated.includes(me) ? G.who(me) : null;
  const myWind = mpSeatWind(mp, me);
  const myScore = mp.scores?.[me] || 0;
  const myFreshCall = mp.ev && mp.ev.by === me && MP_CALL_ACTS.includes(mp.ev.a);
  const myMeldsHtml = mpMeldsStrip(mp.melds?.[me] || [], mp.ghostTile, true, 'mjp-mymelds', { hiTile, freshLast: !!myFreshCall });
  const meBarHtml = myInfo
    ? `<div class="mjp-me">
        ${mpAv(myInfo)}<b>你</b><small>${myWind ? `${myWind}位` : ''}</small>
        ${dealerId === me ? '<em class="mjp-badge z">莊</em>' : ''}
        <small class="num ${cl(myScore)}">${sg(myScore)}</small>
        <button type="button" class="mjp-autob" data-a="mpauto" aria-pressed="${!!MJP.auto}">${MJP.auto ? '取消託管' : '託管'}</button>
      </div>`
    : '';

  const handHtml = seated.includes(me)
    ? `<div class="mjp-hand${S.mp2r !== false ? ' two-row' : ''}" role="group" aria-label="你的手牌">${tiles
        .map((t, idx) => {
          const locked = mpGhostLocked(mp, full, t);
          return mpBtnTile(t, {
            isGhost: t === mp.ghostTile,
            locked,
            sel: MJP.sel && MJP.sel.slot === idx && MJP.sel.t === t,
            idx,
            canTenpai: !locked && !!discardTenpai[t],
          });
        })
        .join('')}${
        drawn >= 0
          ? (() => {
              const locked = mpGhostLocked(mp, full, drawn);
              return mpBtnTile(drawn, {
                isGhost: drawn === mp.ghostTile,
                locked,
                sel: MJP.sel && MJP.sel.slot === 'd' && MJP.sel.t === drawn,
                drawn: true,
                freshDrawn,
                canTenpai: !locked && !!discardTenpai[drawn],
              });
            })()
          : ''
      }</div>`
    : `<div class="mjp-act"><span class="hint">你在旁觀</span></div>`;

  return `<div class="mjp-wrap mjp-play">
  <div class="mjp-main">
    ${mpTopBar(G)}
    <div class="mjp-felt${is3 ? ' p3' : ''}" style="${ringStyle}">
      ${is3 ? oppSlot(1, 's-left') + oppSlot(0, 's-right') : oppSlot(1, 's-top') + oppSlot(2, 's-left') + oppSlot(0, 's-right')}
      <div class="mjp-hub${isMyTurn || myClaim ? ' my' : ''}" role="status">
        <div class="mjp-turn${isMyTurn || myClaim ? ' me' : ''}"><b>${turnHeadline}</b><span class="lsec"></span></div>
        ${hubSpot}
      </div>
      <div class="s-bot mjp-slot">${myRiver}</div>
      ${mpShoutHtml(G)}
    </div>
    <div class="dock mjp-dk${isMyTurn || myClaim ? ' my' : ''}">
      ${mpErr()}
      ${autoBarHtml}
      ${actHtml}
      ${tenpaiHtml}
      ${meBarHtml}
      ${seated.includes(me) ? `<div class="mjp-rack">${handHtml}${myMeldsHtml}</div>` : handHtml}
    </div>
  </div>
  ${mpSideHtml(G, evMeta)}
</div>`;
};

/* ---------- 一局結算畫面 ---------- */
const mpEndView = (G) => {
  const { mp, me } = G;
  const res = mp.res || { type: 'draw', delta: {}, kongDelta: {}, horses: [] };
  const isDraw = res.type === 'draw';
  const seated = mp.p || [];
  const typeLabel = { zimo: '自摸', ron: '食胡', qiang: '搶槓胡', draw: '流局' }[res.type] || '胡牌';
  const winnerId = res.winner;
  const winner = !isDraw && winnerId !== undefined ? G.who(winnerId) : null;
  const loser = !isDraw && res.type !== 'zimo' && res.from !== undefined ? G.who(res.from) : null;
  const gTile = res.ghostTile !== undefined ? res.ghostTile : mp.ghostTile;
  const winMelds = !isDraw && winnerId !== undefined ? res.melds || mp.melds?.[winnerId] || [] : [];
  const winHand = Array.isArray(res.hand) ? res.hand.slice() : [];
  const horses = Array.isArray(res.horses) ? res.horses : [];
  const hits = horses.filter((h) => h.hit).length;
  const horseLbls = seated.length === 3 ? MP_HORSE_LBL3 : MP_HORSE_LBL4;
  const opt = mp.opt || {};
  const horseMode = res.horseMode || opt.horseMode || 'seat';
  const horseRuleTxt = mpHorseRuleTxt(horseMode, res.horseCustom || opt.horseCustom, !!opt.noHonor);
  const delta = res.delta || {};
  const kongDelta = res.kongDelta || {};
  const zimoTxt = seated.length === 3 ? '兩家分付' : '三家分付';

  // 同步本局翻馬狀態（每一局結算預設蓋牌，支援逐隻翻開或直接全開）
  const horseKey = `${mp.handsCount || 0}|${res.at || 0}|${horses.length}`;
  if (horses.length && MJP.horseRev.key !== horseKey) {
    mpClearHorseTimer();
    MJP.horseRev = { key: horseKey, shown: Array(horses.length).fill(false), shaking: -1, just: -1, timer: 0 };
  }
  const shown = horses.length ? MJP.horseRev.shown : [];
  const shownCount = shown.filter(Boolean).length;
  const allHorsesOpen = !horses.length || shownCount >= horses.length;
  const shownHits = horses.reduce((s, h, i) => s + (shown[i] && h.hit ? 1 : 0), 0);

  const sortTiles = (arr) =>
    arr.slice().sort((a, b) => {
      const ga = a === gTile ? 0 : 1;
      const gb = b === gTile ? 0 : 1;
      if (ga !== gb) return ga - gb;
      const sa = mjSuit(a);
      const sb = mjSuit(b);
      return sa !== sb ? sa - sb : a - b;
    });

  const sortedWinHand = winHand.slice();
  const winTileIdx = res.winTile >= 0 ? sortedWinHand.indexOf(res.winTile) : -1;
  if (winTileIdx >= 0) sortedWinHand.splice(winTileIdx, 1);
  const finalConcealed = sortTiles(sortedWinHand);

  const fanPills =
    Array.isArray(res.fanItems) && res.fanItems.length
      ? res.fanItems.map((it) => `<span class="mjp-badge">${E(it.n)}${it.f > 0 ? ` +${it.f}番` : ''}</span>`).join('')
      : (res.names || []).map((nm) => `<span class="mjp-badge">${E(nm)}</span>`).join('');

  const heroHtml = isDraw
    ? `<div class="mjp-winhero draw"><h2>流局</h2><p class="sm">牌牆已摸完，無人胡牌。</p></div>`
    : res.type === 'zimo'
      ? `<div class="mjp-winhero zimo">
          <div class="mjp-wp">${mpAv(winner)}<b>${winnerId === me ? '你' : E(winner.name)}</b><em class="mjp-badge z">自摸！</em></div>
          <div class="mjp-warrow"><span>摸到</span>${res.winTile >= 0 ? mjTileHtml(res.winTile, { cls: 'winbig', ghost: res.winTile === gTile }) : ''}<b>${res.winTile >= 0 ? MJ_NAME(res.winTile) : ''}</b><small>${zimoTxt}${opt.mode === 'chicken' ? ` · ${res.fan || 0} 番` : ''}</small></div>
        </div>`
      : `<div class="mjp-winhero ron">
          <div class="mjp-wp">${loser ? mpAv(loser) : ''}<b>${mpName(G, res.from)}</b><em class="mjp-badge lose">${res.type === 'qiang' ? '被搶槓' : '出銃'}</em></div>
          <div class="mjp-warrow"><span>${res.type === 'qiang' ? '加槓 →' : '打出 →'}</span>${res.winTile >= 0 ? mjTileHtml(res.winTile, { cls: 'winbig', ghost: res.winTile === gTile }) : ''}<b>${res.winTile >= 0 ? MJ_NAME(res.winTile) : ''}</b></div>
          <div class="mjp-wp">${mpAv(winner)}<b>${winnerId === me ? '你' : E(winner.name)}</b><em class="mjp-badge z">${typeLabel}！</em></div>
        </div>`;

  const allHands = res.hands || {};
  const allMelds = res.meldsAll || mp.melds || {};
  const revealHtml = Object.keys(allHands).length
    ? `<details class="mjp-reveal"${isDraw ? ' open' : ''}>
        <summary>查看各家攤牌</summary>
        <div class="mjp-rvlist">${seated
          .map((id) => {
            const p = G.who(id);
            const h = sortTiles(Array.isArray(allHands[id]) ? allHands[id] : []);
            const ms = allMelds[id] || [];
            return `<div class="mjp-rvrow">
              <div class="mjp-rvwho">${mpAv(p)}<b>${id === me ? '你' : E(p.name)}</b>${id === winnerId ? '<em class="mjp-badge z">贏</em>' : id === res.from && !isDraw && res.type !== 'zimo' ? '<em class="mjp-badge lose">銃</em>' : ''}</div>
              <div class="mjp-rvtiles">${mpMeldsStrip(ms, gTile, true, 'mjp-mymelds', { cls: 'rvt' })}<div class="mjp-rvh">${h.map((t) => mjTileHtml(t, { cls: 'rvt', ghost: t === gTile })).join('')}</div></div>
            </div>`;
          })
          .join('')}</div>
      </details>`
    : '';

  const rowsHtml = seated
    .map((id) => {
      const p = G.who(id);
      const d = delta[id] || 0;
      const kd = kongDelta[id] || 0;
      const tot = mp.scores?.[id] || 0;
      return `<div class="row${id === me ? ' me' : ''}">
        ${mpAv(p)}
        <span class="x"><b>${id === me ? '你' : E(p.name)}</b> ${mpBotTag(id, p.name)}${mpDealerId(mp) === id ? ' <em class="mjp-badge z">莊</em>' : ''}${kd ? ` <small class="mjp-kd">槓 <b class="num">${sg(kd)}</b></small>` : ''}</span>
        ${
          !allHorsesOpen && horses.length
            ? '<span class="mjp-rnum pending"><b>待開馬</b><small>開馬後揭曉</small></span>'
            : `<span class="mjp-rnum">
          <b class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d ? sg(d) : '0'}</b>
          <small>總 <span class="num">${sg(tot)}</span></small>
        </span>`
        }
      </div>`;
    })
    .join('');

  const ghostHorseAdj = res.ghostHorseAdj || 0;
  const adjTxt = ghostHorseAdj < 0 ? ' · 有鬼 -2 馬' : ghostHorseAdj > 0 ? ' · 無鬼 +2 馬' : '';
  const adjBadge =
    ghostHorseAdj < 0
      ? '<span class="mjp-badge">有鬼胡 -2 馬</span>'
      : ghostHorseAdj > 0
        ? '<span class="mjp-badge z">無鬼胡 +2 馬</span>'
        : '';

  const horseHtml = horses.length
    ? `<div class="mjp-horse-box">
        <div class="mjp-hhead">
          <h3>買馬開獎 <small class="mjp-hrule">${horseRuleTxt}${adjTxt}</small></h3>
          <span class="mjp-hstat">${
            allHorsesOpen
              ? `中 <b class="num">${hits}</b> 隻 × <b class="num">${opt.horseVal || 0}</b>`
              : `已開 <b class="num">${shownCount}</b>／<b class="num">${horses.length}</b> · 中 <b class="num">${shownHits}</b> 隻`
          }</span>
        </div>
        <div class="mjp-horses">${horses
          .map((h, i) => {
            if (!shown[i]) {
              const sk = MJP.horseRev.shaking === i ? ' shaking' : '';
              return `<button type="button" class="mjp-hcard back${sk}" data-a="mpopeni" data-i="${i}" aria-label="翻開第 ${i + 1} 隻馬"${MJP.horseRev.shaking >= 0 ? ' disabled' : ''}>${mjTileHtml(-1, { cls: 'winhorse' })}<b>點開</b><small>第 <span class="num">${i + 1}</span> 隻</small></button>`;
            }
            const just = MJP.horseRev.just === i || MJP.horseRev.just === -2 ? ' just' : '';
            const lbl = horseMode !== 'seat' ? MJ_NAME(h.t) : `${MJ_NAME(h.t)} · ${horseLbls[h.seat] || ''}`;
            return `<div class="mjp-hcard open ${h.hit ? 'hit' : 'miss'}${just}">${mjTileHtml(h.t, { cls: 'winhorse', ghost: h.t === gTile })}<b>${h.hit ? '中馬！' : '未中'}</b><small>${lbl}</small></div>`;
          })
          .join('')}</div>
        <div class="mjp-hacts">${
          !allHorsesOpen
            ? `<button type="button" class="mjp-hbtn primary" data-a="mpopen1"${MJP.horseRev.shaking >= 0 ? ' disabled' : ''}>開下一隻（剩 <span class="num">${horses.length - shownCount}</span>）</button><button type="button" class="mjp-hbtn" data-a="mpopenall">直接全開</button>`
            : `<p class="mjp-hdonesum">${hits > 0 ? `共中 <b class="num">${hits}</b> 隻馬 · 馬錢 <b class="num">+${f(res.horsePay)}</b>` : '今局未中馬'}</p>`
        }</div>
      </div>`
    : ghostHorseAdj < 0
      ? `<div class="mjp-horse-box"><div class="mjp-hhead"><h3>買馬開獎 <small class="mjp-hrule">${horseRuleTxt}</small></h3><span class="mjp-hstat">有鬼胡 -2 馬 · 今局無馬</span></div></div>`
      : '';

  return `<div class="mjp-wrap mjp-end">
  ${mpTopBar(G)}
  ${mpErr()}
  <div class="mjp-end-grid">
    <section class="card mjp-res mjp-end-main">
      ${heroHtml}
      ${
        isDraw
          ? ''
          : `${fanPills ? `<div class="row wrap mjp-fans">${fanPills}${opt.mode === 'ghost' && gTile >= 0 ? `<span class="mjp-badge bot">鬼牌：${MJ_NAME(gTile)}</span>` : ''}${adjBadge}</div>` : ''}
      <div class="mjp-winhand${winMelds.length ? '' : ' nomeld'}">
        ${mpMeldsStrip(winMelds, gTile, true, 'mjp-mymelds', { cls: 'wint' })}
        <div class="mjp-wrow">${finalConcealed.map((t) => mjTileHtml(t, { cls: 'wint', ghost: t === gTile })).join('')}${res.winTile >= 0 ? `<span class="mjp-wintile"><em class="mjp-wt-tag">${res.type === 'zimo' ? '自摸' : '胡'}</em>${mjTileHtml(res.winTile, { cls: 'wint mjp-last', ghost: res.winTile === gTile })}</span>` : ''}</div>
      </div>
      ${horseHtml}
      <div class="row wrap mjp-payrow">
        <span>底注 <b class="num">${opt.base || 0}</b></span>
        <span>${opt.mode === 'chicken' ? `番數 <b class="num">${res.fan || 0}</b>` : '鬼牌胡'}</span>
        ${res.basePay ? `<span>胡牌 <b class="num">${f(res.basePay)}</b></span>` : ''}
        ${!allHorsesOpen && horses.length ? `<span>馬錢 <b>開馬中…</b></span>` : res.horsePay ? `<span>馬錢 <b class="num">${f(res.horsePay)}</b></span>` : ''}
      </div>`
      }
      ${revealHtml}
    </section>
    <section class="card mjp-res mjp-end-side">
      <h3>今局分數</h3>
      ${rowsHtml}
      <div class="row wrap">
        <button type="button" class="go x" data-a="mpnext"${G.live ? '' : ' disabled'}>下一局</button>
        <button type="button" class="ghost" data-a="mplog">上局回看</button>
        <button type="button" class="ghost dng${S.sure === 'mpclose' ? ' sure' : ''}" data-a="mpclose"${G.live ? '' : ' disabled'}>${S.sure === 'mpclose' ? '再按一次收枱' : '收枱'}</button>
      </div>
      ${Object.values(mp.scores || {}).some((v) => v) ? `<p class="pdu"><a class="b" href="#settle">全晚總結算</a></p>` : ''}
    </section>
  </div>
</div>`;
};

/* ---------- 主入口 ---------- */
function mjPlayView() {
  const G = mpNow();
  mpTrack(G);
  const { ph } = G.mp;
  if (ph === 'play' || ph === 'claim') mpSpeak.ready();
  const sw = typeof mjModeSw === 'function' ? mjModeSw() : '';
  const body = ph === 'play' || ph === 'claim' ? mpTableView(G) : ph === 'end' ? mpEndView(G) : mpLobby(G);
  return `${head('麻雀開枱')}${sw}${body}`;
}

/* ---------- 彈窗：自選鬼牌、牌局紀錄與規則 ---------- */
function mpOpenGhostPick() {
  const { mp } = mpNow();
  const opt = mp.opt || {};
  const list = mpDeckList(opt);
  const curG = opt.ghost;
  openPop(
    'mjpgp',
    '揀選鬼牌',
    `<h2>揀選鬼牌</h2><p class="sm">鬼牌可以當任何牌胡牌，但不可以打出、上、碰或槓。</p>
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

function mpOpenLog() {
  const G = mpNow();
  const { mp } = G;
  const rows =
    mp.ph === 'end' && Array.isArray(mp.res?.replay)
      ? mp.res.replay
      : Array.isArray(mp.fullLog) && mp.fullLog.length
        ? mp.fullLog
        : Array.isArray(mp.log)
          ? mp.log
          : [];
  const body = rows.length
    ? `<ol class="mjp-rpl">${rows
        .map((row, idx) => {
          const m = mpEvMeta(G, row);
          if (!m) return '';
          const mini =
            row.a === 'an'
              ? mjTileHtml(-1, { cls: 'mini' })
              : m.hasTile
                ? mjTileHtml(row.t, { cls: 'mini', ghost: row.t === mp.ghostTile })
                : '';
          const av = row.a === 'draw' ? '<span aria-hidden="true"></span>' : m.p ? mpAv(m.p) : '<span aria-hidden="true"></span>';
          const who = row.a === 'draw' ? '<span aria-hidden="true"></span>' : `<b class="who">${m.who}</b>`;
          const tn = m.hasTile ? m.tileName : row.a === 'an' ? '暗槓' : '';
          return `<li><span class="step num">${idx + 1}</span>${av}${who}<em class="mjp-badge ${m.cls}">${m.verb}</em>${mini || '<span aria-hidden="true"></span>'}<span class="tn">${tn}</span></li>`;
        })
        .join('')}</ol>`
    : '<p class="sm">未有出牌紀錄</p>';
  openPop(
    'mjplg',
    '牌局紀錄',
    `<h2>牌局紀錄</h2><p class="sm">按出牌次序顯示本局（暗槓不公開牌面）。</p>${body}<button type="button" class="go" data-v="x" style="margin-top:10px">關閉</button>`,
    {
      onPick: () => {},
    },
  );
}

function mpOpenHorsePick() {
  const { mp } = mpNow();
  const opt = mp.opt || {};
  const noH = !!opt.noHonor;
  const presets = MPR.HORSE_PRESETS || {};
  const curList =
    opt.horseMode === 'custom'
      ? opt.horseCustom
      : presets[opt.horseMode]
        ? [...presets[opt.horseMode].nums, ...presets[opt.horseMode].honors]
        : null;
  const initArr =
    typeof MPR.normalizeHorseCustom === 'function' ? MPR.normalizeHorseCustom(curList, noH) : noH ? [1, 5, 9] : [1, 5, 9, 27, 31];
  const draft = new Set(initArr);
  const quickSets = [
    ['1・5・9', [1, 5, 9]],
    ['1・4・7', [1, 4, 7]],
    ['2・5・8', [2, 5, 8]],
    ['3・6・9', [3, 6, 9]],
    ['1・9', [1, 9]],
  ];
  const honors = [27, 28, 29, 30, 31, 32, 33];
  const e = openPop(
    'mjphp',
    '自選中馬牌',
    `<h2>自選中馬牌</h2>
    <p class="sm">不論莊閒，開出以下任何一款即中馬（最少選 1 項）。</p>
    <h3>常用組合</h3>
    <div class="mjp-opt">${quickSets.map(([lbl, arr]) => `<button type="button" data-q="${arr.join(',')}">${lbl}</button>`).join('')}</div>
    <h3>萬筒條點數</h3>
    <div class="mjp-hpick-nums">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-n="${n}" aria-pressed="${draft.has(n)}">${n}</button>`).join('')}</div>
    <h3>字牌</h3>
    ${
      noH
        ? '<p class="sm">現時已啟用「無風子」，牌副不含字牌。</p>'
        : `<div class="mjp-hpick-honors">${honors
            .map(
              (t) =>
                `<button type="button" data-h="${t}" aria-pressed="${draft.has(t)}" aria-label="${MJ_NAME(t)}">${mjTileHtml(t, { cls: 'mini', ghost: false })}<small>${MP_HONOR_SHORT[t] || MJ_NAME(t)}</small></button>`,
            )
            .join('')}</div>`
    }
    <p class="sm mjp-hpick-sum" role="status"></p>
    <div class="row" style="gap:8px;margin-top:8px">
      <button type="button" data-v="x">取消</button>
      <button type="button" class="go x" data-v="ok">套用自選馬</button>
    </div>`,
    { show: false },
  );
  if (!e) return;
  const paint = () => {
    for (const b of e.querySelectorAll('[data-n]')) b.setAttribute('aria-pressed', draft.has(+b.dataset.n));
    for (const b of e.querySelectorAll('[data-h]')) b.setAttribute('aria-pressed', draft.has(+b.dataset.h));
    const arr = [...draft].sort((a, b) => a - b);
    const nums = arr.filter((v) => v <= 9);
    const hs = arr.filter((v) => v >= 27);
    const segs = [];
    if (nums.length) segs.push(`萬筒條 ${nums.join('・')}`);
    if (hs.length)
      segs.push(
        hs
          .map((h) => MP_HONOR_SHORT[h] || '')
          .filter(Boolean)
          .join('・'),
      );
    const sum = e.querySelector('.mjp-hpick-sum');
    if (sum) sum.textContent = arr.length ? `已選 ${arr.length} 項：${segs.join('、')}` : '請最少選 1 項';
    const ok = e.querySelector('[data-v="ok"]');
    if (ok) ok.disabled = arr.length === 0;
  };
  e.addEventListener('click', (ev) => {
    if (ev.target === e) return e.close();
    const qb = ev.target.closest('[data-q]');
    if (qb) {
      const nums = qb.dataset.q.split(',').map(Number);
      const keepHonors = [...draft].filter((v) => v >= 27);
      draft.clear();
      for (const n of nums) draft.add(n);
      for (const h of keepHonors) draft.add(h);
      paint();
      return;
    }
    const nb = ev.target.closest('[data-n]');
    if (nb) {
      const n = +nb.dataset.n;
      draft.has(n) ? draft.delete(n) : draft.add(n);
      paint();
      return;
    }
    const hb = ev.target.closest('[data-h]');
    if (hb) {
      const h = +hb.dataset.h;
      draft.has(h) ? draft.delete(h) : draft.add(h);
      paint();
      return;
    }
    const vb = ev.target.closest('[data-v]');
    if (!vb) return;
    if (vb.dataset.v === 'x') return e.close();
    if (vb.dataset.v === 'ok' && draft.size > 0) {
      const picked = [...draft].sort((a, b) => a - b);
      e.close();
      mpSend({ a: 'opt', horseMode: 'custom', horseCustom: picked });
      draw();
    }
  });
  paint();
  e.showModal();
}

function mpOpenHelp() {
  openPop(
    'mjph',
    '打牌規則',
    `<h2>直接打牌規則</h2>
    <ul>
      <li><b>操作</b>：手機直屏預設兩排大牌（頂欄可切換「兩排」／「單排」），轉橫手機自動進入橫屏滿版。手指按住手牌左右滑動可放大預覽，向上拖拉或按「打出」即可防誤觸出牌（點選同一隻牌亦有防連點保護）。</li>
      <li><b>聽牌提示</b>：手牌左上角出現「聽」字，代表打出該牌即可叫糊；點選後會列出可胡的牌及剩餘張數。</li>
      <li><b>報牌語音</b>：按頂欄「報牌」可開關粵語／國語預錄報牌語音（載入失敗或瀏覽器不支援時自動退回系統語音或音效）。</li>
      <li><b>託管與紀錄</b>：按手牌列「託管」可自動出牌及過牌／自摸胡牌；按頂欄「紀錄」或局末「上局回看」可翻查完整出牌次序。</li>
      <li><b>雞平</b>：可以上、碰、槓、胡。按簡易廣東番表計分，受封頂番數限制。</li>
      <li><b>鬼牌</b>：鬼牌可充當任何牌胡牌，但<b>不可以打出</b>，亦不可以上、碰或槓；允許雞胡，不可上牌，且<b>只可以自摸或搶槓胡</b>，不可以食別人出銃。</li>
      <li><b>買馬／連莊加馬</b>：可選「跟莊方位」、多款固定馬（1・5・9、2・6、3・7、4・8、單數、雙數）或「自選」任意點數及字牌；鬼牌模式預設有鬼胡少 2 隻馬、無鬼胡多 2 隻馬（開局可開關）。胡牌後預設蓋牌，可逐隻翻開或直接全開。</li>
      <li><b>電腦對手</b>：單機或真人房間都可自由加電腦補位，隨時開局。</li>
    </ul>
    <button type="button" class="go" data-v="x">知道了</button>`,
    { onPick: () => {} },
  );
}
addEventListener('hashchange', () => {
  mpHidePeek();
  mpClearHorseTimer();
  document.getElementById('mjpgp')?.close();
  document.getElementById('mjphp')?.close();
  document.getElementById('mjph')?.close();
  document.getElementById('mjplg')?.close();
  if (typeof cur === 'function' && cur() !== 'mahjong') {
    MJP.auto = false;
    clearTimeout(MJP.autoTimer);
    MJP.autoT = null;
  }
});

/* ---------- 按鈕動作 ---------- */
const mpStopAuto = () => {
  clearTimeout(MJP.autoTimer);
  MJP.autoT = null;
};
const mpFlipHorse = (idx) => {
  const G = mpNow();
  const res = G.mp.res;
  const horses = Array.isArray(res?.horses) ? res.horses : [];
  if (!(idx >= 0 && idx < horses.length)) return;
  if (MJP.horseRev.shaking >= 0 || MJP.horseRev.shown[idx]) return;
  const h = horses[idx];
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish = () => {
    mpClearHorseTimer();
    MJP.horseRev.shown[idx] = true;
    MJP.horseRev.shaking = -1;
    MJP.horseRev.just = idx;
    snd(h.hit ? 'mjHorseHit' : 'mjHorseMiss');
    if (h.hit && !S.mute) {
      try {
        navigator.vibrate?.(24);
      } catch {}
    }
    draw();
  };
  if (reduced) return finish();
  MJP.horseRev.shaking = idx;
  snd('mjHorseWait');
  draw();
  MJP.horseRev.timer = setTimeout(finish, 320);
};
const MJPA = {
  mjm(d) {
    mpHidePeek();
    mpClearHorseTimer();
    S.mjm = d.i === 'play' ? 'play' : 'book';
    MJP.sel = null;
    MJP.chiOpen = 0;
    MJP.kongOpen = 0;
    MJP.shout = null;
    MJP.err = '';
    MJP.auto = false;
    mpStopAuto();
    mpSpeak.stop();
    if (typeof keep === 'function') keep();
  },
  mprow() {
    mpHidePeek();
    S.mp2r = S.mp2r === false;
    if (typeof keep === 'function') keep();
  },
  mpsound() {
    soundOpen();
    return 1;
  },
  mpvoice() {
    const next = !(S.mpv !== false && !S.mute && S.say !== false);
    S.mpv = next;
    if (next) {
      S.mute = false;
      S.say = true;
    } else {
      mpSpeak.stop();
    }
    if (typeof keep === 'function') keep();
  },
  mpauto() {
    MJP.auto = !MJP.auto;
    MJP.sel = null;
    if (!MJP.auto) mpStopAuto();
  },
  mplog() {
    mpOpenLog();
    return 1;
  },
  mpopeni(d) {
    mpFlipHorse(+d.i);
    return 1;
  },
  mpopen1() {
    const i = MJP.horseRev.shown.indexOf(false);
    if (i >= 0) mpFlipHorse(i);
    return 1;
  },
  mpopenall() {
    const G = mpNow();
    const horses = Array.isArray(G.mp.res?.horses) ? G.mp.res.horses : [];
    if (!horses.length) return 1;
    mpClearHorseTimer();
    MJP.horseRev.shown = Array(horses.length).fill(true);
    MJP.horseRev.shaking = -1;
    MJP.horseRev.just = -2;
    const hits = horses.filter((h) => h.hit).length;
    snd(hits > 0 ? 'mjHorseHit' : 'mjHorseMiss');
    draw();
    return 1;
  },
  mpsit: () => mpSend({ a: 'sit' }),
  mpleave: () => mpSend({ a: 'leave' }),
  mpaddbot: () => mpSend({ a: 'addbot' }),
  mprmbot: (d) => mpSend({ a: 'rmbot', id: d.i !== undefined ? +d.i : undefined }),
  mpopt(d) {
    const k = d.k;
    let v = d.v;
    if (k === 'noHonor' || k === 'dropWan28' || k === 'ghostHorseMod') v = v === '1' || v === 'true';
    else if (k === 'ghost') v = v === 'flip' ? 'flip' : +v;
    else if (k !== 'mode' && k !== 'horseMode') v = +v;
    mpSend({ a: 'opt', [k]: v });
  },
  mpgo() {
    mpSpeak.ready();
    mpSend({ a: 'go' });
  },
  mpghostpick() {
    mpOpenGhostPick();
    return 1;
  },
  mphorsepick() {
    mpOpenHorsePick();
    return 1;
  },
  mphelp() {
    mpOpenHelp();
    return 1;
  },
  mpsel(d) {
    if (Date.now() < MJP.swallowClickUntil) return 1;
    const G = mpNow();
    const { mp, me } = G;
    const { tiles, drawn, full } = mpSplitHand(G);
    const canDiscard = mp.ph === 'play' && mpTurnId(mp) === me && (mp.hasDrawn || drawn >= 0 || full.length % 3 === 2);
    if (!canDiscard) return;
    const slot = d.i === 'd' ? 'd' : +d.i;
    const t = +d.t;
    if (slot === 'd' ? drawn !== t : tiles[slot] !== t) return;
    if (mpGhostLocked(mp, full, t)) {
      MJP.sel = null;
      MJP.err = '鬼牌不可以打出';
      snd('tick');
      return;
    }
    if (MJP.sel && MJP.sel.slot === slot && MJP.sel.t === t) {
      if (Date.now() - MJP.selAt < 320) return 1;
      MJP.sel = null;
      mpSend({ a: 'discard', tile: t });
      return;
    }
    MJP.err = '';
    MJP.sel = { slot, t };
    MJP.selAt = Date.now();
    MJP.chiOpen = 0;
    MJP.kongOpen = 0;
    snd('step');
  },
  mpdisc() {
    if (!MJP.sel) return;
    const G = mpNow();
    const { full } = mpSplitHand(G);
    const t = MJP.sel.t;
    MJP.sel = null;
    if (mpGhostLocked(G.mp, full, t)) {
      MJP.err = '鬼牌不可以打出';
      snd('tick');
      return;
    }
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
  mpnext() {
    mpClearHorseTimer();
    mpSpeak.ready();
    mpSend({ a: 'next' });
  },
  mpclose() {
    if (sure2('mpclose')) {
      mpHidePeek();
      mpClearHorseTimer();
      MJP.auto = false;
      mpStopAuto();
      mpSend({ a: 'close' });
    }
  },
};
Object.assign(RA, MJPA);

/* ---------- 電腦對手（放慢節奏，方便看清棄牌與聽牌報叫） ---------- */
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
  const afterCall = mp.ph === 'play' && mp.ev && MP_CALL_ACTS.includes(mp.ev.a) && Date.now() - MJP.since < 1300;
  const wait = mp.ph === 'claim' ? 700 : afterCall ? 1350 : inRoom() ? 900 : 950;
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

/* ---------- 託管（自動出牌／過牌／自摸胡牌，絕不打出鎖定鬼牌） ---------- */
function mjPlayAuto(again) {
  if (cur() !== 'mahjong' || S.mjm !== 'play' || !MJP.auto) return mpStopAuto();
  const G = mpNow();
  const { mp, me, live } = G;
  const seated = Array.isArray(mp.p) ? mp.p : [];
  if (!live || !seated.includes(me) || (mp.ph !== 'play' && mp.ph !== 'claim')) return mpStopAuto();
  const { drawn, full } = mpSplitHand(G);
  const myClaim = mp.ph === 'claim' && !(mp.passed || []).includes(me) && !MP_OWN(mp.chosen || {}, me) ? mp.claims?.[me] || null : null;
  const myTurn = mp.ph === 'play' && mpTurnId(mp) === me && (mp.hasDrawn || drawn >= 0 || full.length % 3 === 2);
  if (!myClaim && !myTurn) return mpStopAuto();
  const t = mp.t;
  if (MJP.autoT === t && again !== true) return;
  clearTimeout(MJP.autoTimer);
  MJP.autoT = t;
  const wait = myClaim ? 600 : 750;
  MJP.autoTimer = setTimeout(() => {
    if (!MJP.auto || cur() !== 'mahjong' || S.mjm !== 'play') return mpStopAuto();
    if (!inRoom() && document.querySelector('dialog, #intro')) return mjPlayAuto(true);
    const curG = mpNow();
    if (curG.mp.t !== t || !curG.live) return;
    MJP.autoT = null;
    if (curG.mp.ph === 'claim') {
      const cl =
        !(curG.mp.passed || []).includes(curG.me) && !MP_OWN(curG.mp.chosen || {}, curG.me) ? curG.mp.claims?.[curG.me] || null : null;
      if (!cl) return;
      mpSend({ a: cl.win ? 'win' : 'pass' });
      if (!inRoom()) draw();
      return;
    }
    if (curG.mp.ph === 'play' && mpTurnId(curG.mp) === curG.me) {
      const h = mpSplitHand(curG);
      if (mpSafeCanWin(curG.mp, h.full)) {
        mpSend({ a: 'win' });
        if (!inRoom()) draw();
        return;
      }
      let tile = h.drawn >= 0 && !mpGhostLocked(curG.mp, h.full, h.drawn) ? h.drawn : -1;
      if (tile < 0) {
        const picked =
          typeof MPR.botPickDiscard === 'function'
            ? MPR.botPickDiscard(h.full, curG.mp.ghostTile >= 0 ? curG.mp.ghostTile : -1, curG.mp.opt || {})
            : -1;
        tile =
          picked >= 0 && h.full.includes(picked) && !mpGhostLocked(curG.mp, h.full, picked)
            ? picked
            : (h.full.find((x) => !mpGhostLocked(curG.mp, h.full, x)) ?? h.full[0]);
      }
      if (tile >= 0) {
        MJP.sel = null;
        mpSend({ a: 'discard', tile });
        if (!inRoom()) draw();
      }
    }
  }, wait);
}

/* ---------- 共用：標亮枱面同款牌 ---------- */
const mpSetTableMatch = (root, tid) => {
  root.querySelectorAll('.mjp-hmatch').forEach((el) => el.classList.remove('mjp-hmatch'));
  if (tid === '' || tid === null || tid === undefined) return;
  root.querySelectorAll(`.mjp-felt [data-t="${tid}"], .mjp-mymelds [data-t="${tid}"]`).forEach((el) => el.classList.add('mjp-hmatch'));
};

/* ---------- 滑鼠懸停手牌：即時標亮枱面同款牌 ---------- */
const mpWireHover = () => {
  if (typeof matchMedia !== 'function' || !matchMedia('(hover: hover)').matches) return;
  const root = document.getElementById('app');
  if (!root) return;
  let lastT = '';
  const clear = () => {
    if (!lastT) return;
    lastT = '';
    mpSetTableMatch(root, '');
  };
  root.addEventListener('pointerover', (e) => {
    const btn = e.target.closest?.('.mjp-hand button.mjp-t[data-t]');
    if (!btn) return clear();
    const tid = btn.dataset.t;
    if (tid === lastT) return;
    lastT = tid;
    mpSetTableMatch(root, tid);
  });
  root.addEventListener('pointerout', (e) => {
    if (!e.relatedTarget?.closest?.('.mjp-hand button.mjp-t[data-t]')) clear();
  });
};

/* ---------- 觸控滑指放大預覽與上拖防誤觸出牌 ---------- */
const mpWireTouch = () => {
  const root = document.getElementById('app');
  if (!root || !document.body) return;
  let peek = document.getElementById('mjp-peek');
  if (!peek) {
    peek = document.createElement('div');
    peek.id = 'mjp-peek';
    peek.className = 'mjp-peek';
    peek.setAttribute('aria-hidden', 'true');
    peek.hidden = true;
    document.body.appendChild(peek);
  }
  let drag = null;

  const cleanDragEl = () => {
    if (drag?.startBtn) {
      drag.startBtn.style.transform = '';
      drag.startBtn.classList.remove('mjp-dragging');
    }
    root.querySelectorAll('.mjp-scrub').forEach((el) => el.classList.remove('mjp-scrub'));
  };

  mpHidePeek = () => {
    cleanDragEl();
    if (peek) {
      peek.hidden = true;
      peek.classList.remove('arm', 'lock');
    }
    mpSetTableMatch(root, '');
    drag = null;
  };

  const turnCtx = () => {
    const G = mpNow();
    const { mp, me } = G;
    const { tiles, drawn, full } = mpSplitHand(G);
    const canDiscard = mp.ph === 'play' && mpTurnId(mp) === me && (mp.hasDrawn || drawn >= 0 || full.length % 3 === 2);
    return { G, mp, me, tiles, drawn, full, canDiscard };
  };

  const showPeek = (btn, hand, ctx, { armed, locked }) => {
    const { mp, full, canDiscard } = ctx;
    const t = +btn.dataset.t;
    if (!(t >= 0 && t < 34)) return;
    const tableCnt = mpTableCounts(mp);
    const dMap = canDiscard && full.length % 3 === 2 ? mpDiscardTenpaiMap(mp, full) : {};
    const waits = !locked && Array.isArray(dMap[t]) ? dMap[t] : [];
    const handTop = hand.getBoundingClientRect().top;
    peek.style.bottom = `${Math.max(12, Math.round(window.innerHeight - handTop + 10))}px`;
    const status = locked ? '鬼牌 · 不可打出' : armed ? '鬆手打出 ↑' : canDiscard ? '向上拖拉出牌' : '未輪到你（預覽）';
    const waitHtml = waits.length
      ? `<small class="mjp-peek-w">打出聽 ${waits
          .slice(0, 4)
          .map((w) => MJ_NAME(w))
          .join('、')}${waits.length > 4 ? '…' : ''}</small>`
      : '';
    peek.innerHTML = `${mjTileHtml(t, { cls: 'spot', ghost: t === mp.ghostTile })}
      <div class="mjp-peek-tx">
        <b>${MJ_NAME(t)}${t === mp.ghostTile ? '（鬼）' : ''}</b>
        <span class="mjp-peek-st">${status}</span>
        <small>場上已見 <b class="num">${tableCnt[t]}</b></small>
        ${waitHtml}
      </div>`;
    peek.classList.toggle('arm', !!armed && !locked);
    peek.classList.toggle('lock', !!locked);
    peek.hidden = false;
  };

  root.addEventListener('pointerdown', (e) => {
    if (e.isPrimary === false || (e.pointerType && e.pointerType !== 'touch' && e.pointerType !== 'pen')) return;
    if (e.button && e.button !== 0) return;
    const btn = e.target.closest?.('.mjp-hand button.mjp-t[data-t]');
    if (!btn || btn.disabled) return;
    const hand = btn.closest('.mjp-hand');
    if (!hand) return;
    mpHidePeek();
    drag = {
      id: e.pointerId,
      hand,
      startBtn: btn,
      curBtn: btn,
      startX: e.clientX,
      startY: e.clientY,
      mode: 'tap',
      armed: false,
      lastKey: '',
    };
    try {
      btn.setPointerCapture?.(e.pointerId);
    } catch {}
  });

  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.hand.isConnected) return void mpHidePeek();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const dist = Math.hypot(dx, dy);
    const ctx = turnCtx();
    if (drag.mode === 'tap') {
      if (dist < 10) return;
      if (dy < -18 && Math.abs(dy) > Math.abs(dx) * 1.15 && ctx.canDiscard) drag.mode = 'drag';
      else drag.mode = 'scrub';
    }
    if (drag.mode === 'drag') {
      const t = +drag.startBtn.dataset.t;
      const locked = drag.startBtn.classList.contains('mjp-glock') || mpGhostLocked(ctx.mp, ctx.full, t);
      if (locked) {
        drag.armed = false;
        drag.startBtn.style.transform = `translateY(${Math.max(-12, Math.min(0, dy))}px)`;
        drag.startBtn.classList.add('mjp-dragging');
        mpSetTableMatch(root, drag.startBtn.dataset.t);
        showPeek(drag.startBtn, drag.hand, ctx, { armed: false, locked: true });
        return;
      }
      const ty = Math.max(-96, Math.min(0, dy));
      drag.startBtn.style.transform = `translateY(${ty}px) scale(1.08)`;
      drag.startBtn.classList.add('mjp-dragging');
      const armed = dy <= -52;
      if (armed && !drag.armed && !S.mute) {
        try {
          navigator.vibrate?.(12);
        } catch {}
      }
      drag.armed = armed;
      mpSetTableMatch(root, drag.startBtn.dataset.t);
      showPeek(drag.startBtn, drag.hand, ctx, { armed, locked: false });
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const hit = el?.closest?.('.mjp-hand button.mjp-t[data-t]');
    if (!hit || !drag.hand.contains(hit)) return;
    const key = `${hit.dataset.i}:${hit.dataset.t}`;
    if (key === drag.lastKey) return;
    drag.lastKey = key;
    root.querySelectorAll('.mjp-scrub').forEach((n) => n.classList.remove('mjp-scrub'));
    hit.classList.add('mjp-scrub');
    drag.curBtn = hit;
    const t = +hit.dataset.t;
    const locked = hit.classList.contains('mjp-glock') || mpGhostLocked(ctx.mp, ctx.full, t);
    mpSetTableMatch(root, hit.dataset.t);
    showPeek(hit, drag.hand, ctx, { armed: false, locked });
  });

  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    try {
      d.startBtn.releasePointerCapture?.(e.pointerId);
    } catch {}
    mpHidePeek();
    if (e.type === 'pointercancel' || d.mode === 'tap') return;
    MJP.swallowClickUntil = Date.now() + 350;
    const ctx = turnCtx();
    const target = d.mode === 'drag' ? d.startBtn : d.curBtn;
    if (!target) return;
    const slot = target.dataset.i === 'd' ? 'd' : +target.dataset.i;
    const t = +target.dataset.t;
    const locked = target.classList.contains('mjp-glock') || mpGhostLocked(ctx.mp, ctx.full, t);
    if (d.mode === 'drag') {
      if (locked) {
        MJP.sel = null;
        MJP.err = '鬼牌不可以打出';
        snd('tick');
        draw();
      } else if (d.armed && ctx.canDiscard) {
        MJP.sel = null;
        MJP.err = '';
        mpSend({ a: 'discard', tile: t });
        if (!inRoom()) draw();
      } else if (ctx.canDiscard) {
        MJP.sel = { slot, t };
        MJP.selAt = Date.now();
        MJP.err = '';
        draw();
      }
      return;
    }
    if (!ctx.canDiscard) return;
    if (locked) {
      MJP.sel = null;
      MJP.err = '鬼牌不可以打出';
      snd('tick');
      draw();
    } else {
      MJP.sel = { slot, t };
      MJP.selAt = Date.now();
      MJP.err = '';
      snd('step');
      draw();
    }
  };

  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('resize', mpHidePeek);
  addEventListener('orientationchange', mpHidePeek);
  addEventListener('blur', mpHidePeek);
  addEventListener('hashchange', mpHidePeek);
};

const mjPlayTicks = () => typeof cur === 'function' && cur() === 'mahjong' && S.mjm === 'play' && mpTick();
addEventListener('DOMContentLoaded', () => {
  afterDraw.push(mjPlayBots, mjPlayAuto, mjPlayTicks);
  mpWireHover();
  mpWireTouch();
  setInterval(mpTick, 250);
});
