import { classify, extractTitle, hasDescription, hasViewport, localAssets } from "./lib.mjs";

const UA = "Pulse/1.0 (read-only health check)";

async function timed(url, init, timeoutMs) {
  const t = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal, headers: { "user-agent": UA }, redirect: "follow" });
    const html = init.method === "GET" && (res.headers.get("content-type") || "").includes("html")
      ? (await res.text()).slice(0, 600000) : "";
    return { res, html, ms: Date.now() - t };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkSite(site, { timeoutMs = 15000, slowMs = 2500 } = {}) {
  const out = { repo: site.repo, category: site.category, url: site.url, checkedAt: new Date().toISOString() };
  try {
    const { res, ms, html } = await timed(site.url, { method: "GET" }, timeoutMs);
    const brokenAssets = [];
    for (const a of localAssets(html, res.url)) {
      try {
        const r = await timed(a, { method: "HEAD" }, 10000);
        if (r.res.status >= 400) brokenAssets.push(new URL(a).pathname);
      } catch {
        brokenAssets.push(new URL(a).pathname);
      }
    }
    Object.assign(out, {
      status: res.status,
      ms,
      title: extractTitle(html),
      viewport: hasViewport(html),
      description: hasDescription(html),
      hsts: res.headers.has("strict-transport-security"),
      brokenAssets,
    });
  } catch (e) {
    Object.assign(out, { status: 0, ms: null, error: e.name === "AbortError" ? "timeout" : String(e.message || e).slice(0, 80), brokenAssets: [] });
  }
  out.state = classify(out, slowMs);
  return out;
}

export async function checkAll(sites, { concurrency = 6, ...opts } = {}) {
  const results = new Array(sites.length);
  let i = 0;
  async function worker() {
    while (i < sites.length) {
      const n = i++;
      results[n] = await checkSite(sites[n], opts);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}
