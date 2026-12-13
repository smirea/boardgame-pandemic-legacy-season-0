# Assessment ballots

Campaign spoilers · F08 B09 D03 D05 · December 13, 2026 · base `f7d33066`

Read root [AGENTS.md](../../AGENTS.md) fully on entry, handoff and immediately after every compaction. Repeat this instruction in every assignment and handoff.

## Refusal before voting

The January regression reproduced a throw in `checkDecide` on a null answer map. Each pending form now requires its own question numbers, one response per number and only the fields used by the ballot. The peer decoder checks the decision tag before the host reads it and rejects unrelated fields on the assessment command. The engine checks the form against the pending decision before the host stores a proposal.

In process, used seed 42 to reach all six forms. Tried missing and null maps, arrays, primitives, empty maps, extra keys, 0, 6, numeric strings and values from the other format. All returned refusals. Separately decoded missing and null answers and an extra command field. All three were rejected. Sent only valid commands over WebRTC.

## Shared filing

Started in built Files at 1440×932 and filed Agree, Disagree, Disagree in Personnel. For live checks used `bun run build`, `bun run start` on loopback, disposable Chrome profiles, two synthetic seated identities and one observer. Imported independent seed 42 positions from the engine at the question or evaluation reading. Checked both 1440×932 and 1728×1117, swapping host and guest sizes. No document scroll on the forms or evaluations.

- July 07-05. Amy proposed 2/5 and Ben 5/1. The observer saw both sets with no vote. Ben reloaded, recovered both proposals, withdrew and agreed with Amy. The briefing showed 2/5 and zero of two ready. Both confirmed setup. The host browser disconnected during the subsequent backup download attempt. Used fresh disposable host storage with the same synthetic identity for the remaining checks.
- September 09-09. Amy chose 5 and Ben 3. The observer reloaded to both named choices, read only. Amy withdrew and agreed with Ben. All saw 3 filed.
- January 01-05. The seats submitted opposite marks on all three questions. Ben withdrew and agreed with Amy. The briefing showed Agree, Disagree, Disagree. Ran `./scripts/recording-coverage.ts --json` on the January and September host saves. Each replay verified one decision, from pending form to setup, with the briefing still open.

## Later readings

Used separate engine runs with the same marks, without playing the intervening missions in the browser. Resumed each shared reading at its actual evaluation. Both seats and the observer saw August total 7 from 2 and 5 and October total 3 from question 12. Advanced the readings and drew Operations 57 (Unpredictable) and 58 (Soft) respectively. The observer could inspect but had no Continue control.

No new inputs or motion. A submitted mark stays beside the voter until withdrawal or agreement. Rejoining restores the current marks. Agreement files the responses and opens the shared briefing.
