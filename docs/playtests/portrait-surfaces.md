# Portraits from the mirror to the vote

December 12, 2026 · `a0db74c5` · F01 and the Wardrobe portion of A05 · Staged January positions

**Keep F01 open.** I saw two fitting collisions, a crop that hides equipped pins and a brief delay painting the next signer's cabinet. The shelf counts agree with the [index check](integrated-index-check.md). V02's [archive reconciliation](census-check.md#reconciliation-after-the-collection-audit) stands. This pass examined the drawings on screen.

## Reproduce the findings

1. **Frank's tattoo crosses his moustache.** In Wardrobe choose Frank, Anchor tattoo and Boxed beard. Toggle Close-up. The ring is on skin but the dark flukes disappear into the dark hair at the near corner of the mouth. Removing the beard exposes the whole anchor. The overlap also shows in the signing photograph at both sizes. Plaster makes the same placement easy to see. I compared the anchor with all nine facial hair choices and bare cheeks on all seven men. Frank with Boxed beard or Braided beard is the clearest case. [The painter](../../apps/ui/src/lib/agents/identity.svelte.ts) places marks at the same offset from the eye after painting facial hair. Give Frank's mark room on the cheek between the lower rim of his glasses and the moustache.
2. **Pins land on the crossed hand.** Choose Frank, Aviator and all seven pins in shelf order, Swallow through Pearl dragon. At both sizes Blue morpho overlaps the glove fingers and Pearl dragon straddles the glove and sleeve. This is visible in the full mirror. Compare with two pins, both above the hand. I looked at all 17 outfits on Frank and June with the seven pins together. For the male Aviator, replace the single [flight anchor](../../apps/ui/src/lib/agents/builderCatalog.ts) and automatic rows with individual points above the glove, as Admiralty already uses.
3. **June's Cabaret pins disappear below the photo.** Fit Clipper then Paper crane. The full mirror shows both. The passport photo ends at the top of the bodice. Inspect outfit still lists both. The signed review card shows the plane and cuts through the crane. Frank's Aviator photo also clips the bottom of Rose below Swallow. Repeated at both sizes. Keep the face large in the photo and let inspection show the full fitted drawing if players need to check placement before signing.
4. **The next cabinet fills in late.** In the four-seat signing rehearsal below, open Frank's passport and sign without visiting June first. At 1440×932 June and her checked Emerald veil were visible while most hat and earring tiles were empty. Two capture pairs showed empty then filled tiles at roughly 365 → 536 ms and 375 → 461 ms from starting the click. These are screenshot completion times. The second run had Chrome's cache disabled. At 1728×1117 the first return capture already showed filled tiles. Check [swatch loading](../../apps/ui/src/lib/passports/swatches.ts) before exposing the incoming trays. The sampled opening frames showed the matching photo on the booklet as it grew from the upper right. Focus settled on the next seat after signing.

## What I inspected

On the built [Wardrobe](../../apps/ui/src/routes/debug/wardrobe/+page.svelte) at 1440×932 I selected each operative and dispatched pointer moves over each shelf choice in the browser console. I copied crops of the repainted 860×1316 mirror canvas onto temporary contact sheets. Each entry had a canvas width write, the expected operative label and no missing-art flag. I checked the pictured features by eye and compared each person's recorded piece IDs with `fitsPerson`. All 120 IDs appeared. The 463 incompatible pairs had no shelf tile.

| Mirror fittings | Count | What I looked for |
| --- | ---: | --- |
| Hair | 240 | Temple, ear, nape and long locks |
| Hats | 108 | Brim against the starting cut and forehead |
| Outfits | 192 | Neck, jaw, collar and exposed skin on both frames |
| Eyewear | 84 | Bridge, lens position and arms across the temples |
| Earrings | 50 | Stud or hook on the lobe, open space inside the hoops |
| Facial hair | 63 | Lip line, corners, sideburns and beard tips |
| Props | 96 | Contact with the mouth, especially the two broad smiles |
| Pins | 84 | Single pins against the Day suit lapel |
| Details | 60 | Marks on the cheek, contrast against each complexion |
| **Catalog total** | **977** | **Seven × 81 and five × 82** |

The twelve Day suits were extra baselines. Other slots stayed at the operative's defaults for the individual previews. The Swallow was less distinct on dark cloth than the Rose. I saw no detached earring, floating prop, separated collar or displaced lens in these crops.

I also inspected the actual Compare canvases on temporary sheets. The 2,400 heads cover 12 people × 20 cuts × (nine hats + uncovered), viewed at 84×85 per head. The 204 full outfits include Day suit, viewed at 86×132. These overlap the mirror counts. I saw no gross brim or hair break at that scale. The [earlier close inspections](portrait-fit.md) cover finer hairline detail. Right moved Vera's Pixie to Beret. I chose June · Cabaret in Outfits, then tried Screen siren, Emerald veil, Cannes, Gold hoops and Tango rose together. At the larger size, Left and Enter changed Frank's Topknot from Brooklyn to Santa Fe, keeping the pipe, beard, glasses and pins.

## Signing, play and votes

Used disposable Chrome profiles with [BrowserHarness](../../scripts/interaction-harness.ts) and the built server on local port 39268. In Table & Turns I loaded separate seed 42, four-person `january-forge` and `january-play` saves through the debug API. To expose all gear, I gave each booklet the 48 city stamps dated January, attempt one, and used `applyFitting` on Allied. The saves passed wardrobe validation, save parsing and world invariants. The stamps are artificial.

| Seat | Fitting |
| --- | --- |
| Black · Frank | Topknot, Santa Fe, Aviator, Cannes, Boxed beard, Briar pipe, Anchor tattoo, Swallow, Rose |
| Green · June | Screen siren, Emerald veil, Cabaret, Rose window, Gold hoops, Tango rose, Clipper, Paper crane |
| Pink · Ellis | Gold-bound locs, Boston skipper, Greatcoat, Aviators, Braided beard, Cigar, Inca sun |
| White · Sylvie | Beehive, Aspen, Glacier, Horn rims, Chandeliers, Bubblegum, Blue morpho, Pearl dragon |

At **1440×932 and 1728×1117** the sampled documents matched the viewport on both axes. I used the actual controls at each size.

- **Signing.** Removed and replaced Rose, entered Frank Tanner, inspected the outfit, dismissed it with Escape and signed. Agent 2 received focus. Inspected June's outfit, signed the remaining three and filed all four from review. The four portraits retained their distinct hats and props. The next Legacy draw became available.
- **Turn one.** Ellis was on duty in Washington. His portrait measured about 136×163 and 163×196 CSS pixels respectively. The three teammates measured 66×79 and 79×95. I could pick out Santa Fe, the veil and Aspen. I opened Agent 2, used Next page and Identity, then Wardrobe. June's fitted pieces remained selected. Two Escapes returned through the booklet to the table. The four standees clustered in Washington were too small to judge individual features.
- **Vote.** Imported a separate two-person `january-upkeep` backup with the same fittings through Continue. Hosted locally at 1440, joined at 1728, requested the seats and approved the guest. Each person used Finish upgrades, Confirm finish and Withdraw. Both screens showed the correct name and face beside ✓ Finish and Waiting, then both Waiting. The dark green hats blended into the navy strip more than the glasses and jackets did. The names and states were readable. Chrome disconnected on the guest side after withdrawal. I joined from a fresh profile, reclaimed the seat with approval, repeated the guest vote and withdrawal, then agreed from both sides. Both reached January attempt two with two seats. I did not establish the cause of the disconnect.

Ran `bun run build`, `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck` and `bun run test`. All passed, including 191 tests. No earned saves or production relay. Only the individual mirror fittings and the two Compare grids received collection-wide visual inspection. The combinations, smaller surfaces and normal-motion frames were samples. No new reward, replay, reduced-motion or full campaign pass here.
