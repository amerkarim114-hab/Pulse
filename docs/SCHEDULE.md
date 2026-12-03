# Scheduled runs (prepared, NOT enabled)

Pulse is a snapshot until something runs it on a schedule. GitHub Pages hosting has no scheduler, so this file holds a ready workflow that does it with GitHub Actions. Nothing here is active.

Why not "commit data back to the repo": a push made with the built-in `GITHUB_TOKEN` does not start a Pages build, so the dashboard would stay stale. This workflow deploys the Pages artifact directly instead.

## What approval is needed

1. Save the YAML below as `.github/workflows/pulse.yml`. Pushing a workflow file needs a token with the Workflows permission (an access change).
2. In the repo settings, Pages source must change from "Deploy from a branch" to "GitHub Actions" (a settings change).

Neither is done. Until both are, the live dashboard shows the last committed snapshot and says so.

## Workflow

History is kept across runs by downloading the previous `data/history.json` and `data/status.json` from the live site before the check, so each deploy appends to the last one.

```yaml
name: pulse
on:
  schedule: [{ cron: "17 */6 * * *" }]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pulse
  cancel-in-progress: false
jobs:
  check:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deploy.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm test
      - name: Restore previous history from the live site
        run: |
          mkdir -p data
          for f in history status; do
            curl -fsS "https://amerkarim114-hab.github.io/Pulse/data/$f.json" -o "data/$f.json" || echo "no previous $f.json, starting fresh"
          done
      - run: node scripts/run.mjs
      - name: Assemble site
        run: |
          mkdir _site
          cp index.html app.js style.css _site/
          cp -r data _site/data
      - uses: actions/upload-pages-artifact@v3
        with: { path: _site }
      - id: deploy
        uses: actions/deploy-pages@v4
```

The dashboard keeps showing "generated at <time>" and the snapshot label, so a stalled schedule is visible, not hidden. Free GitHub Actions minutes cover this (public repo). Scheduled workflows are paused by GitHub after 60 days without repo activity.
