# Restoring an interrupted Incident

D05, December 12. Isolated rehearsals based on `cf9de0fc`. The [Incident order rehearsal](incident-order.md) covers placement and disclosure. These checks cover whether a saved table can continue.

## Two discards in Paris

Stage Prologue play with two seats, seed 42, two Threat draws left. Put both holders in Paris with three agents and balance the reserve. Draw Paris. Save at the first discard, discard Saigon, save again, then discard Jakarta. Lagos resolves from the bottom.

Before the fix the reader accepted all three damaged copies below. The first left the next Threat draw blocked with no decision to answer.

- Remove the second discard decision, leaving the wave on top.
- Insert a second copy of the wave below the second discard.
- Restore the pending stack over the state after Lagos resolved. The old Paris placement still matches the city.

In the built app at 1440×932 and 1728×1117, Table & Turns refused the bare wave. Opening the first valid copy and confirming Saigon handed the discard to the second holder. In Continue, all three damaged imports and a fourth with a duplicate in an intermediate recording patch were refused. Reopening the list showed only the original valid campaign. In One screen I confirmed Saigon, refreshed at the second choice and discarded Jakarta. The log showed the two discards and one Lagos result. Drawing Saigon advanced to turn two.

## Multi-city waves and Escalation

In January play with four seats and seed 42, stage Atlanta and New York with three agents each and one existing Incident in New York. Put two holders in Atlanta and one in New York. Arrange mitigation, liability and discard choices. Trigger Atlanta by Threat or Escalation with Paris then Lagos at the bottom. Paris triggers both cities. Vary the available tokens between two, three and six and repeat on attempts one and two.

All 12 recordings matched their final saves. Run `./scripts/recording-coverage.ts` separately for each fork. It verified 96 commands. The 108 positions included 68 paused waves, with 24 pauses after Atlanta alone in the two-city wave and eight after New York. Four runs ended when New York needed another token. In both built layouts a second-attempt Escalation reloaded at the New York liability. Confirming Hassled (Soviet) resolved Lagos once for both cities. Intensify returned ten cards and left two Threat draws. Neither layout scrolled the document.

## After independent review

Reproduced two further failures at `be4850c3`. Swapping the wave with the next Threat draw or Intensify let that step run before the bottom card. With Paris as the last card in the deck, restoring the pending stack after the second discard charged that holder again. An empty deck records completion with a note.

After the correction, Table & Turns refused the swapped Escalation and opened the last-card pause. At both laptop sizes, One screen reloaded at the second discard with zero cards left. Confirming Jakarta finished the Incident without drawing a bottom card. Continue refused both swapped stacks and the stale last-card copy. Only the valid campaign remained. Repeated the 12 forks and 75 milestone imports successfully.

## Compatibility and limits

Reopened 75 current milestone saves across two, three and four seats. The engine from `9729a2e1` produced seven v1 saves from the lobby through the Threat step. All seven restored in their original phases. The engine from `d2fd4b85` produced the earlier Paris sequence with cover after the bottom card. Both the paused and completed saves restored, and all three recorded commands verified. No private campaign, shared room or remote service was used.

## Integrated Paris checks

Repeated the Paris setup at `d39a0ee6`. At both laptop sizes Table & Turns refused the save with the second decision removed as an invalid Incident wave. A valid first pause let Agent 1 discard Saigon and handed control to Agent 2 to discard Jakarta. The next draw had one Threat left. In One screen, imported the second pause with an empty Threat deck. After discarding Jakarta the log recorded the empty deck and gameplay continued to the next draw. These checks exercise restoration, separate from timing the first token and any later decision.
