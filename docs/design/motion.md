# Motion at the table

Contains campaign spoilers. Paths start at [lib](../../apps/ui/src/lib/). The first survey at `139bca0` counted 388 bindings in 64 components. The integration including room and print recovery has **419 declarative input bindings in 67 of 110 Svelte files**. This is a count of inputs. Several can act on the same object, and shared events can move it without local input.

Count the compiled Svelte syntax tree of 107 library files, the two entry routes and their root layout. Walk the template fragments, including snippets. Count the click, key, pointer, capture, focus, form, drag and popover handlers and value or group bindings on elements, window, document and body. Include lost pointer capture. Count Threlte input separately. Do not count a callback passed between two app components again. This gives 392 DOM bindings plus 23 on `T.Group` and 4 on `T.Mesh`. Programmatic listeners and debug-only switches sit outside this number.

| Area | Files with bindings | Bindings |
| --- | ---: | ---: |
| Entry routes and campaign | 11 | 79 |
| Table, board scene and pieces | 22 | 112 |
| Cards, Events and sites | 6 | 31 |
| Files, packages and story | 10 | 78 |
| Passports and travel | 9 | 54 |
| Communication, symbols and audio | 5 | 40 |
| Resolution | 4 | 25 |

The ledger below groups the bindings by what the player does and includes changes with no input on this client. The engine vocabulary at this checkpoint has 27 commands, 43 actions, 17 Events, 26 answer tags and 56 cues with the public reveal contract in `ab25a6e`. The conductor adds nine moment kinds. A command can have several destinations. A cue can have none on a restore.

Table pile inspection uses the actual discard ID. Keep it enlarged across Retry images and return focus to the pile if a replacement card arrives. A Forecast cover takes focus on the first available reorder choice. The bottom card supplies the Incident effect. After it lands, keep a lost safehouse in the orders column through the remaining draws.

## Ownership

1. The session accepts the command. A preview, hover, refusal or cancelled selection must be reversible locally. Never wait for animation to send a command.
2. [BoardSurface](../../apps/ui/src/lib/game/BoardSurface.svelte) subscribes to accepted transitions. [BoardMotion](../../apps/ui/src/lib/scene/boardMotion.svelte.ts) pairs the previous projection with the next one, reserves the moving cards and queues the batch. [CUE_BINDINGS](../../apps/ui/src/lib/session/cueSequencer.svelte.ts) classifies every cue and owns its sound and emphasis. Add an explicit binding before using a new cue.
3. For a material move give one Stage one actor per physical item. Use passing sequences for presentation. Preserve keyed nodes and the existing `data-seat` and `data-hand-card` anchors. Read the source before changing layout and measure the target after layout. Leave the space occupied but suppress the resting face until arrival. Reverse from the current pose.
4. The shared [presentation](../../apps/ui/src/lib/session/presentation.ts) owns draw, reading, handling, scratch, mark, ready, tally and annual. A page turn, cast change or completed transfer is never an automatic advance. Use the current projection only. Keep inspections local.
5. For ordinary controls prefer a short response on hover, focus, press, selection and release. Never shrink a hit area, delay the next action, hide focus or animate keyboard focus across the board.

## Ledger

Each row names the owner and the trigger, then the source, path and resting destination. **Keep** identifies an existing path. **Wired** identifies an implemented change. Neither label certifies an entire family. The [motion rehearsal](../playtests/motion-check.md) lists the exact exercises, sizes and omissions. Unlisted combinations remain unverified. Verify in the named system at both laptop sizes, including a mid-frame, a second input before settlement and reduced motion. In reduced motion keep face, order, destination and reading time, omit translation, tilt, spring, shake and ambient loops. Restore, seek, hidden tabs and reconnect must settle to the projected state silently.

### Entry, seats and tools

