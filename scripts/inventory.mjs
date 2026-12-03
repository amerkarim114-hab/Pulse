// Builds data/inventory.json from live sources. Read-only. Needs Node 20+.
// GITHUB_TOKEN is optional (raises the API rate limit); it is never written to disk.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { mergeInventory, findings, parseHubProjects } from "../src/inventory.mjs";

const OWNER = process.env.PULSE_OWNER || "amerkarim114-hab";
const HUB = process.env.PULSE_HUB || "https://eng-amer-karim.vercel.app";
const gh = async (path) => {
  const h = { accept: "application/vnd.github+json", "user-agent": "Pulse-inventory/1.0" };
  if (process.env.GITHUB_TOKEN) h.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(`https://api.github.com${path}`, { headers: h });
  if (!r.ok) throw new Error(`GitHub ${path}: HTTP ${r.status}`);
  return r.json();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const repos = [];
for (let page = 1; ; page++) {
  const part = await gh(`/users/${OWNER}/repos?per_page=100&page=${page}&type=owner`);
  repos.push(...part);
  if (part.length < 100) break;
}
const slim = [];
for (const r of repos) {
  let languages = null;
  try { languages = Object.keys(await gh(`/repos/${OWNER}/${r.name}/languages`)); } catch { /* stays null = unknown */ }
  slim.push({ name: r.name, owner: OWNER, html_url: r.html_url, description: r.description, languages, pushed_at: r.pushed_at, archived: r.archived, has_pages: r.has_pages });
  await sleep(80);
}
const registry = (await (await fetch(`${HUB}/eco/ecosystem.json`)).json()).projects;
const hubFolders = parseHubProjects(await (await fetch(`${HUB}/projects.js`)).text());
const vercel = JSON.parse(await readFile("data/vercel-projects.json", "utf8"));

const rows = mergeInventory({ repos: slim, vercel: vercel.projects, registry, hubFolders });
const checks = {};
for (const row of rows) for (const u of [row.pagesUrl, row.vercelUrl].filter(Boolean)) {
  const t = Date.now();
  try {
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Pulse-inventory/1.0" } });
    checks[u] = { status: res.status, ms: Date.now() - t, redirected: res.status >= 300 && res.status < 400 };
  } catch (e) { checks[u] = { status: 0, ms: Date.now() - t, error: String(e.cause?.code || e.name) }; }
  await sleep(60);
}
const out = { generatedAt: new Date().toISOString(), sources: { github: `users/${OWNER}/repos (public only; private repos are invisible to this token: unknown)`, vercel: { file: "data/vercel-projects.json", capturedAt: vercel.capturedAt, note: vercel.note }, registry: `${HUB}/eco/ecosystem.json`, hubFolders: hubFolders.length }, summary: findings(rows, checks), checks, rows };
await mkdir("data", { recursive: true });
await writeFile("data/inventory.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out.summary, noLiveUrl: out.summary.noLiveUrl.length, notInRegistry: out.summary.notInRegistry.length, missingDescription: out.summary.missingDescription.length, vercelNotGitConnected: out.summary.vercelNotGitConnected.length, badLinks: out.summary.badLinks.length }));
