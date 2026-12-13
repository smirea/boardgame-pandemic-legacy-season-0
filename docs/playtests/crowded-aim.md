# Roofs, portraits and passing vehicles

December 13, 2026 · C03, C07, C08, V02, V04 · October and December spoilers

I started at `c78581c3` with the built app, a loopback server and disposable browser profiles. All positions came from seed 42 Table fixtures with normal hands. The staged October copies passed the engine's invariant checks.

## Measuring a roof

I normalized the safehouse GLB to 24 mm high, applied the miniature's 1.07 scale and −0.45 rotation, and projected its vertices from the resting camera onto the sheet at the base's fold height. RoofSlate also contains the foot of the model. I measured the center of the projected bounds of its upper vertices above 17 mm. The ridge rises to 21.72 mm. The placement search checks the centerline through the full 25.68 mm height, including the chimney. Checking both ends keeps intermediate points on the same side of the city bisectors.

- Put four October operatives, the three Allied vans and a permanent house in Osaka. The roof was 4.50 sheet units closer to Tokyo. Now Osaka is closer by 4.88. The roof at (1058,319) returned Osaka.
- In the final-decisions lab, return to the map. The Washington roof was 3.18 units closer to Toronto. At (253,298) the house and at (351,318) Pursuit both returned Washington. The December CIA house in Los Angeles had also favored San Francisco by 5.75 units.
- Repeat the [three-house rehearsal](medallion-clearance.md#safehouses-displaced-by-vans-and-stands) with the existing threats. With equal fleets, the permanent sticker constrains Tokyo more than Pyongyang. Fitting Tokyo first changed the two upper roof bounds from 8.5 units of horizontal overlap to a 3.7-unit gap. Both roofs and vans remained reachable. The Baghdad house moved west and still sits close to the van.

Across 48 cities with zero through four operatives and zero through three vans, all 960 permanent house bases and upper roof centers were nearest their city. Rome needed a slot between grid points. The 25 milestones and 25 scenarios, using four seats or the last supported roster, still yielded 2,692 placements. Comparing by location and piece, no agent, Pursuit or van changed position. The print, leader, rim and frame exclusions are unchanged. The measurement excludes hover enlargement and shadows.

## Through the transparent part

In the three-house copy, add North America and Asia Satellites and deduct two from supply. In built Table & Turns and One screen at 1440×932, hover (1078,274) until the Tokyo pair fans out, then move to the eye at (1114,252). Before the change I saw HAYES. Afterward I got Tokyo and two surveillance. Clicking offered Coordinate for Tokyo. At (259,318) the North America cone used to precede the Washington roof on the ray and suppress its hover. Now the permanent house responds. Repeat at 1728×1117 with (1294,329), (1337,302) and (311,382). Both sizes fit the document. I used ordinary motion at the smaller size and reduced motion at the larger.

In the [Los Angeles start](traveler-aim.md) I typed syd, confirmed Drive or ferry, requested Undo after 110 ms and clicked the projected Sydney center after a further 600 ms. Both clients at both sizes offered Sydney with four actions back in Los Angeles. In a private room the host at 1440 got Sydney orders and an observer at 1728 got Sydney inspection. I disabled external ICE servers for this local pair. The expanded Washington portrait at (328,283) opened Agent 4. Empty parts of the cutout over the stand can now give Washington orders instead.

For two ordinary-motion samples I exposed the raycaster in a browser response and held a frame during the crossing. The pilot over open water at (328,394) opened Agent 2. In October with Agent 2 starting in Los Angeles and three cubes in Havana, the ray at (240,446) hit ferry brass, an eye and the map. The map point (333.50,495.21) was outside the city targets. Hover returned Bogotá with three surveillance and clicking opened Coordinate. I resumed the animation after each sample.

No new control or motion path. The same pawn sails from its stand to Sydney and reverses from the current position on Undo. The same house moves from reserve or its prior location into the revised slot. I reopened the saved October table from Continue at 1728. The pieces appeared in place and the Washington and Tokyo hovers still worked. I also checked the December Sabik van, Los Angeles badge and house at both sizes. All six root checks passed, including 223 tests. I did not cover every vehicle, stacked board state or intermediate frame.
