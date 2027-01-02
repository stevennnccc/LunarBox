// 廣東麻雀（雞平 / 鬼牌）直接打牌規則：純計算、無 DOM，手機、Cloudflare Worker 與 Node 共用
// 牌編碼：0..8 萬、9..17 筒、18..26 條、27..30 東南西北、31..33 中發白，每款 4 隻
// 公開狀態 room.mp（全部人看得到）絕不含手牌和未摸的牌牆；私密狀態 doc.mjplay = { n, wall, h, drawn }
// 電腦座位用負整數 -1, -2, -3（'電腦 1'..'電腦 3'）
(() => {
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

  /* ---------- 常數 ---------- */
  const NAMES = [
    ...['一萬', '二萬', '三萬', '四萬', '五萬', '六萬', '七萬', '八萬', '九萬'],
    ...['一筒', '二筒', '三筒', '四筒', '五筒', '六筒', '七筒', '八筒', '九筒'],
    ...['一條', '二條', '三條', '四條', '五條', '六條', '七條', '八條', '九條'],
    ...['東', '南', '西', '北', '中', '發', '白板'],
  ];
  const NAME = (t) => (t >= 0 && t < 34 ? NAMES[t] : '');
  const WINDS = ['東', '南', '西', '北'];
  const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const ORPHAN_SET = new Set(ORPHANS);

  const MODES = [
    { id: 'chicken', n: '雞平' },
    { id: 'ghost', n: '鬼牌' },
  ];
  const BASES = [1, 2, 5, 10, 20, 50];
  const CAPS = [3, 5, 8, 10];
  const HORSES = [0, 2, 4, 6, 8];
  const HORSE_MODES = [
    { id: 'seat', n: '跟莊方位' },
    { id: 'fixed159', n: '固定 1・5・9' },
    { id: 'fixed26', n: '固定 2・6' },
    { id: 'fixed37', n: '固定 3・7' },
    { id: 'fixed48', n: '固定 4・8' },
    { id: 'fixedOdd', n: '固定單數' },
    { id: 'fixedEven', n: '固定雙數' },
    { id: 'custom', n: '自選固定馬' },
  ];
  const HORSE_MODE_IDS = HORSE_MODES.map((m) => m.id);
  const HORSE_PRESETS = {
    fixed159: { nums: [1, 5, 9], honors: [27, 31] },
    fixed26: { nums: [2, 6], honors: [28, 32] },
    fixed37: { nums: [3, 7], honors: [29, 33] },
    fixed48: { nums: [4, 8], honors: [30] },
    fixedOdd: { nums: [1, 3, 5, 7, 9], honors: [27, 29, 31, 33] },
    fixedEven: { nums: [2, 4, 6, 8], honors: [28, 30, 32] },
  };
  const DEFAULT_HORSE_CUSTOM = [1, 5, 9, 27, 31];
  const HORSE_VALS = [0, 2, 5, 10, 20, 50];
  const STREAK_HORSES = [0, 1, 2];
  const SECS = [0, 15, 20, 30, 45];
  const GHOST_PRESETS = [
    { v: 33, n: '白板' },
    { v: 31, n: '紅中' },
    { v: 32, n: '發財' },
    { v: 'flip', n: '翻鬼' },
    { v: -1, n: '無鬼' },
  ];

  const GONE = 10, // 離線最多等幾秒
    CLAIM_MAX = 15, // 碰槓上胡窗口上限（秒）
    SLOW = 45000, // 不限時情況下可代行的等待毫秒
    PAUSE = 700, // 每步之後短暫停頓才開始計時
    BOT_IDS = [-1, -2, -3];

  const defaultOpt = (over = {}) => ({
    mode: 'chicken',
    n: 4,
    noHonor: false,
    dropWan28: true,
    ghost: 33,
    base: 10,
    cap: 8,
    horses: 0,
    horseMode: 'seat',
    horseCustom: DEFAULT_HORSE_CUSTOM.slice(),
    ghostHorseMod: true,
    horseVal: 10,
    streakHorse: 0,
    sec: 20,
    ...over,
  });

  const fresh = (t = 0, opt) => ({
    ...{ t, ph: 'idle', opt: normalizeOpt(defaultOpt(opt)), p: [], bots: {}, dealer: 0, streak: 0, wind: 0, round: 1 },
    ...{ handsCount: 0, wallLeft: 0, flipTile: -1, ghostTile: -1, turn: 0, hasDrawn: false, afterKong: false },
    ...{ melds: {}, rivers: {}, last: null, handN: {}, claims: {}, passed: [], chosen: {} },
    ...{ evSeq: 0, ev: null, log: [], fullLog: [] },
    ...{ scores: {}, kongs: {}, hist: [], res: null, at: 0, turnAt: 0 },
  });

  const pushEv = (st, entry, now) => {
    st.evSeq = (st.evSeq || 0) + 1;
    st.ev = { seq: st.evSeq, ...entry, at: now };
    if (!Array.isArray(st.log)) st.log = [];
    if (!Array.isArray(st.fullLog)) st.fullLog = [];
    const row = { seq: st.evSeq, a: entry.a, by: entry.by || 0, from: entry.from || 0, t: entry.t ?? -1, type: entry.type || '' };
    st.log.push(row);
    if (st.log.length > 8) st.log.splice(0, st.log.length - 8);
    st.fullLog.push(row);
    if (st.fullLog.length > 140) st.fullLog.splice(0, st.fullLog.length - 140);
  };

  const hidden = () => ({ n: 0, wall: [], h: {}, drawn: {} });

  /* ---------- 牌副與鬼牌 ---------- */
  const deckTiles = (opt = {}) => {
    const out = [];
    for (let t = 0; t < 34; t++) {
      if (opt.noHonor && t >= 27) continue;
      if (opt.n === 3 && opt.dropWan28 && t >= 1 && t <= 7) continue;
      out.push(t);
    }
    return out;
  };

  const normalizeOpt = (o) => {
    const mode = o.mode === 'ghost' ? 'ghost' : 'chicken';
    const n = o.n === 3 ? 3 : 4;
    const noHonor = !!o.noHonor;
    const dropWan28 = !!o.dropWan28;
    const active = new Set(deckTiles({ n, noHonor, dropWan28 }));
    let ghost = o.ghost;
    if (ghost !== 'flip') {
      ghost = Number.isInteger(ghost) && ghost >= -1 && ghost <= 33 ? ghost : 33;
      if (ghost >= 27 && noHonor) ghost = 0;
      else if (ghost >= 1 && ghost <= 7 && n === 3 && dropWan28) ghost = 0;
      else if (ghost >= 0 && !active.has(ghost)) ghost = 0;
    }
    const base = BASES.includes(o.base) ? o.base : 10;
    const cap = CAPS.includes(o.cap) ? o.cap : 8;
    const horses = HORSES.includes(o.horses) ? o.horses : mode === 'ghost' ? 4 : 0;
    const horseMode = HORSE_MODE_IDS.includes(o.horseMode) ? o.horseMode : 'seat';
    const horseCustom = normalizeHorseCustom(o.horseCustom, noHonor);
    const ghostHorseMod = o.ghostHorseMod !== false;
    const horseVal = HORSE_VALS.includes(o.horseVal) ? o.horseVal : base;
    const streakHorse = STREAK_HORSES.includes(o.streakHorse) ? o.streakHorse : mode === 'ghost' ? 1 : 0;
    const sec = SECS.includes(o.sec) ? o.sec : 20;
    return { mode, n, noHonor, dropWan28, ghost, base, cap, horses, horseMode, horseCustom, ghostHorseMod, horseVal, streakHorse, sec };
  };

  const normalizeHorseCustom = (arr, noHonor = false) => {
    if (!Array.isArray(arr)) return noHonor ? [1, 5, 9] : DEFAULT_HORSE_CUSTOM.slice();
    const out = [...new Set(arr.filter((v) => Number.isInteger(v) && ((v >= 1 && v <= 9) || (!noHonor && v >= 27 && v <= 33))))].sort(
      (a, b) => a - b,
    );
    return out.length ? out : [1, 5, 9];
  };

  // 翻鬼：由指示牌推下一隻（同花色循環，風牌東南西北循環，三元中發白循環，跳過不在牌副內的牌）
  const nextGhost = (flipTile, opt = {}) => {
    const active = new Set(deckTiles(opt));
    if (flipTile < 0 || flipTile >= 34) return -1;
    if (flipTile < 27) {
      const base = Math.floor(flipTile / 9) * 9;
      let r = flipTile % 9;
      for (let i = 0; i < 9; i++) {
        r = (r + 1) % 9;
        const cand = base + r;
        if (active.has(cand)) return cand;
      }
      return -1;
    }
    if (flipTile <= 30) {
      for (let i = 1; i <= 4; i++) {
        const cand = 27 + ((flipTile - 27 + i) % 4);
        if (active.has(cand)) return cand;
      }
      return -1;
    }
    for (let i = 1; i <= 3; i++) {
      const cand = 31 + ((flipTile - 31 + i) % 3);
      if (active.has(cand)) return cand;
    }
    return -1;
  };

  const countTiles = (tiles, ghost = -1) => {
    const cnt = new Int8Array(34);
    let g = 0;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t === ghost && ghost >= 0) g++;
      else if (t >= 0 && t < 34) cnt[t]++;
    }
    return { cnt, g };
  };

  const sortHand = (arr, ghost = -1) => {
    arr.sort((a, b) => {
      const ga = a === ghost && ghost >= 0 ? 0 : 1;
      const gb = b === ghost && ghost >= 0 ? 0 : 1;
      return ga - gb || a - b;
    });
    return arr;
  };

  /* ---------- 馬位換算 ---------- */
  // 相對莊家座位 0..n-1：
  // 4 人：萬筒條 1,5,9→0, 2,6→1, 3,7→2, 4,8→3；東27/中31→0, 南28/發32→1, 西29/白33→2, 北30→3
  // 3 人：萬筒條 (v-1)%3；東27/中31→0, 南28/發32→1, 西29/北30/白33→2
  const horseSeats = (tile, n = 4) => {
    if (tile < 0 || tile >= 34) return -1;
    if (tile < 27) {
      const r = tile % 9; // 0..8 代表點數 1..9
      return n === 3 ? r % 3 : r % 4;
    }
    if (n === 3) {
      if (tile === 27 || tile === 31) return 0;
      if (tile === 28 || tile === 32) return 1;
      return 2;
    }
    if (tile === 27 || tile === 31) return 0;
    if (tile === 28 || tile === 32) return 1;
    if (tile === 29 || tile === 33) return 2;
    return 3;
  };
  const isFixedHorse = (tile, horseMode, horseCustom) => {
    if (tile < 0 || tile >= 34) return false;
    const spec = HORSE_PRESETS[horseMode];
    if (spec) {
      if (tile < 27) return spec.nums.includes((tile % 9) + 1);
      return spec.honors.includes(tile);
    }
    if (horseMode === 'custom') {
      const list = normalizeHorseCustom(horseCustom, false);
      if (tile < 27) return list.includes((tile % 9) + 1);
      return list.includes(tile);
    }
    return false;
  };
  const horseHit = (tile, rel, n = 4, horseMode = 'seat', horseCustom) =>
    horseMode === 'seat' ? horseSeats(tile, n) === rel : isFixedHorse(tile, horseMode, horseCustom);

  /* ---------- 極速胡牌判定（支援最多 4 隻鬼牌，< 0.1ms） ---------- */
  // 單一花色（9 格 0..8）組成純面子最少需要幾隻鬼牌
  const suitMeldGhosts = (a, i, memo) => {
    while (i < 9 && a[i] === 0) i++;
    if (i === 9) return 0;
    let key = i;
    for (let k = i; k < 9; k++) key = key * 5 + a[k];
    if (memo.has(key)) return memo.get(key);
    let best = 99;
    const c = a[i];
    // 1. 刻子（不足 3 隻補鬼）
    if (c >= 3) {
      a[i] -= 3;
      const v = suitMeldGhosts(a, i, memo);
      if (v < best) best = v;
      a[i] += 3;
    } else {
      const need = 3 - c;
      a[i] = 0;
      const v = need + suitMeldGhosts(a, i + 1, memo);
      if (v < best) best = v;
      a[i] = c;
    }
    // 2. 順子 (i, i+1, i+2)（貪心用盡已有的 i+1, i+2，不浪費鬼牌；i=7 時補 (G, 7, 8)）
    if (i <= 6) {
      const t1 = a[i + 1] > 0 ? 1 : 0;
      const t2 = a[i + 2] > 0 ? 1 : 0;
      const need = 2 - t1 - t2;
      if (need < 2) {
        a[i] -= 1;
        a[i + 1] -= t1;
        a[i + 2] -= t2;
        const v = need + suitMeldGhosts(a, i, memo);
        if (v < best) best = v;
        a[i] += 1;
        a[i + 1] += t1;
        a[i + 2] += t2;
      }
    } else if (i === 7 && a[8] > 0) {
      // (6=鬼, 7, 8) 只需 1 鬼
      a[7] -= 1;
      a[8] -= 1;
      const v = 1 + suitMeldGhosts(a, 7, memo);
      if (v < best) best = v;
      a[7] += 1;
      a[8] += 1;
    }
    memo.set(key, best);
    return best;
  };

  const suitMinGhosts = (cnt, off) => {
    const a = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      a[i] = cnt[off + i];
      sum += a[i];
    }
    if (!sum) return { meld: 0, pair: 99 };
    const memo = new Map();
    const meld = suitMeldGhosts(a, 0, memo);
    let pair = 99;
    for (let p = 0; p < 9; p++) {
      if (!a[p]) continue;
      if (a[p] >= 2) {
        a[p] -= 2;
        const v = suitMeldGhosts(a, 0, memo);
        if (v < pair) pair = v;
        a[p] += 2;
      } else {
        a[p] -= 1;
        const v = 1 + suitMeldGhosts(a, 0, memo);
        if (v < pair) pair = v;
        a[p] += 1;
      }
    }
    return { meld, pair };
  };

  const honorMinGhosts = (cnt) => {
    let meld = 0;
    let hasAny = false;
    for (let t = 27; t < 34; t++) {
      const c = cnt[t];
      if (!c) continue;
      hasAny = true;
      const rem = c % 3;
      if (rem) meld += 3 - rem;
    }
    if (!hasAny) return { meld: 0, pair: 99 };
    let pair = 99;
    for (let p = 27; p < 34; p++) {
      const c = cnt[p];
      if (!c) continue;
      const baseRem = c % 3;
      const baseCost = baseRem ? 3 - baseRem : 0;
      const use = c >= 2 ? 2 : 1;
      const newRem = (c - use) % 3;
      const newCost = (use === 1 ? 1 : 0) + (newRem ? 3 - newRem : 0);
      const total = meld - baseCost + newCost;
      if (total < pair) pair = total;
    }
    return { meld, pair };
  };

  const isSevenPairs = (cnt, g, totalLen) => {
    if (totalLen !== 14) return false;
    let odd = 0;
    for (let t = 0; t < 34; t++) if (cnt[t] & 1) odd++;
    return g >= odd;
  };

  const isThirteenOrphans = (cnt, g, totalLen) => {
    if (totalLen !== 14) return false;
    let nonOrphan = 0;
    let missing = 0;
    let extra = 0;
    for (let t = 0; t < 34; t++) {
      const c = cnt[t];
      if (!ORPHAN_SET.has(t)) nonOrphan += c;
      else if (c === 0) missing++;
      else extra += c - 1;
    }
    return nonOrphan === 0 && extra <= 1 && missing <= g;
  };

  const canWin = (tiles, ghost = -1) => {
    const len = tiles.length;
    if (len < 2 || len % 3 !== 2) return false;
    const { cnt, g } = countTiles(tiles, ghost);
    if (len === 14) {
      if (isSevenPairs(cnt, g, len)) return true;
      if (isThirteenOrphans(cnt, g, len)) return true;
    }
    const s0 = suitMinGhosts(cnt, 0);
    const s1 = suitMinGhosts(cnt, 9);
    const s2 = suitMinGhosts(cnt, 18);
    const sh = honorMinGhosts(cnt);
    const base = s0.meld + s1.meld + s2.meld + sh.meld;
    const minG = Math.min(
      base + 2, // 兩隻鬼牌做眼
      s0.pair + s1.meld + s2.meld + sh.meld,
      s0.meld + s1.pair + s2.meld + sh.meld,
      s0.meld + s1.meld + s2.pair + sh.meld,
      s0.meld + s1.meld + s2.meld + sh.pair,
    );
    return g >= minG;
  };

  /* ---------- 上 / 槓 / 聽牌 ---------- */
  const chiOptions = (hand, t, ghost = -1) => {
    if (t < 0 || t >= 27 || (ghost >= 0 && t === ghost)) return [];
    const { cnt } = countTiles(hand, ghost);
    const r = t % 9;
    const out = [];
    const ok = (x) => x !== ghost && cnt[x] > 0;
    if (r >= 2 && ok(t - 2) && ok(t - 1)) out.push([t - 2, t - 1]);
    if (r >= 1 && r <= 7 && ok(t - 1) && ok(t + 1)) out.push([t - 1, t + 1]);
    if (r <= 6 && ok(t + 1) && ok(t + 2)) out.push([t + 1, t + 2]);
    return out;
  };

  const kongOptions = (hand, melds = [], ghost = -1) => {
    const { cnt } = countTiles(hand, ghost);
    const out = [];
    for (let t = 0; t < 34; t++) {
      if (t === ghost && ghost >= 0) continue;
      if (cnt[t] === 4) out.push({ type: 'an', t });
    }
    for (const m of melds) {
      if (m.type === 'pon' && m.t !== ghost && cnt[m.t] >= 1) out.push({ type: 'add', t: m.t });
    }
    return out;
  };

  const tenpai = (hand, ghost = -1, opt = {}) => {
    if (hand.length < 1 || hand.length % 3 !== 1) return [];
    const pool = deckTiles(opt);
    const out = [];
    for (let i = 0; i < pool.length; i++) {
      const t = pool[i];
      hand.push(t);
      const ok = canWin(hand, ghost, opt);
      hand.pop();
      if (ok) out.push(t);
    }
    return out;
  };

  /* ---------- 雞平胡計番（含拆解最佳牌型） ---------- */
  // 枚舉不含鬼牌的標準拆解：{ pair, melds: [{ type: 'tri'|'seq', t }] }
  const decomposeStd = (cnt, meldsOut, res) => {
    let i = 0;
    while (i < 34 && cnt[i] === 0) i++;
    if (i === 34) {
      res.push(meldsOut.slice());
      return;
    }
    if (cnt[i] >= 3) {
      cnt[i] -= 3;
      meldsOut.push({ type: 'tri', t: i });
      decomposeStd(cnt, meldsOut, res);
      meldsOut.pop();
      cnt[i] += 3;
    }
    if (i < 27 && i % 9 <= 6 && cnt[i + 1] > 0 && cnt[i + 2] > 0) {
      cnt[i] -= 1;
      cnt[i + 1] -= 1;
      cnt[i + 2] -= 1;
      meldsOut.push({ type: 'seq', t: i });
      decomposeStd(cnt, meldsOut, res);
      meldsOut.pop();
      cnt[i] += 1;
      cnt[i + 1] += 1;
      cnt[i + 2] += 1;
    }
  };

  const allDecompositions = (hand) => {
    const { cnt } = countTiles(hand, -1);
    const out = [];
    for (let p = 0; p < 34; p++) {
      if (cnt[p] >= 2) {
        cnt[p] -= 2;
        const ms = [];
        decomposeStd(cnt, [], ms);
        for (const m of ms) out.push({ pair: p, melds: m });
        cnt[p] += 2;
      }
    }
    return out;
  };

  // 回傳 { fan, rawFan, names, fanItems, basePay }
  const scoreHand = (hand, melds = [], opt = {}, meta = {}) => {
    const mode = opt.mode || 'chicken';
    const base = opt.base || 10;
    const cap = opt.cap || 8;
    const type = meta.type || 'ron';
    const afterKong = !!meta.afterKong;

    if (mode === 'ghost') {
      const names = ['鬼牌胡'];
      const fanItems = [{ n: '鬼牌胡', f: 0 }];
      const basePay = type === 'zimo' ? base * 2 : base;
      return { fan: 0, rawFan: 0, names, fanItems, basePay };
    }

    const allTiles = [...hand];
    for (const m of melds) {
      if (m.tiles) allTiles.push(...m.tiles);
    }
    const suits = new Set();
    let hasHonor = false;
    for (const t of allTiles) {
      if (t >= 27) hasHonor = true;
      else suits.add(Math.floor(t / 9));
    }
    const isAllHonor = hasHonor && suits.size === 0;
    const isPure = !hasHonor && suits.size === 1;
    const isHalf = hasHonor && suits.size === 1;
    const openMelds = melds.filter((m) => m.type !== 'an');
    const isClosed = openMelds.length === 0;

    const { cnt } = countTiles(hand, -1);
    const seven = hand.length === 14 && isSevenPairs(cnt, 0, 14);
    const orphans = hand.length === 14 && isThirteenOrphans(cnt, 0, 14);

    // 最佳番數組合（若同時有七對子與標準拆解，取最高番數）
    let bestFan = -1;
    let bestNames = [];
    let bestItems = [];
    const evalCandidate = (candFan, candItems) => {
      if (candFan > bestFan) {
        bestFan = candFan;
        bestItems = candItems;
        bestNames = candItems.map((x) => x.n);
      }
    };

    const addBonuses = (f, items) => {
      if (isClosed && !orphans) {
        f += 1;
        items.push({ n: '門前清', f: 1 });
      }
      if (type === 'zimo') {
        f += 1;
        items.push({ n: '自摸', f: 1 });
        if (afterKong) {
          f += 1;
          items.push({ n: '槓上自摸', f: 1 });
        }
      } else if (type === 'qiang') {
        f += 1;
        items.push({ n: '搶槓胡', f: 1 });
      }
      if (f === 0 && items.length === 0) items.push({ n: '雞胡', f: 0 });
      return { f, items };
    };

    if (orphans) {
      const r = addBonuses(10, [{ n: '十三么', f: 10 }]);
      evalCandidate(r.f, r.items);
    }
    if (seven) {
      let f = 4;
      const items = [{ n: '七對子', f: 4 }];
      if (isAllHonor) {
        f += 10;
        items.push({ n: '字一色', f: 10 });
      } else if (isPure) {
        f += 7;
        items.push({ n: '清一色', f: 7 });
      } else if (isHalf) {
        f += 3;
        items.push({ n: '混一色', f: 3 });
      }
      const r = addBonuses(f, items);
      evalCandidate(r.f, r.items);
    }

    const decomps = allDecompositions(hand);
    const fixedMelds = melds.map((m) => ({ type: m.type === 'chi' ? 'seq' : 'tri', t: m.t }));
    for (const d of decomps) {
      const allM = [...fixedMelds, ...d.melds];
      let f = 0;
      const items = [];
      const dragonTris = allM.filter((m) => m.type === 'tri' && m.t >= 31 && m.t <= 33).length;
      const allTri = allM.every((m) => m.type === 'tri');
      const allSeq = allM.every((m) => m.type === 'seq');
      if (isAllHonor) {
        f += 10;
        items.push({ n: '字一色', f: 10 });
      } else if (isPure) {
        f += 7;
        items.push({ n: '清一色', f: 7 });
      } else if (isHalf) {
        f += 3;
        items.push({ n: '混一色', f: 3 });
      }
      if (dragonTris === 3) {
        f += 8;
        items.push({ n: '大三元', f: 8 });
      } else if (dragonTris === 2 && d.pair >= 31 && d.pair <= 33) {
        f += 5;
        items.push({ n: '小三元', f: 5 });
      }
      if (allTri) {
        f += 3;
        items.push({ n: '對對胡', f: 3 });
      } else if (allSeq && d.pair < 27) {
        f += 1;
        items.push({ n: '平胡', f: 1 });
      }
      const r = addBonuses(f, items);
      evalCandidate(r.f, r.items);
    }

    // 理論上 canWin 為真一定至少命中一種；保底雞胡
    if (bestFan < 0) {
      const r = addBonuses(0, []);
      bestFan = r.f;
      bestItems = r.items;
      bestNames = r.items.map((x) => x.n);
    }

    const rawFan = bestFan;
    const fan = Math.min(cap, rawFan);
    const unit = base * Math.pow(2, fan);
    // 自摸：每家輸 base * 2^fan；出銃／搶槓：放銃家輸 base * 2^fan * 2
    const basePay = type === 'zimo' ? unit : unit * 2;
    return { fan, rawFan, names: bestNames, fanItems: bestItems, basePay };
  };

  /* ---------- 時間與結算輔助 ---------- */
  const due = (st, away = false) => {
    if (!st || (st.ph !== 'play' && st.ph !== 'claim')) return 0;
    const s = st.opt?.sec ?? 20;
    const baseLim = st.ph === 'claim' ? (s ? Math.min(s, CLAIM_MAX) : 0) : s;
    const lim = away ? Math.min(baseLim || GONE, GONE) : baseLim;
    return (st.turnAt || st.at || 0) + PAUSE + (lim ? lim * 1000 : SLOW);
  };

  const at = (st) => st?.res?.at || st?.hist?.[st.hist.length - 1]?.at || st?.at || 0;

  const nets = (st) => {
    const out = {};
    if (!st?.scores) return out;
    for (const k of Object.keys(st.scores)) out[k] = st.scores[k] || 0;
    return out;
  };

  const used = (st, id) => {
    if (!st) return false;
    if (st.p.includes(id)) return true;
    if (has(st.scores, id) && st.scores[id] !== 0) return true;
    if (st.hist && st.hist.some((h) => h.delta && has(h.delta, id))) return true;
    return false;
  };

  /* ---------- 內部狀態更新工具 ---------- */
  const fullHand = (sec, id) => {
    const h = sec.h[id] ? sec.h[id].slice() : [];
    const d = has(sec.drawn, id) ? sec.drawn[id] : -1;
    if (d >= 0) h.push(d);
    return h;
  };

  const syncHandN = (st, sec) => {
    st.handN = {};
    for (const id of st.p) st.handN[id] = sec.h[id] ? sec.h[id].length : 0;
    st.wallLeft = sec.wall.length;
  };

  const removeFromHand = (sec, id, tilesToRemove) => {
    for (const t of tilesToRemove) {
      if (has(sec.drawn, id) && sec.drawn[id] === t) {
        sec.drawn[id] = -1;
      } else {
        const idx = sec.h[id].indexOf(t);
        if (idx >= 0) sec.h[id].splice(idx, 1);
      }
    }
    if (has(sec.drawn, id) && sec.drawn[id] >= 0) {
      sec.h[id].push(sec.drawn[id]);
      sec.drawn[id] = -1;
    }
  };

  const addScore = (st, id, v) => {
    st.scores[id] = (st.scores[id] || 0) + v;
  };

  const kongPay = (st, type, byId, fromId = null) => {
    const base = st.opt.base;
    if (type === 'ming' && fromId !== null) {
      addScore(st, byId, base);
      addScore(st, fromId, -base);
      st.kongs[byId] = (st.kongs[byId] || 0) + base;
      st.kongs[fromId] = (st.kongs[fromId] || 0) - base;
    } else if (type === 'an' || type === 'add') {
      const unit = type === 'an' ? base * 2 : base;
      for (const other of st.p) {
        if (other === byId) continue;
        addScore(st, other, -unit);
        addScore(st, byId, unit);
        st.kongs[other] = (st.kongs[other] || 0) - unit;
        st.kongs[byId] = (st.kongs[byId] || 0) + unit;
      }
    }
  };

  const endDraw = (st, sec, now) => {
    const delta = {};
    for (const id of st.p) delta[id] = st.kongs[id] || 0;
    const hands = {};
    for (const id of st.p) hands[id] = sortHand(fullHand(sec, id), st.ghostTile);
    const res = {
      winner: 0,
      from: 0,
      type: 'draw',
      winTile: -1,
      hand: [],
      melds: [],
      hands,
      fan: 0,
      rawFan: 0,
      names: ['流局'],
      horses: [],
      delta,
      kongDelta: { ...st.kongs },
      basePay: 0,
      horsePay: 0,
      streak: st.streak,
      dealer: st.p[st.dealer] || 0,
      at: now,
    };
    st.ph = 'end';
    st.res = res;
    st.claims = {};
    st.passed = [];
    st.chosen = {};
    st.hasDrawn = false;
    st.last = null;
    st.handsCount += 1;
    st.hist.push({ n: st.handsCount, type: 'draw', winner: 0, from: 0, fan: 0, names: ['流局'], delta, at: now });
    if (st.hist.length > 30) st.hist.splice(0, st.hist.length - 30);
    st.at = now;
    st.turnAt = now;
    st.t += 1;
    pushEv(st, { a: 'draw', by: 0, t: -1 }, now);
    res.replay = st.fullLog.slice();
    syncHandN(st, sec);
  };

  const drawTile = (st, sec, seatIdx, fromTail, now) => {
    if (sec.wall.length === 0) {
      endDraw(st, sec, now);
      return false;
    }
    const id = st.p[seatIdx];
    if (has(sec.drawn, id) && sec.drawn[id] >= 0) {
      sec.h[id].push(sec.drawn[id]);
      sec.drawn[id] = -1;
    }
    sortHand(sec.h[id], st.ghostTile);
    const tile = fromTail ? sec.wall.pop() : sec.wall.shift();
    sec.drawn[id] = tile;
    st.turn = seatIdx;
    st.ph = 'play';
    st.hasDrawn = true;
    st.afterKong = !!fromTail;
    st.claims = {};
    st.passed = [];
    st.chosen = {};
    st.at = now;
    st.turnAt = now;
    st.t += 1;
    syncHandN(st, sec);
    return true;
  };

  const finishWin = (st, sec, winnerId, fromId, type, winTile, now) => {
    const winHand = type === 'zimo' ? fullHand(sec, winnerId) : [...fullHand(sec, winnerId), winTile];
    sortHand(winHand, st.ghostTile);
    const winMelds = st.melds[winnerId] ? st.melds[winnerId].map((m) => ({ ...m, tiles: m.tiles.slice() })) : [];
    const sc = scoreHand(winHand, winMelds, st.opt, { type, afterKong: type === 'zimo' && st.afterKong });

    // 買馬 / 跑馬與連莊加馬（鬼牌模式有買馬時：有鬼胡少 2 隻、下限 2 隻；無鬼胡多 2 隻）
    const n = st.opt.n;
    const horseMode = HORSE_MODE_IDS.includes(st.opt.horseMode) ? st.opt.horseMode : 'seat';
    const horseCustom = horseMode === 'custom' ? normalizeHorseCustom(st.opt.horseCustom, st.opt.noHonor) : null;
    const baseHorses = st.opt.horses || 0;
    const extraHorses = st.streak > 0 ? (st.opt.streakHorse || 0) * st.streak : 0;
    const totalHorses = baseHorses + extraHorses;
    const winGhostCount = st.ghostTile >= 0 ? winHand.filter((t) => t === st.ghostTile).length : 0;
    const horseModOn = st.opt.mode === 'ghost' && st.ghostTile >= 0 && st.opt.ghostHorseMod !== false && totalHorses > 0;
    const floorHorses = Math.min(2, totalHorses);
    const wantHorses = horseModOn ? (winGhostCount > 0 ? Math.max(floorHorses, totalHorses - 2) : totalHorses + 2) : totalHorses;
    const ghostHorseAdj = wantHorses - totalHorses;
    const ghostHorseFloor = horseModOn && winGhostCount > 0 && wantHorses === floorHorses && totalHorses - 2 < floorHorses;
    const horseCount = Math.min(sec.wall.length, wantHorses);
    const winnerIdx = st.p.indexOf(winnerId);
    const rel = (winnerIdx - st.dealer + n) % n;
    const horses = [];
    let horseHits = 0;
    for (let i = 0; i < horseCount; i++) {
      const ht = sec.wall.shift();
      const seat = horseMode === 'seat' ? horseSeats(ht, n) : isFixedHorse(ht, horseMode, horseCustom) ? 0 : -1;
      const hit = horseHit(ht, rel, n, horseMode, horseCustom);
      if (hit) horseHits++;
      horses.push({ t: ht, seat, hit });
    }
    const horsePay = horseHits * (st.opt.horseVal || 0);
    const eachPay = sc.basePay + horsePay;

    const delta = {};
    for (const id of st.p) delta[id] = st.kongs[id] || 0;
    if (type === 'zimo') {
      for (const id of st.p) {
        if (id === winnerId) continue;
        addScore(st, id, -eachPay);
        addScore(st, winnerId, eachPay);
        delta[id] = (delta[id] || 0) - eachPay;
        delta[winnerId] = (delta[winnerId] || 0) + eachPay;
      }
    } else {
      addScore(st, fromId, -eachPay);
      addScore(st, winnerId, eachPay);
      delta[fromId] = (delta[fromId] || 0) - eachPay;
      delta[winnerId] = (delta[winnerId] || 0) + eachPay;
    }

    const hands = {};
    const meldsAll = {};
    for (const id of st.p) {
      hands[id] = sortHand(fullHand(sec, id), st.ghostTile);
      meldsAll[id] = st.melds[id] ? st.melds[id].map((m) => ({ ...m, tiles: m.tiles.slice() })) : [];
    }
    if (type !== 'zimo') {
      hands[winnerId] = winHand.slice();
    }

    const res = {
      winner: winnerId,
      from: fromId,
      type,
      winTile,
      hand: winHand,
      melds: winMelds,
      hands,
      meldsAll,
      ghostTile: st.ghostTile,
      flipTile: st.flipTile,
      fan: sc.fan,
      rawFan: sc.rawFan,
      names: sc.names,
      fanItems: sc.fanItems,
      horses,
      horseMode,
      ...(horseCustom ? { horseCustom } : {}),
      ghostCount: winGhostCount,
      ghostHorseAdj,
      ...(ghostHorseFloor ? { ghostHorseFloor: true } : {}),
      horseHits,
      delta,
      kongDelta: { ...st.kongs },
      basePay: sc.basePay,
      horsePay,
      streak: st.streak,
      dealer: st.p[st.dealer] || 0,
      keepDealer: winnerIdx === st.dealer,
      at: now,
    };
    st.ph = 'end';
    st.res = res;
    st.claims = {};
    st.passed = [];
    st.chosen = {};
    st.hasDrawn = false;
    st.last = null;
    st.handsCount += 1;
    st.hist.push({
      n: st.handsCount,
      type,
      winner: winnerId,
      from: fromId,
      fan: sc.fan,
      names: sc.names,
      horseHits,
      delta,
      at: now,
    });
    if (st.hist.length > 30) st.hist.splice(0, st.hist.length - 30);
    st.at = now;
    st.turnAt = now;
    st.t += 1;
    pushEv(st, { a: 'win', by: winnerId, from: fromId, t: winTile, type }, now);
    res.replay = st.fullLog.slice();
    syncHandN(st, sec);
  };

  const rotateDealerAfterEnd = (st) => {
    if (!st.res) return;
    if (st.res.type === 'draw') return; // 流局維持原莊家與連莊數（不加馬）
    if (st.res.keepDealer) {
      st.streak += 1;
    } else {
      st.dealer = (st.dealer + 1) % st.opt.n;
      st.streak = 0;
      st.round += 1;
      if (st.round > st.opt.n) {
        st.round = 1;
        st.wind = (st.wind + 1) % 4;
      }
    }
  };

  const startHand = (st, sec, rnd, now) => {
    if (st.ph === 'end') rotateDealerAfterEnd(st);
    const active = deckTiles(st.opt);
    const wall = [];
    for (const t of active) for (let c = 0; c < 4; c++) wall.push(t);
    for (let i = wall.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      const tmp = wall[i];
      wall[i] = wall[j];
      wall[j] = tmp;
    }

    let flipTile = -1;
    let ghostTile = -1;
    if (st.opt.mode === 'ghost') {
      if (st.opt.ghost === 'flip') {
        flipTile = wall.pop();
        ghostTile = nextGhost(flipTile, st.opt);
      } else if (typeof st.opt.ghost === 'number' && st.opt.ghost >= 0) {
        ghostTile = active.includes(st.opt.ghost) ? st.opt.ghost : active[0];
      }
    }

    const h = {};
    const drawn = {};
    st.melds = {};
    st.rivers = {};
    st.kongs = {};
    for (const id of st.p) {
      const hand = [];
      for (let k = 0; k < 13; k++) hand.push(wall.shift());
      h[id] = sortHand(hand, ghostTile);
      drawn[id] = -1;
      st.melds[id] = [];
      st.rivers[id] = [];
      st.kongs[id] = 0;
      if (!has(st.scores, id)) st.scores[id] = 0;
    }
    const dealerId = st.p[st.dealer];
    drawn[dealerId] = wall.shift();

    sec.n = (sec.n || 0) + 1;
    sec.wall = wall;
    sec.h = h;
    sec.drawn = drawn;

    st.flipTile = flipTile;
    st.ghostTile = ghostTile;
    st.turn = st.dealer;
    st.ph = 'play';
    st.hasDrawn = true;
    st.afterKong = false;
    st.last = null;
    st.ev = null;
    st.log = [];
    st.fullLog = [];
    st.claims = {};
    st.passed = [];
    st.chosen = {};
    st.res = null;
    st.at = now;
    st.turnAt = now;
    st.t += 1;
    syncHandN(st, sec);
  };

  const buildClaimsAfterDiscard = (st, sec, byIdx, t) => {
    const claims = {};
    if (t === st.ghostTile && st.ghostTile >= 0) return claims;
    const n = st.opt.n;
    for (let step = 1; step < n; step++) {
      const idx = (byIdx + step) % n;
      const id = st.p[idx];
      const h = sec.h[id];
      const cl = {};
      // 鬼牌模式：只能自摸或搶槓胡，不能食別人出銃
      if (st.opt.mode !== 'ghost' && canWin([...h, t], st.ghostTile)) cl.win = true;
      const { cnt } = countTiles(h, st.ghostTile);
      if (cnt[t] >= 2) cl.pon = true;
      if (cnt[t] >= 3 && sec.wall.length > 0) cl.kong = true;
      if (step === 1 && st.opt.mode === 'chicken') {
        const chis = chiOptions(h, t, st.ghostTile);
        if (chis.length) cl.chi = chis;
      }
      if (cl.win || cl.pon || cl.kong || cl.chi) claims[id] = cl;
    }
    return claims;
  };

  const buildClaimsAfterAddKong = (st, sec, byIdx, t) => {
    const claims = {};
    const n = st.opt.n;
    for (let step = 1; step < n; step++) {
      const idx = (byIdx + step) % n;
      const id = st.p[idx];
      if (canWin([...sec.h[id], t], st.ghostTile)) claims[id] = { win: true };
    }
    return claims;
  };

  const answered = (st, id) => has(st.chosen, id) || st.passed.includes(id);

  // 結算 claim 窗口（優先級：胡 > 槓/碰 > 上；多胡取離出牌者逆時針最近者）
  const resolveClaims = (st, sec, now) => {
    const byId = st.last.by;
    const byIdx = st.p.indexOf(byId);
    const t = st.last.t;
    const isKongRob = !!st.last.kong;
    const n = st.opt.n;
    const order = [];
    for (let s = 1; s < n; s++) order.push(st.p[(byIdx + s) % n]);

    const claimants = Object.keys(st.claims).map(Number);
    const allDone = claimants.every((id) => answered(st, id));

    // 若已有人按胡，且排在他前面的可胡玩家全部都已表態，就立即結算胡牌
    const winWait = order.find((id) => st.claims[id]?.win && !answered(st, id));
    const winPick = order.find((id) => st.chosen[id]?.a === 'win');
    if (winPick && (!winWait || order.indexOf(winPick) < order.indexOf(winWait))) {
      finishWin(st, sec, winPick, byId, isKongRob ? 'qiang' : 'ron', t, now);
      return;
    }

    if (!allDone) {
      st.t += 1;
      return;
    }

    // 1. 胡
    if (winPick) {
      finishWin(st, sec, winPick, byId, isKongRob ? 'qiang' : 'ron', t, now);
      return;
    }

    // 搶槓胡全員過：現在才真正完成加槓付款與補牌
    if (isKongRob) {
      st.last = null;
      kongPay(st, 'add', byId);
      drawTile(st, sec, byIdx, true, now);
      return;
    }

    // 2. 槓 / 碰
    const pkPick = order.find((id) => st.chosen[id]?.a === 'kong' || st.chosen[id]?.a === 'pon');
    if (pkPick) {
      const act = st.chosen[pkPick].a;
      const pkIdx = st.p.indexOf(pkPick);
      st.rivers[byId].pop();
      if (act === 'pon') {
        removeFromHand(sec, pkPick, [t, t]);
        sortHand(sec.h[pkPick], st.ghostTile);
        st.melds[pkPick].push({ type: 'pon', t, tiles: [t, t, t], from: byId });
        st.turn = pkIdx;
        st.ph = 'play';
        st.hasDrawn = false;
        st.afterKong = false;
        st.last = null;
        st.claims = {};
        st.passed = [];
        st.chosen = {};
        st.at = now;
        st.turnAt = now;
        st.t += 1;
        pushEv(st, { a: 'pon', by: pkPick, from: byId, t }, now);
        syncHandN(st, sec);
      } else {
        removeFromHand(sec, pkPick, [t, t, t]);
        sortHand(sec.h[pkPick], st.ghostTile);
        st.melds[pkPick].push({ type: 'ming', t, tiles: [t, t, t, t], from: byId });
        st.last = null;
        kongPay(st, 'ming', pkPick, byId);
        pushEv(st, { a: 'ming', by: pkPick, from: byId, t }, now);
        drawTile(st, sec, pkIdx, true, now);
      }
      return;
    }

    // 3. 上（僅下家且雞平模式）
    const chiPick = order.find((id) => st.chosen[id]?.a === 'chi');
    if (chiPick) {
      const pair = st.chosen[chiPick].tiles;
      const chiIdx = st.p.indexOf(chiPick);
      st.rivers[byId].pop();
      removeFromHand(sec, chiPick, pair);
      sortHand(sec.h[chiPick], st.ghostTile);
      const tiles = [t, pair[0], pair[1]].sort((a, b) => a - b);
      st.melds[chiPick].push({ type: 'chi', t, tiles, from: byId });
      st.turn = chiIdx;
      st.ph = 'play';
      st.hasDrawn = false;
      st.afterKong = false;
      st.last = null;
      st.claims = {};
      st.passed = [];
      st.chosen = {};
      st.at = now;
      st.turnAt = now;
      st.t += 1;
      pushEv(st, { a: 'chi', by: chiPick, from: byId, t, tiles }, now);
      syncHandN(st, sec);
      return;
    }

    // 4. 全部過：下家摸牌（保留 st.last 讓最新棄牌持續標亮至下次出牌或鳴牌）
    drawTile(st, sec, (byIdx + 1) % n, false, now);
  };

  /* ---------- 電腦 AI ---------- */
  // 評估剩餘手牌的保留價值（越低越先打出）
  const tileValue = (h, idx, ghost) => {
    const t = h[idx];
    if (t === ghost && ghost >= 0) return 9999;
    let score = 0;
    let copies = 0;
    for (let i = 0; i < h.length; i++) if (h[i] === t) copies++;
    if (copies >= 3) score += 80;
    else if (copies === 2) score += 45;
    if (t < 27) {
      const r = t % 9;
      // 中張連性較高
      score += 10 - Math.abs(r - 4) * 2;
      for (let i = 0; i < h.length; i++) {
        if (i === idx || (h[i] === ghost && ghost >= 0) || h[i] >= 27) continue;
        if (Math.floor(h[i] / 9) !== Math.floor(t / 9)) continue;
        const d = Math.abs(h[i] - t);
        if (d === 1) score += 20;
        else if (d === 2) score += 10;
      }
    } else {
      // 孤字牌最先打
      score += copies === 1 ? 0 : 12;
    }
    return score;
  };

  const botPickDiscard = (hand, ghost, opt) => {
    const nonGhost = [];
    for (let i = 0; i < hand.length; i++) {
      if (hand[i] !== ghost || ghost < 0) nonGhost.push(i);
    }
    const candIdx = nonGhost.length ? nonGhost : [hand.length - 1];
    // 先試打出後能聽牌且聽張最多者
    let bestTenpai = -1;
    let bestTile = -1;
    const seen = new Set();
    for (const i of candIdx) {
      const t = hand[i];
      if (seen.has(t)) continue;
      seen.add(t);
      const rest = hand.slice();
      rest.splice(i, 1);
      const wait = tenpai(rest, ghost, opt);
      if (wait.length > bestTenpai && wait.length > 0) {
        bestTenpai = wait.length;
        bestTile = t;
      }
    }
    if (bestTile >= 0) return bestTile;

    let worstScore = Infinity;
    let worstTile = hand[candIdx[0]];
    for (const i of candIdx) {
      const sc = tileValue(hand, i, ghost);
      if (sc < worstScore) {
        worstScore = sc;
        worstTile = hand[i];
      }
    }
    return worstTile;
  };

  const botStep = (st, sec, now = Date.now()) => {
    if (!sec) return '';
    if (st.ph === 'claim') {
      const claimants = Object.keys(st.claims).map(Number);
      // 找出未表態的電腦（優先處理可胡者）
      const pending = claimants.filter((id) => id < 0 && !answered(st, id));
      if (!pending.length) return '';
      const bid = pending.find((id) => st.claims[id].win) ?? pending[0];
      const cl = st.claims[bid];
      if (cl.win) return step(st, { a: 'win', t: st.t }, bid, { rnd: true, sec, now });
      if (cl.kong) return step(st, { a: 'kong', t: st.t }, bid, { rnd: true, sec, now });
      if (cl.pon) return step(st, { a: 'pon', t: st.t }, bid, { rnd: true, sec, now });
      if (cl.chi && cl.chi.length && st.opt.mode === 'chicken') {
        // 僅在沒有破壞聽牌時上
        const h = sec.h[bid];
        if (!tenpai(h, st.ghostTile, st.opt).length) {
          return step(st, { a: 'chi', tiles: cl.chi[0], t: st.t }, bid, { rnd: true, sec, now });
        }
      }
      return step(st, { a: 'pass', t: st.t }, bid, { rnd: true, sec, now });
    }
    if (st.ph === 'play') {
      const curId = st.p[st.turn];
      if (curId >= 0) return '';
      const hand = fullHand(sec, curId);
      if (st.hasDrawn && canWin(hand, st.ghostTile)) {
        return step(st, { a: 'win', t: st.t }, curId, { rnd: true, sec, now });
      }
      if (st.hasDrawn && sec.wall.length > 0) {
        const kOpts = kongOptions(hand, st.melds[curId], st.ghostTile);
        if (kOpts.length) {
          return step(st, { a: 'kong', tile: kOpts[0].t, t: st.t }, curId, { rnd: true, sec, now });
        }
      }
      const d = botPickDiscard(hand, st.ghostTile, st.opt);
      return step(st, { a: 'discard', tile: d, t: st.t }, curId, { rnd: true, sec, now });
    }
    return '';
  };

  /* ---------- 主要狀態機 ---------- */
  // c = { rnd, sec, now, online, names }；手機樂觀預演時沒有 rnd / sec
  const step = (st, op, by, c = {}) => {
    const now = c.now || Date.now();
    const away = (id) => !!c.online && !c.online(id);
    const a = op.a;

    if (a === 'sit') {
      if (st.ph !== 'idle' && st.ph !== 'end') return '開局後不可以入座';
      if (st.p.includes(by)) return '';
      if (st.p.length >= st.opt.n) return '已經滿座';
      st.p.push(by);
      if (!has(st.scores, by)) st.scores[by] = 0;
      st.t += 1;
      return '';
    }

    if (a === 'leave') {
      if (st.ph !== 'idle' && st.ph !== 'end') return '玩完這一局才可以離座';
      if (!st.p.includes(by)) return '';
      st.p = st.p.filter((x) => x !== by);
      delete st.bots[by];
      if (!st.handsCount && !st.scores[by]) delete st.scores[by];
      st.t += 1;
      return '';
    }

    if (a === 'addbot') {
      if (st.ph !== 'idle' && st.ph !== 'end') return '玩完這一局才可以加電腦';
      if (st.p.length >= st.opt.n) return '已經滿座';
      const bid = BOT_IDS.find((id) => !st.p.includes(id));
      if (!bid) return '已經滿座';
      st.p.push(bid);
      st.bots[bid] = `電腦 ${Math.abs(bid)}`;
      if (!has(st.scores, bid)) st.scores[bid] = 0;
      st.t += 1;
      return '';
    }

    if (a === 'rmbot') {
      if (st.ph !== 'idle' && st.ph !== 'end') return '玩完這一局才可以移除電腦';
      const target = has(op, 'id') && op.id < 0 ? op.id : [...st.p].reverse().find((x) => x < 0);
      if (!target || !st.p.includes(target)) return '';
      st.p = st.p.filter((x) => x !== target);
      delete st.bots[target];
      if (!st.handsCount && !st.scores[target]) delete st.scores[target];
      st.t += 1;
      return '';
    }

    if (a === 'opt') {
      if (st.ph !== 'idle' && st.ph !== 'end') return '玩完這一局才可以改設定';
      const src = has(op, 'k') && typeof op.k === 'string' && has(op, 'v') ? { ...op, [op.k]: op.v } : op;
      const next = { ...st.opt };
      if (has(src, 'mode')) {
        const m = src.mode === 'ghost' ? 'ghost' : 'chicken';
        if (m !== next.mode) {
          next.mode = m;
          if (m === 'ghost') {
            if (!has(src, 'horses')) next.horses = 4;
            if (!has(src, 'horseVal')) next.horseVal = HORSE_VALS.includes(next.base) ? next.base : 10;
            if (!has(src, 'streakHorse')) next.streakHorse = 1;
            if (!has(src, 'ghost') && next.ghost === -1) next.ghost = next.noHonor ? 0 : 33;
          } else {
            if (!has(src, 'horses')) next.horses = 0;
            if (!has(src, 'streakHorse')) next.streakHorse = 0;
          }
        }
      }
      if (has(src, 'n')) {
        const nn = src.n === 3 ? 3 : 4;
        if (nn < st.p.length) {
          const excess = st.p.length - nn;
          const trim = [...st.p].reverse().filter((x) => x < 0);
          if (trim.length < excess) return '先請人離座再改人數';
          for (let i = 0; i < excess; i++) {
            const bid = trim[i];
            st.p = st.p.filter((x) => x !== bid);
            delete st.bots[bid];
            if (!st.handsCount && !st.scores[bid]) delete st.scores[bid];
          }
        }
        if (st.dealer >= nn) st.dealer = 0;
        next.n = nn;
      }
      if (has(src, 'noHonor')) next.noHonor = !!src.noHonor;
      if (has(src, 'dropWan28')) next.dropWan28 = !!src.dropWan28;
      if (has(src, 'ghost')) next.ghost = src.ghost;
      if (has(src, 'base')) next.base = src.base;
      if (has(src, 'cap')) next.cap = src.cap;
      if (has(src, 'horses')) next.horses = src.horses;
      if (has(src, 'horseMode')) next.horseMode = src.horseMode;
      if (has(src, 'horseCustom')) next.horseCustom = src.horseCustom;
      if (has(src, 'ghostHorseMod')) next.ghostHorseMod = !!src.ghostHorseMod;
      if (has(src, 'horseVal')) next.horseVal = src.horseVal;
      if (has(src, 'streakHorse')) next.streakHorse = src.streakHorse;
      if (has(src, 'sec')) next.sec = src.sec;
      st.opt = normalizeOpt(next);
      st.t += 1;
      return '';
    }

    if (a === 'close') {
      const keepOpt = st.opt;
      Object.assign(st, fresh(st.t + 1, keepOpt));
      if (c.sec) Object.assign(c.sec, hidden());
      return '';
    }

    if (a === 'go' || a === 'next') {
      if (st.ph !== 'idle' && st.ph !== 'end') return '這一局未完';
      if (st.p.length !== st.opt.n) return `需要 ${st.opt.n} 人先可以開局`;
      if (st.dealer >= st.p.length) st.dealer = 0;
      if (!c.rnd || !c.sec) return '';
      startHand(st, c.sec, c.rnd, now);
      return '';
    }

    // 動作版本檢查：避免重複點擊或過期動作
    if (has(op, 't') && op.t !== st.t) return a === 'late' || a === 'bot' || !c.rnd ? '' : '慢了一步，局面已經變了';

    if (a === 'bot') {
      if (!c.rnd || !c.sec) return '';
      return botStep(st, c.sec, now);
    }

    if (a === 'late') {
      if (!c.rnd || !c.sec) return '';
      if (st.ph === 'claim') {
        const overdue = Object.keys(st.claims)
          .map(Number)
          .filter((id) => !answered(st, id) && now >= due(st, away(id)) - 700);
        if (!overdue.length) return '';
        for (const id of overdue) st.passed.push(id);
        resolveClaims(st, c.sec, now);
        return '';
      }
      if (st.ph === 'play') {
        const curId = st.p[st.turn];
        if (now < due(st, away(curId)) - 700) return '';
        const drawn = has(c.sec.drawn, curId) ? c.sec.drawn[curId] : -1;
        const isG = (x) => st.opt.mode === 'ghost' && st.ghostTile >= 0 && x === st.ghostTile;
        let pick = drawn;
        if (pick < 0 || isG(pick)) {
          const h = c.sec.h[curId];
          pick = [...h].reverse().find((x) => !isG(x)) ?? (drawn >= 0 ? drawn : h[h.length - 1]);
        }
        return step(st, { a: 'discard', tile: pick, t: st.t }, curId, c);
      }
      return '';
    }

    if (st.ph === 'play') {
      const curId = st.p[st.turn];
      if (by !== curId) return '未輪到你';
      if (!c.sec) return '';
      const hand = fullHand(c.sec, by);

      if (a === 'win') {
        if (!st.hasDrawn) return '未摸牌不可以自摸';
        if (!canWin(hand, st.ghostTile)) return '未胡牌';
        finishWin(st, c.sec, by, by, 'zimo', c.sec.drawn[by], now);
        return '';
      }

      if (a === 'kong') {
        if (!st.hasDrawn) return '未摸牌不可以槓';
        if (c.sec.wall.length === 0) return '尾牌已摸晒，不可以槓';
        const tile = has(op, 'tile') ? op.tile : -1;
        const kOpts = kongOptions(hand, st.melds[by], st.ghostTile);
        const match = tile >= 0 ? kOpts.find((o) => o.t === tile) : kOpts[0];
        if (!match) return '不可以槓這隻牌';
        if (match.type === 'an') {
          removeFromHand(c.sec, by, [match.t, match.t, match.t, match.t]);
          sortHand(c.sec.h[by], st.ghostTile);
          st.melds[by].push({ type: 'an', t: match.t, tiles: [match.t, match.t, match.t, match.t] });
          st.last = null;
          kongPay(st, 'an', by);
          pushEv(st, { a: 'an', by, t: -1 }, now);
          drawTile(st, c.sec, st.turn, true, now);
        } else {
          removeFromHand(c.sec, by, [match.t]);
          sortHand(c.sec.h[by], st.ghostTile);
          const m = st.melds[by].find((x) => x.type === 'pon' && x.t === match.t);
          m.type = 'add';
          m.tiles = [match.t, match.t, match.t, match.t];
          pushEv(st, { a: 'add', by, t: match.t }, now);
          const robClaims = buildClaimsAfterAddKong(st, c.sec, st.turn, match.t);
          if (Object.keys(robClaims).length) {
            st.ph = 'claim';
            st.hasDrawn = false;
            st.last = { by, t: match.t, kong: true };
            st.claims = robClaims;
            st.passed = [];
            st.chosen = {};
            st.at = now;
            st.turnAt = now;
            st.t += 1;
            syncHandN(st, c.sec);
          } else {
            st.last = null;
            kongPay(st, 'add', by);
            drawTile(st, c.sec, st.turn, true, now);
          }
        }
        return '';
      }

      if (a === 'discard') {
        const tile = has(op, 'tile') ? op.tile : -1;
        if (!whole(tile, 0, 33)) return '牌不正確';
        if (!hand.includes(tile)) return '手上沒有這隻牌';
        if (st.opt.mode === 'ghost' && st.ghostTile >= 0 && tile === st.ghostTile && hand.some((x) => x !== st.ghostTile)) {
          return '鬼牌不可以打出';
        }
        removeFromHand(c.sec, by, [tile]);
        sortHand(c.sec.h[by], st.ghostTile);
        st.rivers[by].push(tile);
        st.hasDrawn = false;
        st.afterKong = false;
        st.last = { by, t: tile };
        pushEv(st, { a: 'discard', by, t: tile }, now);
        const claims = buildClaimsAfterDiscard(st, c.sec, st.turn, tile);
        if (Object.keys(claims).length) {
          st.ph = 'claim';
          st.claims = claims;
          st.passed = [];
          st.chosen = {};
          st.at = now;
          st.turnAt = now;
          st.t += 1;
          syncHandN(st, c.sec);
        } else {
          drawTile(st, c.sec, (st.turn + 1) % st.opt.n, false, now);
        }
        return '';
      }

      return '不認識這個動作';
    }

    if (st.ph === 'claim') {
      if (!has(st.claims, by)) return '現在沒有你可以做的動作';
      if (answered(st, by)) return '';
      if (!c.sec) return '';
      const cl = st.claims[by];

      if (a === 'pass') {
        st.passed.push(by);
        resolveClaims(st, c.sec, now);
        return '';
      }
      if (a === 'win') {
        if (!cl.win) return '不可以胡牌';
        st.chosen[by] = { a: 'win' };
        resolveClaims(st, c.sec, now);
        return '';
      }
      if (a === 'kong') {
        if (!cl.kong) return '不可以槓牌';
        st.chosen[by] = { a: 'kong' };
        resolveClaims(st, c.sec, now);
        return '';
      }
      if (a === 'pon') {
        if (!cl.pon) return '不可以碰牌';
        st.chosen[by] = { a: 'pon' };
        resolveClaims(st, c.sec, now);
        return '';
      }
      if (a === 'chi') {
        if (!cl.chi || !cl.chi.length) return '不可以上牌';
        const want = Array.isArray(op.tiles) && op.tiles.length === 2 ? [...op.tiles].sort((x, y) => x - y) : cl.chi[0];
        const ok = cl.chi.find((p) => p[0] === want[0] && p[1] === want[1]);
        if (!ok) return '上牌組合不正確';
        st.chosen[by] = { a: 'chi', tiles: ok };
        resolveClaims(st, c.sec, now);
        return '';
      }
      return '不認識這個動作';
    }

    return '現在未開始打牌';
  };

  // 真人離開或被移除房間：進行中則中止該局（保持分數零和），回到 idle
  const drop = (st, id, sec, now = Date.now()) => {
    if (!st || !st.p.includes(id)) return;
    if (st.ph === 'play' || st.ph === 'claim') {
      st.ph = 'idle';
      st.claims = {};
      st.passed = [];
      st.chosen = {};
      st.hasDrawn = false;
      st.afterKong = false;
      st.last = null;
      st.ev = null;
      st.log = [];
      st.fullLog = [];
      st.res = null;
      st.at = now;
      st.turnAt = now;
      if (sec) Object.assign(sec, hidden());
    }
    st.p = st.p.filter((x) => x !== id);
    delete st.bots[id];
    if (!st.handsCount && !st.scores[id]) delete st.scores[id];
    st.t += 1;
  };

  globalThis.MjPlayRules = {
    fresh,
    hidden,
    step,
    botStep,
    botPickDiscard,
    drop,
    used,
    due,
    nets,
    at,
    canWin,
    tenpai,
    chiOptions,
    kongOptions,
    horseSeats,
    isFixedHorse,
    horseHit,
    normalizeHorseCustom,
    deckTiles,
    nextGhost,
    scoreHand,
    sortHand,
    NAMES,
    NAME,
    WINDS,
    SECS,
    MODES,
    BASES,
    CAPS,
    HORSES,
    HORSE_MODES,
    HORSE_PRESETS,
    HORSE_VALS,
    STREAK_HORSES,
    GHOST_PRESETS,
  };
})();
