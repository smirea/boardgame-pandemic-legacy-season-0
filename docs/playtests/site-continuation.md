# Continuing through PEARL and Langley · December 12, 2026

Full spoilers. H01, H04, E05 and partial V04. This continues [site readiness](site-readiness.md) and the [keyboard checks](order-focus-check.md#maps-stickers-and-aliases) from base `4fc6a136`. All starts were independent synthetic four-seat games, seed 42. No earned progress.

## Reproduction

Built with `bun run build` and served with `bun run start`. Used the worktree server on 127.0.0.1 port 27241 in isolated Chrome profiles. An initial comparison used the main checkout’s port 14241 by mistake. I closed that browser and repeated verification on 27241. No shared room was opened or joined.

Use the [infiltration fixtures](../../apps/ui/src/lib/debug/infiltration.ts), check `violations`, then save the world with `saveCampaign(world, null, createRecording(toSave(world)))`. In Table & Turns use Backup → Resume and F8. In the built campaign use Continue → Import a backup → One screen. Both documents matched 1440×932 and 1728×1117. The Infiltration index scrolled internally.

## What the Entrance says

Open Blueprints, choose one site, read the Entrance, Escape, then choose the other. The printed affiliation rule remains above the refusal. The following sentences precede the separate current city and alias sentence. Checked both widths in One screen and the first two positions in Table at 1440 and 1728 respectively.

| Start | PEARL Compound | Langley |
| --- | --- | --- |
| Wrong alias at Langley, Neutral in Washington | Must be in Novosibirsk to enter PEARL Compound. | Use an Allied alias to enter Langley. |
| Wrong alias at PEARL with november-sabik, Allied in Novosibirsk | Use a Soviet alias to enter PEARL Compound. | Must be in Washington to enter Langley. |
| Deal at Langley, Allied in Washington | Must be in Novosibirsk to enter PEARL Compound. | Enter · 1 action |

Single-site Wrong alias in the index and One screen still required a Soviet alias. The active seat, Agent 2 and an unseated spectator saw the same public entry reasons in `viewFor`. All concealed token symbols were null. Only the owner received the 19 reveal choices at sealed setup.

## Keyboard and motion

- **Monitoring Room.** Approach via p-e10 in December and add 7 to the open doors. In Table and One screen at both sizes, use Orders → Infiltrate, Tab from Door 3 to Monitoring Room, Enter, then Enter on Spend 1 action to reveal Istanbul. During normal motion the portrait travelled from Records Room to Monitoring Room. At 1440 its left edge was at x=405.6 in transit and x=322.7 at its destination. The busy sheet had zero selectable backs and Orders still had four actions. After landing, focus moved from the retiring Infiltrate row to Entrance–2 token 1, unpressed and enabled, with 15 eligible and two due. Reduced motion in One screen reached the same back at both sizes even when the crossing finished before the order sheet closed.
- **Interruptions.** At 1440 two quick Enters turned only #6. Tab and Enter turned #5. Three actions and seven cards remained. Moving focus to Open full action log during a separate crossing kept it there. In One screen at both widths, reloading after #6 restored one due and 14 eligible without replaying the crossing. A fresh load left browser focus on the document. Escape and Open blueprint went to token 2. Enter finished the choice.
- **Sealed setup.** Start november-offer, accept Sabik’s offer and save at the last reading of that transition with `presentTransition` and `saveCampaign`. At both sizes in Table and One screen, Enter on Continue after sealed-11-03 reached Entrance–2 token 1 with no pawn, 19 eligible, four due and no Langley sheet. In One screen, Enter followed by three Tab/Enter pairs handed control to Draw card. In Table at 1728, switch the staged perspective to Agent 2 before Continue. Focus stayed on Setup, the order waited for Agent 1 and no tokens were selectable.
- **Decryption Book.** In both clients at both sizes, Visit → Langley Briefing Room → Choose → Decryption Book. Confirm the offer and each scratch. Mark 5 was clear and mark 6 required a discard. Discard Baghdad. The new Event entered the seven-card hand. Open it and press Play Event. The sheet changed from Langley to PEARL with focus on the first eligible back, 3–4. Turn four consecutive backs with Enter and Tab. Langley returned with Infiltrate focused, six cards and all four actions.
- **Armory.** Approach via lg-2. Add Spy Camera and AUTH-424 to the Allied page with Infrared Goggles. In Table and One screen at both sizes, inspect the room, reveal Rome and Shanghai and spend one action. The label read Allied Assets 3/3 before and after the crossing. The printed rule stayed available. No choice appeared, three actions remained and focus stayed on the room. In the Infiltration index, Visit still offered Free Asset and Exhausted said No Assets left.

## Live objective completions

Each row started from Mission in One screen at **both sizes**. Choose Complete mission, pick the named cards, spend one action and advance the reading. The log recorded each completion. All five starts returned to three actions. These are the player-facing counterparts to the earlier [command checks](site-readiness.md#objectives-and-retirement).

| Start and room | City cards discarded | Observed result |
| --- | --- | --- |
| september-pearl · Records Room | Santiago, Atlanta, São Paulo | 182 returned Agent 3 to Novosibirsk with four cards. Focus reached End actions. |
| october-play · Medical Ward | Khartoum, Cairo, Kiev | 180 returned Agent 2 to Novosibirsk with four cards. Choose route → List destinations → Algiers → Cairo → Confirm placed the checkpoint and focused Drive or ferry. |
| november-cia · Manufacturing Facility | Algiers, Bombay, Leopoldville, Toronto | 102 left Agent 1 in Manufacturing with three cards. Gave one token each to Agents 1 and 2 at 1440 and Agents 3 and 4 at 1728. |
| november-sabik · Manufacturing Facility | Rome, Shanghai, Sydney, Moscow | 102 left Agent 1 in Manufacturing with three cards. Gave one token each to Agents 3 and 4. Both branches returned to Use action token. |
| november-sabik · Cold Storage | Rome, Shanghai, Sydney | 226 left Agent 1 in Cold Storage with four cards. The room read Completed and focus reached End actions. |

## Usage and limits

The two missing keyboard handoffs now need zero extra map controls. Previously Return to map and Open blueprint recovered token focus. No actions, card costs, commands, animation bindings or save fields were added. The optional entry reasons added 124 bytes to the JSON player view in Washington with Neutral, 122 in Novosibirsk with Allied and 75 in Washington with Allied. Single-site and sealed setup views added zero bytes. Measured by serializing each projection with and without that field, before transport compression.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (193 passed) and `bun run build` (chunk-size warning). No tests changed. These checks sampled motion and focus. They did not measure frame rate, simulate a network reconnect, assess audio quality, replay an earned campaign or verify every combination of Assets and aliases.

## Entering from the room, passage or hand

The first keyboard pass above used Orders. The same route from the room itself or Istanbul left focus on the old control. The old control was still connected. Its return took priority even with fifteen eligible token backs on the plan.

I repeated the December p-e10 setup with the four-seat fixture, seed 42. Use Approach from the Records Room. For a revisit include 7 among opened doors, then choose the Monitoring Room or its connecting token. For the card path inspect Istanbul and use the card. Press Enter on Spend 1 action. Without door 7 already open, continue from the Area 7 reading too.

- In Table & Turns and One screen at both sizes, the first Entrance–2 back received focus after the move. During the first opening, Continue kept focus on the reading until dismissal. Both the printed corridor and hand paths reached that same first back after the crossing. Moving focus to Open full action log while the pawn moved kept it there.
- I tried a second Enter without moving focus. The first token still read #6 and the other was still face down with 14 eligible. Tab and Enter then revealed #5 and finished the choice. I tried that sequence at both sizes with ordinary motion in Table and reduced motion in One screen. A first correction had moved focus again after each flip. That could spend both choices on repeated input.
- For shared play, import the revisit with Martin in the first seat and Clare hosting from the second. Martin used Istanbul as a 1440 guest. Only Martin received the token handoff, with the same Enter, Enter, Tab and Enter result. The host and unseated observer remained on their own surfaces. No document overflow at either width. Reusing the existing back and movement meant no new input or animation. Local browser clients only.
- Reopening at sealed-11-03 before Continue still sent the active player to the first back with 19 eligible and no pawn inside. I also repeated the log diversion at both sizes after the final change.

## Settled choices during a pause

December 13, after `3ca3ce64`. A submitted choice must leave the room immediately. Its payment, reward, door contents and branch effects wait for their own steps. Before this change Inspect board during a Courtyard or Briefing Room scratch still described the room as Choose. After the Bombay safehouse decision Atlanta had already gone but Orders offered another Threat during the scratch.

- On built Table, inspected scratches after accepting Courtyard, Director’s Office and Langley Briefing Room with no mitigation available. Confirmed the choice badge had gone and the turn was paused. Inspected a Bombay safehouse removal before scratching in Paris, the November offer and a December decision. The offer was in the log at the next reading. Neither the case answer nor its contents appeared as another decision.
- Reconstructed the earlier Escalation discard convention on isolated copies of the two October spreads. The Escalation was already in discard, with no pending discard frame. Both copies passed the engine invariants. At D241 (1440×932) and D172 (1728×1117) the panel showed Turn paused and retained the relevant log. No repeat player draw. This is a compatibility rehearsal, not a run of an older app.
- In One screen at 1440×932 confirmed the Courtyard payment with Enter and inspected during the scratch. At 1728×1117 removed Atlanta and did the same. Reopened the accepted offer and the Langley scratch at the two widths. No old badge, extra prompt or document overflow.
- Compared all 96 interrupted positions against replay for the three rooms, both offers, both original December answers, the removal and both irreversible case decisions. No stale decision, early room reward or state violation. Replayed the 14 archived attempts through the October result (2,798 commands, 3,484 positions) with no violations. No earned saves changed. No live peer or acoustic check in this pass.

All six checks passed with 222 tests. The old November save test now checks that a filed branch answer is no longer pending. No control or cue added. The existing order paper carries the pause, and the room stays in place while its choice badge clears.
