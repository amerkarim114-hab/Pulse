import test from "node:test";
import assert from "node:assert/strict";
import { appendHistory, classify, diffRuns, extractTitle, hasDescription, hasViewport, localAssets, parseRegistry, summarize } from "../src/lib.mjs";

test("extractTitle trims and collapses whitespace", () => {
  assert.equal(extractTitle("<html><title>\n  Hello   World </title>"), "Hello World");
  assert.equal(extractTitle("<p>no title</p>"), "");
});

test("viewport and description detection handles unquoted attributes", () => {
  assert.equal(hasViewport("<meta name=viewport content=x>"), true);
  assert.equal(hasViewport('<meta name="viewport" content="x">'), true);
  assert.equal(hasViewport("<meta charset=utf-8>"), false);
  assert.equal(hasDescription('<meta name="description" content="x">'), true);
  assert.equal(hasDescription("<title>x</title>"), false);
});

test("localAssets keeps only same-origin files and resolves relative paths", () => {
  const html = '<link href="style.css"><script src="/js/app.js?v=2"></script><img src="https://other.com/x.png"><img src="data:image/png;base64,AAA.png"><a href="#top">';
  const got = localAssets(html, "https://a.example/site/");
  assert.deepEqual(got.sort(), ["https://a.example/js/app.js", "https://a.example/site/style.css"]);
});

test("localAssets respects the limit", () => {
  const html = Array.from({ length: 30 }, (_, i) => `<img src="i${i}.png">`).join("");
  assert.equal(localAssets(html, "https://a.example/", 5).length, 5);
});

test("classify", () => {
  assert.equal(classify({ status: 200, ms: 300 }), "ok");
  assert.equal(classify({ status: 200, ms: 4000 }), "slow");
  assert.equal(classify({ status: 200, ms: 300, brokenAssets: ["/a.png"] }), "degraded");
  assert.equal(classify({ status: 404, ms: 100 }), "down");
  assert.equal(classify({ status: 0, ms: null }), "down");
});

test("summarize counts states and percentiles", () => {
  const s = summarize([
    { state: "ok", ms: 100 }, { state: "ok", ms: 200 }, { state: "slow", ms: 3000 }, { state: "down", ms: null },
  ]);
  assert.equal(s.total, 4);
  assert.equal(s.ok, 2);
  assert.equal(s.down, 1);
  assert.equal(s.p50, 200);
  assert.equal(s.p95, 3000);
});

test("appendHistory caps length and keeps newest", () => {
  let h = [];
  for (let i = 0; i < 130; i++) h = appendHistory(h, { i }, 120);
  assert.equal(h.length, 120);
  assert.equal(h.at(-1).i, 129);
  assert.equal(h[0].i, 10);
});

test("diffRuns reports state changes and new sites", () => {
  const prev = [{ repo: "a", state: "ok" }, { repo: "b", state: "ok" }];
  const next = [{ repo: "a", state: "down" }, { repo: "b", state: "ok" }, { repo: "c", state: "ok" }];
  assert.deepEqual(diffRuns(prev, next), [
    { repo: "a", from: "ok", to: "down" },
    { repo: "c", from: null, to: "ok" },
  ]);
});

test("parseRegistry accepts the hub format and skips entries without a live URL", () => {
  const out = parseRegistry({ projects: [{ repo: "x", deployUrl: "https://x.example", category: "c" }, { repo: "y" }] });
  assert.deepEqual(out, [{ repo: "x", category: "c", url: "https://x.example" }]);
  assert.throws(() => parseRegistry({}));
});

import { safeWebUrl } from "../src/lib.mjs";
test("dashboard links reject unsafe protocols and credentials", () => {
  assert.equal(safeWebUrl("javascript:alert(1)"), "#");
  assert.equal(safeWebUrl("https://user:pass@example.com"), "#");
  assert.equal(safeWebUrl("https://example.com"), "https://example.com/");
  assert.equal(safeWebUrl("not a URL"), "#");
});
