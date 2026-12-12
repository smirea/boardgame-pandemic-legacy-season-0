# Spent credentials and fitting control

December 12, 2026 · `289254b` on `8dc6fe0` · Partial B02, F02, F04, E06, D02, C10 and V04.

I used an isolated Chrome profile and the repository interaction harness. All fixtures start from a copy of December CIA, seed 42. No saved campaign or connected room was used.

## Passports

Before the change I used Tracking Device, took Delhi as Alex Novak, changed to Allied and opened Neutral. Both usage marks vanished. Passing control while fitting and reclaiming it reopened the fitting room. Burning the alias during fitting left it on display.

I repeated both occupation cases in the built Passports workbench at 1440×932 and 1728×1117. Replay resets the four-seat fixture. Reopen desk retains the turn.

- In Aluminum Salesperson, use Tracking Device and take Delhi. In First Assistant, use Tracking Device and draw Moscow. Each active page showed two “Used this turn” marks. Switch to Allied and browse back to the original booklet. Both marks remained while Allied stayed active. Changing back preserved both. Undoing both changes and the occupation action cleared only the job mark. The free peek remained spent.
- While fitting, Pass control closed the room, removed Change outfit and focused the selected booklet. Reclaim control restored the button without reopening the room. Escape closed the desk in one press. Read only also dismissed the fitting. Turning it off required a fresh click to enter.
- Burn active alias during a fitting returned to the permanently burned page with focus on its booklet and no Change outfit button. At 1440 I opened a surviving Allied booklet, dismissed the Fedora preview with Escape and used the next Escape to return to Change outfit. I reopened the fitting, chose Fedora and found it on Inspect outfit. At 1728 I fitted a Beret to the surviving Allied booklet and saw it on inspection.
- In Scratch I selected green Allied mark one, pressed Escape to disarm, then Enter twice. Only one mark was revealed. No fitting was available during the scratch.

## Table & Turns

I used Backup and Resume with two-seat copies. Both started in Washington. Black started Neutral with Tracking Device. Green started Soviet with Tracking Device and Moscow and Pyongyang moved from the Player deck to the discard pile. The copies passed engine violations checks.

At 1440 I took Tokyo with Collect intel. At 1728 I drew Moscow with Recover intel. In each case I used Tracking Device first, switched to Allied, then returned. I also loaded each already-switched case at the other size. Both the Change alias choices and confirmation put “Used this turn” beside the occupation and again beside the device. Unused alternatives stayed unmarked. The return spent one action. Undo returned to Allied with two actions and both uses recorded. A second Undo returned to the original affiliation with three actions.

I played through the intervening seat. The previous seat's page no longer showed this turn's marks. On turn three the original operative had four actions, no recorded uses and both abilities available again. At 1440 I fitted a Beret to Elena. At 1728 I fitted a Fedora to Alex. Escape dismissed the preview, then the fitting, then the desk. Focus returned to Change outfit and then to the operative. The table kept the same active alias and both usage marks.

All six repository checks passed, including 148 logic tests. A preview without the scan API failed to load a threat print. I reran the table from the built app served with the API. Both laptop sizes had zero outer scroll. The control and read-only switches exercise the production Booklets component with local fixture inputs. They do not prove a network handoff or a full campaign path.

## Lead follow-up

Undoing either occupation immediately after a Tracking Device peek restored four actions and left the device spent, as expected. It also reopened Known threats and focused it, despite there being no new peek. Escape returned to play. In `GameTable.svelte`, the latest log check accepts a sequence moving backwards as a new peek. This is outside the passport assignment.

## Neon review follow-up · December 12

Neon independently confirmed the gameplay and fitting cases on `c998648` and found one focus loss on the desk. I reproduced it at both sizes. After Escape returned to Change outfit, passing control or burning that alias removed the focused button and left focus on the document body.

With the correction, I repeated both operations on Alex at 1440×932 and Elena at 1728×1117 in the built Passports workbench. Focus moved to the selected booklet, including after its burn. Reclaiming control left focus on the booklet. Passing control while Inspect outfit had focus left it there. Passing control inside the fitting room still returned to the booklet, then one Escape closed the desk. At 1440 I also disarmed the first scratch with Escape and revealed it once with two Enter presses. No document scroll or browser errors appeared. All six checks passed again, including 148 tests.
