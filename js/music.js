// 背景音樂和聲音設定。音樂檔由 tools/bgm.py 產生，前後多錄了半秒，循環點在下面
// len 循環幾多秒，vol 是相對首頁的音量：遊戲裡要傾偈和聽音效，所以細聲好多
const BGM = {
  home: { url: 'audio/bgm.mp3', len: 64, vol: 1 },
  board: { url: 'audio/bgm-board.mp3', len: 96, vol: 0.6 },
  final: { url: 'audio/bgm-final.mp3', len: 40.32, vol: 0.75 },
  table: { url: 'audio/bgm-table.mp3', len: 61.44, vol: 0.6 },
  mahjong: { url: 'audio/bgm-mahjong.mp3', len: 86.4, vol: 0.4 },
};
const FROM = 0.25;
// 哪一頁播哪一首。沒有寫的頁（規則、成員）照播原本那首
const SONG_OF = {
  home: 'home',
  join: 'home',
  board: 'board',
  fish: 'table',
  dice: 'table',
  tally: 'table',
  liar: 'table',
  mahjong: 'mahjong',
  settle: 'mahjong',
};
const songNow = () => {
  const k = SONG_OF[cur()];
  return k === 'board' && onBoard() && S.board.ph !== 'over' && fin().on ? 'final' : k;
};
// 重要的音效響起時，音樂讓開幾多秒。行棋、籌碼等小聲音不理
const DUCK = {
  shake: 1.2,
  roll: 2,
  result: 1,
  lucky: 1.2,
  win: 1.5,
  lose: 1.3,
  turn: 1.4,
  jackpot: 2.6,
  cash: 1.2,
  build: 1.2,
  news: 1.4,
  jail: 1,
  gallop: 2.8,
  party: 2,
};
// S.bgm：true 開、false 關、null 未選。未選時，同一間房只有開房的人播，免得幾部手機一齊響
const bgmOn = () => S.bgm ?? (inRoom() ? NET.me === 1 : !(cur() === 'join' && S.jmode === 'join'));
const music = (() => {
  const files = {}, // 下載了的檔案。解碼後很佔記憶體，所以只留正在播的一首
    at = {}; // 每首播到第幾秒，停了再開由這裡繼續
  let key = 'home', // 應該播哪一首
    song = null, // 解碼後的音樂
    have = '', // song 是哪一首
    src = null,
    gain = null, // 開始和停止時淡入淡出
    low = null, // 音效響起時調低
    t0 = 0,
    touched = false, // 瀏覽器要使用者按過畫面才可以發聲
    wait = 0, // 下載失敗後，這個時間之前不再試
    loading = false;
  const want = () => !window.LB_ALONE && touched && !document.hidden && bgmOn();
  const stop = (s = 0.08) => {
    at[have] = ((at[have] || 0) + ac.currentTime - t0) % BGM[have].len;
    gain.gain.cancelScheduledValues(ac.currentTime);
    gain.gain.setTargetAtTime(0, ac.currentTime, s);
    src.stop(ac.currentTime + s * 5);
    src = gain = null;
  };
  async function sync() {
    key = songNow() || key;
    if (!want()) return src && stop();
    if (!audioOn()) return;
    if (src && have === key) return;
    if (src) stop(0.3); // 換歌：舊的慢慢收細
    if (loading) return;
    if (have !== key) {
      if (Date.now() < wait) return;
      const k = key;
      loading = true;
      song = null;
      have = '';
      try {
        if (!files[k]) {
          const r = await fetch(BGM[k].url);
          if (!r.ok) throw r.status;
          files[k] = await r.arrayBuffer();
        }
        song = await ac.decodeAudioData(files[k].slice(0));
        have = k;
      } catch {
        wait = Date.now() + 3e4;
      }
      loading = false;
      if (!song) return;
      return sync(); // 下載期間可能已經轉了頁
    }
    if (!low) {
      low = ac.createGain();
      low.connect(outOf('bgm'));
    }
    src = ac.createBufferSource();
    gain = ac.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(BGM[key].vol, ac.currentTime, 0.5);
    src.buffer = song;
    src.loop = true;
    src.loopStart = FROM;
    src.loopEnd = FROM + BGM[key].len;
    src.connect(gain).connect(low);
    t0 = ac.currentTime;
    src.start(0, FROM + (at[key] || 0));
  }
  // 音效 k 響起，音樂調到三成，之後慢慢回復
  const duck = (k) => {
    if (!src || !DUCK[k]) return;
    const g = low.gain,
      t = ac.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.3, t, 0.04);
    g.setTargetAtTime(1, t + DUCK[k], 0.35);
  };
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
  return {
    sync,
    duck,
    // level 音量條和朗讀，mix 是這一首的音量，low 是音效響起時的倍數
    state: () => ({
      on: !!src,
      key: have,
      len: song?.duration || 0,
      level: outs.bgm?.gain.value ?? 0,
      mix: gain?.gain.value ?? 0,
      low: low?.gain.value ?? 1,
    }),
  };
})();

/* ---------- 聲音設定 ---------- */
// 名稱、說明、是否開著、開或關
const SOUNDS = {
  bgm: ['背景音樂', '遊戲裡會自動調細。預設只由開房的手機播', bgmOn, (on) => (S.bgm = on)],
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
