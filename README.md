<!-- ak-author -->
<p align="center">
  <a href="https://eng-amer-karim.vercel.app"><img src="author.png" width="88" height="88" alt="Eng. Amer Karim"></a><br>
  <a href="https://eng-amer-karim.vercel.app"><b>Eng. Amer Karim</b> — Senior 2027 · One Day or Day One</a>
</p>

---

# Pulse

Health monitor for a personal web ecosystem. It reads the project registry of the hub site (`eco/ecosystem.json`), checks every live site, keeps a history, and shows a dashboard.

Live dashboard (GitHub Pages): https://amerkarim114-hab.github.io/Pulse/

## What a check does (read only)

One `GET` per site, then `HEAD` on up to 12 same-origin scripts, styles and images from the page. It never logs in, never submits a form and never writes to a site.

States: `ok`, `slow` (answered, over 2.5 s), `degraded` (answered 200 but a local file is missing), `down` (error, timeout or HTTP 400+).

## Run

```
node scripts/run.mjs        # needs Node 20+, no packages
npm test                    # 10 tests, no network needed
```

Output: `data/status.json` (latest run, with state changes since the previous run) and `data/history.json` (one summary per run, last 120).

`PULSE_REGISTRY` overrides the registry URL.

## Files

- `src/lib.mjs` pure logic (parsing, classifying, summaries, diffs).
- `src/check.mjs` network checks.
- `scripts/run.mjs` the runner.
- `index.html`, `app.js`, `style.css` the dashboard (no build step).
- `docs/` architecture and the scheduled-run workflow.

## Scheduled runs

See `docs/SCHEDULE.md`. The workflow file needs a GitHub token with the Workflows permission, so it is shipped as a document, not enabled.

## Security

No secrets, no logins, no private repo data. The registry it reads is already public.
