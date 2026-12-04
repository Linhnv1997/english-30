# Sentence drill data (tab "Dịch câu")

One file per day: `tools/sent/dNN.json` (NN = 01..30). It is a JSON array with exactly
13 objects, in the same order as that day's words in `data.js` (`KIT.days[NN-1].w`).
Each object annotates that word's example sentence `w[4]` (do NOT change the English).

```json
{
  "i": 0,
  "vi": "Buổi chụp ảnh cho bộ sưu tập mùa hè bắt đầu vào thứ Hai.",
  "g": [
    ["S", [["The", "det", "", 0], ["photo", "n", "chụp ảnh", 1], ["shoot", "n", "buổi", 1],
           ["for", "prep", "cho", 0], ["the", "det", "", 0], ["summer", "n", "mùa hè", 0], ["collection", "n", "bộ sưu tập", 0]]],
    ["V", [["starts", "v", "bắt đầu", 0]]],
    ["A", [["on", "prep", "vào", 0], ["Monday.", "n", "thứ Hai", 0]]]
  ]
}
```

- `i`: index of the word in the day (0..12).
- `vi`: natural Vietnamese translation of the whole sentence, the way a Vietnamese office
  worker would say it. Keep English tech terms that Vietnamese engineers normally keep
  (GPU, model, deploy, batch, QC, pipeline…).
- `g`: the sentence split into groups (sentence parts), in order. Each group = `[role, tokens]`.
  - role: `S` subject (Chủ ngữ), `V` predicate verb incl. auxiliaries/negation (Vị ngữ),
    `O` object (Tân ngữ), `C` complement after be/seem/become… (Bổ ngữ), `A` adverbial –
    time/place/manner/reason phrases, prepositional phrases attached to the verb (Trạng ngữ),
    `X` other: discourse markers, conjunctions joining clauses, greetings, "please" (Thành phần khác).
  - Analyse only the top level of the main clause. A whole object clause or a relative
    clause can stay inside one group (e.g. `I suggest | we test it with one studio first`
    → S, V, O). Imperatives have no S. Questions: keep word order, roles as normal.
  - token = `[text, pos, vi, key]`
    - `text`: the word exactly as in the sentence, punctuation attached
      (`"Monday."`, `"Just"`, `"confirm,"`, `"client's"`, `"'done'"`).
      **Joining all token texts with single spaces must give the original sentence exactly.**
    - `pos`: one of `n v adj adv pron det prep conj aux num part intj` (`part` = to-infinitive "to", "not").
      Verbs in all forms = `v` except auxiliaries (be/do/have as helpers, modals) = `aux`.
    - `vi`: short Vietnamese meaning of the word in this context (1–4 words). May be `""`
      only for articles/determiners with no natural translation (a, an, the).
    - `key`: `1` if the token is (part of) the day's target vocabulary word/phrase
      (any inflection: batch → "batches"), else `0`. Every sentence has ≥ 1 key token.

Validate: `python3 tools/sent/check.py tools/sent/d05.json` (no args = validate all and build `sent.js`).
