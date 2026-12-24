// 誰是臥底的規則：純計算，手機和伺服器共用
// room.sp 是全部人都看得到的：
//   p 入座的人（按入座次序）、in 這一局有份玩的人（輪流講的次序）、live 未出局的人
//   ph 階段：idle 未開始、talk 輪流講、vote 投票、out 公布投票結果、end 分了勝負
//   n 第幾局、t 每次轉階段或轉人加一（防止重複按或遲了的動作）、r 第幾輪、k 這一局有幾個臥底
//   q 這一輪還未講的人，第一個就是輪到的人、pk 同票要再講再投的人、did 已經投票的人（不寫投了誰）
//   out 出局的人 {id, spy 是不是臥底}、last 投票結果 {v: {投票的人: 投了誰}, who 出局的人, tie 同票的人, again 要不要再投}
//   res 勝負 {win: 'civ' 或 'spy', w: [平民的詞, 臥底的詞], s: 臥底}、wins 每人贏了幾局、off 上一局不計的原因、at 上一步的時間
// 詞語、誰是臥底、未公布的票都不可以放進 room.sp：伺服器另外放在 doc.spy = {n, w: {人: 詞}, s: [臥底], v: 票, pair, used}，
// 每部手機只收到自己的詞和自己投了誰
(() => {
  const MIN = 3, // 最少幾多人先開得局
    SLOW = 60000, // 等了這麼久仍然未講完或未投票，其他人可以跳過
    LOOK = 2500; // 公布結果後最少看這麼久才可以繼續
  const spies = (n) => (n >= 7 ? 2 : 1);
  const fresh = (t = 0) => ({
    p: [],
    in: [],
    live: [],
    ph: 'idle',
    n: 0,
    t,
    r: 0,
    k: 0,
    q: [],
    pk: [],
    did: [],
    out: [],
    last: null,
    res: null,
    wins: {},
    off: '',
    at: 0,
  });
  const hidden = () => ({ n: 0, w: {}, s: [], v: {}, pair: null, used: [] });
  const active = (sp) => ['talk', 'vote', 'out'].includes(sp.ph);
  const wipe = (sec) => sec && Object.assign(sec, { w: {}, s: [], v: {}, pair: null });
  const stop = (sp, why, sec) => {
    Object.assign(sp, { ph: 'idle', in: [], live: [], q: [], pk: [], did: [], out: [], last: null, res: null, off: why, t: sp.t + 1 });
    wipe(sec);
  };
  // 每輪由下一位開始講。同票的時候，只有同票的人再講
  const talk = (sp, now) => {
    const from = (sp.r - 1) % sp.in.length,
      order = [...sp.in.slice(from), ...sp.in.slice(0, from)].filter((id) => sp.live.includes(id));
    Object.assign(sp, { ph: 'talk', q: sp.pk.length ? order.filter((id) => sp.pk.includes(id)) : order, did: [], t: sp.t + 1, at: now });
  };
  const said = (sp, now) => {
    sp.q.shift();
    Object.assign(sp, { t: sp.t + 1, at: now }, sp.q.length ? {} : { ph: 'vote', did: [] });
  };
  // 投票的對象：未出局的其他人；同票再投時，只可以投同票的人
  const targets = (sp, by) => (sp.pk.length ? sp.pk : sp.live).filter((id) => id !== by && sp.live.includes(id));
  const tally = (sp, sec, now) => {
    const sum = {};
    for (const who of Object.values(sec.v)) sum[who] = (sum[who] || 0) + 1;
    const most = Math.max(0, ...Object.values(sum)),
      top = sp.live.filter((id) => most && sum[id] === most),
      who = top.length === 1 ? top[0] : 0,
      // 第一次同票：同票的人再講一次再投。再同票或者沒有人投，這一輪沒有人出局
      again = top.length > 1 && !sp.pk.length;
    sp.last = { v: { ...sec.v }, who, tie: who ? [] : top, again };
    Object.assign(sp, { ph: 'out', pk: again ? top : [], did: [], t: sp.t + 1, at: now });
    sec.v = {};
    if (!who) return;
    sp.live = sp.live.filter((id) => id !== who);
    sp.out.push({ id: who, spy: sec.s.includes(who) });
    const bad = sp.live.filter((id) => sec.s.includes(id)).length,
      win = !bad ? 'civ' : bad >= sp.live.length - bad ? 'spy' : '';
    if (!win) return;
    sp.ph = 'end';
    sp.res = { win, w: sec.pair, s: sec.s };
    for (const id of sp.in) if (sec.s.includes(id) === (win === 'spy') && sp.p.includes(id)) sp.wins[id] = (sp.wins[id] || 0) + 1;
    wipe(sec);
  };
  // 派詞：用過的詞語不重複，全部用完才由頭來過
  const deal = (sp, sec, words, rnd) => {
    let L = words.filter((x) => !sec.used.includes(x.join('|')));
    if (!L.length) {
      sec.used = [];
      L = words;
    }
    const pair = L[rnd(L.length)],
      bag = [...sp.in],
      s = Array.from({ length: sp.k }, () => bag.splice(rnd(bag.length), 1)[0]);
    sec.used.push(pair.join('|'));
    const [civ, spy] = rnd(2) ? pair : [pair[1], pair[0]];
    Object.assign(sec, { n: sp.n, s, v: {}, pair: [civ, spy], w: Object.fromEntries(sp.in.map((id) => [id, s.includes(id) ? spy : civ])) });
  };
  // 做一步，直接改 sp，回傳錯誤文字。c = {rnd, sec, words, now, online}；手機沒有 rnd 和 sec，所以不會自己派詞或點票
  const step = (sp, op, by, c = {}) => {
    const away = (id) => !!c.online && !c.online(id),
      slow = c.now - sp.at > SLOW - 1500;
    if (op.a === 'sit') {
      if (!sp.p.includes(by)) sp.p.push(by);
      return '';
    }
    if (op.a === 'up') {
      if (active(sp) && sp.live.includes(by)) return '玩完這一局才可以離座';
      sp.p = sp.p.filter((x) => x !== by);
      return '';
    }
    if (!sp.p.includes(by)) return '先入座';
    if (op.a === 'zero') {
      if (active(sp)) return '玩完這一局才可以由零開始';
      sp.wins = {};
      return '';
    }
    if (op.t !== sp.t) return c.rnd ? '慢了一步，其他人已經按了' : '';
    if (op.a === 'go') {
      if (active(sp)) return '這一局未完';
      const on = sp.p.filter((id) => !away(id));
      if (on.length < MIN) return `最少要 ${MIN} 個人在座而且在線`;
      if (!c.rnd) return '';
      if (sp.ph === 'end' && c.now - sp.at < LOOK) return '等大家看完先';
      const from = c.rnd(on.length);
      Object.assign(sp, { in: [...on.slice(from), ...on.slice(0, from)], live: on, k: spies(on.length) });
      Object.assign(sp, { n: sp.n + 1, r: 1, pk: [], out: [], last: null, res: null, off: '' });
      deal(sp, c.sec, c.words, c.rnd);
      talk(sp, c.now);
      return '';
    }
    if (!active(sp) || !sp.in.includes(by)) return '等下一局';
    // 看完結果，去下一輪。出局的人也可以按
    if (op.a === 'on') {
      if (sp.ph !== 'out') return '未到這一步';
      if (!c.rnd) return '';
      if (c.now - sp.at < LOOK) return '等大家看完先';
      if (!sp.pk.length) sp.r++;
      talk(sp, c.now);
      return '';
    }
    if (op.a === 'said') {
      if (sp.ph !== 'talk' || sp.q[0] !== by) return '未輪到你';
      if (c.rnd) said(sp, c.now);
      return '';
    }
    // 跳過離線或者太久沒有講的人。他仍然可以投票
    if (op.a === 'skip') {
      if (sp.ph !== 'talk') return '未到這一步';
      if (!c.rnd) return '';
      if (!away(sp.q[0]) && !slow) return '再等一等';
      said(sp, c.now);
      return '';
    }
    // 未公布之前可以改投
    if (op.a === 'vote') {
      if (sp.ph !== 'vote') return '未到投票';
      if (!sp.live.includes(by)) return '出局的人不可以投票';
      if (!targets(sp, by).includes(op.who)) return '不可以投這個人';
      if (!sp.did.includes(by)) sp.did.push(by);
      if (!c.sec) return '';
      c.sec.v[by] = op.who;
      if (sp.live.every((id) => sp.did.includes(id))) tally(sp, c.sec, c.now);
      return '';
    }
    // 未投票的人全部離線，或者等了很久：不等了，照現有的票計
    if (op.a === 'close') {
      if (sp.ph !== 'vote') return '未到投票';
      if (!c.sec) return '';
      if (!slow && !sp.live.every((id) => sp.did.includes(id) || away(id))) return '再等一等';
      tally(sp, c.sec, c.now);
      return '';
    }
    return '不認識這個動作';
  };
  // 有人被移除。未出局的人走了，這一局不計；已出局或者玩完了就不影響
  const drop = (sp, id, sec) => {
    sp.p = sp.p.filter((x) => x !== id);
    delete sp.wins[id];
    if (active(sp) && sp.live.includes(id)) stop(sp, '有人離開了房間，上一局不計', sec);
  };
  // 只給這個人看的：自己的詞、自己投了誰
  const card = (sec, id) => (sec.w[id] ? { n: sec.n, w: sec.w[id], v: sec.v[id] || 0 } : undefined);
  // 詞庫可以由編輯頁改，所以先拿走不完整的
  const clean = (words) => words.filter((x) => x.length === 2 && x.every((w) => typeof w === 'string' && w) && x[0] !== x[1]);
  globalThis.SpyRules = { MIN, SLOW, LOOK, fresh, hidden, step, drop, wipe, active, targets, spies, card, clean };
})();
