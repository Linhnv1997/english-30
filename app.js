(function(){
"use strict";
const K = window.KIT, $ = s => document.querySelector(s);
const LS = "en30-state", CFG = "en30-sync", DRAFT = "en30-drafts";
const GIST_FILE = "en30-progress.json";
const pad = n => String(n).padStart(2, "0");
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const LV = {Easy:"Dễ", Medium:"Trung bình", Hard:"Khó"};
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>';
const ICON = {
  today:'<path d="M4 6h16v14H4z"/><path d="M8 3v5M16 3v5M4 11h16"/>',
  cards:'<rect x="4" y="5" width="13" height="15" rx="2"/><path d="M8 3h11a1 1 0 0 1 1 1v13"/>',
  dict:'<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/>',
  pron:'<path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  prog:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  read:'<path d="M3 5.5C5.5 4 9 4 12 6c3-2 6.5-2 9-.5V19c-2.5-1.5-6-1.5-9 .5-3-2-6.5-2-9-.5z"/><path d="M12 6v13.5"/>',
  tech:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M10 10h4v4h-4zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  sent:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  listen:'<path d="M6 8.5a6 6 0 0 1 12 0c0 3.5-3.5 4.5-3.5 7.5a3 3 0 0 1-5.5 1.6"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0"/>'
};
const TABS = [["today","Hôm nay"],["cards","Thẻ từ"],["sent","Dịch câu"],["listen","Luyện nghe"],["read","Luyện đọc"],["tech","Học AI"],["dict","Nghe chép"],["pron","Phát âm"],["prog","Tiến độ"]];
const WORK = document.documentElement.classList.contains("work");
if (WORK) TABS.forEach(t => t[1] = {today:"Overview", cards:"Glossary", sent:"Drills", listen:"Audio", read:"Docs", tech:"AI Notes", dict:"Transcribe", pron:"Speech", prog:"Stats"}[t[0]]);

/* ---------- state: every record carries a timestamp t, merged per key (newest wins) ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
let S = load(LS, {items:{}});
let cfg = load(CFG, {});
let drafts = load(DRAFT, {});
const get = k => S.items[k];
function put(k, obj){ S.items[k] = Object.assign({}, obj, {t: Date.now()}); persist(); queueSync(); }
function persist(){ try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }
const saveCfg = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) {} };
const cur = () => (get("cur") || {}).v || 1;
const day = () => K.days[cur() - 1];
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const wst = (d, i) => (get(`w:${d}-${i}`) || {}).s || "";
const card = (d, i) => get(`c:${d}-${i}`);

/* ---------- spaced repetition (SM-2 style, like Anki) ---------- */
function schedule(c, r){            // r: 1 Lại, 2 Khó, 3 Được, 4 Dễ
  c = Object.assign({ivl:0, ef:2.5, reps:0, lap:0}, c || {});
  let {ivl, ef} = c;
  if (r === 1){ if (ivl > 0) c.lap++; ivl = 0; ef = Math.max(1.3, ef - 0.2); }
  else if (ivl === 0){ ivl = r === 2 ? 1 : r === 3 ? (c.reps ? 3 : 1) : 4; if (r === 4) ef += 0.15; }
  else {
    ivl = r === 2 ? Math.max(ivl + 1, Math.round(ivl * 1.2))
        : r === 3 ? Math.max(ivl + 1, Math.round(ivl * ef))
        : Math.max(ivl + 2, Math.round(ivl * ef * 1.3));
    ef = Math.max(1.3, ef + (r === 2 ? -0.15 : r === 4 ? 0.15 : 0));
  }
  c.ivl = ivl; c.ef = +ef.toFixed(2); if (r > 1) c.reps++;
  c.due = today() + ivl; c.first = c.first || today();
  return c;
}
const ivlLabel = n => n === 0 ? "<10 phút" : n === 1 ? "1 ngày" : n < 30 ? n + " ngày" : Math.round(n / 30) + " tháng";
function buildQueue(){
  const t = today(), due = [], fresh = [];
  let introduced = 0;
  K.days.forEach((d, di) => d.w.forEach((_, i) => {
    const c = card(di + 1, i);
    if (c){ if (c.first === t) introduced++; if (c.due <= t) due.push([di + 1, i, c.due]); }
    else if (di + 1 <= cur()) fresh.push([di + 1, i]);
  }));
  due.sort((a, b) => a[2] - b[2]);
  const limit = Math.max(0, (cfg.newPerDay || 13) - introduced);
  return {due: due.map(x => [x[0], x[1]]), fresh: fresh.slice(0, limit), freshTotal: fresh.length};
}
let Q = null, qi = 0, flipped = false, again = [];

/* ---------- GitHub Gist sync ---------- */
let syncState = {cls:"", msg:"Chưa bật đồng bộ"};
let syncTimer = null, syncing = false;
function setSync(cls, msg){ syncState = {cls, msg}; document.querySelectorAll("[data-sync]").forEach(e => { e.className = "chip " + cls; e.innerHTML = "<i></i>" + esc(msg); }); }
if (cfg.token) setSync("", "Đồng bộ đang bật");
async function gh(path, opt = {}){
  const r = await fetch("https://api.github.com" + path, Object.assign({cache:"no-store"}, opt, {headers:Object.assign({
    Authorization:"Bearer " + cfg.token, Accept:"application/vnd.github+json"}, opt.body ? {"Content-Type":"application/json"} : {})}));
  if (!r.ok){ const e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
  return r.json();
}
function merge(a, b){
  const out = Object.assign({}, a); let changed = false;
  for (const k in b){ if (!out[k] || (b[k].t || 0) > (out[k].t || 0)){ out[k] = b[k]; changed = true; } }
  return [out, changed];
}
async function sync(){
  if (!cfg.token || syncing || !navigator.onLine){ if (cfg.token && !navigator.onLine) setSync("err", "Đang offline, sẽ đồng bộ khi có mạng"); return; }
  syncing = true; setSync("busy", "Đang đồng bộ…");
  try {
    if (!cfg.gist){
      const list = await gh("/gists?per_page=100");
      const g = list.find(x => x.files && x.files[GIST_FILE]);
      if (g) cfg.gist = g.id;
      else cfg.gist = (await gh("/gists", {method:"POST", body:JSON.stringify({description:"English 30 days – progress", public:false, files:{[GIST_FILE]:{content:JSON.stringify(S)}}})})).id;
      saveCfg();
    }
    const g = await gh("/gists/" + cfg.gist);
    const f = g.files[GIST_FILE];
    let remote = {items:{}};
    if (f){ const txt = f.truncated ? await (await fetch(f.raw_url, {cache:"no-store"})).text() : f.content; try { remote = JSON.parse(txt); } catch (e) {} }
    const [mine, gotNew] = merge(S.items, remote.items || {});
    const [, remoteBehind] = merge(remote.items || {}, S.items);
    S.items = mine; persist();
    if (remoteBehind) await gh("/gists/" + cfg.gist, {method:"PATCH", body:JSON.stringify({files:{[GIST_FILE]:{content:JSON.stringify(S)}}})});
    cfg.last = Date.now(); saveCfg();
    setSync("ok", "Đã đồng bộ lúc " + new Date().toLocaleTimeString("vi-VN", {hour:"2-digit", minute:"2-digit"}));
    if (gotNew) refresh();
  } catch (e){
    if (e.status === 401) setSync("err", "Token sai hoặc đã hết hạn, vào Tiến độ để nhập lại");
    else if (e.status === 404){ cfg.gist = ""; saveCfg(); setSync("err", "Không thấy Gist, thử đồng bộ lại"); }
    else setSync("err", "Chưa đồng bộ được (" + (e.status || "mạng") + "), dữ liệu vẫn lưu trên máy");
  } finally { syncing = false; }
}
function queueSync(){ if (!cfg.token) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => { syncTimer = null; sync(); }, 2500); }
// Re-render with data pulled from the other device, without disturbing a card mid-review or text being typed.
let pendingRender = false;
function refresh(){
  const a = document.activeElement;
  if (a && /INPUT|TEXTAREA/.test(a.tagName)){ pendingRender = true; return; }
  if (tab === "listen" && lcur) return;   // re-rendering would restart the lesson audio
  pendingRender = false;
  if (!(tab === "cards" && cmode === "review" && Q && qi < Q.length)) Q = null;
  if (!(tab === "cards" && (deck === "v3" || deck === "ph") && vmode === "review" && VQ && vqi < VQ.length)) VQ = null;
  render();
}
document.addEventListener("focusout", () => { if (pendingRender) setTimeout(refresh, 0); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") sync();
  else if (syncTimer){ clearTimeout(syncTimer); syncTimer = null; sync(); }
});
let lastFocusSync = 0;
window.addEventListener("focus", () => { if (Date.now() - lastFocusSync > 5000){ lastFocusSync = Date.now(); sync(); } });
window.addEventListener("online", sync);
setInterval(() => { if (document.visibilityState === "visible" && !syncTimer) sync(); }, 20000);

/* ---------- audio ---------- */
const player = $("#player");
let playingBtn = null;
function play(src, btn, rate){
  if (playingBtn) playingBtn.classList.remove("on");
  player.src = src; player.playbackRate = rate || 1;
  player.play().catch(() => {});
  playingBtn = btn || null; if (btn) btn.classList.add("on");
}
player.onended = player.onpause = () => { if (playingBtn){ playingBtn.classList.remove("on"); playingBtn = null; } };
const wAudio = (d, i) => `audio/w/${pad(d)}-${pad(i)}.mp3`;

/* ---------- views ---------- */
let tab = location.hash.slice(1) || (WORK ? "tech" : "today");
if (!TABS.some(t => t[0] === tab)) tab = "today";
let cmode = "review", filter = "all", ui = {rate:1};

function setDay(n){ n = Math.min(30, Math.max(1, n)); if (n !== cur()){ put("cur", {v:n}); Q = null; ui.res = null; } render(); scrollTo(0, 0); }
$("#prev").onclick = () => setDay(cur() - 1);
$("#next").onclick = () => setDay(cur() + 1);

function dueCount(){ const q = buildQueue(), v = vReviewCounts(); return q.due.length + q.fresh.length + v.due + v.fresh; }
function renderTabs(){
  const n = dueCount();
  $("#tabs").innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>${l}${k === "cards" && n ? `<span class="badge">${n}</span>` : ""}</button>`).join("");
}
const known = d => K.days[d - 1].w.filter((_, i) => wst(d, i) === "k").length;

function vToday(){
  const d = day(), n = cur(), st = get("d:" + n) || {}, q = buildQueue();
  const steps = [
    ["15′", "Ôn thẻ từ", `${q.due.length} thẻ cần ôn · ${q.fresh.length} thẻ mới · ${known(n)}/13 từ hôm nay đã biết`, "cards"],
    ["30′", "Nghe chép bài của ngày", st.score != null ? `Điểm cao nhất ${st.score}%` : "Chưa chép", "dict"],
    ["30′", "Nghe rộng + shadowing", esc(K.weeks[d.wk][1]), null],
    ["35′", "Luyện nói với voice bot", `Gõ “Day ${n}” cho bot`, null],
    ["10′", "Ôn lại thẻ sai, bấm Xong ngày", "", null],
  ];
  return `
  <div class="card">
    <div class="row" style="justify-content:space-between"><span class="tag">Tuần ${d.wk} · ${esc(K.weeks[d.wk][0])}</span><span data-sync class="chip ${syncState.cls}"><i></i>${esc(syncState.msg)}</span></div>
    <h2>${esc(d.t)}</h2>
    <div class="steps">${steps.map(s => `<div class="step"><span class="min">${s[0]}</span><div class="txt"><b>${s[1]}</b>${s[2] ? `<div class="mute">${s[2]}</div>` : ""}</div>${s[3] ? `<button class="btn sm go" data-go="${s[3]}">Mở</button>` : ""}</div>`).join("")}</div>
  </div>
  <div class="card">
    <h3>Tình huống nói hôm nay</h3>
    <div class="speak">${esc(d.sp)}</div>
    <p class="mute">Mở voice bot, gõ <b>Day ${n}</b>. Cuối tuần 1, 2, 3: gõ <b>Story 1 / 2 / 3</b> để luyện kể dự án trong CV.</p>
  </div>
  <button class="btn ${st.done ? "" : "pri"}" id="done">${st.done ? "✓ Đã xong ngày " + n + " · bấm để bỏ" : "Đánh dấu xong ngày " + n}</button>`;
}

function vCards(){
  const dk = `<div class="seg" role="group" aria-label="Bộ thẻ">${[["d30","Lộ trình 30 ngày"],["ph","Cụm từ"],["v3","3000 từ"]].map(([k, l]) => `<button data-deck="${k}" aria-pressed="${deck === k}">${l}</button>`).join("")}</div>`;
  if (deck === "v3" || deck === "ph") return dk + vV3();
  return dk + vCards30();
}
function vCards30(){
  const seg = `<div class="seg" role="group" aria-label="Chế độ">${[["review","Ôn thẻ"],["list","Danh sách ngày " + cur()]].map(([k, l]) => `<button data-cm="${k}" aria-pressed="${cmode === k}">${l}</button>`).join("")}</div>`;
  if (cmode === "list") return seg + vList();
  if (!Q){ const b = buildQueue(); Q = b.due.concat(b.fresh); Q.freshTotal = b.freshTotal; qi = 0; flipped = false; again = []; }
  if (qi >= Q.length && again.length){ Q = Q.concat(again); again = []; }
  if (qi >= Q.length){
    const b = buildQueue();
    return seg + `<div class="card empty"><b>Xong phần ôn hôm nay</b>
      <p class="mute">${b.freshTotal ? `Còn ${b.freshTotal} thẻ mới, đã đủ giới hạn ${cfg.newPerDay || 13} thẻ mới mỗi ngày.` : `Đã học hết thẻ tới ngày ${cur()}. Chuyển sang ngày sau để mở thêm 13 thẻ.`}</p>
      ${b.freshTotal ? `<button class="btn" id="more">Học thêm 13 thẻ mới</button>` : ""}</div>`;
  }
  const [dn, i] = Q[qi], w = K.days[dn - 1].w[i], c = card(dn, i);
  const isNew = !c;
  const prev = r => ivlLabel(schedule(c, r).ivl);
  return seg + `
  <div class="card flash" id="flash" role="button" tabindex="0" aria-label="Lật thẻ">
    <div class="tags"><span class="tag ${w[0]}">${LV[w[0]]}</span><span class="row" style="gap:4px">${isNew ? '<span class="tag new">Mới</span>' : ""}${w[5] !== "Chung" ? `<span class="tag src">${esc(w[5])}</span>` : ""}<span class="tag">Ngày ${dn}</span></span></div>
    <div class="term">${esc(w[1])}</div><div class="pos">${esc(w[2])}</div>
    ${flipped ? `<hr><div class="vi">${esc(w[3])}</div><div class="ex">${esc(w[4])}</div>` : `<div class="hint">Nghĩ nghĩa của từ, rồi chạm để lật</div>`}
    <div class="count">${qi + 1}/${Q.length + again.length}</div>
  </div>
  <div class="row"><button class="btn grow" id="say">🔊 Nghe từ + ví dụ</button></div>
  ${flipped ? `<div class="rate">
    <button class="r1" data-r="1">Lại<small>${prev(1)}</small></button>
    <button class="r2" data-r="2">Khó<small>${prev(2)}</small></button>
    <button class="r3" data-r="3">Được<small>${prev(3)}</small></button>
    <button class="r4" data-r="4">Dễ<small>${prev(4)}</small></button></div>`
  : `<button class="btn pri" id="flip">Xem nghĩa</button>`}
  <div class="kbdhint"><kbd>Space</kbd> lật · <kbd>1</kbd>–<kbd>4</kbd> chấm · <kbd>R</kbd> nghe</div>`;
}
function vList(){
  const n = cur(), d = day();
  const items = d.w.map((w, i) => ({w, i, st: wst(n, i)})).filter(x => filter === "all" || (filter === "todo" ? x.st !== "k" : x.w[0] === filter));
  return `<div class="seg" role="group" aria-label="Lọc">${[["all","Tất cả"],["todo","Chưa thuộc"],["Easy","Dễ"],["Medium","TB"],["Hard","Khó"]].map(([k, l]) => `<button data-f="${k}" aria-pressed="${filter === k}">${l}</button>`).join("")}</div>
  <div class="card"><p class="mute">Chạm vòng tròn để đổi: ✓ đã biết → ~ đang học → ✗ chưa. Chấm thẻ ở chế độ Ôn thẻ cũng tự cập nhật.</p>
  <div class="wl">${items.map(({w, i, st}) => `
    <div class="wi"><button class="dot ${st}" data-cyc="${i}" aria-label="Đổi trạng thái ${esc(w[1])}">${st === "k" ? "✓" : st === "l" ? "~" : st === "n" ? "✗" : ""}</button>
    <div class="t"><b>${esc(w[1])} <span class="mute">(${esc(w[2])})</span></b><small>${esc(w[3])}</small><small><i>${esc(w[4])}</i></small></div>
    <div class="row" style="flex-direction:column;gap:6px;align-items:flex-end"><span class="tag ${w[5] === "Chung" ? w[0] : "src"}">${w[5] === "Chung" ? LV[w[0]] : esc(w[5])}</span><button class="play" data-wa="${i}" aria-label="Nghe ${esc(w[1])}">${PLAY}</button></div></div>`).join("") || '<p class="mute">Không có từ nào trong mục này.</p>'}</div></div>`;
}

function norm(s){ return s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9'\s-]/g, " ").replace(/-/g, " ").split(/\s+/).filter(Boolean); }
function score(ref, hyp){
  const a = norm(ref), b = norm(hyp), m = a.length, n = b.length;
  const L = Array.from({length:m + 1}, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hit = new Array(m).fill(false); let i = 0, j = 0;
  while (i < m && j < n){ if (a[i] === b[j]){ hit[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  let k = 0;
  const html = ref.split(/\s+/).map(w => { const t = norm(w); let ok = true; t.forEach(() => { if (!hit[k]) ok = false; k++; }); return t.length ? `<span class="${ok ? "hit" : "miss"}">${esc(w)}</span>` : esc(w); }).join(" ");
  return {pct: m ? Math.round(100 * L[0][0] / Math.max(m, n)) : 0, html};
}
function vDict(){
  const n = cur(), d = day(), st = get("d:" + n) || {}, r = ui.res;
  return `
  <div class="card">
    <h3>Bài nghe ngày ${n}</h3>
    <audio id="aud" controls preload="metadata" src="audio/day${pad(n)}.mp3"></audio>
    <div class="row"><span class="mute">Tốc độ</span><div class="seg grow" role="group" aria-label="Tốc độ">${[0.75, 0.9, 1, 1.15].map(v => `<button data-rate="${v}" aria-pressed="${ui.rate === v}">${v}×</button>`).join("")}</div></div>
    <div class="row"><button class="btn sm" data-seek="-5">⟲ 5 giây</button><button class="btn sm" data-seek="-2">⟲ 2 giây</button><button class="btn sm grow" id="pp">Phát / dừng</button></div>
  </div>
  <div class="card">
    <h3>Chép lại những gì bạn nghe</h3>
    <textarea id="txt" placeholder="Nghe từng đoạn, dừng lại và gõ. Không cần đúng dấu câu hay viết hoa." autocapitalize="off" autocorrect="off" spellcheck="false">${esc(drafts[n] || "")}</textarea>
    <div class="row"><button class="btn pri grow" id="check">Chấm điểm</button><button class="btn" id="clear">Xoá</button></div>
    ${st.score != null ? `<div class="mute">Điểm cao nhất: <b>${st.score}%</b> · mục tiêu ≥ 90%</div>` : ""}
  </div>
  ${r ? `<div class="card" id="result"><div class="row"><span class="score">${r.pct}%</span><span class="mute grow">số từ đúng so với bài gốc. Từ gạch đỏ là từ bị sót hoặc nghe sai.</span></div><div class="diff">${r.html}</div></div>` : ""}
  <div class="card">
    <h3>Nghe từng câu</h3>
    <p class="mute">Câu bị làm mờ. Bấm ▶ để nghe riêng câu đó (theo tốc độ đã chọn), chạm vào chữ để xem đáp án.</p>
    <ol class="sents">${d.s.map((s, i) => `<li><button class="play" data-sent="${i}" aria-label="Nghe câu ${i + 1}">${PLAY}</button><span class="blur" data-reveal>${esc(s)}</span></li>`).join("")}</ol>
  </div>`;
}

function vPron(){
  return `<div class="card"><h3>30 tên công nghệ hay bị nghe nhầm</h3><p class="mute">Mỗi file đọc tên 2 lần rồi đọc câu ví dụ. Tick ✓ khi nghe là nhận ra ngay.</p>
  <div class="wl">${K.pron.map((p, i) => { const on = (get("p:" + i) || {}).v; return `<div class="pi"><button class="play" data-pron="${i}" aria-label="Nghe ${esc(p[0])}">${PLAY}</button>
  <div class="t"><b>${esc(p[0])}</b><small>đọc: <b>${esc(p[1])}</b> · ${esc(p[2])}</small><small><i>${esc(p[3])}</i></small></div>
  <button class="dot ${on ? "k" : ""}" data-pk="${i}" aria-label="Đã nhận ra ${esc(p[0])}">${on ? "✓" : ""}</button></div>`; }).join("")}</div></div>`;
}

function vProg(){
  let tot = 0, done = 0, sc = [], last = null, started = 0, mature = 0;
  const lv = {Easy:[0,0], Medium:[0,0], Hard:[0,0]}, src = {};
  K.days.forEach((d, di) => {
    d.w.forEach((w, i) => {
      const k = wst(di + 1, i) === "k", c = card(di + 1, i);
      if (c){ started++; if (c.ivl >= 21) mature++; }
      lv[w[0]][1]++; if (k){ tot++; lv[w[0]][0]++; }
      const sk = w[5] === "Chung" ? "Chung" : w[5].includes("JD") ? "JD" : w[5].includes("CV") ? "CV" : "Sản phẩm";
      src[sk] = src[sk] || [0, 0]; src[sk][1]++; if (k) src[sk][0]++;
    });
    const st = get("d:" + (di + 1)) || {};
    if (st.done) done++;
    if (st.score != null){ sc.push(st.score); if (!last || st.t > last[2]) last = [di + 1, st.score, st.t]; }
  });
  const avg = sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : null;
  const pron = K.pron.filter((_, i) => (get("p:" + i) || {}).v).length;
  const weeks = [1, 2, 3, 4].map(w => { const ds = K.days.map((d, i) => [d, i + 1]).filter(([d]) => d.wk === w);
    return `<div class="wk">Tuần ${w} · ${esc(K.weeks[w][0])}</div><div class="cal">${ds.map(([, n]) => `<button class="${(get("d:" + n) || {}).done ? "done" : ""} ${n === cur() ? "cur" : ""}" data-day="${n}" aria-label="Ngày ${n}">${n}</button>`).join("")}</div>`; }).join("");
  return `
  <div class="card"><h3>Tổng quan</h3>
    <div class="stats"><div class="stat"><b>${tot}</b><span>/390 từ đã biết · mục tiêu 330</span></div><div class="stat"><b>${done}</b><span>/30 ngày xong</span></div><div class="stat"><b>${avg == null ? "–" : avg + "%"}</b><span>điểm chép TB · mục tiêu 90%</span></div></div>
    <div class="bar" aria-label="Tiến độ từ vựng"><i style="width:${(tot / 390 * 100).toFixed(1)}%"></i></div>
    <p class="mute">Thẻ đã học ${started}/390 · thẻ nhớ lâu (khoảng ôn ≥ 21 ngày) ${mature} · phát âm ${pron}/30${last ? ` · lần chép gần nhất: ngày ${last[0]}, ${last[1]}%` : ""}</p>
  </div>
  <div class="card"><h3>Lịch 30 ngày</h3><p class="mute">Chạm một ngày để chuyển tới ngày đó.</p>${weeks}</div>
  <div class="card"><h3>Từ đã biết</h3>
    <table class="t"><tr><th>Mức độ</th><th>Đã biết</th><th>Tổng</th></tr>${Object.entries(lv).map(([l, v]) => `<tr><td>${LV[l]}</td><td>${v[0]}</td><td>${v[1]}</td></tr>`).join("")}</table>
    <table class="t"><tr><th>Nguồn</th><th>Đã biết</th><th>Tổng</th></tr>${Object.entries(src).map(([k, v]) => `<tr><td>${k}</td><td>${v[0]}</td><td>${v[1]}</td></tr>`).join("")}</table>
  </div>
  ${vSummary()}
  ${tkSummary()}
  ${vSync()}
  <div class="card"><h3>Dùng offline</h3>
    <p class="mute">Tải sẵn toàn bộ audio (khoảng 25 MB) để học khi không có mạng.</p>
    <div class="row"><button class="btn" id="offline">Tải audio về máy</button><span class="mute" id="offmsg"></span></div>
  </div>
  <div class="card"><h3>Sao lưu</h3>
    <div class="row"><button class="btn sm" id="export">Xuất file sao lưu</button><label class="btn sm" for="importf">Nhập file sao lưu</label><input type="file" id="importf" accept="application/json" hidden></div>
    <div class="row"><span class="mute">Số thẻ mới mỗi ngày</span><div class="seg grow" role="group" aria-label="Số thẻ mới">${[10, 13, 20, 30].map(v => `<button data-np="${v}" aria-pressed="${(cfg.newPerDay || 13) === v}">${v}</button>`).join("")}</div></div>
  </div>`;
}
function tkSummary(){
  let read = 0, q = 0, pts = 0; for (const k in S.items) if (k.startsWith("tk:")){ const r = S.items[k]; if (r.read) read++; if (r.best != null){ q++; pts += r.best; } }
  const tot = window.TK ? window.TK.length : 26;
  return `<div class="card"><h3>Kiến thức AI Engineer</h3>
    <div class="stats"><div class="stat"><b>${read}</b><span>/${tot} bài đã đọc</span></div><div class="stat"><b>${q}</b><span>bài đã làm quiz</span></div><div class="stat"><b>${q ? Math.round(pts / q / 4 * 100) + "%" : "–"}</b><span>đúng ở quiz</span></div></div>
    <div class="bar" aria-label="Tiến độ đọc bài kỹ thuật"><i style="width:${(read / tot * 100).toFixed(1)}%"></i></div>
    <button class="btn sm" data-go="tech">Mở tab Học AI</button></div>`;
}
function vSync(){
  if (cfg.token) return `<div class="card"><h3>Đồng bộ máy tính ↔ điện thoại</h3>
    <span data-sync class="chip ${syncState.cls}"><i></i>${esc(syncState.msg)}</span>
    <p class="mute">Tiến độ lưu trong một Gist bí mật trên GitHub của bạn. App tự đồng bộ khi mở, khi chuyển ứng dụng và vài giây sau mỗi thay đổi.</p>
    <div class="row"><button class="btn sm pri" id="syncnow">Đồng bộ ngay</button><button class="btn sm" id="logout">Tắt đồng bộ trên máy này</button></div></div>`;
  return `<div class="card"><h3>Đồng bộ máy tính ↔ điện thoại</h3>
    <p class="mute">Làm một lần trên mỗi thiết bị, dùng cùng một token:</p>
    <ol class="how">
      <li>Mở <a href="https://github.com/settings/tokens/new?scopes=gist&description=English%2030%20sync" target="_blank" rel="noopener">github.com/settings/tokens/new</a> (token loại classic).</li>
      <li>Chỉ tick quyền <b>gist</b>, chọn hạn 90 ngày, bấm Generate.</li>
      <li>Copy token (bắt đầu bằng <code>ghp_</code>), dán vào ô dưới.</li>
    </ol>
    <label for="tok" class="mute">Token GitHub (chỉ quyền gist)</label>
    <input id="tok" type="password" autocomplete="off" placeholder="ghp_…">
    <button class="btn pri" id="savetok">Bật đồng bộ</button>
    <p class="mute">Token chỉ lưu trên thiết bị này và chỉ đọc/ghi được Gist, không đụng tới code hay repo.</p></div>`;
}

/* ---------- 3000 workplace + TOEIC words (separate deck, loaded on demand) ---------- */
// Status per word: none = chưa biết (default), "n" = đã xem, vẫn chưa biết, "l" = đang học (goes into review), "k" = đã biết.
let deck = (() => { try { return localStorage.getItem("en30-deck") || "d30"; } catch (e) { return "d30"; } })();
let V = null, vLoading = false, vmode = "check", vsrc = "all", psrc = "all", vtopic = "all", vstat = "all", vq = "", vshow = 40;
let vFlip = false, vUndo = [], VQ = null, vqi = 0, vAgain = [];
const VST = {"": "Chưa biết", n: "Chưa biết", l: "Đang học", k: "Đã biết"};
const vst = id => (get("v:" + id) || {}).s || "";
const vAudio = id => `audio/v/${String(id).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.mp3`;
function loadV(){
  if (V || vLoading) return; vLoading = true;
  const s = document.createElement("script"); s.src = "vocab3000.js";
  s.onload = () => { V = window.V3.map(r => ({id:r[1], w:r[1], pos:r[2], ipa:r[3], vi:r[4], ex:r[5], tp:r[6], src:r[7], sp:r[8] || ""})); spToV(); render(); };
  s.onerror = () => { vLoading = false; const el = $("#vload"); if (el) el.textContent = "Chưa tải được bộ từ. Kiểm tra mạng rồi mở lại tab."; };
  document.head.appendChild(s);
}
const isPh = src => /Phrase|Chunk|Spoken/.test(src);
// "Cụm từ" deck: meeting phrases, everyday chunks and fast-speech forms; "3000 từ" deck: single words
const vSrcOk = v => deck === "ph" ? isPh(v.src) && (psrc === "all" || v.src === psrc) : !isPh(v.src) && (vsrc === "all" || v.src.includes(vsrc));
const vMatch = v => vSrcOk(v) && (vtopic === "all" || v.tp === vtopic);
function vReviewCounts(){                 // works from synced items alone, so the tab badge needs no word data
  const t = today(); let due = 0, fresh = 0, intro = 0;
  for (const k in S.items){
    if (k.startsWith("v:") && S.items[k].s === "l"){ const c = get("vc:" + k.slice(2)); if (!c) fresh++; else if (c.due <= t) due++; }
    else if (k.startsWith("vc:") && S.items[k].first === t) intro++;
  }
  return {due, fresh: Math.min(fresh, Math.max(0, (cfg.v3new || 20) - intro))};
}
function buildVQueue(){
  const t = today(), due = [], fresh = []; let intro = 0;
  V.forEach(v => { const c = get("vc:" + v.id); if (c && c.first === t) intro++;
    if (vst(v.id) !== "l" || !vMatch(v)) return;
    if (!c) fresh.push(v); else if (c.due <= t) due.push([v, c.due]); });
  due.sort((a, b) => a[1] - b[1]);
  return due.map(x => x[0]).concat(fresh.slice(0, Math.max(0, (cfg.v3new || 20) - intro)));
}
const TOPIC_VI = {"Office & admin":"Văn phòng","Meetings & communication":"Họp & giao tiếp","Finance & accounting":"Tài chính",
  "Sales & marketing":"Bán hàng & marketing","HR & careers":"Nhân sự","Customers & service":"Khách hàng","Production & logistics":"Sản xuất & kho vận",
  "Travel & events":"Đi lại & sự kiện","Technology":"Công nghệ","Law & contracts":"Pháp lý & hợp đồng","Property & facilities":"Cơ sở vật chất","General":"Chung",
  "Meeting: opening & agenda":"Họp: mở đầu & agenda","Meeting: opinions":"Họp: nêu ý kiến","Meeting: agreeing & disagreeing":"Họp: đồng ý & phản đối",
  "Meeting: clarifying":"Họp: hỏi lại cho rõ","Meeting: turns & interrupting":"Họp: xin lời & ngắt lời","Meeting: action items":"Họp: chốt việc cần làm",
  "Meeting: closing":"Họp: kết thúc","Deadlines & scheduling":"Deadline & lịch","Problems & risks":"Sự cố & rủi ro","Presenting & explaining":"Trình bày",
  "Negotiating & decisions":"Thương lượng & quyết định","Email & abbreviations":"Email & viết tắt","Online calls":"Họp online","Small talk":"Nói chuyện xã giao",
  "Status updates":"Báo cáo tiến độ",
  "Chunks: everyday responses":"Đáp lời hằng ngày","Chunks: work verbs":"Động từ công việc","Chunks: time & planning":"Thời gian & kế hoạch",
  "Chunks: opinions & hedging":"Nêu ý kiến, nói giảm","Chunks: asking & requesting":"Hỏi & nhờ vả","Chunks: linking ideas":"Nối ý",
  "Reduced: going to / want to":"Nói nhanh: gonna, wanna…","Reduced: you & your":"Nói nhanh: didja, whatcha…","Reduced: have & of":"Nói nhanh: shoulda, kinda…",
  "Reduced: contractions":"Rút gọn: I'll, there's…","Linking sounds":"Nối âm","Fast phrases at work":"Câu nói nhanh ở chỗ làm"};
const SRC_VI = {TOEIC:"TOEIC", Business:"Business", Core:"Thông dụng", Phrase:"Cụm họp & công việc", Chunk:"Cụm thông dụng", Spoken:"Nói nhanh"};
function vFilters(){
  const ph = deck === "ph", sel = ph ? psrc : vsrc;
  const srcs = ph ? [["all","Mọi loại cụm"],["Spoken","Nói nhanh: wanna, gonna…"],["Chunk","Cụm thông dụng"],["Phrase","Cụm họp & công việc"]]
                  : [["all","Mọi nguồn"],["TOEIC","TOEIC"],["Business","Business"],["Core","Thông dụng"]];
  const topics = [...new Set(V.filter(vSrcOk).map(v => v.tp))];
  if (vtopic !== "all" && !topics.includes(vtopic)) vtopic = "all";
  return `<div class="row"><select id="vsrc" class="btn sm grow" aria-label="Loại">${srcs.map(([k, l]) => `<option value="${k}" ${sel === k ? "selected" : ""}>${l}</option>`).join("")}</select>
  <select id="vtopic" class="btn sm grow" aria-label="Chủ đề"><option value="all">Mọi chủ đề</option>${topics.map(k => `<option value="${esc(k)}" ${vtopic === k ? "selected" : ""}>${esc(TOPIC_VI[k] || k)}</option>`).join("")}</select></div>`;
}
function vCounts(){
  const c = {u:0, l:0, k:0}; V.forEach(v => { if (!vMatch(v)) return; const s = vst(v.id); if (s === "l") c.l++; else if (s === "k") c.k++; else c.u++; }); return c;
}
function vPos(v){
  if (v.sp) return `<div class="pos sp">nghe như <b>${esc(v.sp)}</b>${v.ipa ? " " + esc(v.ipa) : ""}</div>`;
  return `<div class="pos">${v.ipa ? esc(v.ipa) + " · " : ""}${v.pos === "phrase" ? "cụm từ" : esc(v.pos)}</div>`;
}
function vRow(v){
  const s = vst(v.id);
  return `<div class="wi"><button class="play" data-va="${esc(v.id)}" aria-label="Nghe ${esc(v.w)}">${PLAY}</button>
    <div class="t"><b>${esc(v.w)} <span class="mute">${v.sp ? "nghe như " + esc(v.sp) : v.ipa ? esc(v.ipa) + " · " + esc(v.pos) : "cụm từ"}</span></b><small>${esc(v.vi)}</small><small><i>${esc(v.ex)}</i></small></div>
    <div class="seg vs" role="group" aria-label="Trạng thái ${esc(v.w)}">${[["l","~"],["k","✓"]].map(([k, l]) => `<button data-vset="${esc(v.id)}|${k}" aria-pressed="${s === k}" title="${VST[k]}">${l}</button>`).join("")}</div></div>`;
}
function vV3(){
  if (!V){ loadV(); return `<div class="card empty" id="vload"><b>Đang tải 3000 từ…</b><p class="mute">Lần đầu mất vài giây.</p></div>`; }
  const c = vCounts(), rq = vmode === "review" && VQ ? VQ.length - vqi + vAgain.length : buildVQueue().length;
  const nWords = V.filter(v => !isPh(v.src)).length;
  const partial = nWords < 3000 ? ` · <span title="Phần còn lại sẽ tự bổ sung, trạng thái đã chọn được giữ nguyên">đã có ${nWords}/3000 từ + ${V.length - nWords} cụm từ</span>` : "";
  const head = `<div class="seg" role="group" aria-label="Chế độ học">${[["check","Kiểm tra"],["review","Ôn tập" + (rq ? ` (${rq})` : "")],["browse","Tra cứu"]].map(([k, l]) => `<button data-vm="${k}" aria-pressed="${vmode === k}">${l}</button>`).join("")}</div>
  ${vFilters()}
  <p class="mute"><b style="color:var(--no)">${c.u}</b> chưa biết · <b style="color:var(--mid)">${c.l}</b> đang học · <b style="color:var(--ok)">${c.k}</b> đã biết${partial}</p>`;
  if (vmode === "browse"){
    const q = vq.trim().toLowerCase();
    const list = V.filter(v => vMatch(v) && (vstat === "all" || (vstat === "u" ? !["l","k"].includes(vst(v.id)) : vst(v.id) === vstat)) && (!q || v.w.includes(q) || v.vi.toLowerCase().includes(q)));
    return head + `<div class="card">
      <input type="text" id="vq" placeholder="Tìm từ tiếng Anh hoặc nghĩa tiếng Việt" value="${esc(vq)}" autocapitalize="off" autocomplete="off">
      <div class="seg" role="group" aria-label="Lọc trạng thái">${[["all","Tất cả"],["u","Chưa biết"],["l","Đang học"],["k","Đã biết"]].map(([k, l]) => `<button data-vst="${k}" aria-pressed="${vstat === k}">${l}</button>`).join("")}</div>
      <p class="mute">${list.length} từ · bấm <b>~</b> để đưa vào ôn tập, <b>✓</b> nếu đã biết, bấm lại để bỏ.</p>
      <div class="wl">${list.slice(0, vshow).map(vRow).join("")}</div>
      ${list.length > vshow ? `<button class="btn" id="vmore">Xem thêm ${Math.min(40, list.length - vshow)} từ</button>` : ""}</div>`;
  }
  if (vmode === "check"){
    const v = V.find(x => vMatch(x) && !vst(x.id));
    if (!v) return head + `<div class="card empty"><b>Đã kiểm tra hết từ trong mục này</b><p class="mute">Đổi nguồn hoặc chủ đề, hoặc qua Tra cứu để xem lại những từ đã đánh dấu chưa biết.</p></div>`;
    return head + `
    <div class="card flash" id="vflash" role="button" tabindex="0" aria-label="Lật thẻ">
      <div class="tags"><span class="tag">${esc(TOPIC_VI[v.tp] || v.tp)}</span><span class="row" style="gap:4px">${v.src.split(",").map(s => `<span class="tag src">${SRC_VI[s] || s}</span>`).join("")}</span></div>
      <div class="term">${esc(v.w)}</div>${vPos(v)}
      ${vFlip ? `<hr><div class="vi">${esc(v.vi)}</div><div class="ex">${esc(v.ex)}</div>` : `<div class="hint">Bạn có biết từ này không? Chạm để xem nghĩa</div>`}
      <div class="count">còn ${c.u}</div>
    </div>
    <div class="row"><button class="btn grow" id="vsay">🔊 Nghe phát âm</button>${vUndo.length ? `<button class="btn" id="vundo">↶ Hoàn tác</button>` : ""}</div>
    <div class="rate" style="grid-template-columns:repeat(3,1fr)">
      <button class="r1" data-vt="n">Chưa biết<small>để sau</small></button>
      <button class="r2" data-vt="l">Đang học<small>đưa vào ôn</small></button>
      <button class="r3" data-vt="k">Đã biết<small>bỏ qua</small></button></div>
    <div class="kbdhint"><kbd>Space</kbd> lật · <kbd>1</kbd> chưa biết · <kbd>2</kbd> đang học · <kbd>3</kbd> đã biết · <kbd>R</kbd> nghe</div>`;
  }
  if (!VQ){ VQ = buildVQueue(); vqi = 0; vAgain = []; vFlip = false; }
  if (vqi >= VQ.length && vAgain.length){ VQ = VQ.concat(vAgain); vAgain = []; }
  if (vqi >= VQ.length) return head + `<div class="card empty"><b>Không còn thẻ cần ôn</b><p class="mute">${c.l ? `Mỗi ngày mở tối đa ${cfg.v3new || 20} từ đang học mới. Quay lại ngày mai, hoặc đổi số này ở tab Tiến độ.` : "Vào Kiểm tra hoặc Tra cứu, chọn “Đang học” cho những từ muốn học."}</p></div>`;
  const v = VQ[vqi], cd = get("vc:" + v.id), pv = r => ivlLabel(schedule(cd, r).ivl);
  return head + `
  <div class="card flash" id="vflash" role="button" tabindex="0" aria-label="Lật thẻ">
    <div class="tags"><span class="tag">${esc(TOPIC_VI[v.tp] || v.tp)}</span>${cd ? "" : '<span class="tag new">Mới</span>'}</div>
    <div class="term">${esc(v.w)}</div>${vPos(v)}
    ${vFlip ? `<hr><div class="vi">${esc(v.vi)}</div><div class="ex">${esc(v.ex)}</div>` : `<div class="hint">Nghĩ nghĩa của từ, rồi chạm để lật</div>`}
    <div class="count">${vqi + 1}/${VQ.length + vAgain.length}</div>
  </div>
  <div class="row"><button class="btn grow" id="vsay">🔊 Nghe phát âm</button>${vFlip ? `<button class="btn" data-vset="${esc(v.id)}|k">✓ Đã biết rồi</button>` : ""}</div>
  ${vFlip ? `<div class="rate">${[1, 2, 3, 4].map(r => `<button class="r${r}" data-vr="${r}">${["Lại","Khó","Được","Dễ"][r - 1]}<small>${pv(r)}</small></button>`).join("")}</div>`
  : `<button class="btn pri" id="vflip">Xem nghĩa</button>`}
  <div class="kbdhint"><kbd>Space</kbd> lật · <kbd>1</kbd>–<kbd>4</kbd> chấm · <kbd>R</kbd> nghe</div>`;
}
function vTriage(s){
  const v = V.find(x => vMatch(x) && !vst(x.id)); if (!v) return;
  vUndo.push(v.id); if (vUndo.length > 20) vUndo.shift();
  put("v:" + v.id, {s}); vFlip = false; render();
}
function vRate(r){
  const v = VQ[vqi], c = schedule(get("vc:" + v.id), r);
  put("vc:" + v.id, c);
  if (c.ivl >= 21) put("v:" + v.id, {s:"k"});        // remembered for 3 weeks: count as known
  if (r === 1) vAgain.push(v);
  vqi++; vFlip = false; render();
}
function vFlipCard(){
  vFlip = !vFlip; render();
  if (vFlip){ const v = vmode === "check" ? V.find(x => vMatch(x) && !vst(x.id)) : VQ && VQ[vqi]; if (v) play(vAudio(v.id)); }
}
function vSummary(){
  let l = 0, k = 0; for (const key in S.items) if (key.startsWith("v:")){ const s = S.items[key].s; if (s === "l") l++; else if (s === "k") k++; }
  return `<div class="card"><h3>3000 từ + cụm từ công việc</h3>${window.V3 && window.V3.filter(r => !isPh(r[7])).length < 3000 ? `<p class="mute">Đã có ${window.V3.filter(r => !isPh(r[7])).length}/3000 từ, phần còn lại đang được bổ sung.</p>` : ""}
    <div class="stats"><div class="stat"><b>${k}</b><span>đã biết</span></div><div class="stat"><b>${l}</b><span>đang học</span></div><div class="stat"><b>${(window.V3 ? window.V3.length : 3000) - k - l}</b><span>chưa biết</span></div></div>
    <div class="bar" aria-label="Tiến độ 3000 từ"><i style="width:${(k / 30).toFixed(1)}%"></i></div>
    <div class="row"><span class="mute">Từ đang học mới mỗi ngày</span><div class="seg grow" role="group" aria-label="Từ mới mỗi ngày">${[10, 20, 30, 50].map(v => `<button data-v3n="${v}" aria-pressed="${(cfg.v3new || 20) === v}">${v}</button>`).join("")}</div></div></div>`;
}
function bindV3(on){
  on("[data-deck]", b => b.onclick = () => { deck = b.dataset.deck; vtopic = "all"; VQ = null; vFlip = false; try { localStorage.setItem("en30-deck", deck); } catch (e) {} render(); });
  on("[data-vm]", b => b.onclick = () => { vmode = b.dataset.vm; vFlip = false; VQ = null; render(); });
  const vs = $("#vsrc"); if (vs) vs.onchange = () => { if (deck === "ph") psrc = vs.value; else vsrc = vs.value; vshow = 40; VQ = null; vFlip = false; render(); };
  const vt = $("#vtopic"); if (vt) vt.onchange = () => { vtopic = vt.value; vshow = 40; VQ = null; vFlip = false; render(); };
  on("[data-vst]", b => b.onclick = () => { vstat = b.dataset.vst; vshow = 40; render(); });
  const q = $("#vq"); if (q){ let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { vq = q.value; vshow = 40; render(); const n = $("#vq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); }; }
  const vm = $("#vmore"); if (vm) vm.onclick = () => { vshow += 40; render(); };
  on("[data-va]", b => b.onclick = () => play(vAudio(b.dataset.va), b));
  on("[data-vset]", b => b.onclick = () => { const [id, s] = b.dataset.vset.split("|"); put("v:" + id, {s: vst(id) === s && vmode === "browse" ? "n" : s});
    if (vmode === "review" && VQ){ vqi++; vFlip = false; } render(); });
  const fl = $("#vflash"); if (fl) fl.onclick = vFlipCard;
  const ff = $("#vflip"); if (ff) ff.onclick = vFlipCard;
  const sy = $("#vsay"); if (sy) sy.onclick = () => { const v = vmode === "check" ? V.find(x => vMatch(x) && !vst(x.id)) : VQ[vqi]; if (v) play(vAudio(v.id), sy); };
  on("[data-vt]", b => b.onclick = () => vTriage(b.dataset.vt));
  const un = $("#vundo"); if (un) un.onclick = () => { const id = vUndo.pop(); if (id != null) put("v:" + id, {s: ""}); vFlip = false; render(); };
  on("[data-vr]", b => b.onclick = () => vRate(+b.dataset.vr));
  on("[data-v3n]", b => b.onclick = () => { cfg.v3new = +b.dataset.v3n; saveCfg(); VQ = null; render(); });
}

/* ---------- listening practice: 30 conversations (Part 3 style) + 30 talks (Part 4 style), 4 questions each ---------- */
let LSD = null, lLoading = false, lpart = 3, llv = 0, lcur = null, lans = {}, lsub = false, lshow = false, lrate = 1;
const LLV = {1: "Dễ", 2: "Trung bình", 3: "Khó"}, LLVC = {1: "Easy", 2: "Medium", 3: "Hard"};
const lrec = id => get("l:" + id) || {};
function loadL(){
  if (LSD || lLoading) return; lLoading = true;
  const s = document.createElement("script"); s.src = "listening.js";
  s.onload = () => { LSD = window.LS; render(); };
  s.onerror = () => { lLoading = false; const el = $("#lload"); if (el) el.textContent = "Chưa tải được bài nghe. Kiểm tra mạng rồi mở lại tab."; };
  document.head.appendChild(s);
}
function spkLabels(x){
  const g = {}, out = {};
  Object.entries(x.speakers).forEach(([s, v]) => (g[v[0]] = g[v[0]] || []).push(s));
  Object.entries(x.speakers).forEach(([s, v]) => {
    const same = g[v[0]], base = x.part === 4 ? "Người nói" : v[0] === "M" ? "Nam" : "Nữ";
    out[s] = (same.length > 1 && x.part === 3 ? base + " " + (same.indexOf(s) + 1) : base) + " · " + v.slice(2);
  });
  return out;
}
function vListen(){
  if (!LSD){ loadL(); return `<div class="card"><p class="mute" id="lload">Đang tải bài nghe…</p></div>`; }
  if (lcur) return vLesson(LSD.find(x => x.id === lcur));
  const done = LSD.filter(x => lrec(x.id).best != null), pts = done.reduce((a, x) => a + lrec(x.id).best, 0);
  const list = LSD.filter(x => x.part === lpart && (!llv || x.level === llv));
  return `<div class="card">
    <div class="seg" role="group" aria-label="Dạng bài">${[[3, "Hội thoại (Part 3)"], [4, "Bài nói (Part 4)"]].map(([k, l]) => `<button data-lp="${k}" aria-pressed="${lpart === k}">${l}</button>`).join("")}</div>
    <div class="seg" role="group" aria-label="Độ khó">${[[0, "Tất cả"], [1, "Dễ"], [2, "Trung bình"], [3, "Khó"]].map(([k, l]) => `<button data-llv="${k}" aria-pressed="${llv === k}">${l}</button>`).join("")}</div>
    <p class="mute">Đã làm <b>${done.length}</b>/${LSD.length} bài${done.length ? ` · đúng ${pts}/${done.length * 4} câu (${Math.round(pts / done.length / 4 * 100)}%) ở lần tốt nhất` : ""}. Đọc trước câu hỏi, nghe một lần như thi thật, rồi nộp bài để xem script và giải thích.</p>
  </div>
  <div class="card"><div class="wl">${list.map(x => { const r = lrec(x.id); return `<button class="li" data-ls="${x.id}">
    <span class="num">${x.id.slice(3)}</span>
    <span class="t"><b>${esc(x.title)}</b><small>${esc(x.title_vi)} · ${esc(x.topic)} · <span class="tag ${LLVC[x.level]}">${LLV[x.level]}</span></small></span>
    <span class="sc ${r.best == null ? "" : r.best === 4 ? "k" : r.best >= 3 ? "l" : "n"}">${r.best == null ? "" : r.best + "/4"}</span></button>`; }).join("")}</div></div>`;
}
function vLesson(x){
  const lab = spkLabels(x), r = lrec(x.id), all = x.questions.every((_, i) => lans[i] != null);
  const got = lsub ? x.questions.filter((q, i) => lans[i] === q.a).length : 0;
  const evq = {}; if (lsub) x.questions.forEach((q, i) => q.ev.forEach(e => (evq[e] = evq[e] || []).push(i + 1)));
  const qs = x.questions.map((q, i) => `<div class="lq"><p><b>${i + 1}.</b> ${esc(q.q)}</p>
    <div class="opts">${q.o.map((o, j) => { const cls = lsub ? (j === q.a ? "ok" : j === lans[i] ? "no" : "") : lans[i] === j ? "sel" : "";
      return `<button class="opt ${cls}" data-lq="${i}" data-lo="${j}" ${lsub ? "disabled" : ""} aria-pressed="${lans[i] === j}"><b>${"ABCD"[j]}</b> ${esc(o)}</button>`; }).join("")}</div>
    ${lsub ? `<p class="expl">${lans[i] === q.a ? "✓" : "✗"} ${esc(q.vi)}</p>` : ""}</div>`).join("");
  const script = lsub || lshow ? `<ol class="lscript">${x.lines.map(([s, t], i) => `<li data-at="${x.ts[i]}" class="${evq[i] ? "ev" : ""}"><small>${esc(lab[s])}${evq[i] ? ` · <b>câu ${evq[i].join(", ")}</b>` : ""}</small>${esc(t)}</li>`).join("")}</ol>` : "";
  return `<div class="card">
    <div class="row"><button class="btn sm" id="lback">‹ Danh sách</button><span class="tag ${LLVC[x.level]}">${LLV[x.level]}</span><span class="mute">${x.part === 3 ? "Hội thoại" : "Bài nói"} · ${esc(x.topic)}</span></div>
    <h3>${esc(x.title)}</h3><p class="mute">${esc(x.title_vi)} · ${Object.values(lab).join(", ")}${r.best != null ? ` · lần tốt nhất ${r.best}/4, đã làm ${r.n || 1} lần` : ""}</p>
    <audio id="laud" controls preload="metadata" src="audio/l/${x.id}.mp3"></audio>
    <div class="row"><span class="mute">Tốc độ</span><div class="seg grow" role="group" aria-label="Tốc độ">${[0.85, 1, 1.1].map(v => `<button data-lrate="${v}" aria-pressed="${lrate === v}">${v}×</button>`).join("")}</div><button class="btn sm" id="lseek">⟲ 5 giây</button></div>
  </div>
  <div class="card">${qs}
    ${lsub ? `<div class="row"><span class="score">${got}/4</span><span class="mute grow">${got === 4 ? "Chính xác hết." : "Đọc script bên dưới, câu chứa đáp án được tô sáng. Bấm vào câu để nghe lại đoạn đó."}</span></div>
      <button class="btn" id="lretry">Làm lại bài này</button>`
    : `<button class="btn pri" id="lsubmit" ${all ? "" : "disabled"}>${all ? "Nộp bài" : "Chọn đủ 4 câu để nộp"}</button>`}
  </div>
  <div class="card"><h3>Script</h3>${script ? script + `<p class="mute">Bấm vào một câu để nghe từ chỗ đó.</p>` : `<p class="mute">Script hiện sau khi nộp bài.</p><button class="btn sm" id="lpeek">Xem trước (sẽ lộ đáp án)</button>`}</div>`;
}
function bindListen(on){
  on("[data-lp]", b => b.onclick = () => { lpart = +b.dataset.lp; render(); });
  on("[data-llv]", b => b.onclick = () => { llv = +b.dataset.llv; render(); });
  on("[data-ls]", b => b.onclick = () => { lcur = b.dataset.ls; lans = {}; lsub = false; lshow = false; render(); scrollTo(0, 0); });
  const bk = $("#lback"); if (bk) bk.onclick = () => { lcur = null; render(); scrollTo(0, 0); };
  const a = $("#laud");
  const keep = fn => { const t = a ? a.currentTime : 0, playing = a && !a.paused; fn(); render(); const na = $("#laud"); if (na){ na.currentTime = t; if (playing) na.play().catch(() => {}); } };
  if (a){
    a.onloadedmetadata = () => a.playbackRate = lrate;
    a.onplay = () => { player.pause(); a.playbackRate = lrate; };
    a.ontimeupdate = () => {
      const lis = document.querySelectorAll(".lscript li"); let k = -1;
      lis.forEach((li, i) => { if (+li.dataset.at <= a.currentTime + 0.05) k = i; });
      lis.forEach((li, i) => li.classList.toggle("now", i === k && !a.paused));
    };
  }
  on("[data-lrate]", b => b.onclick = () => { lrate = +b.dataset.lrate; if (a) a.playbackRate = lrate; on("[data-lrate]", x => x.setAttribute("aria-pressed", x === b)); });
  const sk = $("#lseek"); if (sk) sk.onclick = () => { if (a) a.currentTime = Math.max(0, a.currentTime - 5); };
  on("[data-lo]", b => b.onclick = () => {
    lans[+b.dataset.lq] = +b.dataset.lo;
    on(`[data-lq="${b.dataset.lq}"]`, x => { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", x === b); });
    const s = $("#lsubmit"), all = LSD.find(x => x.id === lcur).questions.every((_, i) => lans[i] != null);
    if (s){ s.disabled = !all; s.textContent = all ? "Nộp bài" : "Chọn đủ 4 câu để nộp"; }
  });
  const sb = $("#lsubmit"); if (sb) sb.onclick = () => keep(() => {
    const x = LSD.find(y => y.id === lcur), got = x.questions.filter((q, i) => lans[i] === q.a).length, r = lrec(x.id);
    put("l:" + x.id, {best: Math.max(got, r.best == null ? -1 : r.best), last: got, n: (r.n || 0) + 1});
    lsub = true;
  });
  const rt = $("#lretry"); if (rt) rt.onclick = () => { lans = {}; lsub = false; lshow = false; render(); scrollTo(0, 0); };
  const pk = $("#lpeek"); if (pk) pk.onclick = () => keep(() => { lshow = true; });
  on("[data-at]", li => li.onclick = () => { if (a){ a.currentTime = +li.dataset.at; a.play().catch(() => {}); } });
}

/* ---------- reading practice: emails, reports, memos at 3 levels, every sentence translated, deck words highlighted ---------- */
let RD = null, rLoading = false, rlv = 0, rcur = null, rans = {}, rsub = false, rbi = false, rOpen = new Set();
const RTYPE = {email:"Email", report:"Báo cáo", memo:"Memo", notice:"Thông báo", chat:"Tin nhắn", minutes:"Biên bản họp", article:"Bài viết", job:"Tin tuyển dụng", review:"Đánh giá"};
const rrec = id => get("r:" + id) || {};
function loadR(){
  if (RD || rLoading) return; rLoading = true;
  const s = document.createElement("script"); s.src = "reading.js";
  s.onload = () => { RD = window.RD; render(); };
  s.onerror = () => { rLoading = false; const el = $("#rload"); if (el) el.textContent = "Chưa tải được bài đọc. Kiểm tra mạng rồi mở lại tab."; };
  document.head.appendChild(s);
}
function vRead(){
  if (!RD){ loadR(); return `<div class="card"><p class="mute" id="rload">Đang tải bài đọc…</p></div>`; }
  if (rcur) return vPassage(RD.find(x => x.id === rcur));
  const done = RD.filter(x => rrec(x.id).best != null);
  const pts = done.reduce((a, x) => a + rrec(x.id).best, 0), tot = done.reduce((a, x) => a + x.questions.length, 0);
  const list = RD.filter(x => !rlv || x.level === rlv);
  return `<div class="card">
    <div class="seg" role="group" aria-label="Độ khó">${[[0, "Tất cả"], [1, "Dễ"], [2, "Trung bình"], [3, "Khó"]].map(([k, l]) => `<button data-rlv="${k}" aria-pressed="${rlv === k}">${l}</button>`).join("")}</div>
    <p class="mute">Đã làm <b>${done.length}</b>/${RD.length} bài${done.length ? ` · đúng ${pts}/${tot} câu (${Math.round(pts / tot * 100)}%) ở lần tốt nhất` : ""}. Đọc bằng tiếng Anh trước, bấm vào câu khó để xem nghĩa, bấm vào từ tô màu để ôn từ vựng.</p>
  </div>
  <div class="card"><div class="wl">${list.map(x => { const r = rrec(x.id), n = x.questions.length; return `<button class="li" data-rd="${x.id}">
    <span class="num">${x.id.slice(3)}</span>
    <span class="t"><b>${esc(x.title)}</b><small>${esc(x.title_vi)} · ${RTYPE[x.type] || x.type} · ${x.words} từ · <span class="tag ${LLVC[x.level]}">${LLV[x.level]}</span></small></span>
    <span class="sc ${r.best == null ? "" : r.best === n ? "k" : r.best >= n - 1 ? "l" : "n"}">${r.best == null ? "" : r.best + "/" + n}</span></button>`; }).join("")}</div></div>`;
}
// Wrap each deck word in the (already escaped) sentence with a tappable mark.
function rMark(html, x){
  const forms = x.vocab.map((v, i) => [v.f, i]).sort((a, b) => b[0].length - a[0].length);
  const re = new RegExp("(?<![A-Za-z])(" + forms.map(f => esc(f[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-z])", "gi");
  return html.replace(re, m => { const f = forms.find(f => esc(f[0]).toLowerCase() === m.toLowerCase()); return `<button class="vw ${vst(x.vocab[f[1]].w) === "k" ? "k" : ""}" data-rw="${f[1]}">${m}</button>`; });
}
function vPassage(x){
  const r = rrec(x.id), n = x.questions.length, all = x.questions.every((_, i) => rans[i] != null);
  const got = rsub ? x.questions.filter((q, i) => rans[i] === q.a).length : 0;
  let si = 0;
  const body = x.paras.map(p => `<p>${p.map(([en, vi]) => { const k = si++, open = rbi || rOpen.has(k);
    return `<span class="rs ${open ? "open" : ""}" data-rs="${k}">${rMark(esc(en), x)}</span>${open ? `<span class="rvi">${esc(vi)}</span>` : ""} `; }).join("")}</p>`).join("");
  const head = x.head && x.head.length ? `<dl class="rhead">${x.head.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : "";
  const qs = x.questions.map((q, i) => `<div class="lq"><p><b>${i + 1}.</b> ${esc(q.q)}</p>
    <div class="opts">${q.o.map((o, j) => { const cls = rsub ? (j === q.a ? "ok" : j === rans[i] ? "no" : "") : rans[i] === j ? "sel" : "";
      return `<button class="opt ${cls}" data-rq="${i}" data-ro="${j}" ${rsub ? "disabled" : ""} aria-pressed="${rans[i] === j}"><b>${"ABCD"[j]}</b> ${esc(o)}</button>`; }).join("")}</div>
    ${rsub ? `<p class="expl">${rans[i] === q.a ? "✓" : "✗"} ${esc(q.vi)}</p>` : ""}</div>`).join("");
  const fresh = x.vocab.filter(v => !vst(v.w)).length;
  const voc = x.vocab.map((v, i) => { const s = vst(v.w); return `<div class="wi">
    <button class="play" data-rplay="${i}" aria-label="Nghe ${esc(v.w)}">${PLAY}</button>
    <span class="t"><b>${esc(v.w)}</b> <span class="mute">${esc(v.pos)} ${esc(v.ipa)}</span><small>${esc(v.vi)}</small></span>
    <div class="seg vs" role="group" aria-label="Trạng thái"><button data-rset="${i}|l" aria-pressed="${s === "l"}" title="Đang học">?</button><button data-rset="${i}|k" aria-pressed="${s === "k"}" title="Đã biết">✓</button></div></div>`; }).join("");
  return `<div class="card">
    <div class="row"><button class="btn sm" id="rback">‹ Danh sách</button><span class="tag ${LLVC[x.level]}">${LLV[x.level]}</span><span class="mute">${RTYPE[x.type] || x.type} · ${esc(x.topic)} · ${x.words} từ</span></div>
    <h3>${esc(x.title)}</h3><p class="mute">${esc(x.title_vi)}${r.best != null ? ` · lần tốt nhất ${r.best}/${n}, đã làm ${r.n || 1} lần` : ""}</p>
    <div class="seg" role="group" aria-label="Cách đọc"><button data-rbi="0" aria-pressed="${!rbi}">Tiếng Anh</button><button data-rbi="1" aria-pressed="${rbi}">Song ngữ</button></div>
  </div>
  <div class="card rdoc ${x.type}">${head}${body}<p class="mute">Bấm vào một câu để xem nghĩa tiếng Việt, bấm vào từ tô màu để xem nghĩa từ.</p></div>
  <div class="card">${qs}
    ${rsub ? `<div class="row"><span class="score">${got}/${n}</span><span class="mute grow">${got === n ? "Chính xác hết." : "Đọc lại câu liên quan, bật Song ngữ nếu cần."}</span></div>
      <button class="btn" id="rretry">Làm lại bài này</button>`
    : `<button class="btn pri" id="rsubmit" ${all ? "" : "disabled"}>${all ? "Nộp bài" : `Chọn đủ ${n} câu để nộp`}</button>`}
  </div>
  <div class="card"><h3>Từ vựng trong bài</h3><p class="mute"><b>?</b> = đang học (vào lượt ôn ở Thẻ từ), <b>✓</b> = đã biết.</p>${voc}
    ${fresh ? `<button class="btn" id="rlearn">Đưa ${fresh} từ chưa học vào ôn tập</button>` : ""}</div>
  <div class="rpop" id="rpop" hidden></div>`;
}
function bindRead(on){
  on("[data-rlv]", b => b.onclick = () => { rlv = +b.dataset.rlv; render(); });
  on("[data-rd]", b => b.onclick = () => { rcur = b.dataset.rd; rans = {}; rsub = false; rOpen = new Set(); render(); scrollTo(0, 0); });
  const bk = $("#rback"); if (bk) bk.onclick = () => { rcur = null; render(); scrollTo(0, 0); };
  if (!rcur || !RD) return;
  const x = RD.find(y => y.id === rcur), keep = fn => { const y = scrollY; fn(); render(); scrollTo(0, y); };
  on("[data-rbi]", b => b.onclick = () => keep(() => { rbi = b.dataset.rbi === "1"; rOpen = new Set(); }));
  on("[data-rs]", s => s.onclick = e => { if (e.target.closest(".vw") || rbi) return; const k = +s.dataset.rs; keep(() => rOpen.has(k) ? rOpen.delete(k) : rOpen.add(k)); });
  const pop = $("#rpop");
  on("[data-rw]", w => w.onclick = e => {
    e.stopPropagation();
    const i = +w.dataset.rw, v = x.vocab[i], s = vst(v.w);
    pop.innerHTML = `<div class="row"><button class="play" data-rplay="${i}" aria-label="Nghe">${PLAY}</button><span class="t grow"><b>${esc(v.w)}</b> <span class="mute">${esc(v.pos)} ${esc(v.ipa)}</span><br>${esc(v.vi)}</span><button class="btn sm" id="rpx" aria-label="Đóng">✕</button></div>
      <div class="row"><button class="btn sm grow" data-rset="${i}|l" aria-pressed="${s === "l"}">${s === "l" ? "✓ Đang ôn" : "Thêm vào ôn tập"}</button><button class="btn sm grow" data-rset="${i}|k" aria-pressed="${s === "k"}">${s === "k" ? "✓ Đã biết" : "Đã biết"}</button></div>`;
    pop.hidden = false;
    play(vAudio(v.w), pop.querySelector(".play"));
    $("#rpx").onclick = () => pop.hidden = true;
    pop.querySelectorAll("[data-rset]").forEach(b => b.onclick = () => {   // update in place so the popup stays open
      const st = b.dataset.rset.split("|")[1], ns = vst(v.w) === st ? "n" : st;
      put("v:" + v.w, {s: ns});
      pop.querySelectorAll("[data-rset]").forEach(y => { const ys = y.dataset.rset.split("|")[1], onp = ys === ns; y.setAttribute("aria-pressed", onp); y.textContent = ys === "l" ? (onp ? "✓ Đang ôn" : "Thêm vào ôn tập") : (onp ? "✓ Đã biết" : "Đã biết"); });
      on(`[data-rw="${i}"]`, y => y.classList.toggle("k", ns === "k"));
    });
    pop.querySelector("[data-rplay]").onclick = b => play(vAudio(v.w), b.currentTarget);
  });
  function bindSet(b){ b.onclick = () => { const [i, s] = b.dataset.rset.split("|"), w = x.vocab[+i].w; put("v:" + w, {s: vst(w) === s ? "n" : s}); keep(() => {}); }; }
  on(".card [data-rset]", bindSet);
  if (pop) pop.onclick = e => e.stopPropagation();
  on(".wi [data-rplay]", b => b.onclick = () => play(vAudio(x.vocab[+b.dataset.rplay].w), b));
  const ln = $("#rlearn"); if (ln) ln.onclick = () => { x.vocab.forEach(v => { if (!vst(v.w)) put("v:" + v.w, {s: "l"}); }); keep(() => {}); };
  on("[data-ro]", b => b.onclick = () => {
    rans[+b.dataset.rq] = +b.dataset.ro;
    on(`[data-rq="${b.dataset.rq}"]`, y => { y.classList.toggle("sel", y === b); y.setAttribute("aria-pressed", y === b); });
    const s = $("#rsubmit"), all = x.questions.every((_, i) => rans[i] != null);
    if (s){ s.disabled = !all; s.textContent = all ? "Nộp bài" : `Chọn đủ ${x.questions.length} câu để nộp`; }
  });
  const sb = $("#rsubmit"); if (sb) sb.onclick = () => keep(() => {
    const got = x.questions.filter((q, i) => rans[i] === q.a).length, r = rrec(x.id);
    put("r:" + x.id, {best: Math.max(got, r.best == null ? -1 : r.best), last: got, n: (r.n || 0) + 1});
    rsub = true;
  });
  const rt = $("#rretry"); if (rt) rt.onclick = () => { rans = {}; rsub = false; render(); scrollTo(0, 0); };
}

/* ---------- AI engineer knowledge: Medium-style technical articles, every sentence translated, key terms, quiz + interview Q&A ---------- */
let TKD = null, tkLoading = false, tktr = "all", tkcur = null, tkbi = false, tkOpen = new Set(), tkans = {}, tksub = false, tkSpeak = null;
// Track order = learning path; the article list and "Đọc tiếp" follow it.
const TTRACK = {cf:["Creative Force Knowledge","Team products & job skills"], basics:["Nền tảng ML & Deep Learning","Machine learning foundations"], python:["Python nâng cao","Advanced Python"],
  nlp:["NLP & LLM","Language models"], cv:["Computer Vision & VLM","Vision models"],
  apply:["Xây ứng dụng LLM","Building LLM apps"], rag:["RAG nâng cao","Advanced RAG"], eval:["Evals, an toàn & chi phí LLM","LLM evals, safety & cost"], agent:["AI Agent: LangChain, LangGraph, MCP","Agent frameworks"],
  vibe:["Code cùng AI: vibe coding, Claude Code, Skills","AI-assisted coding"],
  train:["Fine-tune & đánh giá","Fine-tuning & evaluation"], optimize:["Tối ưu model","Optimization"],
  deploy:["Deploy & MLOps","Serving models"], infra:["Hạ tầng: Docker, K8s, CI/CD, Kafka","Infrastructure"],
  aws:["AWS cloud","Amazon Web Services"], github:["Git & GitHub","Version control"]};
const TORDER = Object.keys(TTRACK);
const tkrec = id => get("tk:" + id) || {};
const tkFresh = x => x.added && Date.now() - Date.parse(x.added) < 30 * 864e5;     // added in the last 30 days
const tkMin = x => Math.max(3, Math.round(x.words / 170));
function loadTK(){
  if (TKD || tkLoading) return; tkLoading = true;
  const s = document.createElement("script"); s.src = "tech.js";
  // tech-b1.js = the same articles rewritten in simpler B1-B2 English; used for articles not read yet (or read in that version)
  const done = () => { const B = window.TKB || {};
    TKD = window.TK.filter(x => TTRACK[x.track]).map(x => { const r = tkrec(x.id); return B[x.id] && (!r.read || r.b1) ? Object.assign({}, B[x.id], {b1: 1}) : x; })
      .sort((a, b) => TORDER.indexOf(a.track) - TORDER.indexOf(b.track) || (a.id < b.id ? -1 : 1)); render(); };
  s.onload = () => { const b = document.createElement("script"); b.src = "tech-b1.js"; b.onload = b.onerror = done; document.head.appendChild(b); };
  s.onerror = () => { tkLoading = false; const el = $("#tkload"); if (el) el.textContent = "Chưa tải được bài viết. Kiểm tra mạng rồi mở lại tab."; };
  document.head.appendChild(s);
}
function say(text, btn){                  // browser text-to-speech; a second tap on the same button stops it
  if (!("speechSynthesis" in window)) return;
  const was = tkSpeak; speechSynthesis.cancel(); document.querySelectorAll(".play.on[data-say],.play.on[data-tsay]").forEach(b => b.classList.remove("on"));
  tkSpeak = null; if (btn && was === btn) return;
  player.pause();
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.95;
  const v = speechSynthesis.getVoices().find(v => /^en[-_]US/.test(v.lang)); if (v) u.voice = v;
  if (btn){ btn.classList.add("on"); tkSpeak = btn; u.onend = u.onerror = () => { btn.classList.remove("on"); if (tkSpeak === btn) tkSpeak = null; }; }
  speechSynthesis.speak(u);
}
function vTech(){
  if (!TKD){ loadTK(); return `<div class="card"><p class="mute" id="tkload">Đang tải bài viết…</p></div>`; }
  if (tkcur) return vArticle(TKD.find(x => x.id === tkcur));
  const read = TKD.filter(x => tkrec(x.id).read).length, qd = TKD.filter(x => tkrec(x.id).best != null);
  const pts = qd.reduce((a, x) => a + tkrec(x.id).best, 0);
  const tracks = Object.keys(TTRACK).filter(t => TKD.some(x => x.track === t));
  const next = TKD.find(x => !tkrec(x.id).read), fresh = TKD.filter(tkFresh);
  if (tktr === "new" && !fresh.length) tktr = "all";
  const li = x => { const r = tkrec(x.id);
    return `<button class="li" data-tk="${x.id}"><span class="num">${TKD.indexOf(x) + 1}</span>
    <span class="t"><b>${esc(x.title)}</b><small>${esc(x.title_vi)} · ${tkMin(x)} phút · <span class="tag ${LLVC[x.level]}">${LLV[x.level]}</span>${tkFresh(x) && !r.read ? ` <span class="tag new">Mới</span>` : ""}${tktr === "new" ? ` · ${esc(TTRACK[x.track][0])}` : ""}</small></span>
    <span class="sc ${r.best != null ? (r.best === 4 ? "k" : r.best >= 3 ? "l" : "n") : r.read ? "k" : ""}">${r.best != null ? r.best + "/4" : r.read ? "✓" : ""}</span></button>`; };
  return `<div class="card">
    <h2>${WORK ? "AI Engineering Notes" : "Kiến thức AI Engineer"}</h2>
    <p class="mute">Đọc bài kỹ thuật bằng tiếng Anh, sắp theo lộ trình từ nền tảng tới deploy. Chạm vào câu để xem nghĩa, chạm vào thuật ngữ tô màu để xem giải thích. Cuối bài có câu hỏi kiểm tra và câu hỏi phỏng vấn mẫu.</p>
    <div class="stats"><div class="stat"><b>${read}</b><span>/${TKD.length} bài đã đọc</span></div><div class="stat"><b>${qd.length ? Math.round(pts / qd.length / 4 * 100) + "%" : "–"}</b><span>đúng ở quiz</span></div><div class="stat"><b>${TKD.reduce((a, x) => a + x.terms.length, 0)}</b><span>thuật ngữ</span></div></div>
    <div class="bar" aria-label="Tiến độ đọc"><i style="width:${(read / TKD.length * 100).toFixed(1)}%"></i></div>
    <div class="row"><select id="tktr" class="btn sm grow" aria-label="Chủ đề"><option value="all">Toàn bộ lộ trình</option>${fresh.length ? `<option value="new" ${tktr === "new" ? "selected" : ""}>★ Bài mới thêm (${fresh.length})</option>` : ""}${tracks.map(t => `<option value="${t}" ${tktr === t ? "selected" : ""}>${TTRACK[t][0]}</option>`).join("")}</select>
    ${next ? `<button class="btn sm pri" data-tk="${next.id}">Đọc tiếp: bài ${TKD.indexOf(next) + 1}</button>` : ""}</div>
  </div>
  ${fresh.length && tktr === "all" ? `<div class="card"><p class="mute" style="margin:0">Có <b>${fresh.length}</b> bài mới thêm, gắn nhãn <span class="tag new">Mới</span>. <button class="btn sm" id="tknew">Xem riêng bài mới</button></p></div>` : ""}
  ${tktr === "new" ? `<div class="card"><h3>Bài mới thêm</h3><div class="wl">${fresh.map(li).join("")}</div></div>`
  : tracks.filter(t => tktr === "all" || tktr === t).map(t => `<div class="card"><h3>${TTRACK[t][0]}</h3>${t === "cf" ? `<p class="mute">Sản phẩm của Creative Force và dreem, cùng các kỹ năng cần ôn cho vị trí Senior AI Engineer: diffusion, fine-tune, đánh giá ảnh sinh ra, train và deploy model, system design.</p>` : ""}<div class="wl">${TKD.filter(x => x.track === t).map(li).join("")}</div></div>`).join("")}`;
}
function tkMark(html, x, seen){            // highlight the first use of each glossary term in the article
  const forms = x.terms.map((v, i) => [v.f, i]).filter(f => !seen.has(f[1])).sort((a, b) => b[0].length - a[0].length);
  if (!forms.length) return html;
  const re = new RegExp("(?<![A-Za-z&])(" + forms.map(f => esc(f[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![A-Za-z])", "gi");
  return html.replace(re, m => { const f = forms.find(f => esc(f[0]).toLowerCase() === m.toLowerCase());
    if (!f || seen.has(f[1])) return m; seen.add(f[1]); return `<button class="vw" data-tw="${f[1]}">${m}</button>`; });
}
function vArticle(x){
  const r = tkrec(x.id), all = x.questions.every((_, i) => tkans[i] != null), idx = TKD.indexOf(x), nx = TKD[idx + 1];
  const got = tksub ? x.questions.filter((q, i) => tkans[i] === q.a).length : 0;
  const seen = new Set(); let si = 0;
  const sent = ([en, vi]) => { const k = si++, open = tkbi || tkOpen.has(k);
    return `<span class="rs ${open ? "open" : ""}" data-ts="${k}">${tkMark(esc(en), x, seen)}</span>${open ? `<span class="rvi">${esc(vi)}</span>` : ""} `; };
  const block = b => b.t === "p" ? `<p>${b.s.map(sent).join("")}</p>`
    : b.t === "list" ? `<ul>${b.s.map(s => `<li>${sent(s)}</li>`).join("")}</ul>`
    : b.t === "note" ? `<aside class="tnote">${b.s.map(sent).join("")}</aside>`
    : `<figure class="tcode"><span class="tlang">${esc(b.lang)}</span><pre><code>${esc(b.code)}</code></pre>${b.cap ? `<figcaption>${esc(b.cap[0])}${tkbi ? `<br>${esc(b.cap[1])}` : ""}</figcaption>` : ""}</figure>`;
  const body = x.sections.map((s, k) => `<section><div class="th"><h3>${esc(s.h[0])}${tkbi ? `<small>${esc(s.h[1])}</small>` : ""}</h3><button class="play" data-tsay="${k}" aria-label="Nghe đoạn này">${PLAY}</button></div>${s.blocks.map(block).join("")}</section>`).join("");
  const qs = x.questions.map((q, i) => `<div class="lq"><p><b>${i + 1}.</b> ${esc(q.q)}</p>
    <div class="opts">${q.o.map((o, j) => { const cls = tksub ? (j === q.a ? "ok" : j === tkans[i] ? "no" : "") : tkans[i] === j ? "sel" : "";
      return `<button class="opt ${cls}" data-tq="${i}" data-to="${j}" ${tksub ? "disabled" : ""} aria-pressed="${tkans[i] === j}"><b>${"ABCD"[j]}</b> ${esc(o)}</button>`; }).join("")}</div>
    ${tksub ? `<p class="expl">${tkans[i] === q.a ? "✓" : "✗"} ${esc(q.vi)}</p>` : ""}</div>`).join("");
  return `<div class="card">
    <div class="row"><button class="btn sm" id="tkback">‹ Danh sách</button><span class="tag ${LLVC[x.level]}">${LLV[x.level]}</span><span class="mute">Bài ${idx + 1} · ${TTRACK[x.track][0]} · ${tkMin(x)} phút</span></div>
    <h2 class="ttitle">${esc(x.title)}</h2><p class="mute">${esc(x.title_vi)}${r.best != null ? ` · quiz tốt nhất ${r.best}/4` : ""}</p>
    <div class="tldr"><b>TL;DR</b> ${esc(x.tldr[0])}${tkbi ? `<span class="rvi">${esc(x.tldr[1])}</span>` : ""}</div>
    <div class="seg" role="group" aria-label="Cách đọc"><button data-tkbi="0" aria-pressed="${!tkbi}">Tiếng Anh</button><button data-tkbi="1" aria-pressed="${tkbi}">Song ngữ</button></div>
  </div>
  <article class="card tdoc">${body}<p class="mute">Chạm vào câu để xem nghĩa tiếng Việt, chạm vào thuật ngữ tô màu để xem giải thích, ▶ để nghe đoạn đó.</p></article>
  <div class="card"><h3>Ghi nhớ</h3><ul class="tkey">${x.takeaways.map(t => `<li>${esc(t[0])}<span class="rvi">${esc(t[1])}</span></li>`).join("")}</ul></div>
  <div class="card"><h3>Thuật ngữ</h3><div class="wl">${x.terms.map((v, i) => `<div class="wi"><button class="play" data-say="${esc(v.w)}" aria-label="Nghe ${esc(v.w)}">${PLAY}</button>
    <span class="t"><b>${esc(v.w)}</b> <span class="mute">${esc(v.pos || "")} ${esc(v.ipa || "")}</span><small>${esc(v.en)}</small><small><b>${esc(v.vi)}</b></small></span></div>`).join("")}</div></div>
  <div class="card"><h3>Kiểm tra hiểu bài</h3>${qs}
    ${tksub ? `<div class="row"><span class="score">${got}/4</span><span class="mute grow">${got === 4 ? "Chính xác hết." : "Đọc lại phần liên quan, bật Song ngữ nếu cần."}</span></div>
      <button class="btn" id="tkretry">Làm lại</button>`
    : `<button class="btn pri" id="tksubmit" ${all ? "" : "disabled"}>${all ? "Nộp bài" : "Chọn đủ 4 câu để nộp"}</button>`}
  </div>
  <div class="card"><h3>Câu hỏi phỏng vấn</h3><p class="mute">Tự trả lời bằng tiếng Anh trước (nói thành tiếng), rồi mở câu trả lời mẫu, nghe và nói theo.</p>
    ${x.interview.map((q, i) => `<details class="tiv"><summary><b>${esc(q.q[0])}</b><span class="rvi">${esc(q.q[1])}</span></summary>
      <div class="row" style="align-items:flex-start;flex-wrap:nowrap"><button class="play" data-tiv="${i}" aria-label="Nghe câu trả lời">${PLAY}</button><p class="grow">${esc(q.a[0])}</p></div><span class="rvi">${esc(q.a[1])}</span></details>`).join("")}
  </div>
  ${x.ref && x.ref.length ? `<div class="card"><h3>Tham khảo</h3><p class="mute">Bài trên được viết lại bằng tiếng Anh B1–B2 dựa trên ý của các nguồn này. Đọc bản gốc khi bạn muốn đi sâu hơn.</p><ul class="tkey">${x.ref.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("")}</ul></div>` : ""}
  <div class="row"><button class="btn ${r.read ? "" : "pri"} grow" id="tkread">${r.read ? "✓ Đã đọc · bấm để bỏ" : "Đánh dấu đã đọc"}</button>${nx ? `<button class="btn grow" data-tk="${nx.id}">Bài tiếp ›</button>` : ""}</div>
  <div class="rpop" id="rpop" hidden></div>`;
}
function bindTech(on){
  const sel = $("#tktr"); if (sel) sel.onchange = () => { tktr = sel.value; render(); };
  const tn = $("#tknew"); if (tn) tn.onclick = () => { tktr = "new"; render(); };
  on("[data-tk]", b => b.onclick = () => { tkcur = b.dataset.tk; tkans = {}; tksub = false; tkOpen = new Set(); if ("speechSynthesis" in window) speechSynthesis.cancel(); render(); scrollTo(0, 0); });
  const bk = $("#tkback"); if (bk) bk.onclick = () => { tkcur = null; if ("speechSynthesis" in window) speechSynthesis.cancel(); render(); scrollTo(0, 0); };
  if (!tkcur || !TKD || tab !== "tech") return;
  const x = TKD.find(y => y.id === tkcur), keep = fn => { const y = scrollY; fn(); render(); scrollTo(0, y); };
  on("[data-tkbi]", b => b.onclick = () => keep(() => { tkbi = b.dataset.tkbi === "1"; tkOpen = new Set(); }));
  on("[data-ts]", s => s.onclick = e => { if (e.target.closest(".vw") || tkbi) return; const k = +s.dataset.ts; keep(() => tkOpen.has(k) ? tkOpen.delete(k) : tkOpen.add(k)); });
  on("[data-say]", b => b.onclick = () => say(b.dataset.say, b));
  on("[data-tsay]", b => b.onclick = () => { const s = x.sections[+b.dataset.tsay];
    say([s.h[0] + "."].concat(s.blocks.filter(k => k.t !== "code").flatMap(k => k.s.map(p => p[0]))).join(" "), b); });
  on("[data-tiv]", b => b.onclick = () => say(x.interview[+b.dataset.tiv].a[0], b));
  const pop = $("#rpop");
  if (pop) pop.onclick = e => e.stopPropagation();
  on("[data-tw]", w => w.onclick = e => {
    e.stopPropagation();
    const v = x.terms[+w.dataset.tw];
    pop.innerHTML = `<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><button class="play" data-say="${esc(v.w)}" aria-label="Nghe">${PLAY}</button><span class="t grow"><b>${esc(v.w)}</b> <span class="mute">${esc(v.pos || "")} ${esc(v.ipa || "")}</span><br>${esc(v.en)}<br><b>${esc(v.vi)}</b></span><button class="btn sm" id="rpx" aria-label="Đóng">✕</button></div>`;
    pop.hidden = false;
    const pb = pop.querySelector(".play"); pb.onclick = () => say(v.w, pb); say(v.w);
    $("#rpx").onclick = () => pop.hidden = true;
  });
  on("[data-to]", b => b.onclick = () => {
    tkans[+b.dataset.tq] = +b.dataset.to;
    on(`[data-tq="${b.dataset.tq}"]`, y => { y.classList.toggle("sel", y === b); y.setAttribute("aria-pressed", y === b); });
    const s = $("#tksubmit"), all = x.questions.every((_, i) => tkans[i] != null);
    if (s){ s.disabled = !all; s.textContent = all ? "Nộp bài" : "Chọn đủ 4 câu để nộp"; }
  });
  const sb = $("#tksubmit"); if (sb) sb.onclick = () => keep(() => {
    const got = x.questions.filter((q, i) => tkans[i] === q.a).length, r = tkrec(x.id);
    put("tk:" + x.id, Object.assign({}, r, {best: Math.max(got, r.best == null ? -1 : r.best), last: got, n: (r.n || 0) + 1, read: true}));
    tksub = true;
  });
  const rt = $("#tkretry"); if (rt) rt.onclick = () => keep(() => { tkans = {}; tksub = false; });
  const rd = $("#tkread"); if (rd) rd.onclick = () => keep(() => { const r = tkrec(x.id); put("tk:" + x.id, Object.assign({}, r, {read: !r.read, b1: !!x.b1})); });
}

/* ---------- Dịch câu: Vietnamese prompt → listen → fill in the English, then see the sentence analysed word by word ---------- */
let SXD = null, sxLoading = false, sxQ = null, sxQd = 0, sxQi = 0, sxRes = null, sxVals = {}, sxSess = [], sxFocus = false;
let sxMode = cfg.sxMode || "key", sxSrc = cfg.sxSrc || "day", sxTopic = cfg.sxTopic || "m01", SXT = {};
const SXPOS = {n:"danh từ", v:"động từ", adj:"tính từ", adv:"trạng từ", pron:"đại từ", det:"hạn định", prep:"giới từ", conj:"liên từ", aux:"trợ động từ", num:"số từ", part:"tiểu từ", intj:"thán từ"};
const SXROLE = {S:"Chủ ngữ", V:"Vị ngữ", O:"Tân ngữ", C:"Bổ ngữ", A:"Trạng ngữ", X:"Thành phần khác"};
const sxrec = (d, i) => get(`sx:${d}-${i}`) || {};
const sxNorm = w => w.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9']+/g, "").replace(/^'+|'+$/g, "");
const sxSplit = t => t.match(/^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9]*)$/).slice(1);      // lead punct, word, trailing punct
function loadSX(){
  if (SXD || sxLoading) return; sxLoading = true;
  const s = document.createElement("script"); s.src = "sent.js";
  s.onload = () => { SXD = window.SX; (SXD.t || []).forEach(t => SXT[t.id] = t); if (!SXT[sxTopic] && SXD.t && SXD.t[0]) sxTopic = SXD.t[0].id; render(); };
  s.onerror = () => { sxLoading = false; const el = $("#sxload"); if (el) el.textContent = "Chưa tải được dữ liệu. Kiểm tra mạng rồi mở lại tab."; };
  document.head.appendChild(s);
}
// a queue entry is [a, i]: a = day number (vocab sentences) or topic id like "m03"
const sxMissed = () => { const r = [];
  for (let d = 1; d <= 30; d++) for (let i = 0; i < 13; i++){ const x = sxrec(d, i); if (x.n && !x.ok) r.push([d, i]); }
  (SXD.t || []).forEach(t => t.items.forEach((_, i) => { const x = sxrec(t.id, i); if (x.n && !x.ok) r.push([t.id, i]); }));
  return r; };
// words typed with a small spelling mistake: "sp:<word>" → {w, a, i, n, ok, typed, done}; 2 right in a row = done
const spList = () => Object.keys(S.items).filter(k => k.startsWith("sp:") && !S.items[k].done).map(k => [k.slice(3), S.items[k]]);
function spLev(a, b){ let p = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++){ const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
  return p[b.length]; }
function spToV(){                       // also put the word into the "3000 từ" review queue when that deck has it
  if (!V) return;
  const ids = new Map(V.map(v => [v.w.toLowerCase(), v.id]));
  spList().forEach(([k, r]) => { if (r.v) return; const id = ids.get(k);
    if (id != null && !["l", "k"].includes(vst(id))) put("v:" + id, {s: "l"});
    S.items["sp:" + k] = Object.assign({}, r, {v: 1}); });
}
const sxTopicDone = t => t.items.filter((_, i) => sxrec(t.id, i).ok).length;
// position + first-try results of each day/topic are remembered on this device, so a reload continues where you were
const sxKey = () => sxSrc === "topic" ? sxTopic : sxSrc === "day" ? "d" + cur() : "";
function sxSave(){ const k = sxKey(); if (!k) return; cfg.sxPos = cfg.sxPos || {}; cfg.sxPos[k] = {qi: sxQi, s: sxSess}; saveCfg(); }
function sxBuild(fresh){
  sxQ = sxSrc === "miss" ? sxMissed().slice(0, 30)
      : sxSrc === "spell" ? spList().filter(([, r]) => r.a === "" + r.a ? SXT[r.a] : SXD[r.a]).sort((x, y) => (y[1].n || 0) - (x[1].n || 0)).slice(0, 30).map(([k, r]) => [r.a, r.i, k])
      : sxSrc === "topic" ? (SXT[sxTopic] ? SXT[sxTopic].items.map((_, i) => [sxTopic, i]) : [])
      : Array.from({length: 13}, (_, i) => [cur(), i]);
  sxQd = cur(); sxQi = 0; sxRes = null; sxVals = {}; sxSess = []; sxFocus = true;
  const p = (cfg.sxPos || {})[sxKey()];
  if (fresh) sxSave();
  else if (p && p.qi <= sxQ.length){ sxQi = p.qi; sxSess = p.s || []; }
}
function sxGo(n){ player.pause(); sxQi = Math.max(0, Math.min(sxQ.length, n)); sxRes = null; sxVals = {}; sxFocus = true; sxSave(); render(); }
function sxItem(){
  const [d, i, sw] = sxQ[sxQi], tp = typeof d === "string" ? SXT[d] : null;
  const x = tp ? tp.items[i] : SXD[d][i], w = tp ? null : K.days[d - 1].w[i];
  const toks = x.g.flatMap(g => g[1]);
  const blank = toks.map(t => !!sxSplit(t[0])[1] && (sw ? sxNorm(t[0]) === sw : sxMode === "full" || t[3] === 1));
  return {d, i, x, w, tp, toks, blank, sw};
}
function sxPlay(btn, rate){
  const {d, i, tp} = sxItem();
  if (playingBtn === btn && !player.paused){ player.pause(); return; }
  if (tp) play(`audio/s/${d}-${pad(i)}.mp3`, btn, rate);
  else play(wAudio(d, i) + "#t=" + ((SXD.o || {})[pad(d) + "-" + pad(i)] || 0), btn, rate);
}
function sxAnalysis(x){
  return `<div class="sxan">${x.g.map(([r, ts]) => `<div class="sxg r${r}"><div class="sxw">${ts.map(t =>
    `<div class="sxt${t[3] ? " key" : ""}"><span class="sxp p-${t[1]}">${SXPOS[t[1]]}</span><b>${esc(t[0])}</b><small>${esc(t[2]) || "&nbsp;"}</small></div>`).join("")}</div><div class="sxr">${SXROLE[r]}</div></div>`).join("")}</div>`;
}
function vSent(){
  if (!SXD){ loadSX(); return `<div class="card"><p class="mute" id="sxload">Đang tải câu luyện…</p></div>`; }
  if (!sxQ || (sxSrc === "day" && sxQd !== cur())) sxBuild();
  const nMiss = sxMissed().length;
  const head = `<div class="card">
    <div class="seg" role="group" aria-label="Kiểu luyện">${[["key","Điền chỗ trống"],["full","Gõ cả câu"]].map(([k, l]) => `<button data-sxm="${k}" aria-pressed="${sxMode === k}">${l}</button>`).join("")}</div>
    <div class="seg" role="group" aria-label="Nguồn câu">${[["day",`Từ vựng ngày ${cur()}`],["topic","Chủ đề"],["miss",`Câu sai (${nMiss})`],["spell",`Từ cần ôn (${spList().length})`]].map(([k, l]) => `<button data-sxs="${k}" aria-pressed="${sxSrc === k}">${l}</button>`).join("")}</div>
    ${sxSrc === "spell" ? spBox() : ""}
    ${sxSrc === "topic" ? `<select id="sxtopic" class="btn sm" style="width:100%;max-width:100%" aria-label="Chủ đề">${sxTopicOpts()}</select>` : ""}
    ${sxQ.length ? `<div class="row"><button class="btn sm sxnav" id="sxprev" aria-label="Câu trước" ${sxQi ? "" : "disabled"}>‹</button><span class="mute">Câu ${Math.min(sxQi + 1, sxQ.length)}/${sxQ.length}</span><div class="bar grow"><i style="width:${Math.round(100 * sxQi / sxQ.length)}%"></i></div><span class="mute">✓ ${sxSess.filter(Boolean).length}</span><button class="btn sm sxnav" id="sxskip" aria-label="Câu sau" ${sxQi < sxQ.length ? "" : "disabled"}>›</button></div>` : ""}
  </div>`;
  if (!sxQ.length) return head + `<div class="card"><p class="mute">${sxSrc === "miss" ? "Chưa có câu nào làm sai. Luyện theo ngày hoặc chủ đề trước nhé." : sxSrc === "spell" ? "Chưa có từ nào. Khi bạn gõ sai chính tả một từ (ví dụ <i>enviroment</i>), từ đó tự vào đây để ôn. Gõ đúng 2 lần liên tiếp thì từ được xoá khỏi danh sách." : "Chưa có dữ liệu."}</p></div>`;
  if (sxQi >= sxQ.length){
    const ok = sxSess.filter(Boolean).length;
    return head + `<div class="card"><h3>Xong ${sxQ.length} câu · đúng ${ok}</h3>
      <p class="mute">${ok === sxQ.length ? "Tuyệt vời, không sai câu nào." : "Câu sai được lưu lại, vào mục “Câu làm sai” để ôn."}</p>
      <div class="row"><button class="btn" id="sxredo">${sxSrc === "spell" ? "Ôn lại" : "Làm lại"}</button>${sxSrc === "day" && cur() < 30 ? `<button class="btn pri grow" id="sxnextday">Sang ngày ${cur() + 1}</button>` : ""}${sxSrc === "topic" && sxNextTopic() ? `<button class="btn pri grow" id="sxnexttp">Chủ đề tiếp: ${esc(sxNextTopic().vi)}</button>` : ""}</div></div>`;
  }
  const {d, i, x, w, tp, toks, blank, sw} = sxItem(), r = sxRes, spr = sw ? get("sp:" + sw) || {} : null;
  const nKey = toks.filter(t => t[3]).length;
  let k = -1;
  const line = toks.map((t, ti) => {
    const [a, core, z] = sxSplit(t[0]);
    if (!blank[ti]) return `<span class="sxtx${t[3] ? " key" : ""}">${esc(t[0])}</span>`;
    k++;
    const v = sxVals[k] || "", st = r ? (r.marks[k] ? " ok" : " no") : "";
    return `<span class="sxin">${esc(a)}<span class="sxbox"><input data-sxk="${k}" class="${st.trim()}" value="${esc(v)}" style="width:${Math.max(3, core.length + 1.5)}ch" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" ${r ? "disabled" : ""} aria-label="Từ ${k + 1}">${r && !r.marks[k] ? `<em>${esc(core)}</em>` : ""}</span>${esc(z)}</span>`;
  }).join(" ");
  return head + `<div class="card">
    <div class="mute">${sw ? "Điền từ bạn từng viết sai:" : "Dịch sang tiếng Anh:"}</div>
    <p class="sxvi">${esc(x.vi)}</p>
    ${x.err && !r && !sw ? `<details class="mute sxhint"><summary>Gợi ý: câu hay bị viết sai thế này</summary>${sxErrHtml(x)}</details>` : ""}
    <div class="mute">${sw ? `Nghĩa: <b class="sxkw">${esc((toks.find(t => sxNorm(t[0]) === sw) || [])[2] || "")}</b> · ${sw.length} chữ cái${r && spr.typed ? ` · lần trước bạn gõ <s>${esc(spr.typed)}</s>` : ""} · đúng ${spr.ok || 0}/2` : tp ? `Chủ đề: <b class="sxkw">${esc(tp.vi)}</b>${sxMode === "full" || r ? "" : ` · mẫu câu ${nKey} từ`}`
      : `Từ vựng: <b class="sxkw">${esc(w[3])}</b>${sxMode === "full" || r ? "" : ` · ${w[1].split(" ").length} từ`}${d !== cur() ? ` · ngày ${d}` : ""}`}</div>
    <div class="row"><button class="play" id="sxplay" aria-label="Nghe câu">${PLAY}</button><button class="btn sm" id="sxslow">Nghe chậm 0.75×</button></div>
    <div class="sxline">${line}</div>
    ${r ? "" : `<div class="row"><button class="btn sm" id="sxhint">Gợi ý chữ cái đầu</button><button class="btn sm" id="sxshow">Xem đáp án</button><button class="btn pri grow" id="sxcheck">Kiểm tra (Enter)</button></div>`}
  </div>
  ${r ? `<div class="card sxres ${r.ok ? "good" : "bad"}">
    <div class="sxverdict">${r.ok ? "✓ Chính xác" + (sw ? (spr.done ? " · đã thuộc, xoá khỏi danh sách" : " · đúng thêm 1 lần nữa là xong") : "") : r.gave ? "Đáp án" : `✗ Sai ${r.marks.filter(m => !m).length} từ, đáp án ở dưới ô đỏ`}</div>
    ${r.added && r.added.length ? `<div class="mute">Sai chính tả, đã thêm vào <b>Từ cần ôn</b>: ${r.added.map(w => `<b>${esc(w)}</b>`).join(", ")}</div>` : ""}
    ${x.why ? `<div class="sxwhy">${x.err ? `<s>${esc(x.err)}</s><br>` : ""}<b>Vì sao:</b> ${esc(x.why)}</div>` : ""}
    ${sxAnalysis(x)}
    <p class="mute" style="margin:0">${esc(x.vi)}</p>
    <div class="row"><button class="btn" id="sxagain">Làm lại câu này</button><button class="btn pri grow" id="sxnext">Tiếp theo (Enter)</button></div>
  </div>` : ""}`;
}
function sxCheck(gave){
  const {d, i, x, toks, blank, sw} = sxItem();
  const cores = toks.filter((_, ti) => blank[ti]).map(t => sxSplit(t[0])[1]);
  const marks = cores.map((c, k) => !gave && sxNorm(sxVals[k] || "") === sxNorm(c));
  const ok = marks.every(Boolean);
  sxRes = {marks, ok, gave};
  if (sxSess[sxQi] == null) sxSess[sxQi] = ok;                  // first try counts for the session
  sxSave();
  if (sw){                                                       // spelling review: 2 right in a row removes the word
    const r = get("sp:" + sw) || {}, n = ok ? (r.ok || 0) + 1 : 0;
    put("sp:" + sw, Object.assign({}, r, {ok: n, n: (r.n || 0) + (ok ? 0 : 1), done: n >= 2 ? 1 : 0}, ok || gave || !sxVals[0] ? {} : {typed: sxVals[0].trim()}));
  } else {
    const rec = sxrec(d, i); put(`sx:${d}-${i}`, {ok, n: (rec.n || 0) + 1, c: (rec.c || 0) + (ok ? 1 : 0)});
    // a near miss (1–2 letters off) is a spelling mistake → save the word for review; the grammar trap in "err" is not
    const trap = new Set((x.err || "").split(" ").map(sxNorm)), added = [];
    if (!gave) cores.forEach((c, k) => {
      const want = sxNorm(c), typed = sxNorm(sxVals[k] || "");
      if (marks[k] || want.length < 3 || !typed || trap.has(typed) || /\d/.test(want)) return;
      if (spLev(typed, want) > Math.max(1, Math.floor(want.length / 4))) return;
      const r = get("sp:" + want) || {};
      put("sp:" + want, {w: c, a: d, i, n: (r.n || 0) + 1, ok: 0, done: 0, typed: (sxVals[k] || "").trim(), v: r.v || 0});
      added.push(c);
    });
    sxRes.added = added;
    if (added.length){ if (V) spToV(); else loadV(); }
  }
  render();
  const nb = $("#sxnext"); if (nb) nb.focus({preventScroll: true});
  const rs = document.querySelector(".sxres"); if (rs && rs.getBoundingClientRect().top > innerHeight - 120) rs.scrollIntoView({behavior: "smooth", block: "start"});
}
function sxTopicOpts(){                 // topics grouped: office conversation first, then grammar packs ("grp")
  const groups = {};
  (SXD.t || []).forEach(t => (groups[t.grp || "Giao tiếp công sở"] = groups[t.grp || "Giao tiếp công sở"] || []).push(t));
  let n = 0;
  return Object.entries(groups).map(([g, ts]) => `<optgroup label="${esc(g)}">${ts.map(t => `<option value="${t.id}" ${t.id === sxTopic ? "selected" : ""}>${++n}. ${esc(t.vi)} · ${esc(t.title)} (${sxTopicDone(t)}/${t.items.length})</option>`).join("")}</optgroup>`).join("");
}
function sxErrHtml(x){                   // the wrong sentence, with words that are not in the right one struck through
  const ok = new Set(x.en.split(" ").map(sxNorm));
  return x.err.split(" ").map(w => ok.has(sxNorm(w)) ? esc(w) : `<span class="sxerr">${esc(w)}</span>`).join(" ");
}
function spBox(){                        // the word list, with the wrong spelling you typed; × removes a word
  const l = spList().sort((x, y) => (y[1].n || 0) - (x[1].n || 0));
  if (!l.length) return "";
  return `<details class="sphint"><summary class="mute">Xem danh sách ${l.length} từ</summary><div class="splist">${l.map(([k, r]) =>
    `<span class="spw"><b>${esc(k)}</b>${r.typed ? ` <s>${esc(r.typed)}</s>` : ""} <small>×${r.n || 1}</small><button data-spdel="${esc(k)}" aria-label="Xoá ${esc(k)}">✕</button></span>`).join("")}</div></details>`;
}
function sxNextTopic(){ const t = SXD.t || [], n = t.findIndex(x => x.id === sxTopic); return t[n + 1]; }
function sxNext(){ sxGo(sxQi + 1); scrollTo(0, 0); }
function bindSent(on){
  if (tab !== "sent" || !SXD) return;
  on("[data-sxm]", b => b.onclick = () => { sxMode = cfg.sxMode = b.dataset.sxm; saveCfg(); sxRes = null; sxVals = {}; sxFocus = true; render(); });
  on("[data-sxs]", b => b.onclick = () => { sxSrc = cfg.sxSrc = b.dataset.sxs; saveCfg(); sxBuild(); render(); });
  const tsel = $("#sxtopic"); if (tsel) tsel.onchange = () => { sxTopic = cfg.sxTopic = tsel.value; saveCfg(); sxBuild(); render(); };
  const nt = $("#sxnexttp"); if (nt) nt.onclick = () => { sxTopic = cfg.sxTopic = sxNextTopic().id; saveCfg(); sxBuild(); render(); scrollTo(0, 0); };
  const ins = [...document.querySelectorAll("[data-sxk]")];
  ins.forEach((el, n) => {
    el.oninput = () => { sxVals[n] = el.value; if (sxMode === "full" && / $/.test(el.value)){ sxVals[n] = el.value = el.value.trim(); if (ins[n + 1]) ins[n + 1].focus(); } };
    el.onkeydown = e => {
      if (e.key === "Enter"){ e.preventDefault(); sxCheck(); }
      else if (e.key === "Backspace" && !el.value && ins[n - 1]){ e.preventDefault(); ins[n - 1].focus(); }
      else if (e.key === "ArrowRight" && el.selectionStart === el.value.length && ins[n + 1]){ e.preventDefault(); ins[n + 1].focus(); }
      else if (e.key === "ArrowLeft" && el.selectionStart === 0 && ins[n - 1]){ e.preventDefault(); ins[n - 1].focus(); }
    };
  });
  if (sxFocus && ins[0] && !sxRes){ sxFocus = false; ins[0].focus({preventScroll: true}); }
  const pb = $("#sxplay"); if (pb) pb.onclick = () => sxPlay(pb, 1);
  const sl = $("#sxslow"); if (sl) sl.onclick = () => sxPlay(sl, 0.75);
  const ck = $("#sxcheck"); if (ck) ck.onclick = () => sxCheck();
  const sw = $("#sxshow"); if (sw) sw.onclick = () => sxCheck(true);
  const hi = $("#sxhint"); if (hi) hi.onclick = () => {
    const {toks, blank} = sxItem(), cores = toks.filter((_, ti) => blank[ti]).map(t => sxSplit(t[0])[1]);
    ins.forEach((el, n) => { if (!el.value) sxVals[n] = el.value = cores[n][0]; });
    const f = ins.find((el, n) => sxNorm(el.value) !== sxNorm(cores[n])); if (f) f.focus();
  };
  const nx = $("#sxnext"); if (nx) nx.onclick = sxNext;
  const ag = $("#sxagain"); if (ag) ag.onclick = () => { sxRes = null; sxVals = {}; sxFocus = true; render(); };
  const rd = $("#sxredo"); if (rd) rd.onclick = () => { sxBuild(true); render(); };
  const pv = $("#sxprev"); if (pv) pv.onclick = () => sxGo(sxQi - 1);
  const sk = $("#sxskip"); if (sk) sk.onclick = () => sxGo(sxQi + 1);
  const nd = $("#sxnextday"); if (nd) nd.onclick = () => setDay(cur() + 1);
  on("[data-spdel]", b => b.onclick = () => { const k = "sp:" + b.dataset.spdel; put(k, Object.assign({}, get(k), {done: 1})); sxBuild(); render(); });
}

const VIEWS = {today:vToday, cards:vCards, listen:vListen, read:vRead, tech:vTech, sent:vSent, dict:vDict, pron:vPron, prog:vProg};
function render(){
  const d = day();
  $("#dTitle").textContent = WORK ? TABS.find(t => t[0] === tab)[1] : "Ngày " + cur();
  $("#dTheme").textContent = WORK ? "workspace / module-" + pad(cur()) : d.t;
  $("#prev").disabled = cur() === 1; $("#next").disabled = cur() === 30;
  renderTabs();
  $("#view").innerHTML = VIEWS[tab]();
  bind();
}
function go(t){ tab = t; if (location.hash !== "#" + t) history.replaceState(null, "", "#" + t); render(); scrollTo(0, 0); }

function rate(r){
  const [dn, i] = Q[qi], k = `${dn}-${i}`;
  const c = schedule(card(dn, i), r);
  put("c:" + k, c);
  put("w:" + k, {s: r === 1 ? "n" : r === 2 ? "l" : r === 4 || c.ivl >= 3 ? "k" : "l"});
  if (r === 1) again.push([dn, i]);
  qi++; flipped = false; render();
}
function flip(){ flipped = !flipped; render(); if (flipped && cfg.autoplay !== false){ const [dn, i] = Q[qi]; play(wAudio(dn, i)); } }

function bind(){
  const on = (sel, fn) => document.querySelectorAll(sel).forEach(fn);
  bindV3(on);
  bindListen(on);
  bindRead(on);
  bindTech(on);
  bindSent(on);
  on("[data-tab]", b => b.onclick = () => go(b.dataset.tab));
  on("[data-go]", b => b.onclick = () => go(b.dataset.go));
  const dn = $("#done"); if (dn) dn.onclick = () => { const st = get("d:" + cur()) || {}; put("d:" + cur(), Object.assign({}, st, {done: !st.done})); render(); };
  on("[data-cm]", b => b.onclick = () => { cmode = b.dataset.cm; render(); });
  on("[data-f]", b => b.onclick = () => { filter = b.dataset.f; render(); });
  const fl = $("#flash"); if (fl) fl.onclick = flip;
  const fb = $("#flip"); if (fb) fb.onclick = flip;
  on("[data-r]", b => b.onclick = () => rate(+b.dataset.r));
  const sy = $("#say"); if (sy) sy.onclick = () => { const [d, i] = Q[qi]; play(wAudio(d, i), sy); };
  const mo = $("#more"); if (mo) mo.onclick = () => { cfg.newPerDay = (cfg.newPerDay || 13) + 13; saveCfg(); Q = null; render(); };
  on("[data-cyc]", b => b.onclick = () => { const k = `w:${cur()}-${b.dataset.cyc}`, order = ["", "k", "l", "n"]; put(k, {s: order[(order.indexOf(wst(cur(), +b.dataset.cyc)) + 1) % 4]}); render(); });
  on("[data-wa]", b => b.onclick = () => play(wAudio(cur(), +b.dataset.wa), b));
  const a = $("#aud");
  if (a){
    a.onloadedmetadata = () => a.playbackRate = ui.rate;
    a.onplay = () => { player.pause(); a.playbackRate = ui.rate;
      if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({title: "Ngày " + cur() + ": " + day().t, artist: WORK ? "notes" : "English 30 ngày", artwork: [{src: "icon-512.png", sizes: "512x512", type: "image/png"}]}); };
  }
  on("[data-rate]", b => b.onclick = () => { ui.rate = +b.dataset.rate; if (a) a.playbackRate = ui.rate; on("[data-rate]", x => x.setAttribute("aria-pressed", x === b)); });
  on("[data-seek]", b => b.onclick = () => { if (a) a.currentTime = Math.max(0, a.currentTime + +b.dataset.seek); });
  const pp = $("#pp"); if (pp) pp.onclick = () => { if (a) a.paused ? a.play().catch(() => {}) : a.pause(); };
  const tx = $("#txt"); if (tx) tx.oninput = () => { drafts[cur()] = tx.value; try { localStorage.setItem(DRAFT, JSON.stringify(drafts)); } catch (e) {} };
  const ck = $("#check"); if (ck) ck.onclick = () => {
    const r = score(day().s.join(" "), tx.value); ui.res = r;
    const st = get("d:" + cur()) || {};
    if (st.score == null || r.pct > st.score) put("d:" + cur(), Object.assign({}, st, {score: r.pct}));
    render(); const el = $("#result"); if (el) el.scrollIntoView({behavior: "smooth", block: "start"});
  };
  const cl = $("#clear"); if (cl) cl.onclick = () => { drafts[cur()] = ""; ui.res = null; try { localStorage.setItem(DRAFT, JSON.stringify(drafts)); } catch (e) {} render(); };
  on("[data-sent]", b => b.onclick = () => { if (a) a.pause(); play(`audio/s/${pad(cur())}-${pad(+b.dataset.sent)}.mp3`, b, ui.rate); });
  on("[data-reveal]", s => s.onclick = () => s.classList.toggle("show"));
  on("[data-pron]", b => b.onclick = () => play(`audio/pron/pron${pad(+b.dataset.pron + 1)}.mp3`, b));
  on("[data-pk]", b => b.onclick = () => { const k = "p:" + b.dataset.pk; put(k, {v: !(get(k) || {}).v}); render(); });
  on("[data-day]", b => b.onclick = () => { setDay(+b.dataset.day); go("today"); });
  on("[data-np]", b => b.onclick = () => { cfg.newPerDay = +b.dataset.np; saveCfg(); Q = null; render(); });
  const st = $("#savetok"); if (st) st.onclick = () => { const v = $("#tok").value.trim(); if (!v) return; cfg.token = v; cfg.gist = ""; saveCfg(); render(); sync(); };
  const sn = $("#syncnow"); if (sn) sn.onclick = sync;
  const lo = $("#logout"); if (lo) lo.onclick = () => { cfg = {newPerDay: cfg.newPerDay}; saveCfg(); setSync("", "Chưa bật đồng bộ"); render(); };
  const ex = $("#export"); if (ex) ex.onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(S)], {type: "application/json"}));
    const l = document.createElement("a"); l.href = url; l.download = "english30-backup-" + new Date().toISOString().slice(0, 10) + ".json"; l.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const im = $("#importf"); if (im) im.onchange = async () => {
    try { const data = JSON.parse(await im.files[0].text()); S.items = merge(S.items, data.items || {})[0]; persist(); queueSync(); Q = null; render(); }
    catch (e) { im.value = ""; }
  };
  const of = $("#offline"); if (of) of.onclick = async () => {
    const msg = $("#offmsg");
    if (!("caches" in window)){ msg.textContent = "Trình duyệt này không hỗ trợ lưu offline."; return; }
    const urls = [];
    K.days.forEach((d, di) => { urls.push(`audio/day${pad(di + 1)}.mp3`); d.w.forEach((_, i) => urls.push(wAudio(di + 1, i))); d.s.forEach((_, i) => urls.push(`audio/s/${pad(di + 1)}-${pad(i)}.mp3`)); });
    K.pron.forEach((_, i) => urls.push(`audio/pron/pron${pad(i + 1)}.mp3`));
    for (const p of [3, 4]) for (let i = 1; i <= 30; i++) urls.push(`audio/l/p${p}-${pad(i)}.mp3`);
    of.disabled = true; let n = 0, fail = 0;
    await Promise.all(["vocab3000.js", "listening.js", "reading.js", "tech.js", "tech-b1.js", "sent.js"].map(u => fetch(u).catch(() => {})));   // the service worker keeps a copy
    const c = await caches.open("en30-audio");
    const work = urls.slice();
    await Promise.all(Array.from({length: 6}, async () => { while (work.length){ const u = work.shift();
      try { if (!(await c.match(u))){ const r = await fetch(u); if (r.ok) await c.put(u, r); else fail++; } } catch (e) { fail++; }
      n++; msg.textContent = `${n}/${urls.length}`; } }));
    msg.textContent = fail ? `Xong, ${fail} file lỗi. Bấm lại để thử tiếp.` : "Đã tải đủ, học offline được."; of.disabled = false;
  };
}

document.addEventListener("keydown", e => {
  if (tab === "sent"){ if (sxRes && e.key === "Enter" && e.target.tagName !== "BUTTON"){ e.preventDefault(); sxNext(); } return; }
  if (tab === "cards" && (deck === "v3" || deck === "ph") && V && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && vmode !== "browse"){
    const hasCard = vmode === "check" ? V.some(x => vMatch(x) && !vst(x.id)) : VQ && vqi < VQ.length;
    if (!hasCard) return;
    if (e.key === " " || e.key === "Enter"){ e.preventDefault(); vFlipCard(); }
    else if (e.key === "r" || e.key === "R"){ const v = vmode === "check" ? V.find(x => vMatch(x) && !vst(x.id)) : VQ[vqi]; play(vAudio(v.id)); }
    else if (vmode === "check" && "123".includes(e.key)) vTriage(["n", "l", "k"][+e.key - 1]);
    else if (vmode === "review" && vFlip && "1234".includes(e.key)) vRate(+e.key);
    return;
  }
  if (tab !== "cards" || cmode !== "review" || /INPUT|TEXTAREA/.test(e.target.tagName) || !Q || qi >= Q.length) return;
  if (e.key === " " || e.key === "Enter"){ e.preventDefault(); flip(); }
  else if (flipped && "1234".includes(e.key)) rate(+e.key);
  else if (e.key === "r" || e.key === "R"){ const [d, i] = Q[qi]; play(wAudio(d, i)); }
});
window.addEventListener("hashchange", () => { const t = location.hash.slice(1); if (VIEWS[t] && t !== tab){ tab = t; render(); } });

// A new version takes over as soon as it is installed: reload once so the new code shows, and look for updates whenever the app comes back to the foreground.
if ("serviceWorker" in navigator && location.protocol === "https:"){
  const hadSW = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadSW && !reloaded){ reloaded = true; location.reload(); } });
  navigator.serviceWorker.register("sw.js", {updateViaCache: "none"}).then(reg => {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  }).catch(() => {});
}
render();
sync();
})();
