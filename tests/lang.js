// 介面語言：國語版沒有漏掉的粵語、名字和祝福不變、轉回粵語和原來一樣、版面不溢出
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  ROOT = process.env.ROOT || 'http://127.0.0.1:8123',
  root = path.join(__dirname, '..');
// 國語版不應該出現的字。地名、舖位和道具名稱不改，所以不在這裡
const ORAL =
  /[嘅咗喺唔哋啲嚟佢冇睇咁畀俾攞嗰乜嘢喎啦㗎囉喇咩咪揀揼撳搵瞓啱攰諗踎孖晒郁噉嘥靚揸]|而家|點樣|點玩|點計|點先|點嚟|邊個|邊格|邊間|邊度|邊部|邊張|幾多|落注|呢個|即刻|淨係|同埋|今日(?!！)|聽日|一齊|話你|入數|夠鐘|遲啲|埋單|蚊|今次|今輪|都玩到|先玩得|改做|用緊|抄低|坐定定|歎杯|開不到/;

// 讀出程式和資料檔裡會顯示的文字。${…} 換成 ◆，標籤拆開，就像畫面上一段段的字
function texts(src) {
  const lits = [];
  let i = 0;
  const str = (q) => {
      let b = '';
      for (i++; i < src.length && src[i] !== q;) {
        if (src[i] === '\\') {
          b += src[i + 1] === 'n' ? '\n' : src[i + 1];
          i += 2;
        } else if (q === '`' && src.startsWith('${', i)) {
          i += 2;
          code(true);
          b += '◆';
        } else b += src[i++];
      }
      i++;
      lits.push(b);
    },
    code = (inner) => {
      let d = 0;
      while (i < src.length) {
        const c = src[i];
        if (src.startsWith('//', i)) while (i < src.length && src[i] !== '\n') i++;
        else if (src.startsWith('/*', i)) i = src.indexOf('*/', i) + 2;
        else if (c === '/' && /[(,=:[!&|?;{}\n]\s*$/.test(src.slice(Math.max(0, i - 6), i))) {
          for (let k = 0, first = 1; first || src[i] !== '/' || k; i++, first = 0) {
            if (src[i] === '\\') i++;
            else if (src[i] === '[') k = 1;
            else if (src[i] === ']') k = 0;
          }
          i++;
        } else if (`'"\``.includes(c)) str(c);
        else {
          if (c === '{') d++;
          if (c === '}' && inner && !d--) return void i++;
          else if (c === '}' && !inner) d--;
          i++;
        }
      }
    };
  code(false);
  return lits.flatMap((l) => [...l.split(/<[^>]*>|\n/), ...[...l.matchAll(/(?:aria-label|placeholder|title)="([^"]*)/g)].map((m) => m[1])]);
}

