# The unfolded table · December 18, 2026

Rehearsed the built game with the repo's isolated Chromium harness. Used touch input at 951×669 and also 852×555 to allow for browser controls. Ran separate safe-area checks with 72px on either side and 20px along the bottom. The table and the two desktop sizes below had zero document scroll. These are CSS viewport and input checks. Safari, physical handling on the Duo and sustained hardware frame rate remain unmeasured.

## Landscape touch

Use `/debug/table`, four players, seed 42, full view. Start at Prologue, Turn 1 with filled hands.

- All four seats stayed identifiable. Tapping a teammate's stack spread the cards. Holding a City card lit its city and exposed Commercial flight. Holding the Threat pile showed 39 risk labels. Holding an unavailable flight explained the refusal. None spent an action. After focusing another button, holding and releasing over a pile initially drew a card. Fixed the focus change in the engine and verified the next ordinary tap still drew.
- Pinched into Europe, panned and held Rome. Returning to fit and tapping Atlanta opened the ring without moving. A temporary rotation showed the landscape reminder. Turning back preserved the open ring and the game state. Drive moved from Washington to Atlanta, leaving three actions. With Drive chosen first, tapping off target spent nothing and a marked destination worked directly.
- Share intel exposed seven cards in the teammate's hand. Tapping a highlighted card reached the spend confirmation, then Cancel left the game unchanged. Pinching and panning during an Event kept its aim. At the short size the marked city reached 48px at full pinch. Targeted Cairo and canceled without playing the Event.
- Used Ping on the guide without opening it. Drew from the supply area, erased part of a line, cleared and left drawing mode. Ended a turn and confirmed. Held each live pile without drawing, tapped the Player pile for the pair, then tapped the Threat pile twice. The next agent had four actions.
- Switched from held card to mouse hover over Threat. The card actions cleared and the odds appeared. In Undo tribunal, approved for the first seat by touch, then for the remaining local seats by mouse. Unanimity returned the agent to Washington with four actions. This used one local browser.

## Beyond the turn

- At 852×555, started with four people, advanced the opening dialogue, flipped all nine Threat cards, dealt from the five funding choices and chose the temporary roles. Kept the red pile exposed alongside the lesson. Finished the four optional teaching steps and drove to Atlanta.
- In January, held a wardrobe item to preview, tapped to apply, browsed the occupations, picked Clinic Planner and signed. Used touch strokes for the scratch and burn steps. Checked the debrief and the docked budget alongside the map.
- In December, inspected the extra tracks, guide and files. Opened credentials for the unlocked passports and turned through both register pages.

## Desktop and idle rendering

At 1440×932 and 1728×1117, inspected four full hands, the familiar single top row, right rail and hand rail. Mouse hover showed 39 risk labels. Used wheel zoom, D and R, clicked Drive and Atlanta, then pressed Z. Washington and four actions were restored at both sizes.

At an emulated 3× pixel ratio, the 879×649 safe area used a 1758×1298 WebGL buffer. Counted WebGL draw calls for 1.45 seconds after settling. The count stayed flat at rest, after pinch, pan and fit, and while inspecting the Threat pile.
