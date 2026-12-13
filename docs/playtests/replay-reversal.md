# Rewinding with Decks open

December 13, 2026 · D06 G05 G06 B05–07 V04 · Campaign spoilers

Built with Bun and served with `bun run start` on the worktree port. Used private browser profiles with synthetic recordings only. Checked 1440×932 and 1728×1117 in ordinary and reduced motion.

## The outgoing inspection

On `f26cb269` I opened Decks at August 0/1, stepped forward into Intensify and pressed Step back during the return. The restored frame showed two campaign roots, two tables and two viewport-wide canvases with the old dialog still mounted. A slider jump to zero also produced two of each before settling to one. The inspection's global Svelte outro held the outgoing keyed branch.

[Replay](../../apps/ui/src/lib/campaign/Replay.svelte) now mounts the campaign inside the keyed screen and unmounts it without an outro on replacement. The transport, session and shared assets stay in place. No new control or motion path. An adjacent forward step still carries the discard to the Threat deck. A jump drops the old inspection and any flight, then restores the requested piles at rest. Escape by itself keeps the ordinary dismissal.

- On both sizes and motion settings, Step back and slider input returned to 47/34. Mutation observations showed a single campaign, table and full-width canvas across the replacements. At 1440 ordinary I caught a flight around 110 ms after stepping. Both that card and its old campaign were disconnected by the first animation frame after reversal. Home on the slider left focus on the range with no flight.
- Enter and repeated Left/Right on Step forward alternated 0 and 1 with focus retained. Escape from Decks returned focus to Decks. In Chrome the observed window keydown registrations stayed at six on August and dropped to one on Home with zero canvases. These counts cover registrations observed since opening the lab. They do not measure GPU memory or private listener sets.
- In One screen I imported the August starting world, pressed Enter on Intensify, opened Decks and dismissed it with Escape. All four runs reached 47/58 with one Player discard and zero Threat discards. No document overflow in the sampled table or replay states.

## Reversing a press

In Box & Dossiers use Box 0007 last, restore the tray and use Enter to unseal it and press the stickers. I saw Filed and one completion. In Replays I jumped to the frame before each delivery, stepped twice and pressed Step back, including during unpacking and pressing. Every restored delivery had a fresh sheet, visible heading and all parcel rows visible. The old sheet was disconnected. The original 0006 run also restored all seven rows and eight loose copies after filing settled. No Delivery or GameBox change.

| Opening | Recording | Delivery frame | Visible rows | Loose sticker copies |
| --- | --- | ---: | ---: | ---: |
| Pocket 35 | February start | 10 | 1 | 4 |
| Box 0007 | April transmission report | 5 | 6 | 4 |
| Box 0004 | May start | 9 | 9 | 4 |
| Box 0006 | June start | 8 | 7 | 8 |
| Pocket 36 | June Continue | 38 | 1 | 4 |
| Pocket 37 | July Continue | 13 | 1 | 4 |
| Pocket 39 | November acceptance | 20 | 1 | 4 |

At 8× Play from April frame 4 I saw delivery at 5 and the later reading at 8 in both motion modes. Ordinary playback reached 10/10 and returned to Play.

## Reproduction

Use [three seats, seed 42](../../packages/game/src/scenarios.ts), BEGIN_JANUARY and advanceThroughMonth with Sabik accepted. Record each indicated command separately with createRecording and recordGameStep, retaining the first occurrence of each opening. For August take the first Intensify decision, p2 with 34 Threats and 24 discards. Put the eight recordings in pendingReplays on a fresh seated lobby. Import via Continue → Import a backup → One screen → Continue → Save and leave → Replays. For the live control use the August recording's initial save separately.

All six project checks passed including 223 tests. These excerpts cover local playback and the staged One screen turn. No earned campaign or connected room was used.

## Integrated replay

After `1df1f713` I opened Decks on the [August handover](pile-observer-check.md#passing-the-turn-with-a-folder-open) and stepped forward, back and forward in quick succession. Each observed DOM mutation batch had one campaign, one table base and one full-width canvas. At 1440 the first flight disappeared with the old inspection and the forward step started a new flight. At 1728 with reduced motion the index reached the same 1/1 without a lingering inspection. Both retained focus on Step forward.

I then used the April recording at position 4/10 and reversed to 5 while pressing the stickers in Box 0007. At 1440 reduced and 1728 ordinary, six parcels, four sticker copies and the heading were visible again. The viewport matched the document at each size. This was an isolated synthetic copy in One screen and Replay.
