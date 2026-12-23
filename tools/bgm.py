"""產生背景音樂 audio/bgm.mp3。旋律是為 LunarBox 寫的，聲音全部由程式合成，沒有取樣或現成錄音。

準備：pip install numpy，另外要有 ffmpeg。用法：python3 tools/bgm.py
每分鐘 120 拍，32 小節，剛好 64 秒循環一次。檔案前後各多錄半秒，播放時由 0.25 秒循環到 64.25 秒，見 js/music.js。
"""
import pathlib
import subprocess

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 44100
STEP = 0.25  # 一個八分音符的秒數
BARS = 32
N = int(BARS * 8 * STEP * SR)
rng = np.random.default_rng(2027)
NOTE = {n: i for i, n in enumerate('C C# D D# E F F# G G# A A# B'.split())}

# 每小節：和弦和旋律（音名＋八度:八分音符數目）
A1 = [
    ('G', 'D5:3 E5:1 G5:2 E5:2'),
    ('Em', 'D5:1 B4:1 D5:2 E5:4'),
    ('C', 'G5:3 A5:1 G5:2 E5:2'),
    ('D', 'D5:1 E5:1 D5:2 A4:4'),
    ('G', 'B4:3 D5:1 E5:2 G5:2'),
    ('Em', 'B5:2 A5:1 G5:1 E5:4'),
    ('C', 'A5:1 G5:1 E5:2 D5:2 E5:2'),
    ('D', 'A4:2 B4:2 D5:4'),
]
A2 = A1[:6] + [('C', 'G5:1 E5:1 D5:2 E5:1 D5:1 B4:2'), ('G', 'D5:1 B4:1 A4:2 G4:4')]
B = [
    ('C', 'E5:4 G5:4'),
    ('G', 'D5:2 E5:1 D5:1 B4:4'),
    ('Em', 'G5:4 B5:4'),
    ('D', 'A5:6 G5:1 E5:1'),
    ('C', 'G5:3 E5:1 D5:2 E5:2'),
    ('G', 'B4:2 D5:2 G5:4'),
    ('Em', 'A5:2 G5:1 E5:1 D5:2 B4:2'),
    ('D', 'A4:4 D5:4'),
]
SONG = A1 + A2 + B + A2
CHORD = {'G': 'G2 D3 G3 B3 D4', 'Em': 'E2 B2 G3 B3 E4', 'C': 'C2 G2 G3 C4 E4', 'D': 'D2 A2 F#3 A3 D4'}


def hz(name):
    return 440 * 2 ** ((NOTE[name[:-1]] + 12 * int(name[-1]) - 57) / 12)


def pluck(f, sec, bright):
    """撥弦：一個週期的波形不停循環，每圈磨平一點。開頭是在弦的七分之一處撥起的形狀，加少許噪音。"""
    period = int(SR / f)
    x = np.interp(np.arange(period) / period, [0, 0.14, 1], [0, 1, 0]) + 0.3 * rng.uniform(-1, 1, period)
    for _ in range(int(3 / bright)):
        x = (x + np.roll(x, 1)) / 2
    x -= x.mean()
    x /= np.abs(x).max()
    turns = int(sec * SR / period) + 2
    out = np.empty((turns, period))
    keep = 0.5 ** (1 / (f * 0.55))  # 0.55 秒減半
    for i in range(turns):
        out[i] = x
        x = keep * (0.72 * x + 0.28 * np.roll(x, 1))
    y = out.ravel()
    t = np.arange(int(sec * SR)) * (f * (period + 0.28) / SR)  # 補回整數週期和磨平造成的走音
    y = np.interp(t, np.arange(y.size), y)
    y[: int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    tail = int(0.06 * SR)
    y[-tail:] *= np.linspace(1, 0, tail)
    return y


def flute(f, sec):
    """笛子：幾個泛音，加慢慢出現的顫音和少許氣聲。"""
    n = int((sec + 0.12) * SR)
    t = np.arange(n) / SR
    vib = 0.006 * np.clip((t - 0.25) / 0.4, 0, 1) * np.sin(2 * np.pi * 5.2 * t)
    ph = 2 * np.pi * np.cumsum(f * (1 + vib - 0.02 * np.exp(-t / 0.025))) / SR
    y = np.sin(ph) + 0.32 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph) + 0.04 * np.sin(4 * ph)
    air = rng.normal(0, 1, n)
    air = np.convolve(air, np.ones(6) / 6, 'same') - np.convolve(air, np.ones(40) / 40, 'same')
    env = np.minimum(1, t / 0.06) * np.clip((sec + 0.12 - t) / 0.14, 0, 1)
    return (y + 0.10 * air) * env * 0.5


