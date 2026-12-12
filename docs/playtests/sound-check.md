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
