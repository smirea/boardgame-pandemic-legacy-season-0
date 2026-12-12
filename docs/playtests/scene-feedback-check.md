# Scene feedback · December 12

Partial A02, C03, C07, D04 and V04. Served the built app with `bun run start` in this worktree. Used an incognito browser at 1440×932 and 1728×1117. Document dimensions matched both viewports. No external submission.

## Renderer

At `de3b21f`, Delhi's target missed its offset name and reported line 151 inside `edgeSigns`. In Opening, only two of the four visible Washington portraits appeared in the resting capture.

The [scene](../../apps/ui/src/lib/scene/DeskScene.svelte) now identifies printed cities by [mapTexture.ts](../../apps/ui/src/lib/board/mapTexture.ts) and the type-checked export `paintCityMarker` in their data. Projected objects use the rendering file as their source. The Vite preprocessor can supply line numbers for DOM attachments, but these targets exist only during capture.

- Opened the Feedback editor locally with `__feedbackEngine.present()`, clicked the picture and compared selections against `__feedbackEngine.capture()`. Opening yielded 48 labels and 47 exposed medallions at both sizes. Washington's stand covered its medallion. Selected Delhi's label and medallion separately, Tokyo's raised label, the four portraits, the exposed edge of the stand, and the first threat numeral and its ring.
- In Free play, clicked the deck, held card and discard area across a resize. The deck reported 48 then 47 cards without the next identity. The moving card initially reported only HeldCard. Tokyo appeared face up and remained in the discard. The cup and ashtray had their own sources.

## One screen

Imported four-seat seed 42 fixtures from `tableFixture` through Home → Continue → Import a backup. These were staged saves.

- **Prologue, turn 1.** Tabbed to the map and typed ATL. After closing Feedback the map regained focus at Washington. Aiming again and confirming Drive or ferry with Enter spent one action. The green pawn and city data moved to Atlanta. Undo returned the operative to Washington. Clicking Atlanta after capture opened its orders. With the table menu covering play, no projected targets remained.
- **Crowded December, CIA, turn 17.** At both sizes, separate editor clicks selected Moscow's medallion, label, three-agent piece, surveillance eye and numbered disease cube, plus the Los Angeles Allied van. Data included the cube count of three and team `allied-1`. Also selected Warsaw's Exposed sticker, San Francisco's Control Center, the European satellite and the box. Back-facing piles identified only the card backs and counts. After Escape, clicking Moscow offered a flight. Cancel kept four actions.
- During editor capture a DOM observer saw 151 temporary targets in Opening and 326 on the settled December board. All had pointer events disabled and no tab stops. The canvas read saw zero overlays, as did the desk after capture. The local export list stayed empty.

**Follow-up for the lead.** In Opening at 1440×932 the transparent keyboard button in [CityAim](../../apps/ui/src/lib/scene/CityAim.svelte) won the editor pick at (317, 332) over the middle of the shared stand. The stand was selectable to the side. Closing Feedback also resets an unconfirmed keyboard aim. Remote delivery, network play and exhaustive animation frames were outside this check.

## Review corrections

Reproduced both findings from the independent review of `00c911a`. In Renderer → Free play, a double click on Draw at quarter speed exposed Tokyo in the discard data while its back still faced the camera. After the fix, captures at 180° showed only the discard location and count at both sizes. The face-up held card still identified Sydney.

In Free play at 1440×932, the Paris portrait left only 33.2 pixels of London's label and 63.1 of East Berlin's selectable. Sampling the portrait's transparency restored 50.4 and 75.5 pixels respectively. Also imported a copy of crowded CIA December with solo operatives staged in Paris and Calcutta. A sleeve touching one edge still removed Calcutta's printed Control Center, so capture now checks whether the center of the print remains visible before dropping it. At both sizes, picked the exposed ends of both labels and separately selected Calcutta's print, miniature and operative. After closing Feedback, clicking London opened its orders.

## Keyboard aim and capture

The integrated Renderer opening at 1440×932 and 1728×1117 reproduced the conflict. Clicking the shared stand at (317, 332) or (380, 399) selected the resting keyboard control for Washington. Hiding that control from capture while unfocused made both clicks select the stand. Delhi's name, its marker and a portrait each selected their own component.

With the map control focused, typing D then E aimed at Delhi. Opening the editor and pressing Escape returned focus and aim to Delhi on both laptops. An arrow key still moved to the next city. Neither window scrolled. I closed the editor without sending feedback.
