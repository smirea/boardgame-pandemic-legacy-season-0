# 007 · Discover the game together

Owner direction, December 11, 2026. This expands the scope of [005](005-reset.md) to a complete playable campaign. Start with the retained components. The reset still retires the old screens. The rejected December studies remain rejected.

## Sit down at a table

The minimum viewport is **1440×932**. This replaces the old laptop sizes. Keep the viewer's own hand visible even on another person's turn and the active player's actions in view. Open the calendar from the Month track. Other players have miniature overlapping hands that fan out on hover. Use Season 2 as a reference for following another turn. Check the same composition on a larger laptop at 1728×1117.

Show small fixed totals as a row of symbols. Fill each slot as progress is earned and leave a visible outline when a resource is spent. Keep exact counts available to screen readers.

The map is the working surface. Let the eye move from a face to its piece, from a card to a destination and from an objective to the thing that would complete it. Keep the room and the warm Riviera light present without crowding the geography. A small movement, mark or sound can convey more than a permanent label. Players can ping both the map and shared UI elements (`Tab` at the pointer, or the Ping tool) across the table, inspection sheets and cover screens, resolving collapsed stacks and closed panels through semantic fallbacks. Symbols must be recognizable, with a way to inspect unfamiliar ones.

**Pointer and shortcuts · December 13, 2026.** Tab replaces G for pinging. Neither Tab nor Shift+Tab traverses the interface. Keep focus outlines off. Space advances the current sequence, even just after using another control. For example, closing Sound and pressing Space moves the dialogue forward once. Picking an order, voting and signing require a click. Keep ordinary typing in text fields. Click the active eraser to clear your own drawings and pings for everyone at the table. E or Escape puts it away without clearing.

Keep the character builder's work visible. Use freestanding illustrated profiles for the people around the table. A group choice shows who has responded through the actual players' faces and colors. A passport is a different object. Let it land on the table, open under the light, turn through its leaves and return to its owner. All issued booklets are within reach.

Use physical metaphors where handling the object conveys meaning. A pencilled answer on a pad, a crossed objective or a slip that unfolds to explain a blocked move are possibilities. A setting or debug control can simply be a control. Never hide the only route to an action behind an accidental hover.

## Give discovery a rhythm

The Legacy deck is a shared ritual. [Stage each discovery directly](010-digital-readings.md). Give everyone the story, the character and voice when appropriate, the chance to act and the result settling into play. A new rule, tool or person should arrive through the story. The table should look different afterwards. A player can look back at the board and return to the same place.

**Narration Master · December 13, 2026.** Draw one seated person at random each month. After the [Riviera playtest](../../playtests/riviera.md), let any seated person present click the same advance control or press Space to move to the next spoken line or simply close a reading. Resolve the first press for that revision and silently ignore the rest. Show the Narration Master’s name and give only that person the shared control when an advance reveals something, hands over a form, choice or object, or leads into handling. The same person advances shared page turns, trials, tallies and annual reviews.

**Working assumptions.** Treat the Prologue as its own month. Keep the draw for a retry, reload or reconnect. Count each person once and let an approved substitute take over with the chosen seat. Keep personal signatures and scratches with their owners. On one screen the local player runs the story.

Treat each sheet of a newly opened booklet as a shared page turn. Let a reader revisit earlier sheets privately and return to the shared page. Press a Control Center and its Bug separately, in that order. A later mission can add just the Bug to a previously placed Center. Keep local mute, inspection and replay private. Require agreement to cross a major boundary such as starting play after Legacy, making a collective decision or committing upgrades. Give each person one retractable vote, including a person playing several operatives. Resolve a step exactly once.

Preserve the meaning, facts and character arcs of the supplied story. Use the digital medium to improve the order and timing of physical handling and revelations. A pause, sound or glimpse can foreshadow what lies ahead without disclosing it. Follow the [campaign direction](../campaign.md) for the limits of each character's knowledge.

Give an important loss the same care as a reward. Players handle seals, peel layers, file what they keep and destroy what they give up. The entire box can become part of the interaction. Keep the unknown unknown, including in thumbnails, control labels, sound, hints and empty slots. Inspecting the revealed past is safe.

Motion connects positions and decisions. Preserve a card across a draw, a pause, an interruption and its final destination. Never replace the table with a flash of final state. Show the full journey from the source to the new position. Respect reading speed, conversation and silence. No animation should make a routine turn laborious.

Every player action has a visible response. Use a short press, lift or settle for small actions. When an object changes hands, track the same object from the place it leaves to the place it comes to rest. A speaker slides in when they arrive and out when they leave. Allow a dialogue panel to enter, change lines and depart without dropping the cast or the set for a frame. Preserve the outgoing picture until the incoming one can be shown. A local skip, a faster reader or a late asset must leave the current shared state intact.

## Build an instrument for iteration

**Debug navigation · December 13, 2026.** Keep the section links on the left and the selected workbench on the right. In Actions, stage each endgame order on a focused part of the map. Use the table’s own action panel for every choice. For example, the scenario controls can prepare a flight with passengers, and Orders handles the passengers and payment.

