# Listening to the table

December 13, 2026 · Partial G04, B08, G09, V04 · build `dada6213` · campaign spoilers

I listened to short WAV excerpts of **Chromium’s mixed output** during a 60 min 36 s run. Speech was intelligible at normal speed in the sampled overlaps. The main fatigue risk I heard was the repeated brush-like sweep during long decisions. It kept drawing my attention in both December and training, even as the notes changed. I would leave speech and effects alone and try lowering Score first if that pulse competes with conversation.

I listened intermittently via the agent audio tool. The 16 kHz mono excerpts lose stereo separation and frequencies above 8 kHz, which may change how prominent the sweep sounds. Much of the hour was deliberate waiting on a reading or card back. I did not listen continuously, hear a physical speaker or headset, or assess a group talking over the game. Human comfort over an hour remains open.

## What I heard

- **Story & Sound, 1440×932.** Start score, then Replay line on 00-01. Coop’s first “Agents” jumped out over the soft accompaniment. I could follow the reassurance about nerves. During speech the display read 30%.
- **Story & Sound, 1728×1117.** Select December crisis, Reduced motion and Sealed ending. Sealed ending switched the requested score to epilogue. I cannot tell whether a full crisis bar played before the switch. The narrator’s date and final “It's over” came through distinctly. After the line, play Alias Burned. I heard a low, bending melodic phrase. The display moved through 12% and 50% music. After mute and unmute, Paper Rip had a sharp snap and a rattling tail. Paper Slide sounded shorter and softer.
- **May, 1440×932.** Start May and draw 05-01. A short accent under Morris’s introduction left her name clear. In Sound, focus Speech speed and use Home then End during the line. At ½× the vowels in “CMO, John Cooper” stretched conspicuously. At 2× I could follow the disagreement about protocol but had to concentrate. Restore Defaults. Replay, move to a blank tab, close it and return. The reading offered Replay line without continuing the voice. Replay again and press Continue during the greeting. It broke off cleanly. Press Enter twice on the budget. I heard a single dry rip. Draw 05-02. The next briefing came in over a stronger rhythm without the first voice trailing behind it.
- **November, 1728×1117.** Draw 11-01, advance during the request to talk and draw Operations 76. The request cut off mid-word. I heard a short gap, a musical accent and Sabik’s breath before “This? Just a memento”. Save and leave during the line. Open the four-frame recording, seek End, Step back, cycle speed to ½× and Play. I heard a distinct two-note figure. Repeat from frame three at 8×. Only a very faint chord was apparent. Neither excerpt had speech. See the [separate dispatch check](briefing-score-check.md#replay-and-interruption) for which sources fired.
- **Sealed December, 1728×1117.** Tear 74 and 75 with Enter twice each. Two separate rips preceded the card tap and Morris’s LION’S TOOTH line. Continue to D126, then draw 12-02. Press Next line mid-sentence. Morris stopped partway through “pollen” and Sabik took over without two voices speaking together. His quieter delivery was still clear. After ten minutes, replay, mute in Table menu, save and leave. Continue returned muted to Sabik. Unmute brought back music alone. Continue and wait on the next back. Around minute 31 I drew again and could pick out the Laboratory’s southeast location immediately.
- **Original December, 1440×932.** Repeat from the lobby. The first draw went straight to the MEDUSA deployment follow-up. I heard the change to the archive voice for D126. This time I let Morris finish 12-02. Music filled the pause until Next line, then Morris continued with Cooper’s whereabouts. No second speaker intruded.
- **Story & Sound again, 1440×932.** Around minute 32, after leaving original December, I restarted the score on 00-01. Silence during a replay cut the voice while the beat continued. Rejoin during another replay also left the music alone. Both returned to No voice and 100% music.
- **Training, 1440×932.** Start a new one-screen Prologue and draw 00-01. Around minute 46 I replayed Coop and advanced during his reassurance. The cut was abrupt but immediate. Draw the instructions and leave them up through the hour. I heard the same recurring sweep and lighter ringing notes near the end. Continue, then Save and leave.

## Scope

I split the live scenarios between the two sizes as listed above. I toggled reduced motion only in Story. I checked mute across restore and left non-default gains and Voices off untested across that boundary.

This samples one-screen briefings, paper handling, three accents (Alias Burned, Morris’s takeover and Sabik’s reveal) and a short replay. The debug ending covers narration and the epilogue score only. The [catalog check](sound-check.md) covers a wider range of cues by signal. I did not listen to every period or effect, active turns, infiltration, box or door handling, scratches, escalation, incidents or outbreaks. Shared advances, group choices and both earned endings remain outside this pass.

## Capture and measurements

Follow the [Linux guest approach](remote-room-check.md) with a disposable Debian 13 ARM64 Lima VM in plain mode, no shared mounts and no sound hardware. Use the compiled Bun server with a temporary preload binding it to loopback in production mode. Forward that port into guest loopback and Chromium’s debugging port back to host loopback over SSH. In the guest use a fresh Chromium 156 profile under Xvfb at 1920×1300 with TCP listening disabled. Keep audio enabled and run PulseAudio as the guest user before launching Chromium.

```sh
pulseaudio -n --daemonize=yes --exit-idle-time=-1 -L module-native-protocol-unix -L 'module-null-sink sink_name=private rate=48000 channels=2'
pactl list short sinks
pactl list short sources
pactl list short sink-inputs
```

Verify only the private sink and its monitor exist and only the app browser feeds it during playback. Stream `parec -d private.monitor --raw --rate=48000 --channels=2 --format=s16le --latency-msec=30` over SSH to a private scratch file. I used [BrowserHarness](../../scripts/interaction-harness.ts) to reconnect, resize and operate the built UI. Sampled screens showed no document scroll. Use the [two-seat seed 42 lobby recipe](briefing-score-check.md#reproduction) and import fresh backups through Continue. Decline for original December and accept for sealed. All staged lobbies passed violations. Defaults were 80/95/55/85% master, speech, score and effects.

I took short mono 16 kHz WAV excerpts with FFmpeg without normalizing. Measurements below use the original stereo PCM. Times are seconds from monitor start. The full capture had 174,541,360 frames, sample peak −5.99 dBFS and RMS −32.03 dBFS by FFmpeg astats. Sample peak cannot rule out distortion earlier in the mix.

| Sample | Result |
| --- | --- |
| 60–65 debug mute, 122–125 hidden, 913–923 mute through restore, 3623–3626 poster | Every sample zero |
| November replay at 201–205 and 210–214 | −36.14 and −72.02 dBFS RMS respectively. Different musical positions, so this is not a gain ratio. |
| December score at 300–900 and 960–1800 | 24 one-minute windows from −35.44 to −35.14 dBFS RMS |
| Prologue score at 1980–2700 and 2820–3600 | 25 one-minute windows from −36.68 to −36.43 dBFS RMS |

For each minute take the square root of the mean squared sample across both channels, divide by 32768 and take 20 times the base-10 logarithm. No aligned half-second block in those 49 minutes was entirely zero. This checks sustained output and drift. It cannot exclude short glitches or measure fatigue.

All six root checks passed with 223 tests and a build chunk-size warning. I stopped the capture, tunnel and server and removed the guest, synthetic saves, profile and audio scratch. No earned history, network room, hardware output or microphone was used. The live December samples cover staged openings. The ending excerpt came from Story.
