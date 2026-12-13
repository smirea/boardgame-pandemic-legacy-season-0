# Teaching at the table · integrated audit

December 12, 2026 · T01–07, with evidence for A04, A08, B04, E02 and G01–03. Campaign spoilers. Read [AGENTS.md](../../AGENTS.md) in full on entry, on handoff and immediately after every compaction before resuming.

## Scope

The [framework](../design/directives/008-tutorials.md) first ran in the isolated Tutorials index with the production reading, desk, inspector and local guide. A live Prologue followed. Three builders then reviewed the entire dialogue and card catalog in independent worktrees. Each received a separate Neon XHigh review and corrected the findings. The figures here include subsequent integration changes.

| Material | Reviewed | Linked | Intentionally plain | Phrases |
| --- | ---: | ---: | ---: | ---: |
| [Briefings, Operations and inserts](tutorial-briefings.md) | 71 lines | 33 | 38 | 53 timed, 17 written |
| [Debriefs](tutorial-debriefs.md) | 153 lines | 80 | 73 | 120 timed |
| Total | 224 lines | 113 | 111 | 190 |

The [digital edit](../design/digital-readings-progress.md) and December 13 opening changes give 214 recorded lines and ten written ones. Five of the original 70 briefing and insert lines gave way to their actions. The final evaluation now goes straight to the score. The tutorial data covers all 224 current lines, including the five new opening beats and the second line of the December briefing. [February and March](opening-priority.md#first-briefing-and-signed-answers) now teach the new rules on the trial spread and box contents. The earlier timed phrases would have explained undisclosed rules. We aligned cues to words in the supplied audio, checked anchors against every caption and sampled real playback. G04 tracks the full listening pass.

The [card audit](tutorial-cards.md) covers both orientations of all 386 entries in 15 families. I reloaded the integrated catalog through Vite. There are candidate notes on 318 fronts and 93 reverses before campaign filtering. All 226 generic or absent reverses yielded no topics. I also exercised every subset of eight action stickers on four reference sheets, 1,024 combinations. The [62 topics](../../apps/ui/src/lib/tutorial/topics.ts) also serve board pieces, decisions, rules and documents.

I searched each transcribed side by its opening characters and every distinct linked phrase, including all variants of the sticker sheets. All 37,074 searches preserved the full text and the order of the teaching links.

## Where the guide appears

| Surface | Behavior |
| --- | --- |
| Poster, local save, host and join forms, table menu | Set a device preference, skip a sequence or forget introductions for this local campaign. The host and guest can choose independently. |
| Prologue and direct January | A seven-step tour points to the actual map, piles and last revealed city. Nine normal draws move it along. Players can also read ahead. |
| First actions and Escalation | Guide the acting seat to actions and objectives. Use known positions for examples. Introduce Escalation once per viewer, leaving its actions available. |
| Briefings, debriefs and written inserts | Attach a symbol to a reviewed phrase. Show its note at the recording time, or offer local browsing in silence. Hover, focus and selection recall it. The current line, side and page control the lifetime. |
| Printed cards, filed readings and manual | Use the disclosed side, current stickers and rule text. Preserve speaker boundaries, repeated phrases and punctuation during a file search. Reviewed narrative prose can have no links. |
| City, operative, objective, hand, deck and discarded-card details | Use the existing inspection surface. Keep the objects available for movement, selection and inspection. |
| Funding, Events, forecasts and orders | Offer help on the funded card, Event text, Threat cards, issued abilities and the active decision. The names of actionable orders retain their legal-action hints. |
| Passports, personnel and upgrades | Explain the alias, cover, current occupation, specialization, assessment, budget and selected upgrade. Keep immediate choices and secret cover marks separate. |
| Boxes, dossiers and sites | Teach from the delivered booklet, filed rule or revealed location details. Keep the unopened object, hidden room and irreversible gesture clear of hints about their contents. |
| Mission and annual reports | Explain Incident and Outbreak counts, funding and disclosed board changes. The scoring note becomes available at the annual review. |
| Replays and debug | Replays permit inspection without recording introductions. Tutorial, card, deck, story, file, table, passport, box and Event rehearsals supply local context. Campaign rehearsals have isolated storage. |

The action log, chat, player names, votes, audio controls and cosmetic choices stay literal. A hand card, sealed object, scratch, tear or drag keeps its original input. Avoid interactive terms inside an existing button or hover slip. Use the neighboring detail or filed copy. The [Originals](../design/directives/009-originals.md) tab deliberately shows the unannotated source.

## Built interaction evidence before the digital edit

Ran the built UI and API with `bun run start` and used the project’s physical input harness at 1440×932 and 1728×1117. Document heights matched both viewports. Long indexes scrolled in their own panels.

- **Reading.** Played Coop’s full explanation, turned the card, dismissed one phrase, saw later cues arrive and advanced while playing. The two successive phrases about flying moved the emphasis between words. Stopped and replayed before the first cue. Checked silent reading, keyboard recall, opt-out, reset and a long February line. Paper moving under a still pointer used to consume that introduction in 36 ms. Repeating that gesture now leaves the note for the 12.54-second cue.
- **Pages and files.** In the PEARL booklet, the first and second “infiltrate” lead to distinct topics. A shared turn, a private look back and a return to the shared page each cleared the previous explanation. The second speaker in D123 follows the first. Searched the manual, changed the seat’s reference sheet, enlarged and closed a card. The [file parsing check](../../apps/ui/src/lib/tutorial/terms.test.ts) preserves the reviewed links and verbatim text through a search across all 152 debrief records.
- **Solo.** From the poster, played the Prologue briefing, drew three groups of three, inspected a discard, dealt with 18 agents in reserve, moved to Atlanta and undid the move. From Skip training, signed both January identities, turned the objectives, filled the personnel form, drew nine Threats, chose Events and reached four actions. Saved and left, stepped the 26-step January recording in both directions, opened a rule from a caption, jumped to the end and resumed the same save. The skipped tour stayed closed.
- **Shared.** Played a two-person Prologue through the mission result on turn 10. The guest reloaded with help off and turned it on after three host draws. The guest saw step four. The first-turn guide followed each acting seat. Escalation appeared for both on turn three and stayed quiet on turn nine after resolving without dismissing it. Resetting the guest’s tips brought it back for that seat alone. A pinned hand-limit explanation cleared after the other person discarded. Both players inspected the exhausted Incident supply on the report. The host’s pinned explanation cleared when the guest confirmed the debrief.
- **Staged.** Checked both ending recordings, the finished calendar, funding, a crowded passport, personnel questions, the upgrade shop, and the briefcase before and after setting it aside. Pressing Escape closed the briefcase tip before the decision. These are controlled rehearsals. They do not represent a completed earned year.

## Discovery and review

The milestone review found premature voice consumption, dismissal that lasted too long, lost terms in filed quotations, incorrect region badges, repeated introductions, Escape ordering and incomplete validation. The integrated guide uses the audio clock, the specific mention, the currently projected reading, and independent sequence progress. The registry rejects duplicate, missing, stale, overlapping and out-of-order entries. The parsing test also executes that contract in the normal Bun suite.

The content reviews led to more specific vocabulary, corrected July timing, a neutral map symbol and named region patterns. The printed front-cover instruction stays plain. A generic card back drops both the title and links. The trial note covers the all-remaining-cities case. The objective retains its own location restriction. The March assessment can disclose Restrictions before Door A. The budget, Bug, chronic infection and Relapse explanations use their actual discovery, including the Relapse reading itself. The free asset grant no longer implies a purchase.

## Follow-up in the digital edition

The integrated review found four issues. The silent introduction was not being remembered on a voiced line, and returning before sound was unlocked suppressed the introduction altogether. In Tutorials, the alias note now yields to Acquire targets on the next silent reading. Reloading the live Prologue before Coop’s cue shows the first note. The guide measures the table tools to keep a left-hand note clear. In the 1440×932 rehearsal, Soviet agents began at y=236 below the toolbar ending at y=224. The Decks workbench now supplies the same guide as the live spread. Opened Incident from the six-card Forecast.

A second independent check confirmed all four corrections. The later digital edit brought the results of D180 and D192 back into the live and filed readings. Verified that terms in the result share the dialogue panel and do not overlap it. The first speaker in D123 still reveals no outcome. The second speaker and the return message fit together at both sizes.

The [reading verification](../design/digital-readings-progress.md#4-verification) covers the new January handoff and updated presentation order. A character now speaks directly. Shared dialogue, local suggestions, revealed documents and future objectives still have independent lifetimes. The decision to enter setup stays with the group.

### Replacement goals and corrected speech

Neon XHigh confirmed the signing and consequence fixes at `9f2aa6a` and approved the save and D190 corrections at `fd4d037`. Both the spoken and the filed June reading use four cities. The [line audit](../design/digital-readings-progress.md#review-and-recovery) records the timing, search and old-save checks.

A replacement objective can introduce two topics and still have more selectable terms in the goal. Reproduced **Teams** and a second floating **Control Centers** card appearing together. In the rebuilt briefing, selecting **active teams**, **Control Center** and **Asia** in turn changed the same panel. The next tear cleared it, and the second replacement opened **Quarantine**. The separate filed copy allows recall without replaying an introduction. Rechecked the [whole handoff](../design/digital-readings-progress.md#replacement-objectives) at 1440×932 and 1728×1117 with no document scroll.

## Originals

The built index returns 1,242 archive records with 1,520 faces and 282 loose images, 1,524 results before filtering. Text-only records, alternate faces, loose sheet cells and mesh downloads remain discoverable. All 1,120 local media paths returned the on-disk byte length. The rulebook served a PDF byte range with status 206.

I compared the full index with the server response. All 1,524 IDs are unique. The content and description fields include the supplied transcriptions, flavor, workshop labels, image notes, clarifications and provenance notes. The viewer also exposes the texture images on 13 models.

- Searched for Coop’s “flying won’t be easy”, a workshop description, a provenance note, a filename, a printed Operations number and a misspelling. Changed scope, collection, kind and media, followed linked records, inspected each side at fit and native size, and returned by keyboard. Checked jumps from Cards, Pieces and Box & Dossiers.
- Exercised the typeset readings, Threat and player backs, pocket strips, named Infection cards, reference stickers and loss gestures. Inspected the budget’s three spent marks, cancelled a tear and confirmed it once. Also tore an Operations card by dragging. The campaign sessions requested zero scan URLs. The only built route chunk containing the scan endpoint is Originals.
- Repeated the two blocked-image cases from the collection audit. With a missing Legacy front and door image, the transcript and unaffected reverse remained available. Unblocking and using the individual and group retries restored both without a reload at both sizes. Broader art and model recovery belongs to A08.
