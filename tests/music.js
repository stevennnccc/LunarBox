// 背景音樂：要按過畫面才播、朗讀時調低、離開畫面時停、房間內只有開房的人預設播、三種聲音分開開關
const ROOT = process.env.ROOT || 'http://127.0.0.1:8123';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] }),
    e = [];
  await Promise.all(
    [
      [360, 740, 'm', 'light'],
      [1440, 860, 'd', 'dark'],
    ].map(async ([width, height, t, colorScheme]) => {
      const p = await b.newPage({ viewport: { width, height }, colorScheme });
      p.on('pageerror', (x) => e.push(t + x.message));
      p.on('request', (r) => /bgm[^/]*\.mp3$/.test(r.url()) && asked.push(r.url().split('/').pop()));
      const asked = [];
      const on = () => p.evaluate(() => music.state().on),
        is = (v, m) => p.waitForFunction((v) => music.state().on === v, v, { timeout: 8000 }).catch(() => e.push(`${t} ${m}`));
      await p.goto(ROOT + '/index.html');
      await p.evaluate(() => {
        for (const k in INTRO) S.seen[k] = 1;
        keep();
      });
      await p.reload();
      await p.waitForTimeout(500);
      if ((await on()) || asked.length) e.push(t + ' 未按畫面就播或下載');
      await p.click('h1');
      await is(true, '按過畫面後沒有音樂');
      const len = await p.evaluate(() => music.state().len);
      if (len < 64.5) e.push(`${t} 音樂只有 ${len} 秒，不夠循環`);
      await p.waitForFunction(() => music.state().level > 0.05);
      const base = await p.evaluate(() => music.state().level);
      if (base > 0.12) e.push(`${t} 音樂預設太大聲 ${base}`);
      if (String(asked) !== 'bgm.mp3') e.push(`${t} 首頁下載了不需要的音樂 ${asked}`);
      // 有聲音的證明：錄下輸出的音量。每一首都試，並量度大細
      const all = await p.evaluate(async () => {
        const one = async (B) => {
          const o = new OfflineAudioContext(1, 44100 * 2, 44100),
            s = o.createBufferSource();
          s.buffer = await o.decodeAudioData(await (await fetch(B.url)).arrayBuffer());
          s.loop = true;
          s.loopStart = FROM;
          s.loopEnd = FROM + B.len;
          s.connect(o.destination);
          s.start(0, FROM + B.len - 1); // 跨過循環點
          const d = (await o.startRendering()).getChannelData(0),
            rms = (i) => Math.sqrt(d.slice(i, i + 4410).reduce((a, x) => a + x * x, 0) / 4410);
          return [Math.min(...Array.from({ length: 20 }, (_, i) => rms(i * 4410))), s.buffer.duration - B.len];
        };
        const o = {};
        for (const k in BGM) o[k] = await one(BGM[k]);
        return o;
      });
      for (const [k, [loud, more]] of Object.entries(all)) {
        if (loud < 0.01) e.push(`${t} ${k} 循環點附近有靜音 ${loud}`);
        if (more < 0.9 || more > 1.2) e.push(`${t} ${k} 循環長度和檔案不符 ${more}`);
      }
      // 每個遊戲有自己的音樂，而且比首頁細聲
      const plays = (k, m = '') =>
        p
          .waitForFunction((k) => music.state().on && music.state().key === k && Math.abs(music.state().mix - BGM[k].vol) < 0.03, k, {
            timeout: 9000,
          })
          .catch(async () => e.push(`${t} ${m}沒有轉到 ${k}：${JSON.stringify(await p.evaluate(() => [music.state(), cur()]))}`));
      for (const [h, k] of [
        ['fish', 'table'],
        ['dice', 'table'],
        ['mahjong', 'mahjong'],
        ['rules', 'mahjong'],
        ['home', 'home'],
        ['board', 'board'],
      ]) {
        await p.evaluate((h) => (location.hash = h), h);
        await plays(k, h + ' ');
      }
      if (await p.evaluate(() => Object.entries(BGM).some(([k, x]) => k !== 'home' && x.vol > 0.8))) e.push(t + ' 遊戲的音樂沒有細聲');
      // 重要音效響起時再細一點，之後回復
      await p.evaluate(() => snd('win'));
      await p.waitForFunction(() => music.state().low < 0.45, null, { timeout: 3000 }).catch(() => e.push(t + ' 音效響起時沒有調低'));
      await p.waitForFunction(() => music.state().low > 0.95, null, { timeout: 8000 }).catch(() => e.push(t + ' 音效之後沒有回復'));
      await p.evaluate(() => snd('step'));
      if (await p.evaluate(() => music.state().low < 0.9)) e.push(t + ' 行棋的小聲音也調低了音樂');
      // 行大運去到最後幾輪換音樂，完場或者離開就換回
      await p.evaluate(() => {
        document.querySelector('[data-a=bstart]').click();
        S.board.ph = 'roll';
        S.board.fx = '';
        draw();
      });
      await plays('board', '開局後 ');
      await p.evaluate(() => {
        S.board.round = S.board.max;
        draw();
      });
      await plays('final', '最後一輪 ');
      await p.evaluate(() => {
        S.board.ph = 'over';
        draw();
      });
      await plays('board', '完場後 ');
      await p.evaluate(() => (S.board = null));
      await p.evaluate(() => (location.hash = 'home'));
      await plays('home');
      // 朗讀時調低，停了回復
      await p.evaluate(() => (location.hash = 'board'));
      await p.click('[data-a=intro]');
      await p
        .waitForFunction(() => voice.on && music.state().level < 0.03, null, { timeout: 8000 })
        .catch(() => e.push(t + ' 朗讀時沒有調低'));
      await p.click('#intro [data-v=x]');
      await p
        .waitForFunction(() => !voice.on && music.state().level > 0.08, null, { timeout: 8000 })
        .catch(() => e.push(t + ' 朗讀後沒有回復'));
      // 離開畫面
      const hide = (v) =>
        p.evaluate((v) => {
          Object.defineProperty(document, 'hidden', { value: v, configurable: true });
          document.dispatchEvent(new Event('visibilitychange'));
        }, v);
      await hide(true);
      await is(false, '離開畫面仍然播');
      await hide(false);
      await is(true, '回來沒有繼續');
      // 設定：每種聲音各自開關，並會記住
      for (const h of ['home', 'mahjong', 'fish', 'board']) {
        await p.evaluate((h) => (location.hash = h), h);
        await p.waitForTimeout(150);
        const w = await p.evaluate(() => {
          const r = [...document.querySelectorAll('header h1, header a, header button')].map((x) => x.getBoundingClientRect());
          return [
            document.documentElement.scrollWidth - innerWidth,
            r.some((x, i) =>
              r.some((y, j) => j > i && x.right > y.left + 1 && y.right > x.left + 1 && x.bottom > y.top + 1 && y.bottom > x.top + 1),
            ),
          ];
        });
        if (w[0] > 0 || w[1]) e.push(`${t} ${h} 頂部按鈕重疊或太闊 ${w}`);
        await p.screenshot({ path: `mu_${t}_${h}.png` });
      }
      await p.click('[data-a=sound]');
      await p.screenshot({ path: `mu_${t}_set.png` });
      await p.click('#snds [data-v=bgm]');
      await is(false, '關了音樂仍然播');
      const st = await p.evaluate(() => [S.bgm, S.mute, S.say]);
      if (String(st) !== 'false,false,true') e.push(`${t} 開關互相影響 ${st}`);
      // 音量條：即時生效，關了的時候拉一下就會打開，並會記住
      const drag = (k, v) =>
        p.locator(`.snc[data-k=${k}] input`).evaluate((x, v) => {
          x.value = v;
          x.dispatchEvent(new Event('input', { bubbles: true }));
          x.dispatchEvent(new Event('change', { bubbles: true }));
        }, v);
      await drag('bgm', 100);
      await is(true, '拉音量條沒有打開音樂');
      await p.waitForFunction(() => music.state().level > 0.38, null, { timeout: 5000 }).catch(() => e.push(t + ' 音量條沒有調大音樂'));
      await drag('sfx', 20);
      await drag('say', 40);
      await p
        .waitForFunction(() => voice.on && voice.id === 'test', null, { timeout: 5000 })
        .catch(() => e.push(t + ' 調朗讀音量時沒有試聽'));
      await p.waitForFunction(() => outs.sfx.gain.value < 0.1, null, { timeout: 5000 }).catch(() => {});
      const vol = await p.evaluate(() => [
        JSON.parse(localStorage.getItem('lunarbox-proto-1')).vol,
        outs.sfx.gain.value,
        outs.say.gain.value,
      ]);
      if (JSON.stringify(vol[0]) !== '{"bgm":100,"sfx":20,"say":40}' || vol[1] > 0.3 || vol[2] > 0.5)
        e.push(`${t} 音量不對 ${JSON.stringify(vol)}`);
      await p.screenshot({ path: `mu_${t}_vol.png` });
      await p.click('#snds [data-v=bgm]');
      await p.click('#snds [data-v=x]');
      await p.reload();
      await p.click('h1');
      await p.waitForTimeout(400);
      if (await on()) e.push(t + ' 重新整理後忘記已關');
      // 預設：開房的人播，加入的人和掃碼的人不播
      const def = await p.evaluate(() => {
        S.bgm = null;
        const o = { ...NET };
        Object.assign(NET, { code: '123456', room: { people: [] } });
        const r = [1, 2].map((me) => ((NET.me = me), bgmOn()));
        Object.assign(NET, o);
        S.jmode = 'join';
        location.hash = 'join';
        return [...r, bgmOn()];
      });
      if (String(def) !== 'true,false,false') e.push(`${t} 預設不對 ${def}`);
    }),
  );
  console.log('errs', e);
  await b.close();
})();
