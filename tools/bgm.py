"""產生背景音樂 audio/bgm*.mp3。旋律是為 LunarBox 寫的，聲音全部由程式合成，沒有取樣或現成錄音。

準備：pip install numpy，另外要有 ffmpeg。
用法：python3 tools/bgm.py             全部
      python3 tools/bgm.py board final   只做這幾首

home   首頁，新年氣氛（bgm.mp3）
board  行大運：慢，旋律疏落，循環久了也不煩
final  行大運最後幾輪：快，小調，有時鐘一樣的敲擊
table  魚蝦蟹、賭大小：節奏快，低音和敲擊帶頭
mahjong 麻雀開枱：只有疏落的古箏和很輕的長音

每首首尾相接。檔案前後各多錄半秒，播放時由 0.25 秒開始循環。循環長度要和 js/music.js 的 BGM 一樣，做完會印出來。
"""
import pathlib
import subprocess
import sys

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 44100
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


def bell(f, sec):
    """拇指琴：一個正弦，加很快消失的高音。"""
    t = np.arange(int(sec * SR)) / SR
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * 3.2) + 0.22 * np.sin(2 * np.pi * 4.02 * f * t) * np.exp(-t * 16)
    return y * np.minimum(1, t / 0.003) * np.clip((sec - t) / 0.08, 0, 1)


def pad(f, sec):
    """長音墊底：兩個差一點點的音，慢慢出現和消失。"""
    n = int((sec + 0.6) * SR)
    t = np.arange(n) / SR
    y = sum(np.sin(2 * np.pi * f * d * t) + 0.18 * np.sin(4 * np.pi * f * d * t) for d in (0.9985, 1.0015))
    return y * 0.5 * np.minimum(1, t / 0.7) * np.clip((sec + 0.6 - t) / 0.9, 0, 1)


def hat(sec):
    """沙槌。"""
    t = np.arange(int(sec * SR)) / SR
    y = rng.normal(0, 1, t.size)
    y = y - np.convolve(y, np.ones(8) / 8, 'same')
    return y * np.exp(-t * 7 / sec) * np.minimum(1, t / 0.004) * 0.5


def put(y, at, vol, pan=0.0):
    """放到循環內的位置；超出結尾的部分接回開頭。"""
    i = (int(at * SR) + np.arange(y.size)) % N
    mix[0, i] += y * vol * (1 - pan) ** 0.5
    mix[1, i] += y * vol * (1 + pan) ** 0.5


def human(v):
    return v * rng.uniform(0.86, 1.06)


def begin(bars, step, seed):
    """開一首新的：小節數目、一個八分音符的秒數。"""
    global mix, N, STEP, rng
    STEP, N, rng = step, int(bars * 8 * step * SR), np.random.default_rng(seed)
    mix = np.zeros((2, N))


def notes(line):
    """讀一小節的旋律，- 是休止。逐個給：第幾個八分音符、頻率、長度。"""
    k = 0
    for item in line.split():
        name, size = item.split(':')
        if name != '-':
            yield k, hz(name), int(size)
        k += int(size)
    assert k == 8, line


def home():
    begin(32, 0.25, 2027)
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


# ---------- 遊戲用的音樂 ----------
CHORDS = {
    'F': 'F2 C3 A3 C4 E4',
    'Dm': 'D2 A2 F3 A3 C4',
    'Bb': 'A#2 F3 A3 C4 D4',
    'C': 'C2 G2 G3 A3 E4',
    'Gm': 'G2 D3 F3 A#3 D4',
    'Am': 'A2 E3 G3 C4 E4',
}


