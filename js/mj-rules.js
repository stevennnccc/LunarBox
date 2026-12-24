// 麻將的座位、抽莊、場風、連莊和連胡：純計算，伺服器和手機共用。不計番，也不碰帳目
// mj：{ p 四個座位的人員編號（逆時針，下一個是下家，null 是空位）, on 開始了沒有, h 第幾次改動,
//   r 場風 0–3, d 莊家的座位, s 起莊的座位, k 連莊次數, lap 打完幾次四圈, hu 連胡 [誰, 幾次], last 上一局 { w 誰贏，null 是流局 },
//   draw 最近一次抽的結果, opt 這枱的設定, was 之前的狀態 }
(() => {
  const BACK = 10; // 最多復原幾步
  // 四項提醒可以各自關掉；流局後莊家繼續做還是換下一位
  const OPT = { round: 1, seat: 1, stay: 1, hu: 1, keep: 1 };
  const fresh = () => ({
    p: [null, null, null, null],
    on: 0,
    h: 0,
    r: 0,
    d: 0,
    s: 0,
    k: 0,
    lap: 0,
    hu: null,
    last: null,
    draw: null,
    opt: { ...OPT },
    was: [],
  });
  const windOf = (mj, i) => (i - mj.d + 4) % 4;
  const pos = (v) => Number.isInteger(v) && v >= 0 && v < 4;
  const snap = ({ p, on, r, d, s, k, lap, hu, last }) => ({ p, on, r, d, s, k, lap, hu, last });
  // ok(id)：這個人在不在房間。rnd 只有伺服器才有，手機不會自己抽。回傳 { mj } 或 { err }
  const step = (old, op, ok, rnd) => {
    const mj = old || fresh(),
      same = { mj: old },
      // 坐位和設定可以幾個人一齊改，所以不加 h
      next = (o) => ({ mj: { ...mj, h: mj.h + 1, was: [snap(mj), ...mj.was].slice(0, BACK), ...o } });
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
      const base = { p: [...mj.p], on: 1, r: 0, d: 0, s: 0, k: 0, lap: 0, hu: null, last: null };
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
    if (op.a === 'undo') return mj.was.length ? next({ ...mj.was[0], was: mj.was.slice(1) }) : same;
    if (!mj.on) return { err: '先抽莊' };
    if (op.a === 'end') {
      // w：贏的人坐第幾位，-1 是流局。莊家贏就連莊，閒家贏就過莊，流局按設定
      if (op.w !== -1 && !pos(op.w)) return { err: '先選誰贏' };
      const w = op.w < 0 ? null : mj.p[op.w],
        hu = w === null ? null : [w, mj.hu?.[0] === w ? mj.hu[1] + 1 : 1],
        o = { hu, last: { w } };
      if (w === null ? mj.opt.keep : op.w === mj.d) return next({ ...o, k: mj.k + 1 });
      // 莊家轉回起莊的座位，就是打完一圈
      const d = (mj.d + 1) % 4,
        r = (mj.r + (d === mj.s)) % 4;
      return next({ ...o, d, r, k: 0, lap: mj.lap + (d === mj.s && !r) });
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
  globalThis.MjRules = { step, windOf, used, fresh };
})();
