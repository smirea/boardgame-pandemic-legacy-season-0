---
name: design-critic
description: Cross-model design review for new player-facing UI surfaces and major visual/layout changes under apps/ui/. Focuses on tactile 1962 tabletop craft against positive desk references and negative reject anchors. Currently UNCALIBRATED — read the top banner before running.
---

# Design Critic

## Status: Needs Calibration — do not treat verdicts as calibrated yet

Previous reviews used same-model grading (`gemini-4-neon` reviewing `gemini-4-neon`) and accepted beige web forms, CRUD grids, and tab strips wrapped in `<PaperSheet>` that fell far below the approved 3D desk craft. Even top ablation runs still exhibited bureaucratic kickers and form-grid patterns.

Until calibrated with the user:

- **Do not claim a calibrated PASS.** `bun run lint:design`, `bun run lint:arch`, and `bun run probe:motion` still must pass.
- Capture and inspect your own screens at both `1440×900` and `1280×720` side-by-side with `docs/design/reference/` (positive) and `docs/design/reject/` (negative), and note in your final message that the critic needs calibration.
- **How to calibrate (its own task with the user):**
  1. Confirm the positive (`docs/design/reference/`) and negative (`docs/design/reject/`) visual anchors with the user.
  2. Run a cross-model critic (`critic.md`) on 3–4 screens the user has already judged (both approved and rejected).
  3. Verify the critic's Concept Gate and PASS/FAIL verdicts agree with the user's judgments; tune `DESIGN.md` / `critic.md` if they disagree.
  4. Remove this banner once calibrated.

---

## Rules (once calibrated)

- **Scope:** Run on new player-facing screens, artifacts, rituals, story stages, or major layout/visual redesigns. Skip small tweaks, bug fixes, wiring edits, and `/debug` workbench chrome.
- **Cross-model independence:** The critic MUST be a fresh review agent from a **different model family** than the author (e.g., Claude Opus 5.5 reviewing Gemini, or Gemini 4 Neon reviewing Claude — never same-model monoculture).
- **Brief is `critic.md`, unchanged:** Hand the critic only what changed for the player and where to capture it; never pass your opinions or checklist conclusions.
- **Tool-enforced 3-FAIL stop rule:** After every review verdict, record it via `capture.ts --record-verdict PASS|FAIL --target <slug>`. On the 3rd consecutive FAIL for one target, `capture.ts` exits with code **`42` (`STOP_FOR_USER`)** — stop local patching immediately and show the user the screenshots and findings.

## Before requesting review

1. Pass `bun run lint:design`, `bun run lint:arch`, and `bun run probe:motion`.
2. Capture your screens at both laptop sizes and inspect them honestly against `docs/design/reference/` and `docs/design/reject/`:

```sh
./.agents/skills/design-critic/scripts/capture.ts game:prologue-play game:lobby --size 1440x900
./.agents/skills/design-critic/scripts/capture.ts game:prologue-play game:lobby --size 1280x720
```

## Requesting review

Launch a fresh cross-model `delegate_task` (`role: "review"`, `isolation: "shared"`):

```text
Read .agents/skills/design-critic/critic.md and follow it exactly. Do not edit any file.

Under review: <commit range or files>
What it changes for the player: <one or two factual sentences>
Where to see it: <capture.ts targets and interactions>
App: <origin, e.g. http://127.0.0.1:14240>
```
