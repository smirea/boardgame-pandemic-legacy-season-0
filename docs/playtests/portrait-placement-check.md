# Cheeks, lapels and the passport photo

December 12, 2026 · F01, F02, C04 · First three findings in `4bfa7ca:docs/playtests/portrait-surfaces.md`. Started from `4fc6a136` on `portrait-placement-fixes`.

## Wardrobe

Used the built UI in a disposable Chrome profile on the worktree server. Reproduced Frank's anchor running through the boxed moustache, pins on the crossed glove and a photo ending partway through the pins. Used the real shelves, Close-up and Compare. For collection checks I dispatched pointer moves over the shelf choices and inspected temporary contact sheets from the mirror and Compare canvases.

- Tried Anchor tattoo on all 12 bare faces, then Aviators and all nine facial hair choices on each of the seven men. Checked all seven frames on Frank with Boxed beard. His flukes now clear the beard and the ring stays below the lens. Checked Braided beard, Sideburns and Walrus at enlarged scale. Checked all five cheek details on Frank and Simone. A second adjustment kept the wider marks clear of Frank's hair when shaved and off Simone's smile.
- Tried one through seven pins in shelf order on Frank and June across the 17 garments including Day suit. On Aviator both clusters stay on the jacket above the glove. The bottom dragon clears the Cabaret belt. Checked June's Night flight buckle and Frank's Glacier harness. Rechecked both Admiralty cuts in the passport after reducing the seal on the left. Rechecked June's Baltic and Frank's Macintosh at each count after moving the outer pins inward.
- Viewed all 204 seven-pin outfit cells. Right then Enter from Frank's Macintosh fitted Otto and returned focus to Compare. Checked the 2,400 hair and hat cells in overview for gross silhouette changes. All 12 grids had 200 painted head canvases. These small views cannot establish fine hairline clearance. No source plates changed.

## Signing and issued booklets

In Table & Turns loaded disposable four-person seed 42 `january-forge` and `january-play` saves with all 48 January stamps on each booklet. Used `applyFitting` on Allied for Frank, June, Ellis and Sylvie with the combinations from the original findings. Wardrobe validation passed and the world had no invariant violations. No earned saves or external relay.

At **1440×932 and 1728×1117**, removed Rose and put it back with Enter. Opened Passport, entered Frank Tanner, used Shift+Tab and Enter to inspect and Escape to dismiss. The fitted drawing appeared beside the names. Focus stayed on Inspect outfit and the photo stayed at 263×400 and 315×480 respectively. Signed Frank, inspected June, signed the other three, reopened June from review, inspected again and filed all four. The next Legacy draw was available. The photo and review both showed Swallow and Rose on Frank, Clipper and Paper crane on June.

In play opened Agent 2, turned to the next page, returned to Identity and inspected the outfit. Wardrobe retained both pins, Screen siren, Emerald veil, Rose window, Gold hoops, Cabaret and Tango rose. Two Escapes returned to Inspect Agent 2. No document scroll on either axis at either size. The final adjustment to bare smiles and moustaches was rechecked in Wardrobe. The signing rehearsal used the unchanged boxed and braided fits.

## Framing and motion

The mirror keeps its original framing. The photo uses spare headroom above uncovered hair first, then widens the view only as needed for the lowest fitted pin. With a tall hat and seven low pins the face is smaller. The photograph still crops the lower body and outer shoulders. Inspect outfit shows the complete drawing. Right-side decorations move the seal to the lower left. Checked both low dresses, the split Admiralty groups and right-side Glacier. Pin orders beyond the original pairs and shelf order were sampled only through individual fittings.

No control or motion path changed. The shelf preview repaints in the mirror. The booklet still travels from Passport to the open spread, the inspection slip rises at the photo and dismissal leaves the spread in place. Sampled intermediate frames during opening, inspection, signing and the live booklet entrance. Saw the correct wearer during travel and focus on the next seat after signing. With reduced motion at both sizes reversed Close-up quickly and dismissed inspection immediately after Enter, then reopened the seven-pin outfit. It settled to one drawing and the selected look survived dismissal. No cabinet loading or vote changes in this pass.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (193) and `bun run build`. This covers the reported placement cases. It leaves other F01 surfaces and the remaining two original findings to their owners.

## December 13 · Neon XHigh review of `beb27a0b`

Neon cleared the cheek fits and raised four placement issues. Reproduced three in the built Wardrobe. The uncovered Beehive was flat at the top on Helen with Cabaret and Clipper. The Baltic strap ran under Pearl dragon on June. Swallow lost its tail at the left edge of Frank’s Greatcoat photograph. The painter now limits the lift to the space above the fitted hair using the same scale and slope as the drawing. Separate Baltic and Greatcoat anchors keep the pins between the strap or buttons and the photo edge.

Rechecked the following in the built app.

- At both sizes compared Helen in Cabaret, June in Baltic and Vera in Bordeaux with uncovered Beehive. The photos showed space above the crown and complete pins below. Checked Frank with a single Swallow. In the mirror tried one through seven pins on Frank’s Greatcoat and Simone’s Baltic. On June’s Baltic also used Inca sun, Pearl dragon and Blue morpho in that order. The pins cleared the leather strap. Paper crane cleared the Greatcoat button.
- Could not reproduce the fourth finding, a reported seal overlap on June’s Admiralty. In enlarged captures at both sizes, the existing 30% left seal ended short of Inca sun and Pearl dragon with all seven pins in shelf order, with Emerald veil and without a hat. Also checked Screen siren at 1440. The hat made no difference to the lapel positions here because the last anchor already fits inside the original photo depth. Kept that seal placement.
- Repeated the four signatures and filing, this time with June in uncovered Beehive and Cabaret, Ellis in Greatcoat and Sylvie in Baltic with three pins. Inspected June and Sylvie by keyboard. Checked June’s opening frame, signed review and issued booklet from January play at both sizes. Her hair and both pins remained in the photo. Escape returned focus to Inspect Agent 2. Both documents matched the viewports. All six root checks passed again with 193 tests.

The review covered the first implementation. The builder verified these corrections locally.

## Integrated signing

In the combined build through `dc29db9d`, I staged the same four outfits and 48 stamps per booklet. Wardrobe validation, backup parsing and world invariants passed. At both sizes in Table & Turns and One screen I took Rose off Frank, replaced it, opened Passport and inspected the whole illustration. The cheek mark cleared the beard. Both pins sat on the jacket. I blocked Clinic Planner's occupation image and tried Retry images with the block in place. Focus stayed on Retry images. After unblocking and pressing Enter the selected Research Assistant took focus. Escape returned to Change occupation.

Signing immediately moved focus to Agent 2. The first frame with the new cabinet had all 77 drawings at full local opacity, zero waiting. It arrived 237 ms after sampling started in Table, 226 and 221 ms in One screen. The sampling interval ran for just over a second. Inspect outfit on June showed the whole Cabaret illustration at 192×294 and 230×353, including Clipper and Paper crane. No document overflow. This was a targeted check of [the cabinet handoff](swatch-handoff.md) together with [print recovery](asset-retry-check.md).
