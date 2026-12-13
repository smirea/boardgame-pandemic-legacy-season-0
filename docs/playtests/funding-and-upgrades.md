# Event funding and upgrade points

December 13 · M01–03, H05, H07, B04, B09, T03 · Opening campaign spoilers

Built on `6fa2e255` with the report and picker changes. Ran `bun run build` and `bun run start` on a temporary local port with isolated Chrome contexts, standard animation and tutorials on. The other five root checks passed too, including 262 tests.

## Rehearsal

Used separate synthetic two-seat saves from seed 42 at `january-play` and `february-play`. Staged `over` with one failed and one completed objective, evaluation pending, funding 6 and two city cards moved from Threat discard into Game End. In February used `exposeCity` for Algiers and gave Alexandria Montgomery the Tracking Device and Spy Camera from stock. Exported with `toSave`. This skips mission play and objective debriefs. Neither save came from the earned campaign.

- In Table & Turns, imported January at 1440×932 and February at 1728×1117. Begin debrief stamped Adequate. Both reports showed Event funding · 6 + 1 = 7 and the next month. The game would return two cards to the Threat discard and, in February, keep one Infection card in reserve. Continued through the objective tear to the budget. Both receipts showed 2 upgrade points. Shop Owner cost 3 and was unavailable. Authorization Code 424 showed eligible passports.
- In One screen, imported through Continue with the sizes reversed. Selecting Event funding explained one Event per funding point. At 1440, previewed Authorization Code 424 on Alexandria’s passport beside both existing assets, placed it and saw one point left. Refund restored two. Finished upgrades in both games and reached the February and March lobbies respectively.
- For the limits, ran January with both objectives complete at funding 1 and February with one failed at funding 10. Saw 1 − 1 = 0 · minimum 1 and 10 + 1 = 11 · capped at 10. Used the same debug and One screen sizes as above, stopping on the reports.
- Hosted two local rooms from the original synthetic imports. January host at 1440, February host at 1728, guests at the other size. Morgan claimed the first seat and approved Kit for the second. Both voted to debrief. Both saw the same funding and cleanup. Kit advanced the report and tore the objectives. Both confirmed entry to upgrades. At 1440 the picker fit Christopher James (Morgan), Alexandria Montgomery, occupation, cover, one free slot and both asset names above the vote strip. Kit placed Authorization Code 424 in each room. Morgan selected Visa and saw the new asset next to two free slots on Dr. Carter in January. The full February page was no longer eligible. Morgan voted to finish, Kit saw 1 of 2 and cast the deciding vote. Both clients reached the next lobby in each room.

Sampled document dimensions matched both viewports throughout these checks. The January New Events spread repeats Events in the individual card links. That spread belongs to Briefing and was unchanged.

## Motion handoff

The existing MissionReport and Budget rows in the [motion inventory](../design/motion.md) still apply. The evaluation stamp lands on the report, then the budget sheets enter after the shared handoff. The recipient button still opens its booklet. Placement moves from preview to receipt and refund removes the entry. Existing restore handling suppresses the stamp and sheet entrances. No controls, anchors or transitions changed. Ran the sequences to rest and sampled the stamp during its entrance. No frame-by-frame video, interruption, reconnect, Prologue, December or later dense catalog rehearsal in this pass.

## Review follow-up

Neon found that the Prologue tally still presents the pre-cleanup board and that extreme names plus two assets could put a pager arrow under the vote strip. Rebuilt and repeated all six checks successfully, including 262 tests. Used fresh local profiles and normal animation.

- Staged Prologue with both objectives complete and two cards in Game End. In Table & Turns at 1728 and One screen at both sizes, Begin debrief showed “The game will return 2 cards from Game End to the Threat discard.” Inspect board still showed Game End · 2.
- Used January upkeep with three seats, October passports, all stock, 15 points and two existing assets per alias. This deliberately repeats assets for layout stress. Used 28-character seat and 36-character alias names made of W strings and numeric suffixes. Alternated spent Suitcase Full of Money and deceased Army Doctor in San Francisco with deceased Field Medic in Johannesburg and Politician in Leopoldville. The asset line now spans the recipient button under the portrait and text. The picker uses closer spacing and keeps the same page sizes and keys.
- Opened Cobbler in Table & Turns at 1440, then all three pages in One screen and a two-person room at both sizes. In the room both people had 24-character wide names and the host covered the third seat. At 1440×932 the lowest sheet and pager edges were 827 and 814 pixels, with votes starting at 838. At 1728×1117 they were 992 and 976, with votes starting at 1005. Hit testing three pixels above the bottom of each recipient and arrow returned the right control on every page in One screen and the room. Document dimensions matched each viewport. Both room clients used Previous to return to page two, opened the green Neutral booklet and pressed Escape. Focus returned to that recipient on both clients.
