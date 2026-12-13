# Who speaks, and when · December 12, 2026

**Campaign spoilers.** G01–03, G09 and the reading portion of V01 at `ef5aaa6`. I checked [007](../design/directives/007-rebuild.md), [001](../design/directives/001-riviera.md) and the [story map](../design/campaign.md) against the archive, built clients and staged commands. The [print](print-check.md) and [sound](sound-check.md) checks cover scans, earlier playback and transcription. No earned history or human listening here.

## Findings for the lead

- **Original [12-02](../game/records/legacy/12-02.md) gives away its reverse.** Find 12-02 in Story & Sound or resume the original December start at index 4. With the genome briefing and Show back visible, Morris’s full caption already says Cooper is alive and held by Sabik. One `legacy-12-02.mp3` starts. Show back is local and Continue can bypass it. Both room clients saw the spoiler before either turned the card. The information belongs to this card, but the reverse loses its reveal. [Sealed 12-02](../game/records/legacy/sealed-12-02.md) correctly separates its speakers.
- **[D100](../game/records/debrief/100.md#clarifications) gives incompatible counts.** On August’s first timeout, resume CONTINUE at index 0. Both sizes say to create four Infection cards and discard three City cards. The command discarded Novosibirsk, Pyongyang, Baghdad and Shanghai. The narrator covers the discovery, leaving the wrong count in print. At the same September stop [D178](../game/records/debrief/178.md#clarifications) retains the superseded “where the trial was NOT disrupted” condition. All three cities failed together, so the distinction did not change the result. [Player copy](../../packages/game/src/content/pack.ts) corrects D190 and D206 only.
- **[D123](../game/records/debrief/123.md) narrows the location.** The dated paper says Siberia and mentions a possible summer 1962 extraction. The second, simultaneous text under Coop names the Novosibirsk sector and omits that possibility. This is the adapted `coop-d123` take. The city is already known from training, but the memo does not specify it. Keep this distinction when judging the reading by ear.

## Reading ledger

Compared the [parsed archive](../game/parsed.json) to the pack by Legacy ID, Operations and debrief number, box and pocket code, and PEARL door number. All 150 + 40 + 153 + 8 + 43 + 14 matched on source text. Two engine entries bring the [index](../../apps/ui/src/routes/debug/story/readings.ts) to 410 distinct IDs. Joined each to its [disposition](../../apps/ui/src/lib/story/dispositions.ts), [line](../../apps/ui/src/lib/story/reading.ts) and [reading moments](../../apps/ui/src/lib/session/presentation.ts). All 221 story IDs resolve, all 188 automatic IDs return no actor, and D157 has no moment. Its debug button is disabled and asking for its line throws. The index sheet and Operations instructions and end card are outside that count.

Numbers like 04-19 mean Legacy. S means the sealed deck, O Operations, D debrief and B a zero-padded box. Ranges within a month include both ends.

| Automatic IDs | Destination or handling |
| --- | --- |
| 00-03–04, 01-03–04, 02-03–04, 03-02–03, 04-19–20, 05-03–05, 06-03–05, 07-02–04, 08-02–04, 09-03–05, 10-02–04, 11-04–06, 12-03–05, S11-06, S12-04–05 | 37 objectives. S11-03–04 and S12-03 also give objectives with dialogue. |
| 02-06–08, 04-16–18, 06-09–12, 08-05–08, 09-06–08 and 04-04–15 | Infection stock at intensities 0, 0, 1, 2, 3 and twelve Symptoms. Six quantity slips use the first IDs. The other 23 cards get no separate advance. |
| 01-06, 02-09, 03-08, 04-21, 05-08, 06-13, 07-06, 09-12 | Instructions, pockets and conditional debriefs precede Event pool additions 01-07–10, 02-10, 03-09, 04-22–23, 05-09, 06-14, 07-07, 09-13 respectively. |
| 00-02, 02-02, 02-05, 06-08, 03-06, 06-07, 08-09, 08-11, 09-10–11, S11-07 | Draw objectives, open L/35, issue two batches of blanks, score three assessments, open 20/21/26 with conditional D212, add Relapse only for Chronic Infection or destroy it unread, open 28. |
| end-of-part-1, end-of-legacy-deck, sealed-end-of-legacy-deck | Separate warnings after June and the respective final evaluations. |
| O50–59, 66–69, 83–89, 70–75, 77/78/80/82 | Restrictions, retry objectives, paired sites and Intelligence slips from D191/224/113/151. O70–71 and 72–73 form the sites directed by 06-04 and 08-03 without separate readings. S11-06 draws O74 and 75. |
| B5, doors A/C/F/G/H/J/L/O/S/T/U, 35–37/39, 12/13/15/17/18/20/22/23/25/27/28, 11/16/21/26 | Replacement deck, manual, references, assets and liabilities respectively. The seven written boxes supply the other 16 rule inserts. |
| Doors 29/40, 30/38/42/43/44/46, 41, 47 and PEARL 1–14 | Board rules, reserve stickers, Records overlay and entrance. 47 opens area 1. Areas 8/10/11 each pair two rooms. B3 exposes only loose inserts. Area 8 changes only Records after 41. |
| campaign/intro, prologue-end | Initial history and training tally. Two consecutive training attempts drew 00-01–05 only once. Both closed with D166, D150 and a tally in place of another modal. |

## Cast and dispatch

Both built Dialogue lists matched all 223 [manifest](../../apps/ui/src/lib/story/storyManifest.generated.ts) rows by ID, zero-based line, actor, pose, URL or written status and whitespace-normalized caption. The following groups partition the lines. D123 and S12-02 each occur twice, in speaker order given below.

| Actor and pose | IDs |
| --- | --- |
| Coop commanding | 00-01, 01-02, 02-01, 03-01, 04-01–02, D163 |
| Coop warm | 00-05, 01-01, 01-05, 03-04–05, 03-07, D143/207/228, B1/7 |
| Coop grim | 04-03, D227, D123 line 0 off camera |
| Morris stern | 05-01–02, 06-01, 08-01, 09-01, 10-01, 11-03, 12-02, S11-01, S12-02 line 0, D108/110/121/127/153/177/189/220/221, B3/4 |
| Morris clinical | 05-06–07, 06-02, 06-06, 07-01, 07-05, 08-10, 09-02, 12-01, S11-02, S12-01, D109/116/122/133/135/197/199/209/212/213, B2/6/8 |
| Morris impressed | 09-09, 10-05–06, 11-02, D120/140/154/200/231 |
| Sabik shadowed | D210, D223, O81, D123 line 1, 11-01 |
| Sabik bitter | O76, D242, S11-03–05, D119/138/179 |
| Sabik intense | D139, S12-02 line 1, S12-03, D130/181/184 |
| Archive Tape, no body | Remaining D100–252 except D157, O60–65/79, 12-06–08 on both decks, original 11-07 and doors 14/19/24 |

B1–4/6–8 have written cast captions. Original 11-07 and doors 14/19/24 show the documents alone. These eleven have no voice. D119/130/138/179/223 and O81 are messages, 11-01 a folded note. The 212 spoken lines use their reference with a hyphen replacing the slash under `/voices/`, except D123 line 0 and S12-02 line 0 (`legacy-sealed-12-02-morris`). The other files are eight showcase samples and four automatic O77/78/80/82 slips. All 224 MP3s matched source bytes, declared lengths and designed speakers, had distinct file hashes and decoded with nonzero samples in Chrome. This establishes asset and routing evidence only.

After folding case and removing non-alphanumerics, 201 captions occur verbatim within their projected reading. Reviewed the other 22 against print. They cover 00-05’s combined notes, 05-01 around the budget instruction, both faces of 11-03 and original 12-02, written 11-07 and door 19, both decks’ three closing summaries, S12-02 line 1, O76/79, D107, both D123 lines and D181/182/184/223. S11-01 voices the CIA update on the reverse. Its replacement instructions are on Show front. D186 retains three redactions in the caption.

[Reading cues](../../apps/ui/src/lib/session/cueSequencer.svelte.ts) use paper slide except knock/clasp/blast on 14/19/24 and stingers on 05-01, O76 and either 12-06. [Live music](../../apps/ui/src/lib/game/Campaign.svelte) takes confrontation from 05-01, 11-01, O76 and D105/123/138/139/144/158/164/180–184, epilogue from both 12-06–08 and D236–240/243–252. Other hints belong to debug. D155’s victory hint alone cannot grade the mission.

## Reproduce the shared readings

Ran all six root checks successfully, including 179 tests. Served the built Bun server on an isolated loopback port. Used the repository BrowserHarness with disposable output-muted Chrome profiles, local ICE candidates only and password-protected rooms. Story & Sound preceded Table & Turns and poster import. The documents fit 1440×932 and 1728×1117 without scrolling.

1. Use `createSeatedCampaign(2, 42)`, p1 BEGIN_JANUARY and `advanceThroughMonth` with each Sabik choice through finished. For commands adding readings, compare each first moment with its reading-modal cue, project p2 history with `disclosedWorld` and `viewFor`, then save and resume at every position. Decline gave 1,838 commands, 248 readings and 699 positions. Accept gave 1,787, 252 and 715. All restored the same moment. No entry entered history before its last line or sheet finished. The runs emitted 260 distinct IDs. They ended D252 → 249 and D250 → 251 respectively, both D240. See the [other outcomes](ending-check.md#command-matrix).
2. Save November START_GAME at index 1. Continue from the covered note, then draw O76. Both sizes first showed the bitter face there. Decline goes through D139 to original 11-07 and destruction of unopened B5. Accept goes through D242 and B5 to retirement of the old deck. Morris’s sealed update precedes Sabik explaining his deception. Neither history drew the other deck’s December briefing.
3. Import December START_GAME at index 8 on acceptance via Continue → Import a backup → Host online. Assign p1 and p2 to the two fresh profiles in the staged copy. Join from the larger client. On Morris, replay both, Mute all on host, set guest Speech speed to 0.5× with Home, then unmute and replay host. Guest Stop voice and Replay line left the host clock running. Host speech finished while guest speech continued. Both waited on Next line without protective custody in the text or accessible labels.
4. Guest Next line brought Sabik to both. Reloading the guest restored that face silently. Replay line started only Sabik at 0.5×. Hold guest Continue down, advance on host and release on guest. Both waited at a single card back. Concurrent draws reached S12-03 once. On decline repeat at index 4. Turning the host’s card left the guest on the front with the same revealing caption.
5. For D123 take the first August action phase, move black to the Secret Annex in Leningrad under Soviet cover, reveal adjacent tokens and transfer Manila from the deck. Complete with Lima, Delhi and Manila. Import the resulting reading at 0. Both saw the June 1961 memorandum without the visitor. Simultaneous Next line showed one covered visitor. Reloading the host restored him silently while guest speech continued. Host replayed his line. Alternating readers drew O64 then O65 before the ballot. For D100 and D178 use unmodified first timeouts from the August lobby instead.

The name PEARL can already be earned on **June D206** and August D151 independently of D123. D182’s September record describes the skin change without showing the face. The checks above do not establish how a listener perceived a line, every alternate path in the UI, or either ending from earned play.

## Separating the briefing faces

After `e556344` I opened a pre-change, three-seat December opening at its original 12-02 in two isolated copies, 1440×932 and 1728×1117. Before the correction the front offered Show back while Morris already disclosed Cooper’s fate. With the correction, the original front held only the genome and balloon mission, with one request for its own recording. Next line turned the card and requested a second recording, starting with the news about Cooper. Both accessibility trees contained the genome and withheld Cooper until the turn. The sealed branch still hands the second line to Sabik. There was no document scroll.

I advanced three-seat, seed 42 rehearsal campaigns to each December branch. Verified 233 positions against the corresponding card or handling step on reload, in replay and after a second save, across unversioned and v2–8 positions. The 97 original and 136 sealed positions include different retirement orders. V8 splits the original briefing, retaining the front at an old in-progress reading and the following draw if it was already finished. The wire version is 8. The CLI verified both starts and the earlier original recording. The separate import sweep reopened 1,988 backups and 13 standalone recordings.

Older D100 and D178 backups opened at both sizes. August now directs four City discards. September exposes every trial city. The archive stays intact. Story & Sound now keeps the cancellation memo in Siberia, including the possible summer extraction. Next line changes to Sabik before the PEARL disclosure. Both windows fetched the new 195,021-byte Coop recording. Whisper small.en and medium.en both returned “he might not make it” for the final take. The first take had been ambiguous. Transcriptions of the two December tracks put the reverse disclosure only in the second one. These are machine checks.

All 221 beats resolved. The updated index has 224 lines, 213 with speech and eleven intentional written treatments. The 225 recording files include separate cast examples. No human listening assessment here.
