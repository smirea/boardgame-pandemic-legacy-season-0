# Interaction evidence · B01 B07 P08 V01 V03

**Full spoilers · December 12, 2026 · `660bdca`.** [The registry](../../apps/playtest/src/coverage.ts) agrees by ID with the game types below. Across **84 synthetic recordings audited separately**, [recording-coverage](../../scripts/recording-coverage.ts) verified **1,912/1,912 commands** and matched **84/84 end saves**. The union covers 27 commands, 13 phases, 43 actions, 17 Events, 26 decisions, seven objective kinds active, completed and failed, and 56 generated cues. Every ID has command or transition evidence. **Open handling gap** at [Cairo](#new-built-observations).

- **D** means a built debug interaction. [Table & Turns](../../apps/ui/src/routes/debug/table/+page.svelte) mounts Campaign with 25 [milestones](../../packages/game/src/scenarios.ts), 25 [scenarios](../../packages/game/src/playtest.ts), and Backup for the custom starts below. All rows can be reached there by staging the prerequisite, except shared seating, which uses [Campaign](../../apps/ui/src/routes/debug/campaign/+page.svelte). Cues follow transitions. There is no individual cue button.
- **L** means an observed built One screen or shared session, including imported starts. **E** cites actual group play from [Seaside](seaside.md), through the first August result, 1,894 commands reported there. I used no player saves. Unmarked live or earned IDs remain uncredited at that layer. Linked checks give the exact runs and revisions. A room opened in isolated Campaign still uses the live session. D or L on a cue row describes the linked interaction only.
- Counts describe IDs. Forks can repeat a move. I used verified transitions for commands, phases, objectives and cues, and retained buckets for actions, Events and decisions. A proposed vote, an option, an inspection and a refusal earn no play. See [attribution](effect-check.md) and [recording semantics](../../apps/playtest/src/recording-evidence.ts).

## New built observations

Built and served with `bun run build` and `bun run start` on a dedicated port. Fresh [Chrome profile](../../scripts/interaction-harness.ts), 1440×932 and 1728×1117, no document scroll on sampled screens. Import through Continue → Import a backup → One screen. The six downloaded backups verified separately, **62 steps including repeated prefixes**. Only the 1440 Lab 9 and 1728 January downloads enter the 84 above.

| Start and control | Live result |
| --- | --- |
| February retry, first actions, clear active restrictions, Soviet 1 and 2 in Cairo. Acquire targets → spend one → [175](../game/records/debrief/175.md) → Continue | Both sizes returned directly to three actions. Objective complete. The 1440 download removed Cairo’s exposure and Infection card. **No player tear or cross-out.** Cues were `reading-modal`, `objective-resolved`, `city-quarantined`. [Quarantine](../../packages/game/src/legacy.ts#L725) removes the card. [Presentation](../../apps/ui/src/lib/session/presentation.ts) handles unused blanks but never offers this named destruction. Reported to lead. |
| April retry, same setup with Allied 1 and 2 in Paris | Both sizes offered just the Bug on the existing Center. Pressing it showed “Control Center bugged”, then three actions and a completed objective. 1728 download included `control-center-bugged`. |
| January play, active Agent 2 in Paris, next mark burned, unused Suitcase. Stage surveillance. Begin, choose scratch, then end each turn immediately through Agent 1, taking both draws, Threats and mandatory steps. Import at turn four with the 22-command prefix. | Both sizes offered four temporary jobs after Begin turn. Chose Medical Conference Coordinator, then Coordinate → Agent 1 → List destinations → Atlanta. Both 25-step saves put Agent 1 there with three actions left for Agent 2. The prefix supplies the burn and evacuation to Washington. Only the last three commands were clicked. |
| `lab-final-decisions`, unlock p-h5 with Moscow and Peking, end actions, draw twice from each deck, begin Agent 2. Start a fresh record here. | Disrupt Atlanta → 206. At 1440 returned Mild Paralysis, at 1728 chose Keep all Symptoms. Tore one unused blank with Enter twice in both. Drove Allied 1 from New York to Washington → 141. Removed two Toronto agents individually. Both five-step saves ended 2/2. Only the return generated `symptom-changed`. |
| Fresh Host a table, before starting a mission | At 1440 Move here changed seat 1 → 4. Added an operative in 1. At 1728 moved 4 → 2 and removed 1. Start and Skip disappeared. Observed in lobby, outside the six downloads. |

## Commands and phases

[Command](../../packages/game/src/engine.ts#L91) and [Phase](../../packages/game/src/state.ts#L502) share the following entry points. The last column tracks observed controls, including the new runs above.

| Phase or window | Command → result | Built proof |
| --- | --- | --- |
| `lobby` | `JOIN`, `LEAVE`, `SEAT` add, remove and move. `TAKE_SEAT` renames the existing operative. `ASSIGN_PASSPORT` swaps colors. A handover changes [attendance](../../apps/ui/src/lib/session/attendance.ts). | L [seats](network-check.md#seating-invitations-and-consent), new host above |
| `lobby` → `setup.legacy` or opening deal | `BEGIN_JANUARY` ends training. `START_GAME` starts an attempt and normally replaces lobby history. | L [opening](opening-check.md), E [training through June](seaside.md#integrated-replay-through-june) |
| Forge, issued book or wardrobe | `FIT` changes appearance. `SIGN_PASSPORT` locks one draft. Filing issues aliases. `SEEN_GEAR` acknowledges fresh items per viewer. | L [shared signing](opening-check.md#signing-the-spares-after-379ccd1), [fitting](upgrade-city-check.md). D [read receipt](travel-check.md), separate live receipt unconfirmed |
| `setup.threat` → `setup.events` | `FLIP_OPENING_THREAT` nine times. `PICK_EVENTS` changes selection. `CONFIRM_EVENTS` deals. | L [three voters](file-check.md#three-people-at-the-table), [April funding](spring-check.md#built-table--pointer-keyboard-and-reload) |
| `setup.aliases` | `CHOOSE_ALIAS` selects a surviving identity or claims, exchanges or returns a temporary. A sole surviving alias is automatic. | L [temporary jobs](opening-check.md#temporary-cards-after-d92442a), E [April](seaside.md#integrated-replay-through-june) |
| `playing.surveillance` → `playing.actions` | `BEGIN_TURN` checks the seat, `ACTION` spends or applies a free power, `UNDO` restores an eligible state, `END_ACTIONS` starts mop-up. | L [turn and reversal](order-focus-check.md#one-screen), January above |
| Allowed interrupts and pending choices | `PLAY` pays the Event. `DECIDE` resolves the current answer. A follow-up can belong to another person. | L [interruptions](event-check.md), [reports](file-check.md) |
| `playing.draw` → `playing.threat` | `DRAW_PLAYER_CARDS` reveals individually. `DRAW_THREAT` resolves one draw, including interruptions or exhaustion. | L [keyboard](order-focus-check.md), D [pairs](threat-check.md), command matrix for 48 faces |
| `over` → `postgame` | `CONTINUE` begins debrief. Postgame may resolve without a separate stop. A presentation Continue can just advance a reading. | L [results](summer-check.md#built-interactions-and-limits), E [July through the next lobby](seaside.md#august-attempt-one-before-debrief) |
| `upkeep` or lobby | `RESOLVE_DOOR_14` revisits an ignored case. `PURCHASE`, `REFUND` change stock and budget during upkeep. `FINISH_UPKEEP` records confirmations before returning to lobby. | D [deferred case](briefcase-check.md), L [purchases and votes](upgrade-city-check.md) |
| `finished` | Incoming annual result only. Engine refuses further commands. Browsing the evaluation is local. | L [December](ending-check.md#interrupt-finish-and-revisit), [review](outcome-check.md#finished-replay-integration) |

## Actions and Events

All [43 actions](../../packages/game/src/actions.ts#L62) use Table orders, cards, the map or [Blueprint](../../apps/ui/src/lib/infiltration/Blueprint.svelte). Each group below names the observed change. D alone leaves an independent live exercise open in this index.

| Action IDs | Effect and built evidence |
| --- | --- |
| `drive`, `commercial-flight`, `unrecorded-flight` | Move, retain or pay a City, select passengers. L [drive to Atlanta](order-focus-check.md#one-screen) and [flight to Rome](partial-check.md#follow-a-specific-van), D [unrecorded to Moscow](action-check.md) |
| `share-intel`, `build-safehouse`, `assemble-team`, `drive-team` | Transfer, build or relocate, deploy, move selected van. L [exchange](equipped-check.md#two-connected-seats), [construction](action-check.md), [relocation](partial-check.md), E [July turn 15](seaside.md#july-result-before-debrief) |
| `identify-target-city`, `acquire-targets`, `disrupt-trial` | Reveal, resolve or risk a miss, close trial. L [discounted search](equipped-check.md), retries and Lab 9 above. E [January and February](seaside.md#integrated-replay-through-june) |
| `neutralize-agent`, `treat`, `change-alias`, `spend-action-token` | Remove agents or cubes, switch job, gain an action at zero. L [equipment](equipped-check.md), [alias](partial-check.md) |
| `create-checkpoint`, `get-treatment`, `disable-satellite` | Replace an edge, return a Symptom, disable a Satellite. D [orders](action-check.md), L [disable and undo](order-focus-check.md#one-screen) |
| `enter-infiltration`, `exit-infiltration`, `infiltrate`, `complete-infiltration-objective`, `unlock-hatchway` | Enter or leave, reveal and cross, pay for mission, open tunnel. D [rooms](room-check.md), [corrected starts](site-fixture-check.md), L [crossings and tunnels](site-check.md), [Cold Storage](november-check.md#built-interactions-and-limits) |
| `coordinator-move`, `clinic-planner-flight`, `cargo-pilot-flight`, `visa-move` | Move another piece, fly with payment or between houses, use numbered destination. L [occupations and Visas](equipped-check.md), January above |
| `aluminum-take`, `politician-give`, `first-assistant-draw`, `shop-owner-swap`, `spy-camera-draw` | Take or give, recover Soviet or local discard, exchange two for one. L [two seats](equipped-check.md#two-connected-seats) and [one screen](equipped-check.md#independent-one-screen-forks) |
| `crime-boss-remove`, `auth-424-remove`, `auth-715-clear`, `auth-405-move-team`, `cobbler-convert`, `black-book-safehouse`, `test-pilot-remove-satellite` | Remove one or clear a city, move or convert a team, build remotely, return a Satellite. L [equipment and spent marks](equipped-check.md) |
| `field-medic-treat`, `experimental-medicine-treat`, `unapproved-supplements-treat` | Remote, local and adjacent cube removal. L [four treatments](equipped-check.md#independent-one-screen-forks) |
| `tracking-device-peek`, `use-help-from-sabik` | Inspect available top cards or ignore a restriction this turn, both free. L [one-card deck](equipped-check.md#short-deck-recheck), D [last box](refusal-check.md#overlapping-rules-and-exceptions) |

All [17 Events](../../packages/game/src/plays.ts#L71) have D payment and target evidence in [Events](event-check.md#printed-effects-and-the-built-workbench), including legal picks omitted by suggestions. [Table continuations](event-check.md#table--turns--one-screen) used the debug route. The following lists credit live paths separately.

| Effect | Event IDs and evidence |
| --- | --- |
| Pawn or team travel | `airlift`, `weekend-rendezvous` L [carried teams](equipped-check.md#two-connected-seats). `scramble-teams` E [Madrid](seaside.md#july-result-before-debrief) |
| Reorder, place edges, skip Threats | `forecast`, `border-security`, `one-quiet-night` L [holder, guest and observer](event-check.md#networked-interruption--14-steps). Forecast E [training](seaside.md#prologue--first-attempt) |
| House, agent, Incident, cube or Satellite movement | `a-holdover-from-the-war`, `bureaucratic-entanglements`, `diversion`, `trial-vaccine`, `spectrum-interference` D [map and grid](event-check.md#additional-table-recordings-after-review) |
| Discard removal, exchange, agent removal on entry, restriction removal | `counter-intelligence`, `encoded-messages`, `cover-of-darkness`, `undocumented-actions` D [timing and follow-through](event-check.md), L [exchange](network-check.md), E [Counter-Intelligence](seaside.md#august-attempt-one-before-debrief) |
| Tokens or authorized flips | `extended-time`, `decryption-book` D [overflow and four flips](event-check.md) |

## Decisions and objectives

[Decision](../../packages/game/src/state.ts#L315) is the pending question. [Answer](../../packages/game/src/plays.ts) is the submitted value. An Event and its decision can share a name. [Ownership and validation](../../packages/game/src/plays.ts#L440) apply again at each answer.

| Decision IDs | Control, effect and boundary |
| --- | --- |
| `create-aliases` | Builder → file four signed pages. L [reserve sequence](opening-check.md#signing-the-spares-after-379ccd1). Partial signatures block filing. |
| `psych-questions`, `transmission-report`, `deployment-report`, `file-report` | Files → mark, agree, record answer or keep one report and tear the other. L [six sheets and reports](file-check.md), [May](summer-check.md#built-interactions-and-limits). E [60 and 62](seaside.md#integrated-replay-through-june) |
| `door14-briefcase`, `place-counter-surveillance` | Box → open, ignore or destroy. D [Havana then Paris](briefcase-check.md), L [competing proposals](briefcase-check.md#integrated-rehearsal--8042c0d). Zero targets skips placement. |
| `sabik-offer`, `kill-contact`, `december-choice` | Agree on branch, cross out a living contact if available, resolve distinct confrontations. L [offer and contact](november-check.md#built-interactions-and-limits), [both ballots](../../IMPLEMENTATION.md#L373). No eligible contact skips the choice. |
| `free-infrared-goggles`, `distribute-action-tokens` | Choose an eligible page or decline. Allocate one token per answer while stock lasts. L [October](autumn-check.md#built-interactions-and-limits), [May](summer-check.md#built-interactions-and-limits) |
| `choose-return-symptom`, `remove-agents-board` | L Lab 9 above. Return or decline, then mandatory individual removals for 141. [114](spring-check.md) has a separate optional rule. |
| `reveal-pearl-tokens`, `place-free-checkpoint` | Flip individually and place an edge. L [sealed setup](november-check.md#built-interactions-and-limits). [Optional offers](ending-check.md#integrated-follow-up) may finish early. Monitoring Room requires both. |
| `pick-temp-alias`, `cover-mitigation`, `choose-liability` | Begin turn after burn, protect or scratch, apply remaining sticker. L January above and [scratch choice](credential-check.md). D [marks and liability](scratch-check.md) |
| `hand-limit`, `discard-card` | Discard to limit or satisfy a specific loss. Symptoms excluded. D [Hassled after overflow](action-check.md), L [teammate overflow](equipped-check.md#two-connected-seats) |
| `escalation`, `remove-safehouse` | Advance one step at a time. Choose a house only when several qualify. D [Toronto before Intensify](threat-check.md#built-table--gestures-and-results), E [Escalation](seaside.md#prologue--first-attempt) |
| `forecast`, `border-security`, `room-choice` | Holder returns full peek, successive seats place or pass, room occupant accepts or skips. L [interruptions](event-check.md#networked-interruption--14-steps), [Loading Dock](autumn-check.md#built-interactions-and-limits). D [room variants](room-check.md) |

[Objective kinds](../../packages/game/src/state.ts#L243) below all failed in the no-action year. Numbers are failures there. The other column locates successful forks. [Actions](../../packages/game/src/actions.ts#L537) checks team count, affiliation, region and exposure.

| Kind | Failed | Successful control and alternative |
| --- | ---: | --- |
| `known-cities` | 10 | Acquire Santiago and São Paulo together. D [one city short, then both](opening-check.md#restored-decisions), L [May and July pairs](summer-check.md#built-interactions-and-limits), E [January](seaside.md#integrated-replay-through-june) |
| `unknown-city` | 15 | Cover Karachi before acquiring blind, file 60. E January hit, February miss. [Identification and miss](spring-check.md) |
| `disrupt-trial` | 5 | Disrupt Atlanta. L Lab 9. E [partial February](seaside.md#integrated-replay-through-june) |
| `pursuit` | 9 | Drive onto final lead. L Lab 9. E [July escape](seaside.md#july-result-before-debrief) |
| `infiltration` | 11 | L [Cold Storage, three cards](november-check.md#built-interactions-and-limits). [November PEARL, four](site-check.md#rewards-penalties-and-the-clock) by command. D [December Laboratory, five](ending-check.md#what-the-client-showed). E [August HQ and report 64](seaside.md#august-attempt-one-before-debrief) |
| `quarantine-exposed` | 5 | L Cairo above. Only a covered eligible exposed city can be named. [Other retries](spring-check.md) |
| `bug-existing-control-center` | 6 | L Paris above. No new Center. D [existing vs new](center-check.md) |

## Animation cues

The [generator](../../packages/game/src/timeline.ts#L136) and [binding registry](../../apps/ui/src/lib/session/cueSequencer.svelte.ts#L60) agree on 56 IDs. **Every cue below was generated.** The channel is the binding’s declared destination. It cannot prove that a viewer saw the effect. [Motion](../design/motion.md) maps gestures to surfaces. [Frame evidence](motion-check.md) is limited to its named paths.

| Channel | IDs | Debug trigger and built evidence |
| --- | --- | --- |
| stage-sequence · 12 | `turn-changed`, `pawn-move`, `cards-revealed`, `card-drawn`, `threat-drawn`, `event-played`, `alias-changed` | Table → turns, flight, hand, alias. L [peer payment and one-screen reversal](motion-check.md#integrated-payment-and-handoff), [interrupted turns](event-check.md), [identity](partial-check.md) |
| | `incident`, `outbreak`, `escalation`, `threat-level-changed`, `relapse-triggered` | Table → draw or bottom card. D [chain, marker and Relapse](threat-check.md). E [July incidents](seaside.md#july-result-before-debrief) |
| board-diff · 16 | `team-move`, `agents-changed`, `cubes-changed`, `safehouse-changed`, `permanent-safehouse-changed`, `surveillance-changed`, `checkpoint-changed` | Orders or upgrades. L [van](partial-check.md), [equipment](equipped-check.md), [budget](budget-check.md), [edge](event-check.md) |
| | `city-exposed`, `city-quarantined`, `city-contaminated`, `control-center-changed`, `control-center-bugged` | D [marks](center-check.md), L [exposure](spring-check.md), retries above. Contamination generation from the year, independent live placement unconfirmed. |
| | `pursuit-changed`, `pursuit-spread`, `satellite`, `target-revealed` | D [spread](ending-check.md#what-the-client-showed), L Lab 9, [Satellite](order-focus-check.md), [search](equipped-check.md) |
| hud-state · 7 | `symptom-changed`, `temp-alias-picked`, `asset-acquired`, `liability-added`, `restriction-changed`, `funding-changed`, `action-tokens-changed` | D [sticker](scratch-check.md), L January, Lab 9, [upgrades](upgrade-city-check.md), [assessment](file-check.md), [funding and tokens](summer-check.md) |
| overlay · 21 | `phase-change`, `reading-modal`, `box-opened`, `box-destroyed`, `door-opened`, `card-destroyed`, `intel-filed`, `personnel-filed`, `branch-chosen` | Story, Box, Files and Table. L [reports](file-check.md) and [November alternatives](november-check.md). Only acceptance changes the default CIA branch. |
| | `cover-scratch`, `alias-burned`, `alias-created`, `chronic-infection-added`, `contact-killed` | D [burn](scratch-check.md), L [issuance](opening-check.md), [Dock](autumn-check.md), [contact](november-check.md#built-interactions-and-limits), E [Grigori’s burn](seaside.md#august-attempt-one-before-debrief) |
| | `security-token-revealed`, `pearl-door-opened`, `pearl-tunnel-unlocked`, `pearl-door41-placed`, `infiltration-step` | Blueprint. L [crossing and tunnel](site-check.md), D [41 before or after 8](ending-check.md), [paired paths](room-check.md) |
| | `objective-resolved`, `game-ended` | L Lab 9 and [debrief](summer-check.md). Stop and grading are separate log entries. The year emitted 46 end cues for 23 attempts. |

## How to repeat the counts

Seed 42, three seats named Agent 1–3 with IDs `p1`–`p3` unless specified. Start each fork with [createRecording](../../packages/game/src/record.ts) on `toSave(world)`, dispatch, append each accepted command with `recordGameStep`, attach the record to the end save. Use the first matching [option](../../packages/game/src/options.ts) in table order unless specified. Run `./scripts/recording-coverage.ts --json <save>` **per file**, check the endpoint, union keys across files. Several forks deliberately diverge from identical starts. Prior results on a staged board have no proof from that file.

1. **Year · 1 file, 1,779 steps.** From `createSeatedCampaign(3, 42)`, record p1 beginning January, then [advanceThroughMonth](../../packages/game/src/scenarios.ts#L80) with Sabik declined to finished, no voluntary actions. One continuous record. All 23 results matched, 12 command types, all phases, 61 failures, zero completions, 3,824 cues across 36 kinds, 1,174 multi-cue steps. Use the first actions frame of each named attempt for the retries above.
2. **Stock actions · 25 files, 25 steps.** Iterate `listScenarios()` in order with three players or the first supported count. Fork each first-seen action ID at its first legal suggestion. The commercial flight from the Clinic Planner scenario gave `cards-revealed` before `pawn-move`. Separately recorded an Atlanta drive and Undo below.
3. **Other forks · 34 files, 51 steps.** Deal each Event to seat 1 via [table and deal](../../apps/ui/src/routes/debug/events/fixture.ts), four seats, Actions except Before Threats for Quiet Night and Before Intensify for Counter-Intelligence. Crowd only Encoded Messages. Play each and take one answer for Forecast, Border Security and Decryption Book. The remaining 17 starts are listed below.
4. **Additional effects · 22 files, 27 steps.** Six continuations and variants plus 16 single actions below.
5. **Built · 2 files, 30 steps.** January and Lab 9 above. Use the first legal step for intervening draws and decisions. The other four downloads check repeated or alternative paths separately.

**The 17 starts.** Lobby, leave p3, move p2 to 3, join p4 in 2, rename p4, assign white to 2. January forge, fit black Allied with `hat-fedora-0`, sign all four, file. January play, stamp black Allied with every African city and acknowledge p1’s unseen gear. Prologue play, drive Atlanta and undo. January upkeep, add Atlanta to eligible safehouse cities, buy and refund. From the year, pick Airlift alone at first funding, and separately ignore the first briefcase, revisit to destroy and place in Havana. Acquire each of the four team objectives above on separate first applicable turns, clear active restrictions and deploy just the required teams. From November offer accept, or separately give black Allied a Toronto Shop Owner, decline and cross it out. December standoff choose B. Four-seat [PEARL fixtures](../../apps/ui/src/lib/debug/infiltration.ts) supply three starts, Visit Entrance and exit, Visit Loading Dock and take Mexico City, Mission on November CIA and complete.

**The six variants.** Restart from the corresponding saves without their history. File 60 after Karachi. Grant one token after November Mission. After accepting Sabik, flip four and place Atlanta–Los Angeles. Complete the default PEARL Mission for 41. From [October](threat-check.md#evidence-boundary-and-reproduction) stage a combined draw with Relapse inserted first, pile size increased, one chronic sticker on black. Separately add a Toronto house, put Atlanta at three agents and on top, Peking underneath the deck, two Threats due. Draw and remove Toronto. Balance supplies and reset strata as in the linked recipe.

**The 16 powers.** Use [Lab 1](equipped-check.md#repeat-the-starts), clear active restrictions and assets, move Allied 2 to Atlanta. Make black Allied active except Soviet for First Assistant. Equip only the relevant power. Use Treat, Coordinator, Clinic Planner, First Assistant, Crime Boss in Toronto, Field Medic, Cobbler and Test Pilot in Washington, Spy Camera, 424, 715, 405, Black Book, Experimental Medicine, Supplements and Tracking Device. For discard powers move the Events and Washington to discard. For Cobbler replace the Events with Washington, New York and Toronto. For Supplements shift one cube from Washington to Atlanta.

## Refused, implicit and historical paths

- **110/110 alternatives refused** by [reject](../../packages/game/src/engine.ts#L346) on the first recorded pre-state for each leaf, using undo depth one. Submit each of 43 actions as another seat, each of 17 Events as a non-holder and each of 26 decisions with the wrong tag (Escalation, or hand limit for Escalation). For the other 24 command types use an unseated player except duplicate JOIN, blank TAKE_SEAT name and invalid ASSIGN_PASSPORT seat. These are direct refusals. For payable alternatives and actual UI explanations see [13 liabilities and four blocking restrictions](refusal-check.md), [mixed orders](partial-check.md), [equipment](equipped-check.md) and [Event timing](event-check.md). No exhaustive permutation claim.
- The [session](../../apps/ui/src/lib/session/session.svelte.ts) owns votes, seat consent and shared advances. No extra game IDs. [Setup](../../packages/game/src/flow.ts#L831) can bypass alias choice. Temporary setup uses CHOOSE_ALIAS, a later burn uses DECIDE. SIGN_PASSPORT alone did not file. An Atlanta Undo had no cues and removed the retained action. Exit, some exchanges and gear receipts also had empty batches. Check the state and [motion path](../design/motion.md).
- [Historical replay](../../packages/game/src/record.ts#L132) recognizes automatic signing, assigned temporaries, earlier first-player and Infection timing, one-seat training exit, older passport returns, report and replacement order, discard and checkpoint differences and the former last-box Undo. Combined draws still work. [Old fittings and corrected Undo](transition-check.md#compatibility-and-limits) can lack reconstructible cues. The older 55-cue count and Prologue failure observation predate [current emission](../../packages/game/src/timeline.ts#L302).
- [D157](reading-check.md#reading-ledger) is the disabled decoy. No command, live reading or cue expected. The 188 automatic readings are distinct from the 221 story entries. A reading cue alone proves neither dialogue nor discovery. Remaining work includes earned coverage after August’s result, per-seat intermediate frames, interruption and sound for unobserved paths and the [remaining effect and inventory checks](../../IMPLEMENTATION.md). No checklist completion inferred.
