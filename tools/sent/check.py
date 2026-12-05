#!/usr/bin/env python3
"""Validate tools/sent/dNN.json files; with no args also build sent.js (window.SX)."""
import json, sys, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent
ROLES = set("SVOCAX")
POS = set("n v adj adv pron det prep conj aux num part intj".split())

src = (ROOT / "data.js").read_text()
K = json.loads(src[src.index("{"):src.rindex("}") + 1])


def check_groups(g, en, tag):
    errs, toks = [], []
    if not isinstance(g, list) or not g:
        return [f"{tag}: missing g"]
    for grp in g:
        if not (isinstance(grp, list) and len(grp) == 2 and grp[0] in ROLES and isinstance(grp[1], list) and grp[1]):
            errs.append(f"{tag}: bad group {str(grp)[:60]}"); continue
        for t in grp[1]:
            if not (isinstance(t, list) and len(t) == 4 and isinstance(t[0], str) and t[0] and " " not in t[0]
                    and t[1] in POS and isinstance(t[2], str) and t[3] in (0, 1)):
                errs.append(f"{tag}: bad token {t}"); continue
            if not t[2] and t[1] != "det":
                errs.append(f"{tag}: empty vi for '{t[0]}'")
            toks.append(t)
    joined = " ".join(t[0] for t in toks)
    if joined != en:
        errs.append(f"{tag}: tokens give\n   {joined!r}\n   expected {en!r}")
    if not any(t[3] for t in toks):
        errs.append(f"{tag}: no key token")
    return errs


def check_topic(p):
    try:
        x = json.loads(p.read_text())
    except Exception as e:
        return [f"{p.name}: invalid JSON: {e}"]
    errs = []
    if x.get("id") != p.stem:
        errs.append(f"{p.name}: id must be {p.stem}")
    for k in ("title", "vi"):
        if not isinstance(x.get(k), str) or not x[k]:
            errs.append(f"{p.name}: missing {k}")
    items = x.get("items")
    if not isinstance(items, list) or len(items) != 12:
        return errs + [f"{p.name}: need 12 items"]
    for n, it in enumerate(items):
        tag = f"{p.name}[{n}]"
        en = it.get("en", "")
        if not isinstance(it.get("vi"), str) or len(it["vi"]) < 3:
            errs.append(f"{tag}: missing vi")
        if not 5 <= len(en.split()) <= 17:
            errs.append(f"{tag}: en should be 6-15 words: {en!r}")
        errs += check_groups(it.get("g"), en, tag)
        if "err" in it or "why" in it:
            if not isinstance(it.get("err"), str) or it["err"] == en or len(it["err"].split()) < 3:
                errs.append(f"{tag}: err must be a wrong version of en")
            if not isinstance(it.get("why"), str) or len(it["why"]) < 10:
                errs.append(f"{tag}: why (Vietnamese explanation) missing")
        k = sum(t[3] for grp in it.get("g") or [] if isinstance(grp, list) and len(grp) == 2 for t in grp[1] if isinstance(t, list) and len(t) == 4)
        if k > 6:
            errs.append(f"{tag}: too many key tokens ({k}); mark only the useful phrase")
    return errs


def check(p):
    if p.parent.name == "topics":
        return check_topic(p)
    errs = []
    m = re.fullmatch(r"d(\d\d)\.json", p.name)
    if not m:
        return [f"{p.name}: bad file name"]
    d = int(m.group(1))
    try:
        data = json.loads(p.read_text())
    except Exception as e:
        return [f"{p.name}: invalid JSON: {e}"]
    words = K["days"][d - 1]["w"]
    if not isinstance(data, list) or len(data) != len(words):
        return [f"{p.name}: need a list of {len(words)} items"]
    for n, x in enumerate(data):
        tag = f"{p.name}[{n}]"
        if x.get("i") != n:
            errs.append(f"{tag}: i must be {n}")
        if not isinstance(x.get("vi"), str) or len(x["vi"]) < 3:
            errs.append(f"{tag}: missing vi")
        g = x.get("g")
        if not isinstance(g, list) or not g:
            errs.append(f"{tag}: missing g"); continue
        toks = []
        for grp in g:
            if not (isinstance(grp, list) and len(grp) == 2 and grp[0] in ROLES and isinstance(grp[1], list) and grp[1]):
                errs.append(f"{tag}: bad group {str(grp)[:60]}"); continue
            for t in grp[1]:
                if not (isinstance(t, list) and len(t) == 4 and isinstance(t[0], str) and t[0] and " " not in t[0]
                        and t[1] in POS and isinstance(t[2], str) and t[3] in (0, 1)):
                    errs.append(f"{tag}: bad token {t}"); continue
                if not t[2] and t[1] != "det":
                    errs.append(f"{tag}: empty vi for '{t[0]}'")
                toks.append(t)
        joined = " ".join(t[0] for t in toks)
        if joined != words[n][4]:
            errs.append(f"{tag}: tokens give\n   {joined!r}\n   expected {words[n][4]!r}")
        if not any(t[3] for t in toks):
            errs.append(f"{tag}: no key token for '{words[n][1]}'")
    return errs


def main():
    files = [pathlib.Path(a) for a in sys.argv[1:]] or sorted(HERE.glob("d??.json")) + sorted(HERE.glob("topics/m??.json"))
    errs = [e for f in files for e in check(f)]
    for e in errs:
        print(e)
    if errs:
        print(f"{len(errs)} problem(s)"); sys.exit(1)
    print(f"OK: {len(files)} file(s)")
    if len(sys.argv) == 1:
        out = {}
        out["t"] = []
        for f in files:
            if f.parent.name == "topics": out["t"].append(json.loads(f.read_text()))
            else: out[int(f.name[1:3])] = json.loads(f.read_text())
        out["o"] = json.loads((HERE / "offsets.json").read_text())   # where the sentence starts in audio/w/DD-II.mp3
        (ROOT / "sent.js").write_text("window.SX=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
        print(f"wrote sent.js ({len(out) - 2} days, {len(out['t'])} topics)")


main()
