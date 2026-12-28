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

大話骰叫數（audio/calls/）：名稱用 c12_3（十二個三）、z、fly、open、cut，共 238 句，每句整句錄。record 時設 BATCH=8 會快很多，pick 換成
   python tools/voice.py calls takes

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
VOICE_LANG = os.environ.get('VOICE_LANG', 'yue')
OUT_DIR = ROOT / ('audio/cmn' if VOICE_LANG == 'cmn' else 'audio')
MODEL_LANG = 'cmn' if VOICE_LANG == 'cmn' else 'chinese'
# 只取 INTRO 這個表。它用到的資料檔要先載入
READ = """
const fs = require('fs'), vm = require('vm');
const data = ['odds', 'money', 'places', 'cards', 'final', 'festival'].map((f) => fs.readFileSync(`data/${f}.js`, 'utf8')).join('\\n');
const intro = fs.readFileSync('js/intro.js', 'utf8').split('const NOI')[0];
const idx = process.env.VOICE_LANG === 'cmn' ? 2 : 3;
console.log(vm.runInNewContext(`${data}\\n${intro}
JSON.stringify(Object.fromEntries(Object.entries(INTRO).flatMap(([k, L]) => L.map((p, i) => [k + (i + 1), k === 'home' && i === 0 && ${idx} === 2 ? p[1] + '！' + p[2] : p[${idx}]]))))`, {}));
"""


DIGITS = '零一二三四五六七八九十'


def number(n):
    """2 至 40 的口語讀法，例如 2 是「兩」，12 是「十二」。"""
    if n == 2:
        return '兩'
    tens, ones = divmod(n, 10)
    return ('' if tens < 2 else DIGITS[tens]) + ('十' if tens else '') + (DIGITS[ones] if ones or not tens else '')


def calls():
    lines = {f'c{n}_{f}': f'{number(n)}個{DIGITS[f]}。' for n in range(2, 41) for f in range(1, 7)}
    if VOICE_LANG == 'cmn':
        return {**lines, 'z': '五個六，齋！', 'fly': '五個六，飛！', 'open': '不信，開！', 'cut': '不信，劈！'}
    return {**lines, 'z': '五個六，齋！', 'fly': '五個六，飛！', 'open': '唔信，開！', 'cut': '唔信，劈！'}


