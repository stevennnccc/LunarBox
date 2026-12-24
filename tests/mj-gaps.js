// 麻雀開枱和結算：每個狀態的上下距離要一致，按鈕不可以有雙層邊，英文名和中文之間要有空位
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, bad) => {
      console.log((bad.length ? 'FAIL ' : 'ok   ') + n, bad.join('；'));
      if (bad.length) errs.push(n);
    };
  await Promise.all(
    [
      [402, 714],
      [360, 640],
      [1440, 860],
    ].map(async ([width, height]) => {
      const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
      await p.goto(process.env.ROOT + '/index.html#mahjong');
      await p.waitForSelector('.mjw');
      const look = async (name, js) => {
        await p.evaluate(js);
        await p.waitForTimeout(100);
        const bad = await p.evaluate(() => {
          const L = [],
            box = (e) => e.getBoundingClientRect(),
            near = (a, b) => Math.abs(a - b) <= 1;
          for (const c of document.querySelectorAll('.mjw, .led')) {
            const K = [...c.children].filter((x) => x.offsetHeight);
            K.slice(1).forEach((x, i) => {
              const gap = box(x).top - box(K[i]).bottom,
                want = x.tagName === 'H3' ? 18 : K[i].tagName === 'H3' ? 8 : 12;
              if (!near(gap, want)) L.push(`「${x.textContent.trim().slice(0, 8)}」上面 ${gap.toFixed(1)}，應該 ${want}`);
            });
            const top = box(K[0]).top - box(c).top,
              end = box(c).bottom - box(K.at(-1)).bottom;
            if (!near(top, end)) L.push(`框頂 ${top}、框底 ${end}`);
            for (const g of c.querySelectorAll('.go'))
              if (parseFloat(getComputedStyle(g).borderTopWidth)) L.push(`「${g.textContent}」有兩層邊`);
          }
          // 名字前後
          const t = app.innerText.match(/(Test|Amy)[\u4e00-\u9fff]|[\u4e00-\u9fff](Test|Amy)/g);
          if (t) L.push(...t);
          // 結算：每個人的數字分開，不可以擠在一起
          const T = [...document.querySelectorAll('.tot > div')].map(box);
          T.slice(1).forEach((r, i) => near(r.top, T[i].top) && r.left - T[i].right < 7.5 && L.push('總輸贏太擠'));
          if (T.length && getComputedStyle(document.querySelector('.tot')).display !== 'grid') L.push('總輸贏沒有分欄');
          if (document.documentElement.scrollWidth > innerWidth) L.push('要左右滑');
          return L;
        });
        is(`${width} ${name}`, bad);
      };
      const mj = (o) => `S.mj = MjRules.step(S.mj, { h: S.mj.h, id: 9, ...${JSON.stringify(o)} }, () => 1, R, Date.now(), S.tx).mj;draw()`;
      const at = (i) => `action('mjat')({ i: '${i}' });draw()`;
      await look('未開始', "S.names[0] = 'Test';S.names[1] = 'Amy';draw()");
      await look('選位', at('seat'));
      await look('坐齊', "action('mjsit')({ i: '0' });draw()");
      await look('選了人', "action('mjsel')({ i: '1' });draw()");
      await look('收起', `MJ.sel = null;MJ.at = '';${mj({ a: 'start', how: 'pick', d: 0 })}`);
      for (let i = 0; i < 2; i++) await p.evaluate(mj({ a: 'end', w: 0 }));
      await look('收起，有連莊連胡', 'draw()');
      await look('展開，有連莊連胡', at('open'));
      await p.screenshot({ path: `mj_gaps_${width}.png` });
      await look('換位', at('seat'));
      await look('重新抽莊', "action('mjown')({});draw()");
      await look('更改', at('fix'));
      await look('自己點贏家', `action('mjopt')({ i: 'auto' });${at('open')}`);
      await look('出銃', `action('mjopt')({ i: 'auto' });${at('')};document.querySelector('[data-a=to]').click()`);
      await look('自摸', "document.querySelector('[data-a=zm][data-i=\"1\"]').click();document.querySelector('[data-a=amt]').click()");
      await look('各人金額不同', "document.querySelector('[data-a=vary]').click()");
      await look('記下', "document.querySelector('#give').click()");
      await look(
        '重複自摸',
        "document.querySelector('[data-a=to]').click();document.querySelector('[data-a=zm][data-i=\"1\"]').click();document.querySelector('[data-a=amt]').click();document.querySelector('#give').click()",
      );
      await look('結算', "location.hash = 'settle'");
      await p.screenshot({ path: `mj_gaps_settle_${width}.png` });
    }),
  );
  await b.close();
  console.log('errs', errs);
  if (errs.length) process.exit(1);
})();
