import { readFile, writeFile, mkdir } from "node:fs/promises";
import { checkAll } from "../src/check.mjs";
import { appendHistory, diffRuns, parseRegistry, summarize } from "../src/lib.mjs";

const REGISTRY = process.env.PULSE_REGISTRY || "https://eng-amer-karim.vercel.app/eco/ecosystem.json";
const read = async (p, d) => { try { return JSON.parse(await readFile(p, "utf8")); } catch { return d; } };

const res = await fetch(REGISTRY, { headers: { "user-agent": "Pulse/1.0" } });
if (!res.ok) throw new Error(`registry ${res.status}`);
const sites = parseRegistry(await res.json());

const prev = await read("data/status.json", { results: [] });
const results = await checkAll(sites);
const summary = summarize(results);
const now = new Date().toISOString();

await mkdir("data", { recursive: true });
const status = { generatedAt: now, registry: REGISTRY, summary, changes: diffRuns(prev.results, results), results };
await writeFile("data/status.json", JSON.stringify(status, null, 1));
const history = appendHistory(await read("data/history.json", []), { at: now, ...summary });
await writeFile("data/history.json", JSON.stringify(history));
console.log(JSON.stringify(summary));
const bad = results.filter((r) => r.state !== "ok");
for (const r of bad) console.log(r.state, r.repo, r.status, r.ms, (r.brokenAssets || []).join(","));
