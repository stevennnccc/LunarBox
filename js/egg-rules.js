// 彩蛋規則：純計算，手機和伺服器共用同一份。
// 彩蛋是 { id, by, c, a, w, e, f }：編號、誰藏（0 是系統）、第幾格、圖案、祝福、驚喜、誰找到（0 是未找到）
// 人用固定編號，由 1 開始。未找到的彩蛋只可以傳給藏的人
(() => {
  const SIZES = [40, 48, 60], // 標準、大地圖、特大地圖各有幾多格，要和 data/places.js 一樣
    CELLS = SIZES[2],
    EACH = 5, // 每人最多藏幾個
    WORDS = 40, // 祝福最多幾個字
    FX = ['lai', 'fire', 'card'];
  const ID = /^[\w-]{6,40}$/;
  const words = (s, n) =>
    typeof s === 'string'
      ? [
          ...s
            .replace(/[\u0000-\u001f\u007f]+/g, ' ')
            .replace(/[\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '')
            .trim(),
        ]
          .slice(0, n)
          .join('')
      : '';
  // 藏一個，或者用同一個編號修改。成功回傳 ''，失敗回傳給人看的原因
  const put = (list, by, raw) => {
    if (!raw || typeof raw !== 'object' || !ID.test(raw.id)) return '資料格式不對';
    if (!Number.isInteger(raw.c) || raw.c < 0 || raw.c >= CELLS) return '未揀藏喺邊格';
    if (!FX.includes(raw.e)) return '未揀驚喜';
    const w = words(raw.w, WORDS),
      a = words(raw.a, 4),
      old = list.find((x) => x.id === raw.id);
    if (!w) return '寫返句祝福先';
    if (old && (old.by !== by || old.f)) return '呢個彩蛋改唔到';
    if (!old && list.filter((x) => x.by === by).length >= EACH) return `每人最多藏 ${EACH} 個`;
    const egg = { id: raw.id, by, c: raw.c, a, w, e: raw.e, f: 0 };
    if (old) Object.assign(old, egg);
    else list.push(egg);
    return '';
  };
  const drop = (list, by, id) => {
    const k = list.findIndex((x) => x.id === id && x.by === by && !x.f);
    if (k >= 0) list.splice(k, 1);
  };
  // 有人停在一格：找到就標明是誰找到，並附一個亂數 r 給「抽利是卡」用。自己藏的不算，除非 solo
  const find = (list, c, who, rnd, solo) => {
    const x = list.find((x) => x.c === c && !x.f && (solo || x.by !== who));
    if (!x) return null;
    x.f = who;
    x.r = rnd(1000);
    return { ...x };
  };
  // 大家藏得不夠時，由系統補幾個，放在未有彩蛋的格
  // big 是這一盤的地圖。藏在這張地圖沒有的格，就搬去另一格，o 記住原來那格
  const fill = (list, want, tpl, rnd, big) => {
    const size = SIZES[big] || SIZES[0],
      free = [...Array(size).keys()].filter((c) => c && !list.some((x) => x.c === c));
    for (const x of list)
      if (x.c >= size) {
        x.o = x.c;
        x.c = free.length ? free.splice(rnd(free.length), 1)[0] : 1 + rnd(size - 1);
      }
    for (let k = list.length; k < want && tpl.length; k++) {
      const t = tpl[rnd(tpl.length)],
        [c] = free.splice(rnd(free.length), 1);
      list.push({ id: 'system-' + k, by: 0, c, a: t.a || '利是', w: words(t.w, WORDS), e: FX.includes(t.e) ? t.e : 'lai', f: 0 });
    }
  };
  // 房間的彩蛋：pool 是為下一盤藏的，hunt 是這一盤正在找的，只存在伺服器
  const room = () => ({ pool: [], hunt: [] });
  // 玩得愈耐，系統補得愈多：總輪數 → 一盤最少有幾個
  const many = (max) => (max < 15 ? 3 : max < 25 ? 4 : max < 50 ? 5 : 8);
  // 棋局換了新局勢 st（was 是之前的）。開局就由 pool 搬去 hunt，停格就找，中途結束就把未找到的還給主人
  // 剛找到的會直接寫入 st.egg
  const back = ({ o, ...x }) => (o ? { ...x, c: o } : x);
  const step = (E, was, st, tpl, rnd) => {
    if (!was && st) {
      E.hunt = E.pool;
      E.pool = [];
      fill(E.hunt, many(st.max), tpl, rnd, st.big);
    }
    if (!st) {
      if (was && was.ph !== 'over')
        for (const x of E.hunt)
          if (x.by && !x.f && !E.pool.some((y) => y.id === x.id) && E.pool.filter((y) => y.by === x.by).length < EACH) E.pool.push(back(x));
      E.hunt = [];
      return;
    }
    // 手機不可以自己造一個彩蛋出來
    if (!was?.egg) delete st.egg;
    const at = st.at;
    if (at && at.k > (was?.at?.k || 0) && st.ids.includes(at.p)) {
      const x = find(E.hunt, at.c, at.p, rnd);
      if (x) st.egg = x;
    }
  };
  // 傳給一部手機的內容。完場才揭曉未找到的
  const tell = (E, me, over) => {
    const n = {};
    for (const x of E.pool) n[x.by] = (n[x.by] || 0) + 1;
    return { mine: E.pool.filter((x) => x.by === me), n, open: E.hunt.filter((x) => x.f || over), all: E.hunt.length };
  };
  globalThis.EggRules = { room, step, tell, put, drop, find, fill, many, SIZES, CELLS, EACH, WORDS, FX };
})();
