# Handling a recorded game

December 13, 2026 · `300aecce` · D06 G05–08 H06–07 V04 · Campaign spoilers

I found no lost cards, repeated awards or lingering reveals in these seven staged recordings. The lobby recording starts with the case already ignored. Playback shows the result of opening it through pocket 19. It does not reenact the earlier vote or open a decision dialog.

## Reproducing the library

I ran the built app with `bun run start` in disposable Chrome on the worktree port. In Box & Dossiers I used Quarantine Cairo in full view, confirmed the tear, advanced to Peel sticker and pressed Enter after a short click. The counter showed one completion and Cairo showed Exposure removed. I also selected Ignored · lobby. I used a separate synthetic campaign for the recordings.

Start [three seats, seed 42](../../packages/game/src/scenarios.ts), begin January and use `advanceThroughMonth` with Sabik accepted. Retain the worlds on either side of the commands below. For the alternate branches resume from the indicated world with `createGameSession`. Use [createRecording and recordGameStep](../../packages/game/src/record.ts) for each excerpt. I used distinct IDs and started them one minute apart in the order below, beginning at Unix millisecond 1780000000000. Commands were a second apart. All seven starts and ends passed `violations`. Re-executing the 13 commands with `replayRecording` produced the same worlds as the final [playback frames](../../apps/ui/src/lib/session/replay.ts).

1. **Ledger** — At the first February loss choose Ignore at the briefcase decision. Record p1 buying counter-surveillance in Havana then Mexico City, refunding index 0 and buying Havana again. Finish upkeep as p1, p2 and p3.
2. **Case** — From that retry lobby record p1’s `RESOLVE_DOOR_14` with `open`.
3. **Entrance** — Record September’s first `START_GAME` on the original run.
4. **Trials** — Record the first February loss’s `CONTINUE`, stopping before the decision.
5. **Deck** — Record acceptance of the November offer.
6. **Crush** — Decline the same offer on a copy. Advance through the attempt and retain the `CONTINUE` that destroys 0005.
7. **Lagos** — On the original run take the first February retry actions phase. Stage Neutral 1 and 2 in Lagos, skipping travel and assembly. Record p2’s offered `acquire:feb-1a:lagos`.

I put all seven in `pendingReplays` on a copy of the Ledger lobby save. Use Continue → Import a backup → One screen → Continue → Save and leave → Replays. The first page listed Lagos through Entrance in reverse time order. Next showed February · Briefcase and the seven-second February · Attempt 1 · Complete. Frame zero is the initial state.

## What moved

I used Play, Pause, Step forward and the position slider at 1728×1117 with ordinary motion and 1440×932 with reduced motion. I also interrupted the entrance at 1440 with ordinary motion. Document width and height matched the viewport at the sampled stops. Coordinates below are rounded CSS pixels at 1728, measured from the left or top of the viewport.

| Recording | Playback witness |
| --- | --- |
| Case · 0–5 | Revisit briefcase was inert at 0. Play paused at sealed pocket 19 at 1. Cash and opals appeared at 2 with +6 held for the next budget, then Filed at 3 and the reading at 4. The final lobby had no Revisit. Seeking to 0 restored it without the reward. |
| Entrance · 7–12 | Lid, tray, pull tab and sealed 0003 preceded the manifest. At 11 the Rule R parcel moved from x=479 through 795 to 907. The dossier went to Table, 21 security tokens to Supply and R to Field manual, page 12. Filed appeared at 12. At 2× with reduced motion I paused on 11 and stepped to the same three filed rows. |
| Entrance · 15–18 | The sealed accessible name at 15 identified only 47. The front stayed concealed at x=432 and 593, then showed at 903 and settled at 914. Delivery named Novosibirsk, 17 showed Filed and 18 gave the Soviet alias condition. Seeking back during the turn to 7 or 10 removed the face and address. Interrupting unpacking with 10 → 11 → 17 → 9 left only the pull tab. |
| Trials · 14–17 | The Lagos sticker moved from x=1207 through 688 to 609 and gave way to the filed Infection card. Cairo followed separately. With reduced motion the loose sticker disappeared by the next settled view. All 22 hand card keys stayed in order. |
| Lagos · 2–6 | The named Infection card went from intact to Destroyed at 3. The sticker at 4 moved from the map at x=775 through 1066 to the backing at 1204. Frame 5 said Exposure removed. At 6 the log recorded quarantine and Debrief 175. All nine hand keys matched, including Agent 2’s New York, Madrid and A Holdover from the War. Seeking to 2 during removal restored the card with no loose sticker. |
| Deck and Crush | On acceptance, 5 showed 16 sealed cards filed to Legacy deck. At 7 → 8 the unread deck split, with the right half widening from 307 to 456 pixels as it turned. On refusal, 11 → 12 compressed the unopened box, moving its top from y=364 to 483. No sealed contents appeared in the crush. |
| Ledger · 0–7 | Remaining went 3 → 2 → 1 → 2 → 1. At 2 → 3 Mexico City moved from y=438 to 386 as Havana left. At 4 Havana returned below Mexico City. Interrupting the refund with seeks to 4 then 1 left only Havana and two points. Inspect board at 3 kept the hand keys and Escape returned to the same receipt. Refund and Finish were inert. End reached the retry lobby. |

## Isolation and limits

I compared SHA-256 digests of each IndexedDB store’s serialized rows before stepping, after rapid seeks and after closing playback and reloading. Both replay stores kept the same seven IDs and contents. The save and its summary also matched. This comparison starts after import, which assigns new library IDs. Reopening the older February entry still gave the two-city ledger.

These are independent excerpts, including two incompatible November outcomes. They cover local playback and selected interruptions. I did not exercise remote votes, sound, every possible destination or a full earned campaign. The six project checks passed, including 207 tests.
