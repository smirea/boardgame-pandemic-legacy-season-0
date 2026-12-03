---
name: design-critic
description: The design review every UI change in this repo must pass. Read it before you call any change to a screen, component, interaction, animation or story beat under apps/ui/ done, and when you are asked to review one. A fresh agent that did not write the change looks at the running app at laptop size and judges it against DESIGN.md. It covers how the author requests the review, what the critic does, and what a verdict means.
---

# Design critic

The first build of this UI (December 2026) passed its tests, lint, type check and three rounds of browser QA. It came out as a dark web dashboard in spy colors, which is the one thing `DESIGN.md` §2 rules out. Nothing in that process compared a screen with `DESIGN.md`:

- "Done" was defined as green checks, no console errors and no overlapping elements.
- Every component was written and committed before anyone opened the app.
- The author wrote the reviewer's checklist, so the reviewer checked what the author already believed.
- The reviewer was a mid-effort model that spent five minutes on it.

This skill is the check that was missing. If you are the reviewer, your instructions are in [critic.md](critic.md). The rest of this file is for the author.

## Rules

- **Every change to what a player sees or does gets a review.** That covers layout, components, copy on screen, hover and click behaviour, motion, rituals, story beats and art placement. A change with no visible effect needs none.
- **The author never reviews their own change.** Not in the same session, and not through a subagent that was handed the author's checklist or conclusions.
- **The critic's brief is `critic.md`, unchanged.** The author adds only what changed and where to see it.
- **The critic is the strongest model available, at high reasoning effort,** and from a different model family than the author when one is available. Never a small or fast model. A functional playtest ("does the turn loop work") is a different job and never counts as this review.
- **A UI change is done when `bun run lint:design` passes and the critic's verdict is PASS.** Tests, the type check and a clean console say nothing about design.

## Before you ask

1. Run `bun run lint:design` and fix what it reports.
2. Look at your own work. Capture the screens you touched and open the images:

   ```sh
   ./.agents/skills/design-critic/scripts/capture.ts prologue-play january-forge
   ```

   With no arguments it captures all sixteen `/debug` milestones at 1440×900. `--help` lists the options. It prints one PNG path per screen and writes them outside the repo. Run it from the repo root, or pass `--url <origin>`: it reads `UI_PORT` from the root `.env`.
3. For anything a still image can't show (a hover, a ritual, a card moving between piles), do it in the browser and watch it.
4. Fix what you can see yourself. Don't send the critic a screen you have not looked at.

## Requesting the review

Start a fresh review agent. In T3 Code that is `delegate_task` with `role: "review"`. Its whole task is:

```text
Read .agents/skills/design-critic/critic.md and follow it exactly. Do not edit any file.

Under review: <commit range, or "uncommitted changes in <files>">
What it changes for the player: <one or two sentences of fact>
Where to see it: <milestone ids for capture.ts, plus the clicks that reach any state a milestone doesn't>
App: <origin, such as http://127.0.0.1:14240>
```

Leave out your opinion of the result, your own checklist, and anything you would like ignored. If the user told you to leave something as it is, state that as a fact and say where they said it.

## Acting on the verdict

- **FAIL:** fix every violation, then request a new review from a new agent. A re-review is never a follow-up message to the last critic.
- **You disagree with a finding, or think `DESIGN.md` is wrong:** take it to the user with the screenshot. Don't ship past it.
- **Three FAILs in a row on one change:** stop and show the user the screenshots and the open findings. The approach is probably wrong, not the details.
- **PASS:** quote the verdict line and the list of screens reviewed in your final message.
- **Expect it to take a while.** The first review of two screens and their overlays took fifteen minutes and found 47 violations. Ask for the screens you changed, not the whole game.
- **Existing** findings are outside your change. List them in your final message.
- **Suggestions** are optional.

## Reference screens

`docs/design/reference/` holds captures of screens the user has approved, and the critic compares against them first. None exist yet, so the critic judges against `DESIGN.md` and the printed components in `docs/game/media/original/`. Only the user approves a reference. When they do, save the 1440×900 capture there in the same change and name it in `DESIGN.md`.

## Laptop only

The table is built for one laptop screen (`DESIGN.md` §1 and §10). The reference viewport is 1440×900, and the table must hold at 1280×720. Don't build, capture, test or review phone, tablet or narrow-window layouts. This overrides any general instruction to check web UI at phone widths.
