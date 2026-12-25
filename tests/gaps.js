// 文字有沒有被蓋住、擠在一起或者換了樣子。每一項都是真的出過問題的地方
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
(async () => {
  const b = await chromium.launch(),
    errs = [],
    is = (n, ok, x = '') => {
      console.log((ok ? 'ok   ' : 'FAIL ') + n, ok ? '' : x);
      if (!ok) errs.push(n);
    };
  const css = fs.readFileSync(path.join(__dirname, '../css/style.css'), 'utf8');

  // iPhone 的 Safari 只會為夠厚的實色元素把狀態列填色，10px 或以下會被忽略。Chromium 模擬不到，所以檢查寫法
  const thick = +css.match(/@supports \(-webkit-touch-callout: none\)[^@]*--sbar: max\((\d+)px/)?.[1];
  is('iPhone 頂部的底色夠厚', thick >= 12, thick);
  is('頂部的底色不可以忽略點按', !/#sbar \{[^}]*pointer-events: none/.test(css));

  await Promise.all(
    [320, 360, 402].map(async (width) => {
      const p = await b.newPage({ viewport: { width, height: 714 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }),
        go = async (h, sel) => {
          await p.evaluate((h) => (location.hash = h), h);
          await p.waitForSelector(sel);
        },
        gap = (q, r) =>
          p.evaluate(
            ([q, r]) => document.querySelector(r).getBoundingClientRect().top - document.querySelector(q).getBoundingClientRect().bottom,
            [q, r],
          );
      p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(process.env.ROOT + '/index.html');

      // 介紹：上面一行按鈕不可以被貼底那一行的底色蓋住（底色向外多 16px）
      await p.waitForSelector('#intro .ivo');
      // 矮的手機要滑，滑到最底再量
      await p.evaluate(() => intro.scrollTo(0, 9999));
      const g = await gap('#intro .ivo', '#intro > .row:last-child');
      is(`${width} 介紹的兩行按鈕有隔開`, g >= 16, g);
      await p.evaluate(() => {
        localStorage.setItem('lunarbox-nointro', '1');
        intro.close();
      });

      // 頁名和右邊的按鈕
      // 再把字放大到 140%（模擬手機或 WeChat 調大字），頁名一樣不可以被蓋住
      for (const big of [100, 140]) {
        const tag = await p.addStyleTag({ content: `html{-webkit-text-size-adjust:${big}%}` });
        for (const h of ['board', 'mahjong', 'fish', 'dice', 'liar', 'spy', 'poker']) {
          await go(h, 'header h1');
          const bad = await p.evaluate(() => {
            const h = document.querySelector('header h1'),
              r = document.createRange();
            r.selectNodeContents(h);
            const t = r.getBoundingClientRect();
            return [...h.parentElement.children]
              .filter((e) => e !== h && e.offsetWidth)
              .map((e) => e.getBoundingClientRect())
              .find((e) => e.left < t.right + 3 && e.right > t.left - 3 && e.top < t.bottom && e.bottom > t.top);
          });
          is(`${width} 字${big}% ${h} 頁名沒有疊住按鈕`, !bad, JSON.stringify(bad));
        }
        if (big > 100) {
          // 行大運：玩家卡的現金和下面的按鈕都要看得齊
          await go('board', '[data-a=bstart]');
          await p.click('[data-a=bstart]');
          await p.waitForSelector('.ply .cs .num');
          const cut = await p.evaluate(() =>
            [...document.querySelectorAll('.ply .cs .num, .acts > button')]
              .filter((e) => {
                const b = e.closest('button'),
                  r = document.createRange();
                r.selectNodeContents(e);
                const t = r.getBoundingClientRect(),
                  o = b.getBoundingClientRect();
                return t.left < o.left - 1 || t.right > o.right + 1 || t.top < o.top - 1 || t.bottom > o.bottom + 1;
              })
              .map((e) => e.textContent),
          );
          is(`${width} 字${big}% 行大運的現金和按鈕沒有被切`, !cut.length, cut.join());
          await p.evaluate(() => {
            S.board = null;
            draw();
          });
        }
        await tag.evaluate((e) => e.remove());
      }

      // 行大運：等人的字不可以變成麻將牌的樣子；「輪到你」要一行；起樓數目不蓋住字
      await go('board', '[data-a=bstart]');
      await p.click('[data-a=bstart]');
      await p.waitForSelector('.sq');
      const s = await p.evaluate(() => {
        app.insertAdjacentHTML('beforeend', '<div class="crd" id="zz"><small class="wt">等阿明按「開始擲骰」</small></div>');
        const e = document.querySelector('#zz .wt'),
          r = e.getBoundingClientRect(),
          k = { h: r.height, w: r.width, over: e.scrollWidth - e.clientWidth, f: getComputedStyle(e).fontSize };
        zz.remove();
        return k;
      });
      is(`${width} 等人的字是一行`, s.h < 50 && s.w > 100 && s.over <= 0, JSON.stringify(s));
      const t = await p.evaluate(() => {
        Object.assign(S.board, { ph: 'roll', turn: 0 });
        draw();
        const L = [];
        for (const k of ['turn', 'bet']) {
          myT = k;
          turnShow();
          const e = document.querySelector('#myturn b'),
            r = document.createRange();
          r.selectNodeContents(e);
          L.push(new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size, myturn.scrollWidth - myturn.clientWidth);
          myturn.remove();
        }
        return L;
      });
      is(`${width} 輪到你、大家落注是一行，沒有超出`, t.join() === '1,0,1,0', t.join());

      // 卡片很長，伸到地圖下面時，通知要放在卡片下面，不蓋住卡片的按鈕
      const c = await p.evaluate(() => {
        const box = document.querySelector('.cbox'),
          h = document.querySelector('.ubar .toast').getBoundingClientRect().top - box.getBoundingClientRect().top + 14;
        box.insertAdjacentHTML('beforeend', `<div class="crd" id="zz" style="top:0;height:${h}px;max-height:none;transform:none"></div>`);
        document.querySelector('.dockb').remove();
        myT = 'turn';
        turnShow();
        const d = myturn.getBoundingClientRect().top - zz.getBoundingClientRect().bottom;
        myturn.remove();
        zz.remove();
        return d;
      });
      is(`${width} 通知不蓋住長卡片`, c >= 4, c);

      // 房號和銀碼要用一般黑體，花字的 7 像 1
      const font = await p.evaluate(() => {
        app.insertAdjacentHTML(
          'beforeend',
          '<div id="zz"><b class="d code">717</b><div class="pay"><b class="d">717</b></div><div class="crd"><b class="d">永利</b></div></div>',
        );
        const L = [...document.querySelectorAll('#zz .d')].map((e) => getComputedStyle(e).fontFamily);
        zz.remove();
        return L;
      });
      is(`${width} 房號、銀碼、卡片標題不用花字`, !font.some((f) => f.includes('Lubrifont')), font);
      await p.close();
    }),
  );

  // 電腦版
  for (const [width, height] of [
    [1440, 860],
    [1024, 700],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' }),
      go = async (h, sel) => {
        await p.evaluate((h) => (location.hash = h), h);
        await p.waitForSelector(sel);
      };
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => localStorage.setItem('lunarbox-nointro', '1'));
    await p.goto(process.env.ROOT + '/index.html');

    // 右邊很長時，首頁的轉盤仍然整個在畫面內
    await p.waitForSelector('.pg-home > .box');
    const box = await p.evaluate(() => {
      app.insertAdjacentHTML('beforeend', '<div style="height:1500px"></div>');
      const r = document.querySelector('.pg-home > .box').getBoundingClientRect();
      return [r.top >= 0, r.bottom <= innerHeight];
    });
    is(`${width} 首頁轉盤整個在畫面內`, box.every(Boolean), box);

    // 六個人：生肖不蓋住名字和金額
    await go('board', '[data-a=bstart]');
    await p.click('[data-a=bstart]');
    await p.waitForSelector('.sq');
    const zoo = await p.evaluate(() => {
      const P = document.querySelector('.ply'),
        text = (e) => {
          const r = document.createRange();
          r.selectNodeContents(e);
          return r.getBoundingClientRect();
        };
      P.classList.add('many');
      P.append(...[0, 1].map((i) => P.children[i].cloneNode(true)));
      return [...P.children].filter((c) => {
        const z = c.querySelector('.zc')?.getBoundingClientRect();
        return (
          z &&
          [...c.querySelectorAll('.zn > span, .wl b, .cs small')].some((e) => {
            const t = e.matches('.zn > span') ? e.getBoundingClientRect() : text(e);
            return t.right > z.left + 1 && t.left < z.right - 1 && t.bottom > z.top + 3 && t.top < z.bottom - 3;
          })
        );
      }).length;
    });
    is(`${width} 六個人時生肖沒有蓋住字`, zoo === 0, zoo);

    // 注碼標籤之間、和自己的注之間有空位
    await go('fish', '.bets, #bgo');
    if (await p.locator('#bgo').count()) {
      await p.click('[data-a=bamt] >> nth=0');
      await p.click('#bgo');
    }
    await p.waitForSelector('.bets button');
    const dots = await p.evaluate(() => {
      const e = document.querySelector('.bets button');
      e.insertAdjacentHTML('beforeend', '<span class="mine">我 20</span><span class="dots"><i>康 10</i><i>美 10</i></span>');
      const [m, a, z] = ['.mine', '.dots i', '.dots i + i'].map((q) => e.querySelector(q).getBoundingClientRect());
      return [a.top - m.bottom, z.left - a.right];
    });
    is(`${width} 注碼標籤有隔開`, dots[0] >= 4 && dots[1] >= 4, dots);
    await p.close();
  }
  await b.close();
  console.log('errs', errs);
  if (errs.length) process.exit(1);
})();