(async () => {
  const errs = [],
    is = (n, a, w = true) => {
      const ok = JSON.stringify(a) === JSON.stringify(w);
      console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : ` 得到 ${JSON.stringify(a)}，應該 ${JSON.stringify(w)}`));
      if (!ok) errs.push(n);
    };
  const b = await chromium.launch(),
    p = await (await b.newContext({ viewport: { width: 360, height: 700 }, reducedMotion: 'reduce' })).newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
  await p.goto(ROOT + '/index.html');
  await p.waitForSelector('.lgs');
  is('預設是粵語', await p.evaluate(() => S.lang), 'yue');

  /* 程式裡的全部文字 */
  await p.evaluate(() => Lang.set('cmn'));
  const all = ['js', 'data']
    .flatMap((d) => fs.readdirSync(path.join(root, d)).map((f) => `${d}/${f}`))
    .filter((f) => f.endsWith('.js') && f !== 'data/lang.js' && f !== 'js/lang.js')
    .flatMap((f) => texts(fs.readFileSync(path.join(root, f), 'utf8')).map((s) => [f, s.trim()]))
    .filter(([, s]) => ORAL.test(s));
  is('讀到文字', all.length > 300);
  const left = await p.evaluate((L) => {
    const voice = new Set(Object.values(INTRO).flatMap((x) => x.map((y) => y[3]))); // 語音稿，國語版不顯示
    return L.filter(([, s]) => !voice.has(s)).map(([f, s]) => [f, s, Lang.t(s)]);
  }, all);
  const miss = left.filter(([, , t]) => ORAL.test(t));
  for (const [f, s, t] of miss) console.log(`未有國語：${f}「${s}」${s === t ? '' : `只換了一部分「${t}」`}`);
  is('沒有漏掉的粵語（在 data/lang.js 補上）', miss.length, 0);

  /* 只換應該換的 */
  const t = (s) => p.evaluate((s) => Lang.t(s), s);
  is('句子中間有名字和數字', await t('問現金最多嘅阿明攞 150'), '向現金最多的阿明拿 150');
  is('短字不會誤換', await t('撳釘'), '撳釘');
  is('範本的祝福有國語', await t('「風生水起，好運轉到嚟！」'), '「風生水起，好運來到！」');
  is('自己寫的祝福不改', await t('「你哋快啲嚟食飯，唔好睇手機」'), '「你哋快啲嚟食飯，唔好睇手機」');
  await p.evaluate(() => (S.names[1] = '搵到彩蛋'));
  is('名字不改', await t('搵到彩蛋藏咗 2 個'), '搵到彩蛋藏了 2 個');
  await p.evaluate(() => (S.names[1] = '阿明'));

  /* 逐頁看 */
  const seen = () =>
      p.evaluate(() => {
        const L = [],
          w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) if (!w.currentNode.parentElement.closest('script, style')) L.push(w.currentNode.data);
        for (const e of document.querySelectorAll('[aria-label], [placeholder], [title]'))
          L.push(...['aria-label', 'placeholder', 'title'].map((k) => e.getAttribute(k) || ''));
        return L;
      }),
    look = async (n) => {
      await p.waitForTimeout(60);
      is(n + '：沒有粵語', (await seen()).filter((s) => ORAL.test(s)).slice(0, 5), []);
      is(n + '：沒有橫向溢出', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      await p.screenshot({ path: `lang-${n}.png` });
    };
  for (const [h, n] of Object.entries({
    home: '首頁',
    join: '加入',
    players: '成員',
    mahjong: '麻將',
    settle: '結算',
    fish: '魚蝦蟹',
    dice: '賭大小',
    rules: '規則頁',
    luck: '今晚財神',
    board: '開局前',
  })) {
    await p.evaluate((h) => (location.hash = h), h);
    await look(n);
  }
  await p.click('[data-a=bstart]');
  await look('全城大事');
  await p.click('.crd [data-a=news]');
  await look('棋盤');
  // 道具的提示由名稱和句子拼成，每件道具、自己和別人都試一次
  const items = await p.evaluate(() =>
    IT.flatMap((_, k) =>
      ['use', 'get', 'hit', 'ward'].flatMap((y) =>
        [0, 1].flatMap((i) =>
          itText({ k, y, i, j: 1 - i, v: k === 12 ? 1 : k === 11 ? 8 : 50, c: 9, p: [1, 3] }).flatMap((x) =>
            Array.isArray(x) ? x.map((z) => z[1]) : x,
          ),
        ),
      ),
    ).map(Lang.t),
  );
  is(
    '道具提示：沒有粵語',
    items.filter((s) => ORAL.test(s)),
    [],
  );
  const picks = await p.evaluate(() => {
    const B = S.board,
      out = [];
    clearTimeout(tm);
    Object.assign(B, { ph: 'roll', turn: 0, jail: [0, 0, 0, 0], pos: [8, 13, 15, 18], own: { 1: [0, 0, 0], 6: [1, 1, 0] } });
    Object.assign(B, { items: [[0], [5], [1], []], fast: 1, twice: 1, slow: [1, 0, 0, 0] });
    for (const sub of [
      '',
      'beg',
      'taxi',
      'shut',
      'aim9',
      'aim10',
      'aim11',
      'aim12',
      'use6',
      'use7',
      'use14',
      'use17',
      'use19',
      'use20',
      'aim18',
      'aim21',
      'trap',
    ]) {
      B.sub = sub;
      out.push(dock(B));
    }
    for (let k = 0; k < IT.length; k++) out.push(itNo(0, k), itWhen(k), ISHORT[k]);
    Object.assign(B, { sub: '', fast: 0, twice: 0, slow: [0, 0, 0, 0] });
    return out.flatMap((h) => h.split(/<[^>]*>/)).map((x) => Lang.t(x));
  });
  is(
    '用道具之前的說明：沒有粵語',
    picks.filter((s) => ORAL.test(s)),
    [],
  );
  await p.evaluate(() => guideOpen('item'));
  await look('道具規則');
  await p.evaluate(() => guideOpen('pot'));
  await look('棋局規則');
  await p.evaluate(() => {
    document.querySelectorAll('dialog').forEach((d) => d.close());
    location.hash = 'home';
  });
  await p.waitForTimeout(100);

  /* 按鈕、重新打開和轉回來 */
  is('記住選擇', await p.evaluate(() => JSON.parse(localStorage.getItem(KEY)).lang), 'cmn');
  await p.reload();
  await p.waitForSelector('.lgs');
  is('重新打開仍然是國語', await p.locator('[data-a=intro]').innerText(), '怎麼玩？');
  await p.click('[data-a=intro]');
  is('介紹用書面語', await p.locator('#intro .itx p').innerText(), await p.evaluate(() => INTRO.home[0][2]));
  await p.click('#intro [data-v=x]');
  await p.click('.lgs [data-i=yue]');
  is('按一下轉回粵語', await p.locator('[data-a=intro]').innerText(), '點玩？');
  await p.evaluate(() => Lang.set('cmn'));
  await p.waitForTimeout(50);
  const back = await p.evaluate(async () => {
    const txt = () => document.body.innerText,
      cmn = txt();
    Lang.set('yue');
    const a = txt();
    draw();
    await new Promise(requestAnimationFrame);
    return [cmn !== a, a === txt()];
  });
  is('不重畫也轉得回原文', back, [true, true]);
  console.log('errs', errs);
  await b.close();
})();
