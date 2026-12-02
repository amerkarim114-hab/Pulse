import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { checkSite } from "../src/check.mjs";

function serve() {
  const srv = http.createServer((req, res) => {
    if (req.url === "/ok/") { res.setHeader("content-type", "text/html"); res.end('<title>OK</title><meta name=viewport content=x><script src="app.js"></script>'); }
    else if (req.url === "/ok/app.js") { res.end("1"); }
    else if (req.url === "/broken/") { res.setHeader("content-type", "text/html"); res.end('<title>B</title><img src="missing.png">'); }
    else if (req.url === "/slow/") { setTimeout(() => { res.setHeader("content-type", "text/html"); res.end("<title>S</title>"); }, 300); }
    else { res.statusCode = 404; res.end("no"); }
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv)));
}

test("checkSite against a local server: ok, degraded, slow, down", async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const ok = await checkSite({ repo: "ok", url: base + "/ok/" });
    assert.equal(ok.state, "ok"); assert.equal(ok.title, "OK"); assert.equal(ok.viewport, true);
    const bad = await checkSite({ repo: "b", url: base + "/broken/" });
    assert.equal(bad.state, "degraded"); assert.deepEqual(bad.brokenAssets, ["/broken/missing.png"]);
    const slow = await checkSite({ repo: "s", url: base + "/slow/" }, { slowMs: 100 });
    assert.equal(slow.state, "slow");
    const down = await checkSite({ repo: "d", url: base + "/nope/" });
    assert.equal(down.state, "down"); assert.equal(down.status, 404);
    const dead = await checkSite({ repo: "x", url: "http://127.0.0.1:1/" }, { timeoutMs: 2000 });
    assert.equal(dead.state, "down"); assert.equal(dead.status, 0);
  } finally { srv.close(); }
});
