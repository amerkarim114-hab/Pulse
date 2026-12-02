# Scheduled runs (not enabled)

Save this as `.github/workflows/pulse.yml`. Pushing a workflow file needs a token with the Workflows permission, and the job needs `contents: write`. That is an access change, so it waits for the owner's approval.

```yaml
name: pulse
on:
  schedule: [{ cron: "17 */6 * * *" }]
  workflow_dispatch:
permissions:
  contents: write
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm test
      - run: node scripts/run.mjs
      - run: |
          git config user.name "pulse-bot"
          git config user.email "pulse-bot@users.noreply.github.com"
          git add data
          git diff --cached --quiet || git commit -m "Pulse: update status" && git push
```
