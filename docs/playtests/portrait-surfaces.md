# Portraits from the mirror to the vote

December 12, 2026 · `a0db74c5` · F01 and the Wardrobe portion of A05 · Staged January positions

**Keep F01 open.** I found collisions on cheeks and garments, cropped pins, late cabinet drawings and a nearly invisible seat color on the vote strip. The shelf counts agree with the [index check](integrated-index-check.md). V02's [archive reconciliation](census-check.md#reconciliation-after-the-collection-audit) stands. This pass examined the drawings on screen.

## Reproduce the findings

1. **Cheek marks meet lips and facial hair.** In Wardrobe choose Frank, Anchor tattoo and Boxed beard. Toggle Close-up. The ring is on skin but the dark flukes disappear into the moustache. Removing the beard exposes the whole anchor. The overlap also shows in the signing photograph at both sizes. On Simone the anchor meets the near corner of her smile. Plaster comes close but leaves a gap in Close-up.

   I compared Anchor tattoo with all nine facial hair choices and bare cheeks on all seven men. With Boxed beard the lower edge runs into the hair on Jack, Grant, Walter, Frank and Otto. On Ellis and Ken it comes close. Much of Frank's anchor also blends into Braided beard. [The painter](../../apps/ui/src/lib/agents/identity.svelte.ts) places marks at a fixed offset from the eye after painting facial hair. Adjust for the mouth and the upper edge of the beard, then check clearance below the glasses.
2. **Pins cross the glove and belt.** Choose Frank, Aviator and all seven pins in shelf order, Swallow through Pearl dragon. At both sizes Blue morpho overlaps the glove fingers, Inca sun reaches the glove edge and Pearl dragon straddles the glove and sleeve. With only the first two pins, both sit above the hand. Give the male Aviator individual [pin anchors](../../apps/ui/src/lib/agents/builderCatalog.ts) as Admiralty already uses.

   I compared all 17 outfits on Frank and June with the seven pins together. At 1440×932 I reopened the tightest placements in the full mirror. On June's Cabaret the bottom of Pearl dragon crosses the top of the jeweled belt. On her Aviator it sits just above the glove. On Night flight Rose touches the strap beside the buckle, with Paper crane close below it. On Frank's Glacier Rose reaches the blue harness. The other pins in that column clear the harness. Keep those edges in view when adjusting the rows.
3. **June's Cabaret pins disappear below the photo.** Fit Clipper then Paper crane. The full mirror shows both. The passport photo ends at the top of the bodice. Inspect outfit still lists both. The signed review card shows the plane and cuts through the crane. Frank's Aviator photo also clips the bottom of Rose below Swallow. Repeated at both sizes. In a separate 1440×932 Wardrobe check with all seven pins on June, Bordeaux hid all seven and Day suit and Highlands cut through the top row. Keep the face large in the photo and let inspection show the full fitted drawing so players can check placement before signing.
4. **The next cabinet fills in late at both sizes.** In the four-seat signing rehearsal below, open Frank's passport and sign without visiting June first. Watch the trays as the outgoing book fades. June's Screen siren, Cabaret, Emerald veil and Gold hoops were already visible. Seven of eight hats and eight of nine earrings were blank. At 1440×932 three outfit tiles were also empty in one capture and six in another with caching disabled. The next screenshots showed the missing art.

   At 1728×1117 the first run missed the transition. Repeating with caching disabled caught the same empty hats and earrings plus two empty outfits. In that run those 17 swatch canvases still had their initial 300×150 dimensions at a frame sampled 305 ms after the click. All had resized by the 339 ms sample. These timings describe one run. Check [swatch loading](../../apps/ui/src/lib/passports/swatches.ts) for the whole incoming cabinet before exposing it. The opening frames showed the matching photo on the booklet as it grew from the upper right. Focus settled on the next seat after signing.
5. **Black's seat bar disappears against the vote strip.** Compare the lines below Frank and June while waiting and after either votes. At both sizes Green is visible but Black is almost indistinguishable from the navy background. Names and vote text remain readable. [VoteStrip](../../apps/ui/src/lib/game/VoteStrip.svelte) uses the [theme](../../apps/ui/src/lib/design/theme.ts) seat colors directly. Relative luminance contrast against `#102934` is 1.00∶1 for Black (`#23272a`) and 2.99∶1 for Green (`#2e7c5a`). Outline the black bar with the existing `black-rim` color (`#cfd4cd`, 10.05∶1 against the panel).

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

Ran `bun run build`, `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck` and `bun run test`. All passed, including 191 tests. No earned saves or production relay. Only the individual mirror fittings and the two Compare grids received collection-wide visual inspection. The combinations, smaller surfaces and normal-motion frames were samples. I did not verify standee detail, vehicle pilots, reward portraits, Pink or White votes, or secondary views such as chat and alias selection. No replay, reduced-motion or full campaign pass here.
