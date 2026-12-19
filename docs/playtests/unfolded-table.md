# The unfolded table · December 18, 2026

Rehearsed the built game in the repo's isolated Chromium harness and in Safari on the iPhone Duo simulator. Hardware performance and physical handling on a real Duo remain unmeasured.

## Safari on the unfolded Duo

With an iPhone Duo assigned to the checkout, run `agent-simulator udid` before refreshing T3’s device list. Open the booted Duo, unfold it fully and turn it to landscape. On iOS 27.2 the inner display measured 951×669 points. Safari left 951×551 for the game with one tab and 951×503 with the tab bar visible.

- Started a four-person campaign, advanced the briefing, drew nine Threat cards, dealt the five funded Events into the deck and chose four temporary aliases. Holding the Threat deck showed the odds with nine draws still available. Tapping drew one card.
- Pinched into Europe, dragged the map, held Istanbul for its details and reset the view. All four actions remained. A tap on Atlanta opened the ring. Portrait showed the rotation reminder. Returning to landscape restored Atlanta’s orders. Drive spent one action and Undo restored it. Holding a City card showed its flight and highlighted the destination.
- Confirmed Done with three actions left. Holding the Player deck left all 49 cards there. A tap drew two cards and two Threat draws took the red deck from 39 to 37. The next seat had four actions.
- The briefing photograph covered its heading and pushed the caption below the paper. Let the caption take its own row and fit the photograph inside the remaining space. Rechecked the paper and white photo border in Safari with the tab bar visible.
- The lesson footer covered text and parts of diagrams. Let the empty hands share the tools row before dealing and use the extra width for the lesson. Drew through all nine tips in Safari with the deck still in reach. The hands returned to their own row after the deal. Replayed the four first-turn tips and checked that the paper cleared Washington’s highlight.
- Filtered shadows left the entire board dark in the simulator. Reopened the same saved turn with basic shadows on a coarse primary pointer and verified the lit map, labels and pieces at fit and under pinch zoom.

## Landscape touch

In isolated Chromium, checked touch at 951×669 and 852×555, plus safe-area insets of 72px on either side and 20px along the bottom. Repeated the briefing, nine setup tips and four first-turn tips at both landscape sizes, both Safari content sizes and both laptop sizes. The caption stayed on the paper, the lessons fit above their controls, the deck remained tappable and the document did not scroll.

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

## Review follow-up

- Pinching over Orders initially magnified the entire page. Repeated over both a hand and Orders at 951×669. Page scale stayed at 1 while map pinch still zoomed. A finger scrolled the order list through 122px and the guide through 269px. Holding the shared Washington stand opened the fan and the portraits folded back after release.
- Inspected the same seat and City card by mouse and by hold. Both showed the role and the available flight. The first finger tap on a teammate's stack spread it. A direct keyboard-style activation on a focused card reached the Share intel confirmation. A held occupation and a held budget term showed their rules and closed on a tap elsewhere.
- Hovered the live Threat pile at 1440×932. All 39 odds showed before the delayed slip, remained while it was open and cleared after leaving. At 852×555, held a dealt Threat card to read its consequence after lift. The next deck tap completed the turn.
- Docked January Budget at both desktop sizes. The campaign kept its desktop measurements as the map narrowed. Selected Paris on the map without spending. At 852×555, Place was initially clipped. Put the point totals on one row and repeated the selection, placed the upgrade, previewed another, refunded to four points and canceled the final review.
- In Director’s Office at 852×555 the decision once sat over 900px down the sheet. Scrolled the cards independently, picked two, replaced Karachi with Paris, read the updated cost and canceled with the world unchanged. Checked the desktop card spread and decision at 1440×932.
