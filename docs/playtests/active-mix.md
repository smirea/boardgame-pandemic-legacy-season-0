# Brushes under active play

December 13, 2026 · Partial B08, G04, G09 and V04 · Campaign spoilers

I would keep the quieter brush. In [the earlier listening pass](audible-mix.md) a recurring sweep competed for attention during long decisions. In Story & Sound I heard a breathy swell every two beats, especially in the gaps between the higher notes. With only `brush-swish` at zero, that swell disappeared from both Prologue and December crisis. The short taps remained, but the space between them sounded bare. With the lower gain I could still follow the brushing in those gaps. It receded behind the melody when the two coincided.

## Comparison

I built three versions from `3ef862e7` and started each on 00-01 in Story & Sound. Start score, open the sound index, listen to Prologue and then select December crisis. Allow the outgoing bar to finish. Keep master, speech, score and effects at 80/95/55/85%. Compare the original, a diagnostic build with zero gain on that one drum call and the retained mix. The composer varies the performances, so these are separate takes.

| Period | Original swish gain | Retained gain | Change |
| --- | ---: | ---: | ---: |
| Prologue | 0.05075 | 0.0205 | −7.87 dB |
| December crisis | 0.06325 | 0.0255 | −7.89 dB |

These are [composer](../../apps/ui/src/lib/audio/composer.ts) gains before random variation, calculated from each period’s texture energy. The change applies wherever the arrangement uses that stroke. The brush still lands on one and three with the same timing, pitch variation, pan and room send. The other instruments, speech, effects, level controls and score transitions are unchanged.

