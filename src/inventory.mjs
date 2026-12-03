// Pure inventory merge: GitHub repos + Vercel projects + hub registry + hub folders.
// Unknown stays null. Nothing is guessed.

export const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

export function parseHubProjects(js) {
  const m = /window\.PROJECTS\s*=\s*(\[[\s\S]*?\])\s*;?\s*(?:$|window\.)/.exec(js || "");
  if (!m) throw new Error("projects.js: PROJECTS array not found");
  return JSON.parse(m[1]);
}

export function mergeInventory({ repos = [], vercel = [], registry = [], hubFolders = [] }) {
  const R = new Map(repos.map((r) => [norm(r.name), r]));
  const V = new Map(vercel.map((v) => [norm(v.name), v]));
  const G = new Map(registry.map((g) => [norm(g.repo), g]));
  const H = new Set(hubFolders.map((h) => norm(h.f)));
  const keys = [...new Set([...R.keys(), ...V.keys(), ...G.keys()])].sort();
  return keys.map((k) => {
    const r = R.get(k), v = V.get(k), g = G.get(k);
    const pagesUrl = r && r.has_pages ? `https://${r.owner}.github.io/${r.name}/` : null;
    const vercelUrl = v && v.url ? `https://${v.url}` : null;
    return {
      name: (r && r.name) || (v && v.name) || (g && g.repo),
      repoUrl: r ? r.html_url : null,
      description: r ? r.description || null : null,
      languages: r ? r.languages || null : null,
      lastPush: r ? r.pushed_at : null,
      archived: r ? r.archived : null,
      pagesUrl,
      vercelUrl,
      vercelGitConnected: v ? Boolean(v.repo) : null,
      vercelProductionDeployed: v ? v.note !== "No Production Deployment" : null,
      inRegistry: Boolean(g),
      category: g ? g.category : null,
      duplicatesHubFolder: Boolean(r && H.has(k)),
    };
  });
}

// Findings are computed from the merged rows plus live checks, never invented.
export function findings(rows, checks = {}) {
  const url = (r) => [r.pagesUrl, r.vercelUrl].filter(Boolean);
  const bad = [];
  for (const r of rows) for (const u of url(r)) {
    const c = checks[u];
    if (c && (c.status !== 200 || c.redirected)) bad.push({ name: r.name, url: u, status: c.status, redirected: Boolean(c.redirected) });
  }
  return {
    total: rows.length,
    withRepo: rows.filter((r) => r.repoUrl).length,
    withPages: rows.filter((r) => r.pagesUrl).length,
    withVercel: rows.filter((r) => r.vercelUrl).length,
    onBoth: rows.filter((r) => r.pagesUrl && r.vercelUrl).length,
    noLiveUrl: rows.filter((r) => !r.pagesUrl && !r.vercelUrl).map((r) => r.name),
    vercelWithoutRepoMatch: rows.filter((r) => !r.repoUrl).map((r) => r.name),
    vercelNoProductionDeploy: rows.filter((r) => r.vercelProductionDeployed === false).map((r) => r.name),
    vercelNotGitConnected: rows.filter((r) => r.vercelGitConnected === false).map((r) => r.name),
    notInRegistry: rows.filter((r) => r.repoUrl && !r.inRegistry).map((r) => r.name),
    missingDescription: rows.filter((r) => r.repoUrl && !r.description).map((r) => r.name),
    duplicatesOfHubFolder: rows.filter((r) => r.duplicatesHubFolder).length,
    badLinks: bad,
  };
}
