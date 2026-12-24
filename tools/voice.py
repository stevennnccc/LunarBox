"""錄製開場介紹的粵語音檔：讀 js/intro.js 每頁的第四項，輸出 audio/遊戲名＋頁數.mp3。

聲音是合成的，不是真人錄音，介面和文件都要寫明。模型和授權見 README 的「資源和授權」。

分兩步，兩邊的套件版本不同，所以各用一個 Python 環境，另外要有 node 和 ffmpeg：

1. 合成：pip install qwen-tts soundfile
   模型用 jmtl/hk-cantonese-cc0-qwen3-tts，照它的 README 用 apply_adapter.py 合併到底模，放在資料夾 M。
   python tools/voice.py record M takes [home1 board2 ...]      不寫名稱就錄全部
   每段錄一次，用 CPU 約一分鐘。SEEDS=1,2,3 可以每段錄幾次。已有的檔案會跳過。
2. 揀選：pip install 'canto-tts[quality]' 'av<16' ToJyutping
   python tools/voice.py pick takes [home1 board2 ...]
   用語音辨識聽寫，再比較粵拼，留下最準的一次，縮短停頓，寫入 audio/。

大話骰叫數（audio/calls.mp3）：名稱用 q2 至 q40、z、open、cut。record 照舊，pick 換成
   python tools/voice.py calls takes
   每段錄「五個，六。」這種完整叫法，在點數前切開，前半是數目，後半是點數，全部排入同一個檔，每 1.5 秒一格。

語音辨識會把同音字寫錯，分數低過 0.95 的要自己聽一次。
「骰」口語讀「色」，不讀「投」；「麻將」口語讀「麻雀」，講稿直接寫「麻雀」。
"""

import array
import difflib
import json
import os
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEAKER = 'hk_voice_343'
RATE = 44100
# 只取 INTRO 這個表。它用到的資料檔要先載入
READ = """
const fs = require('fs'), vm = require('vm');
const data = ['odds', 'money', 'places', 'cards', 'final', 'festival'].map((f) => fs.readFileSync(`data/${f}.js`, 'utf8')).join('\\n');
const intro = fs.readFileSync('js/intro.js', 'utf8').split('const NOI')[0];
console.log(vm.runInNewContext(`${data}\\n${intro}
JSON.stringify(Object.fromEntries(Object.entries(INTRO).flatMap(([k, L]) => L.map((p, i) => [k + (i + 1), p[3]]))))`, {}));
"""


DIGITS = '零一二三四五六七八九十'


def number(n):
    """2 至 40 的口語讀法，例如 2 是「兩」，12 是「十二」。"""
    if n == 2:
        return '兩'
    tens, ones = divmod(n, 10)
    return ('' if tens < 2 else DIGITS[tens]) + ('十' if tens else '') + (DIGITS[ones] if ones or not tens else '')


def calls():
    lines = {f'q{n}': f'{number(n)}個，{DIGITS[n % 6 + 1]}。' for n in range(2, 41)}
    return {**lines, 'z': '五個六，齋！', 'open': '唔信，開！', 'cut': '唔信，劈！'}


def script():
    out = subprocess.run(['node', '-e', READ], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    return {**json.loads(out), **calls(), 'test': '而家係咁大聲，啱唔啱？'}  # test 是調音量時試聽


# 合成聲音會讀錯的字，換成同音字才錄。畫面和講稿不變
SOUND = {'骰': '色', '擲': '摘', '撳': '揿', '臥': '卧'}


def spoken(text):
    for char, same in SOUND.items():
        text = text.replace(char, same)
    return text


def record(model, takes, names):
    import soundfile
    import torch
    from qwen_tts import Qwen3TTSModel

    lines = script()
    takes.mkdir(parents=True, exist_ok=True)
    tts = Qwen3TTSModel.from_pretrained(model, dtype=torch.float32, device_map='cpu', attn_implementation='sdpa')
    for seed in os.environ.get('SEEDS', '1').split(','):
        for name in names or [k for k in lines if k not in calls()]:
            target = takes / f'{name}_{seed}.wav'
            if target.exists():
                continue
            torch.manual_seed(int(seed))
            wav, rate = tts.generate_custom_voice(text=[spoken(lines[name])], speaker=[SPEAKER], language=['chinese'], max_new_tokens=260)
            soundfile.write(target, wav[0], rate)
            print(target, flush=True)


def jyutping(text):
    import ToJyutping

    out = []
    for char, sound in ToJyutping.get_jyutping_list(re.sub(r'[^\w]', '', text)):
        out += sound.split() if sound else [char.lower()]
    return out


def score(want, heard):
    """粵拼相似度：六成計聲調，四成不計。"""
    ratio = lambda x, y: difflib.SequenceMatcher(None, x, y, autojunk=False).ratio()
    plain = lambda x: [re.sub(r'\d', '', s) for s in x]
    a, b = jyutping(want), jyutping(heard)
    return 0.6 * ratio(a, b) + 0.4 * ratio(plain(a), plain(b))


def tighten(pcm):
    """縮短停頓：長過 0.7 秒的是句號，留 0.4 秒；其他最多留 0.22 秒。頭尾只留少少。太長會聽來斷斷續續。"""
    step = RATE // 100
    size = len(pcm) // step
    loud = [max(map(abs, pcm[i * step : (i + 1) * step])) > 420 for i in range(size)]
    out, i = array.array('h'), 0
    while i < size:
        j = i
        while j < size and loud[j] == loud[i]:
            j += 1
        keep = j - i
        if not loud[i]:
            keep = min(keep, 6 if i == 0 else 15 if j == size else 40 if keep > 70 else 22)
        # 停頓由中間剪走，保留字尾的餘音和下一個字的起音
        head = keep // 2
        out += pcm[i * step : (i + head) * step] + pcm[(j - keep + head) * step : j * step]
        i = j
    return out


def save(wav, target):
    raw = ['-f', 's16le', '-ar', str(RATE), '-ac', '1']
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(wav), '-af', 'highpass=f=70', *raw, '-'], check=True, capture_output=True).stdout
    pcm = tighten(array.array('h', pcm)).tobytes()
    level = 'loudnorm=I=-17:TP=-2:LRA=7'
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', *raw, '-i', '-', '-af', level, '-ar', str(RATE), '-b:a', '64k', str(target)], input=pcm, check=True
    )


