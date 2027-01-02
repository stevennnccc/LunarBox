// 背景音樂和聲音設定。音樂檔由 tools/bgm.py 產生，前後多錄了半秒，循環點在下面
// len 循環幾多秒，vol 是相對首頁的音量：遊戲裡要傾偈和聽音效，所以細聲一點，但不可以細到似壞了
const BGM = {
  home: { url: 'audio/bgm.mp3', len: 64, vol: 1 },
  board: { url: 'audio/bgm-board.mp3', len: 96, vol: 0.8 },
  final: { url: 'audio/bgm-final.mp3', len: 40.32, vol: 0.9 },
  table: { url: 'audio/bgm-table.mp3', len: 61.44, vol: 0.8 },
  mahjong: { url: 'audio/bgm-mahjong.mp3', len: 86.4, vol: 0.6 },
};
const FROM = 0.25;
// 真正開始玩才換音樂。開房、入座、選輪數和等人的時候，照播首頁那首，轉頁才不會突然變
const seatedIn = () => (inRoom() ? NET.me in (NET.room.tb?.buy || {}) && Object.keys(NET.room.tb.buy).length > 1 : S.buy[0] != null);
const PLAYING = {
  board: () => onBoard() && S.board.ph !== 'pick' && (S.board.ph !== 'over' && fin().on ? 'final' : 'board'),
  fish: () => seatedIn() && 'table',
  dice: () => seatedIn() && 'table',
  liar: () => (inRoom() ? NET.room.lr : S.liar?.lr)?.n > 0 && 'table',
  // 要聽人講話，所以用最細聲那首
  spy: () => (inRoom() ? NET.room.sp : S.spy?.sp)?.n > 0 && 'mahjong',
  poker: () => (inRoom() ? NET.room.pk : S.poker?.pk)?.n > 0 && 'table',
  mahjong: () =>
    (S.mjm === 'play'
      ? ['play', 'claim'].includes((inRoom() ? NET.room.mp : S.mjplay?.mp)?.ph)
      : inRoom()
        ? NET.room.tx.some((x) => !x.x) || NET.room.mj?.on
        : S.tx.length || S.mj?.on) && 'mahjong',
};
// 沒有寫的頁（規則、成員、結算）照播原本那首，回傳空白
const songNow = () => {
  const h = cur();
  if (h === 'home' || h === 'join') return 'home';
  if (!PLAYING[h]) return '';
  return ((!NET.on || NET.test || inRoom()) && PLAYING[h]()) || 'home';
};
// 重要的音效響起時，音樂讓開幾多秒。行棋、籌碼等小聲音不理
const DUCK = {
  shake: 1.2,
  slam: 1.2,
  call: 1.8, // 大話骰讀出叫數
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
  mjCall: 1,
  mjClaim: 0.9,
  mjWin: 1.8,
};
// S.bgm：true 開、false 關、null 未選。未選時所有玩家（包括房主、非房主成員及加入頁）預設開啟，可隨時各自關閉
const bgmOn = () => S.bgm ?? true;
const music = (() => {
  const files = {}, // 下載了的檔案
    songs = new Map(), // 解碼後很佔記憶體，所以只留最近兩首
    at = {}; // 每首播到第幾秒，之後由這裡繼續
  let key = 'home', // 應該播哪一首
    now = null, // 正在播的 { key, src, gain, t0, from, end }
    old = null, // 正在漸弱的上一首，最多一首
    low = null, // 音效響起時調低
    due = 0, // 換歌前等一等，快速轉頁時不會逐首換
    touched = false, // 瀏覽器要使用者按過畫面才可以發聲
    wait = 0, // 下載失敗後，這個時間之前不再試
    loading = false;
  const want = () => !window.LB_ALONE && touched && !document.hidden && bgmOn();
  // 全部用 gain 慢慢轉，因為 iPhone 不准網頁改 audio 元素的音量。由現時的音量開始轉，所以中途改變主意也不會跳
  const glide = (v, to, s, t = ac.currentTime) => {
    v.gain.gain.cancelScheduledValues(ac.currentTime);
    v.gain.gain.setTargetAtTime(to, t, s);
  };
  // 漸弱到聽不到才真正停，未停之前可以再漸強
  const fade = (v, s) => {
    glide(v, 0, s);
    clearTimeout(v.end);
    at[v.key] = place(v);
    v.end = setTimeout(() => {
      v.src.stop();
      v.gain.disconnect();
      if (old === v) old = null;
    }, s * 7000);
  };
  const place = (v) => (v.from + Math.max(0, ac.currentTime - v.t0)) % BGM[v.key].len;
  const load = async (k) => {
    if (!songs.has(k)) {
      if (!files[k]) {
        const r = await fetch(BGM[k].url);
        if (!r.ok) throw r.status;
        files[k] = await r.arrayBuffer();
      }
      songs.set(k, await ac.decodeAudioData(files[k].slice(0)));
      if (songs.size > 2) songs.delete([...songs.keys()].find((x) => x !== k && x !== now?.key));
    }
    return songs.get(k);
  };
  // 換到 k：約四秒內，舊的先漸弱，新的稍後才漸強，兩首不會一齊大聲
  const swap = (k, song) => {
    const last = now,
      gap = last ? 0.7 : 0;
    if (old?.key === k) {
      // 剛剛離開又返回：同一首還未完全靜，直接漸強，不用重新開始
      now = old;
      clearTimeout(now.end);
      glide(now, BGM[k].vol, 0.8);
    } else {
      if (old) fade(old, 0.05);
      if (!low) {
        low = ac.createGain();
        low.connect(outOf('bgm'));
      }
      const src = ac.createBufferSource(),
        gain = ac.createGain(),
        t0 = ac.currentTime + gap;
      now = { key: k, src, gain, t0, from: at[k] || 0, end: 0 };
      src.buffer = song;
      src.loop = true;
      src.loopStart = FROM;
      src.loopEnd = FROM + BGM[k].len;
      src.connect(gain).connect(low);
      gain.gain.value = 0;
      glide(now, BGM[k].vol, last ? 1.1 : 0.5, t0);
      src.start(t0, FROM + now.from);
    }
    old = last;
    if (old) fade(old, 0.9);
  };
  async function go() {
    if (loading || !audioOn()) return;
    loading = true;
    try {
      // 下載期間可能已經轉了頁，所以每次都重新看應該播哪一首。未下載好之前，舊的繼續播
      while (want() && now?.key !== key && Date.now() >= wait) {
        const k = key,
          song = await load(k);
        if (k === key && want()) swap(k, song);
      }
    } catch {
      wait = Date.now() + 3e4;
    }
    loading = false;
  }
  function sync() {
    key = songNow() || key;
    if (!want()) {
      clearTimeout(due);
      due = 0;
      if (old) fade(old, 0.05);
      if (now) fade(now, 0.12);
      old = now || old;
      now = null;
      return;
    }
    if (!now) return void go();
    if (now.key === key) {
      clearTimeout(due);
      due = 0;
      return;
    }
    if (due || loading) return;
    due = setTimeout(() => {
      due = 0;
      go();
    }, 350);
  }
  // 音效 k 響起，音樂漸漸讓開到三成，之後慢慢回復
  const duck = (k) => {
    if (!now || !DUCK[k]) return;
    // 大話骰每隔幾秒就有人叫數。逐次調低再回復，音樂會忽大忽小，所以玩的時候一直保持細聲
    const calm = cur() === 'liar',
      g = low.gain,
      t = ac.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(calm ? 0.45 : 0.3, t, calm ? 0.4 : 0.12);
    g.setTargetAtTime(1, t + (calm ? 12 : DUCK[k]), calm ? 1.5 : 0.6);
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
      on: !!now,
      key: now?.key || '',
      at: now ? place(now) : 0,
      len: songs.get(now?.key)?.duration || 0,
      level: outs.bgm?.gain.value ?? 0,
      mix: now?.gain.gain.value ?? 0,
      old: old ? [old.key, old.gain.gain.value] : null,
      low: low?.gain.value ?? 1,
    }),
  };
})();

