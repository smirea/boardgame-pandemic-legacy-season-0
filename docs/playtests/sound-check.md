# Story & Sound · December 12, 2026

Partial A08, B08, D07, G03–04 and V04. Built from `f74e135` plus this change. Used a private static build, clean Chrome profiles and temporary Web Audio probes at 1440×932 and 1728×1117. No document scroll. All six repository checks passed, including 141 logic tests.

## Archive

Of 410 references, 221 have dialogue, 188 are automatic and one is a decoy. D123 and sealed 12-02 each have two speakers. I selected every line in Story & Sound at both sizes and compared the running scene to the registry.

- **212 spoken lines** started the matching URL, with one connected voice each. All caption strings, actor IDs and expected portrait paths matched. There were 125 narrator, 49 Morris, 19 Coop and 19 Sabik clips. Coop's dated D123 memo plays off camera before the covered Sabik. Sealed 12-02 moves from Morris to Sabik.
- **11 written lines** had no voice link or replay button. Boxes 0001–0004 and 0006–0008 have cast captions. Doors 14, 19 and 24 and Legacy 11-07 use the document alone.
- **12 other recordings** played separately. Eight are cast samples. The four narrator slips for Operations 77, 78, 80 and 82 refer to D191, D224, D113 and D151 respectively. They are automatic in play. Coop's D123 sample already counts in dialogue.
- Chrome decoded all 224 distinct voice MP3s (42 min 5 s) and all 60 regions of the 70.07 s Riviera bank. Every region had nonzero RMS. No missing, empty, duplicate or stray files. Built bytes matched source and declared lengths. Designed voice IDs matched the speakers. All 223 lines matched the current generation plan. Six synthesis hashes differ solely through historical quotation marks in D101, D186, D201, D222, D234 and 05-01. Recomputing with the text at `c20a41e` matched them.

## Playback

- Played all 13 score periods, 13 stingers and 51 foley controls at both sizes. Each scheduled sources and produced signal. Started a one-screen Prologue from Home, drew 00-01, replayed, stopped speech locally, muted, restored defaults and advanced. Saved and left, then played and paused its replay. Speech is opt-in during replay. Score gain settled at 0.495 for ½× and 1×, 0.272 for 2× and 0.158 for 4× and 8×. Closing left no active sources or audio intervals.
- A first gesture unlocked sound. Changing speech speed from ½× to 2× affected the current clip. Master 51%, voices off, mute and 2× survived reload. Defaults restored 80/95/55/85% master/speech/score/effects, unmuted with voices on at 1×. Rejoining D123 restarted only its current line. Two rapid presses while holding advances yielded one delivery. Reduced motion preserved speech.
- Blocked the bank and voice URLs, then restored them and used both retries. A simulated play permission denial and an unexpected media pause each released the voice and exposed Retry voice. Previously a paused element held music at 30%. A real tab switch stopped speech and suspended the clock. The score resumed alone. Muting or suspending now stops the 70 ms scheduler and 66 ms meter. Victory followed by Incident stayed at 50% through the longer phrase. Muting for 2.7 s during Alias Burned preserved its opening 12% dip.
- In a burst of 24 Paper Slides the scheduled gain fell from 0.22 to 0.038. At 8× only two started. Six cycles of 25 replays, 50 slides, mute, resume and score restart per size ended with zero active sources, connected voices, audio intervals or output after tails settled. A separate 100-second December run scheduled 935 sources and returned to the same idle state.

## Lead follow-up

On-device Apple speech recognition covered all 224 files. **Listen to D186 first.** Recognition supplied “Zenith” and “data” in redacted gaps. Check D181 for reversed attribution, D210 for pronouns and negation, and Operations 62, 76 and 81 for dropped or changed words. Confirm by ear before regenerating. The current generator still plans jobs for all eleven silent lines, so avoid a blanket regeneration. D123 remains an adaptation. No recording or generated file changed. An additional unmuted Chrome pass at 10% master showed advancing output timestamps and nonzero post-limiter peaks for score, paper, speech and stinger. Human listening, speaker identity by ear and hour-long comfort remain unverified.

Live cue coverage remains partial. I found no live dispatch for the Morris takeover or epilogue stingers, or the confrontation score override. The 14 foley IDs without a direct live call were the briefcase knock and blast, typewriter, deck shuffle, shears, match, acid, security match and alarm, consensus vote and four UI cues. In live 00-01, Escape from the sound popover also opened board inspection. Rapid catalog traversal produced a ResizeObserver warning at D182 without blocking playback. Rejoin and held advances were local rehearsals. Peer recovery remains open.

## Lead recording and keyboard checks

I compared the six flagged recordings with their printed readings and two local Whisper transcriptions (small.en and medium.en). Together with Apple’s earlier results these exposed plausible changes to names, attribution, negation and the missing words on an encrypted note. This is speech recognition and browser playback evidence. It does not establish perceived loudness or a listener's opinion of the performances.