def pick(takes, names):
    from canto_tts import quality

    lines = script()
    asr = quality._get_whisper_model()
    for name in names or [k for k in lines if k not in calls()]:
        best = max(
            ((score(lines[name], heard), wav, heard) for wav in sorted(takes.glob(f'{name}_*.wav')) for heard in [quality._transcribe_whisper(asr, str(wav))]),
            key=lambda x: x[0],
        )
        save(best[1], ROOT / 'audio' / f'{name}.mp3')
        print(round(best[0], 2), best[1].name, lines[name], '|', best[2], flush=True)


SLOT = 1.5  # 每格幾多秒，和 js/liar.js 的 liSpeak 一樣


def level(pcm, i):
    """第 i 個 10 毫秒有多大聲。"""
    step = RATE // 100
    return max(map(abs, pcm[i * step : (i + 1) * step]), default=0)


def trim(pcm):
    step = RATE // 100
    loud = [i for i in range(len(pcm) // step) if level(pcm, i) > 700]
    return pcm[max(0, loud[0] - 2) * step : (loud[-1] + 5) * step] if loud else pcm[:0]


def loud(wav):
    raw = ['-af', 'highpass=f=70,loudnorm=I=-17:TP=-2:LRA=7', '-ar', str(RATE), '-ac', '1', '-f', 's16le', '-']
    return array.array('h', subprocess.run(['ffmpeg', '-v', 'error', '-i', str(wav), *raw], check=True, capture_output=True).stdout)


def save_wav(pcm, target):
    raw = ['-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *raw, str(target)], input=pcm.tobytes(), check=True)


def join_calls(takes):
    """每段用語音辨識核對，再按最後一個字的時間切成數目和點數，在附近最細聲的位置下刀。"""
    from canto_tts import quality

    asr = quality._get_whisper_model()
    lines, parts, step = calls(), {}, RATE // 100
    gap = array.array('h', bytes(2 * (RATE // 2)))
    lead = trim(loud(takes / 'z_1.wav')) + gap
    for name, text in lines.items():
        for wav in sorted(takes.glob(f'{name}_*.wav')):
            if parts.get(name, (0,))[0] == 1:
                break  # 已經有一段全對
            pcm = trim(loud(wav))
            # 太短的錄音辨識會漏字或者亂寫，所以前面接一句已知讀得準的
            joined = takes / f'pad-{wav.name}'
            save_wav(lead + pcm + gap, joined)
            segments, _ = asr.transcribe(str(joined), language='zh', word_timestamps=True, max_new_tokens=60, temperature=0)
            start, stop = len(lead) / RATE, (len(lead) + len(pcm)) / RATE
            words = [w for s in segments for w in s.words if re.search(r'\w', w.word) and w.end > start + 0.05 and w.start < stop]
            joined.unlink()
            points = score(text, ''.join(w.word for w in words)) if words else 0
            note = ' '.join(f'{w.word}{w.start - start:.2f}' for w in words)
            found = {}
            if name == 'cut':
                found[name] = pcm  # 「劈」的起音太短，切開會聽不清，所以整句用
            elif words and len(words[-1].word.strip('，。！？ ')) == 1:
                mid = round((words[-1].start - start) * 100)
                end = round((words[-1].end - start) * 100) + 25
                for early, late in ((12, 4), (4, 8)):
                    at = min(range(max(1, mid - early), max(2, mid + late)), key=lambda i: level(pcm, i))
                    front, back = trim(pcm[: at * step]), trim(pcm[at * step : end * step])
                    if len(back) < 0.6 * RATE:
                        break  # 太長就是連「個」字也切了過去，改為遲一點下刀
                found = {name: back} if name in ('z', 'open') else {name: front, f'f{int(name[1:]) % 6 + 1}': back}
            print(round(points, 2), wav.name, text, '|', note, '|', {k: round(len(x) / RATE, 2) for k, x in found.items()}, flush=True)
            for key, x in found.items():
                if 0.12 * RATE < len(x) < SLOT * RATE and points > parts.get(key, (0,))[0]:
                    parts[key] = (points, x)
    order = [f'q{n}' for n in range(2, 41)] + [f'f{n}' for n in range(1, 7)] + ['z', 'open', 'cut']
    print('要重錄', [k for k in order if parts.get(k, (0,))[0] < 0.95])
    out = array.array('h')
    for key in order:
        x = parts[key][1] if key in parts else array.array('h')
        out += x + array.array('h', bytes(2 * (round(SLOT * RATE) - len(x))))
    target = ROOT / 'audio' / 'calls.mp3'
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '48k', str(target)], input=out.tobytes(), check=True
    )


if __name__ == '__main__':
    if sys.argv[1] == 'record':
        record(sys.argv[2], pathlib.Path(sys.argv[3]), sys.argv[4:])
    elif sys.argv[1] == 'calls':
        join_calls(pathlib.Path(sys.argv[2]))
    else:
        pick(pathlib.Path(sys.argv[2]), sys.argv[3:])
