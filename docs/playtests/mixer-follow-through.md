# What goes quiet during a turn

December 13, 2026 · Partial B08, G04, G09, V04 · build `fba3f7b1` · campaign spoilers

**The score can run out of scheduled music while the table is busy.** I reproduced the audible pause on December CIA entry with a long main-thread stall. I also heard the Paris Incident as one accent. Its separate hit is there, but the stinger starts with it. I would leave its level alone.

## Where the silence starts

I imported the two-seat `december-cia` [table fixture](../../apps/ui/src/lib/debug/table.ts), seed 42, ordinary hands, through Continue → Import a backup → One screen → Continue. I chose Drive or ferry and Atlanta. The following measurements concern the first drive, after the score had started.

- At 1440×932 without throttling I pressed Drive or ferry 160 ms after the first batch of score sources was scheduled. Seven seconds of captured output after entry (280–287 s in the short lab recording) had no run of stereo zeros longer than one frame. At 1728×1117 the 10× and 50× DevTools CPU slowdowns also had at most one consecutive zero frame in seconds 2–9 and 23–30 respectively. The 10× run opened the route picker early, then waited before selecting Atlanta.
- At 1728×1117 I set the slowdown to 150× just after Continue and removed it after opening the route picker. This is an extreme stress condition. Chrome reported main-thread tasks of 4.805 s and 4.453 s. I heard the chord die away, a gap, a new phrase, then another gap. There were three gaps. The first preceded the drive. The 70 ms scheduler callback at context time 46.101 s was the first recorded for this entry. Later callbacks at 49.701, 55.752 and 60.131 s were **6.05 and 4.38 seconds apart**. The two intervals explain the last two gaps. I did not measure the renderer in the earlier VM or reproduce a multi-second stall at ordinary speed.

  | Stereo zeros at final output, capture s | Stereo zeros on music, capture s | Next source batch scheduled, context s | First note requested for, context s |
  | --- | --- | ---: | ---: |
  | 43.052–46.095 | 43.052–46.083 | 46.112 | 46.147 |
  | 54.020–55.745 | 54.020–55.733 | 55.771 | 55.795 |
  | 59.617–60.126 | 59.675–60.114 | 60.152 | 60.175 |

  The first two columns use frame counts from the same capture. Add about 0.051 s for the context clock. The previous batch requests began at 39.051, 49.712 and 55.771 s respectively. An intervening batch at 46.112 s and the one at 49.712 s both contributed sound between the first and second gaps.
- To separate delayed scheduling from slow rendering, I repeated the smaller entry at normal CPU speed and deliberately held the page's main thread for 4.25 s just after opening Drive or ferry. The audio clock advanced from 47.20 to 51.45 s during that hold. The first two batches scheduled at 46.96 and 51.45 s. I heard the same decay and restart. There were **494 ms of consecutive stereo zeros** in the final output at 295.96–296.45 s. Both the music and output taps were silent at 296.02–296.23 s. The ordinary drive immediately before this comparison used the same build, sink, profile and nominal mix.

The [composer](../../apps/ui/src/lib/audio/composer.ts) checks every 70 ms, queues a bar when its start is less than 180 ms away and moves a missed start to 40 ms after the current audio time. A long task can outlast the queued bar and its reverb. These gaps exist before any VM monitor or SSH transport. The [earlier 434–435 s event](active-mix.md) has no simultaneous graph trace. This reproduces a sufficient cause with a similar delay, without establishing which stage failed in that recording. Ordinary rests can also sound quiet. At 72.5–72.6 s of the long run the output fell to −76 dBFS RMS and still carried a tail.

## Paris against the same music

