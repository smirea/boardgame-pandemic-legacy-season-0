# December · Satellite launch

Read root AGENTS.md fully on entry, handoff and immediately after every compaction. Repeat this instruction in every assignment and handoff.

Branch `satellite-launch-feedback` from `c78581c3`. E10–11, H06, M12C. Rule W applies to each city of the matching region while its token is present. The engine supplies the effective value and the launch cue.

## Reproduction

Used the built client and a private local room. All saves and recordings were synthetic. Start from the four-player December CIA PEARL Monitoring Room fixture, seed 42. Stage the Player draw with Agent 1 inside and Agent 2 in Istanbul. Put Europe and Escalation on top in each order, set Paris to 3 surveillance and keep Istanbul at 1. Import a copy in Debug Table, resume it and draw the cards individually. Repeat with the blueprint open and on the map.

On the base build the log named Europe on the first click, before the card turned. On the second click the Control Room offered destruction immediately and the log said only that Europe launched. The affected operative had to find the rule elsewhere.

## Built checks

- At 1440×932 with normal motion and 1728×1117 with reduced motion, both card orders kept the preceding log through the flight. A Satellite left faceup alone had no effect. The Escalation print and its controls waited for settlement. The host retained focus on Advance threat marker. The connected player covering Agent 2 saw the same launch over PEARL. Escape returned from the full log to its trigger.
- On the map, typed Istanbul and Paris and pressed Enter. Istanbul showed 2 including the active Satellite. Paris stayed at 3 and identified the cap. Escape restored the selected city. In a separate action fixture Agent 2 spent one action to disable Europe from a bugged Control Center. Istanbul returned to 1. The log kept the earlier launch and the separate disable action. Drawing an already-active region produced no second launch.
- In One screen, North America and Buenos Aires brought the active hand to 8/7. Opened Forecast, played it, moved the first Threat with the right arrow and confirmed. The hand returned to 7/7, focus moved to Draw threat and the launch remained in the log.
- Queued Europe, North America and a London fourth agent without waiting. A later Incident report initially exposed both regions during the first flight. After correction the opening log remained, then only Europe was drawn, then both launch results appeared together before London. The two tokens reduced supply from five to three in the recorded engine state.
- Played synthetic recordings at both sizes. Start during the caption cleared it and End restored the settled history quietly. Document dimensions matched both viewports. All six root checks passed, including 223 tests. No tests, game rules, recordings, catalog or timeline definitions changed.

## Motion and integration handoff

Draw first and Draw second retain their existing deck, faceup slot, hand and discard paths. The two draws may still be requested in quick succession. The token travels from reserve to its region. A noninteractive caption accompanies the transfer above the map or blueprint. The stage gives it 2.2 seconds to read and fades it over 160 ms. Reduced motion shows the settled result with an immediate exit. The next batch can interrupt the caption. Restore, seek and cancellation clear it. The launch entry remains available in the action log.

BoardSurface.pendingDraw() exposes the game before the earliest unsettled Player draw when it precedes any Incident or deal report. Preserve that ordering when integrating the lead's report and focus work. GameTable keeps live hand destinations and legal commands, masks the log, cities and Satellite list, and uses the staged pile for faceup inspection. The existing order focus return covers the Escalation pause. No new controls.
