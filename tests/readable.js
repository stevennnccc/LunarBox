// 每一頁、彈窗和提示的字是否看得清。淺色、深色，和手動選了與手機相反的模式，都量一次
// 量法：先記低每段字的顏色，再把字變透明截圖，用字後面真正的像素計對比度，所以漸變和重疊的底色都量得準
// 行大運由 tests/phone.js 檢查
const MIN = 4.5,
  BIG = 3; // 24px 或以上，或者 18.6px 粗體；不能按的按鈕也用這個
const collect = () => {
  const out = [],
    rgba = (c) => {
      const m = c.match(/[\d.]+/g).map(Number);
      return [m[0], m[1], m[2], m[3] ?? 1];
    },
    alpha = (e) => {
      let o = 1;
      for (; e; e = e.parentElement) o *= +getComputedStyle(e).opacity;
      return o;
    },
    add = (e, t, r, cs) => {
      const x = r.left + r.width / 2,
        y = r.top + r.height / 2;
      // 只露出一半的字量不準：截圖外面是黑色
      if (r.width < 3 || r.height < 6 || x < 0 || r.top < 0 || x > innerWidth || r.bottom > innerHeight || cs.visibility === 'hidden')
        return;
      const top = document.elementFromPoint(x, y);
      if (top && !e.contains(top) && !top.contains(e) && !top.closest('#sbar') && getComputedStyle(e).pointerEvents !== 'none') return; // 被彈窗蓋住
      const svg = e instanceof SVGElement,
        c = rgba(svg ? cs.fill : cs.color),
        size = parseFloat(cs.fontSize) * (svg ? e.getScreenCTM().a : 1);
      c[3] *= alpha(e);
      out.push({
        t: t.slice(0, 22),
        at: e.id
          ? '#' + e.id
          : e.className?.baseVal || e.className || `${e.parentElement.className?.baseVal ?? e.parentElement.className}>${e.tagName}`,
        c,
        big: size >= 24 || (size >= 18.6 && +cs.fontWeight >= 700) || !!e.closest(':disabled'),
        r: [r.left, r.top, r.width, r.height],
      });
    },
    top = [...document.querySelectorAll('dialog[open], .thr')].pop() || document.body,
    w = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode,
      e = n.parentElement;
    if (!n.data.trim() || !/[\p{L}\p{N}]/u.test(n.data) || e.closest('script,style,.cam')) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    add(e, n.data.trim(), range.getClientRects()[0] || new DOMRect(), getComputedStyle(e));
  }
  for (const e of top.querySelectorAll('input:not([type=range]):not([type=checkbox])')) {
    const r = e.getBoundingClientRect(),
      s = getComputedStyle(e, e.value ? null : '::placeholder');
    if (e.value || e.placeholder)
      add(e, e.value || e.placeholder, new DOMRect(r.left + 12, r.top + 10, Math.min(60, r.width - 24), r.height - 20), s);
  }
  return out;
};
const measure = async ([png, L]) => {
  const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()),
    cv = new OffscreenCanvas(img.width, img.height),
    g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
    lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  return L.map((x) => {
    const [l, t, w, h] = x.r.map(Math.round),
      d = g.getImageData(Math.max(0, l), Math.max(0, t), Math.max(1, w), Math.max(1, h)).data,
      v = [];
    for (let i = 0; i < d.length; i += 4 * 7) {
      const b = [d[i], d[i + 1], d[i + 2]],
        a = lum(b),
        f = lum(b.map((q, k) => q + (x.c[k] - q) * x.c[3]));
      v.push((Math.max(a, f) + 0.05) / (Math.min(a, f) + 0.05));
    }
    v.sort((a, b) => a - b);
    return { ...x, k: +v[(v.length * 0.2) | 0].toFixed(2) };
  });
};
const HIDE =
  '*,*::before,*::after,*::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;transition:none!important;animation:none!important}svg text{fill:transparent!important}#fall{display:none!important}';
