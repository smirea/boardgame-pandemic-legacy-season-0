---
name: design-critic
description: The design review for new UI surfaces and significant design or layout changes under apps/ui/. Read it before calling a new screen, artifact, ritual, story beat, or major layout/visual redesign done, and when asked to review one. Exempts small tweaks, QoL fixes, and /debug workbench routes. A fresh Gemini 4 Neon agent that did not write the change looks at the running app at laptop size and judges it against DESIGN.md and the approved map renderer reference captures.
---

# Design critic

Calibrated against the approved 1962 3D back-room desk direction on `/debug/renderer` (`docs/design/reference/01-renderer-desk-1440x900.png` and `docs/design/reference/02-renderer-passport-open-1440x900.png`).

The first build of this UI — and later a batch of flat `/debug` prototypes — passed tests, lint, type checks, and browser QA while coming out as a dark web dashboard in spy colors with CSS-gradient material fakes and recreated component doppelgängers. This skill is the adversarial check that blocks that before the user sees it. If you are the reviewer, your instructions are in [critic.md](critic.md). The rest of this file is for the author.

## Rules

- **When to run the review:** Run `design-critic` when creating a new player-facing screen, game artifact, component, ritual, or story beat, or when significantly updating a design, layout, or visual/interaction system. Do **not** run it on routine small tweaks, bug fixes, copy/wiring adjustments, or QoL edits, and **never** run it on `/debug` routes (the workbench index, sidebar, stubs, or developer chrome). When a brand-new player-facing artifact is built and previewed on a specimen bench, review only the game artifact itself, never `/debug` route chrome.
- **The author never reviews their own change.** Not in the same session, and not through a subagent handed the author's checklist or conclusions.
- **The critic's brief is `critic.md`, unchanged.** The author adds only what changed and where to see it.
- **The critic is Gemini 4 Neon** (`providerInstanceId: "antigravity"`, `model: "gemini-4-neon"`, `thought_level: "xhigh"`), run as a fresh review agent even when the author also ran on Neon. Never a small or fast model. A functional playtest ("does the turn loop work") is a different job and never counts as this review.
- **A new UI surface or significant design/layout change is done when `bun run lint:design` passes and the critic's verdict is PASS.** Tests, the type check, and a clean console say nothing about design.

## Before you ask

1. Run `bun run lint:design` and fix what it reports.
2. Look at your own work at both laptop sizes (`1440x900` and `1280x720`) side-by-side with `docs/design/reference/`:

   ```sh
   ./.agents/skills/design-critic/scripts/capture.ts renderer renderer:passport cards tone
   ./.agents/skills/design-critic/scripts/capture.ts renderer cards tone --size 1280x720
   ```

   With no arguments it captures `renderer`, `renderer:passport`, `cards`, and `tone` at 1440×900. `--help` lists all options (`debug`, `table`, any `/debug/<slug>`, `renderer:passport`, `renderer:move`, `renderer:card`). It prints one PNG path per screen (plus sequence descriptions and frame-by-frame pose continuity for `renderer:*` motion actions) and writes outside the repo. Run from the repo root, or pass `--url <origin>`.
3. Verify you did not recreate any prior art from `apps/ui/src/lib/` or fake physical materials/rituals with CSS gradients or binary toggles.
4. Fix everything you can spot yourself. Don't send the critic a screen you have not compared honestly against `docs/design/reference/`.

## Requesting the review

Start a fresh review agent. In T3 Code that is `delegate_task` with `role: "review"` and `target: { providerInstanceId: "antigravity", model: "gemini-4-neon", options: { thought_level: "xhigh" } }`. Its whole task is:

```text
Read .agents/skills/design-critic/critic.md and follow it exactly. Do not edit any file.

Under review: <commit range, or "uncommitted changes in <files>">
What it changes for the player: <one or two sentences of fact>
Where to see it: <capture.ts targets, plus the clicks or keys that reach any state a target doesn't>
App: <origin, such as http://127.0.0.1:14240>
```

Leave out your opinion of the result, your own checklist, and anything you would like ignored. If the user told you to leave something as it is, state that as a fact and say where they said it.

## Acting on the verdict

- **FAIL:** fix every violation, then request a new review from a new agent. A re-review is never a follow-up message to the last critic.
- **You disagree with a finding, or think `DESIGN.md` is wrong:** take it to the user with the screenshot. Don't ship past it.
- **Three FAILs in a row on one change:** stop and show the user the screenshots and the open findings. The approach is probably wrong, not the details.
- **PASS:** quote the verdict line and the list of screens reviewed in your final message.
- **Existing** findings are outside your change. List them in your final message.
- **Suggestions** are optional.

## Reference screens

`docs/design/reference/` holds 1440×900 captures of screens the user has approved, and the critic compares against them first:
- `docs/design/reference/01-renderer-desk-1440x900.png` — Full-frame 1962 3D back-room desk, tactical cartographic world map, 3D month/threat tracks, ashtray, coffee cup, and edge-peeking embossed leather passports.
- `docs/design/reference/02-renderer-passport-open-1440x900.png` — Embossed 3D diplomatic passport thrown open under leaning camera showing two-ink guilloché security paper, bearer spread, and visa stamps.

Only the user approves new reference screens. When they do, save the 1440×900 capture in `docs/design/reference/` in the same change and name it in `DESIGN.md`.

## Laptop only

The table is built for one laptop screen (`DESIGN.md` §1 and §10). The reference viewport is 1440×900, and the table must hold at 1280×720. Don't build, capture, test, or review phone, tablet, or narrow-window layouts. This overrides any general instruction to check web UI at phone widths.
