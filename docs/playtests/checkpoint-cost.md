# Checkpoint cost before choosing a route

December 13, 2026 · B01 B03 C06 E05 M10 · [October finding](seaside.md#findings-to-take-into-the-retry)

In Table & Turns, start October with three players and seed 42. On a synthetic copy put Agent 3 in New York. Swap the three cards in hand with Istanbul, Madrid and Washington in the Player deck, preserving deck positions. Keep the other seats in Washington. Import this copy without a recording. The original slip gave one action, an example route and four choices. Only after choosing London did the two possible discards appear.

## Table & Turns

At 1440×932 the slip showed one action, the Allied City discard and **Istanbul or Washington** before London. Madrid could be a destination but could not pay. Paid Istanbul and saw Washington alone on the next inspection. Undo restored the hand and removed the checkpoint.

At 1728×1117 I tried these variations from the same copy.

- Fill the supply on the first twelve edges in pack order with ascending endpoint IDs, excluding New York. The slip also said to move an existing checkpoint. Chose London, moved Atlanta–Los Angeles and paid Washington. Undo restored that edge, four actions and all three cards.
- The Neutral alias in New York still offered both Allied cards. Moving the start to Madrid offered only Madrid. Moscow asked for a Soviet card. Marginalized and four occupied New York routes each gave their own refusal.
- A free checkpoint decision offered the two ends directly. Confirmed New York–London and kept all four actions and three cards.

## Built table and local room

Ran `bun run build` and `bun run start`. Imported the backup through Continue → One screen. At both sizes, hovering or tabbing to Place checkpoint gave the same cost. Opening the route picker cleared the slip. At 1440×932 I canceled, reopened with Enter and paid Istanbul. At 1728×1117 I clicked London and paid Washington. Both logged New York–London. Undo restored the cards. Repeated both payments and Undo with Chrome reporting reduced motion. Document dimensions matched both viewports throughout the checks.

For Host online, assigned the host Agent 3 and a second local browser Agent 1 in the synthetic backup. Joined a third browser without a seat. At both sizes the seated peer saw the active hand's alternatives. With the slip open it updated to the remaining card after payment and both cards after Undo. The unseated slip gave the price without names. Neither observer could start an order.

The [motion inventory](../design/motion.md#operatives-setup-and-turns) gains zero bindings. The existing slip opens to the left of the order and closes on activation. Inspection moves no card or token. Confirmation still sends the chosen card from hand to discard and the token from supply or the old edge to the chosen route. Undo returns them through the existing paths.

## Integrated check after `f7d33066`

Built Table and One screen at both widths, October play, seed 42, three seats. Give Agent 3 the Politician contact for New York. Pass Intel → Give to Agent 1 used to leave just “Choose the City card”. Agent 1 now stays named while selecting Istanbul. Enter on Spend 1 action transferred Istanbul and Undo returned it to Agent 3. The Checkpoint preview offered Istanbul or Washington before choosing London. Paying Istanbul put it in Player discard and placed the checkpoint. Undo put the card back. No document scroll.
