# Room outcomes · December 13, 2026

Full spoilers. H04, E12, G07 and V04. Built from `3ca3ce64`. These independent rehearsals extend [site readiness](site-readiness.md). They do not establish campaign reachability.

Served the built UI and scans on private loopback. Used fresh Chrome contexts, four synthetic seats and seed 42. Import each [fixture](../../apps/ui/src/lib/debug/infiltration.ts) world with `toSave` and a fresh `createRecording` in `record`. First used Table & Turns → Backup → Resume for the Loading Dock decline at 1440. Then used Continue → Import a backup → One screen for every row. Small and large below identify the first One screen runs at 1440×932 with ordinary motion and 1728×1117 with reduced motion. Used keyboard activation, including Enter on confirmations and Escape to inspect. Sampled document width and height matched both viewports.

On recheck, repeated all 14 outcomes in Table first, then One screen. For each small row used Table at 1440 with reduced motion, then One screen at 1728 with reduced motion. For each large row used Table at 1728 with ordinary motion, then One screen at 1440 with ordinary motion. June started small and August large. For failures repeated the reserve readings from the saved cursors. Both One screen sizes reached the Operations draws on success. The same outcomes held across these runs.

## Visit → Choose

In Table, Skip Loading Dock → Confirm returned focus to Infiltrate with four actions and seven cards. In One screen each confirmation also returned there. Each saved recording has one room choice with `skip: true`. Only the pending decision left the stack. Both the game and campaign objects matched their imports, including the hands, passports and supplies.

| Room | Declined offer and result |
| --- | --- |
| Loading Dock · small | Passed Los Angeles, Washington and New York. All three stayed on the trial. No Debrief 105. |
| Control Room · large | Kept Istanbul and Warsaw. The Europe Satellite remained in play. |
| Langley Briefing Room · small | No scratch and no Event. The room label read “−2 cover · Event”. No re-entry. |
| Armory · large | Decline → Confirm left the assets unassigned and available. |

## Exposure and burns

- **HQ Security · small.** Approach Security via hq-2 from Entrance. Reveal Delhi for keypad 4 and spend one action. Confirm Elena Morozova’s Soviet mark 1, then Liability → Continue. Choose and confirm Tracked in Europe. The log named the liability, Delhi stayed in hand and three actions remained. Visit alone starts after the scratch.
- **Safehouse Front Room · large.** Visit, end all four actions and confirm. Sasha Lind’s Neutral mark 1 gave Discard. Continue returned to Mexico City with the discard still due. List discards → Lima → Confirm left six cards and focused Draw first card.
- **PEARL Barracks · small.** End actions from Visit. Viktor Orlov’s Soviet mark 1 was clear. Continue returned to Novosibirsk with all seven cards and Draw first card focused. Both logs recorded Get Out and one cover loss before drawing.

Use Burn and accept the offer. Select the indicated circle, confirm the scratch, read the burn and press Continue. Each log explicitly reported forfeiture. Agent 1 was in Washington, Burned, at 0/7 with zero actions and zero tokens. End actions had focus. The saves had no passport or site occupancy and required a temporary alias. Only the seven original hand cards were appended to each discard.

| Offer | What the burn prevented |
| --- | --- |
| Courtyard · large | Soviet 8 prevented both Action tokens. |
| Director’s Office · small | Selected Leningrad and Prague. Soviet 8 left the original 18 discards intact beneath the seven. |
| Briefing Room · large | Allied 10 burned on the first of two scratches for Decryption Book. No second scratch or Event. |

## Pawn return and site retirement

Used Mission → Complete mission → Spend 1 action. Inspected both successes at both sizes. On the printed return instruction, Escape showed Agent 2 still occupying the room. After Continue, inspected again at the face-down Operations deck **before drawing**. The map offered Blueprint again. Opening it showed the same security and an empty room with the visit tick. The site stayed available. The city strip alone cannot prove return, since it already names the host city inside the site.

**Reported to the lead.** Both clients showed a contradictory board at this point on 104 and 123. The pawn had returned but Orders still showed four actions, the hand still included all three paid cards at 7/7, the mission looked active and the log ended at room entry. The entrance had a yellow arrow and advertised “Enter · 1 action” even though the room control was marked `aria-disabled` during inspection. The visit tick proves only that the pawn left a visited room. Check payment and completion separately after the reading.

- **[104](../game/records/debrief/104.md).** Discard Manila, Lagos and Bangkok from Basement. The first page already includes the Mexico City instruction. At both sizes, continued past the inspection to draw the freight bill. The log showed 104 then 79, with three actions and four cards.
- **[123](../game/records/debrief/123.md).** Discard Bombay, Delhi and Manila from Secret Annex. At both sizes inspected during Cooper’s memo before the instruction, then again on Sabik’s line with the Leningrad instruction. The pawn stayed in the Annex through both. Drew 64 and 65 separately after the return. File one report opened with four cards in hand. Stopped before filing.

For the opposite outcome, move all but one Player card from the back of each Mission deck to discard with `removePlayerDeckCard`. End actions → End mission → Begin debrief. Get Out already vacated the room. Reimport copies of these saves with the presentation cursor at [183](../game/records/debrief/183.md) (June, index 25, small) or [142](../game/records/debrief/142.md) (August, index 9, large). During each reserve instruction the blueprint still opened with a visit tick and no occupant. Return to briefing → Continue → Escape showed no blueprint at 111 or 215 respectively. The tick records a visit even on failure.

Ran `./scripts/recording-coverage.ts` separately on 14 One screen saves from browser storage. All 20 commands verified against their end saves, including one recording per success and the two timeout sources. This checks command playback. The reading positions above were inspected in the UI. No peer, audio, frame-rate or earned-save claim. All six root checks passed, including 222 tests.