require('./room-server')(8804, async ({ ROOT, phone, party, go }) => {
  const bad = new Map();
  let seen = 0;
  async function look(p, name) {
    const auto = await p.evaluate(() => document.documentElement.dataset.theme || '');
    for (const [os, own] of [
      ['light', ''],
      ['dark', ''],
      ['light', 'dark'],
      ['dark', 'light'],
    ]) {
      await p.emulateMedia({ colorScheme: os, reducedMotion: 'reduce' });
      await p.evaluate((t) => (t ? (document.documentElement.dataset.theme = t) : delete document.documentElement.dataset.theme), own);
      const still = await p.addStyleTag({
          content: '*,*::before,*::after{transition:none!important;animation:none!important}#fall{display:none!important}',
        }),
        spots = (L) => JSON.stringify(L.map((x) => [x.t, x.r]));
      let L, png;
      // 房間可能在記下位置和截圖之間重畫，量到的就不是同一個地方，所以要前後一樣才算
      for (let i = 0; i < 5; i++) {
        L = await p.evaluate(collect);
        const st = await p.addStyleTag({ content: HIDE });
        png = (await p.screenshot()).toString('base64');
        await st.evaluate((e) => e.remove());
        if (spots(L) === spots(await p.evaluate(collect))) break;
      }
      await still.evaluate((e) => e.remove());
      seen += L.length;
      const mode = own ? `手動${own}` : os;
      for (const x of await p.evaluate(measure, [png, L])) {
        if (x.k >= (x.big ? BIG : MIN)) continue;
        const k = `${x.at}「${x.t}」`,
          o = bad.get(k) || { k: 99, at: new Set() };
        o.k = Math.min(o.k, x.k);
        o.at.add(name + ' ' + mode);
        bad.set(k, o);
      }
      if (!own) await p.screenshot({ path: `rd_${name}_${os}.png` });
    }
    await p.evaluate((t) => (t ? (document.documentElement.dataset.theme = t) : delete document.documentElement.dataset.theme), auto);
  }
  const TALL = { viewport: { width: 390, height: 2400 }, reducedMotion: 'reduce' },
    close = (p) => p.evaluate(() => document.querySelector('dialog')?.close());

  // 開骰大畫面幾秒後會自己關，所以留一份來量
  const thrown = async (p, name) => {
    await p.waitForSelector('.thr .cal');
    await p.evaluate(() => {
      const e = document.querySelector('.thr'),
        c = e.cloneNode(true);
      e.click();
      document.body.append(c);
    });
    await look(p, name);
    await p.evaluate(() => document.querySelector('.thr').remove());
  };

  // 未開房
  const outside = async () => {
    const p = await phone({ ...TALL, userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile' });
    await p.goto(ROOT + '/');
    await p.waitForSelector('[data-a=jnew]');
    await look(p, '首頁');
    for (const [q, n] of [
      ['[data-a=solo]', '試玩選單'],
      ['#ver', '最新內容'],
      ['#a2hs', '安裝說明'],
      ['[data-a=sound]', '聲音'],
    ]) {
      await p.click(q);
      await p.waitForSelector('dialog[open]');
      await look(p, n);
      if (n === '聲音') {
        await p.click('#snds [role=switch] >> nth=0');
        await look(p, '聲音關');
      }
      await close(p);
    }
    await p.evaluate(() => {
      localStorage.setItem('lunarbox-news', 0);
    });
    await p.reload();
    await p.waitForSelector('#wnew');
    await look(p, '更新提示');
    await p.click('[data-a=jnew]');
    await look(p, '開房');
    await p.click('[data-a=enter]');
    await p.waitForTimeout(200);
    await look(p, '開房未填名');
    await go(p, 'rules');
    await look(p, '規則');
    await go(p, 'dice');
    await p.waitForSelector('[data-a=teston]');
    await look(p, '要先開房');
    const q = await phone(TALL);
    await q.goto(ROOT + '/');
    await q.click('[data-a=jold]');
    await look(q, '輸入房號');
    await q.fill('#jc', '0000');
    await q.waitForTimeout(700);
    await look(q, '房號錯');
  };
  // 開場介紹每一頁
  const intro = async () => {
    const p = await phone(TALL);
    await p.goto(ROOT + '/#rules');
    await p.waitForSelector('#app .card');
    for (const h of ['home', 'mahjong', 'fish', 'dice', 'liar', 'spy', 'poker']) {
      await go(p, h);
      await p.waitForSelector('[data-a=intro]');
      await p.click('[data-a=intro]');
      const n = await p.evaluate((k) => INTRO[k].length, h);
      for (let i = 0; i < n; i++) {
        await look(p, `介紹${h}${i}`);
        if (i < n - 1) await p.click('#intro .go');
        await p.waitForTimeout(60);
      }
      await close(p);
    }
  };
  // 測試模式：兩個遊戲由入座到開骰
  const solo = async () => {
    const p = await phone(TALL);
    await p.goto(ROOT + '/');
    for (const g of ['fish', 'dice']) {
      await go(p, 'home');
      await p.click('[data-a=solo]');
      await p.click(`#solo [data-v=${g}]`);
      await p.waitForSelector('.tst');
      if (await p.locator('#bgo').count()) {
        await look(p, g + '入座');
        await p.click('[data-a=bamt][data-i="500"]');
        await p.click('#bgo');
      }
      await look(p, g + '未開枱');
      await p.click('[data-a=try]');
      await thrown(p, g + '試搖');
      await p.waitForFunction(() => !busy);
      await look(p, g + '試搖後');
      await p.locator('[data-a=put]:not([disabled])').first().click();
      await look(p, g + '下注');
      await p.click('[data-a=bankers]');
      await look(p, g + '枱面設定');
      await p.evaluate(() => {
        S.pick = 0;
        draw();
      });
      await p.click('[data-a=roll]');
      await thrown(p, g + '大畫面');
      await p.waitForFunction((k) => S[k].done && !busy, g);
      await look(p, g + '結果');
      await p.click('[data-a=more]');
      await look(p, g + '加本金');
    }
    // 大話骰：開始、先叫、輪到自己、蓋住、開盅
    await go(p, 'home');
    await p.click('[data-a=solo]');
    await p.click('#solo [data-v=liar]');
    await p.waitForSelector('[data-a=lgo]');
    await look(p, '大話骰開始');
    await p.click('[data-a=lgo]');
    await p.waitForSelector('[data-a=lcall]');
    await look(p, '大話骰先叫');
    await p.evaluate(() => {
      const { lr } = S.liar;
      lr.log = [1, 2, 3].map((by, i) => ({ by, q: 5 + i, f: 4, z: true }));
      lr.call = lr.log[2];
      lr.ok = [1, 2]; // 免得電腦開了
      lr.t++;
      draw();
    });
    await look(p, '大話骰輪到你');
    await p.click('[data-a=lhide]');
    await p.click('[data-a=lcut]');
    await look(p, '大話骰蓋住和劈');
    await p.click('[data-a=lopen]');
    await p.waitForSelector('.lres.up, .lres.dn');
    await look(p, '大話骰開盅');
    await p.evaluate(() => {
      Object.assign(S.liar.lr, { ph: 'play', turn: 1, in: [0, 1, 2, 3] });
      S.liar.sec.h = Object.fromEntries([0, 1, 2, 3].map((i) => [i, [1, 2, 3, 4, 5]]));
      LI.t = S.liar.lr.t;
      LI.err = '慢了一步，其他人已經按了';
      draw();
    });
    await look(p, '大話骰等人');
    await p.evaluate(() => {
      const { lr } = S.liar;
      Object.assign(lr, { turn: 2, call: { by: 1, q: 5, f: 4, z: false }, ok: [3], t: lr.t + 1 });
      lr.log = [lr.call];
      draw();
      clearTimeout(LI.bot);
    });
    await look(p, '大話骰信不信');
    // 德州撲克：填本金、輪到自己、加注、別人行動、開牌、牌型大小
    await go(p, 'home');
    await p.click('[data-a=solo]');
    await p.click('#solo [data-v=poker]');
    await p.waitForSelector('[data-a=pkbuy]');
    await look(p, '撲克入座');
    await p.click('[data-a=bamt][data-i="500"]');
    await p.click('[data-a=pkbuy]');
    await look(p, '撲克開始');
    const deal = (fn) =>
      p.evaluate((fn) => {
        const { pk, sec } = S.poker,
          step = (a, o = {}) => PokerRules.step(pk, { a, t: pk.t, ...o }, pk.turn || 1, { rnd: R, sec, now: Date.now() - 1e4 });
        if (pk.ph !== 'play') step('go');
        while (pk.ph === 'play' && pk.turn !== 1) step('call');
        new Function('pk', 'sec', 'step', fn)(pk, sec, step);
        pk.at = Date.now();
        draw();
        clearTimeout(PK.bot);
        PK.botT = pk.t;
      }, fn);
    await deal('');
    await look(p, '撲克輪到你');
    await p.click('.prs');
    await look(p, '撲克加注');
    await p.evaluate(() => ((PK.err = '慢了一步，局面已經變了'), draw()));
    await look(p, '撲克出錯');
    await deal("step('call')");
    await look(p, '撲克等人');
    await deal("step('raise', { v: 500 }); while (pk.ph === 'play') step('call')");
    await p.waitForSelector('.pks2 .pnm:not(:empty)');
    await look(p, '撲克開牌');
    await p.click('.ldk [data-a=pkadd], .card [data-a=pkadd]');
    await look(p, '撲克加本金');
    await p.click('[data-a=pkadd]');
    await p.evaluate(() => pkRankOpen());
    await look(p, '撲克牌型');
    await p.click('#pkr .go');
    // 誰是臥底：開始、輪到自己、投票、出局、輸贏
    await go(p, 'home');
    await p.click('[data-a=solo]');
    await p.click('#solo [data-v=spy]');
    await p.waitForSelector('[data-a=sygo]');
    await look(p, '臥底開始');
    await p.click('[data-a=sygo]');
    const put = (o) =>
      p.evaluate((o) => {
        clearTimeout(SY.bot);
        Object.assign(S.spy.sp, { t: S.spy.sp.t + 1 }, o);
        S.spy.said = { 2: '是甜的' };
        draw();
      }, o);
    await put({ q: [1, 3], out: [{ id: 4, spy: false }], live: [1, 2, 3] });
    await look(p, '臥底輪到你');
    await put({ ph: 'vote', q: [], did: [] });
    await p.click('[data-a=syopen]');
    await p.click('[data-a=sypick][data-i="3"]');
    await look(p, '臥底投票');
    const last = { v: { 1: 3, 2: 3, 3: 1 }, who: 3, tie: [] };
    await put({ ph: 'out', last, out: [{ id: 3, spy: true }] });
    await look(p, '臥底出局');
    for (const win of ['civ', 'spy']) {
      await put({ ph: 'end', last, res: { win, w: ['蛋撻', '葡撻'], s: [3] } });
      await look(p, '臥底結局' + win);
    }
    await go(p, 'tally');
    await look(p, '遊戲結算');
    for (const h of ['mahjong', 'settle', 'players', 'luck']) {
      await go(p, h);
      await look(p, '測試' + h);
    }
    await go(p, 'mahjong');
    await p.click('[data-a=mjat]');
    await p.click('.sl0');
    await look(p, '坐齊');
    await p.click('[data-a=mjdraw][data-i=bank]');
    await p.waitForSelector('.mjd');
    await p.evaluate(() => document.querySelector('.mjd').replaceWith(document.querySelector('.mjd').cloneNode(true)));
    await look(p, '抽莊大畫面');
    await p.evaluate(() => document.querySelector('.mjd').remove());
    await p.click('[data-a=mjend]');
    await look(p, '風位和連莊');
    await p.click('[data-a=to] >> nth=0');
    await p.click('[data-a=zm][data-i="1"]');
    await p.fill('#amt', '50');
    await look(p, '自摸');
    await p.click('#give');
    await p.click('[data-a=to] >> nth=0');
    await p.fill('#amt', '50');
    await p.click('#give');
    await look(p, '重複提示');
    await p.click('[data-a=mjat][data-i=open]');
    await look(p, '風位展開');
    await p.click('[data-a=mjat][data-i=fix]');
    await p.click('[data-a=mjopt] >> nth=0');
    await look(p, '更改風位');
    await p.click('[data-a=mjat]');
    await p.click('[data-a=mjat][data-i=open]');
    await p.click('[data-a=mjat][data-i=seat]');
    await p.click('.sl1');
    await look(p, '換位');
  };
  // 真房間
  const room = async () => {
    const {
      L: [A, B],
    } = await party(['阿晴', '阿樂', '阿康'], TALL);
    await look(A, '房間首頁');
    await A.click('[data-a=leave]');
    await look(A, '再按一次離開');
    await go(A, 'mahjong');
    await look(A, '麻將空白');
    await A.click('[data-a=mjat]');
    await A.click('.sl0');
    await A.waitForFunction(() => NET.room.mj && !pending().length);
    await look(A, '麻將選位');
    await A.locator('.who button', { hasText: '阿樂' }).click();
    await look(A, '麻將輸入');
    await A.fill('#amt', '120');
    await A.click('#give');
    await A.waitForFunction(() => NET.room.tx?.length || document.querySelector('.rd'));
    await look(A, '麻將紀錄');
    await go(A, 'settle');
    await look(A, '房間結算');
    await go(A, 'players');
    await A.click('[data-a=fp] >> nth=0');
    await look(A, '成員');
    for (const p of [A, B]) {
      await go(p, 'dice');
      await p.fill('#bamt', '500');
      await p.click('#bgo');
      await p.waitForSelector('.dock');
    }
    await look(A, '真人莊家未開枱');
    await look(B, '真人閒家未開枱');
    await A.click('[data-a=free]');
    await B.click('[data-a=put][data-i="big"]:not([disabled])');
    await look(A, '真人莊家');
    await look(B, '真人閒家');
    await A.click('[data-a=roll]');
    await thrown(B, '真人大畫面');
    await B.waitForSelector('[data-a=next]');
    await look(B, '真人結果');
    await go(A, 'home');
    for (const st of ['off', 'gone']) {
      await A.evaluate((x) => {
        NET.st = x;
        draw();
      }, st);
      await look(A, st === 'off' ? '斷線' : '房間過期');
    }
  };
  await Promise.all([outside(), intro(), solo(), room()]);
  console.log('量了', seen, '段字');
  for (const [k, o] of [...bad].sort((a, b) => a[1].k - b[1].k))
    console.log(o.k, k, [...o.at].slice(0, 5).join('、'), o.at.size > 5 ? `等 ${o.at.size} 處` : '');
  if (bad.size) throw new Error(`${bad.size} 段字看不清`);
});
