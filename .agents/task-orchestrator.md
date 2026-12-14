---
section: bg-pandemic-0
gc: agent-t3-worktree gc --repo .
teardown: agent-t3-worktree teardown
ship: pr-ship --merge
---

# Orchestrator

- Feedback tasks carry an annotated screenshot + `feedback.json` (`file:line` and `Route`). Fixes spotted on `/debug/<slug>` almost always belong in the production module under `apps/ui/src/lib/`.
- Client scope: laptop browser only (`1440×932` minimum, also check `1728×1117`, zero page scroll).
- Shared files needing serialization: `apps/ui/src/lib/design/theme.ts` (`bun run gen:theme`), `docs/game/` (`bun run gen:content`), `@repo/game` state/commands, and `@stefan.inc/*` dependency repos.

# Worker

- Read `AGENTS.md` fully on entry, on handoff and immediately after every compaction. Include this instruction in assignments and handoffs. Use the applicable design directives and playtest evidence. For the campaign rebuild, follow the local branch and review instructions in `AGENTS.md`.
- Verify UI changes in the built app at `1440×932` and `1728×1117`, then stop the servers you started.
- Before handoff run `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test`, `bun run build`.
