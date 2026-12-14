# Project Medusa implementation and verification

**Full campaign spoilers.** Players doing a blind playthrough should close this file. On entry or after compaction, first read the [implementation brief](AGENTS.md) in full. It lives in the root instructions so the principles follow every checkout. This is the **one checklist** for the lead, builders and Neon reviewers. Use row IDs when handing off work. Keep product decisions in the [design directives](docs/design/directives/README.md).

## Current checkpoint

**Priority · Prologue through March.** Verify the opening chapters on the current build before resuming the alternate November campaign. Read [AGENTS.md](AGENTS.md) and [007](docs/design/directives/007-rebuild.md) after compaction. The checked M00–03 rows record the earned campaign and its separate outcome rehearsals. Recheck changed interactions below against the normal entry point with two and three people. Keep real saves separate from rehearsals.

| Chapter | Established outcomes | Current work |
| --- | --- | --- |
| M00 · Prologue | [Timeout, judgment, replay and repeat](docs/playtests/opening-outcomes.md#training) | [Fast setup](docs/playtests/opening-priority.md#opening-threats-and-the-person-who-must-act) and the tour work. [Voiced briefing](docs/playtests/opening-priority.md#first-briefing-and-signed-answers) verified on both starts. [Riviera won training and entered January](docs/playtests/riviera.md#prologue). [Verified the Event confirmation](docs/playtests/riviera.md#an-event-on-a-teammates-turn). [Rehearsed the handoff votes](docs/playtests/riviera.md#leaving-training). |
| M01 · January | [Failed attempt and successful retry](docs/playtests/opening-outcomes.md#january) | [Played through the debrief and first budget in Riviera](docs/playtests/riviera.md#january-and-the-first-budget). [Checked the first budget, earlier saves and February setup](docs/playtests/january-february.md). |
| M02 · February | [African trials](docs/playtests/exposure-check.md) and [retry](docs/playtests/spring-retry-check.md) | [Checked trials, exposure and retry](docs/playtests/february-opening.md) and [handled the loose sticker and unused cards](docs/playtests/table-controls.md). [Riviera disrupted the trial](docs/playtests/riviera.md#february-attempt-one) and [spent all three points](docs/playtests/riviera.md#from-february-to-march). |
| M03 · March | [Evaluation, cover loss and retry](docs/playtests/spring-outcomes.md) | [Checked both attempts and the April handoff](docs/playtests/march-opening.md). [Verified both replay tools at the retry lobby](docs/playtests/replay-files.md#the-two-tools-on-the-recorded-cover). [Played through both objectives and bought upgrades in Riviera](docs/playtests/riviera.md#march-attempt-one). |

**Shared opening work.** After `9f712ae4`, [verified shared Event edits, Tracking Device and the March debrief](docs/playtests/riviera.md#funding-changes-and-the-two-card-peek). Riviera is saved in the April lobby. The Operations 50 reading still needs layout work and integrated review remains open. Six checks passed with 279 tests.

**Tutorials and digital readings · December 12.** The [teaching guide](docs/playtests/tutorial-check.md) and [digital edit](docs/design/digital-readings-progress.md) have been exercised at both sizes. T01–07 passed the integrated checks and independent Neon XHigh review through `84a0f95`. The shared campaign and G04 listening work remain separate.

**Earned campaign.** The three players finished the campaign on `5beb6278` with 460 points and Adequate (238). All questioned the instruction to repeat December. Morgan led at 1728×1117. Jo hosted and Kit joined at 1440×932. After 224 completed turns the 16 recordings verified through all 3,237 commands and 4,057 positions. Verified city counts and the budget picker. Verified the two launches. Verified reload and evaluation. [Three separate profiles](docs/playtests/seaside-fork.md) declined Sabik on `9d6521b2`. Their first result verified through 210 commands. Hold at the unvoted result until the opening chapters are ready. Kit is due the turn 15 image. Rehearse the open issues on copies. The [play log and decisions](docs/playtests/seaside.md) distinguish real play from staged coverage. The live save stays private.

| Area | Verified in the integrated game | Still to resolve or prove |
| --- | --- | --- |
| A · Workbenches | 25 milestones and 25 scenarios share the production systems. Both new [December scenarios](docs/playtests/crowded-check.md) are also available on the CLI. | Finish the shared contract audit and check each index against its interaction list. |
| B–C · Table | Group votes, seat handovers, [map controls](docs/playtests/aim-check.md) and four full hands at both laptop sizes. | Motion interruptions, campaign disclosure boundaries and remaining movement and status cues. |
| D–E · Sessions and actions | [Recovery](docs/playtests/contracts-check.md#campaign-first-then-replay), shared payment choices, individual draws and off-turn Events exercised. | Check remaining interruptions against the [effect evidence](docs/playtests/effect-check.md). |
| F · People and files | [Simultaneous signing](docs/playtests/wardrobe-shared-check.md), [passport editing and upgrades](docs/playtests/passport-edit.md), issued booklets, [travel](docs/playtests/travel-check.md), [manual](docs/playtests/reference-check.md) and shared forms. | Verify the remaining outfit and portrait combinations at all scales with the artwork owner. |
| G · Story and objects | [Six corrected recordings](docs/playtests/sound-check.md), grade and confrontation cues, box and sticker handling, [briefcase](docs/playtests/briefcase-check.md). | Finish the physical handoffs, interruption checks, listening and the full story audit. |
| H–M · Campaign | [Four sites](docs/playtests/room-check.md), [upgrades](docs/playtests/budget-check.md), both December confrontations and [annual review](docs/playtests/outcome-check.md) rehearsed. | Continue from November’s result with the same group. Verify earned endings and remaining conditional outcomes. |
| P–V · Verification | Three independent player profiles, notes and rotating captures. [Recorded commands and cues](docs/playtests/transition-check.md) have a separate audit. | Continue through the last game, play the other side from the November checkpoint, reconcile omissions and obtain the full Neon XHigh audit. |

The owner settled Q1–Q4 on December 11. The starting revision is `a25250d` on `master`. The independent component base is `b5e23f5`. The ignored audit predating `4a42a99` describes retired screens. Use only current evidence.

| ID | Question | Resolved direction |
| --- | --- | --- |
| Q1 | Four people at 1440×932 minimum | Keep the viewer’s own hand and the active player’s actions visible. Teammates have miniature stacks that expand on hover. Also verify a larger 1728×1117 viewport. |
| Q2 | Who may advance a shared reading or change the campaign | Any seated person present can advance ordinary dialogue once per revision. The randomly chosen monthly Narration Master advances reveals, physical handling, handoffs to forms or choices, trials, tallies and annual reviews. Owners sign and scratch their own passports. Vote on major transitions such as entering play after Legacy, on collective commitments and on finishing upgrades. Follow Season 2 for one retractable vote per person. |
| Q3 | Room for character reactions | Preserve facts and meaning. Adapt staging and sequence for digital play and allow restrained foreshadowing. Protect future revelations. |
| Q4 | Design checkpoints | Proceed to the entire game. Consult Season 2 as needed. Convene Opus High, Neon XHigh and Grok High when principles warrant debate. The lead decides using the brief and play evidence. |

The recommended first proof is a real move at both extremes. The player finds an operative, sees a teammate and a contested card, aims a route, learns the cost, cancels, then takes a different route and undoes it if legal. The other seat can follow the whole exchange. The second proof connects one physical reveal to a transition vote, a decision, an interruption and a resumed save. Settle the two risks early, layout and shared timing.

## Working agreement

**Design test.** Can someone tell whose turn it is, what the objective needs, what they can do next, what it costs and what just changed? Remove anything competing with those answers unless it carries a deliberate story moment. Show the same action through the same object in debug, live play and replay. See [007](docs/design/directives/007-rebuild.md).

**Evidence.** An unchecked item can have substantial code behind it. Only the lead checks a row after observing the result on the integrated revision. Add a dated evidence entry below with IDs, revision, scenario or save, mode, viewport, action and observed outcome. Include review findings when applicable. Record missing proof as open. A fixture can prove a state and a recording can prove history. Neither establishes that a player could reach it. Reopen a row when a dependency invalidates its evidence. Keep the checklist and conclusions tracked. Keep large run artifacts and private saves out of Git.

**Assignments.** The lead records active owners here before dispatch and commits the shared base. Give each builder the committed instructions, checklist revision and exact task brief. Share the same material with any reviewer. Include the row IDs, intent, dependencies, non-goals, acceptance cases and expected evidence. Check the Canonical primitives table in `AGENTS.md` before adding any component or helper; extend shared primitives (and `@stefan.inc/boardgame-engine` when reusable) instead of creating local siblings, and retire replaced paths in the same change.

| Role | T3 model and effort | Scope |
| --- | --- | --- |
| Lead | Current project thread | Resolve principles, design shared contracts, sequence dependencies, direct story, validate in the built game and integrate. |
| Builder | `codex/gpt-6.3-astra` · `reasoningEffort=medium` by default | One isolated T3 worktree per high-confidence assignment. Reserve higher reasoning for unusually complex tasks. Exercise debug before live integration. Commit locally with the repo signature. No push or PR. |
| Reviewer | `antigravity/gemini-4-neon` · `thought_level=xhigh` | Fresh, read-only review for the lead's milestones, unresolved design conflicts and the final game. Review the original brief, base-to-tip diff and running result. Report failing cases, evidence gaps and specific compromises. |
| Players | Astra High, Gemini 4 Neon High, Claude Opus 5.5 High | Separate seats, real browser input and their own revealed information. Reviewers see the full checklist. Blind players receive only the shared brief and spoiler-safe instructions for the current game. |

Use `delegate_task` in async mode. Give a reviewer read-only access to the builder's actual checkout or exact commit. Do not compare against an unrelated working tree. Reviews of individual implementations are optional. Do not assign reviews of reviews. Resolve real findings and rerun affected checks. Rebase private work on the latest local integration head in its own checkout, merge verified branches into the thread branch, and retest after integration. Keep worktrees T3-managed. **No PRs.** As requested on December 12, the lead commits periodically and pushes the integrated branch at each commit checkpoint. Builders keep their own branches local. Follow the owner's commit, dependency, environment and test rules.


**Consolidation & engine alignment · December 14, 2026.** Upgraded `@stefan.inc/boardgame-engine` to `0.5.0` (adding top-layer helpers, `AnchoredPopover`, focus restoration, sketch storage, `ImageRecovery`, and semantic `--font-size-*`/`--bge-vote-*`/`--bge-close-*` tokens), consolidated duplicate UI primitives (`InlineSymbol`, `RegionSwatch`, `TableVote`, `SeatAvatar`, `PlayingCard` blank/named Infection cards, `NotePanel`, `TableLesson`, `vocabulary.ts`, `supplyReserve`, `riskDetail`, `arrivalSymptomText`), retired orphaned prototypes/assets, and hardened `scripts/lint-arch.ts` to close the `components.ts` reachability loophole and enforce canonical primitive usage.

Historical completed assignments (Dec 11–13) and the archived chronological verification ledger live in [`docs/archive/implementation-history.md`](docs/archive/implementation-history.md).

## What actually exists

| Source at the reset | Finding and consequence |
| --- | --- |
| [Catalog](apps/ui/src/lib/debug/catalog.ts), [exports](apps/ui/src/lib/components.ts), [routes](apps/ui/src/routes) | Poster, character builder and seven debug sections. Start with those production objects. The [renderer](apps/ui/src/lib/scene/table.svelte.ts) has a demonstration deck and positions. Live actions must flow through the engine. |
| [Engine](packages/game/src/engine.ts), [views](packages/game/src/view.ts), [options](packages/game/src/options.ts), [queries](packages/game/src/ui.ts) | 13 phases, 27 command types, 43 actions, 17 event plays and 26 decisions. Some option lists are suggestions. Airlift samples up to eight destinations. The public refusal map covers four kinds. A menu made from those samples would omit legal moves. |
| [Session](apps/ui/src/lib/session/session.svelte.ts), [wire messages](apps/ui/src/lib/session/protocol.ts), [server](apps/server/src/index.ts) | Solo and peer sessions, seat projections, storage and vote messages survive. A vote message alone does not gate the host's decision. The local signal route is development-only. Verify the intended hosting path separately. |
| [Timeline](packages/game/src/timeline.ts), [cue bindings](apps/ui/src/lib/session/cueSequencer.svelte.ts), [Legacy flow](packages/game/src/legacy.ts) | 55 cue types. One command can resolve several readings and grants. Timeline groups box and door changes before reading cues. Showing final state immediately would spoil reveals. A handler that only logs a line cannot prove an animation. |
| [Story dispositions](apps/ui/src/lib/story/dispositions.ts), [manifest](apps/ui/src/lib/story/storyManifest.generated.ts), [cast](apps/ui/src/lib/characters/cast.ts) | 410 references split into 221 story, 188 auto-handled and one decoy. Of 224 bundled MP3s, some serve showcase lines. Eleven story references have no linked voice. See the [story direction](docs/design/campaign.md) before treating the bank as complete. |
| [Scenarios](packages/game/src/scenarios.ts), [coverage](apps/playtest/src/coverage.ts), [browser CLI](scripts/ui-playtest-cli.ts) | 24 presets. Both four-seat December openings deal two cards per seat at seed 42. Neither is the required full-hand scene. The engine lab, DOM helper and physical browser input serve different purposes. |
| [Shared engine](https://github.com/smirea/boardgame-engine) and [Season 2](https://github.com/smirea/boardgame-pandemic-legacy-season-2) | Reuse stack, table, save, replay, geometry, input, presence and feedback primitives where they fit. Consult Season 2's session, reveal, replay and playtest implementations. Preserve Season 0's per-viewer information boundaries, visual language and rules. |

Counts describe a baseline. Derive inventories from the types, registries, [pack](packages/game/src/content/pack.ts) and [archive](docs/game/README.md) on the revision under review. A count by itself never closes a row.

## Order of work

1. Apply Q1–Q4. Audit the existing contracts. Prove the same table can handle the two extremes in debug. Establish shared target selection and a single presentation path.
2. Run disjoint systems in parallel where their inputs are stable. Prove the conductor can order a reveal across two clients. Stabilize the engine, interaction, session and sequencing boundaries before delegating work that depends on them.
3. Integrate one complete Prologue before multiplying screens. A system can be ready in debug while its campaign row remains open.
4. Play the campaign in order as soon as complete turns and end-of-game handoffs work. Carry one continuous save, fix friction after each game and keep focused scenarios separate.
5. Resolve uncovered branches and corrections. Run the integrated review, then final Neon XHigh verification across this entire file.

## A · Foundation and reference pages

- [x] A01 Resolve and record the four owner decisions. Keep the reset assets and current direction. Do not resurrect a deleted screen to save time.
- [x] A02 Inventory existing public contracts and consumers against the installed shared packages. Assign each behavior one owner. Update the package first for reusable gaps and prove its consumers before adopting it.
- [x] A03 Extend the existing debug catalog with concise, checkable principles at the top of **every** page, including the retained seven. Keep the index, routes and component exports synchronized. Make navigation fit both widths as new groups arrive.
- [x] A04 Make all items browsable at once by default, grouped from their real source. Offer jumps, optional search, inspection, state combinations, reset and repeatable playback without obscuring the original collection. Never let a debug action change a real save or read a player's new item.
- [x] A05 Cover Cards, Decks, Pieces & Vehicles, Wardrobe, Travel Rewards, Symbology and Renderer end to end. Check both faces, markings, piles, empty and exhausted states, every miniature and security token, every fit, reward tier, glyph, draw, move and undo.
- [x] A06 Add broad debug surfaces only where needed. Candidate groups are Table & Turns, Passports, Story & Sound, Box & Files, Infiltration and Campaign. Extend an existing group when it already serves the interaction. No parallel component trees.
- [x] A07 Support reproducible seeds, 2/3/4 seats, active viewer, marked fixtures, all milestones, checkpoints, import/export, interrupted transitions and playback controls through existing debug facilities. Separate staged results from naturally reached states.
- [x] A08 Verify an unknown disposition, missing asset or pose, unsupported cue or missing catalog entry fails clearly at the earliest meaningful boundary. Keep the full printed rules inspectable in debug.

## B · One path from a decision to the table

- [x] B01 Keep legality, costs, targeting, choice ownership, undo limits and refusal reasons in [the game](packages/game/src). Extend its public queries where suggestions omit legal combinations. Derive valid next choices from partial selections without sending hidden data or enumerating every permutation on every update. Revalidate the complete command on the host.
- [ ] B02 Give each decision a clear acting seat or group. Distinguish waiting, local inspection, preview, confirmation and committed outcome. Cancel back to the same hand and camera with no payment. Discard stale previews after a remote change.
- [x] B03 Use one interaction for each move regardless of whether it starts on a card, a piece, a printed order or a shortcut. Show legal targets, the precise payment, reveal versus discard, passenger list, free versus paid uses and the relevant block. Cover several actions aimed at one city.
- [ ] B04 Keep `PlayerView` as the live data boundary. Hide future contents, potential outcomes, unflipped cards, unknown targets, security symbols and covered pips across UI, cues, network, history, odds and control labels. Keep peeks scoped to their audience.
- [ ] B05 Sequence state and cues from the same accepted transition. Preserve causal order within a batch and stable identities across reconnect, save, undo and replay. If a step needs a choice, hold it in the authoritative flow. Neither timers nor animated components decide rules.
- [ ] B06 Give each moving object one owner from departure through arrival. Reuse [Sequence and Stage](apps/ui/src/lib/motion) for material, camera and sound timing. Reconcile the existing sequencer and scene updates. Avoid duplicate animations, old and new copies visible together, instant counters and unexplained gaps.
- [ ] B07 Exercise all cue families from the current union, including chained effects, remote moves, simultaneous travelers, interrupted reveals, a reversal in flight and restoring a hidden tab. Verify intermediate positions as well as the result. Keep ordinary input responsive.
- [ ] B08 Let all seated people present advance ordinary lines and reserve discoveries and shared handling for the monthly Narration Master. Use one story conductor as described in the [story direction](docs/design/campaign.md). Demonstrate a card leading to an opening, a new component, a group decision and a return to the same table without prematurely disclosing the final state.
- [ ] B09 Require unanimous, retractable votes by person for major transitions and group commitments. Keep one host-authoritative record of each outstanding group step. Bind responses to the right decision, revision and eligible people. Show readiness, choice, disagreement, withdrawal and final commitment with colored profile portraits and a non-color cue.
- [x] B10 Exercise different reading speeds, one person holding several seats, a late or disconnected peer, rejoin, seat transfer, spectator, duplicate input and a stale vote. No one decides for a missing person by timing out. Give the group a recoverable way to continue.
- [x] B11 Reuse the shared engine's table, vote and recovery primitives where their semantics match. Resolve the mismatch between binary votes and decisions with multiple alternatives in one place. Protect shared answers and allow individual choices to stay individual.

## C · Table and hands

- [x] C01 Put the retained lit desk, folded map, printed geography and three-dimensional pieces under a single camera. Keep the whole route network reachable and the viewer's hand legible at 1440×932 and 1728×1117 with no document scroll.
- [x] C02 Stage the opening and a genuinely crowded December turn with four full hands, shared cities, three issued booklets per operative, several objectives and many available and blocked actions. Validate the staged state with engine invariants. Test both late branches, long names and changed seats.
- [x] C03 Make all 48 labels, city medallions, affiliation marks, region patterns, edge connections, crossings and sea routes readable. Check pointing, overlapping operatives, corners and dense clusters. Keep hit areas aligned after camera or viewport changes.
- [x] C04 Keep the viewer's cards and the active player's actions visible. Show location, identity, relevant status and each teammate's expandable stack according to Q1. Keep faces consistent across the table, builder, map and vote. Follow another seat's move without taking over their choices.
- [x] C05 Present objectives as distinct, trackable objects. Support known and unknown cities, remaining candidates, concurrent requirements, trials, pursuit, infiltration, quarantine, existing control centers, exclusions, revealed, completed, failed and replacement objectives. No premature target.
- [x] C06 Let the player locate routes, select alternative payments, give or take intel and judge the effect on an objective in the resting shot. No scrolling action menu, hidden action count or hover-only control. Use short orders for choices that need words.
- [ ] C07 Display all applicable pawns, stands, travel vehicles, vans, agents, safehouses, control centers, bugs, surveillance, trials, exposure, contamination, disease, pursuit, checkpoints, satellites and targets. Show quantities clearly even when a city is crowded. Preserve permanent changes between attempts.
- [x] C08 Give physical homes to draw and discard piles, end area, supplies, reserve, box, folders and reference material. Bring the camera close briefly and return to the previous view. Keep props away from legal targets. Allow inspection during full-screen moments.
- [ ] C09 Surface immediate danger, turn, deck depth, threat, incidents, spending and progress only as needed. Put detailed probabilities, discard composition, risk chains, calendar, statistics and prior readings behind inspection. Use [engine odds](packages/game/src/odds.ts) without leaking hidden order or future scoring.
- [x] C10 Demonstrate the opening and December interactions in the built debug table, with physical pointer input at both sizes. Review both the acting and observing seats with Neon. Record what was removed as well as what was added.

## D · Start, share, resume and replay

- [x] D01 Keep the poster and the standalone builder. Compose new campaign, continue, host, join and replay entry points with one clear route back. Avoid reinstating the retired form and grid designs.
- [x] D02 Exercise solo multi-hand, local pass-and-play and networked games for two, three and four seats. Name, claim, leave, reclaim, assign a passport, invite, join a listed or protected room and handle errors. Prove identity separation across browser profiles.
- [x] D03 Validate who can start, repeat the Prologue or begin January, choose a starting alias and resume a later month. Preserve campaign ownership, seating changes, available identities and personal wardrobe notices.
- [ ] D04 Validate the built client and actual signaling path with a host and remote peer. Exercise cursors, pings, pen, erasing, seat disconnect, replacement tab, dropped host, reconnect and version mismatch. Recover without silent loss or duplicate effects.
- [x] D05 Exercise autosave, explicit backup, import, invalid input, older saves, reload during a choice or draw, browser close, storage failure and resumption after an upgrade. Protect the original save. Verify the host and peers see only the intended data.
- [ ] D06 Record setup through the final consequence of each attempt, including out-of-turn decisions and between-game events. Run replay through the same table and conductor, with pause, seek, speed, progress and inspection. Seeking cannot alter a save, confirm a choice or repeat a reward.
- [ ] D07 Handle unavailable assets, network failure, loading, incompatible versions and interrupted recovery with a specific way forward. Do not let a blank or misleading table become the first sign of a problem.

## E · Setup, turns and interruptions

- [x] E01 Present a Legacy card, both meaningful faces and its instructions in sequence. Obey STOP, PAUSE, resumptions, batched contents, dividers, the sealed deck and the end. A second attempt preserves prior results and skips already resolved setup.
- [x] E02 Set up the board, nine individual opening Threat flips, incident exceptions, starting pieces, shared Event selection, funding and optional spending, shuffle, deal, starting identities and first turn. Show who is awaited and why.
- [x] E03 Step through surveillance, mitigations, actions, remaining actions, end early, mop-up, player draws, hand limit, hassled checks, threats and handoff. Suspend and resume the correct step for an out-of-turn response or mandatory choice.
- [x] E04 Cover the ten starting actions through real targets. Drive or ferry, fly commercially or unrecorded, neutralize, share in both directions, build or relocate, identify, assemble or relocate a team, move a team and acquire targets. Show co-location, affiliation, alternative card sets, passengers and extra costs.
- [ ] E05 Cover unlocked movement and actions. Treat, disrupt a trial, switch identities, spend an action token, place or move a checkpoint, get treatment, disable a satellite, enter, navigate, unlock, complete or leave an infiltration. Keep the viewer's hand and the current step in place.
- [x] E06 Exercise each occupation, specialization, asset and free action, including remote effects, grants, charges, forced discards, multiple targets, peeks, passives, once-per-turn uses and exhausted supplies. Validate each legal case and relevant denial against the rules.
- [x] E07 Play all Event cards, including interrupt windows, order changes, chosen subsets and multiple moves. Let a person choose any legal result, including a destination outside the engine's suggested list. A mere mention in a hand does not count.
- [x] E08 Deal the two Player cards one at a time in order from a single draw. Resolve escalation, satellite and relapse effects in the correct place. Resume earlier saves between draws without getting a third card. Keep both split and combined recordings playable.
- [x] E09 Make overflow a choice of valid discards or timely Events. Show locked cards, symptoms, hand-size changes and how to recover. Check exchanges and draws that interrupt another person's turn.
- [x] E10 Play escalation in steps, from the threat increase to the bottom card, response window, intensification and applicable pursuit. Cover a second escalation, reordered cards, a depleted deck, interrupted draws and immediate game end.
- [ ] E11 Draw threats one at a time. Exercise every incident family, exposure, infection, quarantine, contamination, chain outbreaks, symptom gain/return, pursuit propagation, team or checkpoint blocks, satellite effects and end-area cleanup. Make cause, location, quantity and exhaustion visible.
- [ ] E12 Resolve the carrier of every decision, including deferred rewards, remote discards and consequences for inactive identities. Exercise undo when allowed, refusal after hidden information or irreversible effects, and rapid or stale inputs with two clients.

## F · Operatives, paperwork and lasting changes

- [x] F01 Use [one portrait painter](apps/ui/src/lib/agents/identity.svelte.ts) across builder, seat, map, identity, vote and rewards. Verify every compatible base, cut, collar, hat, glasses, hair, facial hair, pin, contrast, crop and frame combination at the relevant sizes.
- [x] F02 Keep the [builder and passport direction](docs/design/directives/002-operatives.md). Choose, preview, change, remove, inspect a real booklet and return without losing a draft. Sign explicitly, handle occupation conflicts and give each player control of their own identity.
- [x] F03 Land each issued passport separately. Pull any issued booklet from the stack, open it, turn pages and return it. Fit the identity, signature, seals, occupation, specialization, gear, uses, liabilities, status and actual visits on a fully equipped spread. Never hint at a future booklet.
- [x] F04 Scratch cover, mitigate, discover a liability, choose among valid marks, burn, replace with a temporary identity and apply effects to the correct person or booklet. Handle simultaneous losses, a dead contact and permanent marks shared across aliases.
- [x] F05 Follow the [travel house rule](docs/wardrobe.md) across four colors and three affiliations. A first arrival marks only the correct register. Keep temporary aliases, repeated cities, sharing, reserve, fit restrictions, per-viewer New flags, changing groups, undo and reconnect correct.
- [x] F06 Exercise all 72 regional pieces, 12 complete outfits and additional editions at smaller tables. Distinguish quiet arrivals from regional and whole-passport reveals. Combine overlapping grants and resume without re-awarding.
- [ ] F07 Let the group open and re-examine the Intelligence and Personnel files. File reports and clues, dispose of the rejected copy, record assessments and evaluations and show their later consequences. Retain only what the table has earned the right to inspect.
- [ ] F08 Answer all twelve assessment questions as a group, with both response formats, legible handwritten or marked selections and four tallies. Support transmission and deployment reports, substitutions, no report and delayed consequences.
- [x] F09 Maintain a legible field manual and reserve. Reveal the correct rule changes, examples and applicable clarifications with their source and context. Keep unopened material out of live search, history, layout, tooltips and audio.

## G · Story, objects and sound

- [x] G01 Classify every supplied reading exactly once. Present full meaningful content, including automatic grants that change how to play. Explicitly account for dividers, combined cards and the decoy. Check every reachable reading against its archive reference and reveal state.
- [x] G02 Stage each recurring character with the correct knowledge, pose, silhouette, voice, medium and pace. Respect delayed introductions, absences, archival voices and branch-specific returns. No duplicate retelling from the showcase scenes.
- [x] G03 Audit every dialogue line for a playable matching recording or an intentional silent treatment. Match caption, face, speaker, cue and sound. Exercise mute, replay a line, silence local playback, read slowly and rejoin mid-card. Let any seated person present advance ordinary dialogue. Reserve reveals and handoffs for the monthly Narration Master. Ignore stale double advances silently.
- [ ] G04 Cover the current score periods, foley and stingers in debug and live transitions. Verify unlock, mixer persistence, overlapping audio, ducking, interruption, hidden tab, speed changes and long-session fatigue. Include an audible pass outside muted headless browsers.
  - Operative voices · All 432 Gemini recordings decoded. Verified selection, parting, greeting, reunion, handoff, switching covers, clearing agents and burning a cover in the built UI across both laptop sizes. Compare the same line across passports at `/debug/story#operatives`. Human listening for continuity, accent strength and repetition remains open.
- [x] G05 Keep the same box within reach throughout play. Reveal the tray, handle the selected compartment and transfer every granted item from a physical origin to its actual destination. Reopening spent packaging can recount history safely.
- [x] G06 Open dossier pockets, separate stickers and rule changes, position permanent marks and preserve remaining supplies. Distinguish a dossier pocket, an entrance card and a blueprint door. Handle nested openings without two competing presentations.
- [ ] G07 Let players deliberately handle an irreversible loss. Make the gesture clear and allow a player to back out before committing. Preview the consequence, commit it once and carry the residue into the next state. A local skip cannot choose for anyone or undo a group choice.
- [x] G08 Exercise all briefcase outcomes, including ignoring it, returning in the lobby, applying an immediate or deferred budget change and legal placement when targets are scarce. Trigger on funding that would exceed ten, not merely reaching ten.
- [ ] G09 Review the conductor with the [story map](docs/design/campaign.md) for premature clues, excessive repetition, dead air, abrupt transitions and fitting character reactions. Check both endings from the actual histories that caused them.

## H · Infiltration and the end of a game

- [x] H01 Keep map and blueprint in the same physical space. Enter, exit, inspect the other board, follow different seats in different places, recover from failed entry or an interrupted move and return at mop-up. Preserve camera, actor and outstanding choice.
- [ ] H02 Use the four actual site graphs, 28 rooms, both security token sets and every corridor. Deal, flip, match, peek, swap, move, reset and apply cover before a reward. Test more than one symbol, modifiers, legal card alternatives and insufficient cards.
- [ ] H03 Discover all fourteen PEARL doors and five hatchways. Show newly opened paths, tunnels and persistent changes correctly across closed rooms, a revisit, save or branch. Keep the spine of a folded blueprint readable with multiple people present.
- [ ] H04 Cover all eight room choices, ordinary grants, optional refusals, objectives, spent rewards and timed site removal. Validate debrief placement and context for each. Live inputs must reach the same results as the game queries.
- [x] H05 Finish by resolving objectives and by every loss condition. Follow the correct end sequence for Prologue, first and second attempts and December. Show what ended the mission, what remains unresolved and each resulting debrief.
- [ ] H06 Place eligible permanent changes, check the Legacy deck and end area, record evaluation and funding, update the calendar and carry outstanding effects in the engine's order. Show a result once. Restore mid-tally without awards or marks firing again.
- [x] H07 Present the shared budget as actual upgrades. Select an eligible booklet, city, contact, permanent safehouse or counter-surveillance sticker. Preview, place, refund, handle last-copy contention, veto invalid spending, confirm completion together and clean up.
- [ ] H08 Exercise retries, preserved completed objectives, replacement objectives, persistent failures, new seating and funding bounds. The next game starts from the real previous game. The last review has no dangling purchase, retry or lobby.

## M · Campaign walkthrough

Each row needs the normal path and evidence for its conditional outcomes. Use [the archive](docs/game/records), [Legacy implementation](packages/game/src/legacy.ts), [rulebook and clarifications](docs/game/rules/rulebook.md) and [story map](docs/design/campaign.md) for exact content. The cues below are reminders of what distinguishes each month. Never force a discovery because it is on this list.

- [x] M00 **Prologue** · `00-01–05`. Introduce Coop, temporary aliases, two objectives, notes, the closed box and first turn cycle. Reach both success and failure readings. Repeat without permanent penalties, or proceed to January. Check the direct January entry too.
- [x] M01 **January** · `01-01–10`. Issue the first Allied booklets. Sign and fit, answer questions 1–3, resolve the simultaneous targets and the search, file one of Operations 60/61 when earned and destroy the other. See the first assessment record, evaluation and upgrades.
- [x] M02 **February** · `02-01–10`. Open L and 35. Resolve African trials in a single action, including partial or no disruption, exposure or none, write-in infections and unused cards. Cover doors 46, F and 12, the Operations 77 clue and retry.
- [x] M03 **March** · `03-01–09`. Open 0001, add the initial supply and rules, handle treatment, contamination and outbreaks or an uneventful board. Complete question 4 before evaluation 1, apply restrictions and receive the discretionary budget. Cover A and 13.
- [x] M04 **April** · `04-01–23`. Submit the transmission report. Open 0007, issue Neutral booklets and enable switching, transport and action tokens. Introduce symptoms, trials and the first control center. Cover H, 29, J, 40, 44, 11, 16, 18 and Operations 78.
- [x] M05 **May** · `05-01–09`. Change handler and retire the discretionary budget. Open 0004, introduce three objectives, pursuit and checkpoints. Resolve the earlier report, questions 5–7, Operations 62/63, door 15 and the new Event. Include a failed pursuit.
- [ ] M06 **June** · `06-01–14`. Let the filed or missing report affect the encounter. Open 0006, infiltrate the safehouse, handle hidden help, freight evidence and trial consequences. Resolve questions 8–9 before evaluation 2. Cover O, 36, 17, 22, 38, G, C and treatment.
- [x] M07 **July** · `07-01–07`. Change deck parts, retire the prior site, open 0008 and reveal satellite cards, supply, regional danger and responses. Cover questions 10–11, T, 37, 25, 30, Operations 80 and the extra supply.
- [ ] M08 **August** · `08-01–11`. Open 0002, issue Soviet booklets and deep cover. Infiltrate headquarters, distinguish archive from live dialogue at D123, handle Operations 64/65 and 82, evaluation 3, deployment report, trial consequences and doors 20, 21, 26.
- [x] M09 **September** · `09-01–13`. Let the players find 0003 under the tray before naming its contents. Open 47, unfold the compound, reveal records in context, resolve the loading dock and North American trials, choose or decline sacrifice and handle 43, permanent infection, question 12, Relapse or its destruction, and 23.
- [ ] M10 **October** · `10-01–06`. Follow the crisis briefing, medical ward, interrogation and exporter with their failure paths. Run evaluation 4, open 27 and assign the free equipment appropriately.
- [ ] M11 **November fork** · `11-01` and Operations 76. Use the note, character reveal and group decision. Preserve a pre-choice checkpoint for the alternate playthrough. Both paths address restrictions, U, 39, 42, S, 28, tunnels and distinct objectives.
- [ ] M11C **Decline** · D139 and `11-02–07`. Handle the contact consequence with and without eligible contacts, remaining help, funding, D231 where applicable and destruction of the unopened 0005. Never expose its alternate contents.
- [ ] M11S **Accept** · D242 and `sealed-11-01–07`. Open 0005, dispose of the unread remainder, transition to the sealed deck, apply starting benefits, infiltrate Langley and handle retry and cleanup of its site.
- [ ] M12 **December** · Both versions of `12-01–08`. Follow the deployment report, discover the changed stakes and play the three appropriate objectives in different orders. Exercise D107 and the conditional door 41 overlay, D155 and the disabled identification action. A single attempt ends the campaign.
- [ ] M12C **Original deck** · Follow pursuit into D181, both decisions and the failure path. Match the final consequences to this branch.
- [ ] M12S **Sealed deck** · Keep the two speakers in order, reach D184, both decisions and the failure path. Preserve the distinct motivation and consequences.
- [x] M13 **Epilogues** · Verify all combinations of the two ending objectives on both branches and follow-up readings within D243–252. Resolve every final evaluation tier D236–240, including threshold boundaries. Reconcile the tally with actual attempts and permanent marks, file the result and revisit the year from recorded play.
- [x] MX **Any month** · Trigger door 14 on the appropriate funding change. Verify every immediate and deferred outcome, including 19 and 24, without advancing or repeating a different scene.

## T · Teach at the table

Follow [008](docs/design/directives/008-tutorials.md), [009](docs/design/directives/009-originals.md) and [010](docs/design/directives/010-digital-readings.md). Keep the [surface audit](docs/playtests/tutorial-check.md) current when adding a reading, printed family or decision. The [Originals index](apps/ui/src/routes/debug/originals/+page.svelte) supersedes the earlier in-game scan switch and individual debug galleries.

**Integrated rehearsal, December 12.** The isolated guide preceded live play and the three annotation passes. Checked both starts from the poster, two independent seats through the Prologue result, restored introductions and January replay. The [audit](docs/playtests/tutorial-check.md) separates live evidence from staged branches and records the review fixes. G04 retains the complete human listening pass.

- [x] T01 Rehearse production notes and projections in isolation. Check both starts, silence, real voice timing, replay, early exit, pointer and disabled help.
- [x] T02 Show map, opening Threat groups, agents, Incidents, eyes, teams, flight costs and the first turn in live play. Follow actual draws and clear stale guidance without delaying play.
- [x] T03 Audit every voiced and written dialogue line by reading and speaker. Check matched words, timing, player names and non-mechanical uses. Inspect later mentions without replaying the introduction.
- [x] T04 Audit each printed family, face and inspection surface. Keep later concepts behind their actual discovery. Verify on-demand terms in the game and in the archive.
- [x] T05 Verify persistence, local controls, reconnect, replay, interruption and presentation boundaries at both laptop sizes. [Guide seeks and signer changes](docs/playtests/guide-return.md) rechecked. [Rechecked chat and the vote](docs/playtests/riviera.md#leaving-training) after the guide review.
- [x] T06 Keep all original scans and comparison controls in [Originals](docs/design/directives/009-originals.md). Check source text and description search, all records and loose media, native readings, backs, stickers, handling and loss at both sizes.
- [x] T07 Review [both faces and every line](docs/design/digital-readings-progress.md). Keep dialogue, meaningful rules, discoveries and decisions. Replace handling, lookups and filing with their actions. Sign passports in seat order and resume on the last signature. Verify audio, disclosure and recovery.

## P · Learn by playing

- [x] P01 Prove a built host and independent clients can complete a turn from visible controls. Reuse the [physical input harness](scripts/interaction-harness.ts) and [coverage recorder](apps/playtest/src/coverage.ts) where useful. A DOM `click()` can hit an obscured element. It cannot certify target reachability. Verify pointing, dragging, scrolling, typing and shortcuts in the real viewport. Keep hidden diagnostics out of player output.
- [ ] P02 Run a mixed table with Astra High, Neon High and Grok Fast through T3. Keep Morgan on Grok Fast for the continuing run. Rotate roles and widths over the campaign. Exercise two- and four-person play and multi-hand solo separately. Give each person the same seat on resume, the public game, their own notes and an isolated browser profile. Keep human decisions with the player agents.
- [x] P03 Let the running game count completed turns. Rotate one screenshot among seats every few turns, every three table turns. Carry the rotation across handoffs and check every seat receives images. Also capture unfamiliar reveals and problems. Use each receiving player's own viewport, not a single host view for everyone.
- [ ] P04 At each meaningful interaction record what the player was trying to do, the control or object they tried, what they expected, what occurred and what could recede or needs emphasis. An explicit no-finding is valid. Keep feedback out of the game's dialogue. Log the turn, seat, viewport, frame and applicable screenshot with each issue.
- [ ] P05 At each game end, including a failed attempt, collect reports before starting the next game. Reproduce suspected problems, address broken rules, spoilers, desync, blocked progress and data loss immediately, and weigh repeated friction above isolated preferences. Record fix, defer or decline with reasoning. Recheck the original interaction and save, then continue.
- [x] P06 Play an uninterrupted campaign history from a fresh Prologue through every attempt, final epilogue, evaluation and resume of the completed campaign. No debug state injection or command shortcuts in this history. Preserve its recordings, results, feedback and restart points through fixes.
- [ ] P07 Fork a **copy** of the earned pre-choice save for the other November and December branch. Use targeted, clearly labeled scenarios for unvisited paths, retries, timing windows and rare outcomes. Never overwrite the continuous run or count a scenario jump as discovery.
- [ ] P08 Attribute accepted actions, actual effects, denied moves and choices separately from merely available options. Reconcile run coverage with the current registries. Retain detailed evidence by ID for each pass, with unexplored items listed. Verify the save and replay agree at every game boundary.

## V · Independent verification and delivery

- [ ] V01 Reconcile every command, phase, action, Event, decision, objective kind and animation cue with debug availability, live use and outcomes. Account for legacy compatibility paths separately. Check unsupported or impossible cases explicitly, including the decoy.
- [x] V02 Verify all printed families against the archive. Baseline totals include 134 ordinary and 16 sealed Legacy cards, 153 numbered debriefs, 40 numbered Operations cards plus two dividers, eight boxes, 42 dossier pockets plus entrance 47, 27 rule entries and 14 separate PEARL doors. Resolve archive exceptions from the [census](docs/game/census.json).
- [x] V03 Exercise all 12 occupations, three specializations, 31 assets including individual visas, 24 liabilities, ten restrictions, 12 symptoms, Relapse, each site, issued identity, piece variant, city and relevant deck state. Count a triggered effect separately from a collected item.
- [ ] V04 Check both sizes, quiet and crowded states, actual hit testing, gameplay shortcuts, top layer, legibility, full animations, muted play and Feedback attachments. Check idle work, load stalls, dropped frames and leaks over repeated sessions.
- [ ] V05 Run all six [repo checks](AGENTS.md) on the integration head. Exercise the actual built app, API and network path. Validate upgrade and resume against an existing install if storage changes. Follow the owner's tests skill. No committed browser or screenshot tests.
- [ ] V06 At each system integration, after the Prologue and after each act, obtain a fresh Neon XHigh review of the shared checklist, intent, diffs and working behavior. Resolve discrepancies and record verification gaps. The lead reproduces the critical interactions independently.
- [ ] V07 Final Neon XHigh audit covers **every row** against the integrated revision, both sizes, saved campaign histories, every branch, playtest dispositions and live reruns. Identify claims unsupported by evidence. Fix, retest and re-review affected areas. A general approval cannot replace missing proof.
- [ ] V08 Reconcile docs and debug principles with shipped behavior. Verify the intended entry points, stop only work started for the task, remove scratch, check the clean tree, push the integrated branch at each checkpoint, and verify the remote revision and checks. Report actual results and remaining limitations.


## Q · Effortless table and direct play (Directive 011)

Follow [011 · Effortless table](docs/design/directives/011-effortless-table.md). Build on the shared `@stefan.inc/boardgame-engine@0.6.0` primitives (`Beacon`, `UndoTribunal`, `requestUndo`/`castUndoVote`/`pruneUndoVote`, `radialArcLayout`, `chooseAnchorSide`, `measurePanels`, `TopTip`, `HoverTip`, `Scrim asideMode="dock-right"`).

- [x] Q01 **City hover telemetry** · Pointer/city-adjacent smart hover slip (`chooseAnchorSide`) clear of printed city labels, open rings and screen edges, with piece-level hover facts replacing fixed bottom-center `CityAim`.
- [x] Q02 **Draw-risk heatmap & pile inspection** · Show Player and Threat deck and discard counts on inspection; add "Could come up" probability tiers spotlighting all drawable cities alongside primed Incident/Outbreak flashpoints.
- [x] Q03 **Hand/seat ↔ map hover linking** · Hovering a City card in any hand lights its city on the 3D map; hovering a seat or portrait lifts and highlights its standee on the board with richer resting teammate seat context.
- [x] Q04 **Map pan, zoom & reset** · Bounded `OrbitControls` drag/wheel pan & zoom, `WASD`/Arrow pan, `R` fit/reset, and dynamic camera framing via `measurePanels`.
- [x] Q05 **City-click radial action ring & lean Orders** · Clicking a city performs an unambiguous move or opens a radial action ring (`radialArcLayout`) beside it, opposite the hover slip; `Orders` defaults to legal actions with inline cost/target summaries, collapsed `+N unavailable` disclosure, and instant `End actions` without a confirmation modal.
- [x] Q06 **Multi-step targeting & direct card payments** · Direct map aiming for cities/pawns/vans/seats, direct-in-hand card payment (`handPick`) lit by `Beacon`, and floating real-card `CardPick` over the live map for off-board piles.
- [x] Q07 **De-modalized Event cards** · Retire the `95vw × 90vh` `EventTable` wherever possible; aim map-targeted Events directly on cities/pawns/vans and use floating `CardPick` for discard/hand/threat-deck picks.
- [x] Q08 **Unified `Beacon` cue** · Standardize every "click me next" cue on `#lib/symbols/Beacon.svelte` with semantic tones across cities, standees, vans, hand cards, decks, chips, and buttons.
- [x] Q09 **Post-action turn flow** · Cohesive turn-end desk/flow avoiding pointer ping-pong across sidebar and decks, with stacked flipped Threat cards supporting hover-to-front focus and adaptive danger-scaled pacing.
- [x] Q10 **Calendar & campaign history** · Hover-first dropdown/slip on `MonthTrack` with month chronicle summaries and streamlined inspection without mandatory click modals.
- [x] Q11 **Objectives hover-first inspection** · Hovering an objective reveals full targets, team progress, completion state and board marks without requiring click-to-modal inspection.
- [x] Q12 **Box, Legacy Readings & Field Files** · Hover-to-preview + click-to-pin Game Box inventory with cross-box kind filter chips; month-grouped scrollable Legacy Readings grid; unpaginated scrollable `Folio` index and prose (`/* lint-design:allow-scroll */`).
- [x] Q13 **Between-game Spending / Upkeep** · Mount `Budget` in `Scrim asideMode="dock-right"`, remove passport/receipt pagination with clean scrollable lists, and allow direct map city selection for Permanent Safehouses and Counter-Surveillance.
- [x] Q14 **Multiplayer Undo Tribunal** · Wire `@stefan.inc/boardgame-engine`'s `requestUndo`/`castUndoVote`/`pruneUndoVote` and `UndoTribunal` into `@repo/game`, `session.svelte.ts`, `Campaign.svelte`, and `Orders.svelte` with player portraits, retraction, and debug rehearsal.
- [x] Q15 **Audio & live reactivity** · Adaptive score tension/motifs plus live contextual handler/radio voice lines reacting to gameplay milestones (escalations, outbreaks, burn warnings, objectives, infiltrations).
- [x] Q16 **Spacious board & zero idle repaints** · Reclaim resting chrome footprint, frame around active panels, remove `backdrop-filter` over WebGL, cap infinite pulse animations, and keep idle GPU rendering at zero.

## Open milestone follow-through

- [ ] B05–07 G04 G09 V04. Keep the cast and set continuous across the entire reading. Animate speaker arrivals, changes of dialogue, departures, choices and the handoff to physical objects. Check interruptions, slow assets and rapid advancement.
- [ ] B05–07 C03–10 D06–07 F01–09 G05–07 H01–08 V01 V04. Account for each player action and object transfer in the inventory. Check origins, flight, landing, player feedback, replay and remote interruption. Share the implementation guide with every builder.
- [ ] M00–06. Retain the earned record. Check the revised deal, signing, report handling and first-player sequence separately. Include May’s 05-06 and D132.
- [ ] B05–07, G04, M00, M10. Restore Prologue judgment cues, correct D241 music, protect fast cues and keep the grade stable after tally.
- [ ] B04, B05, B08, G04, G07. Scope scores and peeks, disclose finished readings, make scratches follow their cause, read box 0005 before destroying the deck, bind handling cues at the gesture and pause for January signing at 01-02.
- [ ] B09, D06. Deduplicate by person, preserve between-game actions, delay the recording result and give replay handling a visible path.

## Evidence and handoff

Keep the current checkpoint above concise enough to recover after compaction. Historical Dec 11–13 evidence rows and completed follow-through items are archived in [`docs/archive/implementation-history.md`](docs/archive/implementation-history.md).

| Date and revision | IDs and mode | Action and observed result | Review or remaining gap |
| --- | --- | --- | --- |
| 2026-12-14 · consolidation | A02, A08, B11, V05 | Upgraded `@stefan.inc/boardgame-engine` to `0.5.0`, retired dead prototypes/assets, unified duplicate UI primitives and rules helpers, moved debug-only `DrawPile` to `lib/debug/`, and hardened `scripts/lint-arch.ts` with real live-reachability and anti-duplication guards. | Recheck live UI at 1440×932 and 1728×1117. |
| 2026-12-14 · `e08f484d` | Q01–Q16 · built UI & debug | Upgraded `@stefan.inc/boardgame-engine` to `0.6.0` (multiplayer undo core, `UndoTribunal`, `radialArcLayout`, `chooseAnchorSide`), authored Directive 011, and integrated all 16 Effortless Table features (`Q01`–`Q16`) onto `master`. Verified all 6 repo checks (299 tests pass) and built UI at `1440×932` and `1728×1117`: zero document scroll, zero console errors, zero idle WebGL draws, 39 draw-risk heatmap badges on Threat hover, deck counts at rest, hover objective briefings, wheel zoom & `R` reset, instant `End actions` + turn-end dock + `Z` undo, de-modalized `EventBar` + `CardPick` (retired `EventTable`), 4-voter `UndoVote` tribunal, docked `Budget`, scrollable Box/Readings/Files, and 26 adaptive radio clips. | Q01–Q05, Q08–Q16 independently reviewed by Neon High with all blocking findings fixed before merge; Q06–Q07 merged directly on user request after builder Chrome verification. Physical-speaker listening (G04) and full multi-browser live WebRTC session for every Event remain open. |