| Owner | Gestures or changes | Path | Check |
| --- | --- | --- | --- |
| routes/+page, campaign/Station, Home | New, continue, save list and paging, single screen, host, join by listing/code/password, Refresh list, Edit room details, import, replay, Retry opening, builder, back | Refresh the folder in place. Reopen from the right with the code retained, or retry the same reel. Cancel a superseded request before moving on | Wired · Home |
| campaign/SessionMenu, Seats | Menu, Escape, resume, copy invite, save/export, leave, recovery and errors | Table edge to private menu and back to trigger | Wired · Sessions |
| campaign/Lobby, Seats | JOIN, LEAVE, SEAT, TAKE_SEAT, rename, claim, consent, cover, return, disconnect, ASSIGN_PASSPORT | Open seat to portrait and booklet, request to voter to new owner. The next start arrives with the lobby. A submitted choice changes to a check in its own slot until withdrawal | Wired · Lobby |
| game/VoteStrip, Campaign | Propose, compare, edit, agree, reject, retract, stale ballot, BEGIN_JANUARY, START_GAME | Person to ready mark, withdrawn mark back to neutral, commitment to briefing | Wired · Table |
| campaign/Replay, Station | Play, pause, speed, step, rewind, seek, exit | Recording to same surfaces. Autoplay waits for the table to release a withheld screen, then gives Mission Ended the same reading time as the tally. Pause and manual seeks remain immediate. Discontinuity clears pending runs. | Wired · Replay |
| communication/TableTalk, MapInk, RoomChat | Cursor, ping, pen, erase, chat compose, send, receive, unread, page, open with /, dismiss | Peer pointer to map mark, draft to transcript or [refusal](../playtests/long-message-check.md), [unread count](../playtests/room-requests.md) to last page. Keep drafts when the result or evaluation minimizes chat | Wired · Network |
| audio/AudioMixer, story/StoryScene | Unlock, level, mute, replay, stop, cancel, retry voice or score | Control to level or reel, failed request to retry in place | Wired · Sound |
| symbols/InspectSlip, RulesCopy, cards/HeldCard, PlayingCard, DrawPile | Hover, focus, pin, flip, explain, dismiss, Escape | Object to top layer then return focus to object | Keep · Cards |
| game/Campaign, GameTable, FieldNotes, MissionCalendar | Inspect board, return, overlay, notice, decline, log, date, month radios, training report arrows, odds, risks, history, deck/discard and reference tabs | Preserve underlying camera. The calendar rises onto the table and changes reports in place. Closing returns to the date | Wired · Table |

### Shared reading and discovery

