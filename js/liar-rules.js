// 大話骰（吹牛骰）的規則：純計算，手機和伺服器共用
// room.lr 是全部人都看得到的：
//   p 入座的人（按入座次序，也是輪流的次序）、in 這一鋪在玩的人、ph 階段（idle 未開始、play 叫緊、show 開了盅）
//   n 第幾鋪、t 每一步加一（防止重複按或遲了的動作）、turn 輪到誰、call 最新一叫 {by, q 幾多個, f 幾多點, z 齋}、log 這一鋪的全部叫法
//   w 每次叫完，留幾多秒給其他人決定要不要開（0 是不等）、ok 這一叫已經說「信」的人
//   last 開盅結果（這時才有全部人的骰）、lost 每人輸了幾多、off 上一鋪不計的原因、at 上一步的時間
// 未開盅的骰不可以放進 room.lr：伺服器另外放在 doc.liar = {n, h: {人: [五粒]}}，每部手機只收到自己那五粒
(() => {
  const DICE = 5,
    MIN = 2, // 最少幾多人先開得波
    SLOW = 45000, // 等了這麼久仍然未叫，其他人可以跳過他
    LOOK = 1500, // 開盅後最少看這麼久才可以下一鋪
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
    if (o.z && !z) return '已經叫了齋，這一鋪都是齋';
    const up = c.q > o.q || (c.q === o.q && (rank(c.f) > rank(o.f) || (c.f === o.f && z && !o.z)));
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
      lr.log.push(lr.call);
      Object.assign(lr, { turn: after(lr, by), t: lr.t + 1, at: c.now || lr.at, ok: [] });
      return '';
    }
    // ok 信：不開。不加 t，因為幾個人會同時按
    if (op.a === 'ok') {
      if (asked(lr).includes(by) && !lr.ok.includes(by)) lr.ok.push(by);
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
    // 跳過離線或者太久沒有叫的人
    if (op.a === 'skip') {
      if (lr.turn === by) return '輪到你叫';
      if (!c.rnd) return '';
      if (!away(lr.turn) && !slow) return '再等一等';
      const to = after(lr, lr.turn);
      if (lr.call?.by === to) stop(lr, '沒有人接着叫，上一鋪不計', c.sec);
      else Object.assign(lr, { turn: to, t: lr.t + 1, at: c.now, ok: [] });
      return '';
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
    MIN,
    SLOW,
    LOOK,
    WAITS,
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
