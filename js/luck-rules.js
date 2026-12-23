// 今晚財神的計分：純計算，手機和伺服器共用
// 每個遊戲各自排名次，再把名次變成分數，所以真錢本金和行大運的遊戲幣不會直接相加
// room.lk = { buy 已收檔的本金、fish 和 dice 每人累計輸贏、bd 每盤行大運 [{at, r: [[人, 總資產]]}]、show 最近一次揭曉 {at, by} }
(() => {
  const MAX_BOARDS = 40;
  const book = (room) => (room.lk ||= { buy: {}, fish: {}, dice: {}, bd: [], show: null });
  const add = (o, id, v) => (o[id] = (o[id] || 0) + v);
  // 開骰之後：w 是每人這局的輸贏，包括莊家。沒有下注又沒有做莊的人不在裡面，即是沒有參加
  const rolled = (room, g, w) => {
    const o = book(room)[g];
    for (const id in w) add(o, id, w[id]);
  };
  // 收檔會清走本金，所以先記低，之後再入座就加上去
  const closed = (room) => {
    const o = book(room).buy;
    for (const id in room.tb?.buy) add(o, id, room.tb.buy[id]);
  };
  // 一盤行大運玩到完場。st.fw 是每個座位的總資產；中途離開的人這一盤不計
  const board = (room, st, now) => {
    const ok = Array.isArray(st?.fw) && st.fw.length === st.ids.length && st.fw.every(Number.isFinite),
      r = ok ? st.ids.map((id, i) => [id, st.fw[i]]).filter(([id]) => !st.quit?.includes(id)) : [];
    if (r.length < 2) return false;
    const L = book(room).bd;
    L.push({ at: now, r });
    if (L.length > MAX_BOARDS) L.shift();
    return true;
  };
  // 名次變分數：幾多人玩，第一名就有幾多分，之後每名少一分。打和的人名次一樣，分數也一樣
  const points = (r) =>
    r.map(([id, v]) => ({ id, no: 1 + r.filter((x) => x[1] > v).length })).map((x) => ({ ...x, pt: r.length + 1 - x.no }));
  const games = (room) => {
    const k = room.lk,
      L = [];
    if (!k) return L;
    for (const g of ['fish', 'dice']) {
      // 賭枱比的是賺了本金的幾多成，所以本金多少都公平
      const r = Object.keys(k[g]).map((id) => [+id, Math.round((k[g][id] / ((k.buy[id] || 0) + (room.tb?.buy[id] || 0) || 1)) * 1e6)]);
      if (r.length > 1) L.push({ g, r: points(r) });
    }
    k.bd.forEach((b, i) => L.push({ g: 'board', i: i + 1, r: points(b.r) }));
    for (const x of L) x.r.sort((a, b) => a.no - b.no);
    return L;
  };
  // 總排名：分數相同就比拿過幾多次第一，再相同就並列
  const total = (room) => {
    const m = new Map();
    for (const { r } of games(room))
      for (const { id, no, pt } of r) {
        const x = m.get(id) || { id, pt: 0, top: 0, n: 0 };
        x.pt += pt;
        x.top += no === 1 ? 1 : 0;
        x.n++;
        m.set(id, x);
      }
    const L = [...m.values()],
      above = (a, b) => a.pt > b.pt || (a.pt === b.pt && a.top > b.top);
    for (const x of L) x.no = 1 + L.filter((y) => above(y, x)).length;
    return L.sort((a, b) => a.no - b.no);
  };
  const used = (room, id) =>
    !!room.lk && (id in room.lk.fish || id in room.lk.dice || room.lk.bd.some((b) => b.r.some((x) => x[0] === id)));
  globalThis.LuckRules = { book, rolled, closed, board, games, total, used };
})();
