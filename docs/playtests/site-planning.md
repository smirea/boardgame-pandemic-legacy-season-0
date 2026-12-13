# Planning a PEARL turn

December 13 · H01–04, E05, V04 · full spoilers. Synthetic December CIA from `c78581c3`. No earned saves.

## Reproduction

Build and start the local server on a private port. In Debug → Infiltration use PEARL → Visit a room. For Continue → Import a backup use the same [fixture](../../apps/ui/src/lib/debug/infiltration.ts) with four seats and seed 42. Save the Visit world with `toSave` and a fresh `createRecording`. For zero actions set `actionsLeft` to zero and grant the active seat one token with `giveActionTokens`. For the short piles return all but the first one or two discards to the bottom Player pile and adjust its size. Run `project` before export. Use separate browser contexts and approve the guest’s seat one request in shared play.

On the original build the Archives spread listed names without keypad values. At the Gatehouse the operative saw End actions without a destination and the passages said only “No actions left this turn”. The underlying hand lacked #5 and #3.

## Built observations

- Debug first. At 1440×932 selected Buenos Aires by keyboard from Archives. In the Office picked Leopoldville then Buenos Aires. The 18 buttons had one keypad each, the confirmation named the pair in discard order, and one cover and two cards settled. Widened recovery columns after seeing Leopoldville overrun its button. At 1728×1117 recovered Leopoldville #8 from Archives. Gatehouse Mop up logged the return and one lost cover.
- One screen. At 1728 the Greenhouse confirmation showed four forfeited actions, two cover at risk and the Rule V return to Novosibirsk. Escape restored focus to End actions. Confirming reached mark one of two. At the Entrance there was no cover warning and confirming returned the pawn before Draw first card. At 1440 the Gatehouse warning fit alongside Undo. Hover showed the missing match. Spent the free token, undid, then pressed Enter once on End actions. Scratched one mark and returned to Novosibirsk.
- One screen with reduced motion. The single Archives choice at 1440 showed Buenos Aires 1, and the only Office pair at 1728 showed Buenos Aires 1 and Rome 8. Confirming yielded 8/7 and 9/7 respectively. At zero actions the Entrance showed missing #5 toward Gatehouse and a Novosibirsk reveal toward Courtyard. Both were disabled. After spending the token the latter offered three reveals. Choosing Novosibirsk reached Courtyard.
- Shared. At 1728 the reduced-motion guest focused the disabled #6 + #5 passage and read the missing #5. Enter opened no sheet. Spending the token gave both clients one action and left both unmatched passages blocked. The forfeiture sheet said one action. Cancel and Undo restored zero. With sizes reversed the 1440 guest ended directly, confirmed the scratch by keyboard and both clients reached Draw with one lost cover and a return to Novosibirsk. In another room the guest selected Leopoldville 8 and Riyadh 6 in the Office. The 1728 host and guest both saw one scratch, two recoveries and 9/7.

Both table sizes matched the document dimensions. Used Chrome’s reduced-motion emulation. No full campaign replay. All three lints, typecheck, 223 logic tests and build passed.

## Input and motion

No new input, binding, save or wire fields. End actions keeps its confirmation with actions left and immediate dispatch at zero. The warning stays on the button and sheet. Inspection changes only the existing refusal copy. The actual route remains disabled until legal. The same City buttons keep their selection and confirmation path. Recovery moves from Player discard to hand and Mop Up returns the pawn from the room to its city. Existing Escape, Undo and projection restoration handle interruption.
