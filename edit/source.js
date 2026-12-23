// 讀寫 data/*.js 和 css 顏色：只換改過的值，註解和排版原樣保留
// 節點：{ s, e, v } 是一個值；{ s, e, list } 是陣列；{ s, e, map } 是物件。s、e 是在原文的位置

const ID = /[\p{L}\p{N}_$]/u;

function parseJs(src) {
  let i = 0;
  const fail = (m) => {
    throw new Error(`第 ${src.slice(0, i).split('\n').length} 行：${m}`);
  };
  const skip = () => {
    for (;;) {
      if (/\s/.test(src[i] || '')) i++;
      else if (src.startsWith('//', i)) i = (src.indexOf('\n', i) + 1 || src.length + 1) - 1;
      else if (src.startsWith('/*', i)) i = src.indexOf('*/', i) + 2;
      else return;
    }
  };
  const eat = (c) => {
    skip();
    if (src[i] !== c) fail(`應該是 ${c}`);
    i++;
  };
  const word = () => {
    skip();
    const s = i;
    while (i < src.length && ID.test(src[i])) i++;
    if (s === i) fail('看不懂這裡');
    return src.slice(s, i);
  };
  const str = () => {
    const q = src[i++];
    let o = '';
    while (src[i] !== q) {
      if (i >= src.length || src[i] === '\n') fail('引號沒有關上');
      if (src[i] === '\\') {
        i++;
        o += { n: '\n', t: '\t' }[src[i]] ?? src[i];
        i++;
      } else o += src[i++];
    }
    i++;
    return o;
  };
  const value = () => {
    skip();
    const s = i,
      c = src[i];
    if (c === "'" || c === '"') return { s, v: str(), e: i };
    if (c === '[') {
      const list = [];
      i++;
      for (skip(); src[i] !== ']'; skip()) {
        list.push(value());
        skip();
        if (src[i] !== ']') eat(',');
      }
      i++;
      return { s, list, e: i };
    }
    if (c === '{') {
      const map = {};
      i++;
      for (skip(); src[i] !== '}'; skip()) {
        const k = src[i] === "'" || src[i] === '"' ? str() : word();
        eat(':');
        map[k] = value();
        skip();
        if (src[i] !== '}') eat(',');
      }
      i++;
      return { s, map, e: i };
    }
    const m = /^-?\d+(\.\d+)?/.exec(src.slice(i));
    if (!m) fail('這裡只可以放文字、數字、陣列或物件');
    i += m[0].length;
    return { s, v: +m[0], e: i };
  };
  const out = {};
  for (skip(); i < src.length; skip()) {
    if (word() !== 'const') fail('應該是 const');
    for (;;) {
      const k = word();
      eat('=');
      out[k] = value();
      skip();
      if (src[i] === ',') i++;
      else break;
    }
    eat(';');
  }
  return out;
}

// css 只讀各個 :root 區塊內的顏色，由上而下編號：red0 是淺色模式，red1、red2 是深色模式（同一個值寫了兩次）
function parseCss(src) {
  const map = {},
    count = {};
  let s = 0,
    e = 0;
  for (const b of src.matchAll(/:root[^{},]*\{([^{}]*)\}/g))
    for (const m of b[0].matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,8})\s*;/gi)) {
      const at = b.index + m.index + m[0].indexOf('#'),
        k = m[1] + (count[m[1]] = (count[m[1]] ?? -1) + 1);
      map[k] = { s: at, e: (e = at + m[2].length), v: m[2], raw: 1 };
      s ||= at;
    }
  return { THEME: { s, e, map } };
}

export const parse = (path, src) => (path.endsWith('.css') ? parseCss(src) : parseJs(src));

export const plain = (n) =>
  n.list ? n.list.map(plain) : n.map ? Object.fromEntries(Object.entries(n.map).map(([k, x]) => [k, plain(x)])) : n.v;

export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (x) => x && typeof x === 'object';
const alike = (a, b) => isObj(a) && isObj(b) && Array.isArray(a) === Array.isArray(b) && same(Object.keys(a), Object.keys(b));

const quote = (s) => `'${s.replace(/[\\']/g, '\\$&').replace(/\n/g, '\\n')}'`;
const key = (k) => (/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k) || /^\d+$/.test(k) ? k : quote(k));
const fmt = (v) =>
  Array.isArray(v)
    ? `[${v.map(fmt).join(', ')}]`
    : isObj(v)
      ? `{ ${Object.entries(v)
          .map(([k, x]) => `${key(k)}: ${fmt(x)}`)
          .join(', ')} }`
      : typeof v === 'string'
        ? quote(v)
        : String(v);

// 把節點 n 改成值 v 之後的原文
function write(src, n, v) {
  const old = plain(n);
  if (same(old, v)) return src.slice(n.s, n.e);
  if (alike(old, v)) {
    const kids = n.list || Object.keys(n.map).map((k) => n.map[k]),
      vals = Object.values(v);
    // 物件的數字鍵會自動排序，所以按原文位置由前到後寫
    const order = kids.map((k, j) => [k, vals[j]]).sort((a, b) => a[0].s - b[0].s);
    let at = n.s,
      out = '';
    for (const [k, x] of order) {
      out += src.slice(at, k.s) + write(src, k, x);
      at = k.e;
    }
    return out + src.slice(at, n.e);
  }
  if (n.list && Array.isArray(v)) {
    const rest = n.list.slice(),
      rows = v.map((x) => {
        const j = rest.findIndex((k) => same(plain(k), x));
        return j < 0 ? fmt(x) : src.slice(rest[j].s, rest.splice(j, 1)[0].e);
      });
    return /^\[\s*\n/.test(src.slice(n.s, n.e)) ? `[\n${rows.map((r) => `  ${r},\n`).join('')}]` : `[${rows.join(', ')}]`;
  }
  return n.raw ? v : fmt(v);
}

// 用 data 裡的新值改寫一個檔案的原文
export function patch(path, src, data) {
  const top = Object.entries(parse(path, src)).sort((a, b) => a[1].s - b[1].s);
  let at = 0,
    out = '';
  for (const [k, n] of top) {
    out += src.slice(at, n.s) + write(src, n, data[k]);
    at = n.e;
  }
  return out + src.slice(at);
}

// 三方合併：base 是開始改時的版本，mine 是我的修改，theirs 是 GitHub 上的最新版本
// 兩邊改了同一項時用我的，並把位置記入 clash
export function merge(base, mine, theirs, clash, path = []) {
  if (same(mine, base)) return theirs;
  if (same(theirs, base) || same(mine, theirs)) return mine;
  if (alike(base, mine) && alike(base, theirs)) {
    const out = Array.isArray(mine) ? [] : {};
    for (const k of Object.keys(mine)) out[k] = merge(base[k], mine[k], theirs[k], clash, [...path, k]);
    return out;
  }
  clash.push(path.join('.'));
  return mine;
}

// 列出 base 和 data 的分別：[{ path, from, to }]
export function diff(base, data, path = []) {
  if (same(base, data)) return [];
  if (alike(base, data)) return Object.keys(data).flatMap((k) => diff(base[k], data[k], [...path, k]));
  return [{ path: path.join('.'), from: base, to: data }];
}
