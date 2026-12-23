"""錄製開場介紹的粵語音檔：讀 js/intro.js 每頁的第四項，輸出 audio/遊戲名＋頁數.mp3。

準備：pip install 'canto-tts[quality]' 'av<16' ToJyutping，另外要有 node 和 ffmpeg。
用法：python3 tools/voice.py [home1 board2 ...]   不寫名稱就錄全部。每句要幾十秒。

每句合成幾次，用語音辨識聽寫，再比較粵拼，留下最準的一次。沒有真人聲音。
canto-tts 和模型 typangaa/canto-tts-nano 都是 Apache-2.0。
"""
import difflib
import json
import pathlib
import re
import subprocess
import sys
import tempfile

import ToJyutping
import canto_tts.core.cantophon as g2p
from canto_tts import CantoTTS, quality

ROOT = pathlib.Path(__file__).resolve().parent.parent
TRIES = 6
GOOD = 0.97
# 只取 INTRO 這個表。它用到的資料檔要先載入
READ = """
const fs = require('fs'), vm = require('vm');
const data = ['odds', 'places', 'cards', 'final', 'festival'].map((f) => fs.readFileSync(`data/${f}.js`, 'utf8')).join('\\n');
const intro = fs.readFileSync('js/intro.js', 'utf8').split('const NOI')[0];
console.log(vm.runInNewContext(`${data}\\n${intro}
JSON.stringify(Object.fromEntries(Object.entries(INTRO).flatMap(([k, L]) => L.map((p, i) => [k + (i + 1), p[3]]))))`, {}));
"""

# 模型讀錯的字：在讀音層面改正
original = g2p.text_to_string


def pronounce(text, *args, **kwargs):
    s = original(text, *args, **kwargs)
    if '行大運' in text:  # haang4，不是 hong4
        s = s.replace('<r-ong> <t4> <o-d> <r-aai> <t6> <o-w>', '<r-aang> <t4> <o-d> <r-aai> <t6> <o-w>')
    s = s.replace('<o-p> <r-ou> <t3>', '<o-p> <r-ou> <t2>')  # 間舖 pou2
    if '輪流' in text:  # lau4
        s = s.replace('<o-l> <r-au> <t2>', '<o-l> <r-au> <t4>')
    if '坐船' in text:  # 口語 co5
        s = s.replace('<o-z> <r-o> <t6> <o-s> <r-yun>', '<o-c> <r-o> <t5> <o-s> <r-yun>')
    return s


g2p.text_to_string = pronounce


def sentences(text):
    """拆成句子；太短的併入前一句，否則容易讀漏字。"""
    out = []
    for s in re.findall(r'[^。！？]+[。！？]', text):
        if out and (len(out[-1]) < 9 or len(s) < 9):
            out[-1] += s
        else:
            out.append(s)
    return out


def jyutping(text):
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


def join(parts, target):
    """去掉頭尾靜音，句子之間停 0.3 秒，句子裡面的停頓縮到 0.12 秒，統一音量。停頓太長會聽來斷斷續續。"""
    trim = 'silenceremove=start_periods=1:start_threshold=-45dB'
    tight = 'silenceremove=stop_periods=-1:stop_duration=0.12:stop_threshold=-38dB'
    chain = ''.join(
        f'[{i}]aformat=channel_layouts=mono,{trim},areverse,{trim},areverse,{tight},apad=pad_dur=0.3[s{i}];' for i in range(len(parts))
    )
    chain += ''.join(f'[s{i}]' for i in range(len(parts))) + f'concat=n={len(parts)}:v=0:a=1,loudnorm=I=-17:TP=-2,aresample=44100,asetpts=N/SR/TB'
    inputs = [x for p in parts for x in ('-i', str(p))]
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', *inputs, '-filter_complex', chain, '-ar', '44100', '-b:a', '64k', str(target)], check=True
    )


def main():
    lines = json.loads(subprocess.run(['node', '-e', READ], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
    lines['test'] = '而家係咁大聲，啱唔啱？'  # 調音量時試聽
    names = sys.argv[1:] or list(lines)
    tts, asr = CantoTTS(), quality._get_whisper_model()
    (ROOT / 'audio').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name in names:
            parts = []
            for i, text in enumerate(sentences(lines[name])):
                best = (-1, None, '')
                for t in range(TRIES):
                    wav = pathlib.Path(tmp) / f'{name}_{i}_{t}.wav'
                    tts.synthesize(text, str(wav))
                    heard = quality._transcribe_whisper(asr, str(wav))
                    best = max(best, (score(text, heard), wav, heard), key=lambda x: x[0])
                    if best[0] > GOOD:
                        break
                print(name, round(best[0], 2), text, '|', best[2], flush=True)
                parts.append(best[1])
            join(parts, ROOT / 'audio' / f'{name}.mp3')


if __name__ == '__main__':
    main()
