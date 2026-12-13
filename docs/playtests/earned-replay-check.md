# October from the poster through upkeep

December 13, 2026 · `6d61bdab` · D06, P08, V04 · Full spoilers

The [live October account](seaside.md#october-attempt-one-before-debrief) stops at command 242. The [earlier transport rehearsal](replay-navigation-check.md) used staged recordings. This check uses one isolated copy of the earned first attempt, including its eight remaining commands. Frame numbers start at zero. Command counts start at one.

I served the production UI build and local scans on private loopback with no relay. In two disposable Chrome profiles I used Continue → Import a backup → One screen → Continue → Save and leave. The save already pointed to October’s second attempt. Replays listed October · Attempt 1 · Complete, 18 turns, without the grade. I opened it at 1440×932 with normal motion and 1728×1117 with reduced motion.

## What the recording contains

[Recording coverage](../../scripts/recording-coverage.ts) accepted all 250 commands and compared each result with its recorded patch. The embedded checkpoint matched. Only this attempt supplies a recording for the twelve results in the save. All 251 reconstructed worlds passed the game invariants. The initial frame and each settled command in [loadReplay](../../apps/ui/src/lib/session/replay.ts) matched those worlds. Independent command replay and the final presentation world both matched the supplied save by deep comparison.

There were 37 additional stops. Setup accounts for 14, five scratch and mark pairs for ten, and the Courtyard, Access Panel and escaped target for three. The debrief accounts for nine more and the handoff after the decision for one. The last position is 287, well after the mission ends at 269.

The run visited 11 of 13 phases and generated 36 of 56 cue kinds across 117 multi-cue steps and the remaining commands. It used 15 of 27 command types, 14 of 43 actions, six of 17 Events and eight of 26 decisions. Four PEARL reveals and seven room choices were accepted. The party reached the entrance, Courtyard and Access Panel. No Undo occurred. Refund and Change alias were available but unused. The recording supplies no refusal log. The [coverage CLI](../../scripts/recording-coverage.ts) with `--json` on the isolated copy gives the per-step choices, effects, unused options and missing registry entries. These counts give no credit for those options, other attempts or live capture.

## Playback and inspection

I sampled the visible transport on animation frames and kept each change of position with its printed counter and elapsed time. I compared that sequence with the frame-to-command mapping and the command timestamps. For the first pass I clicked Play at 1× and changed speed through 2× to 4× during the opening. I left the transport running without seeking or pausing. The two runs used separate browser processes.

| Position | Reference point |
| --- | --- |
| 0 → 15 → 35 | Lobby, opening sequence from Start game, then Turn 1 after command 21. |
| 71 → 72 → 73 | Toronto surveillance waits for a scratch, shows Discard, then returns to play. All three positions carry the same 9:33 clock. |
| 201 → 204 | Courtyard reading, choice, covered mark and Clear. |
| 246 → 266 → 269 | Access Panel, escaped target, then the end of Turn 18 with five Incidents and two outbreaks. |
| 270 → 272 | Two failed objective readings precede the Failing tally. Funding goes from seven to nine. |
| 273 → 279 | Draw, printed instruction, pocket 27, delivery, filing, Unapproved Supplements and the decision. All belong to command 243. |
| 280 → 287 | The goggles decision leads to readiness and upkeep. Three counter-surveillance purchases affect Novosibirsk, Moscow and Rome in order. The third Finish upkeep returns to the October retry lobby. |

Both runs stopped on their own at 287/287, Turn 18, 2:18:36, with Replay October in the lobby and Play on the transport. Each trace contained exactly 288 successive positions from zero, with zero counter or clock mismatches. The jump from 51:30 to 2:15:24 follows the recorded break before debrief.

### The mission report can disappear during autoplay

**Open finding for D06 and V04.** At 1440×932 with normal motion the last Threat was still resolving when playback moved past 269. The first failed-objective reading appeared without the mission report. The transport visited the position. The player missed its contents.

After reaching the end, click the Mission Complete marker. The report shows five Incidents, two outbreaks and Begin debrief. Press Left to 268. The marker and its hint disappear and focus moves to Position in the game. Press Play and let the first reading settle at 270. At 1×, 4× and 8× a DOM mutation observer saw 269 without Begin debrief, then 270 and the first reading, with no intervening report. Pausing on 269 and letting the last draw finish showed the report. At 1728×1117 with reduced motion, Begin debrief appeared at 269 at all three speeds. Width and motion varied together in this comparison. The [playback timer](../../apps/ui/src/lib/campaign/Replay.svelte) advances ordinary positions after 1,500 ms divided by speed.

### Returning to a discovery

- At both sizes I paused at 270, inspected the board with Escape and opened Readings. The last available debrief was the escaped target. Escape returned focus to Readings. Field files → Intelligence → search for Courtyard gave one match on page 7 of 10. Escape cleared the query, closed the file and returned me to the same paused reading on successive presses.
- End and Right stopped at 287. Stepping back from 278 showed Filed at 277, the two assets without Filed at 276 and the observing view of pocket 27 at 275. Neither asset name appeared in visible text or ARIA labels there. The prior printed instruction at 274 explicitly names the free goggles. At 273 the deck waited for a draw with neither name present.
- Close replay focused Replays. I reopened the same recording from the folder at 0 and 1×. Next turn reached 35 and Previous turn returned to 0. At 70 I stepped through the Toronto scratch. Continue was disabled on Discard. Two steps back covered the mark and removed the scratch. Forecast showed six positions at 87 and closed on the recorded decision at 88. Clicking the middle of the slider reached 144 and 143 respectively. Keyboard End returned to 287.

## Persistence and limits

After Save and leave, I hashed the serialized rows of the two save and two replay stores with SHA-256 and counted non-readonly IndexedDB transactions. Each store held one row. All four hashes matched in each profile after continuous playback and again after the second exit. Zero write transactions, uncaught errors, rejected promises, console errors, failed HTTP resources or document overflow observed. No hang. No animation-frame sample gap above 250 ms during continuous playback. During subsequent jumps each client had five such gaps, up to about 400 ms. The document stayed at the requested size.

All six root checks passed with Bun — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (219 passed) and `build`. The position trace verifies the transport. Visual disclosure and read-only controls were sampled at the boundaries above. This does not certify every intermediate image, audio, memory use, remote play or every V04 accessibility and feedback requirement.

## Corrected autoplay

The [original skipped report and the local correction](motion-check.md#give-the-result-its-own-time) were reproduced and rechecked around 268–270. On the `24d4fe3e` build I then played the full private recording at 8×. Both the 1440×932 ordinary-motion and 1728×1117 reduced-motion transports visited all 288 positions from 0 to 287 in order. In the first, Mission Ended mounted at 70.96 s and Debrief 217 at 71.66 s. In the second they appeared at 68.59 s and 69.28 s. Both reached the October retry lobby at 2:18:36 on the recording clock with no document overflow. This trace checks positions and the actual mounted report. It does not inspect every intermediate animation.
