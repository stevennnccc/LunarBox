// 房間規則：純計算，伺服器和手機共用同一份，所以兩邊結果一定一樣
// 每個動作（op）有自己的編號 id，重送也只會算一次
(() => {
  const MAX_PEOPLE = 8,
    MAX_TX = 2000,
    MAX_AMOUNT = 9999999,
    AVATARS = 24;
  const ID = /^[\w-]{6,40}$/;
  const cleanName = (n) =>
    typeof n === 'string'
      ? [...n.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').trim()].slice(0, 6).join('')
      : '';
  const newRoom = (code, now) => ({ code, made: now, rev: 0, people: [], tx: [], next: 1 });
  const person = (room, id) => room.people.find((p) => p.id === id);
  const freeAvatar = (room, want) => {
    const used = new Set(room.people.map((p) => p.av));
    if (Number.isInteger(want) && want >= 0 && want < AVATARS && !used.has(want)) return want;
    for (let i = 0; i < AVATARS; i++) if (!used.has(i)) return i;
    return 0;
  };
  // 加一個人，回傳新的人；滿員或沒有名字就回傳錯誤文字
  const addPerson = (room, name, av) => {
    const n = cleanName(name);
    if (!n) return '先輸入名字';
    if (room.people.length >= MAX_PEOPLE) return `房間滿了，最多 ${MAX_PEOPLE} 人`;
    if (room.people.some((p) => p.name === n)) return `已經有人叫「${n}」，請換一個名字`;
    const p = { id: room.next++, name: n, av: freeAvatar(room, av) };
    room.people.push(p);
    return p;
  };
  const used = (room, id) => room.tx.some((x) => !x.x && (x.t === id || x.f.includes(id)));
  // 執行一個動作，直接改 room。成功回傳 ''，失敗回傳給人看的原因
  const apply = (room, op, by, now) => {
    if (!op || typeof op !== 'object' || !ID.test(op.id)) return '資料格式不對';
    if (op.k === 'tx') {
      const f = op.f,
        ok = Array.isArray(f) && f.length && new Set(f).size === f.length && f.every((i) => person(room, i));
      if (!ok || !person(room, op.t) || f.includes(op.t)) return '付錢或收錢的人不在房間裡';
      if (!Number.isInteger(op.v) || op.v < 1 || op.v > MAX_AMOUNT) return '金額不對';
      if (room.tx.length >= MAX_TX) return '紀錄太多，請開新的房間';
      room.tx.push({ id: op.id, f: [...f], t: op.t, v: op.v, at: now, by });
    } else if (op.k === 'del') {
      // 只刪除指定的紀錄，所以不會誤刪別人剛剛記下的一筆
      if (!Array.isArray(op.tx)) return '資料格式不對';
      const s = new Set(op.tx);
      for (const x of room.tx) if (s.has(x.id) && !x.x) x.x = op.id;
    } else if (op.k === 'restore') {
      for (const x of room.tx) if (x.x === op.op && x.f.concat(x.t).every((i) => person(room, i))) delete x.x;
    } else if (op.k === 'edit') {
      const p = person(room, op.who);
      if (!p) return '這個人不在房間裡';
      if (op.name !== undefined) {
        const n = cleanName(op.name);
        if (!n) return '名字不可以空白';
        if (room.people.some((q) => q !== p && q.name === n)) return `已經有人叫「${n}」，請換一個名字`;
        p.name = n;
      }
      if (op.av !== undefined) {
        if (!Number.isInteger(op.av) || op.av < 0 || op.av >= AVATARS) return '頭像不對';
        if (room.people.some((q) => q !== p && q.av === op.av)) return '這個頭像剛剛被人選了';
        p.av = op.av;
      }
    } else if (op.k === 'add') {
      const p = addPerson(room, op.name, op.av);
      if (typeof p === 'string') return p;
    } else if (op.k === 'rm') {
      if (!person(room, op.who)) return '';
      if (used(room, op.who)) return '這個人有輸贏紀錄，不能移除';
      if (room.people.length < 2) return '房間最少要有一個人';
      room.people = room.people.filter((p) => p.id !== op.who);
    } else return '不認識這個動作';
    room.rev++;
    return '';
  };
  globalThis.RoomRules = { newRoom, addPerson, apply, used, cleanName, freeAvatar, person, MAX_PEOPLE };
})();
