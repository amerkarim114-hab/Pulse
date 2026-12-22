// Pure helpers: no network here, so they are easy to test.

export function extractTitle(html) {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html || "");
  return m ? m[1].replace(/\s+/g, " ").trim().slice(0, 120) : "";
}

export function hasViewport(html) {
  return /<meta[^>]+name=["']?viewport/i.test(html || "");
}

export function hasDescription(html) {
  return /<meta[^>]+name=["']?description/i.test(html || "");
}

// Same-origin script, style and image URLs found in the HTML (max `limit`).
export function localAssets(html, pageUrl, limit = 12) {
  const out = new Set();
  const re = /(?:src|href)=["']?([^"'\s>#]+\.(?:js|mjs|css|png|jpe?g|svg|webp|gif|json))(?:\?[^"'\s>]*)?["']?/gi;
  let m;
  while ((m = re.exec(html || "")) && out.size < limit) {
    const raw = m[1];
    if (/^(data:|mailto:|javascript:)/i.test(raw)) continue;
    try {
      const u = new URL(raw, pageUrl);
      if (u.origin === new URL(pageUrl).origin) out.add(u.href);
    } catch { /* ignore bad URLs */ }
  }
  return [...out];
}

// ok: fast and clean. slow: answered but slow. down: error or no answer.
// degraded: answered 200 but something on the page is broken.
export function classify({ status, ms, brokenAssets = [] }, slowMs = 2500) {
  if (!status || status >= 400) return "down";
  if (brokenAssets.length) return "degraded";
  if (ms > slowMs) return "slow";
  return "ok";
}

export function summarize(results) {
  const counts = { ok: 0, slow: 0, degraded: 0, down: 0 };
  for (const r of results) counts[r.state] = (counts[r.state] || 0) + 1;
  const times = results.filter((r) => r.ms).map((r) => r.ms).sort((a, b) => a - b);
  const p = (q) => (times.length ? times[Math.min(times.length - 1, Math.floor(q * times.length))] : null);
  return { total: results.length, ...counts, p50: p(0.5), p95: p(0.95) };
}

// Keep one summary per run, newest last, at most `max` runs.
export function appendHistory(history, entry, max = 120) {
  const next = [...(history || []), entry];
  return next.slice(-max);
}

// Compare two runs and return what changed state.
export function diffRuns(prev, next) {
  const before = new Map((prev || []).map((r) => [r.repo, r.state]));
  const changes = [];
  for (const r of next) {
    const was = before.get(r.repo);
    if (was && was !== r.state) changes.push({ repo: r.repo, from: was, to: r.state });
    if (!was) changes.push({ repo: r.repo, from: null, to: r.state });
  }
  return changes;
}

export function parseRegistry(json) {
  const list = Array.isArray(json) ? json : json && json.projects;
  if (!Array.isArray(list)) throw new Error("registry has no projects list");
  return list
    .filter((p) => p && p.repo && p.deployUrl)
    .map((p) => ({ repo: p.repo, category: p.category || "", url: p.deployUrl }));
}

// Only permit safe public web links in the dashboard.
export function safeWebUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "#";
  } catch { return "#"; }
}
