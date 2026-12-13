# Pilot portraits in transit

December 13, 2026 · F01 C04 V02 · base `de99248c` · 1440×932 and 1728×1117

## Reproduce

Build and start the app. Use an isolated browser profile and the four-seat January turn one milestone (`january-play`, seed 42). In the synthetic save give all 12 booklets all 48 January attempt-one stamps, record shared sections and apply the following Allied fittings in preview mode. Pink acts first.

- Pink Ellis wears Boston skipper, Aviators, Braided beard, Cigar and Greatcoat.
- White Sylvie wears Aspen. Leave Jack and Helen in their starting looks for comparison.

Load the save with `__season0.loadSave` in Debug → Table & Turns. In a private One screen session use Continue → Import a backup with the same fixture. Inspect the settled 320×320 vehicle prints and 512×640 standees created by Pawn. Capture the canvases as they are made, since the textures live off the page. Ignore intermediate blanks while the illustration layers load.

## What changed

In both views the original cream rim cut through Ellis’s tied beard, met the cigar end and flattened Sylvie’s red pompom. The standees had the complete outlines. A first adjustment still cut the feather on Cascades and the bow on Picture hat.

The pilot now has a solid manila ground under the transparent layered portrait. This lets the crown sit below the top of the circle without exposing seat color there. The slightly leftward framing leaves space for the cigar. All three tips cleared the rim. The scarf and aviators stayed visible. The other seat portraits and standees kept their existing framing.

In Table & Turns also checked Frank with Topknot and Briar pipe under Santa Fe, Cascades and Tsavo, and June with Beehive alone and under Picture hat and Key Largo. The feather, bow, flower, pipe bowl and uncovered updo stayed inside the circle. These are selected fits, not a full wardrobe survey.

## One screen movement

At both sizes, Drive or ferry to New York took Pink from Washington by Launch. Undo, then Commercial flight → Johannesburg → Spend 1 action put the same portrait on the Twin-Prop. Sampled moving frames showed the seat rim and dark head under a light cap. At normal map scale the braid tie and cigar tip are too small to distinguish individually. Check those on the mounted print.

Undo returned Pink to the Washington stand with four actions and removed the trip from the log. Also reversed the Launch during departure at 1440. With reduced motion emulated at both sizes the standee settled in New York and returned to Washington on Undo. Document dimensions matched the viewports. No control, anchor, timing or interruption behavior changed. The [existing pawn path](../design/motion.md) still applies.

All six root checks passed, including 206 tests. No earned saves, multiplayer, archive recount or new test cases.

## Emerald veil after independent review

At `fce2f663` the rectangular studio boundary still ran through the top of the Emerald veil feather over Beehive. Reproduced in the built Table with Vera in Green. In her 320×320 pilot print, 26 dark pixels appeared across the feather at row 45 with only one at row 44. The shared portrait now draws inside the caller’s frame. The ordinary public painter retains its rectangle and the pilot uses only its circle.

At 1440 the feather curved up through the old cut line with ten dark pixels at row 44 (red channel below 210, columns 115–194). At 1728 inspected Helen, Simone, June and Sylvie with the same hairstyle and veil. In the Vera fixture, pixel hash prefixes matched before and after this correction for all four standees, all four seat portraits and the Jack, Ellis and Sylvie pilot prints. The pre-existing rectangular crop of the standee itself is unchanged. Repeated both trips and Undo in Table at both sizes. Each destination cost one action and each reversal restored Washington and four actions. All six checks passed again.

## Integrated check after `7895d7b1`

After integration at `672d30f5`, I compared the mounted 320×320 pilot images at 1440×932 and 1728×1117 in the built Table. The hashes for Ellis, Sylvie and the Beehive with Emerald veil agreed across sizes (`4a9851d529`, `9ddfb3101a` and `bdb907ac20` prefixes). The tie, cigar, pompom and feather tips cleared the frame by eye. In a staged four-player January with the full wardrobe I followed travel to New York, Undo, commercial flight to Johannesburg with the fitted Pink pilot and Undo at both sizes. No changes to camera, inputs or cues.
