// 麻將的座位、抽莊、場風、連莊和連胡：純計算，伺服器和手機共用。不計番，也不碰帳目
// mj：{ p 四個座位的人員編號（逆時針，下一個是下家，null 是空位）, on 開始了沒有, h 第幾次改動,
//   r 場風 0–3, d 莊家的座位, s 起莊的座位, k 連莊次數, lap 打完幾次四圈, win 上一局的贏家和各人連胡 [[誰, 幾次]],
//   n 這一場打了幾局, q 打完幾圈（四個座位都做過莊是一圈）, last 上一局 { ws 贏的人，空的是流局 }, cur 由記帳計出來的那一局, t 最近一次改動的時間, g 第幾次開局, draw 最近一次抽的結果, opt 這枱的設定, was 之前的狀態 }
(() => {
  const BACK = 10, // 最多復原幾步
    GAP = 18e4; // 剛剛記過自摸或刪過帳，多久以內要當心重複，毫秒
  // 四項提醒可以各自關掉；keep 流局後莊家繼續做；auto 由記帳判斷誰贏
  const OPT = { round: 1, seat: 1, stay: 1, hu: 1, keep: 1, auto: 1 };
  const fresh = () => ({
    p: [null, null, null, null],
    on: 0,
    h: 0,
    r: 0,
    d: 0,
    s: 0,
    k: 0,
    lap: 0,
    n: 0,
    q: 0,
    win: [],
    last: null,
    cur: null,
    t: 0,
    g: 0,
    draw: null,
    opt: { ...OPT },
    was: [],
  });
  const windOf = (mj, i) => (i - mj.d + 4) % 4;
  const pos = (v) => Number.isInteger(v) && v >= 0 && v < 4;
  const snap = ({ p, on, r, d, s, k, lap, win, last, g, n, q }) => ({
    ...{ p, on, r, d, s, k, lap, last, g },
    win: win || [],
    n: n || 0,
    q: q || 0,
  });
  const optOf = (mj, o) => mj.opt[o] ?? OPT[o];
  // 打完一局：ws 是贏的人，空的是流局。莊家有份贏就連莊，閒家贏就過莊，流局按設定。p 是打那一局時的座位
  const hand = (mj, ws, p = mj.p) => {
    const o = { n: (mj.n || 0) + 1, win: ws.map((w) => [w, (mj.win?.find((x) => x[0] === w)?.[1] || 0) + 1]), last: { ws } };
    if (ws.length ? ws.includes(p[mj.d]) : optOf(mj, 'keep')) return { ...o, k: mj.k + 1 };
    // 莊家轉回起莊的座位，就是打完一圈
    const d = (mj.d + 1) % 4,
      r = (mj.r + (d === mj.s)) % 4;
    return { ...o, d, r, k: 0, q: (mj.q || 0) + (d === mj.s), lap: mj.lap + (d === mj.s && !r) };
  };

  /* 由記帳計局：每記一筆就是一局，不會按時間去猜。分開記的自摸和一炮多響，由玩家按「同一局」合併
     cur：{ tx 這一局的帳, h 計完之後是第幾次改動, base 打之前的狀態, was, p, prev 再上一局，用來合併 }
     cur.h 和 mj.h 不同，就是之後有人按過上一步或更改，不可以推翻他的決定 */
  const live = (c, txs) => (c ? txs.filter((y) => !y.x && c.tx.includes(y.id)) : []);
  // 由打之前的狀態重新計一次，所以補一筆、刪一筆都對
  const rebuild = (mj, c, txs) => {
    const L = live(c, txs),
      ws = [...new Set(L.map((y) => y.t))],
      h = mj.h + 1,
      st = L.length
        ? { ...c.base, ...hand({ ...mj, ...c.base }, ws, c.p), was: [c.base, ...c.was].slice(0, BACK) }
        : { ...c.base, was: c.was };
    return { ...mj, ...st, p: mj.p, h, cur: { ...c, h } };
  };
  const open = (mj, x, txs) => {
    const c = mj.cur?.h === mj.h ? mj.cur : null,
      prev = c && (live(c, txs).length ? { ...c, prev: null } : c.prev);
    return rebuild(mj, { tx: [x.id], h: mj.h, base: snap(mj), was: mj.was, p: mj.p, prev }, txs);
  };
  // 這一局和上一局會不會其實是同一局：幾個人給同一個人（自摸），或者同一個人給幾個人（一炮多響）
  const twin = (mj, txs) => {
    const c = mj.cur;
    if (!c?.prev || c.h !== mj.h) return false;
    const a = live(c.prev, txs),
      b = live(c, txs),
      set = (L, k) => new Set(L.flatMap((y) => y[k]));
    if (!a.length || !b.length || [...a, ...b].some((y) => y.z)) return false;
    const [ta, tb, fa, fb] = [set(a, 't'), set(b, 't'), set(a, 'f'), set(b, 'f')],
      none = (p, q) => ![...p].some((i) => q.has(i)),
      one = (p, q) => new Set([...p, ...q]).size === 1;
    return (one(ta, tb) && none(fa, fb)) || (one(fa, fb) && none(ta, tb));
  };
  // 剛才是不是已經記了同一個人自摸。自摸一次記三家，其他人不用再記
  const again = (txs, t, now) => txs.find((y) => y.z && !y.x && y.t === t && now - y.at <= GAP);
  // 剛剛記了一筆帳 x（已經在 txs 裡）
  const paid = (mj, x, when, txs) => {
    if (!mj?.on || !optOf(mj, 'auto') || ![x.t, ...x.f].every((i) => mj.p.includes(i))) return mj;
    // 刪了之前某一局的帳再記一次，是改金額，不是新的一局
    const same = (y) => y.t === x.t && y.f.length === x.f.length && y.f.every((i) => x.f.includes(i));
    if (txs.some((y) => y.x && when - y.xa <= GAP && !mj.cur?.tx.includes(y.id) && same(y))) return mj;
    // 離線時記下、比現在這一局還要早的帳：次序已經不能確定，所以不計
    return when < mj.t ? mj : { ...open(mj, x, txs), t: when };
  };
  // 開新的一場：局數和圈數由零計，莊家和風位不變。old 用來復原
  const clear = (mj, id) => mj && { ...mj, n: 0, q: 0, was: [], cur: null, old: { id, n: mj.n || 0, q: mj.q || 0 } };
  const unclear = (mj, id) => (mj?.old?.id === id ? { ...mj, n: (mj.n || 0) + mj.old.n, q: (mj.q || 0) + mj.old.q, old: null } : mj);
  // 刪了或復原了帳
  const sync = (mj, txs) => {
    const c = mj?.cur;
    if (!c || c.h !== mj.h) return mj;
    // 沒有變就不動，免得別人按緊的動作失效
    const n = rebuild(mj, c, txs);
    return JSON.stringify([n.d, n.k, n.last]) === JSON.stringify([mj.d, mj.k, mj.last]) ? mj : n;
  };
  // ok(id)：這個人在不在房間。rnd 只有伺服器才有，手機不會自己抽。回傳 { mj } 或 { err }
  const step = (old, op, ok, rnd, now = Date.now(), txs = []) => {
    const mj = old || fresh(),
      same = { mj: old },
      // 坐位和設定可以幾個人一齊改，所以不加 h
      next = (o) => ({ mj: { ...mj, h: mj.h + 1, t: now, was: [snap(mj), ...mj.was].slice(0, BACK), ...o } });
    if (op.a === 'sit') {
      if (!pos(op.i) || !ok(op.who)) return { err: '這個人不在房間裡' };
      if (mj.p[op.i] === op.who) return same;
      // at 是按的時候見到的人。兩個人同時選同一個位，慢的一個要再選
      if (mj.p[op.i] !== (op.at ?? null)) return { err: '這個位剛剛有人坐了，請再選' };
      const p = [...mj.p],
        j = p.indexOf(op.who);
      // 本來有位就和那個人對調；本來沒有位就代替他
      if (j >= 0) p[j] = p[op.i];
      p[op.i] = op.who;
      return { mj: { ...mj, p } };
    }
    if (op.a === 'up') return mj.on ? same : { mj: { ...mj, p: mj.p.map((x) => (x === op.who ? null : x)) } };
    if (op.a === 'opt') {
      if (!Object.prototype.hasOwnProperty.call(OPT, op.o)) return { err: '不認識這個設定' };
      return { mj: { ...mj, opt: { ...mj.opt, [op.o]: op.v ? 1 : 0 } } };
    }
    // 兩部手機同時按，只計第一下
    if (op.h !== mj.h) return same;
    if (op.a === 'start') {
      if (mj.p.includes(null)) return { err: '要四個人坐好才可以開始' };
      if (!mj.p.every(ok)) return { err: '有人離開了，先換人' };
      const base = { p: [...mj.p], on: 1, r: 0, d: 0, s: 0, k: 0, lap: 0, win: [], last: null, cur: null, g: (mj.g || 0) + 1 };
      if (op.how === 'pick') return pos(op.d) ? next({ ...base, d: op.d, s: op.d }) : { err: '先選誰做莊' };
      if (!['seat', 'bank'].includes(op.how)) return { err: '不認識這個動作' };
      if (!rnd) return same;
      if (op.how === 'seat')
        for (let i = 3; i; i--) {
          const j = rnd(i + 1);
          [base.p[i], base.p[j]] = [base.p[j], base.p[i]];
        }
      else base.d = base.s = rnd(4);
      return next({ ...base, draw: { id: op.id, how: op.how, p: mj.p, w: mj.p.map((x) => windOf(base, base.p.indexOf(x))) } });
    }
    if (op.a === 'undo')
      return mj.was.length ? next({ ...mj.was[0], p: mj.was[0].g === mj.g ? mj.p : mj.was[0].p, was: mj.was.slice(1) }) : same;
    if (!mj.on) return { err: '先抽莊' };
    if (op.a === 'end') {
      // w：贏的人坐第幾位，-1 是流局
      if (op.w !== -1 && !pos(op.w)) return { err: '先選誰贏' };
      // 兩個人差不多同時按流局，只算一次
      if (op.w < 0 && mj.last?.ws && !mj.last.ws.length && now - mj.t < 5000) return same;
      return next({ ...hand(mj, op.w < 0 ? [] : [mj.p[op.w]]), cur: null });
    }
    if (op.a === 'join') {
      if (!twin(mj, txs)) return same;
      const c = mj.cur;
      return { mj: { ...rebuild(mj, { ...c.prev, tx: [...c.prev.tx, ...c.tx] }, txs), t: now } };
    }
    if (op.a === 'split') {
      // 合併錯了：最後一筆其實是另一局
      const c = mj.cur,
        L = live(c, txs),
        x = L[L.length - 1];
      if (L.length < 2 || c.h !== mj.h) return same;
      return { mj: { ...open(rebuild(mj, { ...c, tx: c.tx.filter((i) => i !== x.id) }, txs), x, txs), t: now } };
    }
    if (op.a === 'fix') {
      // 次數叫 c，因為 k 是動作的種類
      const k = op.c ?? (op.d === mj.d ? mj.k : 0);
      if (!pos(op.r) || !pos(op.d) || !Number.isInteger(k) || k < 0 || k > 99) return { err: '風位的資料不對' };
      return next({ r: op.r, d: op.d, k });
    }
    return { err: '不認識這個動作' };
  };
  const used = (mj, id) => !!mj && [mj, ...mj.was].some((x) => x.p.includes(id));
  // 名字是英文或數字時，和旁邊的中文隔一個空位：zh`${名字}做莊`
  const HAN = /[\u3400-\u9fff]/,
    WORD = /[\w\u00c0-\u024f]/;
  const zh = (s, ...v) =>
    [s[0], ...v.flatMap((x, i) => [String(x), s[i + 1]])].reduce((a, b) => {
      const x = a.slice(-1),
        y = b.slice(0, 1);
      return a + ((HAN.test(x) && WORD.test(y)) || (WORD.test(x) && HAN.test(y)) ? ' ' : '') + b;
    }, '');
  globalThis.MjRules = { zh, step, paid, sync, clear, unclear, live, twin, again, optOf, windOf, used, fresh };
})();
