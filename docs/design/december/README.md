# A December turn

**Campaign spoilers through December 1962.** Four static studies of the [main table](../directives/004-december-table.md) use the same four operatives, 28 face-up cards, three passports, three objectives, 48 cities and 89 connections. Each view gives the player a different decision. The [art prompts and credits](prompts.md) cover the four map prints, portraits and props.

| Study | What to look for | Laptop views |
| --- | --- | --- |
| **Route sheet** | Start of the action phase. Two routes leave Novosibirsk. One-action markers sit on the lines. Costs sit on the cards. | [1440 × 900](01-route-sheet.png) · [1280 × 720](compact/01-route-sheet.png) |
| **Night flight** | The local card is raised. Every legal destination gets a ring. An amber arc previews Madrid and the ticket shows what the player would give up. | [1440 × 900](02-night-flight.png) · [1280 × 720](compact/02-night-flight.png) |
| **Riviera** | Carter’s six transferable cities are marked in place. A slip shows the effect on both hands and asks for consent. | [1440 × 900](03-riviera.png) · [1280 × 720](compact/03-riviera.png) |
| **Safehouse** | Select the Allied team in Atlanta. Four routes light up. Toronto would immediately clear one pursuit marker. | [1440 × 900](04-safehouse.png) · [1280 × 720](compact/04-safehouse.png) |

## Where an action belongs

Begin with the Route sheet. A player deciding where to go can compare the price of Paris, Tokyo and Delhi against the five cards needed in the lab. Borrow the destination preview from Night flight and the hand-limit warning from Riviera. The tactile details in Safehouse work best where a physical piece carries information, especially the van and the four action tokens.

| Start on | Action | What should be visible before committing |
| --- | --- | --- |
| A route out of the current city | Drive or ferry | The connected destinations and action cost. Mark the route as well as its endpoint. |
| A city card | Commercial or unrecorded flight | Show which card stays or goes. The local card lights all 47 other cities. Leave ordinary connections visible and draw the proposed flight differently. |
| A team piece | Drive or ferry a team | Highlight the team’s neighbors, even if the operative is elsewhere. Show whether the selected team will be active on arrival and whether pursuit changes. |
| A hand at the same city | Give or take intel | Mark the actual transferable cards. Distinguish giving from taking. Preview both counts and the hand limit before asking the other player. |
| An event, passport or banked token | Play the event, change alias or gain an action | Print the price on the object. Keep a way to inspect a passport without switching identities. Airlift chooses a pawn or team, then a destination. |
| The order sheet | Enter PEARL, neutralize, set a checkpoint, get treatment, use First Assistant or acquire a target | Name the effect. Entering changes the available actions. A checkpoint needs a card and an edge. Acquiring a target can fail the objective. Keep the risk beside the action. |

An unavailable choice should explain how to unlock it. A shared reason can cover several cards, but the player should never have to open a count to discover an order. The selected card or piece stays visible until the player confirms or cancels. A targeting preview may show only public information. Keep the concealed target, next draw and unrevealed room checks secret.

### What carried over from Season 2

In a real four-seat December session, selecting Sail lit three ports and hovering Lagos linked the card directly to its city. Hovering a teammate opened a character sheet and hand. Clicking replaced the active hand. The bottom fan could cover the steps already taken, and at 1280 × 720 the action list had room for one row. Sixteen unavailable actions were behind a disclosure. These studies retain the targeting cues and keep all four hands present. Reserve inspection for full card wording, the archive, odds and discard history.

## One choice that tests the whole screen

Elena Morozova is at the Novosibirsk safehouse with Dr. Carter. Dr. Mercer is in San Francisco and Morgan Sato is in Cairo. Elena has four actions and two banked tokens. Two agents are in her city. Her Soviet alias lets her remove both in one action, or she can enter PEARL and gain two tokens from her infrared goggles.

Her hand is full. Moscow 8, Paris 5, Cairo 7, Tokyo 1 and Delhi 4 are exactly the five city cards she needs at the laboratory. Airlift can move a pawn or team without spending an action. Tremors occupies the last slot until treated. A flight to Paris keeps the card. A flight to Tokyo spends it. Delhi also costs a card, then gives Elena two symptoms. The player should see the difference before moving.

The [December briefing](../../game/records/legacy/12-02.md) on the CIA branch keeps three different decisions live.

| Objective | What matters now |
| --- | --- |
| [Steal the MEDUSA genome](../../game/records/legacy/12-03.md) | Reach the PEARL lab, spend an action and discard five city cards. Entering the compound changes which actions are legal. |
| [Capture Sabik](../../game/records/legacy/12-04.md) | Three pursuit markers remain. Move matching teams onto them before the pursuit reaches a Soviet city. Checkpoints contain the spread. |
| [Stop Operation Lion’s Tooth](../../game/records/legacy/12-05.md) | Three control centers are still possible. The target stays face down. The usual Identify Target City action is forbidden. |

The common position uses the December CIA milestone, seed 1962, staged at turn 21 with seven cards per player. At threat level three, 18 player cards allow nine more two-card draws. Five agents, four disease cubes and two shared incident/outbreak tokens remain in supply. [The full rules](../../game/rules/rulebook.md) explain the loss conditions. The [map](../../game/board.md) preserves the game’s connections while moving the stops apart for type and counters.

Night flight swaps Elena’s Moscow for Carter’s Novosibirsk before the turn to show an unrecorded flight. The four studies are alternate positions. The three passport covers represent the three aliases of a single operative. Each cover count shows how many spaces remain unscratched. The slash marks beside city names include satellite surveillance. Stripes on a disease counter indicate contamination.

### Checks in the game engine

The common position exposes 94 commands, including 53 Airlift choices. Each of these moves was tried from its corresponding starting position.

| Move | Result |
| --- | --- |
| Fly to Paris or Tokyo | Paris stays in hand. Tokyo goes to the discard pile. |
| Fly to Delhi | Elena spends Delhi and gains one symptom for disease cubes and one for contamination. Her hand rises to eight. |
| Take Novosibirsk from Carter | Elena reaches eight cards and must resolve the excess. The discard choices exclude Tremors. |
| Fly unrecorded to Madrid | All 47 other cities are eligible. Elena pays Novosibirsk and has three actions and four city cards left. |
| Move the Allied team to Toronto | Three pursuits become two. Elena remains in Novosibirsk. |

The images show proposals for how those decisions could work at the table. Only the underlying moves were exercised. The screenshots contain no playable controls.

<details>
<summary>One route through PEARL, played in the rules engine</summary>

The goggles make eight actions possible this turn. Enter the compound, then reveal Tokyo and Delhi together to cross to the Gatehouse. Show Cairo to reach the Loading Dock and Paris to enter the Barracks. Take the existing tunnel to the Holding Cells. Losing three cover here forces a liability and a discard. Giving up Airlift preserves the five city cards. Reveal Moscow to reach the Director’s Office, decline the optional deal, show Paris again to enter the Laboratory, then spend the last action and all five cities. Elena returns to Novosibirsk with just Tremors. Sabik and Lion’s Tooth are still live.

This is why the number and region on a city card matter even when the player has no plans to fly there. The unrevealed security checks stay hidden until the player reaches the adjoining room.
</details>
