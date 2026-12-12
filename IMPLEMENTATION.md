# Project Medusa implementation and verification

**Full campaign spoilers.** Players doing a blind playthrough should close this file. On entry or after compaction, first read the [implementation brief](AGENTS.md) in full. It lives in the root instructions so the principles follow every checkout. This is the **one checklist** for the lead, builders and Neon reviewers. Use row IDs when handing off work. Keep product decisions in the [design directives](docs/design/directives/README.md).

## Current checkpoint

**Implementation authorized.** Build the entire game. The owner settled Q1–Q4 on December 11. Use the [brief](AGENTS.md) and the current [direction](docs/design/directives/006-rebuild.md) after every compaction. The starting revision is `a25250d` on `master`. The old ignored audit described the interface removed in `4a42a99`. Its checkmarks, screenshots and reviews do not establish current behavior.

| ID | Question | Resolved direction |
| --- | --- | --- |
| Q1 | Four people at 1440×932 minimum | Keep the viewer's own hand, the active player's actions and the log visible. Teammates have miniature stacks that expand on hover and focus. Also verify a larger 1728×1117 viewport. |
| Q2 | Who may advance a shared reading or change the campaign | Any player can advance a shared line or reading for everyone. Vote on major transitions such as entering play after Legacy, on collective commitments and on finishing upgrades. Follow Season 2 for one retractable vote per person. |
| Q3 | Room for character reactions | Preserve facts and meaning. Adapt staging and sequence for digital play and allow restrained foreshadowing. Protect future revelations. |
| Q4 | Design checkpoints | Proceed to the entire game. Consult Season 2 as needed. Convene Opus High, Neon XHigh and Grok High when principles warrant debate. The lead decides using the brief and play evidence. |

The recommended first proof is a real move at both extremes. The player finds an operative, sees a teammate and a contested card, aims a route, learns the cost, cancels, then takes a different route and undoes it if legal. The other seat can follow the whole exchange. The second proof connects one physical reveal to a transition vote, a decision, an interruption and a resumed save. Settle the two risks early, layout and shared timing.

## Working agreement

**Design test.** Can someone tell whose turn it is, what the objective needs, what they can do next, what it costs and what just changed? Remove anything competing with those answers unless it carries a deliberate story moment. Show the same action through the same object in debug, live play and replay. See [006](docs/design/directives/006-rebuild.md).

**Evidence.** An unchecked item can have substantial code behind it. Only the lead checks a row after observing the result on the integrated revision. Add a dated evidence entry below with IDs, revision, scenario or save, mode, viewport, action, observed outcome and independent review disposition. Record missing proof as open. A fixture can prove a state and a recording can prove history. Neither establishes that a player could reach it. Reopen a row when a dependency invalidates its evidence. Keep the checklist and conclusions tracked. Keep large run artifacts and private saves out of Git.

**Assignments.** The lead records active owners here before dispatch and commits the shared base. Each child gets the same committed instructions, checklist revision and exact task brief as its reviewer. Include the row IDs, intent, paths it alone may edit, dependencies, a non-goal, a concrete example, edge cases and expected evidence. The lead owns integration points including state, generated registries, theme, routes, shared exports, dependencies and this file unless explicitly assigned. Hand off contract changes before touching a neighbor's work. Do not have multiple people implement a solution to the same uncertainty.

| Role | T3 model and effort | Scope |
| --- | --- | --- |
| Lead | Current project thread | Resolve principles, design shared contracts, sequence dependencies, direct story, validate in the built game and integrate. |
| Builder | `codex/gpt-6.3-astra` · `reasoningEffort=high` | One isolated T3 worktree per high-confidence assignment. Exercise debug before live integration. Commit locally with the repo signature. No push or PR. |
| Reviewer | `antigravity/gemini-4-neon` · `thought_level=xhigh` | Fresh, read-only review for each builder, the lead's milestones, unresolved design conflicts and the final game. Review the original brief, base-to-tip diff and running result. Report failing cases, evidence gaps and specific compromises. |
| Players | Astra High, Gemini 4 Neon High, Claude Opus 5.5 High | Separate seats, real browser input and their own revealed information. Reviewers see the full checklist. Blind players receive only the shared brief and spoiler-safe instructions for the current game. |

Use `delegate_task` in async mode. Give a reviewer read-only access to the builder's actual checkout or exact commit. Do not compare against an unrelated working tree. One independent review per implementation, no chain of reviewers reviewing reviewers. Resolve real findings, rerun affected checks and re-review substantive changes. Rebase private work on the latest local integration head in its own checkout, merge verified branches into the thread branch, and retest after integration. Keep worktrees T3-managed. **No PRs or intermediate pushes.** Push the integrated branch once the requested work is complete. Follow the owner's commit, dependency, environment and test rules.

