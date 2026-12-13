# Keyboard focus between orders · 2026-12-12

Partial B02, E03, E05 and V04. Used a staged November game, three people, seed 42, with no campaign progress from playtesters. Built with `bun run build` and served with `bun run start`. Checked the focused element after keyboard input.

## One screen

On `1c26c47`, open Table & Turns in full view with F8 and stage `lab-liabilities-blocks`. Confirming Disable satellite, confirming End actions with three left and pressing Begin turn each left focus on the document body. Tab after End actions entered the map.

Repeated in the built debug table and through Continue → Import a backup → One screen with a copy of the same fixture. At 1440×932 and 1728×1117 the document matched the viewport. Both routes gave the following results.

| Keyboard action | Focus after the change |
| --- | --- |
| Enter on Disable satellite, then Enter on Spend 1 action | Place checkpoint, the nearest available preceding order. Three actions remained. |
| Tab past the unavailable rows and Undo to End actions, then Enter twice | Draw first card |
| Enter four times | Draw second card, Draw threat with two left, Draw threat with one left, Begin turn |
| Enter on Begin turn | Drive or ferry for Agent 2 |
| Enter on Drive or ferry, then Escape | Atlanta, then the same Drive or ferry button |

Also canceled Disable satellite, confirmed it, then reversed it. Escape returned to the satellite row. Undo kept focus with four actions restored. Completing a drive to Atlanta kept focus on Drive or ferry.

## Interruptions and a second browser

In `lab-kit-occupations-events`, the second draw took the hand to nine and focused List discards. Confirming London returned to List discards. Confirming Madrid moved to Draw threat. With Weekend Rendezvous open, Shift+Tab from Back to card reached Washington. Escape returned to Choose on map and a second Escape returned to the Event in hand.

Hosted the staged November game at 1440×932 and joined at 1728×1117. The guest took Agent 1. While the host observed, Save now stayed focused during the satellite removal. An unsent message kept its text and focus through the guest’s end of turn. Repeated Enter presses before the host replied to End actions left a single first draw ready. After the second Threat, the guest landed on the Turn 2 label while waiting. The host took Agent 2 and began the turn. The host reached Drive or ferry while the guest stayed inside the open action log. Escape returned the guest to the log button.

These rehearsals did not force a reconnect, a story interruption or a wardrobe reward during a pending order. All six repository checks passed with 179 tests.

## Choosing a flight · E04

In the November fixture the original sheet hid Japan and named the Washington discard only after selecting a destination. The order sits along the upper edge of the map while aiming. The same cost stays visible on the list. Opening Use card previously sent keyboard focus back to the hand under the open sheet.

Checked both built routes at both sizes with no document overflow. Opened Unrecorded flight directly and through Washington → Use card. Both showed Discard Washington before any destination was picked. Selected Tokyo and Osaka on the map, checked both list targets and reached the same confirmation from the list. In live play at 1728×1117, Tab twice from List destinations reached the map and typing “tok” picked Tokyo. Escape backed out to the same order or card. Confirming Osaka from the card removed Washington, left four cards and three actions, and focused Drive or ferry.

With the Clinic Planner fixture, Unrecorded flight named Atlanta. Moved the London safehouse to Atlanta and discarded Atlanta for the extra payment. Clinic flight showed Discard 1 City card. Choosing Tokyo offered all five remaining cards without preselecting one. Reran all six checks with 179 tests passing.

## Switching an open order and waiting for the host

After review, repeated the November scenario at both laptop sizes. Switched straight from Drive or ferry to Disable satellite. Escape returned to Disable satellite. Confirming instead reached Place checkpoint. Switching from Washington → Use card or from the Atlanta map sheet to End actions reached Draw first card on confirmation. Undo retained focus. The live turn continued through both draws, both Threats and Begin turn.

Started with Swap tokens in Table & Turns. Left the tokens in place, revealed Delhi to enter the Courtyard and declined its offer. From Orders, chose Infiltrate → Access Panel and revealed Delhi again. Confirming focused Leave them in place. Repeated in the built live client at both sizes with a copy from the Courtyard.

On a joined browser I delayed outgoing WebRTC messages locally. A second satellite request produced a stale-order notice. Confirmed End actions with a 6.2-second send delay while that notice was visible. The notice expired before the reply. Another Enter left the sheet closed, the reply focused Draw first card and the observing host retained Save now. Removed the delay and closed both rehearsal tabs. All six checks passed with 179 tests.

## Flight controls during a vote and nested inspections

The first position above the viewer’s hand covered city facts and raised cards. A Share intel vote covered the flight controls. Moved the strip to the upper map margin, below the portraits. A teammate’s expanded cards come in front during inspection.

Hosted the November fixture and joined as Agent 1. With Agent 2 present, switched to the Soviet alias, proposed giving Washington to Agent 2 and opened Unrecorded flight. At 1440×932 the strip occupied y=90–136 and the vote y=672–732. At 1728×1117 they occupied y=107–163 and y=806–877. Hit testing reached List destinations, Cancel and Withdraw. Checked the raised Paris card, Osaka’s city facts, an expanded teammate hand and map selection of Tokyo and Osaka.

Opened Washington → Use card → Unrecorded flight. Opening and closing the action log returned focus to the log button with the flight still open. Switched to Madrid → Use card. Cancel returned to Madrid, while spending it returned to Drive or ferry. In Clinic Planner, narrowing Commercial flight with London and pressing Escape returned to London inside the sheet at both sizes. A second Escape returned to the Commercial flight row.

At nine cards, Discard without playing focused Confirm. Escape returned to Scramble Teams. Confirming instead focused List discards at eight cards. Discarding Border Security next focused Draw threat at seven. Checked the built debug table and imported one-screen game. All six checks passed with 179 tests.