def board():
    a = [
        ('F', 'C5:3 A4:1 C5:4'),
        ('Dm', 'D5:2 C5:2 A4:4'),
        ('Bb', '-:2 G4:2 A4:2 C5:2'),
        ('C', 'G4:6 -:2'),
        ('F', '-:2 A4:2 C5:2 D5:2'),
        ('Dm', 'F5:3 D5:1 C5:4'),
        ('Gm', 'D5:2 C5:1 A4:1 G4:4'),
        ('C', 'G4:2 A4:2 -:4'),
    ]
    b = [
        ('Bb', 'F5:4 D5:2 C5:2'),
        ('F', 'A4:6 -:2'),
        ('Gm', '-:2 G4:2 A4:2 D5:2'),
        ('Dm', 'C5:4 A4:4'),
        ('Bb', 'D5:2 F5:2 G5:4'),
        ('F', 'F5:2 D5:2 C5:4'),
        ('Gm', 'A4:3 G4:1 A4:2 C5:2'),
        ('C', 'G4:6 -:2'),
    ]
    c = [
        ('Dm', 'A5:6 G5:2'),
        ('Am', 'E5:6 -:2'),
        ('Bb', 'D5:3 F5:1 G5:2 F5:2'),
        ('F', 'C5:8'),
        ('Dm', 'D5:4 F5:4'),
        ('Am', 'E5:3 D5:1 C5:4'),
        ('Gm', 'D5:2 C5:2 A4:2 G4:2'),
        ('C', 'C5:6 -:2'),
    ]
    d = [
        ('Bb', '-:4 D5:2 F5:2'),
        ('C', '-:4 E5:2 G5:2'),
        ('Am', '-:4 C5:2 E5:2'),
        ('Dm', 'D5:8'),
        ('Bb', '-:4 F5:2 D5:2'),
        ('C', '-:2 C5:2 D5:2 G4:2'),
        ('F', 'A4:8'),
        ('F', '-:8'),
    ]
    begin(40, 0.3, 11)
    for bar, (chord, line) in enumerate(a + b + a + c + d):
        t0, part = bar * 8 * STEP, bar // 8
        n = [hz(x) for x in CHORDS[chord].split()]
        put(pluck(n[0], 1.9, 0.35), t0, 0.50)
        put(pluck(n[1], 1.0, 0.35), t0 + 5 * STEP, 0.26)
        for x in n[2:]:
            put(pad(x, 8 * STEP - 0.3), t0, 0.045, -0.2)
        for k, i in ((2, 2), (3, 3), (4, 4), (6, 3), (7, 2)) if part != 4 else ((2, 3), (6, 4)):
            put(pluck(n[i], 0.9, 0.6), t0 + k * STEP + rng.uniform(0, 0.012), human(0.13), 0.4)
        if part != 4:
            for k in (2, 6):
                put(hat(0.10), t0 + k * STEP, human(0.05), -0.4)
            if bar % 2:
                put(hit(880, 0.07, 0.1), t0 + 7 * STEP, human(0.05), -0.5)
        for k, f, size in notes(line):
            at = t0 + k * STEP + rng.uniform(0, 0.01)
            if part == 3:
                put(flute(f, size * STEP), at, 0.17, 0.1)
                put(bell(f, 1.2), at, 0.07, -0.2)
            else:
                put(bell(f, min(2.6, size * STEP + 1)), at, human(0.27), -0.12)
                if part == 2:
                    put(pluck(f / 2, size * STEP + 0.5, 0.7), at, 0.12, 0.2)


def final():
    a = ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'Dm', 'E']
    low = {'Am': 'A2', 'F': 'F2', 'G': 'G2', 'Dm': 'D2', 'E': 'E2'}
    high = {'Am': 'A3 C4 E4', 'F': 'A3 C4 F4', 'G': 'G3 B3 D4', 'Dm': 'A3 D4 F4', 'E': 'G#3 B3 E4'}
    run = {'Am': 'A3 A3 C4 A3 D4 C4 A3 G3', 'E': 'E3 E3 G#3 E3 B3 G#3 E3 D4'}
    tune = [
        'A4:3 E5:1 D5:2 C5:2',
        'A4:4 C5:2 D5:2',
        'F5:3 E5:1 C5:4',
        'D5:2 B4:2 G4:4',
        'A4:3 E5:1 G5:2 E5:2',
        'A5:4 G5:2 E5:2',
        'F5:2 E5:2 D5:2 C5:2',
        'B4:4 E5:4',
    ]
    begin(24, 0.21, 7)
    for bar in range(24):
        t0, part, c = bar * 8 * STEP, bar // 8, a[bar % 8]
        for k in (0, 3, 6):
            put(pluck(hz(low[c]), 0.6, 0.6), t0 + k * STEP, 0.42)
        for x in high[c].split():
            put(pad(hz(x), 8 * STEP - 0.3), t0, 0.05)
        for k, x in enumerate(run.get(c, run['Am']).split() if c in run else [high[c].split()[i] for i in (0, 0, 1, 0, 2, 1, 0, 1)]):
            put(pluck(hz(x), 0.35, 1.2), t0 + k * STEP, human(0.24 if k % 2 == 0 else 0.17), 0.35)
        for k in (0, 2, 4, 6):  # 時鐘
            put(hit(1900 if k % 4 else 1500, 0.05, 0.15), t0 + k * STEP, 0.10, -0.4)
        if part or bar > 3:
            for k in (0, 3, 6):
                put(hit(80, 0.32, 0.06), t0 + k * STEP, 0.34 if k == 0 else 0.22)
        if bar % 8 == 7:
            for k in range(8):
                put(hit(150, 0.16, 0.2), t0 + (4 + k / 2) * STEP, 0.08 + 0.02 * k)
        if part:
            for k, f, size in notes(tune[bar % 8]):
                put(pluck(f, size * STEP + 0.5, 1.5), t0 + k * STEP, 0.34, -0.15)
                if part == 2:
                    put(flute(f, size * STEP), t0 + k * STEP, 0.15, 0.15)


