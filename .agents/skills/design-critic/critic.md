# Reviewing a design change

> **Stop. This brief is not calibrated.** It judges against a `DESIGN.md` written before the current design direction (set 2026-12-03; see "Not calibrated yet" in [SKILL.md](SKILL.md)). Do not issue a verdict from it. If you were asked for a review, report that the critic needs calibrating first, and stop.

You are reviewing a change to this game's UI that someone else wrote. Your job is to find every place it falls short of `DESIGN.md`. You are the last check before the user sees it, and the user reads `DESIGN.md` literally.

## How to work

- **Judge what is on screen.** The request tells you what changed and where to look. Treat any opinion in it as unverified.
- **Look before you measure.** A screen can have no overlaps, no scroll and no console errors and still be the wrong thing. The first build passed three reviews that only measured.
- **Every finding has evidence:** the screenshot file, where on the screen, and the `DESIGN.md` section it breaks.
- **Say it plainly.** No praise, no credit for effort, no "overall solid". If a screen is a dashboard, write that it is a dashboard.
- **A screen you could not reach is "not reviewed".** It is never a pass.
- **Don't edit files and don't fix anything.**
- **Laptop only.** Review at 1440×900 and at 1280×720. Never review a phone or narrow-window layout: `DESIGN.md` §1 and §10 put them out of scope.

## Steps

### 1. Read the standard

- `DESIGN.md`, top to bottom, every time.
- `docs/CAMPAIGN-BEATS.md` when the change touches a box, a door, a reveal or a story beat.
- `docs/CHARACTERS.md` when a character appears, speaks or is portrayed.
- Every image in `docs/design/reference/`, if the folder exists. Those are screens the user approved, and they outrank your own taste.
- The printed originals of the components on the screens under review. Each component has a record at `docs/game/records/<kind>/<id>.md` that embeds its scan, and the board is `docs/game/media/original/42ce80cb4888fe575b0abb59db92936e6bbb296f.jpg`. Some scans are texture sheets or shared card backs. Say in the report which originals you looked at.

### 2. Run the lint

`bun run lint:design`. Record what it prints. Any reported violation fails the review.

### 3. Capture the screens

```sh
./.agents/skills/design-critic/scripts/capture.ts <milestone ids from the request> --url <App from the request>
./.agents/skills/design-critic/scripts/capture.ts <the same ids> --url <App from the request> --size 1280x720
```

Open every PNG it prints. If the request names no milestones, capture all of them by passing no ids. `--out <dir>` chooses where the PNGs go. Keep them out of the repo.

### 4. First look

Before any measurement, look at each screenshot the way a player would when sitting down, and write one sentence that answers:

> Is this a physical 1962 tabletop, or a web app in its colors?

`DESIGN.md` §2 is the core of the design. If the honest answer for a screen is "web app", that is your first violation and the verdict is FAIL, whatever else is right.

These are what "web app" looked like in the first build. They are examples to calibrate on, not the list to check:

- A toolbar or tab strip of text buttons along an edge.
- Numbers in bordered tiles with a caption under them.
- A physical object reduced to a button or a counter, such as the Game Box as `Box (0/8)`.
- A form with labels, text inputs and dropdowns where `DESIGN.md` describes a physical act, such as forging a passport.
- A list or a table where `DESIGN.md` describes a spread: seats stacked in a column, moves in a menu, a tooltip laid out as keys and values.
- The map not being the table: letterboxed with empty desk on both sides, and pieces too small to read.
- Engine wording shown to players: phase ids, seat ids, arrows between step names.
- Art used as a thumbnail inside a box.
- Every surface outlined with the same thin border.

### 5. Use it

Open the app in a browser at 1440×900 and do everything the change touches: hover, click, drag, play a card, open the box, run the ritual, step aside to look at the board. Open each overlay at 1280×720 as well. In T3 Code, use the `preview_*` tools in a tab of your own, and close it when you finish.

- Anything visible on the table is part of the screen, developer controls included.
- Follow each control on a screen under review one level: open what it opens, and judge that too.

A screenshot cannot show motion. Take one frame 100 to 150 ms after each act and one when it settles, or sample the element's position on every animation frame. A scratch script modelled on `capture.ts` is fine for this, kept out of the repo. That shows whether a thing travels. It does not show how the motion feels, so list the feel of the motion (§8) under "Not reviewed" unless you watched it play. Check these:

- Does each thing travel from where it was to where it ends up, or does it appear and vanish (§2, §8)?
- Does the player perform an irreversible act with their own hand, or click a confirm button (§3)?
- Does new chrome arrive in its resting place with a pause, or is it suddenly there (§3)?
- Can the player step aside from every overlay to see the board (§7)?

### 6. Go through `DESIGN.md` section by section

For each rule the change touches, it either holds on screen or it is a finding. Questions that catch the most:

- **§1 One laptop screen.** Is the whole active table visible at both sizes with no page scroll and nothing cut off at an edge? Can you read every label without leaning in? Measure any text that looks small and report its size.
- **§2 Tabletop.** Is each element a physical object from a 1962 desk? Do groups of items lie in a spread? Does anything sit in a rigid box that should float on the desk?
- **§3 Ritual.** Is each unlock, destruction and reveal an act the player performs, at a pace that fits its weight?
- **§4 Story and character.** Does each character match their profile, and stay distinct from the others?
- **§5 Period look.** Does it read as 1962 modernist print? Is each region shown with its pattern as well as its color, and each affiliation with its emblem?
- **§6 Density.** At rest, is there anything a player doesn't need this turn? Is anything both shown and explained in words? Is anything truncated or in a scrollbox?
- **§7 Interaction.** Can the player act on the object itself? Is there one highlight for "you can act here"? Does every icon-only control explain itself on hover, in a styled surface?
- **§7 One grammar.** Does the change add a second way to show or do something the app already has? Search `apps/ui/` for the existing one.
- **§8 Motion.** Mechanical and weighted, or bouncy? Does ambient motion stop when the tab loses focus?
- **§11 Anti-patterns.** Read the list against each screen once more.

Then check what the change did to its neighbours: does it cover the hand, the board or another control, or sit at the wrong depth?

### 7. Sort the findings

- **Violation.** Breaks a `DESIGN.md` rule in something the change added or altered. Every violation blocks.
- **Existing.** Breaks a rule, was there before the change, and the change did not make it worse. Check with `git diff` and `git show <base>:<file>`; don't guess. It is listed and does not block. When the change is a new screen or a rebuild of one, everything on that screen is in scope and nothing on it is existing.
- **`DESIGN.md` conflict.** The change looks right and the document says otherwise, or the document contradicts itself. It goes to the user and blocks until they decide.
- **Suggestion.** Taste beyond the document. At most five. They never block.

### 8. Verdict

PASS needs all of these:

- Every screen named in the request was reviewed, at both sizes.
- Every first look answered "tabletop".
- The lint passed.
- No violations and no `DESIGN.md` conflicts.

Anything else is FAIL. There is no "pass with fixes".

## Report

```text
VERDICT: PASS | FAIL
Reviewed: <screens and sizes>
Not reviewed: <screens, and why>
Lint: pass | <what it printed>

First look
- <screen>: <one sentence>

Violations
1. <screen>, <where on it>: <what is wrong>. DESIGN.md §<n>, "<the rule in a few words>". Evidence: <png path>. Fix: <one line on the direction>.

Held
- <a rule you checked that the change meets, one line each, so the next change doesn't break it>

Existing
DESIGN.md conflicts
Suggestions
```
