# December funding and the reserved briefcase

December 13 · H05, H07, H08, M12C and M12S · controlled copies from `d505f86e`. No earned saves. The [funding limit](../game/records/rulebook.md), [award](../game/records/tile/5e0070.md) and both [original](../game/records/legacy/12-06.md) and [sealed](../game/records/legacy/sealed-12-06.md) pauses determine the order. The first overflow still opens 14. Door 19 grants six units for Spend Budget. Both pauses skip that step. Keep the discovery and let the unused award expire during cleanup.

## Reproduction and result

Start with two seats and seed 42 on each December milestone. On copies remove the earlier 14 and 19 openings and readings, mark the case unopened, set funding to nine and move the Khartoum Infection card from Threat discard to Game End. Stage Player deck exhaustion with the three objectives active. Both copies passed the game invariants. On the original build the report promised future games and the delivery announced the absence of upgrades before the pause. Opening the case left a pending bonus in both finished worlds.

Ran the built Table & Turns first, then Continue → Import a backup → One screen. Chrome used 1440×932 for CIA and 1728×1117 with reduced motion for Sabik. No document overflow in either direction.

- Begin debrief and advance the three failures. Both reports showed 9 → 10 and “Set aside 1 Infection card.” Reload returned to Continue on the same report.
- Open pocket 14, put away the case, read its instructions, choose Open and confirm. Peel 19. The cash and opals travelled from the pocket to the delivery sheet marked “Set aside” with six units. Reload restored the opened pocket at rest with Put away focused. Filing led to the printed award, then the Legacy draw. The first instruction to skip spending came from 12-06.
- Both reached End of campaign. Save and leave → Replays → End showed 28/28 and −690 on CIA, −680 on Sabik. No budget or retry. The changed labels use the existing report and parcel motion. No new controls, timers or transitions.

## Shared room

Used fresh browser identities on those two displays in a password-protected room. The peer advanced the sealed failures. Both saw the same report. The peer proposed opening, the host agreed and the peer peeled 19. Rejoining restored the same cash and opals with Put away focused. The host filed and advanced to 12-06. Separately, both opened a reserved case from the CIA December lobby, saw the same delivery and returned to Start December with no second offer.

In two-seat January upkeep after ignoring 14, the host confirmed Finish with two remaining. The peer proposed Open. The host agreed, peeled 19 and filed it. Both saw eight remaining, including six from the case, and 0 of 2 agreed. The peer confirmed Finish and both saw 1 of 2. The host confirmed, the peer tore the award with two Enters and both reached Replay January. The live room collects ballots before dispatch. The separate logic check starts with an already dispatched Finish in a saved world and checks both opening and destruction.

## Engine and replay

On both branches, eight plus two reached ten with 14 still closed. Nine and ten plus two capped at ten and offered the case. Opening left 19 in history, no upkeep and no pending award at finish. Starting instead from a December lobby with 14 reserved, opening set the pending flag and advancing through the month cleared it. All eight finishes passed invariants.

Captured five pre-change recordings before editing. Compared command replay to stored frames and ran the playtest recording inspector on each old and new sequence. Both immediate December openings, a carried award, and both reserved-case choices after a partial Finish matched exactly, including the old Step 4 note. Repeated without optional phase metadata. Old playback keeps its recorded approvals and award. Live play uses the corrected rules. Existing finished saves stay untouched.

The objective tear and the separate card-flight caption belong to the lead's integration pass. The staged checks did not cover a continuous campaign or judge audio.

## Review correction

Neon XHigh found that the three briefcase parcels share an illustration kind. Reproduced the premature “Set aside” on 14 at both sizes. Restricted that destination to the budget parcel. Reopened 14 in the built debug table and One screen on each display. The case arrived at Table with Put away focused. Chose both outcomes across the two displays. Cash and opals showed Set aside. Surveillance equipment showed Table and the six stickers showed Board. In a separate January play fixture with the resolved campaign from Door 24, Open box → Pocket 24 showed the same Table and Board destinations with Return to box focused, no placement note and zero document overflow on both displays.

## Retiring the last objectives

On the integrated build after `d9ad9029` I reproduced a spoiler in each branch. The first FAILING grade immediately asked the table to destroy all three objectives. This disclosed the exception to a normal retry even before Pocket 14. Both sets of December instructions settle that question at 12-06.

I used staged failures on the two decks in built Table and One screen at 1440×932 and 1728×1117. At funding 9 with 14 unopened the tally led straight to the sealed pocket. In One screen I opened 14, set the case aside, drew and read the closing instruction, pressed Continue, armed the tear with Enter and pressed Enter again. All three objectives left together. The next draw was ready and focused. I repeated the closing steps after restoring at 12-06 on the Door 19 path and checked the direct path from a three-person tally without the pause. In a local room on the ordinary deck the 1728 host continued from 12-06, the 1440 guest completed the tear, and the 1440 observer saw the same stack and then Waiting for draw. Neither width scrolled.

I compared all 104 saved presentation positions with playback across two original and two new Door 19 recordings. Their final worlds matched command replay. All four had exactly one objective tear. Old recordings kept it immediately after the tally, new recordings after 12-06 and before drawing 12-07. The existing logic check for the unspent award now saves at the interruption and verifies this order. These are controlled finishes. The campaign's earned December games remain separate.

### The calendar waits for the instruction

At `32dfadfa` I set the first objective complete on separate two-seat seed 42 copies of December before resolving the end of play. Both first failures showed the completed objective without carry-over and skipped the repeat line. The calendar used the engine's eventual decision. I also found that a pre-evaluation save with an instruction to retire objectives during Legacy passed validation.

After integrating [the funding calculation](funding-limit.md), I used the [printed Step 1 rule](../game/rules/rulebook.md#L1147-L1153) for the report and the month mark until the table finishes the instruction on 12-06. In built Debug Table and One screen, CIA at 1440×932 and Sabik at 1728×1117, a 1/3 failing grade now showed the carry-over, standing order to repeat December and 9 + 2 = 11 capped at 10. Inspecting the board from the report showed eleven crosses and a blank December. Continue in Table offered sealed Pocket 14. In One screen I resumed each Door 24 path with one sticker left, chose New York, confirmed and drew the next card. Both copies of 12-06 explained the exception. Continue reached the three-objective tear. Board inspection now showed twelve crosses. The first Enter armed the tear, the second left the next draw focused. On direct endings with funding 6, both tallies showed 6 + 2 = 8 and the same repeat and carry-over, then 12-06 and one tear before 12-07. No document overflow.

I replayed the two historical and two current Door 19 sequences, plus one Door 24 sequence including six placements and one direct 1/3 failure on each branch. All 26 recorded commands produced their stored final worlds. All 188 saved positions matched the corresponding playback world and moment after restore. The visible calendar rule agreed with the disclosed readings throughout, including during the six choices. Historical recordings retained the original early tear and their cursor positions. On all six new paths, the tear followed the closing instruction. The engine test for the CIA Door 19 path now checks both boundaries and rejects premature retirement. A scratch check rejected 21 invalid marker values or placements, including an early but correctly spelled marker. I used controlled saves, without a connected peer in this pass.

I also loaded copies of the earned October reports in One screen. The first showed 7 + 2 = 9 and standing orders for a repeat. The second showed 9 + 2 = 11 capped at 10 and November. It kept the single completed objective without a carry-over and led to destruction. The active save stayed on the November result.
