# Briefcase rehearsal · December 12, 2026

Controlled checks for G08, G05–07, B04–09, C10, D06 and V02–04 on `623e8c0`, based on `6a3c4d1`. These are isolated January scenarios. No campaign saves or recordings from players were used.

## Box & Dossiers

The built `/debug/box` page mounts the same choice as Lobby and Budget. The four cases start at January’s first postgame evaluation with three seats and seed 42. The engine processes Continue. The scarce cases then set the remaining surveillance in the rehearsal copy. Replay restages the evaluation. Save & restore round-trips the current engine save and remounts the decision.

| Action | Observation |
| --- | --- |
| Compare 8 + 2 with 9 + 2 | Both ended at funding 10. The first went to budget 3 without a case. The second offered open, blow up or ignore on the painted photograph and slip. |
| Mark an answer, change it with the arrow keys, press Escape and restore before confirming | The check cleared. The case stayed sealed. Read only disabled the answers. No destination or reward appeared on the choice. |
| Confirm opening during evaluation or revisit after setting aside in upkeep | The three-person budget went to 9. Saving and restoring the credited budget left it at 9. |
| Set aside, finish upgrades for all, revisit in lobby and open | The lobby held the bonus. Simulating the next attempt showed budget 9. A separate engine run through two attempts showed 9 then 3, with the pending flag cleared. |
| Destroy with two targets, place in Havana, save and restore | Only Paris remained, with five stickers available. Placing there ended the prompt. With no targets the engine proceeded directly to upkeep. |
| Ignore with two targets, finish upgrades, restore in the lobby, destroy and start the next attempt | Six placements were held until setup. Havana and Paris were offered. After both placements, setup advanced to opening threats. |

## Table & Turns

In a separate incognito tab I imported copies of the ignored case from the rehearsal into the built `/debug/table` backup control. I checked both Budget and Lobby full-screen at 1440×932 and 1728×1117 with no document scroll. The compact photograph fitted the receipt and lobby footer. The two return buttons were replaced by a single entry to the same decision. Its two legal answers require a separate confirmation. Pointer, arrows, Space, Tab, Enter and Escape worked.

- In Budget I opened the case over the finish confirmation, marked destruction, clicked the photograph and pressed Escape. Focus returned to Revisit briefcase and the finish confirmation stayed open. A second Escape canceled finishing. I also left a city selection intact and reached Inspect board from the case.
- I confirmed opening by keyboard, peeled pocket 19, put away the contents and continued the reading. The receipt showed 9 remaining and no return control.
- In Lobby I left the case in reserve, reopened it, confirmed destruction by keyboard, handled pocket 24 and continued. Replay January offered placements. I confirmed Havana, Paris, Cairo, Warsaw, Moscow and Kiev. The log recorded the reductions and setup proceeded to the first threat.

All six root commands passed, including 141 logic tests and a typecheck with no warnings. Vite reported its large-chunk warning. No tests were added or changed.

## Lead handoff

The initial decision was exercised on the Box desk. Campaign stage integration, shared vote and withdrawal, seat changes, presentation, sound, reduced motion, replay seeking and live multiplayer recovery remain with the lead. The component sends the current option command and clears the local mark. The shared vote strip owns acknowledged choices. On the built table the subsequent placement prompt offered cities without showing the remaining count. The engine exposes it on the pending placement. This belongs to the table orders surface.

## Safety recheck after Neon review

Neon requested changes at `ee53725`. I reproduced both findings in the built app. Clicking the photograph left the initial destruction confirmation active after Escape. A click over the dimmed Confirm finish button at 1440×932 finished upkeep and sent the table to the lobby with three points unspent.

I changed the initial decision to handle Escape at the document and gave the return popover its own full-viewport dismissal surface. The first click outside now dismisses the case and restores the trigger. Other table controls, including Inspect board, take a separate click after dismissal. Keyboard focus can still leave the popover without a modal trap.

After rebuilding, I verified that Escape on the photograph at 1440×932 and on the desk at 1728×1117 cleared the draft and refocused its radio. At both sizes I clicked over Confirm finish in Budget and Replay January in Lobby. Each click closed only the case, kept the underlying phase and restored focus to Revisit briefcase. Budget still showed three unspent points and its finish prompt. Tab out reached Review. Reopening and deliberately confirming destruction by keyboard in Lobby reached sealed pocket 24. All six root checks passed again, with 141 tests and no typecheck warnings.

Gemini 4 Neon XHigh independently reviewed the safety changes at `072159b` in the full diff from `6a3c4d1`. It approved both fixes with no remaining findings in scope.

## Integrated rehearsal · 8042c0d

The Box workbench and the table use the same torn insert. At 1440×932 I dragged the printed card apart and saw one completion. At 1728×1117 I armed, cancelled and repeated by keyboard. Escape first dismissed the armed gesture. Both targets showed the cash and opals from the reading with the six-unit instruction. The campaign button remained sealed until the vote passed.

I used three separate browser identities connected to the local server. Clare chose to open the case, Nina set it aside, Martin saw both proposals, and nothing opened. Nina withdrew. Agreement on open let a different seat peel 19 and another put it away and continue. Three seats received 9 including 6 from the briefcase. Martin spent 1 in Paris. The second agreement on finishing left 8 unspent and the receipt intact. The third presented the award for destruction. An export before the gesture resumed there at a fresh three-seat table. Two people tearing at once reached the same world and five accepted commands as the original single drag. The earlier replay stops at the pending tear. Both completed copies include one destruction and reach the lobby.

The second group chose destruction and handled 24. I proposed Havana on the map, then the group confirmed Paris as the only remaining option. Six became five and the prompt ended with no target left. The recording contained the choice and exactly two placements. Initially, inspecting the map at the first following reading showed the old mark. I restored the same backup after correcting the projection. Both the Paris inspection and the log now showed the change, both cities had zero surveillance, and no future page was visible. With no targets from the start the insert explained why and the budget stayed at 3.

In the built table I reopened 19 from upgrades and from the lobby, and 24 from the lobby. The deferred two-city case interrupted setup before the retry. Havana then Paris left the correct log and allowed board setup. Separately I resumed all 116 presentation positions across 18 controlled outcomes, using normal, two and zero targets, both choices, and the three points of decision. No world invariant failed. The following budget never repeated the bonus. All six checks passed. These are controlled situations, separate from the ongoing blind campaign.