def hit(freq, sec, noise):
    """木魚、小鼓和鈴。"""
    t = np.arange(int(sec * SR)) / SR
    y = np.sin(2 * np.pi * np.cumsum(freq * (1 + 0.5 * np.exp(-t / 0.012))) / SR)
    return ((1 - noise) * y + noise * rng.normal(0, 0.5, t.size)) * np.exp(-t * 6 / sec) * np.minimum(1, t / 0.002)


mix = np.zeros((2, N))


def put(y, at, vol, pan=0.0):
    """放到循環內的位置；超出結尾的部分接回開頭。"""
    i = (int(at * SR) + np.arange(y.size)) % N
    mix[0, i] += y * vol * (1 - pan) ** 0.5
    mix[1, i] += y * vol * (1 + pan) ** 0.5


def human(v):
    return v * rng.uniform(0.86, 1.06)


for bar, (chord, line) in enumerate(SONG):
    t0, part = bar * 8 * STEP, bar // 8
    c = [hz(x) for x in CHORD[chord].split()]
    # 低音和伴奏
    put(pluck(c[0], 1.4, 0.5), t0, 0.50)
    put(pluck(c[1], 0.9, 0.5), t0 + 4 * STEP, 0.34)
    for k, i in enumerate([2, 3, 4, 3, 2, 4, 3, 4]):
        put(pluck(c[i], 0.7, 1), t0 + k * STEP + rng.uniform(0, 0.008), human(0.15 if k % 2 else 0.20), 0.45)
    # 敲擊：中段停小鼓，令段落有分別
    for k in (2, 6):
        put(hit(1175, 0.09, 0.1), t0 + k * STEP, human(0.10), -0.5)
    if bar % 2:
        put(hit(1568, 0.07, 0.1), t0 + 7 * STEP, human(0.07), -0.5)
    if part != 2:
        put(hit(95, 0.28, 0.05), t0, 0.30)
        put(hit(120, 0.22, 0.10), t0 + 5 * STEP, human(0.16))
    if bar % 8 == 0:
        for f, v in ((2093, 0.045), (3140, 0.03), (4710, 0.015)):
            put(hit(f, 1.8, 0), t0, v, 0.3)
    # 旋律：古箏，中段換笛子，最後一段兩樣一起
    k = 0
    for item in line.split():
        name, size = item.split(':')
        size, f, at = int(size), hz(name), t0 + k * STEP
        if part != 2:
            put(pluck(f, min(2.2, size * STEP + 0.9), 1.5), at, human(0.42), -0.15)
            put(pluck(f / 2, size * STEP + 0.4, 1), at + 0.012, 0.13, -0.15)
            if size >= 4:  # 長音輕輕搖指
                for j in range(4, size * 2):
                    put(pluck(f, 0.5, 1.5), at + j * STEP / 2, human(0.10 + 0.012 * j), -0.15)
        else:
            put(pluck(f / 2, size * STEP + 0.5, 1), at, 0.16, -0.3)
        if part >= 2:
            put(flute(f, size * STEP), at, 0.24 if part == 2 else 0.11, 0.15)
        k += size
    assert k == 8, (bar, k)

# 輕微房間回響，同樣首尾相接
size = int(1.3 * SR)
wet = np.empty_like(mix)
for ch in range(2):
    ir = rng.normal(0, 1, size) * np.exp(-np.arange(size) / SR * 5.5)
    ir = np.convolve(ir, np.ones(5) / 5, 'same')
    ir /= np.sqrt((ir**2).sum())
    wet[ch] = np.fft.irfft(np.fft.rfft(mix[ch]) * np.fft.rfft(ir, N), N)
out = mix + 0.16 * wet
out = np.tanh(out / np.abs(out).max() * 1.3)
out *= 0.7 / np.abs(out).max()

pad = SR // 2
out = np.concatenate([out[:, -pad:], out, out[:, :pad]], axis=1)
(ROOT / 'audio').mkdir(exist_ok=True)
raw = (out.T * 32767).astype('<i2').tobytes()
subprocess.run(
    ['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '80k', str(ROOT / 'audio/bgm.mp3')],
    input=raw,
    check=True,
)
