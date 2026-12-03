import test from "node:test";
import assert from "node:assert/strict";
import { mergeInventory, findings, parseHubProjects, norm } from "../src/inventory.mjs";

const repos = [
  { name: "Split-Bill", owner: "o", html_url: "https://github.com/o/Split-Bill", description: null, languages: ["HTML"], pushed_at: "2026-12-01", archived: false, has_pages: true },
  { name: "Lonely", owner: "o", html_url: "https://github.com/o/Lonely", description: "x", languages: null, pushed_at: "2026-11-01", archived: false, has_pages: false },
];
const vercel = [
  { name: "split-bill", url: "split-bill-eosin.vercel.app", repo: "o/Split-Bill", note: null },
  { name: "ghost", url: null, repo: null, note: "No Production Deployment" },
];
const rows = mergeInventory({ repos, vercel, registry: [{ repo: "Split-Bill", category: "Project" }], hubFolders: [{ f: "split-bill" }] });

test("norm ignores case and punctuation", () => assert.equal(norm("Split-Bill"), norm("split_bill")));
test("merges the same project across GitHub and Vercel", () => {
  const r = rows.find((x) => x.name === "Split-Bill");
  assert.equal(r.pagesUrl, "https://o.github.io/Split-Bill/");
  assert.equal(r.vercelUrl, "https://split-bill-eosin.vercel.app");
  assert.equal(r.inRegistry, true);
  assert.equal(r.duplicatesHubFolder, true);
});
test("unknown stays null, not guessed", () => {
  const g = rows.find((x) => x.name === "ghost");
  assert.equal(g.repoUrl, null);
  assert.equal(g.description, null);
  assert.equal(g.vercelProductionDeployed, false);
  assert.equal(rows.find((x) => x.name === "Lonely").languages, null);
});
test("findings report real gaps and bad links", () => {
  const f = findings(rows, { "https://o.github.io/Split-Bill/": { status: 404 }, "https://split-bill-eosin.vercel.app": { status: 200 } });
  assert.deepEqual(f.noLiveUrl.sort(), ["Lonely", "ghost"]);
  assert.deepEqual(f.vercelWithoutRepoMatch, ["ghost"]);
  assert.deepEqual(f.notInRegistry, ["Lonely"]);
  assert.equal(f.badLinks.length, 1);
  assert.equal(f.onBoth, 1);
});
test("parseHubProjects reads the PROJECTS array and rejects junk", () => {
  assert.deepEqual(parseHubProjects('window.PROJECTS=[{"f":"A","t":"a"}];'), [{ f: "A", t: "a" }]);
  assert.throws(() => parseHubProjects("nothing here"));
});