**Active work** · The lead owns the shared architecture, host and peer state, voting, presentation order, selection, live table, camera, home, campaign flow, integration and this ledger. First assignments below build independent pieces against [typed surface contracts](apps/ui/src/lib/game/surfaces.ts) on the shared debug foundation in `79554fb`. Each row starts at the commit that introduces the contracts. Each gets one Astra High builder and a separate Neon XHigh reviewer.

| Assignment | Rows | Sole implementation paths under `apps/ui/src/` unless indicated | Registration anchors in catalog and exports | State |
| --- | --- | --- | --- | --- |
| Passports | F01–06 | `lib/passports/`, `routes/debug/passports/` | after wardrobe and CharacterBuilder | Ready to dispatch |
| Story and sound | G01–04, G09 | `lib/story/`, `lib/characters/`, `lib/audio/`, `routes/debug/story/`, voice assets and root `scripts/gen-voices.ts` | after symbology and RulesCopy | Ready to dispatch |
| Opening and destruction | G05–08 | `lib/packages/` except blueprints, `routes/debug/box/` | after decks and DrawPile | Ready to dispatch |
| Infiltration | H01–04 | `lib/infiltration/`, `lib/packages/blueprints.ts`, `routes/debug/infiltration/` | after pieces and SecurityToken | Ready to dispatch |
| Field files | F07–09 | `lib/files/`, `routes/debug/files/` | after cards and ArchivePrint | Ready to dispatch |
| Playtest controls | P01–04 | root `scripts/ui-playtest-cli.ts`, `scripts/interaction-harness.ts`, `apps/playtest/README.md` | none | Ready to dispatch |

Each UI owner adds only their own entry in `lib/debug/catalog.ts` and exports in `lib/components.ts` at those anchors. The lead reconciles any overlapping registration hunks. Use the named prop types in `lib/game/surfaces.ts`. Fill the parent's available area, leave shared overlays and screen changes to the lead and respect missing callbacks for read-only views. A child may mount fixtures in debug. Its production code receives a viewer's projection, never a world, and emits intent through callbacks. Only the conductor advances the current item and only the authoritative game changes it.

All builders read the brief, checklist, applicable directives and their assignment on entry and immediately after compaction. Inspect the relevant retained modules before editing. Build and exercise the real component in debug at both sizes. Use physical input and check the result as well as appearance. Read the owner's tests skill before changing tests or acting on any failing check. Run all six repo checks and fix findings in scope. Keep local commits signed. Start the independent reviewer with T3 `delegate_task` in the same checkout, shared, async, role review, Antigravity Gemini 4 Neon with `thought_level=xhigh`. Pass this same assignment verbatim, the exact base, tip, intent, running instructions, evidence and outstanding doubts. Reviewer reads only, verifies behavior, reports substantive defects and gaps, and never delegates. Address findings and recheck. Report branch, tip, observations, reviewer verdict and remaining integration needs to the lead. No PRs, pushes or manual worktree management.

## What actually exists