- Regenerated D181, D186, D210 and Operations 76 and 81 with the existing designed voices. Both local transcriptions now capture “I was set up”, “they will betray you too”, the three separate redactions, the warning to the listeners, the offer to clear them and the praise for editing the report. The printed text is unchanged. Kept Operations 62 after both readings preserved who planned the assassination and what they considered acceptable.
- All 223 lines still have the original captions. The 212 linked lines match the speaker in the recording index. The remaining eleven share one explicit written disposition in playback and generation. `./scripts/gen-voices.ts --dry-run` now selects 220 jobs including the eight actor samples, writes nothing and skips all eleven. Requests for a written-only beat fail before synthesis. The other four documentary slips remain available outside the sequence. `--manifest-only` produces the same story manifest. All 224 built MP3s agree with their byte counts.
- Current synthesis fingerprints also differ from the existing D101, D201, D222, D234 and 05-01. Transcribed all five. Found no change to story facts and kept the supplied takes.
- At both sizes in Story & Sound, jumping between all six flagged readings gave one moving audio clock with the right actor and URL each time. Box 0001, Door 14 and 11-07 stopped playback and offered no Replay line. On a copy of April's 04-02, Escape used to open the board while Sound remained up. It now closes Sound, a second Escape inspects the board, and a third returns focus to Sound.

## June errata and October grade

The [official correction on 190](../game/records/debrief/190.md#clarifications) covers both the first paragraph and the discard instruction. The first pass fixed only the discard. The generator and the reading shown to players now apply the same corrections, including on old saves. Regenerated only the narrator's line on 190. The six revised recordings include the earlier five.

Whisper medium.en transcribed the new MP3 as “active in four new cities”. In the Story index, both laptop sizes showed that line and the instruction “Move all four City cards”. The browser fetched 80,397 bytes and the meter moved. From a staged June failure in Table, Replay line fetched the same recording and Continue reached Pocket 38. An October second failure on 241 played the postgame score before grading, then defeat with the stamp and stinger at the tally. No document overflow at either size. This checked decoding, timing, output levels and words. Human listening remains open.

## Evaluation and month handoff

Lead recheck after `ea289a3` on the built Table at 1440×932 and 1728×1117. Used isolated saves and observed the running mixer, card flights, calendar motions and final marker poses while advancing the actual controls. No document overflow.

- A successful Prologue played victory once at the report. A failed one played each objective's failure stinger at its debrief, then defeat once at the report. The Prologue now says Threat discard in new histories. The earned Prologue retained its original Step 4 text through command replay.
- A January win crossed January once, held victory through tearing and five quickly advanced cards, then entered upkeep on Review the budget. A first failure left the month open. The failed retry crossed it once. The final pose held through the budget in each case. The current month now follows the disclosed result and the same eligibility rule that offers another attempt.
- October's second failure went through three objective debriefs including 241 with no epilogue. The first grade stinger and score change occurred on the report. Resuming the December Sabik path with 12-06 still facedown held defeat. A quick Draw → Continue gave exactly one epilogue stinger and kept that period on the next draw.
- Ten separate command recordings matched in the CLI. Verified 89 positions including Prologue and January at all three grades, a failed January retry, both October outcomes and a December ending. Live projection, restore and Replay agreed through the transitions. The grade was absent before the report and present from then on. None of the restores issued a second result. The larger restore sweep covered 1,107 saves and 711 recordings with only the nine deliberately damaged inputs rejected.

The sound evidence measures dispatch and mixer state. It cannot establish what someone heard on a particular speaker. The scenarios were staged and did not reveal future story in the private campaign.

### Fast advances and complete cue batches

Used January wins and losses in the built Table and Turns at both laptop sizes. Instrumented the actual mixer's dispatch methods, with normal and reduced motion. A failed debrief went through both missed objectives, the tally and a quiet card back in quick succession. Each objective got its own failure cue. The tally dispatched defeat once and one funding clink. The report stamp sounded once if the report stayed open through the start of its stamp animation. Skipping the sheet before that point skipped that sound. Advancing left the score on defeat. The successful tally dispatched victory and the funding sound. Tearing both objectives dispatched one paper rip. These observations establish dispatch, not subjective playback quality.

An isolated call to the live sequencer with a grade followed by an unknown cue threw before adding any grade to its recent lines. A single valid grade did add the expected line. The Paris draw followed immediately by Begin turn also finished its card motion and disclosed both team recalls. These probes cover interruptions without a scene replacement. A fresh load or non-adjacent replay seek still restores the requested state directly.

### Retry from the mixer

At 1440×932 and 1728×1117, blocked the Riviera recording in Story & Sound. Focused Retry sound and pressed Enter. Before the correction the document body took focus after failure and after success. Now a failed attempt keeps Retry sound focused. With the recording allowed, pressing Enter again removed the warning and put focus on Master. Both windows fit. This check covered the mixer. The story footer has its own recovery control.

## Operative voices · December 13, 2026

The voice pass at `057e6d2b` decoded all 432 Gemini recordings and exercised selection, parting, greeting, reunion, handoff, switching covers, clearing agents and burning a cover in the built UI across both laptop sizes. Compare the same line across passports at `/debug/story#operatives`. Human listening for continuity, accent strength and repetition remains open.
