# Fitting the Riviera wardrobe

Follow [the fitting room directive](directives/006-fitting-room.md) and [travel rules](../wardrobe.md). The [game catalog](../../packages/game/src/wardrobeCatalog.ts) owns the pieces, compatible wearers and award assignments. The [fit catalog](../../apps/ui/src/lib/agents/builderCatalog.ts) places the art. [One painter](../../apps/ui/src/lib/agents/identity.svelte.ts) supplies the mirror, comparison chart, reward photos, standees and vehicle portraits.

## Illustration sources

Use the original [Riviera plates](../../apps/ui/src/lib/agents/riviera/) as the reference for the three-quarter pose, deep ink contours, amber rim light and reflected sky. Separate the silhouette on transparent stock. Keep a clear edge around individual curls, hat feathers, open hoops and the mouth end of a pipe. The 1962 office cast wears restrained day clothes. Regional rewards can be theatrical.

The [prompt set](reference/wardrobe-prompts.json) records the built-in image generation requests for the [new plates](../../apps/ui/src/lib/agents/riviera/atelier/). Inputs are relative to the Riviera directory. The prefix `git:<commit>/` names the revision of the input before a redraw. An input beginning with `sheet/` refers to an earlier generation in the same set, optionally followed by the name of an extracted piece before a later redraw. Trim each illustration separately, preserve alpha, then measure the final WebP. Use the checked-in artwork for the game. A fresh generation needs a fresh fit.

## Register a face

Keep one clean head for each person, including the scalp and visible ear. Register it as `atelier/face-<id>.webp` on 627 × 627 stock. Give the person a starting cut and a complexion. Keep saved IDs stable when changing a display name.

Mark the near ear edge, far cheek, chin, both pupils, top of the ear and lobe on the face plate. Mark both mouth corners, the center of the lips, the seam and its tilt. The painter normalizes the ear-to-cheek span to 116 units, with the near eye at height zero. In these units, measure the far temple 20 units above the eye and the height of the bare crown above it. This keeps the pose steady when a player goes from shaved to a pompadour.

| Piece | Anchor and fit |
| --- | --- |
| Glasses | Scale to the distance between the pupils and rotate with the eye line. End the near arm at the ear. |
| Earrings | Set the hook at the lobe. Use a tucked illustration when a curl would hide the ear. |
| Moustaches | Fit width and angle to the mouth. Leave the lip seam open. |
| Beards | Measure the lip opening and the drop to the chin independently. Join the cheek to the temple behind the ear and front locks. Seat the Van Dyke tuft separately. |
| Sideburns | Connect the temple to the lobe. Shorten the join on shaved temples. Choose a matching dark, fair, auburn or silver plate. |
| Mouth props | Put the stem at the corner of the lips. Bubblegum begins at the center. |
| Marks | Place the impression on the cheek relative to the near eye. |

## Fit hair and hats

Each cut belongs to one collection. Record the cut’s box in face units. The first two numbers in `seat` mark the ear notch. The third marks the far temple and the optional fourth adjusts its height. The painter aligns those points with the selected face, sets the roots behind the head and reveals the wearer’s own ear where the hair parts. Shaved uses the actual scalp.

Short curls turn in behind the ear. Use `drape` for locks extending past the nape, `bun` for a low knot close to the neck and `coversEar` for a continuous curtain of hair. If the root edge still carries the color of the original model, set `feather` in plate pixels and inspect it on light and dark foreheads. The painter softens that edge using the cut’s own transparency.

Choose the hat arrangement first. Each arrangement can supply its own `behindEar` art for earrings. Screen siren has four treatments. The bare waves carry a pearl comb, the hatted waves have no comb, and either can sweep behind the ear for earrings. Putting on a hat and then earrings must give the same result as doing it in reverse. If an individual strand needs trimming, trace `trim` in the arrangement’s coordinates so the edge moves with the cut.

Each hat has its own box and angle. Trace its `crown` boundary from left to right on a 100 × 100 local square. Keep the center under opaque fabric and extend both ends beyond the silhouette to preserve the loose hair below. Trace a second `opening` where the back brim passes behind the head. If a wide curl or tail would be sheared off by the brim, trace its `fall` on the cut in face units so that part stays upright as the hat tilts. The painter draws the back brim first, then rear hair, face, beard, front locks and any exposed ear, followed by the front of the hat.

- A shaved head or paratrooper crest takes the band closer to the skull. Supply a snug box for a tight cuff or cap.
- A close hat tucks the crown. Use alternate art to bind a topknot lower or remove a kerchief, headband or tiara that would show through.
- A pillbox, beret, picture hat, Key Largo or emerald veil can perch on an updo. The hat’s raised box and the cut’s vertical offset move the clipping boundary together. Keep the bangs, twist and temple rolls visible.
- Removing the hat reveals the original cut. The saved hair ID never changes when a hat moves.

## Tailor an outfit

Enter both cuts under one inventory ID. Trace the inner front lip of each collar in garment pixels. Record the collar center, rim height, neck half-width and first lapel point. Set scale and chin clearance separately. The back rim goes behind the neck. The front rim covers its base. For an open neckline, trace exposed skin, tint it for the wearer and fade the neck into the chest.

A plain lapel uses a staggered group from one anchor. Supply a point for each of the seven pins when the tailoring includes medals, fur, a bow, a zipper or a narrow strap. Check each cut at one, three and seven pins.

| Booklet | Black | Green | Pink | White |
| --- | --- | --- | --- | --- |
| Allied | Monte Carlo · formalwear and ermine | Chamonix · quilted chevrons | Admiralty · gold fringe and sash | Highlands · tartan and silk |
| Neutral | Cabaret · leather vest or strapless black dress | Savile Row · stripes and ascot | Speedway · racing leathers | Night flight · shearling and scarf |
| Soviet | Bordeaux · open shirt or low red halter | Glacier · silver ruff and climbing harness | Baltic · cable knit and saffron scarf | Opera · velvet and embroidery |

## Inspect a change

1. Open `/debug/wardrobe` and choose **Compare**. **Hats** shows each face with 20 cuts across nine hats and a no-hat column. Inspect all 12 faces, 240 hairlines and 2,160 hatted fits. Hover or focus a cell to enlarge it. Click to fit that pair with the other gear in place. Choose **Outfits** to check the collars on the entire cast. See the [portrait fit review](../playtests/portrait-fit.md) for checks on the joins.
2. Inspect the mirror at normal size and in close-up. Look for daylight under a rim, hair emerging through the crown, a severed curl, an earring attached to hair, a blocked lip or a neck seam. Include both low and tall hair, glasses, props and facial hair. Check the actual hover preview against the selected result.
3. Inspect `/debug/travel-rewards` with two travelers to see up to five photos in a full-passport reveal. Check the end of the longest prop, the far lens, the ear and the brim. Try both cuts of every changed outfit.
4. Check the four standees and change the driver in `/debug/pieces`. Check the regular builder at 1440 × 932 and 1728 × 1117. Confirm the signed seat retains its selections and the next wearer only sees available pieces.