| Source at the reset | Finding and consequence |
| --- | --- |
| [Catalog](apps/ui/src/lib/debug/catalog.ts), [exports](apps/ui/src/lib/components.ts), [routes](apps/ui/src/routes) | Poster, character builder and seven debug sections. Start with those production objects. The [renderer](apps/ui/src/lib/scene/table.svelte.ts) has a demonstration deck and positions. Live actions must flow through the engine. |
| [Engine](packages/game/src/engine.ts), [views](packages/game/src/view.ts), [options](packages/game/src/options.ts), [queries](packages/game/src/ui.ts) | 13 phases, 27 command types, 43 actions, 17 event plays and 26 decisions. Some option lists are suggestions. Airlift samples up to eight destinations. The public refusal map covers four kinds. A menu made from those samples would omit legal moves. |
| [Session](apps/ui/src/lib/session/session.svelte.ts), [wire messages](apps/ui/src/lib/session/protocol.ts), [server](apps/server/src/index.ts) | Solo and peer sessions, seat projections, storage and vote messages survive. A vote message alone does not gate the host's decision. The local signal route is development-only. Verify the intended hosting path separately. |
| [Timeline](packages/game/src/timeline.ts), [cue bindings](apps/ui/src/lib/session/cueSequencer.svelte.ts), [Legacy flow](packages/game/src/legacy.ts) | 55 cue types. One command can resolve several readings and grants. Timeline groups box and door changes before reading cues. Showing final state immediately would spoil reveals. A handler that only logs a line cannot prove an animation. |
| [Story dispositions](apps/ui/src/lib/story/dispositions.ts), [manifest](apps/ui/src/lib/story/storyManifest.generated.ts), [cast](apps/ui/src/lib/characters/cast.ts) | 410 references split into 221 story, 188 auto-handled and one decoy. Of 224 bundled MP3s, some serve showcase lines. Eleven story references have no linked voice. See the [story direction](docs/design/campaign.md) before treating the bank as complete. |
| [Scenarios](packages/game/src/scenarios.ts), [coverage](apps/playtest/src/coverage.ts), [browser CLI](scripts/ui-playtest-cli.ts) | 24 presets. Both four-seat December openings deal two cards per seat at seed 42. Neither is the required full-hand scene. The engine lab, DOM helper and physical browser input serve different purposes. |
| [Shared engine](https://github.com/smirea/boardgame-engine) and [Season 2](https://github.com/smirea/boardgame-pandemic-legacy-season-2) | Reuse stack, table, save, replay, geometry, input, presence, feedback and accessibility primitives where they fit. Consult Season 2's session, reveal, replay and playtest implementations. Preserve Season 0's per-viewer information boundaries, visual language and rules. |

Counts describe a baseline. Derive inventories from the types, registries, [pack](packages/game/src/content/pack.ts) and [archive](docs/game/README.md) on the revision under review. A count by itself never closes a row.

## Order of work

1. Apply Q1–Q4. Audit the existing contracts. Prove the same table can handle the two extremes in debug. Establish shared target selection and a single presentation path.
2. Run disjoint systems in parallel where their inputs are stable. Prove the conductor can order a reveal across two clients. Stabilize the engine, interaction, session and sequencing boundaries before delegating work that depends on them.
3. Integrate one complete Prologue before multiplying screens. A system can be ready in debug while its campaign row remains open.
4. Play the campaign in order as soon as complete turns and end-of-game handoffs work. Carry one continuous save, fix friction after each game and keep focused scenarios separate.
5. Resolve uncovered branches and corrections. Run the integrated review, then final Neon XHigh verification across this entire file.

## A · Foundation and reference pages

- [x] A01 Resolve and record the four owner decisions. Keep the reset assets and current direction. Do not resurrect a deleted screen to save time.
- [ ] A02 Inventory existing public contracts and consumers against the installed shared packages. Assign each behavior one owner. Update the package first for reusable gaps and prove its consumers before adopting it.
- [x] A03 Extend the existing debug catalog with concise, checkable principles at the top of **every** page, including the retained seven. Keep the index, routes and component exports synchronized. Make navigation fit both widths as new groups arrive.
- [ ] A04 Make all items browsable at once by default, grouped from their real source. Offer jumps, optional search, inspection, state combinations, reset and repeatable playback without obscuring the original collection. Never let a debug action change a real save or read a player's new item.
- [ ] A05 Cover Cards, Decks, Pieces & Vehicles, Wardrobe, Travel Rewards, Symbology and Renderer end to end. Check both faces, markings, piles, empty and exhausted states, every miniature and security token, every fit, reward tier, glyph, draw, move and undo.
- [ ] A06 Add broad debug surfaces only where needed. Candidate groups are Table & Turns, Passports, Story & Sound, Box & Files, Infiltration and Campaign. Extend an existing group when it already serves the interaction. No parallel component trees.
- [ ] A07 Support reproducible seeds, 2/3/4 seats, active viewer, marked fixtures, all milestones, checkpoints, import/export, interrupted transitions and playback controls through existing debug facilities. Separate staged results from naturally reached states.
- [ ] A08 Verify an unknown disposition, missing asset or pose, unsupported cue or missing catalog entry fails clearly at the earliest meaningful boundary. Keep the full printed rules inspectable in debug.

## B · One path from a decision to the table

- [ ] B01 Keep legality, costs, targeting, choice ownership, undo limits and refusal reasons in [the game](packages/game/src). Extend its public queries where suggestions omit legal combinations. Derive valid next choices from partial selections without sending hidden data or enumerating every permutation on every update. Revalidate the complete command on the host.
- [ ] B02 Give each decision a clear acting seat or group. Distinguish waiting, local inspection, preview, confirmation and committed outcome. Cancel back to the same hand, focus and camera with no payment. Discard stale previews after a remote change.
- [ ] B03 Use one interaction for each move regardless of whether it starts on a card, a piece, a printed order or the keyboard. Show legal targets, the precise payment, reveal versus discard, passenger list, free versus paid uses and the relevant block. Cover several actions aimed at one city.
- [ ] B04 Keep `PlayerView` as the live data boundary. Hide future contents, potential outcomes, unflipped cards, unknown targets, security symbols and covered pips across UI, cues, network, history, odds, focus and accessible labels. Keep peeks scoped to their audience.
- [ ] B05 Sequence state and cues from the same accepted transition. Preserve causal order within a batch and stable identities across reconnect, save, undo and replay. If a step needs a choice, hold it in the authoritative flow. Neither timers nor animated components decide rules.
- [ ] B06 Give each moving object one owner from departure through arrival. Reuse [Sequence and Stage](apps/ui/src/lib/motion) for material, camera and sound timing. Reconcile the existing sequencer and scene updates. Avoid duplicate animations, old and new copies visible together, instant counters and unexplained gaps.
- [ ] B07 Exercise all cue families from the current union, including chained effects, remote moves, simultaneous travelers, interrupted reveals, a reversal in flight, reduced motion and restoring a hidden tab. Verify intermediate positions as well as the result. Keep ordinary input responsive.
- [ ] B08 Allow any player to advance shared readings. Use one story conductor as described in the [story direction](docs/design/campaign.md). Demonstrate a card leading to an opening, a new component, a group decision and a return to the same table without prematurely disclosing the final state.
- [ ] B09 Require unanimous, retractable votes by person for major transitions and group commitments. Keep one host-authoritative record of each outstanding group step. Bind responses to the right decision, revision and eligible people. Show readiness, choice, disagreement, withdrawal and final commitment with colored profile portraits and a non-color cue.
- [ ] B10 Exercise different reading speeds, one person holding several seats, a late or disconnected peer, rejoin, seat transfer, spectator, duplicate input and a stale vote. No one decides for a missing person by timing out. Give the group a recoverable way to continue.
- [ ] B11 Reuse the shared engine's table, vote and recovery primitives where their semantics match. Resolve the mismatch between binary votes and decisions with multiple alternatives in one place. Protect shared answers and allow individual choices to stay individual.

## C · Table and hands

- [ ] C01 Put the retained lit desk, folded map, printed geography and three-dimensional pieces under a single camera. Keep the whole route network reachable and the viewer's hand legible at 1440×932 and 1728×1117 with no document scroll.
- [ ] C02 Stage the opening and a genuinely crowded December turn with four full hands, shared cities, three issued booklets per operative, several objectives and many available and blocked actions. Validate the staged state with engine invariants. Test both late branches, long names and changed seats.
- [ ] C03 Make all 48 labels, city medallions, affiliation marks, region patterns, edge connections, crossings and sea routes readable. Check hover, keyboard aiming, overlapping operatives, corners and dense clusters. Keep hit areas aligned after camera or viewport changes.
- [ ] C04 Keep the viewer's cards, the active player's actions and a readable history of recent play visible. Show location, identity, relevant status and each teammate's expandable stack according to Q1. Keep faces consistent across the table, builder, map and vote. Follow another seat's move without taking over their choices.
- [ ] C05 Present objectives as distinct, trackable objects. Support known and unknown cities, remaining candidates, concurrent requirements, trials, pursuit, infiltration, quarantine, existing control centers, exclusions, revealed, completed, failed and replacement objectives. No premature target.
- [ ] C06 Let the player locate routes, select alternative payments, give or take intel and judge the effect on an objective in the resting shot. No scrolling action menu, hidden action count or hover-only control. Use short orders for choices that need words.
- [ ] C07 Display all applicable pawns, stands, travel vehicles, vans, agents, safehouses, control centers, bugs, surveillance, trials, exposure, contamination, disease, pursuit, checkpoints, satellites and targets. Show quantities clearly even when a city is crowded. Preserve permanent changes between attempts.
- [ ] C08 Give physical homes to draw and discard piles, end area, supplies, reserve, box, folders and reference material. Bring the camera close briefly and return to the previous view. Keep props away from legal targets. Allow inspection during full-screen moments.
- [ ] C09 Surface immediate danger, turn, deck depth, threat, incidents, spending and progress only as needed. Put detailed probabilities, discard composition, risk chains, calendar, statistics and prior readings behind inspection. Use [engine odds](packages/game/src/odds.ts) without leaking hidden order or future scoring.
- [ ] C10 Demonstrate the opening and December interactions in the built debug table, with physical pointer input and keyboard, at both sizes. Review both the acting and observing seats with Neon. Record what was removed as well as what was added.

## D · Start, share, resume and replay

- [ ] D01 Keep the poster and the standalone builder. Compose new campaign, continue, host, join and replay entry points with one clear route back. Avoid reinstating the retired form and grid designs.
- [ ] D02 Exercise solo multi-hand, local pass-and-play and networked games for two, three and four seats. Name, claim, leave, reclaim, assign a passport, invite, join a listed or protected room and handle errors. Prove identity separation across browser profiles.
- [ ] D03 Validate who can start, repeat the Prologue or begin January, choose a starting alias and resume a later month. Preserve campaign ownership, seating changes, available identities and personal wardrobe notices.
- [ ] D04 Validate the built client and actual signaling path with a host and remote peer. Exercise cursors, pings, pen, erasing, chat, seat disconnect, replacement tab, dropped host, reconnect and version mismatch. Recover without silent loss or duplicate effects.
- [ ] D05 Exercise autosave, explicit backup, import, invalid input, older saves, reload during a choice or draw, browser close, storage failure and resumption after an upgrade. Protect the original save. Verify the host and peers see only the intended data.
- [ ] D06 Record setup through the final consequence of each attempt, including out-of-turn decisions and between-game events. Run replay through the same table and conductor, with pause, seek, speed, progress and inspection. Seeking cannot alter a save, confirm a choice or repeat a reward.
- [ ] D07 Handle unavailable assets, network failure, loading, incompatible versions and interrupted recovery with a specific way forward. Do not let a blank or misleading table become the first sign of a problem.

## E · Setup, turns and interruptions

- [ ] E01 Present a Legacy card, both meaningful faces and its instructions in sequence. Obey STOP, PAUSE, resumptions, batched contents, dividers, the sealed deck and the end. A second attempt preserves prior results and skips already resolved setup.
- [ ] E02 Set up the board, nine individual opening Threat flips, incident exceptions, starting pieces, shared Event selection, funding and optional spending, shuffle, deal, starting identities and first turn. Show who is awaited and why.
- [ ] E03 Step through surveillance, mitigations, actions, remaining actions, end early, mop-up, player draws, hand limit, hassled checks, threats and handoff. Suspend and resume the correct step for an out-of-turn response or mandatory choice.
- [ ] E04 Cover the ten starting actions through real targets. Drive or ferry, fly commercially or unrecorded, neutralize, share in both directions, build or relocate, identify, assemble or relocate a team, move a team and acquire targets. Show co-location, affiliation, alternative card sets, passengers and extra costs.
- [ ] E05 Cover unlocked movement and actions. Treat, disrupt a trial, switch identities, spend an action token, place or move a checkpoint, get treatment, disable a satellite, enter, navigate, unlock, complete or leave an infiltration. Preserve the correct focus, viewer's hand and step.
- [ ] E06 Exercise each occupation, specialization, asset and free action, including remote effects, grants, charges, forced discards, multiple targets, peeks, passives, once-per-turn uses and exhausted supplies. Validate each legal case and relevant denial against the rules.
- [ ] E07 Play all Event cards, including interrupt windows, order changes, chosen subsets and multiple moves. Let a person choose any legal result, including a destination outside the engine's suggested list. A mere mention in a hand does not count.
- [ ] E08 Draw each player card separately and in order. Resolve escalation, satellite and relapse effects in the correct place. Reload between draws without getting a third card. Keep older combined-draw recordings playable.
- [ ] E09 Make overflow a choice of valid discards or timely Events. Show locked cards, symptoms, hand-size changes and how to recover. Check exchanges and draws that interrupt another person's turn.
- [ ] E10 Play escalation in steps, from the threat increase to the bottom card, response window, intensification and applicable pursuit. Cover a second escalation, reordered cards, a depleted deck, interrupted draws and immediate game end.
- [ ] E11 Draw threats one at a time. Exercise every incident family, exposure, infection, quarantine, contamination, chain outbreaks, symptom gain/return, pursuit propagation, team or checkpoint blocks, satellite effects and end-area cleanup. Make cause, location, quantity and exhaustion visible.
- [ ] E12 Resolve the carrier of every decision, including deferred rewards, remote discards and consequences for inactive identities. Exercise undo when allowed, refusal after hidden information or irreversible effects, and rapid or stale inputs with two clients.

## F · Operatives, paperwork and lasting changes

- [ ] F01 Use [one portrait painter](apps/ui/src/lib/agents/identity.svelte.ts) across builder, seat, map, identity, vote and rewards. Verify every compatible base, cut, collar, hat, glasses, hair, facial hair, pin, contrast, crop and frame combination at the relevant sizes.
- [ ] F02 Keep the [builder and passport direction](docs/design/directives/002-operatives.md). Choose, preview, change, remove, inspect a real booklet and return without losing a draft. Sign explicitly, handle occupation conflicts and give each player control of their own identity.
- [ ] F03 Land each issued passport separately. Pull any issued booklet from the stack, open it, turn pages and return it. Fit the identity, signature, seals, occupation, specialization, gear, uses, liabilities, status and actual visits on a fully equipped spread. Never hint at a future booklet.
- [ ] F04 Scratch cover, mitigate, discover a liability, choose among valid marks, burn, replace with a temporary identity and apply effects to the correct person or booklet. Handle simultaneous losses, a dead contact and permanent marks shared across aliases. Make keyboard handling equally deliberate.
- [ ] F05 Follow the [travel house rule](docs/wardrobe.md) across four colors and three affiliations. A first arrival marks only the correct register. Keep temporary aliases, repeated cities, sharing, reserve, fit restrictions, per-viewer New flags, changing groups, undo and reconnect correct.
- [ ] F06 Exercise all 72 regional pieces, 12 complete outfits and additional editions at smaller tables. Distinguish quiet arrivals from regional and whole-passport reveals. Combine overlapping grants and resume without re-awarding.
- [ ] F07 Let the group open and re-examine the Intelligence and Personnel files. File reports and clues, dispose of the rejected copy, record assessments and evaluations and show their later consequences. Retain only what the table has earned the right to inspect.
- [ ] F08 Answer all twelve assessment questions as a group, with both response formats, legible handwritten or marked selections and four tallies. Support transmission and deployment reports, substitutions, no report and delayed consequences.
- [ ] F09 Maintain a legible field manual and reserve. Reveal the correct rule changes, examples and applicable clarifications with their source and context. Keep unopened material out of live search, history, layout, tooltips and audio.

## G · Story, objects and sound

- [ ] G01 Classify every supplied reading exactly once. Present full meaningful content, including automatic grants that change how to play. Explicitly account for dividers, combined cards and the decoy. Check every reachable reading against its archive reference and reveal state.
- [ ] G02 Stage each recurring character with the correct knowledge, pose, silhouette, voice, medium and pace. Respect delayed introductions, absences, archival voices and branch-specific returns. No duplicate retelling from the showcase scenes.
- [ ] G03 Audit every dialogue line for a playable matching recording or an intentional silent treatment. Match caption, face, speaker, cue and sound. Exercise mute, replay a line, silence local playback, read slowly and rejoin mid-card. Any player can advance narration for all. Reject stale double advances.
- [ ] G04 Cover the current score periods, foley and stingers in debug and live transitions. Verify unlock, mixer persistence, overlapping audio, ducking, interruption, hidden tab, reduced motion, speed changes and long-session fatigue. Include an audible pass outside muted headless browsers.
- [ ] G05 Keep the same box within reach throughout play. Reveal the tray, handle the selected compartment and transfer every granted item from a physical origin to its actual destination. Reopening spent packaging can recount history safely.
- [ ] G06 Open dossier pockets, separate stickers and rule changes, position permanent marks and preserve remaining supplies. Distinguish a dossier pocket, an entrance card and a blueprint door. Handle nested openings without two competing presentations.
- [ ] G07 Let players deliberately handle an irreversible loss. Support a direct gesture and a discoverable keyboard alternative. Preview the consequence, commit it once and carry the residue into the next state. A local skip cannot choose for anyone or undo a group choice.
- [ ] G08 Exercise all briefcase outcomes, including ignoring it, returning in the lobby, applying an immediate or deferred budget change and legal placement when targets are scarce. Trigger on funding that would exceed ten, not merely reaching ten.
- [ ] G09 Review the conductor with the [story map](docs/design/campaign.md) for premature clues, excessive repetition, dead air, abrupt transitions and fitting character reactions. Check both endings from the actual histories that caused them.

## H · Infiltration and the end of a game

- [ ] H01 Keep map and blueprint in the same physical space. Enter, exit, inspect the other board, follow different seats in different places, recover from failed entry or an interrupted move and return at mop-up. Preserve camera, actor and outstanding choice.
- [ ] H02 Use the four actual site graphs, 28 rooms, both security token sets and every corridor. Deal, flip, match, peek, swap, move, reset and apply cover before a reward. Test more than one symbol, modifiers, legal card alternatives and insufficient cards.
- [ ] H03 Discover all fourteen PEARL doors and five hatchways. Show newly accessible paths, tunnels and persistent changes correctly across closed rooms, a revisit, save or branch. Keep the spine of a folded blueprint readable with multiple people present.
- [ ] H04 Cover all eight room choices, ordinary grants, optional refusals, objectives, spent rewards and timed site removal. Validate debrief placement and context for each. Live inputs must reach the same results as the game queries.
- [ ] H05 Finish by resolving objectives and by every loss condition. Follow the correct end sequence for Prologue, first and second attempts and December. Show what ended the mission, what remains unresolved and each resulting debrief.
- [ ] H06 Place eligible permanent changes, check the Legacy deck and end area, record evaluation and funding, update the calendar and carry outstanding effects in the engine's order. Show a result once. Restore mid-tally without awards or marks firing again.
- [ ] H07 Present the shared budget as actual upgrades. Select an eligible booklet, city, contact, permanent safehouse or counter-surveillance sticker. Preview, place, refund, handle last-copy contention, veto invalid spending, confirm completion together and clean up.
- [ ] H08 Exercise retries, preserved completed objectives, replacement objectives, persistent failures, new seating and funding bounds. The next game starts from the real previous game. The last review has no dangling purchase, retry or lobby.

## M · Campaign walkthrough

Each row needs the normal path and evidence for its conditional outcomes. Use [the archive](docs/game/records), [Legacy implementation](packages/game/src/legacy.ts), [rulebook and clarifications](docs/game/rules/rulebook.md) and [story map](docs/design/campaign.md) for exact content. The cues below are reminders of what distinguishes each month. Never force a discovery because it is on this list.

- [ ] M00 **Prologue** · `00-01–05`. Introduce Coop, temporary aliases, two objectives, notes, the closed box and first turn cycle. Reach both success and failure readings. Repeat without permanent penalties, or proceed to January. Check the direct January entry too.
- [ ] M01 **January** · `01-01–10`. Issue the first Allied booklets. Sign and fit, answer questions 1–3, resolve the simultaneous targets and the search, file one of Operations 60/61 when earned and destroy the other. See the first assessment record, evaluation and upgrades.
- [ ] M02 **February** · `02-01–10`. Open L and 35. Resolve African trials in a single action, including partial or no disruption, exposure or none, write-in infections and unused cards. Cover doors 46, F and 12, the Operations 77 clue and retry.
- [ ] M03 **March** · `03-01–09`. Open 0001, add the initial supply and rules, handle treatment, contamination and outbreaks or an uneventful board. Complete question 4 before evaluation 1, apply restrictions and receive the discretionary budget. Cover A and 13.
- [ ] M04 **April** · `04-01–23`. Submit the transmission report. Open 0007, issue Neutral booklets and enable switching, transport and action tokens. Introduce symptoms, trials and the first control center. Cover H, 29, J, 40, 44, 11, 16, 18 and Operations 78.
- [ ] M05 **May** · `05-01–09`. Change handler and retire the discretionary budget. Open 0004, introduce three objectives, pursuit and checkpoints. Resolve the earlier report, questions 5–7, Operations 62/63, door 15 and the new Event. Include a failed pursuit.
- [ ] M06 **June** · `06-01–14`. Let the filed or missing report affect the encounter. Open 0006, infiltrate the safehouse, handle hidden help, freight evidence and trial consequences. Resolve questions 8–9 before evaluation 2. Cover O, 36, 17, 22, 38, G, C and treatment.
- [ ] M07 **July** · `07-01–07`. Change deck parts, retire the prior site, open 0008 and reveal satellite cards, supply, regional danger and responses. Cover questions 10–11, T, 37, 25, 30, Operations 80 and the extra supply.
- [ ] M08 **August** · `08-01–11`. Open 0002, issue Soviet booklets and deep cover. Infiltrate headquarters, distinguish archive from live dialogue at D123, handle Operations 64/65 and 82, evaluation 3, deployment report, trial consequences and doors 20, 21, 26.
- [ ] M09 **September** · `09-01–13`. Let the players find 0003 under the tray before naming its contents. Open 47, unfold the compound, reveal records in context, resolve the loading dock and North American trials, choose or decline sacrifice and handle 43, permanent infection, question 12, Relapse or its destruction, and 23.
- [ ] M10 **October** · `10-01–06`. Follow the crisis briefing, medical ward, interrogation and exporter with their failure paths. Run evaluation 4, open 27 and assign the free equipment appropriately.
- [ ] M11 **November fork** · `11-01` and Operations 76. Use the note, character reveal and group decision. Preserve a pre-choice checkpoint for the alternate playthrough. Both paths address restrictions, U, 39, 42, S, 28, tunnels and distinct objectives.
- [ ] M11C **Decline** · D139 and `11-02–07`. Handle the contact consequence with and without eligible contacts, remaining help, funding, D231 where applicable and destruction of the unopened 0005. Never expose its alternate contents.
- [ ] M11S **Accept** · D242 and `sealed-11-01–07`. Open 0005, dispose of the unread remainder, transition to the sealed deck, apply starting benefits, infiltrate Langley and handle retry and cleanup of its site.
- [ ] M12 **December** · Both versions of `12-01–08`. Follow the deployment report, discover the changed stakes and play the three appropriate objectives in different orders. Exercise D107 and the conditional door 41 overlay, D155 and the disabled identification action. A single attempt ends the campaign.
- [ ] M12C **Original deck** · Follow pursuit into D181, both decisions and the failure path. Match the final consequences to this branch.
- [ ] M12S **Sealed deck** · Keep the two speakers in order, reach D184, both decisions and the failure path. Preserve the distinct motivation and consequences.
- [ ] M13 **Epilogues** · Verify all combinations of the two ending objectives on both branches and follow-up readings within D243–252. Resolve every final evaluation tier D236–240, including threshold boundaries. Reconcile the tally with actual attempts and permanent marks, file the result and revisit the year from recorded play.
- [ ] MX **Any month** · Trigger door 14 on the appropriate funding change. Verify every immediate and deferred outcome, including 19 and 24, without advancing or repeating a different scene.

## P · Learn by playing

- [ ] P01 Prove a built host and independent clients can complete a turn from visible controls. Reuse the [physical input harness](scripts/interaction-harness.ts) and [coverage recorder](apps/playtest/src/coverage.ts) where useful. A DOM `click()` can hit an obscured element. It cannot certify target reachability. Verify pointing, dragging, scrolling, typing, keyboard and focus in the real viewport. Keep hidden diagnostics out of player output.
- [ ] P02 Run a mixed table with Astra High, Neon High and Opus High through T3. Rotate roles and widths over the campaign. Exercise two- and four-person play and multi-hand solo separately. Give each person the same seat on resume, the public game, their own notes and an isolated browser profile. Keep human decisions with the player agents.
- [ ] P03 Let the running game count completed turns. Rotate one screenshot among seats every few turns, every three table turns. Carry the rotation across handoffs and check every seat receives images. Also capture unfamiliar reveals and problems. Use each receiving player's own viewport, not a single host view for everyone.
- [ ] P04 At each meaningful interaction record what the player was trying to do, the control or object they tried, what they expected, what occurred and what could recede or needs emphasis. An explicit no-finding is valid. Keep feedback out of the game's dialogue. Log the turn, seat, viewport, frame and applicable screenshot with each issue.
- [ ] P05 At each game end, including a failed attempt, collect reports before starting the next game. Reproduce suspected problems, address broken rules, spoilers, desync, blocked progress and data loss immediately, and weigh repeated friction above isolated preferences. Record fix, defer or decline with reasoning. Recheck the original interaction and save, then continue.
- [ ] P06 Play an uninterrupted campaign history from a fresh Prologue through every attempt, final epilogue, evaluation and resume of the completed campaign. No debug state injection or command shortcuts in this history. Preserve its recordings, results, feedback and restart points through fixes.
- [ ] P07 Fork a **copy** of the earned pre-choice save for the other November and December branch. Use targeted, clearly labeled scenarios for unvisited paths, retries, timing windows and rare outcomes. Never overwrite the continuous run or count a scenario jump as discovery.
- [ ] P08 Attribute accepted actions, actual effects, denied moves and choices separately from merely available options. Reconcile run coverage with the current registries. Retain detailed evidence by ID for each pass, with unexplored items listed. Verify the save and replay agree at every game boundary.

## V · Independent verification and delivery

- [ ] V01 Reconcile every command, phase, action, Event, decision, objective kind and animation cue with debug availability, live use and outcomes. Account for legacy compatibility paths separately. Check unsupported or impossible cases explicitly, including the decoy.
- [ ] V02 Verify all printed families against the archive. Baseline totals include 134 ordinary and 16 sealed Legacy cards, 153 numbered debriefs, 40 numbered Operations cards plus two dividers, eight boxes, 42 dossier pockets plus entrance 47, 27 rule entries and 14 separate PEARL doors. Resolve archive exceptions from the [census](docs/game/census.json).
- [ ] V03 Exercise all 12 occupations, three specializations, 31 assets including individual visas, 24 liabilities, ten restrictions, 12 symptoms, Relapse, each site, issued identity, piece variant, city and relevant deck state. Count a triggered effect separately from a collected item.
- [ ] V04 Check both sizes, quiet and crowded states, actual hit testing, keyboard completion, focus restoration, top layer, type sizes, non-color cues, contrast, motion reduction, muted play and Feedback attachments. Check idle work, load stalls, dropped frames and leaks over repeated sessions.
- [ ] V05 Run all six [repo checks](AGENTS.md) on the integration head. Exercise the actual built app, API and network path. Validate upgrade and resume against an existing install if storage changes. Follow the owner's tests skill. No committed browser or screenshot tests.
- [ ] V06 At each system integration, after the Prologue, after each act and after substantive corrections, obtain a fresh Neon XHigh review of the shared checklist, intent, diffs and working behavior. Resolve discrepancies and record verification gaps. The lead reproduces the critical interactions independently.
- [ ] V07 Final Neon XHigh audit covers **every row** against the integrated revision, both sizes, saved campaign histories, every branch, playtest dispositions and live reruns. Identify claims unsupported by evidence. Fix, retest and re-review affected areas. A general approval cannot replace missing proof.
- [ ] V08 Reconcile docs and debug principles with shipped behavior. Verify the intended entry points, stop only work started for the task, remove scratch, check the clean tree, push the integrated branch once, and verify the remote revision and checks. Report actual results and remaining limitations.

## Evidence and handoff

Use this format for results and keep the current checkpoint above short enough to recover after compaction.

| Date and revision | IDs and mode | Action and observed result | Review or remaining gap |
| --- | --- | --- | --- |
| 2026-12-11 · `a25250d` | Baseline only | Three lints, typecheck, 94 logic tests and build passed. On the built site opened Debug → Cards, saw 386 tiles in 15 groups and turned Atlanta over and back with F across 1440×900 and 1280×720. No document overflow or reported browser errors. | Build warned about chunk size. This proves the reference interaction only. No integrated game or campaign sign-off. |
| 2026-12-11 · `a25250d` | Scenario investigation | With four seats and seed 42, inspected Prologue, both December openings, September, the November choice and staged December decision. The engine reported no invariant violations. Each December opening had two cards per hand. | C02 needs an additional crowded state. |
| 2026-12-11 · owner clarification | A01 | Minimum 1440×932, viewer's hand, active actions, teammate stacks, visible log, shared narration advance, votes at major transitions, faithful adaptation and full campaign scope recorded in 006. Inspected Season 2's unboxing, hands and vote policy. | Application to the built game remains in B through V. |
| 2026-12-11 · `79554fb` | A03 · built UI | At 1440×932 and 1728×1117 all seven sections had three principles and no document overflow or browser errors. Opened Cards using the index, turned Atlanta, reset to its front, expanded to the full 932px stage and restored controls with F8. All six checks passed, including 94 tests. | Recheck navigation and coverage with each addition. System interactions remain in A04–05. |
