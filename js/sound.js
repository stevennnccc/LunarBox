// 音效
// 音效：全部即時合成，不用下載檔案；S.mute 為靜音
let ac = null,
  nb = null,
  cueB = null;
// 音效、背景音樂和朗讀共用一個聲音出口。音量用 gain 調，因為 iPhone 不准網頁改 audio 元素的音量。來電或鎖屏後，iPhone 會停在 interrupted
const audioOn = () => {
  try {
    // balanced：緩衝大一點，電腦忙的時候聲音不會斷
    ac ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' });
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return ac;
  } catch {
    return 0;
  }
};
// 音量條 0 至 100 換成倍數。耳朵對細聲較敏感，所以用平方。MAX 是拉到盡的倍數
const MAX = { bgm: 0.4, sfx: 2, say: 1.6 };
const volOf = (k) => MAX[k] * ((S.vol?.[k] ?? 50) / 100) ** 2;
const outs = {}; // 每種聲音一個出口
const outOf = (k) => {
  if (!outs[k]) {
    outs[k] = ac.createGain();
    outs[k].gain.value = volOf(k);
    outs[k].connect(ac.destination);
  }
  return outs[k];
};
// 調音量時慢慢轉過去，免得有「啪」一聲
const volSet = (k, x = 1, s = 0.05) => {
  if (!ac) return;
  const g = outOf(k).gain;
  g.cancelScheduledValues(ac.currentTime);
  g.setTargetAtTime(volOf(k) * x, ac.currentTime, s);
};
const snd = (() => {
  const on = () => !S.mute && audioOn();
  const out = (t, d, v) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    g.connect(outOf('sfx'));
    return g;
  };
  const tone = (f, at, d, v = 0.16, type = 'sine', to) => {
    const t = ac.currentTime + at,
      o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    o.connect(out(t, d, v));
    o.start(t);
    o.stop(t + d + 0.02);
  };
  const hiss = (at, d, f, v = 0.2, q = 1.2) => {
    if (!nb) {
      nb = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const x = nb.getChannelData(0);
      for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    }
    const t = ac.currentTime + at,
      s = ac.createBufferSource(),
      b = ac.createBiquadFilter();
    s.buffer = nb;
    b.type = 'bandpass';
    b.frequency.value = f;
    b.Q.value = q;
    s.connect(b);
    b.connect(out(t, d, v));
    s.start(t);
    s.stop(t + d + 0.02);
  };
  const knock = (at, v = 1) => {
    hiss(at, 0.05, 2600, 0.5 * v, 1.5);
    tone(420, at, 0.06, 0.2 * v, 'triangle', 180);
  };
  const run = (a, g, d, v, ty) => a.forEach((f, i) => tone(f, i * g, d, v, ty));
  const F = {
    // f 是時間倍數，v 是輕重
    shake(f = 1, v = 1) {
      const g = v > 1.5 ? 0.06 : v < 0.6 ? 0.16 : 0.09; // 大力搖得密，細力搖得疏
      for (let i = 0; i * g < 0.7 * f; i++) knock(i * g, v * (0.55 + 0.3 * (i % 2)));
    },
    // 每次落地的時間和輕重由 throwPlan 決定，跟畫面同一套數
    // 細力：輕輕碰枱，之後低聲滾過；普通和中力：清脆的骰聲；大力：先有拋起的風聲，落地低沉有重量
    roll(n = 2, lv = '', P = throwPlan(lv)) {
      const soft = lv === 'soft',
        hard = lv === 'hard';
      if (hard) {
        hiss(0.05, P.at[0].t - 0.05, 700, 0.3, 0.6);
        P.at.forEach((x, k) => tone(105, x.t, 0.42 - k * 0.06, 0.6 / (k + 1), 'sine', 32));
        hiss(P.at[0].t, 0.22, 320, 0.7, 0.7);
      }
      for (let i = 0; i < n; i++)
        for (const x of P.at) {
          const t = x.t + i * 0.022;
          if (soft) tone(300 - i * 30, t, 0.05, 0.09, 'sine', 170);
          else knock(t, (hard ? 1.7 : 1.25) * x.v);
        }
      // 貼着枱面滾停：愈滾愈慢，愈來愈細聲
      const from = P.at.at(-1).t;
      for (let k = 1; k < (soft ? 6 : 4); k++) {
        const t = from + P.roll * (1 - Math.sqrt(1 - k / (soft ? 6 : 4)));
        if (soft) hiss(t, 0.035, 1500, 0.1, 1);
        else knock(t, 0.16);
      }
    },
    result() {
      tone(660, 0, 0.18, 0.15, 'triangle');
      tone(990, 0.1, 0.35, 0.15, 'triangle');
    },
    lucky() {
      run([660, 880, 1100, 1320], 0.09, 0.3, 0.14, 'triangle');
    },
    win() {
      run([523, 659, 784, 1047], 0.1, 0.35, 0.15, 'triangle');
    },
    lose() {
      run([392, 330, 262], 0.15, 0.35, 0.13, 'triangle');
    },
    tick() {
      tone(1050, 0, 0.07, 0.12, 'square');
    },
    step() {
      tone(520, 0, 0.05, 0.07, 'triangle', 700);
    },
    // 有人按表情：很短、很輕，因為全部手機會一齊響
    react() {
      tone(740, 0, 0.09, 0.07, 'triangle', 1180);
      tone(1180, 0.08, 0.12, 0.05, 'sine');
    },
    // 骰盅放低、拍枱（開盅）
    put() {
      hiss(0, 0.05, 1500, 0.35, 1);
      tone(190, 0, 0.09, 0.22, 'triangle', 110);
    },
    slam() {
      hiss(0, 0.12, 900, 0.8, 0.8);
      tone(120, 0, 0.3, 0.55, 'sine', 45);
      for (let i = 0; i < 6; i++) knock(0.12 + i * 0.05, 0.35 - i * 0.04);
      hiss(0.45, 0.25, 2400, 0.18, 0.7);
    },
    chip() {
      hiss(0, 0.03, 5200, 0.25, 3);
      tone(2300, 0.01, 0.07, 0.06, 'sine');
    },
    coin() {
      tone(1320, 0, 0.08, 0.1, 'square');
      tone(1760, 0.07, 0.3, 0.08, 'square');
    },
    // 輪到你：兩下叮噹，跟其他聲音不同
    turn() {
      [0, 0.32].forEach((x) => {
        tone(784, x, 0.3, 0.17, 'triangle');
        tone(1175, x + 0.12, 0.45, 0.17, 'triangle');
      });
    },
    // 輪到你但一直沒動作：輕輕兩下，比「輪到你」短和細聲
    hint() {
      tone(988, 0, 0.16, 0.12, 'triangle');
      tone(1319, 0.13, 0.28, 0.12, 'triangle');
    },
    // 贏走獎池：一輪硬幣聲，再加上行的音階
    jackpot() {
      run([523, 659, 784, 1047, 1319, 1568], 0.11, 0.45, 0.15, 'triangle');
      for (let i = 0; i < 14; i++) {
        hiss(0.5 + i * 0.09, 0.04, 6200, 0.16, 3);
        tone(1760 + (i % 4) * 220, 0.5 + i * 0.09, 0.08, 0.06, 'square');
      }
    },
    // 收錢：連續幾下硬幣聲，比 coin 長，未看着畫面也聽得到
    cash() {
      [0, 0.09, 0.18, 0.3].forEach((x, i) => {
        tone(1320 + i * 220, x, 0.09, 0.1, 'square');
        hiss(x, 0.04, 6200, 0.18, 3);
      });
      tone(2640, 0.4, 0.45, 0.08, 'square');
    },
    pay() {
      tone(700, 0, 0.12, 0.12, 'triangle', 420);
      tone(420, 0.1, 0.2, 0.1, 'triangle', 260);
    },
    build(top) {
      if (top) run([1047, 1319, 1568, 2093], 0.09, 0.5, 0.14, 'triangle');
      [0, 0.2, 0.4].forEach((x) => {
        hiss(x, 0.07, 1400, 0.55, 1);
        tone(230, x, 0.1, 0.25, 'square', 120);
      });
      tone(784, 0.62, 0.18, 0.14, 'triangle');
      tone(1047, 0.74, 0.4, 0.14, 'triangle');
    },
    card() {
      hiss(0, 0.16, 3400, 0.3, 0.7);
      tone(880, 0.12, 0.25, 0.1, 'triangle');
    },
    news() {
      [196, 294, 392].forEach((f) => tone(f, 0, 1.3, 0.12));
      tone(588, 0.02, 0.9, 0.06);
      hiss(0, 0.25, 5200, 0.12, 0.6);
    },
    jail() {
      run([330, 311, 294, 277], 0.13, 0.2, 0.12, 'sawtooth');
    },
    gallop() {
      for (let i = 0; i < 9; i++) {
        knock(i * 0.24, 0.6);
        knock(i * 0.24 + 0.08, 0.4);
      }
      [659, 784, 1047].forEach((f, i) => tone(f, 2.3 + i * 0.1, 0.3, 0.13, 'triangle'));
    },
    party() {
      run([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 0.35, 0.14, 'triangle');
      for (let i = 0; i < 10; i++) hiss(0.1 + i * 0.09, 0.05, 3000 + i * 200, 0.3, 1);
    },
    // 麻雀直接打牌：清脆拍牌、碰上槓叫牌、提示可鳴牌、胡牌慶祝
    mjTile() {
      hiss(0, 0.032, 3400, 0.42, 2.4);
      tone(560, 0, 0.045, 0.16, 'triangle', 220);
      tone(210, 0.005, 0.055, 0.14, 'sine', 120);
    },
    mjCall(kind) {
      knock(0, 0.9);
      knock(0.06, 0.65);
      if (kind === 'chi') run([523, 659], 0.075, 0.18, 0.13, 'triangle');
      else if (kind === 'pon') run([659, 880], 0.075, 0.2, 0.14, 'triangle');
      else run([587, 784, 1047], 0.075, 0.24, 0.15, 'triangle');
    },
    mjClaim() {
      tone(880, 0, 0.11, 0.14, 'triangle');
      tone(1319, 0.09, 0.22, 0.14, 'triangle');
    },
    mjWin() {
      knock(0, 0.8);
      run([523, 659, 784, 1047, 1319], 0.085, 0.36, 0.16, 'triangle');
    },
    mjHorseWait() {
      knock(0, 0.35);
      knock(0.11, 0.45);
      knock(0.22, 0.55);
    },
    mjHorseHit() {
      knock(0, 0.75);
      run([784, 1047, 1319], 0.055, 0.24, 0.14, 'triangle');
      tone(1760, 0.16, 0.18, 0.07, 'square');
    },
    mjHorseMiss() {
      knock(0, 0.65);
      tone(330, 0.04, 0.14, 0.09, 'triangle', 220);
    },
  };
  return (k, n, m) => {
    if (!on()) return;
    try {
      music.duck(k);
      F[k]?.(n, m);
    } catch {}
  };
})();
// 棋盤畫面更新時，按局勢變化播音效
function cue() {
  const B = S.board;
  if (!onBoard()) {
    cueB = null;
    return;
  }
  const n = { ph: B.ph, t: B.toast, c: B.cash[0], j: B.jail.join() },
    o = cueB;
  cueB = n;
  if (!o) return;
  if (n.ph !== o.ph && document.querySelector('.crd'))
    document.querySelector('.cbox')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (o.ph === 'pick' || n.ph === 'pick') return;
  if (n.ph !== o.ph && n.ph === 'over') return snd('party');
  if (n.ph !== o.ph && n.ph === 'race2') return snd('gallop');
  if (n.ph !== o.ph && n.ph === 'cas2') return snd('roll', 3);
  if (n.t && n.t !== o.t) return snd('build', /大酒樓/.test(n.t));
  if (n.ph !== o.ph && n.ph === 'news') return snd('news');
  if (n.j !== o.j && B.jail.some((x, i) => x && !+o.j.split(',')[i])) return snd('jail');
  if (n.ph !== o.ph && ['card', 'auc', 'offer'].includes(n.ph)) return snd('card');
  if (n.c > o.c) snd('coin');
  else if (n.c < o.c) snd('pay');
}