Use [Cards](../../../apps/ui/src/routes/debug/cards/+page.svelte) as a model for a complete collection with state controls. At the top of every system page state the few player-facing principles someone can check there. Let a reviewer find a case, reproduce it, change conditions, run it again and return to the full collection. A debug control may prepare an unusual state. The game component and interaction are the ones that ship. Keep exhaustive, spoiler-rich collections confined to debug.

Judge the same design in a sparse opening and in the [December stress case](004-december-table.md) at both laptop sizes. A player should be able to spot a teammate, inspect a card needed by an objective, aim a trip, see its cost, cancel and choose a different move without losing their place. Another player must be able to follow what happened. Ask what they needed, what they missed and what could disappear.

Build the entire game. Use a council of Opus High, Neon XHigh and Grok High when important tradeoffs warrant debate. Supply the same principles to each and evaluate the advice against actual play. See the [implementation brief](../../../AGENTS.md) for working rules and the [playtest records](../../playtests/) for evidence.

## Table knowledge and covering a seat

The table council considered two questions about shared information and control. The lead chose the following rules in light of face-up hands, the prohibition on looking through the Threat deck without an effect and the group's ability to discuss and take notes.

- **Threat cards.** When a card allows a look, the seated team shares what was learned. The person playing Forecast chooses the order. Open Forecast for all seated players immediately and let Escape move between the spread and the board (December 13, 2026). A Tracking Device exposes up to two cards and Forecast up to six. A short deck exposes every remaining card, and an empty deck refuses both effects. The table must resolve the entire available look and the holder must return every card when reordering. This is our interpretation of the printed counts and “Using effects,” limited to these two looks. Preserve known positions through draws, removals and Intensify until the information actually becomes stale. Use the same knowledge for odds and inspection. The log can say who looked without recording names of undrawn cities. Keep the rest of the deck hidden. An unseated spectator gets neither private faces nor their order through the odds. The group's saved recording can show its legal peeks at the correct point in time.
- **Seats.** Disconnecting never spends a vote, costs a turn or reveals a mark. If the decision and controller are unchanged, show an answer already given alongside the person’s absence. Anyone agreeing to it must be able to read the choice. Reconnect the same person automatically. A seated person may cover an away seat or agree to a new claimant. Require consent from the connected people at the table and protect connected seats. Show a pending claim, the proposed person, and who has agreed. Count each person once. Invalidate a pending commitment when control changes, and require a fresh confirmation. Transfer the pending choice with its seat. No timeout can act for a missing person. Give the original player a way back without stealing a connected person's choice.

## Decisions from the first shared game

- **Card exchanges · December 13, 2026.** This replaces the two-person consent rule. The active player can give or take a legal City card with Share Intel. The holder of Encoded Messages chooses both cards and plays the Event. Move the cards immediately without asking the other players to confirm. Keep the group vote on campaign decisions.
- **Attention.** Put details for right-hand controls on their left. Clear a hint when the player activates the object. Keep the action count and turn readable when choosing a route. Identify the piece before displaying its possible destinations.
- **Escalation.** Keep each mandatory step explicit and show its effect to the whole group. A step with only one outcome needs one gesture. Preserve a genuine opportunity to play an Event before returning the discards.
- **Consequences.** Distinguish the city that caused an Incident from the bottom card that says what happens. Show when a scarce resource threatens the mission. Name the reason the game stopped and the number of objectives completed before revealing the formal evaluation during debrief.
- **Rehearsal.** Take a local copy of the recording after each attempt. Reproduce the same situation in Table & Turns. Followers and the acting seat should see the same cause and consequence. Forking an earlier step discards the later history in the rehearsal copy.

## Acting from the table · December 13, 2026

> **Updated by [011 · Effortless table](011-effortless-table.md):** Direct-on-table play now replaces detached order/event dialogs with a city radial action ring, direct-in-hand `handPick` payments, floating `CardPick` spreads, direct map aiming for Events, `Done` confirming only when actions remain, clean number-free decks with exact counts on inspection, a full "Could come up" draw-risk heatmap, standardized `Beacon` cues, hover-first inspection of objectives/calendar/box, scrollable archives and docked right-side upkeep (`Scrim asideMode="dock-right"`), pannable/zoomable camera framing, and unanimous multiplayer undo votes for revealing moves.

- **Read by hovering.** City facts, both decks, both discard piles, objectives, calendar months, box compartments, and draw risks answer on hover. Each deck and discard shows only its own contents. Discards open on hover alone. Set Game End cards in a loose pile under a handwritten label on the map and fan them out on hover. Hover over a marked row in a deck tooltip to see the corresponding cards beside it. Keep shuffled sets alphabetical and keep unrevealed objectives among the possible cities. Only show a known order when the team has learned it.
- **Keep the turn in view.** Orders lists the active seat's legal actions with inline cost/target summaries under the action count, followed directly by faded unavailable actions with hover refusal reasons. The hand sorts City cards by affiliation and region, then the other cards by name. Space with nothing to advance says why in a local notice.
- **Votes.** Press a vote to cast it and press it again to take it back. Skip a review that has nothing left to decide.
- **Pace.** Hold a Threat card for the time its consequence needs. A city below three agents reads quickly.

