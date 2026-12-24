// 大話骰（吹牛骰）的規則：純計算，手機和伺服器共用
// room.lr 是全部人都看得到的：
//   p 入座的人（按入座次序，也是輪流的次序）、in 這一鋪在玩的人、ph 階段（idle 未開始、play 叫緊、show 開了盅）
//   n 第幾鋪、t 每一步加一（防止重複按或遲了的動作）、turn 輪到誰、call 最新一叫 {by, q 幾多個, f 幾多點, z 齋}、log 這一鋪的全部叫法
//   w 每次叫完，留幾多秒給其他人決定要不要開（0 是不等）、ok 這一叫已經說「信」的人
//   s 每人有幾多秒叫數（0 是不限時）、free 全部人說了「信」的時間，回合由那時開始計
//   last 開盅結果（這時才有全部人的骰）、lost 每人輸了幾多、off 上一鋪不計的原因、at 上一步的時間
// 未開盅的骰不可以放進 room.lr：伺服器另外放在 doc.liar = {n, h: {人: [五粒]}}，每部手機只收到自己那五粒
(() => {
  const DICE = 5,
    LESS = 1, // 由有百搭轉叫齋，數目可以比上一叫少幾多個
    MORE = 2, // 由齋轉回飛（一點重新做百搭），最少要多幾多個
    MIN = 2, // 最少幾多人先開得波
    SLOW = 45000, // 不限時的時候，等了這麼久其他人可以幫他叫；輸的人這麼久沒有開下一鋪，其他人可以開
    LOOK = 1500, // 開盅後最少看這麼久才可以下一鋪
    LIMITS = [15, 30, 60, 0], // 每人有幾多秒叫數，0 是不限時
    GONE = 10, // 輪到的人離線，最多等幾多秒
    WAITS = [0, 3, 5, 8], // 叫完等幾多秒，可以選的
    GRACE = 1500; // 網絡慢的人，過了時間仍然收這麼久
  const fresh = (t = 0) => ({
    p: [],
    in: [],
    ph: 'idle',
    n: 0,
    t,
    turn: 0,
    call: null,
    log: [],
    last: null,
    lost: {},
    off: '',
    at: 0,
    w: 3,
    s: 30,
    free: 0,
    ok: [],
  });
  // 點數大小：2、3、4、5、6，1 最大
  const rank = (f) => (f === 1 ? 7 : f);
  const least = (lr) => lr.in.length, // 起叫最少幾多個
    most = (lr) => lr.in.length * DICE;
  // 這樣叫可不可以，回傳原因
  const callError = (lr, c) => {
    if (!Number.isInteger(c?.q) || !Number.isInteger(c?.f) || c.f < 1 || c.f > 6) return '叫法不對';
    const o = lr.call,
      z = !!c.z || c.f === 1;
    if (c.q > most(lr)) return `全場只有 ${most(lr)} 粒骰`;
    if (!o) return c.q < least(lr) ? `${lr.in.length} 個人玩，最少由 ${least(lr)} 個叫起` : '';
    // 來回轉一次，數目最少多一個，所以一定會完
    if (o.z && !z) return c.q >= o.q + MORE ? '' : `轉叫飛，最少要叫 ${o.q + MORE} 個`;
    // 轉叫齋：一點不再幫手，所以數目可以少一些，點數任選
    if (z && !o.z) return c.q >= Math.max(1, o.q - LESS) ? '' : `轉叫齋，最少要叫 ${Math.max(1, o.q - LESS)} 個`;
    const up = c.q > o.q || (c.q === o.q && rank(c.f) > rank(o.f));
    return up ? '' : '要叫大過上一個：數目多些，或者數目一樣而點數大些';
  };
  // 比現在大的最細一叫，手機用來預先填好。沒有更大的就是 null
  const next = (lr) => {
    const o = lr.call;
    if (!o) return { q: least(lr), f: 2, z: false };
    const f = [3, 4, 5, 6, 1].find((x) => rank(x) > rank(o.f) && !callError(lr, { q: o.q, f: x, z: o.z }));
    if (f && f !== 1) return { q: o.q, f, z: o.z };
    return o.q < most(lr) ? { q: o.q + 1, f: o.f, z: o.z } : f ? { q: o.q, f, z: true } : null;
  };
  // 有幾多粒中：未叫齋時，1 可以當任何點數
  const hit = (d, f, z) => d === f || (!z && d === 1);
  const count = (hands, f, z) => Object.values(hands).reduce((a, h) => a + h.filter((d) => hit(d, f, z)).length, 0);
  const after = (lr, id) => lr.in[(lr.in.indexOf(id) + 1) % lr.in.length];
  // 叫完之後要等的人：不計叫的人和下一位，因為下一位本來就可以慢慢想。沒有說「信」而且在線的才要等
  const asked = (lr) => (lr.ph === 'play' && lr.call && lr.w ? lr.in.filter((id) => id !== lr.call.by && id !== lr.turn) : []);
  const undecided = (lr, away = () => false) => asked(lr).filter((id) => !lr.ok.includes(id) && !away(id));
  // 輪到的人由幾時開始計時：叫完的等候完了之後。away：他離線了
  const from = (lr) => lr.free || lr.at + (lr.call ? (asked(lr).length ? lr.w * 1000 : 0) : 900),
    limit = (lr, away) => (away ? Math.min(lr.s || GONE, GONE) : lr.s),
    due = (lr, away) => from(lr) + (limit(lr, away) * 1000 || SLOW);
  // 這一鋪不計：有人被移除，或者沒有人可以接着叫
  const stop = (lr, why, sec) => {
    Object.assign(lr, { ph: 'idle', in: [], turn: 0, call: null, log: [], ok: [], last: null, off: why, t: lr.t + 1 });
    if (sec) sec.h = {};
  };
  // 誰可以按「下一鋪」：輸的人；他離線或者等了很久，其他人都可以
  const starter = (lr) => (lr.ph === 'show' && lr.p.includes(lr.last.lose) ? lr.last.lose : 0);
  // 做一步，直接改 lr，回傳錯誤文字。c = {rnd, sec, now, online}；手機沒有 rnd 和 sec，所以不會自己搖骰或開盅
  const step = (lr, op, by, c = {}) => {
    const away = (id) => !!c.online && !c.online(id),
      slow = c.now - lr.at > SLOW - 1500;
    // 舊房間沒有這兩項
    lr.w ??= 3;
    lr.ok ||= [];
    lr.s ??= 30;
    lr.free ||= 0;
    if (op.a === 'sit') {
      if (!lr.p.includes(by)) lr.p.push(by);
      return '';
    }
    if (op.a === 'up') {
      if (lr.ph === 'play' && lr.in.includes(by)) return '玩完這一鋪才可以離座';
      lr.p = lr.p.filter((x) => x !== by);
      return '';
    }
    if (!lr.p.includes(by)) return '先入座';
    if (op.a === 'zero') {
      if (lr.ph === 'play') return '玩完這一鋪才可以由零開始';
      lr.lost = {};
      return '';
    }
    if (op.a === 'wait') {
      if (lr.ph === 'play') return '玩完這一鋪才可以改';
      if (!WAITS.includes(op.w)) return '時間不對';
      lr.w = op.w;
      return '';
    }
    if (op.a === 'limit') {
      if (lr.ph === 'play') return '玩完這一鋪才可以改';
      if (!LIMITS.includes(op.s)) return '時間不對';
      lr.s = op.s;
      return '';
    }
    if ((op.a === 'late' || op.a === 'skip') && op.t !== lr.t) return '';
    if (op.t !== lr.t) return c.rnd ? '慢了一步，其他人已經按了' : '';
    if (op.a === 'go') {
      if (lr.ph === 'play') return '這一鋪未完';
      // 離線的人留着座位，但這一鋪不派骰給他，免得大家等
      const on = lr.p.filter((id) => !away(id));
      if (on.length < MIN) return '最少要兩個人在座而且在線';
      if (!c.rnd) return '';
      const s = starter(lr);
      if (lr.ph === 'show' && c.now - lr.at < LOOK) return '等大家看完先';
      if (s && s !== by && !away(s) && !slow) return '由輸的人開下一鋪';
      Object.assign(lr, {
        in: on,
        ph: 'play',
        n: lr.n + 1,
        t: lr.t + 1,
        turn: on.includes(s) ? s : by,
        call: null,
        log: [],
        ok: [],
        last: null,
        off: '',
        free: 0,
        at: c.now,
      });
      c.sec.n = lr.n;
      c.sec.h = Object.fromEntries(lr.in.map((id) => [id, Array.from({ length: DICE }, () => c.rnd(6) + 1).sort((a, b) => a - b)]));
      return '';
    }
    if (lr.ph !== 'play' || !lr.in.includes(by)) return '等下一鋪';
    if (op.a === 'call') {
      if (lr.turn !== by) return '未輪到你';
      const why = callError(lr, op);
      if (why) return why;
      // 時間由伺服器計。其他人全部說了「信」就不用等
      if (c.rnd && c.now - lr.at < lr.w * 1000 && undecided(lr, away).length) return '等其他人決定要不要開';
      lr.call = { by, q: op.q, f: op.f, z: !!op.z || op.f === 1 };
      if (lr.log.at(-1)?.z && !lr.call.z) lr.call.fly = true; // 剛由齋轉回飛
      lr.log.push(lr.call);
      Object.assign(lr, { turn: after(lr, by), t: lr.t + 1, at: c.now || lr.at, free: 0, ok: [] });
      return '';
    }
    // ok 信：不開。不加 t，因為幾個人會同時按
    if (op.a === 'ok') {
      if (asked(lr).includes(by) && !lr.ok.includes(by)) {
        lr.ok.push(by);
        if (c.now && !undecided(lr, away).length) lr.free = c.now;
      }
      return '';
    }
    // open 開：叫完那幾秒內任何人都可以，之後只有輪到的人。cut 劈：任何人任何時候都可以，輸的計雙倍
    if (op.a === 'open' || op.a === 'cut') {
      const o = lr.call;
      if (!o) return '未有人叫';
      if (o.by === by) return '不可以開自己';
      if (!c.sec) return '';
      if (op.a === 'open' && lr.turn !== by && !(asked(lr).includes(by) && c.now - lr.at < lr.w * 1000 + GRACE))
        return '過了開的時間，不信可以劈';
      const hands = c.sec.h,
        real = count(hands, o.f, o.z),
        v = op.a === 'cut' ? 2 : 1,
        lose = real >= o.q ? by : o.by;
      lr.lost[lose] = (lr.lost[lose] || 0) + v;
      lr.last = { n: lr.n, by, cut: v > 1, call: o, real, lose, v, h: hands };
      Object.assign(lr, { ph: 'show', turn: 0, t: lr.t + 1, at: c.now, ok: [] });
      c.sec.h = {};
      return '';
    }
    // 夠鐘：任何在玩的手機都可以提出，由伺服器核對時間，代輪到的人叫最細的數；沒有更大的就代他開。skip 是舊版本手機的名稱
    if (op.a === 'late' || op.a === 'skip') {
      if (!c.rnd || c.now < due(lr, away(lr.turn)) - 700) return '';
      const n = next(lr);
      const err = step(lr, n ? { ...n, a: 'call', t: lr.t } : { a: 'open', t: lr.t }, lr.turn, c);
      if (!err) (lr.last || lr.call).late = true;
      return err;
    }
    return '不認識這個動作';
  };
  // 有人被移除：清走他的位和紀錄。他有份玩的那一鋪不計
  const drop = (lr, id, sec) => {
    const on = lr.in.includes(id);
    lr.p = lr.p.filter((x) => x !== id);
    delete lr.lost[id];
    if (on) stop(lr, lr.ph === 'play' ? '有人離開了房間，上一鋪不計' : '', sec);
  };
  globalThis.LiarRules = {
    DICE,
    LESS,
    MORE,
    MIN,
    SLOW,
    LOOK,
    WAITS,
    LIMITS,
    GONE,
    from,
    limit,
    due,
    asked,
    undecided,
    fresh,
    step,
    drop,
    callError,
    next,
    hit,
    count,
    least,
    most,
    starter,
  };
})();
