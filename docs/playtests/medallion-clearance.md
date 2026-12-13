# City rim and label clearance

December 13, 2026 · C03, C07, C08, V02, V04 · Prologue, October and December spoilers

Starting at `230fd720`, I ran the production build on a private local server with disposable Chrome profiles. All backups came from `tableFixture` with four seats, seed 42 and no hand filling. No earned saves or shared rooms were used.

## Print and pieces

In isolated placements the old two-eye row entered the normal 20-unit rim in 43 cities. The target footprint crossed the leader in New York, San Francisco, Baghdad, Pyongyang and Tokyo. A safehouse could cross Delhi's diagonal leader. The former hover geometry started at 20.04 units, inside the heavy stroke.

The painter, placement search, legal and risk rings and hover now share the heavy stroke's 21-unit outer edge. The search measures from the city center to the closest point of each rectangle. It protects all six raised leaders and leaves the corners outside the circle available. In Chrome with 800 21px Saira Condensed and 0.15px spacing, WARSAW measured 73.16 units plus seven for the strip. The old name reservation was 68. The new one is 82.

I checked isolated safehouses, eye rows, three-cube groups, incident markers, Centers, targets, agents and vans across all 48 cities. The reserved rectangles fit without crossing the normal rim or a leader. Review found the original safehouse rectangle understated the model. See the corrected measurements below. With two people and a permanent safehouse, one through three vans per city gave 288 centers nearest their own city. These are sheet measurements. They cannot prove full separation between every model, sticker, shadow and neighboring group.

## At the table

In Renderer → Opening, use F8, Tab to the map, reset the prefix with Right and type up to five letters in pack order. Alternate Enter and Space. Compare the output with the name and measure the center of the aim button against the projected city. Click each projected medallion and printed name separately, rounding to CSS pixels.

| Viewport | Keyboard | Medallions | Names | Maximum center error |
| --- | ---: | ---: | ---: | ---: |
| 1440×932 | 48/48 | 48/48 | 48/48 | 0.020 px |
| 1728×1117 | 48/48 | 48/48 | 48/48 | 0.018 px |

In Table & Turns and One screen I loaded both December crowded scenarios and an October play copy at both sizes. In October, place one operative in Karachi with three agents and three operatives in Washington with Pursuit. Leave Washington's permanent safehouse. Give both cities two surveillance, clear exposure and cubes there and balance the supplies. The staged world reported no violations. Both threats sat east of the stands. Both names remained legible. The stands themselves still occupy the city centers. The eye pairs sat below the names. Washington's eyes sit southeast of its stand, apart from Havana's row.

In December the six edge signs remained legible. In Sabik at 1440, hovering the van at (121,291) returned San Francisco. The agent count at (100,395) and the safehouse at (125,347) returned Los Angeles. At 1728 scale these points by 1.2. The shared Los Angeles stand overlaps its own disk. Expanded portraits can temporarily cover nearby print.

Hover the Karachi badge and Washington Pursuit at (846,325) and (350,318) at 1440. Hover the respective eyes at (795,364) and (304,360). At 1728 scale the points by 1.2. Both threats and both rows returned their own city's counts. With Sydney focused, shrinking the window from 1728 to 1440 kept Sydney selected.

## Live inspection and travel

In One screen, import Prologue play, select Retrieve Project MEDUSA Sample → Show all on map and enable reduced motion. At each size, type each city, open with Enter, read the inspection title, close with Escape and click the recorded aim center. All 48 names matched the keyboard readout and both inspection titles at both sizes. The measured documents fit their viewports.

In separate Prologue backups change only the active player's location. At both sizes in Table & Turns and One screen, the log showed San Francisco → Tokyo → San Francisco → Saigon → San Francisco and Los Angeles → Sydney → Los Angeles. I clicked the outbound medallions and used typeahead and Enter for the return. I used ordinary motion at 1440 and reduced motion at 1728.

Undo about 110 ms after confirming Sydney by keyboard restored Los Angeles and four actions. In both ordinary-motion sessions, retrying the Sydney center shortly after Undo (600 ms wait before aiming) opened Agent 2's profile with Los Angeles displayed. Waiting 2.7 seconds before aiming let the same click at (1123,638) offer Drive or ferry. The reduced-motion retry worked after the short wait. The in-flight hit belongs to the traveler interaction and remains a follow-up for the motion owner.