## Decisions from January

- Keep the room reachable while handling a shared object or inspecting the map. Distinguish the player who can act from the ones who are waiting. Say what caused a cover loss before the owner scratches it. Keep the mark itself hidden until then.
- When a plan depends on affiliation, give the medallion a name in the inspection and transfer. Show the acting player any required extra discard before the transfer.
- Use the objective to answer where, how many teams and what it costs to identify a city. Hovering an active objective marks its cities on the map until the preview closes. Only an active infiltration objective opens a blueprint on click. Keep hidden cards indistinguishable in the data as well as in the picture.
- Keep routine action controls steady when the last action is spent. Use the visible control under the pointer. Keep Space for the next step and Z for Undo.
- Preserve the physical identity of a document from a proposed choice through filing and destruction. Take time to read it. Leave shared document handling to the Narration Master.

## When a debrief scratches several passports

- Follow the scope of the reading. Debrief 192 affects the passports held in that mission. Debrief 231 also reaches the reserve. Resolve one page at a time so everyone sees the scratch before its consequence and each player chooses from the stickers still available.
- A holder answers for every page of their passport. Use their hand for discards and their pawn’s location for regional liabilities. Put the sticker on the scratched alias even if the player was using another identity. A flame retires only the marked identity. During a mission, finish that booklet with the same hand, protection and location before discarding the hand and returning the holder to Washington once. Before a deal there is no active identity to lose. Keep the booklet and choose among its surviving pages in step 10. If none survive, choose a temporary identity.
- A reserve passport has no hand or pawn. For a liability on an unassigned booklet, the first seat handles the sticker for the table and uses Washington as the starting location. This convention covers a case the printed instructions leave open.

## Leaving training and filing unknown targets

Use the same minimum of two seated players to skip training as to play it. Play Prologue or Replay Prologue and Start January are direct votes. A new roster clears the ballot. Choosing January brings everyone to the January lobby. Begin briefing starts the first mission. Keep every Prologue report in the training history. Count games, turns, incidents, outbreaks and escalations toward the campaign from January onward. The Game End cards go to the Threat discard in step 4.

Acquire reveals an unknown target even on a miss. Leave it under the objective until cleanup unless a debrief explicitly moves it. That distinction matters because some abilities can take a card from the Player discard. On a timeout, 166, 149, 134 and 117 leave an unidentified target hidden. The explicit directions in 161, 193 and 195 put it in the discard face up. Keep recorded moves intact when revisiting earlier games.

In step 10 each person takes a different temporary card after seeing the deal. Put all four on the table and mark the holder directly below each card. A player can exchange or return their own card while someone else is choosing. The last choice starts play. Draw the first player then. Keep temporary occupations separate from the later passport, including for a player who kept the same pawn. Use the same choice when a passport has no surviving alias at setup.

## Paying a restriction and revisiting known information

The rules council compared the printed components and the effects on play, saves and recordings. These are table interpretations.

- [Hesitant](../../game/records/operations/i34.md) asks for an extra card of any affiliation. Only City cards have an affiliation. As with the adjacent restrictions, allow a City of any affiliation, including Soviet. Keep Events available for play. No erratum specifically names 56.
- [Tracking Device](../../game/records/tile/c28507.md) has no once-per-turn text. During actions allow a fresh look whenever a position among the top two available cards becomes unknown, for example when quarantine removes an Infection. The reveal clears Undo. Reading a known card again through inspection costs nothing, creates no entry and leaves Undo intact.
- [Rule U](../../game/records/tile/564211.md) places a permanent Tunnel sticker. The council differed on when it becomes final. Allow action Undo to restore the exact payment, hatchway and stock until a reveal or another commitment ends that opportunity. Unlocking alone leaves the far side sealed. Opening a dossier door under [Rule R](../../game/records/pearl/piece-5f0011.md) reveals information and ends Undo. Once committed, the Tunnel persists across games.

## Playing from the map

Click a connected city to drive or take the ferry with the active operative. A direct commercial flight that keeps its card also takes one click. Prefer driving when both work. Show the trip on hover. Keep payment, passengers and consequential arrivals explicit. Pick a different traveler or route in Orders, or select a van on the map.

## Following a turn · December 13, 2026

Use the Season 2 handoff and draw rhythm at this table. Introduce the incoming operative at full size (`OperativeProfile`) when their turn begins. Keep the latest action and remaining count beside the active portrait. Hover over any seat to inspect its active passport or temporary alias (including illustration, occupation and recent actions) without duplicating the turn-start profile component. Clicking still opens the existing inspection.

Place each discard beside its deck. Keep the card backs free of counters and show remaining counts on inspection. Deal kept Player cards straight into the hand. For example, when drawing an Event and a City, turn each over on the way to its slot. Keep the map still and let each Threat turn face up beside its deck before its city changes. The piece travels to the city while the card stays at the discard. Keep earlier names visible through the draw. Give Escalation its own marker advance, bottom draw and visible shuffle back onto the deck. Preserve the opportunity to play an Event before Intensify. For example, a fourth agent in Paris should lead to a separate bottom card whose effect is clearly attributed to the Paris Incident.
