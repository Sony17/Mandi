# Agent harness: builder ⇄ judge until market ready

```
 roadmap.json ─► BUILDER (claude -p, edits code) ─► GATES (install/typecheck/build/test)
                     ▲                                        │
                     │  blockers + next actions               ▼
                     └──────────── not ready ◄──── JUDGE (claude -p, read-only, rubric 0–10)
                                                              │ market ready
                                                              ▼
                                                       milestone done ✔
```

**Market ready** = all gates pass **and** weighted judge score ≥ 8 **and** no criterion < 6 **and** zero blockers.
Rubric, weights and thresholds live in `roadmap.json` → `marketReady`.

## Run

Watch it live (open http://localhost:4646):
```bash
node harness/serve.mjs
```

Try it free with fake agents:
```bash
node harness/loop.mjs --milestone M1 --dry-run
```

Real run (uses the `claude` CLI and costs API money – get Sony's OK first):
```bash
git checkout -b claude/m1-farmer-listings && node harness/loop.mjs --milestone M1
```

Options: `--max-iters 5` · `--max-usd 15` (hard spend cap per milestone) · `--threshold 8`.

## Stop
Press **Stop loop** on the dashboard, or `touch harness/state/STOP`. The loop halts after the current step.

## Files
| File | What |
|---|---|
| `roadmap.json` | Milestones, tasks, gate commands, judge rubric, budgets, agent tool allow-lists |
| `loop.mjs` | The loop engine. Writes `state/status.json` + `state/events.jsonl` (git-ignored) |
| `prompts/builder.md`, `prompts/judge.md` | Agent prompts |
| `dashboard/index.html` + `serve.mjs` | Live dashboard (polls every 2s, local only) |
| `../.claude/agents/` | Same builder/judge as Claude Code subagents for interactive use |

Exit code: `0` market ready, `2` not ready / stopped / budget hit.
