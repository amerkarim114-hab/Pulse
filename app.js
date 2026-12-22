import { safeWebUrl } from "./src/lib.mjs";
const LABEL = { ok: "سليم", slow: "بطيء", degraded: "فيه عطل", down: "واقف" };
const $ = (id) => document.getElementById(id);
let data = null, filter = "all", term = "";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function notes(r) {
  const n = [];
  if (r.error) n.push("خطأ: " + r.error);
  if (r.brokenAssets?.length) n.push(r.brokenAssets.length + " ملف مكسور");
  if (r.status && r.status < 400 && r.viewport === false) n.push("بدون viewport");
  if (r.status && r.status < 400 && r.description === false) n.push("بدون وصف");
  return n.join("، ") || "-";
}

function renderCards(s) {
  const items = [["total", "كل المواقع", s.total], ["ok", "سليم", s.ok], ["slow", "بطيء", s.slow], ["degraded", "فيه عطل", s.degraded], ["down", "واقف", s.down]];
  $("cards").innerHTML = items.map(([k, l, v]) => `<div class="card ${k}"><b>${v}</b><span>${l}</span></div>`).join("") +
    `<div class="card"><b dir="ltr">${s.p50 ?? "-"}<small> ms</small></b><span>وسيط الاستجابة (p95: ${s.p95 ?? "-"})</span></div>`;
}

function renderChanges(ch, results) {
  const real = ch.filter((c) => c.from !== null);
  const bad = results.filter((r) => r.state !== "ok");
  const lines = [];
  for (const c of real) lines.push(`${esc(c.repo)}: ${LABEL[c.from]} ← ${LABEL[c.to]}`);
  if (!real.length && ch.length === results.length) lines.push("ده أول فحص، لسه مفيش مقارنة.");
  else if (!real.length) lines.push(bad.length ? "مفيش تغيير عن الفحص اللي قبله." : "كل المواقع سليمة ومفيش تغيير.");
  for (const r of bad) lines.push(`${esc(r.repo)} حالياً: ${LABEL[r.state]} (${esc(notes(r))})`);
  $("changes").innerHTML = lines.map((l) => `<li>${l}</li>`).join("");
}

function renderFilters() {
  const opts = [["all", "الكل"], ["ok", "سليم"], ["slow", "بطيء"], ["degraded", "فيه عطل"], ["down", "واقف"]];
  $("filters").innerHTML = opts.map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${k === filter}">${l}</button>`).join("");
  $("filters").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; renderFilters(); renderRows(); }));
}

function renderRows() {
  const t = term.trim().toLowerCase();
  const rows = data.results.filter((r) => (filter === "all" || r.state === filter) && (!t || r.repo.toLowerCase().includes(t)));
  $("rows").innerHTML = rows.map((r) =>
    `<tr><td><a href="${esc(safeWebUrl(r.url))}" rel="noopener">${esc(r.repo)}</a><br><span class="muted small">${esc(r.category)}</span></td>` +
    `<td><span class="pill ${r.state}">${LABEL[r.state]}</span></td><td>${r.ms ?? "-"}${r.ms ? " ms" : ""}</td><td>${esc(notes(r))}</td></tr>`).join("");
  $("none").hidden = rows.length > 0;
}

function renderTrend(h) {
  const svg = $("trend");
  if (!h.length) { svg.innerHTML = ""; return; }
  const W = 600, H = 120, pad = 14, max = Math.max(...h.map((x) => x.total), 1);
  const x = (i) => (h.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (h.length - 1));
  const y = (v) => H - pad - (v / max) * (H - 2 * pad);
  const pts = h.map((e, i) => `${x(i).toFixed(1)},${y(e.ok).toFixed(1)}`).join(" ");
  svg.innerHTML = `<polyline points="${pts}" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linejoin="round"/>` +
    h.map((e, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(e.ok).toFixed(1)}" r="3.5" fill="${e.ok === e.total ? "#34d399" : "#fb923c"}"><title>${esc(e.at)}: ${e.ok}/${e.total}</title></circle>`).join("");
}

async function load() {
  try {
    const [s, h] = await Promise.all([fetch("data/status.json", { cache: "no-cache" }), fetch("data/history.json", { cache: "no-cache" })]);
    if (!s.ok) throw new Error("status " + s.status);
    data = await s.json();
    const hist = h.ok ? await h.json() : [];
    const when = new Date(data.generatedAt);
    $("stamp").textContent = "آخر فحص: " + when.toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" });
    renderCards(data.summary); renderChanges(data.changes || [], data.results); renderFilters(); renderRows(); renderTrend(hist);
    $("q").addEventListener("input", (e) => { term = e.target.value; renderRows(); });
  } catch (e) {
    $("stamp").textContent = "مقدرتش أحمّل بيانات الفحص (" + e.message + ").";
  }
}
load();
