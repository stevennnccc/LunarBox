// 背景音樂和聲音設定。音樂檔由 tools/bgm.py 產生，前後多錄了半秒，循環點在下面
const BGM = { url: 'audio/bgm.mp3', from: 0.25, len: 64 };
// S.bgm：true 開、false 關、null 未選。未選時，同一間房只有開房的人播，免得幾部手機一齊響
const bgmOn = () => S.bgm ?? (inRoom() ? NET.me === 1 : !(cur() === 'join' && S.jmode === 'join'));
const music = (() => {
  let song = null, // 解碼後的音樂
    src = null,
    gain = null, // 開始和停止時淡入淡出
    at = 0, // 播到第幾秒，停了再開由這裡繼續
    t0 = 0,
    touched = false, // 瀏覽器要使用者按過畫面才可以發聲
    wait = 0, // 下載失敗後，這個時間之前不再試
    loading = false;
  const want = () => !window.LB_ALONE && touched && !document.hidden && bgmOn();
  const stop = () => {
    at = (at + ac.currentTime - t0) % BGM.len;
    gain.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    src.stop(ac.currentTime + 0.4);
    src = gain = null;
  };
  async function sync() {
    if (!want()) return src && stop();
    if (!audioOn()) return;
    if (src || loading) return;
    if (!song) {
      if (Date.now() < wait) return;
      loading = true;
      try {
        const r = await fetch(BGM.url);
        if (!r.ok) throw r.status;
        song = await ac.decodeAudioData(await r.arrayBuffer());
      } catch {
        wait = Date.now() + 3e4;
      }
      loading = false;
      if (!song || !want()) return;
    }
    src = ac.createBufferSource();
    gain = ac.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ac.currentTime, 0.5);
    src.buffer = song;
    src.loop = true;
    src.loopStart = BGM.from;
    src.loopEnd = BGM.from + BGM.len;
    src.connect(gain).connect(outOf('bgm'));
    t0 = ac.currentTime;
    src.start(0, BGM.from + at);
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
  return { sync, state: () => ({ on: !!src, len: song?.duration || 0, level: outs.bgm?.gain.value ?? 0 }) };
})();

/* ---------- 聲音設定 ---------- */
// 名稱、說明、是否開著、開或關
const SOUNDS = {
  bgm: ['背景音樂', '預設只由開房的手機播', bgmOn, (on) => (S.bgm = on)],
  sfx: ['音效', '擲骰、派彩、起樓', () => !S.mute, (on) => (S.mute = !on)],
  say: ['粵語朗讀', '第一次打開遊戲時讀玩法', () => S.say, (on) => (S.say = on)],
};
const soundKeys = () => (window.LB_ALONE ? ['sfx'] : Object.keys(SOUNDS));
const soundB = () => `<button class="ghost mt" data-a="sound">${soundKeys().some((k) => SOUNDS[k][2]()) ? '聲音' : '聲音：關'}</button>`;
function soundOpen() {
  if (document.querySelector('dialog')) return;
  clearTimeout(tm);
  const e = document.createElement('dialog');
  e.id = 'snds';
  e.className = 'pop';
  e.setAttribute('aria-label', '聲音');
  e.innerHTML = `<h2>聲音</h2>${soundKeys()
    .map(
      (k) =>
        `<section class="snc" data-k="${k}"><button class="snr" role="switch" data-v="${k}"><span class="x"><b>${SOUNDS[k][0]}</b><small>${SOUNDS[k][1]}</small></span><i></i></button><label class="snv"><span>細聲</span><input type="range" min="5" max="100" step="5" value="${S.vol[k]}" aria-label="${SOUNDS[k][0]}音量"><span>大聲</span></label></section>`,
    )
    .join('')}<button class="go" data-v="x">完成</button>`;
  // 只改文字，不重畫，否則拖到一半的音量條會脫手
  const paint = () => {
    for (const c of e.querySelectorAll('.snc')) {
      const on = SOUNDS[c.dataset.k][2]();
      c.classList.toggle('off', !on);
      c.querySelector('.snr').setAttribute('aria-checked', on);
      c.querySelector('i').textContent = on ? '開' : '關';
    }
  };
  // 試聽：讓人知道現時有多大聲
  const taste = (k) => {
    if (k === 'sfx') snd('lucky');
    if (k === 'say') voice.play('test');
  };
  const turn = (k, on) => {
    SOUNDS[k][3](on);
    if (k === 'say' && !on) voice.stop();
    keep();
    music.sync();
    paint();
  };
  e.addEventListener('click', (v) => {
    const k = v.target.closest('[data-v]')?.dataset.v;
    if (v.target === e || k === 'x') return e.close();
    if (!SOUNDS[k]) return;
    turn(k, !SOUNDS[k][2]());
    if (SOUNDS[k][2]()) taste(k);
  });
  e.addEventListener('input', (v) => {
    const k = v.target.closest('.snc').dataset.k;
    S.vol = { ...S.vol, [k]: +v.target.value };
    if (!SOUNDS[k][2]()) turn(k, true); // 關了的時候拉音量條，就是想開
    volSet(k, k === 'bgm' && voice.on ? LOW : 1);
  });
  e.addEventListener('change', (v) => {
    keep();
    taste(v.target.closest('.snc').dataset.k);
  });
  e.addEventListener('close', () => {
    voice.stop();
    e.remove();
    if (!anim && !busy) draw();
  });
  paint();
  document.body.append(e);
  e.showModal();
}
addEventListener('hashchange', () => document.getElementById('snds')?.close());
