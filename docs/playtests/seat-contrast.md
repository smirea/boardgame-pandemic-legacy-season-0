# Seat stripes on paper and cyanotype

December 13, 2026 · F01 F02 C04 B09 V02 · base `6b98b7ef`

The [Blueprint](../../apps/ui/src/lib/infiltration/Blueprint.svelte) uses the existing pale Black rim and dark White rim inside the bottom bars. Only the acting portrait has a full gold outline. In [Budget](../../apps/ui/src/lib/resolution/Budget.svelte) the White recipient has the dark rim outside the left stripe to preserve all four or five pixels of White. Green and Pink keep their original fills. Both rims follow the existing border width and occupy no layout space.

## Repeat the check

Built and ran `bun run start` on private port 49713. Used separate incognito origins at 127.0.0.1 and localhost. No earned saves. Seed 42, default portraits. Save a four-seat [Langley Crowded](../../apps/ui/src/lib/debug/infiltration.ts) world with Green active (seat-2), another with Black active (seat-1) for movement, and two-seat january-upkeep. Use `saveCampaign(world, null, createRecording(toSave(world)))`. All parsed backups had zero world violations.

Started in Debug → Table & Turns with the backup input, Return to table and F8. Repeated in Continue → Import a backup → One screen. At 1440×932 and 1728×1117 the four Entrance portraits retained their overlap and the Black, Green, Pink and White bars measured 6 and 7 px high respectively at the two sizes. With Green acting, Black had a clear lower edge against the room and White separated from the cream arch. Spy Camera showed Carter, Bennett, Mercer and Hayes in the same color order. The White stripe stayed visible on hover and beside the gold keyboard focus indicator. Sampled document dimensions matched each viewport.

These are sRGB relative luminance ratios from neighboring pixels in built preview PNGs. Texture, light and shadows vary. Coordinates start at the top left.

| Sample | Rim | Neighbor | Contrast |
| --- | --- | --- | --- |
| One screen, Black at x120, y486–488 at 1440 | `#c6cec4` | `#202325` stripe, `#0c1217` below | 9.81 and 11.69 to 1 |
| Shared host, White at x855–857, y690 at 1728 | `#5a6067` | `#e7e7d2` stripe, `#d6d9bf` paper | 5.07 and 4.40 to 1 |
| Debug hover, White at x717–719, y570 at 1440 | `#545a63` | `#e8e8d3` stripe, `#ccc79f` hover | 5.60 and 4.05 to 1 |

## Shared play and focus

Hosted the Black-active copy at 1728. Clover joined at 1440 and took Agent 2. The host held 1 and covered 3 and 4 with approval. Enter on Briefing Room then Spend 1 action moved Black from Entrance to Briefing Room. Sampled intermediate positions on both clients. The pawn moved from (125,517) to (682,386) on the host and (104,431) to (568,322) on the guest. The remaining three recentered. The host focused the room with Choose available and Clover retained Open full action log.

Hosted January separately. Both players opened Spy Camera. Clover chose Hayes and pressed Enter on Place · 1. The guest log and host receipt agreed on Hayes and one point remaining. In One screen, Escape from the placement preview returned focus to Hayes without spending.

Repeated movement and recipient inspection at both sizes in One screen with the JavaScript reduced-motion media query forced true before entering play. Same endpoints and focus returns. Used direct focus and DOM activation alongside preview keys and pointer hover. No OS-level CSS preference change, exhaustive frame audit or wardrobe sweep. No controls, anchors, token timing or interruption handling changed. The rim travels with its pawn and settles with the existing [motion](../design/motion.md) on restore.

## Combined check

Verified in the integrated built app at `2f028f77`. Table at 1440 and One screen at 1728 kept the four Entrance portraits with the active gold frame on Green. The one-pixel inner edge on Black was present at 6 and 7 px band heights. Table at 1728 and One screen at 1440 showed the dark edge on White for Spy Camera → Dr. Hayes, including on hover. No overflow.
