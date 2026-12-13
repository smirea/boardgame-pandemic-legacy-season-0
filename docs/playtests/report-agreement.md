# Agreement on the two MEDUSA reports

Campaign spoilers · December 13, 2026 · `6dd8dce2` · B02 B09 F07 F08 M04 M08 M09 V04

Read root [AGENTS.md](../../AGENTS.md) fully on entry, handoff and immediately after every compaction. Repeat this instruction in every assignment and handoff.

## Where the answer becomes public

Selecting a radio changed only the local draft. **Propose to group** exposed the name and answer beside a check. Opposed answers left both people checked and the form open. The check meant the person had voted. The marked copy arrived only on agreement. In the sampled full action logs the newest line remained the Legacy card number before and after filing. To read the decision, open **Inspect board → Field files → Intelligence** before drawing again.

Used the built app on a private server at port 39763. Started with two synthetic JOINs, seed 42, BEGIN_JANUARY and [legal advances](../../packages/game/src/scenarios.ts). Saved immediately before each relevant DECIDE. Each import stands alone. The generated history used Airborne and Jellyfish, so later imports do not carry changes from earlier browser runs.

In built Debug Table, resumed 04-01 at 1440×932 and 08-10 at 1728×1117 with reduced motion. Submitted Animal Contact and Agent Sabik respectively. Each went straight to Draw card. Esc and Field files showed the matching mark first in Intelligence. These were local rehearsals with one controller.

## Two seated people and an observer

Used three disposable Chrome profiles with the [interaction harness](../../scripts/interaction-harness.ts). Ada hosted at 1440×932, Ben joined at 1728×1117 with reduced motion and Cy watched at 1440×932. Reversed the seated sizes for the repeats. Cy could read proposals and open files. The form said Read only, with no proposal, agreement or withdrawal control.

- **[April](../game/records/legacy/04-01.md).** Ada proposed Waterborne before Ben joined. Ben was Away. Intelligence held only Coop’s Notes. Ben proposed Saliva. Cy saw both answers and still only the notes. Enter on Withdraw returned Ben to Saliva. Leaving the page put him back to Away without completing the vote. Rejoining by code restored Ada’s proposal and Ben’s Waiting state. Ben selected Waterborne on the form. Cy still saw Waiting. Tab to Propose to group and Enter committed it.
- **[August](../game/records/legacy/08-10.md).** With Pollen and Jellyfish selected locally, Cy saw two Waiting labels and five Intelligence entries headed by Operations 80. After both submissions Cy saw both proposals. Ben disconnected. Ada withdrew with Enter and regained focus on Pollen. The strip retained “Ben · Away” and “✓ Jellyfish”. Ben rejoined with his vote intact. Focus landed on Choose a report and Tab reached Withdraw. From Pollen, Ada tabbed past Propose to group to Agree with Ben · Jellyfish and pressed Enter.
- **Handoff.** On the immediate April sample the host had dropped the form while Ben still showed his draft and Cy still had the notes open. At the next sample both seated clients focused Draw card and Cy had Waiting for draw. In August the same destination was visible on the first sample after an 80 ms wait, including on Cy’s screen where the log had been open. All three opened the marked Waterborne and Jellyfish reports, first of two and first of six respectively. Neither required a further draw. The log still began with 04-01 or 08-10.
- **Repeats.** In two fresh rooms Cy saw Airborne against Animal Contact and Agent Sabik against We don’t know. Ben withdrew in April and Ada in August. Each chose the other person’s Agree control. All three read ☒ Airborne and ☒ We don’t know in the respective files. All eight alternatives received a shared proposal across the four rooms. Four won agreement.

## The separate setup vote

On [09-09](../game/records/legacy/09-09.md) Ada proposed 2 and Ben 4. The log led with 09-09. The form shortcut opened Intelligence. To check Personnel before filing, Cy used Esc, Field files and Personnel. Evaluation 3 was first of eight. Ada withdrew and used Tab twice and Enter to agree with Ben. Both seats saw “We believe the ends justify the means.” with 4, zero of two ready and focus on Set up the board. Cy’s open evaluation stayed selected, now second of nine. Opening the new first entry showed ✕ 4. Ben’s Enter gave one of two ready and focus on Withdraw. No Threat flip was needed to read the answer.

In separate One screen imports, submitted Disagree, Agree, Disagree in January at 1440×932 and 5, 1 in July at 1728×1117. Each setup summary showed only its own questions, including July’s redaction. Both focused Set up the board without a second person’s vote. No document scroll on the sampled forms, files or summaries.

## Recorded boundaries

Downloaded the first April, August and September host backups. Ran `./scripts/recording-coverage.ts` on all three. Each matched its embedded recording with one verified DECIDE. Reconstructed [recording frames](../../packages/game/src/record.ts) and inspected [disclosedWorld](../../apps/ui/src/lib/session/presentation.ts) through viewFor for both seats and an observer at every presentation position.

| Pending before | Positions after agreement | Filed throughout | Engine decision after the transition |
| --- | ---: | --- | --- |
| transmission-report | 9 | 04-01 Waterborne | create-aliases |
| deployment-report | 24 | 08-10 Jellyfish | none |
| psych-questions | 1 | 09-09 Q12 = 4 | none |

All 34 presentation positions had null pendingTop for all three viewers. April’s next engine decision stayed behind the intervening presentation. These are reconstructed positions, not a timed playback of the replay UI. No stale form or double filing observed. No earned saves, production sessions, later consequences, audio or frame-by-frame timing audit. No product or motion changes.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (223 passed) and `bun run build`. Served with `bun run start`.
