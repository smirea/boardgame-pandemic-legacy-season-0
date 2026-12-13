# Hair, hats and the edges of a portrait

December 13, 2026 · F01 F02 C04 V02 · base `d9ad9029` · 1440×932 and 1728×1117

## Wardrobe

In built Debug → Wardrobe choose Simone, then Compare → Hats. Before the fix Ponytail · No hat had 16 pixels with alpha above 127 on the left edge of the 116×118 bitmap. The curl ended against that edge. After fitting, the first such pixel was in column 2. Focusing the cell and pressing Right moved focus to Ponytail · Beret.

Choose Pageboy · Picture hat, Greatcoat and no pins. Open Passport. The 268×322 studio print used to lose about 28 source columns on each side when covering 263×400 and 315×480. The new 268×408 canvas follows the measured opening. Both tips of the brim and the bow are visible. Inspect outfit took focus and showed the larger poster. Back in Wardrobe choose Ribbon braid · No hat with the same coat and Rose alone. The pin sits below the tied end on the lapel. Pin order, spacing and size stay together when the hair requires a lower position.

For the thumbnail sweep, load the built portrait module on the Wardrobe page. Use each person's 20 compatible cuts with no hat and all nine compatible hats, then repeat the five women's sets with Gold hoops. Draw the canonical face crop at half resolution into a padded canvas, skipping only its outer rectangle. Count pixels with alpha above 127 beyond the intended 116×118. This includes Ellis with Gold-bound locs and Fedora, and Vera with Champagne bob tucked behind her earring.

All 3,400 had zero such pixels outside. This measures the fitted silhouette, including accessories, before any page CSS. It does not check every combination of props or judge layering inside the face.

## Table and One screen

Use an isolated profile and a synthetic four-seat `january-play` save, seed 42. Stamp all 48 cities on all 12 booklets in January attempt one, call `recordSharedSections`, then preview-fit Allied looks. Pink is Sylvie with Ribbon braid, no hat and Greatcoat. White is Ellis with Gold-bound locs and Fedora. Black is Simone with Ponytail and Green is Vera with Champagne bob, both uncovered. Use Day suit except for Pink. Load through `__season0.loadSave` in Table & Turns first, then Continue → Import a backup → One screen on Home.

Capture the settled 320×320 offscreen pilot canvases. Originally the cream rim crossed Sylvie's bow and Ellis's locs. The fitted prints show the ends of both. Also inspected Ellis uncovered and Sylvie in Picture hat. For the four saved looks I matched the pilot PNGs to the built painter and used the face plate transforms to align transparent head prints with the pilot circle. At alpha above 127 the closest pixel centers were 4.1 px inside the cream rim for Sylvie and 3.8 px for Ellis. Both retained 0.92 bitmap pixels per drawing unit, the original scale. These details are easiest to see on the texture itself.

At both sizes Drive or ferry took Agent 3 from Washington to New York. Undo restored Washington, four actions and the prior log. In One screen focus returned to Drive or ferry after travel and Undo held focus after reversal. Also took Commercial flight to Johannesburg and reversed it at both sizes before the last refinement to balance opposing hat and hair limits. Repeated the final 1440 One screen run in a same-origin 1440×932 frame when the preview window stopped resizing. Document dimensions matched the viewports.

No new control, moving object, cue, interruption handling or save change. The existing [pawn path](../design/motion.md) carries the fitted portrait on the vehicle between cities. All six root checks passed with 222 tests. No multiplayer or earned campaigns. No visual tests committed.

## Combined frames

After `39a23b14`, in built Wardrobe, I captured alpha on the 348-square hair prints immediately before the shelf trimmed them. Cycling all twelve operatives showed no edge pixel above half opacity on any of their twenty cuts, including Ponytail and Ribbon braid. The [earlier sweep](portrait-fit-sweep.md) measured ten affected shelf prints. This check excludes intentional close-ups of skin for marks.

On both laptop sizes all 200 Simone Compare → Hats portraits painted at 116×118 with no edge contact above half opacity. The uncovered Ponytail had two clear columns on the left, Ribbon braid three rows below. I inspected Ellis in Day suit with Tango rose and Simone in Pageboy, Picture hat and Greatcoat with the same flower. Both passports used the 268×408 print, keeping the petals and both brim tips visible. This checks the actual draft photo and complements the earlier pilot and issued-booklet runs. No document scroll.