I used the [January recipe](active-mix.md#reproducing-the-other-positions) at both sizes with the default 80/95/55/85% master, speech, score and effects. After Khartoum and Leopoldville, Draw threat gave Incident in Paris with Lagos underneath and Sleeper Cells Activate. I compared simultaneous tracks from the same take. The [hit](../../apps/ui/src/lib/audio/foley.ts) started oscillators near 95, 1310 and 1388 Hz. The score dropped to 50% of its selected gain.

| First 450 ms around the hit | Score | Effects | Stinger | Final output |
| --- | ---: | ---: | ---: | ---: |
| 1440×932 · 108.10 s | −38.4 | −31.1 | −27.2 | −27.5 |
| 1728×1117 · 133.69 s | −40.2 | −31.1 | −27.3 | −27.6 |

The effects track had a dry flip, a pause, then a rounded low knock with a short high ring. In the score alone I heard the regular brush and chords. The reed-like answer was on the stinger track. In the full mix I could follow the flip and the low start of that answer. I would not expect a listener to count the knock and the start of the phrase as separate signals. The hit exceeded the score by 7–9 dB over these windows. The simultaneous stinger was about 4 dB above the hit.

## Save, reload and listen again

I used the [May lobby recipe](briefing-score-check.md#reproduction), started May and stopped on the first card back. In Table menu I set Master, Speech, Score and Effects to **60/70/80/40%** with Home and Page Up. For each combination of laptop size and Voices on or off, I saved and left, reloaded the poster, reopened the saved briefing in One screen and checked the menu before drawing 05-01. All four restores retained all four values, the selected voice state and 1× speed.

- **Voices on.** I heard the card, a short pitched accent and “Greetings, agents.” Morris's introduction was clear at both sizes. The quieter accompaniment was much easier to follow before the greeting. In the smaller take at 170–171.5 s the voice, stinger and score measured −17.3, −39.8 and −61.4 dBFS RMS respectively. At 228.6–230.1 s in the larger take they measured −17.8, −40.5 and −61.5. The score was already fading under the voice. The overlap was sparse. The score dropped to 30% of its selected gain.
- **Voices off.** I heard the flip and a sustained, bending answer without a greeting. Both readings kept the text and Continue. Replay line remained visible and disabled. The voice channel was silent at 195–201 s on the larger screen and 247.6–253.6 s on the smaller. The stinger measured −40.4 dBFS RMS in each window. The score dropped to 50% and returned to full gain in the larger take. Enabling Voices enabled Replay line. I pressed it and heard Morris once. The stinger stayed silent at 208.3–213 and 258.2–262.9 s. The score dipped to 30% again.

### Checking the faders and an ordinary reading

The [confrontation setting](../../apps/ui/src/lib/audio/composer.ts) on 05-01 lowers the arrangement to 0.065 before the separate ducking gain. The percentages above describe that ducking gain only. I repeated the restore with a fresh profile and sampled the actual nodes. At both sizes the restored master, music, stinger and effects gains were 0.60, 0.72, 0.264 and 0.40. The voice fader read zero with Voices off and 0.70 after enabling it. With Voices off the music duck went from 0.50 to at least 0.999 before I enabled speech. Replay line brought it to 0.30 and Stop voice restored it to at least 0.999 within 3.5 s at both sizes.

On the smaller screen I compared three seconds from Draw on 05-01 at defaults and after restoring the custom mix, Voices on. Master moved from 0.80 to 0.60. The effects bus including the flip went from −46.1 to −52.6 dBFS RMS, the stinger from −31.0 to −37.5 and final output from −19.4 to −23.9. These are separate live takes with changing accompaniment.

I continued, tore the budget with Enter twice and drew 05-02. After five seconds I pressed Replay line. In the first five seconds from Replay I heard the rhythm underneath “This operation and your continued development falls to me.” Morris stayed intelligible. At 1440×932 and 1728×1117 respectively the music measured −40.3 and −40.6 dBFS RMS, the voice −20.0 in both and the final mix −24.7 in both. Neither replay had stinger or effects signal. This checks speech with the louder normal accompaniment separately from the takeover overlap.

## How I recorded it

I used the compiled Bun server on loopback and two disposable headless Chrome 159 profiles plus a third for the fader recheck, launched with `--disable-audio-output`. The game stayed unmuted. I selected the browser's silent AudioContext sink (`{ type: "none" }`) at construction and checked the running clock. This keeps the live Web Audio graph rendering without routing sound to the Mac. I used [BrowserHarness](../../scripts/interaction-harness.ts) to operate the built UI. The synthetic saves passed `violations`. Sampled screens had no document scroll.

An AudioWorklet took parallel taps from the [mixer](../../apps/ui/src/lib/audio/engine.ts) after final trim and from music after ducking, stinger, effects and speech just before master. Each tap contributed two channels in the same render quantum. For the initial runs I saved interleaved 48 kHz signed 16-bit PCM in 100 ms batches over a private loopback socket. For the fader recheck I kept the same batches in the page and read them before leaving each recording. Delayed delivery queues the worklet data. The recorder does not insert padding during a stall. I compared those samples with the 70 ms interval callbacks, buffer start times and browser long tasks. Capture seconds count recorded frames, excluding time between reloads. Context times start anew on reload and include the short interval before attachment.

All levels are stereo dBFS, using the square root of mean squared samples across both channels divided by 32768 for RMS. Compare buses with each other. Master, compressors and trim intervene before final output. Silence means zero at the recorded precision. I listened intermittently through model audio input to unnormalized 16 kHz mono excerpts. Downmixing loses spatial detail and high frequencies. This checks the browser mix up to its destination. It leaves the device path, the old VM's output, human comfort and conversation over speakers or headphones unverified.

## Fifteen minutes on the same December table

I kept a second capture running at 1728×1117, default mix, normal motion and no CPU slowdown. One continuous One screen game took me from the December CIA opening into turn eight. I drove to Atlanta and undid it, treated Washington, cleared agents in Mexico City and Bogotá, discarded for the hand limit and scratched cover. On turn five I advanced the threat marker, drew Sydney from the bottom, used Counter-Intelligence on it and intensified the remaining 34 cards. Turn six burned Dr. Bennett's alias and ended with an Outbreak in New York. On turn seven I flew to Istanbul, built a safehouse and used Forecast to put Saigon and Bombay first. Saigon triggered an Incident. I chose Clinic Planner on turn eight and repeated the Atlanta drive and Undo.

The easiest sound to anticipate was still the paired sweep and tap. I could pick it out through most of the quiet Forecast decision. The pitches and the spaces between phrases varied. The reed-like phrases at Escalation, the burn and the later Incident sounded related. I would rely on the displayed outcome to distinguish them. The scratch had a dry rattle, followed on the burn by a heavier attack and a falling phrase. I heard the two card taps clearly after the burn and again on the Forecast and Santiago draws. I would keep the quieter brush. The repeated pulse remains noticeable in a long decision, but I heard no routine card sound disappear under it in these samples.

I measured seconds 6–906 of this recording. Final output averaged −34.86 dBFS RMS, with a −12.46 dBFS sample peak. Fifteen consecutive one-minute windows ranged from −35.27 to −34.37 dBFS RMS. The quietest aligned 100 ms was −76.39 dBFS RMS. The last 19 seconds sounded especially regular. The drive at 863 s had a low roll and Undo a short tick.

To check the timing I took the music bus alone, averaged left and right, and measured the RMS of successive sample differences inside each 10 ms block. I compared the log of one plus that value with itself shifted by 0.95–1.14 s, the range around two beats. The peak Pearson correlations for the fifteen successive minutes starting at 6 s were 0.38, 0.36, 0.31, 0.34, 0.40, 0.27, 0.35, 0.34, 0.34, 0.45, 0.37, 0.37, 0.36, 0.35 and 0.40. Peak lag was 1.05 s except for minutes five and seven (1.06 s), ten (1.02 s during Escalation) and eleven (1.04 s). The last 19 seconds alone gave 0.48 at 1.05 s. This measures a recurring rhythm across the instruments. It cannot isolate the brush, measure annoyance or show a reduction from the previous build. See the [separate brush comparison](active-mix.md#comparison). This longer run covers one period at defaults without speech.

All six root checks passed, including 227 tests. The build warned about large chunks. No product, control or motion changes. The card paths, score changes and restoration behavior were those of the integrated build.
