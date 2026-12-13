# Occupation refusals and discounted assembly

**Campaign spoilers · December 12, 2026 · B01 B03 E05 E06.** Reproduced the September report on synthetic November starts based on `4fc6a136`. Used built Table & Turns first, then Continue → Import a backup → One screen in an isolated browser. No earned saves or remote seats. At 1440×932 and 1728×1117 the document had zero horizontal and vertical overflow.

## Repeat the positions

Use [lab-kit-occupations-events](../../packages/game/src/playtest.ts), seed 42, Agent 1 through Agent 3. Follow the [fresh recording steps](equipped-check.md#repeat-the-starts). Clear active restrictions, assets and liabilities. Return all teams and checkpoints to supply. Keep the Washington safehouse. Put each occupation on its matching active alias in the black passport. Move cards out of their original piles or hands and keep deck piles balanced. Each start passed `violations`.

On the base engine all five unavailable orders repeated the occupation text. In the built table, Clinic flight even opened with the rule for building a safehouse. After the change, these were the One screen results. At both sizes hover and Tab from Enter site showed the same obstacle. Enter on the disabled control left four actions and the log unchanged.

| Order | Position | Obstacle |
| --- | --- | --- |
| Coordinate | Both other pawns inside the PEARL Greenhouse | No team deployed and no other pawn outside a site |
| Clinic flight | Atlanta with City cards at 1440, then Washington with an empty hand at both sizes | Missing departure safehouse in Atlanta, missing City card to discard in Washington |
| Collect intel | Agent 2 in Washington with an empty hand, Agent 3 in Atlanta | No other operative here holds a City card |
| Cargo flight | Washington | No other city has a safehouse |
| Recover intel | Move Kiev and Prague from Player discard to Agent 2 | No Soviet City card in Player discard |

With both partners in Atlanta the engine instead asked the Aluminum Salesperson to meet an operative with a City card. At 1440, start again with Agent 2 in Washington and move Weekend Rendezvous to discard. Take Cairo from Agent 2. Collect intel reported the spent use despite other eligible cards. Undo restored six cards, four actions and the order. At 1728, the First Assistant took Kiev and discarded London at the hand limit. Recover intel reported the spent use even with Prague still available. In a separate zero-action position Cargo flight reported the turn limit.

## Price and payment

With only Moscow in Washington, Marginalized previously showed “Discard a allied City card”. At both sizes hover and keyboard now identified the liability. Without the liability and with an empty hand, Place checkpoint asked for one Allied City card. With London and Moscow the Administrator previously saw “pays one fewer” beside “Need 3”. At both sizes the new slip gave the four-card price, marked the discount as included and showed Allied 1/4 with 3 more.

Deal London, Toronto, Rome and Washington to the Administrator. With Arrogant in Table & Turns, 4/4 still required an extra City card. Clear Arrogant. In Table & Turns at 1728 place a checkpoint on Washington–Atlanta with London, undo and assemble. Repeat in One screen at both sizes.

- At 1440 select New York and Rome. Cancel returned focus to Place checkpoint with the full hand. Repeat and confirm by keyboard. The log named Washington–New York, with three actions and three cards left.
- At 1728 choose Atlanta and London. Confirming logged Washington–Atlanta and left the same counts.
- At each size Undo returned the card, fourth action and original log. Assemble team showed 4/4 ready. The confirmation named all four cards. Enter spent one action and all four cards, placed an Allied team in Washington and brought the target to 1/1. Undo restored four actions and the hand.

Only the text changed. The existing slip opens to the left of the order. Activation clears it. Payments go from hand to Player discard, the checkpoint from supply to the selected edge and the team from supply to Washington. Cancel leaves the board alone. Undo reverses the move and returns focus to Undo. No new controls, cues or motion paths. Frame timing and interrupted flights were outside this check.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (193 passed) and `bun run build` (chunk size warning).
