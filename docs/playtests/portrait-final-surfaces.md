# Fitted operatives in Langley and Upgrades

December 13, 2026 · `ff4c9520` · F01 F02 F05 C04 V02 V04

I found no swapped or missing portrait on the three [previously unsampled surfaces](portrait-coverage.md#caller-boundary). Two seat markers have poor contrast. The reserve claim stayed in the same slot through a release in both directions. These samples leave the full F01 combination sweep open.

## Rehearsal

Ran the built app with `bun run start` on private port 49571. Used incognito previews at 127.0.0.1 and localhost with the same local signaling server. Started in Debug → Table & Turns with the backup input, Return to table and F8 for full view. Used Home → Continue → Import a backup → One screen, then separate Host online imports. The host used 1728×1117 and Clover used 1440×932. Sampled document scroll dimensions matched the viewports. No earned saves.

Use seed 42, [Langley · Crowded](../../apps/ui/src/lib/debug/infiltration.ts) at the Entrance with four seats, then two-seat `january-upkeep` and `january-forge`. Stamp all 48 cities in all twelve books for January attempt one, run `recordSharedSections` and use `applyFitting` in preview mode for these Allied looks. Validate the wardrobe and save each world with `saveCampaign(world, null, createRecording(toSave(world)))`. Each parsed backup returned zero world violations.

| Passport · alias | Fitting | Seat color read from Blueprint and Budget |
| --- | --- | --- |
| Black · Dr. Carter | Frank, Topknot, Aviator, Boxed beard, Briar pipe, Swallow | `#23272a` |
| Green · Dr. Bennett | June, Beehive, Cabaret, Tango rose, Clipper | `#2e7c5a` |
| Pink · Dr. Mercer | Ellis, Gold-bound locs, Greatcoat, Cigar, Inca sun | `#c95a70` |
| White · Dr. Hayes | Sylvie, Aspen, Baltic, Bubblegum, Pearl dragon | `#ede8d8` |

## [Blueprint](../../apps/ui/src/lib/infiltration/Blueprint.svelte)

In Debug and One screen at both sizes, the four portraits overlapped at the shoulders in seat order. The gold outline distinguished Frank. June’s high hair, Ellis’s red scarf and Sylvie’s pompom separated the other three. The Entrance’s accessible name listed all four agents. The 268×322 drawings occupied about 43×52 and 52×62 CSS pixels. Individual pins are easier to check in a passport.

At 1440 in One screen I focused Briefing Room and pressed Enter, then Enter on Spend 1 action to reveal Baghdad and Santiago. In the shared room the host took Agent 1 and covered 3 and 4 with Clover’s approval. Clover held 2. I clicked Briefing Room and used Enter to spend on the host with Open full action log focused on the guest. The moving portrait started over its old position while the three others centered in the Entrance. Frank’s top left moved from (104,431) to (568,322) at 1440 and (125,517) to (682,386) at 1728. Both logs recorded entry. The host’s room name now included Agent 1 and Choose. Clover kept log focus. After landing, each pawn canvas’s PNG data URL equaled the matching hand portrait’s on both clients, including the two different viewers’ own hands.

## [Budget](../../apps/ui/src/lib/resolution/Budget.svelte) and [person detail](../../apps/ui/src/lib/game/GameTable.svelte)

- In Debug and One screen at both sizes, Enter on Spy Camera offered the two seated and two reserve identities. Read across the two rows in the order above. Each target showed a fitted portrait, doctor’s name, affiliation symbol and occupation. All four had seat borders, with poor contrast on Hayes. Medical Conference Coordinator wrapped. The canvases measured 40×48 and 48×58. At 1728 in Debug, Tab from Carter and Enter on Bennett took focus to Place · 1. At 1728 in One screen a pointer click on Hayes opened the matching passport. Escape returned focus to Hayes without spending.
- Use Inspect board during Upgrades, then Inspect Agent 1 or 2. The stage stays active behind the map, so this opens the person sheet even with an issued passport. In Debug I opened June at 1440 and Frank at 1728. In One screen I reversed those sizes. The 220×264 and 264×317 canvases sat beside Washington, 7/7 cards and the hand list. June’s beehive, rose, strapless neckline and plane pin were clear in the enlarged shared view. Enter opened the dialog and Escape returned focus to the corresponding Inspect button. Return to budget restored the upgrades surface.
- Both online clients selected Spy Camera. On each, Carter and Bennett had the same PNG fingerprints as their respective Agent and Clover vote portraits (32-bit rolling hash of the data URL, multiplier 31). In the host’s Agent 2 detail, Clover’s purchase for Bennett closed the inspection and restored focus to Inspect Agent 2. The host stayed on the map. The receipt showed Bennett, one point spent and one left. I reopened the sheet. Clover used Leave room. The sheet stayed open with the same June fingerprint and Escape returned to Inspect Agent 2. Back in Budget, the host covered the away seat. Tracking Device still offered all four fitted targets. Both seats now said Played by you and there was one voter.

## Seat contrast after review

Neon flagged two weak seat markers. I reproduced both in built Debug and One screen at both sizes. These ratios use sRGB relative luminance of the specified colors. Texture and shadows vary across the rendered surfaces.

- In a separate Crowded copy set `world.game.active` to `"seat-2"` before saving. The parsed world had zero violations. June took the gold outline. Frank’s 6 or 7 pixel bottom bar nearly disappeared against the Entrance (Black on `#102934`, 1.00:1). His portrait looked shorter than the others. White had a clear outer edge against the room but little separation from the cream arch (1.08:1 against `#fff0cc`).
- Choose Spy Camera and compare the left borders. Hayes’s 4 or 5 pixel stripe was hard to distinguish on the [security paper](../../apps/ui/src/lib/design/theme.ts) (White on `#e3e0cb`, 1.09:1). Hover raised that to 1.35:1 against `#d6c8a8`. The name and occupation remained readable. Neither surface used a contrasting rim on the affected stripe.

## [Claimed portraits](wardrobe-shared-check.md#shared-portrait-claims--december-12)

In shared Forge, hovering Frank at 1440 named Agent 1. Right from Simone and Enter left Frank focused and June selected. After both signed by keyboard the guest had focus on Reserve 1. Clover switched to Reserve 2. Hover on Ellis showed Assigned to Reserve 1. Right from Sylvie and Enter could not take him. The host chose Ken. The claim cleared at the same focused tile and Enter now took Ellis. The host saw Assigned to Reserve 2 by hover and by keyboard with the pointer off the rack. The host repeated the blocked selection, Clover chose Sylvie and Enter reclaimed Ellis for Reserve 1. His tile’s left edge stayed at 1123 and 1348 pixels respectively. With Ellis keyboard-focused on Clover’s side, another host switch to Ken and back removed and restored the visible assignment in place.

No input or [motion path](../design/motion.md) changed. Used DOM activation and direct focus alongside preview hover, click and key presses. This samples focus handoffs, not a full Tab traversal. Background previews sometimes held the departure pose until a fresh frame was requested. No timing or frame continuity claim, reduced-motion pass, exhaustive pixel comparison across scales, old-save migration, archive recount or campaign progression. All six root checks passed, including 219 tests.
