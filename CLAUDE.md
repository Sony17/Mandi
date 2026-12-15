# Mandi – rules for Claude Code

Read `HANDOFF.md` (product + milestones) and `docs/STATUS.md` (audit) first.

- One branch per milestone (`claude/m<N>-<topic>`), one PR per milestone with a short test checklist.
- Payments in **test mode only**. Secrets live in `.env.local`, never committed; keep `.env.example` up to date.
- **No** WhatsApp messages, production deploys or spending without Sony's OK.
- Farmer UI: Hindi first, big buttons (≥48px), works at 360px width, offline-tolerant PWA.
- Store only Aadhaar **last 4** digits. Auth on every write.
- Every feature ships with a test. `npm run build` must pass before you say "done".
- Milestones 1–5 run through the builder ⇄ judge harness: see `harness/README.md`.
