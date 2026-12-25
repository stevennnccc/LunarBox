// 德州撲克（無上限）的規則：純計算，手機和伺服器共用
// 牌是 0 至 51 的數字：c >> 2 是大小（0 是 2，12 是 A），c & 3 是花色（0 葵扇、1 紅心、2 梅花、3 階磚）
// room.pk 是全部人都看得到的：
//   p 座位次序、buy 每人總共帶入、chips 每人手上籌碼（離座和離開房間的人仍然保留，結算要計）、rest 休息的人、miss 連續幾多次夠鐘
//   sb 小盲（大盲是兩倍）、s 每人有幾多秒（0 是不限時）、n 第幾鋪、t 每一步加一（防止重複按或遲了的動作）、at 上一步的時間
//   ph 階段（idle 未開始、play 玩緊、show 分了勝負）、in 這一鋪有份的人、fold 棄了牌的人、btn 莊位、bl [小盲, 大盲] 是誰
//   st 第幾輪下注（0 翻牌前、1 翻牌、2 轉牌、3 河牌）、board 已開的公共牌、turn 輪到誰
//   put 這一鋪每人放了幾多、bet 這一輪每人放了幾多、cur 這一輪最大的注、min 最少要加幾多
//   seen 這一輪行動過的人，當時的 cur；act 每人最近做了什麼 [動作, 金額]
//   last 上一鋪的結果，見 finish()；off 上一鋪不計的原因
// 底牌和未開的公共牌絕不可以放進 room.pk：伺服器另外放在 doc.poker = {n, h: {人: [兩張]}, d: 餘下的牌}，每部手機只收到自己那兩張
(() => {
  const MIN = 2, // 最少幾多人先玩得
    LIMITS = [15, 30, 60, 0], // 每人有幾多秒，0 是不限時
    GONE = 10, // 輪到的人離線，最多等幾多秒
    SLOW = 45000, // 不限時的時候，等了這麼久其他人可以代行
    PAUSE = 900, // 每一步之後隔多久才開始計時，讓大家看到
    LOOK = 2000, // 分了勝負，最少看這麼久才發下一鋪
    FLIP = 1100, // 全下之後逐張開公共牌，每次隔多久
    MISS = 2, // 連續幾多次夠鐘，下一鋪就當他休息
    MAX = 9999999;
  const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const total = (o) => Object.values(o || {}).reduce((a, x) => a + x, 0);
  const fresh = (t = 0) => ({
    ...{ p: [], buy: {}, chips: {}, rest: [], miss: {}, sb: 5, s: 30, n: 0, t, at: 0, ph: 'idle', off: '', last: null },
    ...{ in: [], fold: [], btn: 0, bl: [0, 0], st: 0, board: [], turn: 0, put: {}, bet: {}, cur: 0, min: 0, seen: {}, act: {} },
  });
  const hidden = () => ({ n: 0, h: {}, d: [] });

  /* ---------- 牌型 ---------- */
  const NAMES = ['高牌', '一對', '兩對', '三條', '順子', '同花', '葫蘆', '四條', '同花順', '皇家同花順'];
  const face = (r) => ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'][r];
  // 最多五張牌的牌型。v 逐項比大小：[牌型, 之後逐張比的點數]
  const five = (L) => {
    const m = new Map();
    for (const c of L) m.set(c >> 2, (m.get(c >> 2) || 0) + 1);
    const g = [...m].sort((a, b) => b[1] - a[1] || b[0] - a[0]),
      r = g.map((x) => x[0]),
      [a, b = 0] = g.map((x) => x[1]),
      flush = L.length === 5 && L.every((c) => (c & 3) === (L[0] & 3)),
      // A 可以做 1：A2345 最大是 5
      top = r.length < 5 ? -1 : r[0] - r[4] === 4 ? r[0] : r[0] === 12 && r[1] === 3 ? 3 : -1;
    if (top >= 0) return flush ? (top === 12 ? [9, 12] : [8, top]) : [4, top];
    const k = a === 4 ? 7 : a === 3 && b === 2 ? 6 : flush ? 5 : a === 3 ? 3 : a === 2 && b === 2 ? 2 : a === 2 ? 1 : 0;
    return [k, ...r];
  };
  const cmp = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? -1) !== (b[i] ?? -1)) return (a[i] ?? -1) - (b[i] ?? -1);
    return 0;
  };
  // 由二至七張牌選出最好的五張：{v 大小, five 用了哪幾張}
  const best = (L) => {
    if (L.length <= 5) return { v: five(L), five: [...L] };
    let o = null;
    const pick = (i, S) => {
      if (S.length === 5) {
        const v = five(S);
        if (!o || cmp(v, o.v) > 0) o = { v, five: S };
        return;
      }
      for (let k = i; k <= L.length - (5 - S.length); k++) pick(k + 1, [...S, L[k]]);
    };
    pick(0, []);
    return o;
  };
  // 寫給人看的牌型，例如「一對 K」「葫蘆 K 帶 7」
  const nameOf = ([k, a, b]) =>
    NAMES[k] +
    (k === 9
      ? ''
      : k === 2
        ? ` ${face(a)} 和 ${face(b)}`
        : k === 6
          ? ` ${face(a)} 帶 ${face(b)}`
          : [4, 5, 8].includes(k)
            ? `，最大 ${face(a)}`
            : ` ${face(a)}`);

  /* ---------- 下注 ---------- */
  const live = (pk) => pk.in.filter((id) => !pk.fold.includes(id)),
    after = (L, id) => {
      const i = L.indexOf(id);
      return [...L.slice(i + 1), ...L.slice(0, i + 1)];
    };
  // 這個人現在可以做什麼。call 是跟注要放幾多（0 就是過牌），lo 和 hi 是加注之後這一輪的總數，raise 是可不可以加
  const can = (pk, id) => {
    const bet = pk.bet[id] || 0,
      chips = pk.chips[id] || 0,
      rest = live(pk).filter((x) => x !== id),
      foe = rest.some((x) => pk.chips[x] > 0),
      // 其他人全部全下了：只需要跟到他們放了的數
      top = foe ? pk.cur : Math.min(pk.cur, Math.max(0, ...rest.map((x) => pk.bet[x] || 0))),
      call = Math.min(chips, Math.max(0, top - bet)),
      // 有人全下但不夠一次完整的加注，已經行動過的人只可以跟，不可以再加
      open = !(id in pk.seen) || pk.cur - pk.seen[id] >= pk.min,
      hi = bet + chips;
    return { call, raise: foe && open && hi > pk.cur, lo: Math.min(hi, pk.cur + pk.min), hi };
  };
  // 還要不要這個人行動
  const needs = (pk, id) => {
    if (pk.fold.includes(id) || !pk.chips[id]) return false;
    const c = can(pk, id);
    return c.call > 0 || (c.raise && !(id in pk.seen));
  };
  // 底池：按每人放了幾多分層，top 是去到這一層每人放了幾多。放得少的人只可以贏自己有份的那幾層。棄了牌的人放了的仍然留在底池
  const pots = (pk) => {
    const L = live(pk),
      lv = [...new Set(L.map((id) => pk.put[id] || 0))].sort((a, b) => a - b),
      out = [];
    let was = 0;
    lv.forEach((top, i) => {
      // 最後一層：棄了牌的人放得更多，都計入這一層
      const cap = i === lv.length - 1 ? Infinity : top,
        v = pk.in.reduce((a, id) => a + Math.min(pk.put[id] || 0, cap) - Math.min(pk.put[id] || 0, was), 0);
      if (v) out.push({ v, top, who: L.filter((id) => pk.put[id] >= top) });
      was = top;
    });
    return out;
  };
  const pay = (pk, id, v) => {
    v = Math.min(v, pk.chips[id]);
    pk.chips[id] -= v;
    pk.put[id] = (pk.put[id] || 0) + v;
    pk.bet[id] = (pk.bet[id] || 0) + v;
  };
  // 分勝負。sec 是空就是全部人棄牌，不用開牌
  // last = {n, at 時間, board, from 全下時已開了幾多張, h 開了的底牌, v 每人的牌型, use 用了哪五張, pot 每個底池 {v, top, who 有份的人, win 贏的人},
  //   w 每人這一鋪的淨輸贏, got 贏的人一共收回幾多, back 沒有人跟而退回的 [人, 金額]}
  const finish = (pk, sec, now, from) => {
    const L = live(pk),
      put = pk.in.map((id) => [id, pk.put[id] || 0]).sort((a, b) => b[1] - a[1]),
      [id0, much] = put[0],
      more = L.includes(id0) ? much - put[1][1] : 0;
    // 沒有人跟的部分退回
    if (more) {
      pk.put[id0] -= more;
      pk.chips[id0] += more;
    }
    const h = sec ? Object.fromEntries(L.map((id) => [id, sec.h[id]])) : {},
      e = Object.fromEntries(Object.keys(h).map((id) => [id, best([...h[id], ...pk.board])])),
      got = {},
      w = Object.fromEntries(pk.in.map((id) => [id, -(pk.put[id] || 0)])),
      pot = pots(pk).map(({ v, top, who }) => {
        // 分不盡的零頭，由莊位左邊開始每人多一個
        const win = after(pk.in, pk.btn).filter((id) => who.includes(id) && (!sec || who.every((x) => cmp(e[id].v, e[x].v) >= 0)));
        win.forEach((id, i) => {
          const x = Math.floor(v / win.length) + (i < v % win.length ? 1 : 0);
          pk.chips[id] += x;
          w[id] += x;
          got[id] = (got[id] || 0) + x;
        });
        return { v, top, who, win };
      });
    pk.last = {
      ...{ n: pk.n, at: now, board: pk.board, from, h, pot, w, got, back: more ? [id0, more] : null },
      v: Object.fromEntries(Object.entries(e).map(([id, x]) => [id, x.v])),
      use: Object.fromEntries(Object.entries(e).map(([id, x]) => [id, x.five])),
    };
    Object.assign(pk, { ph: 'show', turn: 0, put: {}, bet: {}, cur: 0, at: now });
  };
  // 有人行動之後：輪到下一位、開下一輪的公共牌，或者分勝負
  const advance = (pk, sec, now) => {
    const wipe = () => Object.assign(sec, { h: {}, d: [] });
    pk.t++;
    pk.at = now;
    if (live(pk).length < 2) {
      finish(pk, null, now, pk.board.length);
      return wipe();
    }
    const next = after(pk.in, pk.turn).find((id) => needs(pk, id));
    if (next) return void (pk.turn = next);
    const from = pk.board.length,
      deal = () => {
        pk.st++;
        pk.board = [...pk.board, ...sec.d.splice(0, pk.st === 1 ? 3 : 1)];
      };
    // 只剩一個或者沒有人有籌碼：不用再下注，直接開到底
    if (pk.st < 3 && live(pk).filter((id) => pk.chips[id] > 0).length > 1) {
      deal();
      Object.assign(pk, { bet: {}, seen: {}, cur: 0, min: pk.sb * 2 });
      for (const id in pk.act) if (!pk.fold.includes(+id) && pk.act[id][0] !== 'all') delete pk.act[id];
      return void (pk.turn = after(pk.in, pk.btn).find((id) => needs(pk, id)));
    }
    while (pk.st < 3) deal();
    finish(pk, sec, now, from);
    wipe();
  };

  /* ---------- 時間 ---------- */
  const limit = (pk, away) => (away ? Math.min(pk.s || GONE, GONE) : pk.s),
    from = (pk) => pk.at + PAUSE,
    due = (pk, away) => from(pk) + (limit(pk, away) * 1000 || SLOW),
    // 全下之後要開幾多次牌，全部開完才算看到結果
    flips = (l) => (Object.keys(l?.h || {}).length ? [3, 4, 5].filter((x) => x > l.from).length : 0),
    look = (l) => LOOK + flips(l) * FLIP;
  // 下一鋪有份的人：有籌碼、在線、沒有休息
  const ready = (pk, away = () => false) => pk.p.filter((id) => pk.chips[id] > 0 && !away(id) && !pk.rest.includes(id));
  // 淨輸贏，結算用。未完的一鋪，已放入底池的當作仍然是他的，所以總和一定是零
  const nets = (pk) => Object.fromEntries(Object.keys(pk?.buy || {}).map((id) => [id, pk.chips[id] + (pk.put[id] || 0) - pk.buy[id]]));

  // 做一步，直接改 pk，回傳錯誤文字。c = {rnd, sec, now, online}；手機沒有 rnd 和 sec，所以只會預先計算入座和設定
  const step = (pk, op, by, c = {}) => {
    const away = (id) => !!c.online && !c.online(id),
      busy = pk.ph === 'play' && pk.in.includes(by) && !pk.fold.includes(by);
    // 入座，v 是帶入或者再帶入幾多
    if (op.a === 'sit') {
      const v = op.v ?? 0;
      if (busy) return '玩完這一鋪才可以加籌碼';
      if (!whole(v, 0, MAX) || (pk.buy[by] || 0) + v > MAX) return '金額不對';
      if (!v && !pk.chips[by]) return '先填帶入金額';
      if (v) {
        pk.buy[by] = (pk.buy[by] || 0) + v;
        pk.chips[by] = (pk.chips[by] || 0) + v;
      }
      if (!pk.p.includes(by)) pk.p.push(by);
      pk.rest = pk.rest.filter((x) => x !== by);
      delete pk.miss[by];
      return '';
    }
    if (!pk.p.includes(by)) return '先入座';
    if (op.a === 'up') {
      if (busy) return '玩完這一鋪才可以離座';
      unseat(pk, by);
      return '';
    }
    if (op.a === 'rest') {
      pk.rest = pk.rest.filter((x) => x !== by);
      if (op.on) pk.rest.push(by);
      delete pk.miss[by];
      return '';
    }
    if (['blind', 'limit', 'close'].includes(op.a) && pk.ph === 'play') return '玩完這一鋪才可以改';
    if (op.a === 'blind') {
      if (!whole(op.v, 1, 50000)) return '盲注不對';
      pk.sb = op.v;
      return '';
    }
    if (op.a === 'limit') {
      if (!LIMITS.includes(op.s)) return '時間不對';
      pk.s = op.s;
      return '';
    }
    if (op.a === 'close') {
      Object.assign(pk, { ...fresh(pk.t + 1), sb: pk.sb, s: pk.s });
      if (c.sec) Object.assign(c.sec, hidden());
      return '';
    }
    if (op.t !== pk.t) return op.a === 'late' || !c.rnd ? '' : '慢了一步，局面已經變了';
    if (op.a === 'go') {
      if (pk.ph === 'play') return '這一鋪未完';
      const L = ready(pk, away);
      if (L.length < MIN) return '最少要兩個有籌碼的人在線';
      if (!c.rnd) return '';
      if (pk.ph === 'show' && c.now - pk.at < look(pk.last) - 500) return '等大家看完先';
      // 莊位順時針移一個有份玩的人。兩個人玩的時候，莊位就是小盲
      const btn = [...(pk.p.includes(pk.btn) ? after(pk.p, pk.btn) : after(pk.in, pk.btn)), ...pk.p].find((id) => L.includes(id)),
        O = after(L, btn),
        bl = L.length === 2 ? [btn, O[0]] : [O[0], O[1]],
        d = Array.from({ length: 52 }, (_, i) => i);
      for (let i = 51; i; i--) {
        const j = c.rnd(i + 1);
        [d[i], d[j]] = [d[j], d[i]];
      }
      Object.assign(pk, {
        ...{ n: pk.n + 1, t: pk.t + 1, at: c.now, ph: 'play', off: '', last: null, in: L, fold: [], btn, bl },
        ...{ st: 0, board: [], put: {}, bet: {}, cur: pk.sb * 2, min: pk.sb * 2, seen: {}, act: {} },
      });
      Object.assign(c.sec, { n: pk.n, h: Object.fromEntries(O.map((id) => [id, d.splice(0, 2)])), d });
      bl.forEach((id, i) => {
        pay(pk, id, pk.sb * (i + 1));
        pk.act[id] = [pk.chips[id] ? (i ? 'bb' : 'sb') : 'all', pk.bet[id]];
      });
      const first = after(L, bl[1]).find((id) => needs(pk, id));
      if (first) pk.turn = first;
      else {
        // 盲注已經令所有人全下：直接開牌
        pk.turn = bl[1];
        advance(pk, c.sec, c.now);
      }
      return '';
    }
    if (pk.ph !== 'play') return '等下一鋪';
    // 夠鐘：任何有份的手機都可以提出，由伺服器核對時間。可以過牌就過牌，否則棄牌
    if (op.a === 'late') {
      const id = pk.turn,
        miss = (pk.miss[id] || 0) + 1;
      if (!pk.in.includes(by) || !c.rnd || c.now < due(pk, away(id)) - 700) return '';
      const err = step(pk, { a: can(pk, id).call ? 'fold' : 'call', t: pk.t }, id, c);
      if (err) return err;
      if (pk.act[id]) pk.act[id][2] = 1;
      pk.miss[id] = miss;
      if (miss >= MISS && !pk.rest.includes(id)) pk.rest.push(id);
      return '';
    }
    if (!['fold', 'call', 'raise'].includes(op.a)) return '不認識這個動作';
    if (pk.turn !== by) return '未輪到你';
    const o = can(pk, by);
    if (op.a === 'raise') {
      if (!o.raise) return '現在不可以加注';
      if (!whole(op.v, o.lo, o.hi)) return `要加到 ${o.lo} 至 ${o.hi} 之間`;
    }
    if (!c.sec) return '';
    delete pk.miss[by];
    if (op.a === 'fold') {
      pk.fold.push(by);
      pk.act[by] = ['fold', 0];
    } else if (op.a === 'call') {
      pay(pk, by, o.call);
      pk.act[by] = [!pk.chips[by] ? 'all' : o.call ? 'call' : 'check', pk.bet[by] || 0];
    } else {
      const first = !pk.cur;
      pay(pk, by, op.v - (pk.bet[by] || 0));
      // 全下但不夠最少加注：最少加注額不變
      pk.min = Math.max(pk.min, op.v - pk.cur);
      pk.cur = op.v;
      pk.act[by] = [!pk.chips[by] ? 'all' : first ? 'bet' : 'raise', op.v];
    }
    pk.seen[by] = pk.cur;
    advance(pk, c.sec, c.now);
    return '';
  };
  // 離座：籌碼和帶入仍然記住，結算時照計
  const unseat = (pk, id) => {
    pk.p = pk.p.filter((x) => x !== id);
    pk.rest = pk.rest.filter((x) => x !== id);
    delete pk.miss[id];
  };
  // 離開或者被移除：當他棄牌，放了入底池的不退
  const drop = (pk, id, sec, now = Date.now()) => {
    const on = pk.ph === 'play' && live(pk).includes(id);
    if (on && sec) {
      pk.fold.push(id);
      pk.act[id] = ['fold', 0];
      const { turn } = pk;
      if (turn === id || live(pk).length < 2 || !needs(pk, turn)) advance(pk, sec, now);
    }
    unseat(pk, id);
  };
  const used = (pk, id) => !!pk && id in pk.buy;
  globalThis.PokerRules = {
    ...{ MIN, LIMITS, GONE, SLOW, LOOK, FLIP, NAMES, fresh, hidden, face, five, best, cmp, nameOf },
    ...{ live, can, pots, limit, from, due, flips, look, ready, nets, total, step, drop, used },
  };
})();