def script():
    out = subprocess.run(['node', '-e', READ], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    test_line = '現在是這麼大聲，合適嗎？' if VOICE_LANG == 'cmn' else '而家係咁大聲，啱唔啱？'
    return {**json.loads(out), **calls(), 'test': test_line}  # test 是調音量時試聽


# 合成聲音會讀錯的字，換成同音字才錄。畫面和講稿不變
SOUND = {'骰': '色', '擲': '摘', '撳': '揿', '臥': '餓', '全下': '全夏', '撲': '朴'}
CMN_SOUND = {
    '麻雀開枱': '麻將開桌',
    '枱面': '桌面',
    '枱': '桌',
    '舖位': '店鋪',
    '舖': '鋪',
    '臥': '卧',
    '撲': '噗',
    '賠': '陪',
    '棄牌': '氣牌',
    '這一鋪': '這一局',
    '出銃': '放槍',
    '擲': '扔',
    '幾多粒': '多少粒',
    '靠估': '靠猜',
    '要自己估': '要自己猜',
    '估全場': '猜全場',
    '有少少': '有一點',
    '多過一款': '超過一款',
    '返澳門': '回澳門',
    '起樓': '蓋樓',
    '起一層': '蓋一層',
    '起得樓': '蓋得了樓',
    '再起就': '再蓋就',
}


def spoken(text):
    table = CMN_SOUND if VOICE_LANG == 'cmn' else SOUND
    for char, same in table.items():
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
        want = [k for k in names or [k for k in lines if k not in calls()] if not (takes / f'{k}_{seed}.wav').exists()]
        size = int(os.environ.get('BATCH', '1'))  # 短句一次錄幾句會快一倍多
        for i in range(0, len(want), size):
            group = want[i : i + size]
            torch.manual_seed(int(seed) + i)
            wavs, rate = tts.generate_custom_voice(
                text=[spoken(lines[k]) for k in group],
                speaker=[SPEAKER] * len(group),
                language=[MODEL_LANG] * len(group),
                max_new_tokens=320 if size == 1 else 60,
            )
            for name, wav in zip(group, wavs):
                soundfile.write(takes / f'{name}_{seed}.wav', wav, rate)
            print(group, flush=True)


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


SLOT = 2  # 每格幾秒，跟 js/liar.js 一樣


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
    """每句用語音辨識核對，揀最準的一次。同一個數目的六句排成 audio/calls/數目.mp3，每 SLOT 秒一格；0.mp3 是齋、開、劈、飛。"""
    from canto_tts import quality

    asr = quality._get_whisper_model()
    lines, best, step = calls(), {}, RATE // 100
    # 聽寫過的記在這裡，補錄幾句之後再跑，就不用全部由頭聽
    memo = takes / 'heard.json'
    known = json.loads(memo.read_text()) if memo.exists() else {}
    gap = array.array('h', bytes(2 * (RATE // 2)))
    lead = trim(loud(takes / 'z_1.wav')) + gap
    for name, text in lines.items():
        for wav in sorted(takes.glob(f'{name}_[0-9].wav')):
            if best.get(name, (0,))[0] == 1:
                break  # 已經有一段全對
            pcm = trim(loud(wav))
            words, heard = [], known.get(wav.name)
            if heard is None or name in ('z', 'fly', 'open'):
                # 太短的錄音辨識會漏字或者亂寫，所以前面接一句已知讀得準的
                joined = takes / f'pad-{wav.name}'
                save_wav(lead + pcm + gap, joined)
                segments, _ = asr.transcribe(str(joined), language='zh', word_timestamps=True, max_new_tokens=60, temperature=0)
                start, stop = len(lead) / RATE, (len(lead) + len(pcm)) / RATE
                words = [w for s in segments for w in s.words if re.search(r'\w', w.word) and w.end > start + 0.05 and w.start < stop]
                joined.unlink()
                heard = ''.join(w.word for w in words)
                known[wav.name] = heard
                memo.write_text(json.dumps(known, ensure_ascii=False))
            points = score(text, heard) if heard else 0
            # 「齋」「飛」「開」是整句的最後一個字，在附近最細聲的位置切出來。「劈」的起音太短，切開會聽不清，所以整句用
            if words and name in ('z', 'fly', 'open'):
                mid, end = (round((t - start) * 100) for t in (words[-1].start, words[-1].end))
                at = min(range(max(1, mid - 12), max(2, mid + 4)), key=lambda i: level(pcm, i))
                pcm = trim(pcm[at * step : (end + 25) * step])
            long = max((j - i for i, j in pauses(pcm)), default=0)  # 句子中間停得太耐，聽來就是斷開
            print(round(points, 2), wav.name, text, '|', heard, '|', round(len(pcm) / RATE, 2), long, flush=True)
            if long > 14:
                points -= 0.2
            if 0.12 * RATE < len(pcm) < SLOT * RATE and points > best.get(name, (0,))[0]:
                best[name] = (points, pcm)
    print('要重錄', *[k for k in lines if best.get(k, (0,))[0] < 0.95])
    folder = ROOT / 'audio' / 'calls'
    folder.mkdir(exist_ok=True)
    for n in [0, *range(2, 41)]:
        out = array.array('h')
        for key in [f'c{n}_{f}' for f in range(1, 7)] if n else ['z', 'open', 'cut', 'fly']:
            x = best[key][1] if key in best else array.array('h')
            out += x + array.array('h', bytes(2 * (round(SLOT * RATE) - len(x))))
        raw = ['-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-']
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *raw, '-b:a', '48k', str(folder / f'{n}.mp3')], input=out.tobytes(), check=True)


def pauses(pcm):
    """中間每段靜音，單位是 10 毫秒。"""
    quiet = [level(pcm, i) < 500 for i in range(len(pcm) // (RATE // 100))]
    i = 0
    while i < len(quiet):
        j = i
        while j < len(quiet) and quiet[j] == quiet[i]:
            j += 1
        if quiet[i] and i and j < len(quiet):
            yield i, j
        i = j


if __name__ == '__main__':
    if sys.argv[1] == 'record':
        record(sys.argv[2], pathlib.Path(sys.argv[3]), sys.argv[4:])
    elif sys.argv[1] == 'calls':
        join_calls(pathlib.Path(sys.argv[2]))
    else:
        pick(pathlib.Path(sys.argv[2]), sys.argv[3:])
