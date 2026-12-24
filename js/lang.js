// 介面語言：程式只寫粵語，選「國語」時在畫面重畫之後按 data/lang.js 換文字
// 只換畫面上的字，不改 S、房間和棋局的資料，所以同一間房可以有人看粵語、有人看國語
const Lang = (() => {
  const CJK = '\\u3400-\\u9fff',
    ATTR = ['aria-label', 'placeholder', 'title'],
    ORAL = /[嘅咗喺唔哋啲嚟佢冇睇咁畀攞嗰乜嘢喇㗎咩咪揀撳搵啱晒郁仲揸諗]/, // 粵語才有的字，用來找出沒有對照的內容
    keys = Object.keys(LANG).sort((a, b) => b.length - a.length),
    any = (L) => new RegExp(L.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '(?!)', 'g'),
    LONG = any(keys.filter((k) => k.length > 2)),
    SHORT = new RegExp(`(^|你|[^${CJK}])(${any(keys.filter((k) => k.length < 3)).source})(?=你|[^${CJK}]|$)`, 'g');
  // 舊 iPhone 不支援 (?<=…) 和 Object.hasOwn，用了整個網頁都會打不開
  const has = (k) => Object.prototype.hasOwnProperty.call(LANG, k);
  let seen = new Map(), // 換過的句子
    mark = '';

  // 專案主人在編輯頁改過、還沒有國語版的內容：整句保留原文，不要只換一半
  const kept = () => {
    const out = [],
      dig = (x) => {
        if (typeof x === 'string') {
          if (x.length > 2 && ORAL.test(x) && !has(x)) out.push(x);
        } else if (x && typeof x === 'object') Object.values(x).forEach(dig);
      };
    dig([LOTS, LAIS, NEWS, EVT, BAN, IT, HORSE, ZOO, FDAY, NOBROOM, BILLSAY, GIFT, FINAL, EGG0, NOTICE, UPDATES]);
    return out.sort((a, b) => b.length - a.length);
  };
  const KEPT = kept();
  // 格子和道具的名稱，長的先（「討利是」要在「利是」之前）
  const PLACES = [...new Set([...C, ...MORE, ...EXTRA, ...IT].map((c) => c[0]))].filter((n) => !has(n)).sort((a, b) => b.length - a.length);
  const people = () => [...new Set([...S.names, ...(NET.room?.people || NET.guest || []).map((p) => p.name)])].filter((n) => n.length > 1);

  function t(s) {
    if (!on() || !/[\u3400-\u9fff]/.test(s)) return s;
    const [, a, x, z] = s.match(/^(\s*)([^]*?)(\s*)$/);
    if (has(x)) return a + LANG[x] + z;
    // 「……」整句是玩家寫的祝福。只有範本有對照，自己寫的不改
    const q = x.match(/^「([^「」]*)」$/);
    if (q) return has(q[1]) ? `${a}「${LANG[q[1]]}」${z}` : s;
    const who = people(),
      m = who.join('\n');
    if (m !== mark) {
      mark = m;
      seen = new Map();
    }
    if (seen.has(s)) return seen.get(s);
    // 名字先收起來，換完字再放回去
    const hid = [],
      hide = (r, L) => {
        for (const n of L) if (n && r.includes(n)) r = r.split(n).join(String.fromCharCode(0xe000 + hid.push(n) - 1));
        return r;
      };
    let r = hide(hide(s, who), KEPT).replace(LONG, (k) => LANG[k]);
    r = hide(r, PLACES).replace(SHORT, (_, a, k) => a + LANG[k]);
    r = r.replace(/[\ue000-\uf8ff]/g, (c) => hid[c.charCodeAt(0) - 0xe000] ?? c);
    if (seen.size > 3000) seen.clear();
    seen.set(s, r);
    return r;
  }

  const on = () => !!S && S.lang === 'cmn';
  // 記住原文，轉回粵語時放回去
  const was = new WeakMap();
  function node(n) {
    const o = was.get(n);
    if (o && o[1] === n.data) return;
    if (n.parentNode?.closest?.('textarea, script, style, [data-raw]')) return;
    const v = t(n.data);
    if (v === n.data) return;
    was.set(n, [n.data, v]);
    n.data = v;
  }
  function attrs(e) {
    for (const k of ATTR) {
      const s = e.getAttribute(k);
      if (!s) continue;
      const o = was.get(e) || {};
      if (o[k]?.[1] === s) continue;
      const v = t(s);
      if (v === s) continue;
      was.set(e, { ...o, [k]: [s, v] });
      e.setAttribute(k, v);
    }
  }
  function walk(root, f, g) {
    if (root.nodeType === 3) return f(root);
    if (root.nodeType !== 1) return;
    g(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (w.nextNode()) w.currentNode.nodeType === 3 ? f(w.currentNode) : g(w.currentNode);
  }
  const back = (n) => {
    const o = was.get(n);
    if (o && o[1] === n.data) n.data = o[0];
    was.delete(n);
  };
  const backA = (e) => {
    const o = was.get(e);
    for (const k in o || {}) if (e.getAttribute(k) === o[k][1]) e.setAttribute(k, o[k][0]);
    was.delete(e);
  };
  // 在畫面顯示之前執行，所以不會先閃一下粵語。這個檔案要在 motion.js 之前載入，動畫比較的才是換好的字
  new MutationObserver((L) => {
    if (!on()) return;
    for (const m of L) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => n.isConnected && walk(n, node, attrs));
      else if (m.type === 'attributes') attrs(m.target);
      else node(m.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });

  return {
    t,
    on,
    set(k) {
      if (k === S.lang || !['yue', 'cmn'].includes(k)) return;
      if (on()) walk(document.body, back, backA);
      S.lang = k;
      if (on()) walk(document.body, node, attrs);
    },
  };
})();
// 每部手機自己選。兩個選擇都寫出來，一看就知道可以轉
const langB = () =>
  `<span class="lgs" role="group" aria-label="介面語言">${[
    ['yue', '粵語'],
    ['cmn', '國語'],
  ]
    .map(
      ([k, n]) =>
        `<button class="ghost" data-a="lang" data-i="${k}" aria-pressed="${(S.lang === 'cmn' ? 'cmn' : 'yue') === k}">文字：${n}</button>`,
    )
    .join('')}</span>`;