/* ---------- 聲音設定 ---------- */
// 名稱、說明、是否開著、開或關
const SOUNDS = {
  bgm: ['背景音樂', '遊戲裡會自動調細，每人可在自己手機隨時開關', bgmOn, (on) => (S.bgm = on)],
  sfx: ['音效', '擲骰、派彩、起樓', () => !S.mute, (on) => (S.mute = !on)],
  say: ['粵語朗讀', '玩法介紹及麻雀報牌', () => S.say, (on) => (S.say = on)],
};
const SND_IC_ON =
  '<svg class="snd-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3Z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
const SND_IC_OFF =
  '<svg class="snd-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3Z"/><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="m15.5 9.5 5 5m0-5-5 5"/></svg>';
const soundKeys = () => (window.LB_ALONE ? ['sfx'] : Object.keys(SOUNDS));
const soundAny = () => soundKeys().some((k) => SOUNDS[k][2]());
const soundB = (mode = '') => {
  const on = soundAny();
  const lbl = mode === 'home' ? (on ? '聲音：開' : '聲音：關') : on ? '聲音' : '靜音';
  return `<button class="ghost mt sndb ${on ? 'on' : 'off'}" data-a="sound" aria-label="${on ? '聲音設定（目前開啟）' : '聲音設定（目前靜音）'}">${on ? SND_IC_ON : SND_IC_OFF}<span>${lbl}</span></button>`;
};
function soundOpen() {
  const e = openPop(
    'snds',
    '聲音',
    `<div class="snd-hd"><h2>聲音</h2><button type="button" class="snd-all" data-v="all"></button></div>${soundKeys()
      .map(
        (k) =>
          `<section class="snc" data-k="${k}"><button class="snr" role="switch" data-v="${k}"><span class="x"><b>${SOUNDS[k][0]}</b><small>${SOUNDS[k][1]}</small></span><i></i></button><label class="snv"><span>細聲</span><input type="range" min="5" max="100" step="5" value="${S.vol[k]}" aria-label="${SOUNDS[k][0]}音量"><span>大聲</span><b class="snv-pct num">${S.vol[k]}%</b></label></section>`,
      )
      .join('')}<button class="go" data-v="x">完成</button>`,
    {
      show: false,
      onClose: () => {
        voice.stop();
        if (!anim && !busy) draw();
      },
    },
  );
  if (!e) return;
  clearTimeout(tm);
  // 只改文字，不重畫，否則拖到一半的音量條會脫手
  const paint = () => {
    for (const c of e.querySelectorAll('.snc')) {
      const k = c.dataset.k;
      const on = SOUNDS[k][2]();
      c.classList.toggle('off', !on);
      c.querySelector('.snr').setAttribute('aria-checked', on);
      c.querySelector('i').textContent = on ? '開' : '關';
      const pct = c.querySelector('.snv-pct');
      if (pct) pct.textContent = `${S.vol[k]}%`;
    }
    const allB = e.querySelector('.snd-all');
    if (allB) {
      const any = soundAny();
      allB.className = `snd-all ${any ? 'to-off' : 'to-on'}`;
      allB.innerHTML = any ? `${SND_IC_OFF}<span>全部靜音</span>` : `${SND_IC_ON}<span>全部開啟</span>`;
    }
  };
  // 試聽：讓人知道現時有多大聲
  const taste = (k) => {
    if (k === 'sfx') snd('lucky');
    if (k === 'say') voice.play('test');
  };
  const turn = (k, on) => {
    SOUNDS[k][3](on);
    if (k === 'say' && !on) {
      voice.stop();
      if (typeof mpSpeak === 'object') mpSpeak.stop();
    }
    keep();
    music.sync();
    paint();
  };
  e.addEventListener('click', (v) => {
    const k = v.target.closest('[data-v]')?.dataset.v;
    if (v.target === e || k === 'x') return e.close();
    if (k === 'all') {
      const next = !soundAny();
      for (const key of soundKeys()) SOUNDS[key][3](next);
      if (!next) {
        voice.stop();
        if (typeof mpSpeak === 'object') mpSpeak.stop();
      }
      keep();
      music.sync();
      paint();
      if (next) snd('lucky');
      return;
    }
    if (!SOUNDS[k]) return;
    turn(k, !SOUNDS[k][2]());
    if (SOUNDS[k][2]()) taste(k);
  });
  e.addEventListener('input', (v) => {
    const c = v.target.closest('.snc');
    if (!c) return;
    const k = c.dataset.k;
    S.vol = { ...S.vol, [k]: +v.target.value };
    if (!SOUNDS[k][2]()) turn(k, true); // 關了的時候拉音量條，就是想開
    const pct = c.querySelector('.snv-pct');
    if (pct) pct.textContent = `${S.vol[k]}%`;
    volSet(k, k === 'bgm' && voice.on ? LOW : 1);
  });
  e.addEventListener('change', (v) => {
    const c = v.target.closest('.snc');
    if (!c) return;
    keep();
    taste(c.dataset.k);
  });
  paint();
  e.showModal();
}
addEventListener('hashchange', () => document.getElementById('snds')?.close());
