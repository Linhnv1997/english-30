#!/usr/bin/env python3
"""Find where the example sentence starts in audio/w/DD-II.mp3 (word, pause, sentence) -> tools/sent/offsets.json"""
import json, pathlib, re, subprocess
from concurrent.futures import ThreadPoolExecutor
ROOT = pathlib.Path(__file__).resolve().parents[2]
def off(f):
    r = subprocess.run(["ffmpeg", "-i", str(f), "-af", "silencedetect=noise=-35dB:d=0.25", "-f", "null", "-"], capture_output=True, text=True).stderr
    ends = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", r)]
    starts = [float(x) for x in re.findall(r"silence_start: ([0-9.]+)", r)]
    for s, e in zip(starts, ends):
        if 0.3 < s < 3.5: return f.stem, round(max(0, e - 0.08), 2)
    return f.stem, None
files = sorted((ROOT / "audio/w").glob("*.mp3"))
with ThreadPoolExecutor(8) as ex: res = dict(ex.map(off, files))
miss = [k for k, v in res.items() if v is None]
print(len(res), "files; missing:", miss)
(ROOT / "tools/sent/offsets.json").write_text(json.dumps(res, indent=0))