I used the [private monitor setup](audible-mix.md#capture-and-measurements) with a new plain Debian 13 Lima guest, no mounts or audio hardware, Xvfb without TCP and Chromium 156. Both ends of the SSH forwards used loopback. PulseAudio listed only the private stereo null sink, its monitor and one Chromium input during play. I sampled the monitor at 48 kHz stereo and listened intermittently via the audio tool to unnormalized 16 kHz mono WAV excerpts. The excerpts lose spatial detail and frequencies above 8 kHz. I did not hear physical speakers, headphones or people talking over the game. The comparison was sighted. It cannot establish human fatigue over a session.

## At the table

I imported disposable synthetic backups through Continue → Import a backup → One screen → Continue. All fixture worlds passed `violations`. I used the built app on a loopback Bun server and operated visible controls with [BrowserHarness](../../scripts/interaction-harness.ts). These are staged situations, independent of the earned campaign.

- In Story at 1440×932 I could follow Coop’s “Agents, it’s time to head out” until Silence cut off his reassurance. At 1728×1117 I switched to Sealed ending from crisis. Mute cut the date and closing narration short. Seconds 91–93 of the capture were all zero. Unmute returned to the score without repeating the line.
- At 1440×932 I played continuously from the two-seat Prologue turn-one milestone, seed 42. I drove to Atlanta and back, drew Cover of Darkness and Cairo and turned two Threats. Agent 2 drove to Toronto, undid it, drew Havana and Algiers and turned two more Threats. On turn three I drove through Atlanta to Mexico City and undid the last leg. I heard a low rolling sound on the drives, a short flick on Undo and distinct card taps. The brush was still easy to pick out during sparse chords. The 100 seconds from 106 to 206 measured −35.97 dBFS RMS across both channels with no wholly silent aligned half-second. The next mute gave all zeros at 207–210. Unmute returned to music on turn three with three actions and no repeat of Undo.
- At 1728×1117 with reduced motion I started the score and used Replay line → Rejoin → Replay line → Silence about half a second apart. I heard two separate “Agents” starts. Neither ran on over the returning music. Story showed No voice and 100% music.

## Reproducing the other positions

Use seed 42 and the [table helpers](../../apps/ui/src/lib/debug/table.ts) without filling hands. The [infiltration helper](../../apps/ui/src/lib/debug/infiltration.ts) supplies the Office approach.

| Position | Preparation and action |
| --- | --- |
| January | Two seats, January turn one. Raise Paris, the first Threat, to three agents and subtract the difference from supply. End actions, confirm, draw Khartoum and Leopoldville, then draw a Threat. |
| June | Four seats, June infiltration. Import separate `coverFixture` saves with burn false and true. Select Dr. Bennett’s third or tenth mark and press Enter. |
| August | Save the world from Approach at Sabik’s HQ, hq-1 toward Office. Select Office and Spend 1 action to show Rome, Mexico City and Prague. |
| December | Two seats, original deck. Use the [exhausted deck recipe](session-sound-check.md#reproduce). In this build find the draw immediately before legacy/12-06, index **4**. Index 6 already offers the objective tear. Import and draw. |

On both laptops Clear had a short dry crackle. The burn added a heavier knock and a low, bending phrase. It was easier to hear the difference at the attack than in the trailing music. I stopped at the results on the smaller screen. On the larger one I continued both, returning with four actions after Clear and zero after the burn.

I also heard gaps while the VM was loading the table. The silent half-second at 223–223.5 covered the transition from the poster into the smaller June clear run. I cannot tell from the monitor alone whether a pause came from scheduling, loading or the guest audio path.

At both sizes the January log showed Incident in Paris. I heard the sharp flip, then a low accent with a reed-like answer several beats later. I could not separate the Incident hit from the music by ear. In August at both 1440×932 and 1728×1117 I heard a card slap followed by a bright, distinct chime as the Office crossing completed. The count dropped from four actions to three. The brush stayed audible between those two sounds.

On both original December draws I heard a low note, “December 1962” and the operation’s conclusion clearly over a lighter ringing figure. I left the larger reading during “all field teams” and heard through “the campaign” on the smaller one. This checks the opening of the live ending on a staged loss. It does not cover the rest of the evaluation, the earned histories or a shared vote.

In a separate two-seat December CIA turn at 1728×1117 I drove to Atlanta, used Undo, ended actions and drew twice. The next prompt was Draw threat · 2 left. The quicker sweep was still perceptible under the drive and the taps. I heard a dropout as the table first became interactive, including a silent half-second between seconds 434 and 435. The first Drive or ferry interaction took about four seconds in this guest. The next 23 seconds from 436 to 459 had no wholly silent aligned half-second, though I heard brief rough edges around the draws. I did not isolate the cause. Check startup and rendering load separately before treating this as seamless playback.

Sampled states had no document scroll. All six root Bun checks passed, including 225 tests. Build reported large chunks.

**Motion handoff.** No changed controls, moving objects, paths or timings. Cards still travel from deck to hand or discard, the operative crosses from Entrance to Office and foil clears in place. Interruptions continue to follow the existing conductor and mixer. Only the gain of the score stroke changed.

## Paired follow-up on de0f9431

I repeated the complementary sizes in a fresh private guest with four CPUs instead of three. Times below start at the second monitor capture. I used the same compiled application and regenerated the synthetic saves. Only Chromium fed the guest null sink.

At 1440×932 with reduced motion in Story I repeated Replay line → Rejoin → Replay line → Silence. I heard the two short “Agents” starts, the score alone, then silence on Mute. Seconds 9–11 were all zero. Unmute brought the score back without a voice. The display read No voice and 100% music.

At 1728×1117 I repeated the same Prologue route and draws through turn three. The 110 seconds from 24 to 134 measured −36.15 dBFS RMS with no wholly silent aligned half-second. There was a brief rough edge on the first drive. The Toronto drive and Undo, Threat flip and handoff stood out from the continuing rhythm. After Undo from Mexico City I used Table menu → Mute all. Seconds 135–137 were all zero. I heard the score return on Unmute without another Undo. Back to table showed turn three and three actions.

At 1440×932 I continued both June results. Clear returned with four actions. I heard a hard knock and bending phrase on the burn, then a swish on Continue and saw zero actions. I also repeated the December CIA drive, Undo and both draws. Each card made a distinct tap over the quicker brush. The prompt reached Draw threat · 2 left. No aligned half-second from 178 to 208 was all zero. I allowed the table another 5.4 seconds to settle before the first drive, so this does not resolve the earlier dropout.

Finally, in Story at 1728×1117 I selected lobby, medusa-dawn, act3-schism, upkeep and victory for about nine seconds each. I sampled four-second clips starting at 216, 226, 236, 245 and 255 seconds to leave time for a bar change. The stroke remained audible behind the higher notes in each sample, particularly between the widely spaced chords in lobby and upkeep. These were short spot checks. Sampled screens throughout this follow-up had no document scroll.

## Integrated levels

With Start score in the built Story index, the 1440×932 client selected Prologue at 92 bpm and the 1728×1117 client selected December crisis at 112 bpm. The Web Audio contexts were running. Sampled the gain feeding the brush's 0.24 panner over three bars. The six Prologue values ranged from 0.01755 to 0.02217 and the six December values from 0.02231 to 0.02665. Both match the intended level and performance variation. Stop score worked and both documents fit their viewports. This is a routing and level check alongside the listening evidence above.
