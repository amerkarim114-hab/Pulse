# Architecture

```
hub /eco/ecosystem.json  --GET-->  scripts/run.mjs  --> src/check.mjs (fetch each site)
                                        |                     |
                                        v                     v
                              data/status.json       src/lib.mjs (classify, summarize, diff)
                              data/history.json
                                        |
                                        v
                         index.html + app.js (static dashboard, GitHub Pages)
```

No database: the history is a small JSON file in the repo (120 runs). A database would add cost and a secret with no benefit at this size.
Each project stays independent: Pulse only reads public URLs.