No controls, bindings, keys or motion paths changed. The same miniatures move from reserve or their previous slots to the revised sheet locations. The hover ring draws around the same center. Travel still connects stands and Undo returns to the original stand. Quiet imports placed the pieces directly.

All six root checks passed, including 219 tests. The build retained its chunk size warning. I did not exercise multiplayer, every cargo combination or every animation frame.

## Corrections after review of `5fa98875`

The original search checked the middle of the surveillance row. In crowded December CIA, the eastern Los Angeles eye ended up nearer San Francisco. The displaced San Francisco Center touched the three-agent badge. The layout now checks both ends of a row and leaves room beside a threat when it must sit beyond the name. One through three eyes in every isolated city gave 288 individual centers nearest their own city. I repeated the van measurement with the same 288 correct results.

In both December starts the two movable Los Angeles eyes and count sit together below the name and above the Sydney sign. In CIA, hover (51,395), (65,395) and (100,395) at 1440. All three returned Los Angeles. The Center northeast of San Francisco at (126,270), the three-agent badge at (126,296) and the eye at (79,271) returned San Francisco. The Los Angeles safehouse at (110,323) sits close to the van at (123,349). Both were separately reachable. I repeated those hovers at 1728 with the points scaled by 1.2.

For both safehouses I replaced the 17-unit half-width and half-height with the rotated base bounds plus the projected displacement of the roof. I measured the convex hull of the normalized and rotated GLB vertices projected from the resting camera onto the plane at each city's fold height. Across the 48 isolated placements the nearest hull edge was 23.66 sheet units from its center in Santiago. Washington measured 27.46, Tokyo 30.60 and Sydney 28.77. This approximation excludes shadows and motion.

To check the actual roofs, put all four October operatives in Novosibirsk, add temporary safehouses and contamination in New York, San Francisco, Baghdad, Delhi, Pyongyang and Tokyo and adjust supplies. The copy reported no violations. In Table & Turns and One screen at both sizes the six raised leaders and heavy rims were visible beside the blue roofs. The permanent white safehouse in both December starts cleared the west arc of Washington. In packed October, Pursuit takes its slot first and stays east of the stand.

I repeated both 48-city sweeps, both crossing sequences, Sydney Undo and the six root checks after the corrections. All passed, including 219 tests. Separately I ran the placement calculations across all 25 milestones and 25 scenarios at seed 42, using the last supported seat count for scenarios with a roster restriction. All 2,692 placements completed and every eye and safehouse center was nearest its own city.

## Safehouses displaced by vans and stands

Review of `57bef3d8` identified a gap in the fleet measurement. The projected footprint midpoint could be on the correct side of a city boundary while the model's base was across it. I reproduced 20 misplaced bases in 144 placements with two operatives, a permanent safehouse and one through three vans. Checking the base as well as the midpoint reduced that count to zero. Across zero through four operatives and zero through three vans in every city, all 960 safehouse bases and 1,440 van centers were nearest their own cities. The 50 seed-42 fixtures again yielded 2,692 placements with no misplaced eyes or houses.

In October play, put two operatives in Baghdad and two in Tokyo. Give Baghdad, Pyongyang and Tokyo Allied 1, 2 and 3 respectively. Add permanent houses in Baghdad and Tokyo and a temporary one in Pyongyang. Adjust the house and sticker supplies. The copy reported no engine violations. I also cleared agents, cubes and exposure at those cities in a separate rehearsal and returned agents and cubes to supply.

At both laptop sizes in Table & Turns and One screen, the white Baghdad roof returned Baghdad at (774,314), the blue Pyongyang roof returned Pyongyang at (1033,308) and the white Tokyo roof returned Tokyo at (1054,301). Scale the points by 1.2 for the larger view. The two eastern roofs touch in this packed arrangement. Both remained individually reachable, as did their vans at (1040,290) and (1126,292). No document scroll. I rechecked the December CIA and Sabik clusters and ran all six root checks again, including 219 passing tests.

## Combined check

On `f753cd3a` in built One screen at both laptop sizes I repeated the three Sabik December hovers above. The van returned San Francisco. The agents and safehouse returned Los Angeles. In Table at 1440 I also checked the agent badge. In One screen at both widths the keyboard aim for New York reached the marked contaminated city and offered the correct Airlift confirmation. No document overflow. Early Undo input is a separate check.
