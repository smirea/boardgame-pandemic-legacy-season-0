# Fitting the Riviera wardrobe

Use the [operative](directives/002-operatives.md) and [travel](directives/003-travel.md) directives for art direction. The [game catalog](../../packages/game/src/wardrobe.ts) owns the identity and availability of each piece. A saved ID such as `accessory-compass-2` now depicts a paper crane. Keep its ID and its position in the award table when revising the illustration.

## Draw the collection

The 23 existing illustrated head plates establish the light and pose. The new clothes, hats and pins came from ten transparent image-generation sheets. The painter draws the spectacles and facial hair directly against the face landmarks.

Use this brief for matching additions.

> Hand-painted 1962 Riviera spy thriller poster. Precise gouache, deep ink contours, amber rim light from the upper left, warm reflected light, subtle print grain. Separate each object on transparent stock with space around its silhouette. Keep the scale and camera angle consistent across the sheet. Leave out text, figures, hangers, scenery and ground shadows.

Generate a square two-by-two garment sheet for each affiliation and body frame. Read across each row in Black, Green, Pink, White order. Show an upright torso turned slightly toward the viewer’s right, near shoulder on the left, from the empty collar to mid-thigh. Keep the hands gloved or in pockets. Let the shoulders, fabric and neckline identify the reward even in a tight passport crop.

| Booklet | Black | Green | Pink | White |
| --- | --- | --- | --- | --- |
| Allied | Monte Carlo · satin and one ermine shoulder | Chamonix · quilted emerald chevrons and fur | Admiralty · gold fringe and scarlet sash | Highlands · tartan cape and silk jabot |
| Neutral | Cabaret · gold sequins and ostrich plumes | Savile Row · chalk stripes and a paisley ascot | Speedway · red leather, checks and a racing helmet | Night flight · shearling and a windblown scarf |
| Soviet | Bordeaux · oxblood patent leather and umbrella | Glacier · silver ruff, rope and climbing harness | Baltic · cable knit, saffron scarf and binoculars | Opera · raised purple velvet collar and embroidered peacock train |

Use a four-column, three-row sheet per region for the hats and pins. Rows follow the same booklet order as the table. Draw hats at eye level, showing the near side and very little underside. Use woven straw, felt, leather and stitched bands for North America, and include sculpted wraps, patterned textiles and beadwork for Africa. Draw South American and Asian pins straight on, with a bright gold contour around the enamel silhouette. Keep the spaces between wings, stems and folded paper open. Trim every plate to its own alpha bounds before measuring it.

For Europe and the Pacific Rim, draw each pair of spectacles at its worn size. Change the lens outline, brow, hinges, inlay and bridge to evoke the individual edition. The painter foreshortens the far lens and angles the temples with the face. Check both translucent and dark lenses against every complexion.

## Fit a new plate

1. Store the trimmed WebP in [riviera](../../apps/ui/src/lib/agents/riviera/). Garments use `<frame>-<design>.webp` for finish zero and `<frame>-<design>-<finish>.webp` otherwise. Regional hats and pins use the complete gear ID. Starter hats use the design and starter pins use `pin-<design>`.
2. Measure each cut independently in [builderCatalog.ts](../../apps/ui/src/lib/agents/builderCatalog.ts). Record the collar center, rim, half-width, opening depth and pin center in source pixels. Trace the inner front edge from left to right. The neck covers the back rim and ends inside the front lip. Choose the scale and chin clearance with the lapel and jaw visible. Trace any exposed arm or wrist separately for skin shading.
3. Mark both pupils and the upper lip in head pixels. In the [portrait painter](../../apps/ui/src/lib/agents/identity.svelte.ts), the near pupil is the origin and horizontal pupil separation is 37 units. Use this space for the jaw mask, nape and brim. Match the cast shadow to the jaw, feather the lower crop and keep existing hair around the ears. Fit each hat by width, height, horizontal offset, bottom and tilt.
4. Take previews from `resolveAppearanceLayers` or the live painter. The edition chooses its own source plate or drawing. The two frame cuts share a single inventory entry.
5. Inspect all cuts with each compatible outfit at poster, passport, HUD and standee sizes. Look at the underside of the jaw, tight collars, curls under brims, lens bridges, whiskers and pins over patterned cloth. Check the real wardrobe and a signed passport at both laptop sizes. Reload a previously fitted save to verify the same IDs still dress the same booklets.
