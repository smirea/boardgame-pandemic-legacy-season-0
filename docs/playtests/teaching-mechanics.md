# Mechanic slips at the table

December 13, 2026 · T01 T03 T05 T07 B04 B07 V04. Read [AGENTS.md](../../AGENTS.md) fully on entry, on handoff and immediately after every compaction. Repeat this instruction in every assignment and handoff.

## What the text means

[Share Intel](../game/records/rulebook.md#share-intel) takes a City card. The [Encoded Messages ruling](../game/records/legacy/01-08.md#clarifications) excludes Symptoms. The same limits appear in [actions](../../packages/game/src/actions.ts) and [Event rules](../../packages/game/src/eventRules.ts). The [Symptom face](../game/records/legacy/04-14.md) also forbids discarding to meet the hand limit. The note now covers all three limits. Escalation describes the city gaining agents and the effect of Intensify. Drive / Ferry describes adjacency without asking anyone to consult a printed route. Costs, choices and returns to the supply still matter.

## Rehearse

Use fresh browser profiles on the built UI. No campaign imports. Both 1440×932 and 1728×1117 kept the live document at viewport height.

1. In Debug → Tutorials → Mechanics, hover Symptoms and open its row. Both show the corrected text. The index has 33 mechanics, 15 occupations and specializations, and 386 cards. The matches beside actual print use the production selectors. The unrestricted index is separate from the staged campaign.
2. Open `player/relapse`. Hover the front, turn it, move away and return. The front showed Symptoms. The back used to open the same slip and now stays quiet. Turn it face up again and switch Tutorials off. The face stays readable and the slip stays closed. Field guide still opens. This is a debug face check. No late campaign save was used.
3. Start two fresh One screen campaigns. Leave tutorials on at 1440 and turn them off at 1728. Skip training, start January, finish the introduction and choose Create aliases → Passport → Change. Research Assistant showed Share Intel only at 1440. Its full ability stayed readable in both.
4. Host a private Prologue with tutorials on and join with them off. Advance the briefing, agree to setup, skip the tour, reveal nine Threats and agree to deal. Hover or Tab to Research Assistant. The host gets Share Intel alongside the original card description. The guest keeps only the card description. On the guest open Field guide and return from Characters & cover. Neither player has taken a card.
5. Press Enter on Research Assistant as host. Have the guest take Clinic Planner last while the host still has focus on the card. This exposed a synchronous focusout during removal. Repeat with the host at 1728 and guest at 1440 after the fix. Both reached the first turn with no browser error or stale slip. Hovering the two local hands raised Saigon and Pyongyang respectively without a duplicate explanation.

## Motion handoff

No change to live declarative input counts or shared cues. The jump button and disclosure rows are debug only. The existing slip waits 110 ms on pointer movement or opens on keyboard focus. At both sizes the first sampled animation frame was about 17 ms into the rise from 4 px below the anchored position. It settled in place. Activation, Escape, focus loss, a hidden face, disabled tutorials or removal of the source releases the slip and its description. An interrupted entrance leaves no transfer to replay. The hand lift and card turn retain their own transitions.