def table():
    a = [
        ('E', 'E5:1 -:1 E5:1 G5:1 A5:2 G5:1 E5:1'),
        ('E', 'D5:1 E5:1 -:1 B4:1 D5:2 -:2'),
        ('G', 'G5:1 -:1 G5:1 A5:1 B5:2 A5:1 G5:1'),
        ('A', 'E5:1 A5:1 -:1 G5:1 E5:2 -:2'),
        ('E', 'E5:1 -:1 E5:1 G5:1 A5:2 B5:2'),
        ('C', 'D6:1 B5:1 A5:1 G5:1 E5:2 G5:2'),
        ('D', 'A5:1 G5:1 E5:1 D5:1 E5:1 D5:1 B4:2'),
        ('E', 'E5:4 -:4'),
    ]
    b = [
        ('C', 'G5:2 E5:1 G5:1 A5:2 G5:2'),
        ('D', 'F#5:2 D5:1 F#5:1 A5:4'),
        ('E', 'B5:1 A5:1 G5:1 E5:1 G5:2 E5:2'),
        ('E', '-:4 D5:1 E5:1 G5:1 A5:1'),
        ('C', 'G5:2 E5:1 G5:1 C6:2 B5:2'),
        ('D', 'A5:2 F#5:1 A5:1 D6:4'),
        ('G', 'B5:1 D6:1 B5:1 A5:1 G5:2 A5:2'),
        ('B', 'B5:2 A5:1 F#5:1 D5:2 B4:2'),
    ]
    c = [(x, '-:8') for x in 'EEGA'] + [('E', '-:4 E5:1 -:1 G5:1 -:1'), ('C', '-:8'), ('D', '-:4 A5:1 -:1 F#5:1 -:1'), ('B', 'B4:1 D5:1 E5:1 F#5:1 A5:4')]
    low = {'E': 'E2', 'G': 'G2', 'A': 'A2', 'C': 'C2', 'D': 'D2', 'B': 'B1'}
    mid = {'E': 'G3 B3 D4', 'G': 'G3 B3 D4', 'A': 'G3 A3 E4', 'C': 'G3 C4 E4', 'D': 'F#3 A3 D4', 'B': 'F#3 A3 D4'}
    begin(32, 0.24, 21)
    for bar, (chord, line) in enumerate(a + b + a + c):
        t0, part = bar * 8 * STEP, bar // 8
        f0 = hz(low[chord])
        for k, x, v in ((0, 1, 0.5), (3, 1, 0.36), (4, 2, 0.32), (6, 1.5, 0.32), (7, 2, 0.24)):
            put(pluck(f0 * x, 0.42, 0.7), t0 + k * STEP, human(v))
        for k in (1, 3, 5, 6):
            for x in mid[chord].split():
                put(pluck(hz(x), 0.22, 1.3), t0 + k * STEP, human(0.085), 0.4)
        put(hit(90, 0.25, 0.05), t0, 0.38)
        put(hit(90, 0.22, 0.05), t0 + 3 * STEP, 0.24)
        put(hit(100, 0.2, 0.05), t0 + 5 * STEP, 0.18)
        for k in (2, 6):
            put(hit(620, 0.10, 0.35), t0 + k * STEP, human(0.20), -0.2)
        for k in range(8):
            put(hat(0.05), t0 + k * STEP, human(0.05 if k % 2 else 0.085), 0.3)
        if part == 3 or bar % 4 == 3:  # 木魚花
            for k in (4.5, 5, 5.5, 7, 7.5):
                put(hit(1318 if k % 1 else 1046, 0.06, 0.1), t0 + k * STEP, human(0.10), -0.5)
        for k, f, size in notes(line):
            put(pluck(f, size * STEP + 0.35, 1.5), t0 + k * STEP, human(0.36), -0.12)
            if part in (1, 2):
                put(bell(f * (2 if part == 2 else 1), 0.7), t0 + k * STEP, 0.10, 0.2)


