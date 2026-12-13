# Direct orders at the table

**Campaign spoilers.** I played the UI built at `23d083b0` with the shortcuts from `9b41f453`, `b14b549f`, `4f396db3`, `b0cde7a8` and `66ce29ae`. The question was whether I could tell who would move, what I would pay and when the choice became final.

I used Table & Turns first, then new Prologues from the poster on One screen and in a password-protected room with two browser profiles. Vite preview and the local Bun server used ports 36240 and 36241. Full motion stayed on. The document fit 1440×932 and 1728×1117 exactly. I split the positions across those sizes and played One screen at both. The room host used the smaller size and Scout the larger.

## One missing consequence

In Cargo Pilot, select the blue Allied 1 van in Atlanta and point to Washington. The list said **Move now** and **3 agents**. The map warned about a fourth agent. Neither told me that leaving the active team there would clear the city at Mop Up. I moved the van, leaving the operative in Atlanta with three actions. End actions mentioned Mop Up and Draw without naming Washington. After confirmation the agents left Washington, supply rose from 18 to 21 and the first draw became available.

Show the expected clearance while aiming, conditional on the team still being active there at Mop Up. Keep the quick move. In the same position Los Angeles correctly said **Review move** and explained that removing the last Pursuit token would complete the objective before I spent the action.

## Table & Turns

I used four seats and the named prepared positions. These are separate rehearsals.

- **Prologue, Turn 1.** Agent 2 opened Coordinate. The top portrait picked Agent 3. Right-click restored the three names. In the Washington cluster the left pawn picked Agent 1. Atlanta then offered to move Agent 1 for one action. Successive right-clicks returned to Agent 1’s aim, the group and the table with four actions. Clicking Los Angeles directly flew Agent 2 there with both cards. Undo returned to Washington. The raised Los Angeles card’s Commercial flight button instead showed “Reveal and keep” and a spend button.
- **January, Turn 1.** Agent 3 drove Washington to New York. Three actions and both cards remained as the Allied booklet appeared. Undo returned the operative to Washington.
- **February, Trials.** Agent 4 drove to Atlanta. Leopoldville required review of its discard. Right-click cancelled. Rome flew immediately and left both Rome and Leopoldville in hand with two actions remaining.
- **March, Box 0001.** From Washington, Atlanta advertised a one-action drive. Clicking the Toronto agent cluster from Atlanta drove there and left three agents. The next local agent click removed one, raised supply from 18 to 19 and left one action. The remote piece served as a city target. The local piece acted on the agent.
- **Clinic Planner.** Clicking one of Atlanta’s three agents offered two or one for Gunbrella. I backed out, clicked the city label and took Neutralize from the sheet. Choosing two raised supply from 31 to 33. Clicking the last agent returned it immediately. In a fresh start the Prague flight showed the Atlanta discard and one Symptom before departure. After landing, the green cube took one Treat action and disappeared. Undo restored it. Prague’s sheet offered Build safehouse and Treat now. Treat now removed the cube again.
- **Cargo Pilot.** The same Prague trip with Soviet 1 checked brought the van and a Mild Paralysis card. Treat was unavailable and its hint required the Allied specialization. Clicking the cube opened Prague with Neutralize now, leaving the cube and three actions intact.
- **Cargo Pilot, grouped team.** Drive team offered three vans. Clicking the blue miniature narrowed the list to Allied 1. Mexico City moved that van alone for one action. Undo returned it. From the Los Angeles review, right-click stepped back through destinations and teams before closing.
- **Cargo Pilot, competing routes.** Mexico City offered Drive or ferry, Commercial flight, Unrecorded flight, Drive team, Place checkpoint, Cargo flight and Use visa. Commercial flight showed the Mexico City discard plus Hesitant. Picking London exposed the passenger checks. Right-click returned to the city alternatives, then closed with five cards and four actions. Change payment was a separate control.
- **Cargo Pilot, card as payment.** Commercial flight above Mexico City offered both Mexico City and Tokyo. From Tokyo’s enlarged face I chose Commercial flight, then Mexico City. The review explicitly charged Mexico City and Tokyo. I selected Allied 1 and Neutral 1. Only after confirmation did Mexico City land on the discard and Tokyo follow, with the aircraft leaving Atlanta and the Mexico City stamp appearing. The operative read Mexico City, three actions and three cards. Undo restored Atlanta, four actions and five cards. The selected hand card can pay the surcharge as well as name the destination.

## Fresh tables

**One screen.** I took the briefing through nine Threats, funding and two temporary identities. Player 2 held Toronto and Sydney in Washington. Toronto advertised Drive or ferry and chose that route even with the Allied card in hand. Undo returned to Washington. With Drive open, clicking a Washington agent opened inspection without local orders. Closing inspection left Drive open. After cancelling Drive the local agent click removed one of two. Sydney then flew directly with all four cards. Undo returned to Washington with three actions.

**Private room.** Both people agreed to start, set up and deal. Scout inspected Atlanta while Agent drove there. Agent’s settled miniature click neutralized one agent. Scout’s open city sheet went from three agents with an Incident warning to two without it as supply reached 19. Scout had no local orders. Agent undid the removal. Scout inspected Saigon without a flight button while Agent hovered Atlanta, chose Build safehouse over Unrecorded flight and reviewed the discard. The build left two actions and three cards on both views. Undo restored the fourth card and third action.

Agent ended early. The Player deck went 49 → 48 → 47 and the hand reached six. Scout saw Prague first and Riyadh second. The Threat deck reached 37 and supply reached 16 before Scout’s four-action turn settled. Agent could inspect the three agents in Atlanta without removing one. Background previews sometimes paused between frames until I returned the pointer to that tab. I compared settled states and sampled transitions, without measuring simultaneous playback or every frame.

## Scope

This covers shortcuts within M00–03, E04, E05, E08, C03, C07, B02, B04, B07 and V04. January through March used milestones. I did not replay those campaigns, exercise Auth Code 405, team relocation or Cobbler conversion, or verify every passenger’s final position frame by frame. No existing save or earned recording was used. The build, lint:ci, lint:design, lint:arch, typecheck and test passed with 245 tests and zero failures.
