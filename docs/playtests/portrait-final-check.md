# From the passport to the roadster and ballot

December 13, 2026 · `28e280ee` including `5557f6ab` · F01 C04 A05 V02 · 1440×932 and 1728×1117

**F01** · I found no further portrait placement or identity error in these samples. The map and vehicle rely on silhouettes and seat colors. Use the passport to check small fittings. Two keyboard problems remain in the surrounding controls.

## Reproduce the table

Built with Bun and ran `bun run start`. Used private T3 previews and separate loopback origins sharing one local signaling server. In Debug → Table & Turns loaded a synthetic save through `__season0.loadSave`. On Home used Continue → Import a backup, then One screen or Host online. No earned saves. Sampled document dimensions matched both viewports.

Use four seats, seed 42, `january-play` and separately `january-upkeep`. Stamp all 12 booklets in all 48 cities for January attempt one, omitting Atlanta on Pink Allied only in play. Run `recordSharedSections` and use `applyFitting` in preview mode for these Allied looks. Both saves passed wardrobe validation and backup parsing with zero world violations.

| Seat · saved name · online voter | Model and fittings |
| --- | --- |
| Black · Ben · Basil | Frank, Topknot, Santa Fe, Aviator, Cannes, Boxed beard, Briar pipe, Anchor tattoo, Swallow, Rose |
| Green · Gia · Greta | June, Beehive, Cabaret, Rose window, Gold hoops, Tango rose, Clipper, Paper crane |
| Pink · Pia · Petra | Ellis, Gold-bound locs, Boston skipper, Greatcoat, Aviators, Braided beard, Cigar, Inca sun |
| White · Wes · Willa | Sylvie, Screen siren, Aspen, Baltic, Horn rims, Chandeliers, Bubblegum, Blue morpho, Pearl dragon |

## From large to small

- **Pieces & Vehicles.** Compared all four stock operatives and the 12 vehicles together. Enlarged each operative and changed Driver on Roadster, Launch and Twin-Prop. Face, title, rim and body color changed together. The windshield, cabin and wing left the face clear. Black was darkest against the tray but the pale inner ring still framed the head.
- **Fitted pieces.** In Table & Turns I retained weak references to canvases created during loading and viewed copies of the four settled 512×640 cutouts and 320×320 pilot prints. The cutouts kept the seven pins on the clothing. The round crops kept the hats, June’s high hair, Frank’s pipe and Sylvie’s bubble. The lower rim cuts off the tip of Ellis’s braid. The cap, glasses and beard still read as Ellis. At actual map size I could follow the pink rim, cap and red scarf after leaving the crowded stand. I could not identify individual pins in Washington or read facial detail in the moving car.
- **One screen.** Pia’s portrait measured 136×163 and 163×196 CSS pixels, teammates 66×79 and 79×95. Inspect Pia at the larger size showed Dr. Mercer with Inca sun inside the Greatcoat photo. Inspect Wes at the smaller size showed Dr. Hayes with both pins clear of the Baltic strap and seal. Inspect outfit listed the pictured pieces. Two Escapes returned to the respective Inspect button.
- **Travel Rewards.** With two seats and reduced motion, chose Frank → Boxed beard and Ellis → Braided beard from the Soviet rows by keyboard. Frank’s smile stayed clear and Ellis’s braid ended over the shirt inside the print. In the full Cabaret reward, June at 1728 and Sylvie at 1440 kept both eyes behind the Bauhaus and Cannes frames among the five small prints. Sideburns appeared separately on felt. With Simone in Paris, returned HTTP 503 for `face-simone` on Play Region at 1440 and `female-dinner` on Play Passport at 1728. Retry travel art held focus while blocked. Restoring the file and pressing Enter brought back the Europe case and Monte Carlo poster respectively. Continue returned to the launcher.

## Shared movement and voting

In Table and One screen, Drive or ferry → Enter took Pia from Washington by pink Roadster to Atlanta. In One screen at both sizes, early Undo returned her to Washington with four actions and no drive in the log. Repeating earned the last stamp. In a separate three-client room Basil covered Ben and Gia. Petra drove while Willa watched. Blocked `male-captain` on the host only. Retry after release showed the same Dr. Mercer poster as the guests. The braid fell over the gold collar and Inca sun sat between the buttons above the sash. Key Largo was loose. Petra used Inspect board → Undo while the others had the reward. Their posters closed and the drive disappeared.

On the first departure one 1440 White frame showed blank navy hand faces with the bottom labels intact. The next sample showed the printed cards. On warm drives to Toronto and Atlanta all eight hand canvases changed, but 4×4 pixel samples matched across replacement. I could not repeat the flash.

In upkeep four people requested the seats above and approved each handover. Pink and White each confirmed, withdrew and confirmed again at both sizes. The strip used the connected names in text and canvas labels. The lobby retained the saved names with “Played by” for teammates. All four reached January attempt two with the same faces and fresh Waiting labels.

Vote portraits measured 40×48 and 48×58. The captain’s cap and red scarf stood apart from the pompom and yellow scarf. June’s dark hair receded against navy, but her outline, glasses and bare shoulders differed from Frank’s hat and shearling. Black, Green, Pink and White fills against the panel measured 1.00, 2.99, 3.73 and 12.34 to one from computed sRGB. The shared one-pixel rim measured 10.05 to one and made Black visible. Names and Waiting measured 12.75 to one, ✓ Finish 7.93 to one.

## Keyboard findings and scope

1. In [Pieces](../../apps/ui/src/routes/debug/pieces/+page.svelte), open a model, Escape and immediately Enter. At both sizes the reopened dialog could end up with only Close. On White Roadster at 1728, Enter followed Escape by 15 ms. The old close event arrived 273 ms after the new click with the dialog already open and cleared the selection. Waiting before reopening worked.
2. In [Budget](../../apps/ui/src/lib/resolution/Budget.svelte), Finish upgrades → Tab from Review → Enter on Confirm finish. On both Pink and White guests focus went briefly to Finish upgrades, then to the body when the vote arrived. On White the button lost focus 55 ms after regaining it. Tab reached Withdraw and Enter returned to Budget. The host focused the waiting paragraph.

No controls, anchors or motion changed. The [motion inventory](../design/motion.md) still applies. This extends the [fit survey](portrait-surfaces.md), [placement](portrait-placement-check.md) and [cabinet](swatch-handoff.md) checks. The fitted pilot close-ups came from the actual textures. Only the Roadster traveled in play. No exhaustive accessory permutations, archive recount, replay or campaign run. All six root checks passed with 196 tests.
