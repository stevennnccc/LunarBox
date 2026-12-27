---
name: lunarbox-voice
description: >-
  Re-record or fix Cantonese intro voiceover MP3 clips in LunarBox using
  tools/voice.py and jmtl/hk-cantonese-cc0-qwen3-tts on CPU. Use when the user
  reports mispronounced words, wrong Cantonese tones, or cut-off endings in
  audio/*.mp3.
---

# LunarBox Cantonese Voice Re-recording

## Environment Setup (outside repo)

1. Put the venv, Hugging Face weights, and candidate takes in a scratch folder
   outside the repository so nothing large or temporary is committed.
2. Ensure `ffmpeg` is installed (`apt-get install -y ffmpeg` if missing).
3. Install CPU-matched PyTorch and TTS packages (installing `qwen-tts` alone
   pulls a CUDA build of `torchaudio` that fails with `libcudart.so.13` missing):
   - `pip install torch==2.11.0 torchaudio==2.11.0 --index-url https://download.pytorch.org/whl/cpu`
   - `pip install qwen-tts soundfile huggingface_hub safetensors`
4. Download `jmtl/hk-cantonese-cc0-qwen3-tts` (revision `v0.0.6`, Cantonese
   weights identical to `v0.0.5`) and `Qwen/Qwen3-TTS-12Hz-1.7B-Base`, then
   merge with `scripts/apply_adapter.py`.

## Recording & Selection

1. If a word has the wrong Cantonese tone, test homophones on the short phrase
   first and measure the syllable F0 pitch contour before adding the mapping to
   `SOUND` in `tools/voice.py` (keep screen text and `js/intro.js` unchanged).
2. Generate 3+ takes across different seeds with `max_new_tokens=320` on the
   full sentence. The model can randomly emit EOS early and cut off the final
   syllable even when `max_new_tokens` is high.
3. Run each candidate through `voice.save()` (`highpass=f=70`, `tighten()`,
   `loudnorm=I=-17:TP=-2:LRA=7`).
4. Verify each MP3 before choosing:
   - Check trailing silence with `ffmpeg -af silencedetect=n=-35dB:d=0.05`
     (a complete clip ends with ~0.13–0.15s trailing silence after `tighten()`).
   - Inspect leading edge for breath clicks/artifacts and trim raw WAV before
     `voice.save()` if present (avoid double-encoding MP3).
   - Check F0 pitch contour of the fixed syllable and listen to the full MP3.

## Wrap-up

1. Run relevant checks (e.g., `npm test -- intro lang <game>`).
2. Add a short entry to the top of `docs/CHANGELOG.md` noting that a native
   Cantonese speaker still needs to review the audio.
3. Commit only the intended files (never scratch files or `tools/__pycache__`)
   on a new branch and open a PR against `main`.
