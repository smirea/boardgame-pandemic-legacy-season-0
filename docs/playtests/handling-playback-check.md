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

I used Play, Pause, Step forward and the position slider at 1728×1117 with ordinary motion and 1440×932 with reduced motion. After review I repeated the transitions below with both motion settings at both sizes. Document width and height matched the viewport at the sampled stops. Coordinates below are rounded CSS pixels at 1728, measured from the left or top of the viewport.

| Recording | Playback witness |
| --- | --- |
| Case · 0–5 | Revisit briefcase was inert at 0. I pressed Pause at sealed pocket 19 on frame 1. Cash and opals appeared at 2 with +6 held for the next budget, then Filed at 3 and the reading at 4. The final lobby had no Revisit. Seeking to 0 restored it without the reward. |
| Entrance · 7–12 | Lid, tray, pull tab and sealed 0003 preceded the manifest. At 11 the Rule R parcel moved from x=479 through 795 to 907. The dossier went to Table, 21 security tokens to Supply and R to Field manual, page 12. Filed appeared at 12. At 2× with reduced motion I paused on 11 and stepped to the same three filed rows. |
| Entrance · 15–18 | The sealed accessible name at 15 identified only 47. The front stayed concealed at x=432 and 593, then showed at 903 and settled at 914. Delivery named Novosibirsk, 17 showed Filed and 18 gave the Soviet alias condition. Seeking back during the turn to 7 or 10 removed the face and address. Interrupting unpacking with 10 → 11 → 17 → 9 left only the pull tab. |
| Trials · 14–17 | The Lagos sticker moved from x=1207 through 688 to 609 and gave way to the filed Infection card. Cairo followed separately. With reduced motion the loose sticker disappeared by the next settled view. All 22 hand card keys stayed in order. |
| Lagos · 2–6 | The named Infection card went from intact to Destroyed at 3. The sticker at 4 moved from the map at x=775 through 1066 to the backing at 1204. Frame 5 said Exposure removed. At 6 the log recorded quarantine and Debrief 175. All nine hand keys matched, including Agent 2’s New York, Madrid and A Holdover from the War. Seeking to 2 during removal restored the card with no loose sticker. |
| Deck and Crush | On acceptance, 5 showed 16 sealed cards filed to Legacy deck. At 7 → 8 the unread deck split, with the right half widening from 307 to 456 pixels as it turned. On refusal, 11 → 12 compressed the unopened box, moving its top from y=364 to 483. No sealed contents appeared in the crush. |
| Ledger · 0–7 | Remaining went 3 → 2 → 1 → 2 → 1. At 2 → 3 Mexico City moved from y=438 to 386 as Havana left. At 4 Havana returned below Mexico City. Interrupting the refund with seeks to 4 then 1 left only Havana and two points. Inspect board at 3 kept the hand keys and Escape returned to the same receipt. Refund and Finish were inert. End reached the retry lobby. |

## Isolation and limits

I compared SHA-256 digests of each IndexedDB store’s serialized rows before stepping, after rapid seeks and after closing playback and reloading. Both replay stores kept the same seven IDs and contents. The save and its summary also matched. This comparison starts after import, which assigns new library IDs. Reopening the older February entry still gave the two-city ledger.

These are independent excerpts, including two incompatible November outcomes. They cover local playback and selected interruptions. I did not exercise remote votes, sound, every possible destination or a full earned campaign. The six project checks passed, including 207 tests.

## Interruptions and reduced motion after review

I rebuilt the same seven excerpts and imported them into a fresh browser profile. Each pair below gives 1440×932 first and 1728×1117 second. I used Step forward, sampled moving objects and used the slider to seek back. Document overflow was zero on both axes in the moving and restored samples. With reduced motion I compared early and settled positions after stepping. These are samples, not timing guarantees.

| Transition | Ordinary motion and rollback | Reduced motion |
| --- | --- | --- |
| Case 1 → 2 | Cash and opals crossed x=482 / 565. Back at 1 there was no parcel or bonus text. | The parcel stayed at x=756 / 907 with +6 held for the next budget. |
| Entrance 10 → 11 and 15 → 16 | Rule R crossed x=411 / 518 behind the other two parcels. Rewinding to 10 removed all three. Card 47 narrowed to 86 / 135 pixels while turning. Seeking to 15 cleared the front and address. | All three rows stayed aligned at x=756 / 907. The entrance showed Novosibirsk at full width, 208 / 250 pixels. |
| Trials 14 → 15 | The moving sticker passed x=539 / 717. Rewinding returned one loose sticker to x=1006 / 1207. I also let it land and rewound again. The map label lost “Exposed”, the written Lagos name disappeared from the card and the log no longer said “Lagos exposed”. | The loose sticker had zero width and the filed card named Lagos. |
| Lagos 4 → 5 | The peel passed x=915 / 1098. Seeking to 4 returned the sticker to x=646 / 775 on the city. | The sticker stayed on its backing at x=1004 / 1204 with Exposure removed. |
| Deck 7 → 8 | The torn right half measured 302 / 415 pixels across. Back at 7 the intact half measured 256 / 307 with no Destroyed result. | The torn half stayed at 380 / 456 pixels and the result read Destroyed. |
| Crush 11 → 12 | The box top passed y=375 / 450. Rewinding restored the full unopened box at y=304 / 364. | The crushed box stayed at y=403 / 483 with the unopened result. |

### From the packet to the tear

On Deck 4 → 5, the sealed packet moved above the count to the Legacy deck label. At 1440 its top left moved from (756, 423) through (844, 350) to (997, 423). The count moved left from x=896 to 756. At 1728 the packet went from (907, 506) through (1012, 419) to (1196, 506) while the count went from x=1075 to 907. Seeking to 2 during filing left the lid with neither packet nor count. On 6 → 7 I saw the departing reading and a distinct incoming `loss/legacy-deck` at x=133 / 185. Only the loss remained at x=0. With reduced motion the packet and count were already in their final positions and the tear prompt had no departing reading.

### Reversing the same receipt

I sought to Ledger 2, then clicked Step forward twice without touching the slider between clicks. Havana started as `receipt/0` at x=1035 / 1242. On the refund its departing copy reached x=382 / 458 toward `slot/upgrade/Counter-surveillance` at x=126 / 151. The second step caught it in flight. Havana returned as `receipt/0` through x=754 / 887 and settled below Mexico City at x=1033 / 1240. Mexico City kept `receipt/1` throughout. Catalog stock went 8 → 9 → 8. With reduced motion frame 3 contained only Mexico City and frame 4 contained Mexico City then Havana, with the same keys and no departing copy in either sample.