## Switching discard cards and blueprint rooms

Checked Table & Turns and imported one-screen copies at both sizes. In the nine-card hand, switching directly from London to Madrid showed only the new confirmation. Escape focused Madrid. Confirming Madrid instead focused List discards. Switching from a Scramble Teams discard to Rome and confirming reached Draw threat. Choosing London from List discards kept Back and returned to the list.

In Two routes, switching from Greenhouse to Door 10 or from End actions to Greenhouse removed the unrelated Back step. Escape returned to Door 10 and Greenhouse respectively. Choosing Greenhouse from the Infiltrate list kept Back, which returned to the route choices. No document overflow. All six checks passed with 179 tests.

## Local perspective and interrupted choices

Integrated after `660bdca` at 1440×932 and 1728×1117. Used disposable profiles and copies of the August positions, with no input to the ongoing game.

- In full-view Table, Prologue play, four seats, seed 42, start Agent 2 in San Francisco. Drive or ferry and Tab twice to Tokyo. It reads 0 surveillance. In Training change Follow the action to Agent 1 and return. Previously Tokyo still spent Agent 2’s action on either screen. The picker now closes, focus returns to Training and the log remains at the turn start.
- On one screen, while choosing how to Coordinate, another seat played Counter-Intelligence on the Leningrad Infection. All 30 choices remained identical. Focus returned to the first choice at 1440. With no pending order at 1728 it returned to Drive or ferry. At 1440, substitute Airlift for Counter-Intelligence, pick the first operative and move them to Atlanta. This changed the destinations and correctly dismissed the stale order.
- In a separate three-person local room the active guest had chosen the host for Coordinate. They kept focus on List destinations while the host played Counter-Intelligence. The host returned to the current turn label. The guest opened the list, read Atlanta at 1 surveillance, London at 0 and Havana at 3, moved the host to Atlanta and returned to Coordinate. All three logs agreed. No document overflow.
- Entering headquarters, cancelling a departure, returning to the map with Escape and leaving by the Entrance all kept keyboard control. On Escape from the site the Blueprint control received focus. After spending the action to leave, Drive or ferry received it. The command issued once. These checks do not simulate internet packet loss.

## Changes while a choice is open

After `6911315`, repeated the checks on the built app at 1440×932 and 1728×1117. Used disposable copies and three separate profiles with a local relay.

- In Table and One screen open the August blueprint from outside. The only Blueprint button leaves the strip. Focus moves to Return to map and Escape returns to the newly mounted Blueprint. In the PEARL Access Panel decision use Return to map, then Open blueprint. Focus lands on the first available token, Entrance to Gatehouse. Escape returns to Open blueprint. No document scroll.
- Begin a three-seat January turn in Washington with one teammate present. Give the active guest Washington, the host Osaka, Airlift and Border Security, and place the third player in Atlanta. Enable checkpoints with the twelve tokens in supply. The guest opens Share intel. The host flies the third pawn to Washington. Previously the original two choices remained until cancellation. Now focus returns to Share intel. Enter lists Give to Clare, Take from Clare and Give to Nina.
- With that sheet open, the host plays Border Security. Before the change the waiting guest lost focus to the document. The actor now focuses Choose and the waiting guest focuses the turn label. A same-screen rehearsal in Table also focused Choose. In the August control the host played Counter-Intelligence on Leningrad. The guest stayed on Coordinate → Clare → List destinations throughout.

## New choices and different roles

On the integrated build after `a7ed3e0`, open Washington with Use card while alone in Washington. The host plays Airlift to bring a third person there. The old sheet offered Unrecorded flight and Place checkpoint. The change now dismisses the sheet and focuses the original card. Opening it again adds Share intel. Starting from the Atlanta keyboard map target instead returned to Atlanta as the list of possible passengers changed. In a second setup with one teammate already present, Share intel reopened with Give to Nina in addition to both exchanges with Clare. Border Security returned the waiting guest to the turn heading. A separate off-turn Counter-Intelligence removing the Leningrad Infection left the unaffected Coordinate choice and List destinations focus in place.

In PEARL Access Panel on a shared table, test Return to map and Escape, then reopen. The person choosing the swap returns to Open blueprint and re-enters on the first eligible token. The seated observer, unseated spectator and recorded playback all return to Blueprint and re-enter on Return to map. The spectator had previously inherited the active seat's focus target. Checked the active player and both observers at both 1440×932 and 1728×1117, including a replay step forward and back. The Washington card check used a 1440-wide active guest and a 1728-wide host. The map and alternate Share intel checks used the opposite assignment.

## Maps, stickers and aliases

After `a0db74c5`, used staged games in the built app at 1440×932 and 1728×1117.

- In Table & Turns and One screen, played Decryption Book from a three-person September hand with four faces owed. Previously focus stayed on the turn number and Tab went to the full log. The active viewer now reaches an eligible PEARL back on play. Enter revealed Neutral and Tab reached the next back. This isolates the handoff after obtaining the Event. The separate site rehearsal covers obtaining it from Langley. The Wrong alias rehearsal at Langley also read “Use an Allied alias to enter Langley”.
- Before the adjustment, reloading just the host during a sticker request left guests on the document body. Repeated with three local clients at Cairo on the quarantine peel, then at Paris on the Debrief 208 Bug press. The host used the larger size for Cairo and the smaller for Paris. Both guests used the other size. On return all three had the sticker focused. A guest pressed Enter to complete each step. All three returned to the same turn.
- After spending the final discretionary box in April, the tear handed keyboard control to the first available alias. Tested Enter through the tear to Dr. Carter and then Dr. Bennett in both Table & Turns and One screen. The old path dropped to the document body. This checks setup identity selection, separate from signing a new passport.
