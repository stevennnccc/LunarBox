// 全晚總結算：純計算，手機和伺服器共用
// room.due = { adj 每個遊戲的調整（已結清的，和清走紀錄時留下未付的），adj.p 是這一輪已付的、n 第幾輪結算、
//   pays 已付的每一筆 [{id, f 付錢, t 收錢, v, at, by, n}]、plan 餘下誰付誰、skip 不計的遊戲、at 最後改動 }
// 未付 = 每個遊戲現在的輸贏 + 調整，所以標記已付不用刪帳，清空和收檔也不會令未付的錢消失
(() => {
  const MAX_PAYS = 200;
  // 最少轉帳次數：先把人分成最多組「組內總和為零」，組內再由欠最多的轉給贏最多的
  function group(t) {
    const ids = t.map((v, i) => i).filter((i) => t[i]),
      n = ids.length,
      N = 1 << n,
      sum = Array(N).fill(0),
      best = Array(N).fill(0),
      from = Array(N).fill(0);
    for (let m = 1; m < N; m++) {
      const b = 31 - Math.clz32(m);
      sum[m] = sum[m ^ (1 << b)] + t[ids[b]];
      for (let i = 0; i < n; i++)
        if ((m >> i) & 1) {
          const p = m ^ (1 << i),
            s = best[p] + (sum[m] === 0 ? 1 : 0);
          if (s > best[m] || !from[m]) {
            best[m] = s;
            from[m] = i + 1;
          }
        }
    }
    const out = [];
    let m = N - 1,
      g = [];
    const flush = () => {
      const a = g.map((i) => [i, t[i]]);
      for (;;) {
        a.sort((x, y) => x[1] - y[1]);
        const lo = a[0],
          hi = a[a.length - 1];
        if (!a.length || !lo[1]) break;
        const v = Math.min(-lo[1], hi[1]);
        out.push([lo[0], hi[0], v]);
        lo[1] += v;
        hi[1] -= v;
      }
      g = [];
    };
    while (m) {
      const i = from[m] - 1;
      g.push(ids[i]);
      m ^= 1 << i;
      if (sum[m] === 0) flush();
    }
    return out;
  }
  // 人太多時（不少人離開過）不再找最少次數，只由欠最多的付給贏最多的，免得算太久
  const settle = (t) => {
    if (t.filter(Boolean).length <= 14) return group(t);
    const a = t.map((v, i) => [i, v]).filter((x) => x[1]),
      out = [];
    for (;;) {
      a.sort((x, y) => x[1] - y[1]);
      const lo = a[0],
        hi = a[a.length - 1];
      if (!lo[1]) return out;
      const v = Math.min(-lo[1], hi[1]);
      out.push([lo[0], hi[0], v]);
      lo[1] += v;
      hi[1] -= v;
    }
  };
  const add = (o, id, v) => {
    o[id] = (o[id] || 0) + v;
    if (!o[id]) delete o[id];
  };
  const plus = (...L) => {
    const o = {};
    for (const x of L) for (const id in x) add(o, id, x[id]);
    return o;
  };
  const minus = (x) => Object.fromEntries(Object.entries(x).map(([id, v]) => [id, -v]));
  const same = (a, b) => !Object.keys(plus(a, minus(b))).length;
  // 幾筆麻雀帳加起來，每人的輸贏
  const txNet = (L) => {
    const o = {};
    for (const x of L)
      x.f.forEach((p, i) => {
        const v = x.vs ? x.vs[i] : x.v;
        add(o, p, -v);
        add(o, x.t, v);
      });
    return o;
  };
  // 會計錢的遊戲。加新遊戲就在這裡加一項，其他地方不用改：
  //   k 代號（不可以改，也不可以用 p）、n 名稱、opt 可以選擇不計
  //   net(room)：現在每人的淨輸贏 {人員編號: 數目}，加起來一定是零，不用理有沒有付過
  //   at(room)：最後一次有輸贏的時間，用來判斷是否玩完
  // 遊戲清走自己的紀錄或籌碼之前，一定要先叫 DueRules.carry(room, k)，未付的錢才會留下
  const SRC = [
    {
      k: 'm',
      n: '麻雀',
      net: (room) => txNet((room.tx || []).filter((x) => !x.x)),
      at: (room) => Math.max(0, ...(room.tx || []).filter((x) => !x.x).map((x) => x.at || 0)),
    },
    {
      k: 'g',
      n: '魚蝦蟹、賭大小',
      opt: 1,
      net: (room) => {
        const g = {};
        for (const id in room.tb?.buy) add(g, id, room.tb.chips[id] - room.tb.buy[id]);
        return g;
      },
      at: (room) => Math.max(room.tb?.fish?.at || 0, room.tb?.dice?.at || 0),
    },
    {
      k: 'k',
      n: '德州撲克',
      opt: 1,
      // 玩到一半時，已放入底池的錢仍然算自己的，分了勝負才計
      net: (room) => (room.pk ? PokerRules.nets(room.pk) : {}),
      at: (room) => room.pk?.last?.at || 0,
    },
    {
      k: 'w',
      n: '打麻雀',
      opt: 1,
      // 玩到一半時，只計已完成局數的輸贏；有電腦參加且有輸贏的枱不入總結算，避免真人差額不等於零
      net: (room) => {
        if (!room.mp || !globalThis.MjPlayRules) return {};
        const n = MjPlayRules.nets(room.mp);
        if (Object.entries(n).some(([id, v]) => +id < 0 && v)) return {};
        return Object.fromEntries(Object.entries(n).filter(([, v]) => v));
      },
      at: (room) => (room.mp && globalThis.MjPlayRules ? MjPlayRules.at(room.mp) : 0),
    },
  ];
  const src = (k) => SRC.find((x) => x.k === k),
    lastAt = (room) => Math.max(room.due?.at || 0, ...SRC.map((x) => x.at(room))),
    book = (room) => (room.due ||= { adj: {}, n: 1, pays: [], plan: null, skip: {}, at: 0 }),
    move = (D, k, o) => (D.adj[k] = plus(D.adj[k], o));
  // 每個遊戲未結清的輸贏；all 是要付的總數
  const left = (room) => {
    const D = room.due,
      by = {};
    for (const { k, net } of SRC) by[k] = plus(net(room), D?.adj[k]);
    return { by, all: plus(D?.adj.p, ...SRC.filter((x) => !D?.skip[x.k]).map((x) => by[x.k])) };
  };
  // 一筆筆轉帳加起來，每人還差多少
  const planNet = (L) => {
    const o = {};
    for (const [a, b, v] of L) {
      add(o, a, -v);
      add(o, b, v);
    }
    return o;
  };
  // 誰付誰。付了一筆之後，餘下的配對不變；之後再有新的輸贏才重新計
  const plan = (room) => {
    const { all } = left(room),
      P = room.due?.plan;
    if (P && same(planNet(P), all)) return P;
    const ids = Object.keys(all).map(Number);
    return settle(ids.map((id) => all[id])).map(([a, b, v]) => [ids[a], ids[b], v]);
  };
  const round = (room, n) => (room.due?.pays || []).filter((x) => x.n === n);
  // 遊戲清走紀錄之前叫一次，未付的留低。net 不填就是整個遊戲；sign 是 -1 就是復原
  const carry = (room, k, net = src(k).net(room), sign = 1) => {
    const D = book(room);
    D.at = lastAt(room);
    move(D, k, sign > 0 ? net : minus(net));
  };
  const step = (room, op, by, now) => {
    const D = book(room),
      P = plan(room);
    if (op.a === 'pay' || op.a === 'all') {
      if (!Array.isArray(op.L) || !op.L.length || (op.a === 'pay' && op.L.length !== 1)) return '資料格式不對';
      const key = op.L.map(String),
        L = P.filter((x) => key.includes(String(x)));
      // 兩部手機同時按，或者剛剛有新的輸贏，慢的一個要再看一次
      if (L.length !== key.length || (op.a === 'all' && L.length !== P.length)) return '數目剛剛改了，或者已經有人標記。請再看一次';
      L.forEach(([f, t, v], i) => {
        D.pays.push({ id: `${op.id}.${i}`, f, t, v, at: now, by, n: D.n });
        move(D, 'p', { [f]: v, [t]: -v });
      });
      D.plan = P.filter((x) => !key.includes(String(x)));
      if (!D.plan.length) {
        // 全部付清：每個遊戲各自由零計起，不計的遊戲不動
        for (const { k, net } of SRC) if (!D.skip[k]) D.adj[k] = minus(net(room));
        delete D.adj.p;
        D.plan = null;
        D.n++;
      }
      if (D.pays.length > MAX_PAYS) D.pays.splice(0, D.pays.length - MAX_PAYS);
      D.at = now;
      return '';
    }
    if (op.a === 'undo') {
      const x = D.pays.find((y) => y.id === op.p);
      if (!x) return '';
      if (x.n === D.n - 1 && !round(room, D.n).length) D.n--;
      if (x.n !== D.n) return '這一筆已經結清，不能取消';
      D.pays = D.pays.filter((y) => y !== x);
      move(D, 'p', { [x.f]: -x.v, [x.t]: x.v });
      // 同一對人已經有一筆就加在一起，否則兩筆一模一樣時分不出是哪一筆，會標記不到
      const had = P.find(([a, b]) => a === x.f && b === x.t);
      D.plan = [...P.filter((e) => e !== had), [x.f, x.t, x.v + (had?.[2] || 0)]];
      D.at = now;
      return '';
    }
    if (op.a === 'skip') {
      if (round(room, D.n).length) return '已經有人付了錢，付清之後才可以改';
      if (!src(op.g)?.opt) return '資料格式不對';
      if (op.v) D.skip[op.g] = 1;
      else delete D.skip[op.g];
      D.plan = null;
      return '';
    }
    return '不認識這個動作';
  };
  // 畫面要的全部資料，人用原本的編號
  const view = (room) => {
    const L = left(room),
      n = room.due?.n || 1,
      edges = plan(room),
      now = round(room, n),
      clear = !edges.length && !now.length;
    return {
      edges,
      pays: clear ? round(room, n - 1) : now, // 已經全部付清，就顯示剛剛那一輪
      open: now.length > 0,
      all: L.all,
      // 這一輪每個遊戲的輸贏，未扣已付的
      src: SRC.map(({ k, n, opt }) => ({ k, n, opt, net: L.by[k], skip: !!room.due?.skip[k] })),
      last: lastAt(room),
    };
  };
  const used = (room, id) =>
    !!room.due &&
    (Object.values(room.due.adj).some((o) => id in o) || room.due.pays.some((x) => x.n >= room.due.n - 1 && (x.f === id || x.t === id)));
  globalThis.DueRules = { settle, txNet, left, plan, carry, step, view, used };
})();
