# Fitted poster edges

December 13, 2026 · F01 F02 C04 V02 · base `02d2db3d` · 1440×932 and 1728×1117

## Two crops

In the original built Wardrobe at 1440 the 860×1316 bitmap already ended inside June’s Greatcoat (ink columns 19–859), June’s Bordeaux (0–856) and Frank’s Opera (0–859). Centered cover removed another 44 columns per side in the 518×884 mirror. Applying that old fit to the full-height live column would discard about 64 per side. Those losses are calculated as half the difference between 860 and 1316 times the column aspect ratio. The old live crop is an estimate.

[The painter](../../apps/ui/src/lib/agents/identity.svelte.ts) now centers the garment plate, retaining its collar offset for the head and close-ups. Logical width is the rounded-up scaled plate width plus eight units of clearance. The 658-unit vertical window is unchanged. The full view fits the smaller of the height and width limits and rests on the bottom edge. At 2× the following columns and rows had alpha above 127. CSS sizes are rounded. These are the actual fitted mirror canvases, with zero extra side crop.

| Look in Debug | Bitmap | Ink x | Ink y | 1440 | 1728 |
| --- | --- | --- | --- | --- | --- |
| June · Beehive · Aspen · Greatcoat | 876×1316 | 13–862 | 14–1315 | 518×779 | 622×935 |
| June · Beehive · Aspen · Bordeaux | 1020×1316 | 50–938 | 14–1315 | 518×669 | 622×803 |
| Frank · Fedora · Opera | 1048×1316 | 19–990 | 69–1315 | 518×651 | 622×781 |

The mirror originally showed the whole column of background only above a close crop. Wide plates now leave more sky above the hat. Frank’s cape takes most of the width. His face, Swallow and the peacock eyes stayed distinct. June’s red scarf ended against the window and her elbow cleared the paper in Compare. No gap appeared below the waist.

## Built rehearsal

Ran the root build and start on private port 49183. Used incognito T3 preview, first Debug then One screen with separate loopback origins for the two imports of the same synthetic Forge. No earned saves. Both sizes unless called out.

- Wardrobe → Compare → Outfits. Measured all 204 thumbnails with June’s Beehive, Aspen, Swallow and Rose selected before opening Compare. The other cells use the builder’s compatible fits. All had clear top and side edges and ink on the last row. The large Bordeaux preview (286×438 and 344×526) matched the mirror’s PNG data. Selected June · Greatcoat at 1440 and Frank · Opera at 1728. Passport → Inspect outfit showed the scarf and cape in 192×294 and 230×353 frames respectively. The sealed identity photo kept its tighter crop.
- Travel Rewards → Paris with two seats. Played Frank’s White Soviet Opera with Reduced motion and June’s Black Soviet Bordeaux with normal motion. The poster area for the wearer measured 576×913 and 692×1095. The diagonal leaves 74% of the panel at the bottom. The settled figure box uses 69% centered at 37%, so even the 1.045× drift stays between 0.94% and 73.06% of the panel. The opening zoom deliberately starts closer. The five prints included 100×185 and 120×222 wardrobe exposures. Saw the Baltic and Opera outlines, Coronation hair and Boxed beard. Used Inspect board → Return to reward → Continue on Bordeaux at both sizes and Opera at 1728.
- Home → Continue → Import a backup → One screen. Used `january-forge`, seed 42, two seats, all 48 January attempt-one stamps in each booklet, then `recordSharedSections` and preview fittings. Black wore Frank, Opera, Fedora and Swallow. Green wore June, Greatcoat, Aspen and Rose. Pink wore Sylvie, Bordeaux, Picture hat and Clipper. Switched to Agent 2 and back, inspected Frank’s outfit and signed. June took the mirror. Revisited the checked Agent 1 and saw the same fitted cape. Live Frank and June matched the Debug canvas sizes in the table. June’s default hair under Aspen left 16 clear rows.
- Repeated on `january-play` with Atlanta missing only from Green Allied. Both backups parsed with zero world violations. Drove Agent 2 from Washington to Atlanta. Chamonix kept June’s Aspen pompom, Rose and both sleeves. Inspect board → Undo removed the reward and restored four actions. Repeated on the same disposable position after resizing. Sampled document heights matched the viewports.
- At 1440 compared before/after PNG SHA-256 prefixes (16 hex digits) for Frank, Opera, Fedora and Swallow swatches and the 16 distinct 320×320 and 512×640 canvas outputs captured while entering Pieces & Vehicles. All matched. The nonposter hand and passport photos were visually sampled. No byte comparison of every small portrait or fitted pilot.

## Motion and limits

[Close-up](../../apps/ui/src/lib/passports/FittingRoom.svelte) moves the same drawing from the bottom of the mirror to the collar-centered enlargement and back. A single 180 ms zoom parameter keeps size and position together. Sampled Frank’s top moving from 281 to 64 at 1440 and 336 to 76 at 1728, with the lower edge always at or below the viewport edge. Rapid reversals returned to the original bounds. Reduced motion omits the transition. The travel reveal still opens behind blinds, drifts and closes on the existing cue path. No new input, cue or save data.

DOM activation, file upload, screenshots, frame sampling and bitmap measurements cover these rehearsals. No exhaustive accessory combinations, pointer hit testing, keyboard traversal, multiplayer, compositor trace or full campaign. The all-outfit sweep measures canvas ink, not individual garment features or every animated frame. All six root checks passed, including 211 tests.

## Cold artwork after review

Neon reproduced the three crop rows and found a failure before the first successful paint. With a private no-store proxy returning 503 for `face-marcel`, I reproduced a 300×150 mark shifted right in the mirror and a 1418×709 canvas in the 286×358 Hats preview at 1440. The X was outside the preview.

After the poster CSS correction, the failed canvas matched its frame with the X centered. Toggling Close-up kept it centered in the 518×884 and 622×1060 mirrors. Compare → Hats showed it in 286×358 and 344×430 frames. Restored the asset and activated Retry artwork inside Compare. Both close-ups repainted, no marked canvases remained and closing Compare then zooming out returned the Day suit to the bottom edge.

In One screen at both sizes the same cold failure on a stock two-seat January Forge import stopped at Retry opening before mounting the mirror. Restoring the asset and retrying opened Forge. Close-up and back restored the original 518×872 and 622×1047 drawings. No changes to retry behavior. The cold failure was exercised directly in Debug and at the opening gate in live play.
