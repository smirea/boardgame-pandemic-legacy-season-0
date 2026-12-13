# Roofs, portraits and passing vehicles

December 13, 2026 · C03, C07, C08, V02, V04 · October and December spoilers

I started at `c78581c3` with the built app, a loopback server and disposable browser profiles. All positions came from seed 42 Table fixtures with normal hands. The staged October copies passed the engine's invariant checks.

## Measuring a roof

I normalized the safehouse GLB to 24 mm high, applied the miniature's 1.07 scale and −0.45 rotation, and projected its vertices from the resting camera onto the sheet at the base's fold height. RoofSlate also contains the foot of the model. I measured the center of the projected bounds of its upper vertices above 17 mm. The ridge rises to 21.72 mm. The search checks the base and projected ridge with two sheet units of clearance. The footprint also allows for the brass finial at 25.68 mm.

- Put four October operatives, the three Allied vans and a permanent house in Osaka. The roof was 4.50 sheet units closer to Tokyo. Now Osaka is closer by 2.65. The roof at (1132,311) and van at (1129,331) returned Osaka.
- In the final-decisions lab, return to the map. The Washington roof was 3.18 units closer to Toronto. At (253,298) the house and at (351,318) Pursuit both returned Washington. The December CIA house in Los Angeles had also favored San Francisco by 5.75 units.
- Repeat the [three-house rehearsal](medallion-clearance.md#safehouses-displaced-by-vans-and-stands) with the existing threats. The upper roof bounds previously overlapped by 8.5 units horizontally. The Pyongyang house now sits west of its city at (986,269) and Tokyo northeast at (1123,252). Baghdad at (774,315) clears the van at (714,350). I checked all three roofs in One screen at both sizes.

Across 48 cities with zero through four operatives and zero through three vans, all 960 permanent house bases and upper roof centers were nearest their city. Rome needed a slot between grid points. The 25 milestones and 25 scenarios, using four seats or the last supported roster, still yielded 2,692 placements. Comparing by location and piece, no agent, Pursuit or van changed position. The print, leader, rim and frame exclusions are unchanged. The measurement excludes hover enlargement and shadows.

## Solid clearance after review of `79252142`

The first pass used the finial for the ridge and changed van order. I reproduced 105 cases with a van body vertex inside the house body bounds or a RoofSlate vertex inside the van body bounds. I used the normalized meshes after scaling, rotation and translation to the folded sheet. The three-house copy included 750 such vertices in Baghdad. In December CIA I counted 282 in Los Angeles.

I restored the original fleet order. The house takes the largest of six sizes that clears the parked vans, including vans in neighboring cities. Its size follows the existing transfer progress from its previous slot to its new one. The 960 positions used 70–100% size. All 720 van-bearing cases and the staged fixtures gave zero intersections by the same measure. The tightest projected roof margin across the 960 positions was 0.49 sheet units. A separate sweep of 654 ordered city pairs within 180 sheet units, two operatives each and one to three vans apiece, found a placement for every house.

In December CIA, hover the Los Angeles house at (61,397), the van at (124,348), the two-agent badge at (100,395) and San Francisco's three-agent badge at (126,296). In Table & Turns and One screen, the house and van both returned Los Angeles at 1440 and at 1728 with coordinates multiplied by 1.2. The house sits above the Sydney sign and the eyes above the van. No document overflow.

I also placed four through nine vans in each city with zero through four operatives. If a fifth or later van would fill the last compact house slot, the layout reserves that slot and tries the van again. All 1,440 cases cleared the house–van vertex check. The nine-van Osaka house at (1132,312) still responded in Table. Vans can overlap one another in dense stacks. These checks do not prove separation of every pair of models or every combination of neighboring fleets. If no size can clear all neighboring fleets, the smallest house retains the existing overlap scoring so the table can still load.

## Through the transparent part

In the three-house copy, add North America and Asia Satellites and deduct two from supply. For the portrait check after the layout correction, remove the Tokyo house and return its miniature and sticker to supply so the eyes sit in the original position. In built Table & Turns and One screen at 1440×932, hover (1078,274) until the Tokyo pair fans out, then move to the eye at (1114,252). Before the change I saw HAYES. Afterward I got Tokyo and two surveillance. Clicking offered Coordinate for Tokyo. At (259,318) the North America cone used to precede the Washington roof on the ray and suppress its hover. Now the permanent house responds. Repeat at 1728×1117 with (1294,329), (1337,302) and (311,382). Both sizes fit the document. I used ordinary motion at the smaller size and reduced motion at the larger.

In the [Los Angeles start](traveler-aim.md) I typed syd, confirmed Drive or ferry, requested Undo after 110 ms and clicked the projected Sydney center after a further 600 ms. Both clients at both sizes offered Sydney with four actions back in Los Angeles. In a private room the host at 1440 got Sydney orders and an observer at 1728 got Sydney inspection. I disabled external ICE servers for this local pair. The expanded Washington portrait at (328,283) opened Agent 4. Empty parts of the cutout over the stand can now give Washington orders instead.

For two ordinary-motion samples I exposed the raycaster in a browser response and held a frame during the crossing. The pilot over open water at (328,394) opened Agent 2. In October with Agent 2 starting in Los Angeles and three cubes in Havana, the ray at (240,446) hit ferry brass, an eye and the map. The map point (333.50,495.21) was outside the city targets. Hover returned Bogotá with three surveillance and clicking opened Coordinate. I resumed the animation after each sample.

No new control or motion path. The same pawn sails from its stand to Sydney and reverses from the current position on Undo. The same house moves from reserve or its prior location into the revised slot. I reopened the saved October table from Continue at 1728. The pieces appeared in place and the Washington and Tokyo hovers still worked. I also checked the December Sabik van, Los Angeles badge and house at both sizes. All six root checks passed, including 223 tests. I did not cover every vehicle, stacked board state or intermediate frame.
