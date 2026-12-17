"""Validate AI-engineer articles; with no arguments, check every *.json here and write tech.js.

Usage: python3 check.py [file.json ...]
"""
import json, pathlib, re, sys
from collections import Counter

HERE = pathlib.Path(__file__).parent
APP = HERE.parent.parent
TRACKS = ["cf", "basics", "python", "nlp", "cv", "apply", "rag", "eval", "agent", "vibe", "train", "optimize", "deploy", "infra", "aws", "github"]
BLOCKS = {"p", "list", "note", "code"}


def pair(p):
    return isinstance(p, list) and len(p) == 2 and all(isinstance(s, str) and s.strip() for s in p)


def check(x):
    i, e = x.get("id", "?"), []
    if not re.fullmatch(r"t\d\d", i): e.append("id")
    if x.get("track") not in TRACKS: e.append(f"track {x.get('track')}")
    if x.get("level") not in (1, 2, 3): e.append("level")
    for k in ["title", "title_vi"]:
        if not x.get(k): e.append(f"missing {k}")
    if not pair(x.get("tldr")): e.append("tldr")
    sents = []
    secs = x.get("sections", [])
    if not 4 <= len(secs) <= 8: e.append(f"{len(secs)} sections")
    for k, s in enumerate(secs, 1):
        if not pair(s.get("h")): e.append(f"section {k} heading")
        if not s.get("blocks"): e.append(f"section {k} empty")
        for b in s.get("blocks", []):
            t = b.get("t")
            if t not in BLOCKS: e.append(f"section {k} block type {t}"); continue
            if t == "code":
                if not b.get("code") or not b.get("lang"): e.append(f"section {k} code block")
                if b.get("cap") is not None and not pair(b["cap"]): e.append(f"section {k} code caption")
                if b.get("code", "").count("\n") > 24: e.append(f"section {k} code too long")
                continue
            ss = b.get("s", [])
            if not ss or not all(pair(p) for p in ss): e.append(f"section {k} {t}: each sentence needs [en, vi]")
            sents += [p[0] for p in ss if pair(p)]
    text = " ".join(sents)
    n = len(re.findall(r"[A-Za-z0-9'’-]+", text))
    if not 600 <= n <= 1400: e.append(f"{n} words, want 650-1100")
    tk = x.get("takeaways", [])
    if not 3 <= len(tk) <= 6 or not all(pair(p) for p in tk): e.append("takeaways")
    terms = x.get("terms", [])
    if not 6 <= len(terms) <= 16: e.append(f"{len(terms)} terms")
    for v in terms:
        if not v.get("w") or not v.get("en") or not v.get("vi"): e.append(f"term {v.get('w')} incomplete"); continue
        f = v.get("f", v["w"])
        if not re.search(r"(?<![A-Za-z])" + re.escape(f) + r"(?![A-Za-z])", text, re.I): e.append(f"term form '{f}' not in text")
    qs = x.get("questions", [])
    if len(qs) != 4: e.append(f"{len(qs)} questions")
    for k, q in enumerate(qs, 1):
        if len(q.get("o", [])) != 4 or q.get("a") not in range(4) or not q.get("q") or not q.get("vi"): e.append(f"q{k} malformed")
    for r in x.get("ref", []):
        if not (pair(r) and r[1].startswith("https://")): e.append(f"ref {r}")
    iv = x.get("interview", [])
    if len(iv) != 2 or not all(pair(q.get("q")) and pair(q.get("a")) for q in iv): e.append("interview")
    return [f"{i}: {m}" for m in e], n


def main():
    files = [pathlib.Path(a) for a in sys.argv[1:]] or sorted(HERE.glob("*.json"))
    allp, errs, ids = [], [], Counter()
    for f in files:
        try: data = json.load(open(f))
        except Exception as ex: errs.append(f"{f.name}: invalid JSON: {ex}"); continue
        for x in data:
            er, n = check(x); errs += er; allp.append((x, n)); ids[x.get("id")] += 1
    errs += [f"{i}: duplicate id" for i, c in ids.items() if c > 1]
    print("\n".join(errs) or "OK")
    for x, n in sorted(allp, key=lambda p: p[0].get("id", "")): print(f"  {x.get('id')} {x.get('track')} L{x.get('level')} {n} words  {x.get('title')}")
    print(len(allp), "articles", "answers", dict(Counter(q["a"] for x, _ in allp for q in x.get("questions", []))))
    if errs or sys.argv[1:]: sys.exit(1 if errs else 0)
    out = [dict(x, words=n) for x, n in sorted(allp, key=lambda p: p[0]["id"])]
    for y in out:
        y["terms"] = [dict(v, f=v.get("f", v["w"])) for v in y["terms"]]
    (APP / "tech.js").write_text("window.TK=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";")
    print("wrote tech.js")
    # simpler B1-B2 rewrites of older articles (tools/tech/b1/tNN.json) -> tech-b1.js, keyed by id
    b1, berr = {}, []
    for f in sorted((HERE / "b1").glob("*.json")):
        for x in json.load(open(f)):
            er, n = check(x); berr += er; b1[x["id"]] = dict(x, words=n, terms=[dict(v, f=v.get("f", v["w"])) for v in x["terms"]])
    if berr: print("\n".join(berr)); sys.exit(1)
    (APP / "tech-b1.js").write_text("window.TKB=" + json.dumps(b1, ensure_ascii=False, separators=(",", ":")) + ";")
    print(f"wrote tech-b1.js ({len(b1)} articles)")


main()
