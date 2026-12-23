// 背景音樂和聲音設定。音樂檔由 tools/bgm.py 產生，前後多錄了半秒，循環點在下面
const BGM = { url: 'audio/bgm.mp3', from: 0.25, len: 64, vol: 0.24, low: 0.06 };
// S.bgm：true 開、false 關、null 未選。未選時，同一間房只有開房的人播，免得幾部手機一齊響
const bgmOn = () => S.bgm ?? (inRoom() ? NET.me === 1 : !(cur() === 'join' && S.jmode === 'join'));
const music = (() => {
  let song = null, // 解碼後的音樂
    src = null,
    gain = null,
    at = 0, // 播到第幾秒，停了再開由這裡繼續
    t0 = 0,
    touched = false, // 瀏覽器要使用者按過畫面才可以發聲
    wait = 0, // 下載失敗後，這個時間之前不再試
    busyL = false,
    talk = false; // 正在讀介紹
  const want = () => !window.LB_ALONE && touched && !document.hidden && bgmOn();
  const level = (s) => {
    if (!gain) return;
    gain.gain.cancelScheduledValues(ac.currentTime);
    gain.gain.setTargetAtTime(talk ? BGM.low : BGM.vol, ac.currentTime, s);
  };
  const stop = () => {
    at = (at + ac.currentTime - t0) % BGM.len;
    gain.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    src.stop(ac.currentTime + 0.4);
    src = gain = null;
  };
  async function sync() {
    if (!want()) return src && stop();
    if (!audioOn()) return;
    if (src || busyL) return;
    if (!song) {
      if (Date.now() < wait) return;
      busyL = true;
      try {
        const r = await fetch(BGM.url);
        if (!r.ok) throw r.status;
        song = await ac.decodeAudioData(await r.arrayBuffer());
      } catch {
        wait = Date.now() + 3e4;
      }
      busyL = false;
      if (!song || !want()) return;
    }
    src = ac.createBufferSource();
    gain = ac.createGain();
    gain.gain.value = 0;
    src.buffer = song;
    src.loop = true;
    src.loopStart = BGM.from;
    src.loopEnd = BGM.from + BGM.len;
    src.connect(gain).connect(ac.destination);
    t0 = ac.currentTime;
    src.start(0, BGM.from + at);
    level(0.5);
  }
  for (const k of ['pointerup', 'touchend', 'keydown', 'click'])
    addEventListener(
      k,
      () => {
        touched = true;
        sync();
      },
      true,
    );
  document.addEventListener('visibilitychange', sync);
  addEventListener('hashchange', sync);
  for (const k of ['play', 'pause', 'ended'])
    voice?.addEventListener(k, () => {
      talk = k === 'play';
      level(talk ? 0.12 : 0.6);
    });
  return { sync, state: () => ({ on: !!src, talk, level: gain?.gain.value ?? 0, len: song?.duration || 0 }) };
})();

/* ---------- 聲音設定 ---------- */
const SOUNDS = [
  ['bgm', '背景音樂', '預設只由開房的手機播', bgmOn, () => (S.bgm = !bgmOn())],
  ['sfx', '音效', '擲骰、派彩、起樓', () => !S.mute, () => (S.mute = !S.mute)],
  ['say', '粵語朗讀', '第一次打開遊戲時讀玩法', () => S.say, () => (S.say = !S.say)],
];
const soundB = () =>
  `<button class="ghost mt" data-a="sound">${SOUNDS.some(([k, , , on]) => on() && !(window.LB_ALONE && k !== 'sfx')) ? '聲音' : '聲音：關'}</button>`;
function soundOpen() {
  if (document.querySelector('dialog')) return;
  clearTimeout(tm);
  const e = document.createElement('dialog');
  e.id = 'snds';
  e.className = 'pop';
  e.setAttribute('aria-label', '聲音');
  const show = () =>
    (e.innerHTML = `<h2>聲音</h2>${SOUNDS.filter(([k]) => !window.LB_ALONE || k === 'sfx')
      .map(
        ([k, n, d, on]) =>
          `<button class="snr" role="switch" aria-checked="${on()}" data-v="${k}"><span class="x"><b>${n}</b><small>${d}</small></span><i>${on() ? '開' : '關'}</i></button>`,
      )
      .join('')}<button class="go" data-v="x">完成</button>`);
  e.addEventListener('click', (v) => {
    const k = v.target.closest('[data-v]')?.dataset.v;
    if (v.target === e || k === 'x') return e.close();
    const s = SOUNDS.find((x) => x[0] === k);
    if (!s) return;
    s[4]();
    keep();
    music.sync();
    if (k === 'sfx' && !S.mute) snd('coin');
    show();
    e.querySelector(`[data-v="${k}"]`).focus();
  });
  e.addEventListener('close', () => {
    e.remove();
    if (!anim && !busy) draw();
  });
  show();
  document.body.append(e);
  e.showModal();
}
addEventListener('hashchange', () => document.getElementById('snds')?.close());
