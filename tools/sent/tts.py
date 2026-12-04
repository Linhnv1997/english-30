#!/usr/bin/env python3
"""Make audio/s/<topic>-<NN>.mp3 for every topic sentence that has no audio yet.
Usage: python tts.py   (needs edge-tts). Re-run safely: existing files are kept;
delete a file to regenerate it after changing its sentence."""
import asyncio, json, pathlib
import edge_tts

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "audio/s"
VO = ["en-US-AvaNeural", "en-US-AndrewNeural", "en-GB-SoniaNeural", "en-GB-RyanNeural"]
sem = asyncio.Semaphore(8)


async def one(text, voice, path):
    async with sem:
        for _ in range(4):
            try:
                await edge_tts.Communicate(text, voice, rate="-5%").save(str(path)); return
            except Exception as e:
                err = e; await asyncio.sleep(2)
        print("FAILED", path.name, err)


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = []
    for f in sorted((ROOT / "tools/sent/topics").glob("m??.json")):
        x = json.loads(f.read_text())
        for i, it in enumerate(x["items"]):
            p = OUT / f"{x['id']}-{i:02d}.mp3"
            if not p.exists():
                jobs.append(one(it["en"], VO[(int(x["id"][1:]) + i) % 4], p))
    print(len(jobs), "to make")
    await asyncio.gather(*jobs)


asyncio.run(main())