def mahjong():
    song = [
        ('D2 A2 F#3 A3', 'A4:8'),
        ('B1 F#2 D3 F#3', '-:4 F#4:4'),
        ('G2 D3 G3 B3', 'B4:6 A4:2'),
        ('A2 E3 A3 E4', '-:8'),
        ('D2 A2 F#3 A3', 'D5:4 B4:4'),
        ('B1 F#2 D3 A3', 'A4:8'),
        ('E2 B2 G3 B3', '-:2 E4:2 F#4:4'),
        ('A2 E3 A3 B3', 'E4:8'),
    ]
    more = [
        ('G2 D3 G3 B3', 'D5:6 E5:2'),
        ('D2 A2 F#3 A3', 'A4:8'),
        ('E2 B2 G3 D4', '-:4 B4:4'),
        ('B1 F#2 D3 A3', 'F#4:8'),
        ('G2 D3 G3 A3', '-:2 B4:2 D5:4'),
        ('D2 A2 F#3 A3', 'E5:4 D5:4'),
        ('E2 B2 G3 B3', 'B4:8'),
        ('A2 E3 A3 E4', '-:8'),
    ]
    begin(24, 0.45, 5)
    for bar, (chord, line) in enumerate(song + more + song):
        t0, part = bar * 8 * STEP, bar // 8
        n = [hz(x) for x in chord.split()]
        put(pluck(n[0], 2.6, 0.3), t0, 0.40)
        for k, i in ((1, 1), (2, 2), (3, 3)) if bar % 2 else ((2, 2), (4, 3)):
            put(pluck(n[i], 1.6, 0.5), t0 + k * STEP + rng.uniform(0, 0.02), human(0.13), 0.35)
        for x in n[1:]:
            put(pad(x, 8 * STEP - 0.2), t0, 0.05, -0.1)
        for k, f, size in notes(line):
            at = t0 + k * STEP
            if part == 1:
                put(flute(f, size * STEP * 0.9), at, 0.10, 0.15)
            put(pluck(f, 2.4, 0.8), at, 0.16 if part == 1 else 0.28, -0.15)


def master(name, rate, loud=None):
    """回響、收細過大的聲、統一響度，然後寫檔。"""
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
    if loud:  # 首頁那首以外，全部調到同一個響度，遊戲裡細聲多少由 js/music.js 決定
        out *= loud / np.sqrt((out**2).mean())
        out = np.tanh(out * 1.05) / 1.05
    edge = SR // 2
    out = np.concatenate([out[:, -edge:], out, out[:, :edge]], axis=1)
    (ROOT / 'audio').mkdir(exist_ok=True)
    raw = (out.T * 32767).astype('<i2').tobytes()
    file = ROOT / 'audio' / f'{name}.mp3'
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', rate, str(file)],
        input=raw,
        check=True,
    )
    print(file.name, f'循環 {N / SR:.2f} 秒', f'{file.stat().st_size // 1024} KB', f'響度 {np.sqrt((out**2).mean()):.3f}')


if __name__ == '__main__':
    SONGS = {'home': home, 'board': board, 'final': final, 'table': table, 'mahjong': mahjong}
    for key in sys.argv[1:] or SONGS:
        SONGS[key]()
        if key == 'home':
            master('bgm', '80k')
        else:
            master('bgm-' + key, '64k', 0.13)
