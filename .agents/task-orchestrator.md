---
section: bg-pandemic-0
gc: agent-t3-worktree gc --repo .
teardown: agent-t3-worktree teardown
ship: pr-ship --merge
---

# Orchestrator

- Feedback tasks carry an annotated screenshot + `feedback.json` (`file:line` and `Route`). Fixes spotted on `/debug/<slug>` almost always belong in the production module under `apps/ui/src/lib/`.
- Client scope: laptop browser only (`1440×900` ref, holds at `1280×720`, zero page scroll).
- Shared files needing serialization: `apps/ui/src/lib/design/theme.ts` (`bun run gen:theme`), `docs/game/` (`bun run gen:content`), `@repo/game` state/commands, and `@stefan.inc/*` dependency repos.

# Worker

- Follow `AGENTS.md` and `DESIGN.md`. Verify UI changes in the running app at `1440×900` and `1280×720`, then stop the dev server.
- Before PR: `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test`, `bun run build`.
