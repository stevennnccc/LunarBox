// 行大運的回合計時：純計算，手機和伺服器共用。真人房間以伺服器的為準
// ck：g 哪一盤、t 哪個回合、k 哪一次擲骰、sec 時限、used 已用毫秒、at 由幾時開始計（0 是停了）、add 加時、free 動畫播完之前不計、ph 階段、pa 階段開始、ch 局勢上次改變
(() => {
  const OPTIONS = [30, 60, 90, 120, 180, 0], // 可以選的秒數，0 是不限時
    DEFAULT = 60,
    BET = 30, // 娛樂場和馬場：大家一齊下注的秒數，不限時也一樣
    MORE = 30, // 每次擲骰可以加時一次
    // 只等輪到的那個人。拍賣、搶埋單、娛樂場這些要等其他人，回合的時間會暫停
    TURN = ['roll', 'buy', 'card', 'shop', 'land'],
    sec = (st) => (OPTIONS.includes(st?.sec) ? st.sec : DEFAULT),
    turnOf = (st) => `${st.gid}/${st.round}/${st.turn}`,
    runs = (st) => TURN.includes(st?.ph) && !st.egg && !st.hold,
    // 擲骰和行走動畫大約多久，這段時間不計
    film = (mv) => 2600 + 280 * (mv?.path?.length || 0);
  // 娛樂場和馬場開始之前，等大家下注
  const bets = (st) => (st?.ph === 'cas' || st?.ph === 'race') && !!st[st.ph] && !st[st.ph].r;
  // 還在等人：有人在線而未下注，時間又未到。離線和已離開的人不等。ids[i] 的注在 rd[i]
  const waiting = (st, ck, online, now) =>
    bets(st) &&
    st.ids.some((id, i) => online.includes(id) && !st.quit?.includes(id) && !st[st.ph].rd?.[i]) &&
    now - (ck?.pa || now) < BET * 1000 - 700;
  // 要給大家看的一步（全城大事、終局擲骰、搶埋單）：st.seen = { k 哪一步, rd 誰看完了 }。k 不是現在這一步就當沒有
  const keyOf = (st) => st.ph + (st.bill ? st.bill.s : ''),
    SEE = (st) => (st.ph === 'show' ? 18 : 10); // 有人一直沒有看（例如分頁在背景），最多等多少秒
  // 還有在線的人未看完。離線和已離開的人不等
  const unseen = (st, ck, online, now) =>
    !!st?.seen &&
    !st.egg &&
    st.seen.k === keyOf(st) &&
    st.ids.some((id, i) => online.includes(id) && !st.quit?.includes(id) && !st.seen.rd[i]) &&
    now - (ck?.pa || now) < SEE(st) * 1000 - 700;
  const left = (c, now) => (c.sec ? c.sec * 1000 + c.add - c.used - (c.at ? Math.max(0, now - c.at) : 0) : Infinity);
  // 局勢或在線的人有變時叫一次，回傳新的 ck。live：有人在線；auto：這一步是系統代行；anim：要不要預留動畫時間
  function step(ck, st, now, { live = true, auto = false, anim = true } = {}) {
    const c =
        ck?.g === st.gid
          ? { ...ck }
          : { g: st.gid, t: '', k: '', sec: sec(st), used: 0, at: 0, add: 0, free: 0, mv: st.mv?.k || 0, more: st.more || 0 },
      t = turnOf(st),
      k = `${t}/${st.dbl || 0}/${st.tea || 0}`,
      late = auto && c.t === t && left(c, now) <= 0; // 系統代行時擲到孖寶，不會再給時間
    if (c.at) c.used += Math.max(0, now - c.at);
    c.at = 0;
    if (c.k !== k) {
      if (!late) c.used = c.add = 0;
    } else if ((st.more || 0) !== c.more && !c.add) c.add = MORE * 1000;
    if (c.sec !== sec(st)) c.used = c.add = 0; // 改了時限就由頭計過
    Object.assign(c, { t, k, sec: sec(st), more: st.more || 0 });
    if ((st.mv?.k || 0) !== c.mv) {
      c.mv = st.mv?.k || 0;
      if (anim) c.free = now + film(st.mv);
    }
    if (runs(st) && live) c.at = Math.max(now, c.free);
    const ph = `${k}/${keyOf(st)}/${st.hold ? 1 : 0}${st.egg ? 'e' : ''}`;
    if (c.ph !== ph) {
      c.ph = ph;
      c.pa = Math.max(now, c.free);
    }
    return c;
  }
  // 每部手機的時鐘未必準，所以連同伺服器的現在一起送，收到後換成自己的時間
  const shift = ({ ck, now }, here) => {
    const c = { ...ck },
      d = here - now;
    for (const f of ['at', 'free', 'pa', 'ch']) if (c[f]) c[f] += d;
    return c;
  };
  globalThis.ClockRules = { OPTIONS, DEFAULT, MORE, BET, sec, runs, bets, waiting, keyOf, SEE, unseen, left, step, shift };
})();