| Owner | Gestures or changes | Path | Check |
| --- | --- | --- | --- |
| campaign/Briefing, story/ReadingPrint | draw, reading-modal, Legacy or Operations | Deck top to oriented reading, front/back, setup/objective, transcript and return | Wired · Story |
| story/StoryScene, characters/CastPortrait, StoryArt | reading, next line, next speaker, narration, tape, memo, portrait decode/error/retry | Keep same set and cast, slide departed cast out and new cast in, change dialogue on desk | Wired · Story |
| story/ReadingPrint, PackageInsert | Letter, insert, clipped photo, private previous/next, shared sheet, return to shared page | Turn a local leaf before advancing the table, retain the shared cursor and focus on the same transport | Wired · Story |
| campaign/Briefing, files/AssessmentSlip | Assessment, continue, ready, setup or upkeep vote | Reading to graded slip to signed handoff, leave without replaying the grade | Wired · Story |
| packages/GameBox, OpeningDesk, DepositBox | Inventory, box-opened, door-opened, lid, tray, backing, bottom, pocket | Closed object to selected compartment, remove layers in order | Keep · Box |
| packages/Delivery, ParcelPrint, ParcelSample, ReferenceCards | delivery, filed, received item, nested grants | Exposed well or dossier to matching supply, page or deck. The asset rule appears with the sticker | Keep · Box |
| packages/Exposure, InfectionSlip | Retry card before enabling the gesture, press, peel, filed, city-exposed, city-quarantined, control-center-changed, control-center-bugged | Lift sticker to city, press Center before Bug, return removed exposure to its backing | Wired · [Box](../playtests/motion-check.md#quarantine-and-the-may-follow-up) |
| packages/Destroy | Retry card outside both halves, destroy, destroyed, box-destroyed, card-destroyed | Direct tear or keyboard equivalent, named Infection card, follow-up, blank stack, objectives, restrictions, deck or box to residue. [One rip per stack](../playtests/foley-check.md#one-rip-for-the-november-stack), including several simultaneous removals | Keep · Box |
| files/FieldFiles, Folio, FieldReport | Open, search, clear, jump, index, next result, pages, flip, transcript, enlarge, close, intel-filed, personnel-filed | File 00-05 as the reading closes, accepted forms before the next reading or tear and the Annual Review on leaving the score. Private rereading returns to the same tab | Wired · Files |
| files/DecisionSheet, FieldFiles, game/VoteStrip | DECIDE psych-questions, transmission-report, deployment-report, file-report, sabik-offer, december-choice, branch-chosen | Mark form, compare proposals, confirm, file then show known aftermath. [Remove the answered choice](../playtests/site-continuation.md#settled-choices-during-a-pause) before a scratch or reading. Hold Orders during the pause. The setup sheet reads the [filed answers](../playtests/file-check.md#reading-the-filed-answers-before-setup) | Wired · Files |

### Operatives, setup and turns

| Owner | Gestures or changes | Path | Check |
| --- | --- | --- | --- |
| passports/CharacterBuilder, FittingRoom, RegisterPage, GearTag, GearSwatch | create-aliases, style, switch person, name, occupation, outfit, preview, SIGN_PASSPORT, FIT, SEEN_GEAR | Rack to portrait, new fitter credit in ink, signature to booklet, cancel to prior outfit | Wired · Builder |
| passports/Credentials | Preview, pin, replace and dismiss contact effects | Keep one [slip](../playtests/asset-inspection.md) at the lifted sticker. Escape drops it without closing the page | Wired · Passports |
| campaign/Booklets, passports/PassportDesk, PassportBook, PassportEditor, PassportIdentity | Open, change booklet, turn, browse, credentials, change-alias, alias-created, alias-changed | Stack to open desk and back, separate browsing from activation | Wired · Passports |
| passports/CoverStrip, PassportDesk, campaign/Briefing | cover-mitigation, scratch, mark, cover-scratch, alias-burned, chronic-infection-added, choose-liability, liability-added, kill-contact, contact-killed | Foil to exposed mark, then owner page and consequence | Wired · Passports |
| passports/TravelNotice, travel/Reveal, Impression, Poster, Proof | First visit, repeat, simultaneous arrival, inspect, acknowledge, close | City to passport impression, major reward to wardrobe | Wired · Travel |
| campaign/Briefing, TrialCities | Finish a trial objective reading, inspect, continue | Each face leaves the measured Player stack from its edge and arcs to its own slot over 355 ms. Start after 100 ms, then 85 ms apart. Keep the deck tilt inside the measured wrapper. Carry type size and centering on the departing heading itself. The four or five moving sheets withdraw from their current positions over 145 ms, including on fast advance. Restore and reduced motion lay them flat. The same faces return with funding. | Wired · [Trial draw](../playtests/trial-setup-check.md#leaving-the-trial-draw) |
| campaign/Funding, AliasChoice | PICK_EVENTS, CONFIRM_EVENTS, discretionary spending, CHOOSE_ALIAS, pick-temp-alias, temp-alias-picked | Selected pool to funded row to deck, selected identity to seat | Wired · Setup |
| game/Orders, OrderSheet, GameTable, CitySpread, scene/CityAim | ACTION, choose, aim, alternative, passenger, cost, refusal, revise, confirm, cancel, pin | Hand, piece or order to legal highlight to payment or return. Show gains, returns and shortfalls in [arrival order](../playtests/arrival-supply.md) before the move. Keep the hatchway destination and keypad sum on the existing payment slip. A card lift preserves the order list and its focus. When a passage uses the last action, return to the available free action or End actions. | Wired · Table |
| game/Campaign, cards/PlayingCard | Retry images | [Recover the missing face or back](../playtests/table-print-retry.md) in its existing slot. Focus stays with the uppermost inspection. Keep interrupted gestures disarmed during [handling recovery](../playtests/handling-print-check.md). [Replay recovery](../playtests/replay-artwork.md) stays outside the inert cover and returns to the slider. | Wired · Cards |
| game/PlayerHand, cards/HeldCard | Expand own or teammate hand, keyboard fan, inspect, select, offer, withdraw, trade, overflow, discard | [Retain the space](../playtests/hand-continuity-check.md) under a departing card while queued payments are still there. Let the rest of that hand close together after the last departure. | Wired · Hands |
| game/BoardSurface, scene/TableCards, cardMoves | DRAW_PLAYER_CARDS, cards-revealed, card-drawn, hand-limit, discard-card, symptom-changed, choose-return-symptom, relapse-triggered | Deck, reserve or hand to reveal to named hand, discard, reserve or end area. [Deal](../playtests/seaside.md#dealing-before-the-choice) all starting hands first, then turn over Relapse and deal its Symptoms face up from the reserve at the same cadence. Counts advance on landing. The final card releases the log and next decision. [Undo](../playtests/motion-check.md#interrupt-a-payment) returns the moving face from its current pose, then lifts paid cards from the top down. [Consecutive returns](../playtests/motion-check.md#reversing-an-exchange-and-consecutive-payments) share the queue. A discard pickup still waiting in the pile stays put. A lifted one returns at its original depth. Match queued actions to the log boundary as well as the Undo depth because a replay carries no live Undo stack. | Wired · Table |
| scene/TableCards, boardMotion | FLIP_OPENING_THREAT, DRAW_THREAT, threat-drawn, incident, outbreak, escalation, threat-level-changed | Top or bottom card to read to city to discard. Land Outbreak tokens in order before the new supply and affected cities appear on Orders. Keep the chain through the handoff. Return the Threat stack before discarding Escalations. Pile and menu counts follow the same transfer. | Keep · Threat |
| events/EventTable, cards/ThreatSpread | PLAY, event-played, forecast, tracking-device-peek, reorder, peek, choose targets, interrupt, resume | Played hand to discard, permitted peek to spread and reordered deck. [Select pieces on the map](../playtests/token-event-check.md) and return to the numbered choices before payment. | Wired · Events |
| game/Orders, FieldNotes, PlayerHand | phase-change, turn-changed, BEGIN_TURN, END_ACTIONS, CONTINUE, spend-action-token, distribute-action-tokens, action-tokens-changed | Portrait and actions to next seat or step, count and log change in place | Wired · Table |
| scene/boardMotion, TableCards, game/BoardSurface | UNDO, queued command, observer, hidden tab, restore | Current flight back to source or continuous next flight. Restore directly to rest, even when [one revision was missed](../playtests/contracts-check.md#one-missed-revision-on-reconnect) | Wired · Table |

[Incident cover](../playtests/incident-order.md) waits for the card and token to land. Publish only the draws through that placement. The map and its accessible counts follow the moving pieces. After the holder resolves cover, the next bottom card can move to Game End. Skip tokens already placed in a wave when the next flight begins. [Temporary payments and bottom draws](../playtests/incident-order.md#temporary-aliases-and-the-bottom-card) follow the printed order. Keep a single automatic discard in its hand slot until the token lands. Hold the next log entry and controls through the bottom card and any recall, then [return to the next decision](../playtests/incident-order.md#inspection-and-the-next-draw) from Orders or its payment sheet. Keep hand totals, map inspection and Field files on the preceding state while the wave moves. A temporary replacement can pay. A burned holder still waiting for one owes nothing. Match each [agent change](../playtests/incident-order.md#returning-to-a-second-placement) to what that point in the wave shows. Sleeper Cells can add an agent before another city’s scratch. Followed waits until the turn ends.

### Geography, infiltration and consequences

| Owner | Gestures or changes | Path | Check |
| --- | --- | --- | --- |
| scene/DeskScene, parts/FoldedMap, CardMesh, Pawn, SharedStandBase, SurveillanceEyeToken, GameBox3D, MonthTrack, ThreatTrack | Hover, focus, select pawn, city, token, card, box, month or track | Aligned target to emphasis and inspection, release to prior camera. A [passing portrait](../playtests/traveler-aim.md) yields to city aim through landing. | Keep · Renderer |
| scene/parts/BoardPieces, boardMotion | pawn-move, team-move, passengers | City or supply to same traveler at new city, preserve grouping on undo | Keep · Pieces |
| scene/parts/BoardPieces, boardMotion | agents-changed, cubes-changed, safehouse-changed, permanent-safehouse-changed, surveillance-changed, checkpoint-changed | Supply or previous city/edge to new position or reserve | Keep · Pieces |
| scene/parts/BoardPieces, boardMotion | city-quarantined, city-contaminated, pursuit-changed, pursuit-spread, satellite | Region, city or supply to affected locations in causal order | Keep · Pieces |
| game/Orders, FieldNotes, scene/CityAim | identify-target-city, acquire-targets, disrupt-trial, target-revealed, objective-resolved | Candidate to confirmed city, objective to visible outcome | Wired · Table |
| infiltration/Blueprint, pieces/SecurityToken | enter-infiltration, infiltrate, exit-infiltration, infiltration-step, room-choice, reveal-pearl-tokens, security-token-revealed | Map to site, room to room, deal, flip, peek, swap, reset, return to map. On [entry](../playtests/site-continuation.md#entering-from-the-room-passage-or-hand), wait for the pawn to land before focusing a required token. Leave the flipped token focused. For a [room choice](../playtests/paired-door-focus.md#returning-from-the-reading), preserve the entered room through Continue, even if the choice is already enabled when the flap clears. From a [corridor or hatch](../playtests/passage-return.md) prefer the occupied room, or Choose when looking at the map. | Wired · Infiltration |
| infiltration/Blueprint | complete-infiltration-objective, unlock-hatchway, pearl-door-opened, pearl-tunnel-unlocked, pearl-door41-placed | Locked edge to open path, reveal authorized overlay and reward | Wired · Infiltration |
| resolution/Briefcase | door14-briefcase, RESOLVE_DOOR_14, defer, open, destroy, place-counter-surveillance, Retry photo | Case to chosen outcome to city or budget. The [photograph](../playtests/briefcase-recovery.md) returns in its old frame without losing the decision | Wired · Resolution |
| resolution/MissionReport, Resolution | game-ended, tally, cleanup, retry | Last action to reason, then evaluation, return stock and mark month. Show the funding calculation before its limit. Keep the printed first-failure repeat and carry-over rule on the report, leaving the month open. In December, cross off the month and tear the objectives together only after the table reads 12-06 on either path. An interruption for the Briefcase changes neither the mark nor the timing. | Wired · Resolution |
| resolution/Budget, game/VoteStrip | PURCHASE, REFUND, FINISH_UPKEEP, free-infrared-goggles, funding-changed, asset-acquired, restriction-changed | Select recipient, place or return sticker, count funds, confirm together | Wired · Budget |
| resolution/AnnualReview, Resolution | annual, closing branch, review, navigation, return | Final report to breakdown to terminal desk | Wired · Resolution |

### Dispatch details

These are the leaf paths of the action, Event and decision rows. A payment always uses the card path even when the result also moves a piece.

- Pawn or team travel covers drive, commercial-flight, unrecorded-flight, drive-team, coordinator-move, clinic-planner-flight, cargo-pilot-flight, visa-move and auth-405-move-team. Assemble-team and cobbler-convert start in supply or at the previous team.
- City and edge changes cover neutralize-agent, build-safehouse, treat, create-checkpoint, get-treatment, disable-satellite, crime-boss-remove, field-medic-treat, test-pilot-remove-satellite, auth-424-remove, auth-715-clear, black-book-safehouse, experimental-medicine-treat and unapproved-supplements-treat. Decisions include remove-agents-board, place-free-checkpoint, border-security and remove-safehouse.
- Cards and consent cover share-intel, aluminum-take, first-assistant-draw, shop-owner-swap, politician-give and spy-camera-draw. Use-help-from-sabik removes the selected restriction. Identity, objective, action-token, peek and site moves are named directly in the ledger.
- Airlift, weekend-rendezvous and scramble-teams use travel. A-holdover-from-the-war, bureaucratic-entanglements, diversion, border-security, trial-vaccine and spectrum-interference use board changes. Counter-intelligence, encoded-messages and forecast use card movement. Cover-of-darkness, one-quiet-night, undocumented-actions, extended-time and decryption-book use the played card plus their resulting status or decision.

## Evidence

Earlier observations are in [transitions](../playtests/transition-check.md), [hands](../playtests/hand-check.md), [travel](../playtests/arrival-check.md), [transfers](../playtests/transfer-check.md) and [sites](../playtests/room-check.md). Engine counts do not prove visual continuity. Keep fresh built observations, unresolved paths and the revision tested in `docs/playtests/motion-check.md`.

## Author a handoff

A Svelte component that spans the change owns the layout. The campaign already provides this for the shared reading. Use [layout.svelte.ts](../../apps/ui/src/lib/motion/layout.svelte.ts) with a stable physical key for the object. A new line is a new dialogue slip. It does not imply a new speaker.

```svelte
<div class="picture" data-motion={picture.ready ? actor("portrait", picture.speaker) : undefined}>
  <CastPortrait pose={picture.pose} name={picture.name} bind:ready={picture.ready} />
</div>
```

Keep the decoded picture on stage until the requested pose is ready. Key the image by its source and the motion by the speaker. A change of expression dissolves in place while the set adjusts around it. A change of speaker dims the previous portrait during a wait and slides the new speaker in as the previous speaker exits. Give each portrait its own speaker color so the outgoing picture keeps its light during that handoff. Only the current reading owns text, voice, focus and retries. Drop the previous picture on a quiet replacement. Mark the shared advance button with `data-story-advance` so the campaign can absorb the second press of a double click when the control disappears. Track the first press through release. A peer can remove the control before the browser dispatches a click. Leave keyboard input independent.

Anchor each public objective with `data-objective`. Release an acquired target to its agent’s hand or a lost one to Player discard after the last line that orders it. [A Loading Dock choice](../playtests/motion-check.md#from-the-objective-to-a-hand) gives the chosen trial card to its agent before Debrief 105. Reserve the destination in the hand and let the card land before opening the next sheet. If a decision comes next, [restore its focus after landing](../playtests/motion-check.md#decisions-after-an-award) unless the player moved elsewhere. Time the Loading Dock sticker press with its passport change. Start at the measured objective with the entire face inside its height. At the end of trial handling, move the remaining City cards together from the objective to Player discard, last card on top. Only turn a previously hidden face. A later reading, tally or sticker waits for the physical transfer. Keep each result, evaluation, annual score and final record on its own `sheet`. Let the shared stage withdraw the old page. Animate the grade stamp or score rows within the new one. Complete the Legacy check before clearing Game End. Lift one stack per destination, starting with the exposed face. Show the count while it travels. Preserve the cards’ order on Threat discard and let the other stack settle in the reserve. Even in replay, wait for the last landing before opening the budget. Match each update to its preceding revision. The visible log can catch up across a single step when a reading ends. A seek or missing revision restores the destination quietly. At setup, deal the final opening Threat before lifting the Infection stack. The board must be inspectable with those piles already settled. See [the debrief rehearsal](../playtests/motion-check.md#from-the-last-instruction-to-the-report).

Place the [last leads](../playtests/seaside.md#inspecting-the-failed-spread) before the failure reading, including any that are about to come straight back. Keep Pursuit, Checkpoint and site pieces where they are until the final line of their return instruction. Apply the return when the next reading or handling starts. Keep the debrief active across the target's flight to discard so keyboard focus reaches the loose sticker on landing.

Reserve follows the end of the 03-07 reading. Keep `legacy/03-07` as the record key. The tear carries the existing pencil marks through its exit even after the card leaves the folder. A reconnect or seek restores only the current side of that handoff. Mark the enabled physical control with `data-briefing-step` when keyboard focus needs to return after the host reconnects. Opening PEARL with Decryption Book hands control to an eligible back.

Keep the city sticker and map in one measured `map/<city>/<operation>` actor. Prepare the entrance when the map is decoded. During quarantine the named Infection card leaves first. Lift the sticker from its printed slot, settle a canceled pull back on that slot and land a confirmed peel on the backing. Only the shared filed step clears the exposure. Rejoining at the peel starts on the map without tearing the card again.

Keep the closed lid at its printed aspect ratio from the first frame. Reuse `sheet/game-box-lid` from grip to rest, with `slot/game-box-tray` underneath. A parcel starts in the exposed well. For the sealed packet, mark the moving sample with `data-lift-over` on its slot. It arcs above the count to the place beside the Legacy deck label. Use `data-withdrawal` on the completed package slot to carry the tray and its contents away together. A `loss` starts after the preceding page has begun to clear. It is a separate object, so never turn the instructions into the cards being torn. Mark each keyboard destination with `data-briefing-step` and leave the progress of a drag with the physical control.

Keep the same booklet open across several cover marks. Only the holder gets a live scratch target. Observers follow the foil and wait for the shared result. Use `data-ink` on the status and `data-present` on the revealed mark. Count only the publicly announced risk, never the number of hidden outcomes.

On a private turn call `prepare(true)` before changing the page, including a return to the shared sheet after rejoining. When inputs arrive before the next paint, the layout retains the first measured positions and moves to the last requested state. A private turn belongs to the projection that was current when the player asked for it. Pass `frame` to a separate layout that can be restored. Replacing the projection cancels a pending private turn. A new gesture after replacement can animate immediately. Avoid an extra local timer. On accepted shared steps the campaign already does that. A deck followed by a paper or leaf turns at the measured midpoint. Only the authorized face is in the live reading. The departing face is inert, has no listeners, is hidden from accessibility and goes away on settlement. Keep motion on an untransformed wrapper and any permanent tilt on its contents. Avoid nested owners. Leave direct manipulation, card flights and on-map pieces with their existing stages.

Scene and line arrivals are active in Story and the live briefing. The debug Rejoin control and discontinuous session projections start at rest. See [observations](../playtests/motion-check.md) for the cases exercised.

### Hands and controls

Use the seat and card together for a slot. Retained cards slide into the new fan while the board stage owns arrivals, payments and trades.

```svelte
<button data-hand-card={item.id} data-motion={actor("slot", seat + "/" + item.id)}>
  <PlayingCard {stock} card={item.card} />
</button>
```

Carry the public view from before an action with its queued cues. [Undo during a queued action](../playtests/motion-check.md#a-later-action-during-a-committed-crossing) leaves earlier committed actions in motion. Resolve the sound of a crossing against its two endpoints even if a later interaction arrives during a card lift. Only an accepted `cards-revealed` cue lifts retained cards. Capture each projected slot before the command redraws the hand. Measure again at lift if another transfer preceded it. A fan may have shifted while the cards waited. Present a set together and return it to the current hand positions. Do not reconstruct a payment from a destination or from legal alternatives. Undo takes the cards back from their current lift. An absent prior City card is a contract error.

A card can head back out while it is still arriving. Pair the departing flight with the matching arrival at that seat. Use the outgoing card’s measured origin as the [landing point](../playtests/motion-check.md#one-slot-between-two-undo-commands) after the interactive button leaves. Show one waiting copy there from touchdown until the next flight takes it. Replacing the game cancels all three stages together.

For a small shared change use `{#key cityName}<span data-ink>{cityName}</span>{/key}`. Use `data-present` for a larger shared inset. The campaign opts into these starting styles only during live transitions. Private messages and previews use `data-response` and `data-preview`. Keep focused controls mounted. Key just the changed label. For a report or grade with a one-time entrance, read `quietArrival()` at component creation and suppress the entrance and its sound on restore.

A local group can own its own `data-choreography` container. Since `0dc1342`, PassportDesk watches `[color, selected, task]` and matches the open `actor("book", color + selected)` to the same key on the cover's `data-home`. Turn the actual leaf on the booklet stage. Blueprint owns token faces, current marks, route detail and the busy signal until its physical crossing completes.

The campaign's exhaustive `surfaces` mapping sends each Moment kind to the corresponding reading or resolution stage. Use `liveMotion()?.prepare(true)` before changing a private inspection even when the shared projection was restored. A panel can lift from a `data-origin` slot and use `data-return` when its opener is gone. The editor, for example, returns to the signed seat while the next holder appears. The upgrade receipt uses the visible placement preview on a local purchase and the corresponding catalog item on a peer. Refunds travel toward that catalog item.

The ledger describes implementation coverage. A row may combine several gestures. The [motion check](../playtests/motion-check.md) records specific observations and limitations. Engine coverage alone cannot establish the quality of a transition.

A kept-card payment can be the first cue of a reading. `BoardMotion.revealing` covers the accepted group through its return. Campaign waits to show the latest moment. Each queued batch retains its physical effects until its own reveal lands. [Undo during the lift](../playtests/hand-continuity-check.md#undo-while-a-kept-card-is-still-rising) starts at the current pose and follows the fan back to its live slot, even if the pointer has just left the card. A newer projection supersedes an old reading sound, even when it has no physical effects of its own. Seeking or restoring cancels both. Do not delay the command or infer a payment from an action.

Mark a hidden campaign cover with `data-motion-hidden` so an update cannot lift its contents onto the board. Mark an undecoded card wrapper with `data-pending-print` and call `prepare` when StoryArt signals readiness. Carry a waiting deck into the print area before turning it. The prior face stays inert while retry controls remain live. During a turn the projected width can be zero. Layout keeps the full face, current rotation, translation and scale separately and continues from whichever face is visible.

Use a different inspection key for each seat and card. Capture the visible face on close and hide the old print inside an inert Scrim. Its dimmer may remain for a few frames. The return copy owns the journey until it lands or is interrupted.

The receipt list includes every purchase key even while the budget is covered. An off-page receipt has a hidden marker. Measure all keys for membership and only visible nodes for geometry. A purchase or refund changes membership. Use the refund index for a known removal. Where a remote frame cannot identify which of two identical copies left, prefer the visible match. Paging, opening an editor or returning from one only changes visibility. Give a reopened editor the receipt key as its origin. In PassportDesk a shared scratch or result can arrive without a local scratch handler. Check the campaign motion state on those arrivals and explicitly prepare a private booklet choice.

GameTable presents each blueprint as one keyed sheet. The sheet retires beneath any campaign cover. Only a visible blueprint can hold the log, orders and hands on the preceding view. Keep a room’s Action token out of both the portrait and its accessible description until the crossing lands. Closing it releases that view immediately, even during a crossing.

### Door 47 and the next task

Keep `slot/entrance-47` on the same print from the blue back through the manifest and reading. The enclosing `slot/entrance-sheet` withdraws with its contents but never fades in over them. A failed scan exposes Retry. Use the disclosed room piece on later visits, with only the stickers issued so far. [Transfer measurements](../playtests/entrance-card-check.md#integrated-transfer) cover the handoff.

The objective stack tears after a half-height pull. Short and cancelled pulls settle on the same stack. Preview another on a city upgrade opens the existing city spread directly. Escape returns to the placement slip. [Built checks](../playtests/seaside.md#august-on-the-way-out) include both gestures.
