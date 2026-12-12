# Refused orders · B01 E06 E12 V03

**Campaign spoilers · December 12, 2026 · `3cd816c`.** All 13 blocking liabilities and four blocking restrictions refused a payable action. Each had a successful control. These were isolated rehearsals, separate from campaign play.

## Findings for the lead

- **Undo restores a destroyed card.** Give [Help from Sabik](../game/records/operations/i09.md) one box, activate Erratic and set actions to zero. Call Sabik → Use free action → focus the tear control → Enter twice. The [warning](../../apps/ui/src/lib/packages/Destroy.svelte#L42) says permanent. After “Destroyed”, the card disappeared, boxes became `null` and Erratic was ignored. Undo brought back Call Sabik with one box and reinstated Erratic at both sizes. Both two-step recordings replayed that reversal. [The engine](../../packages/game/src/engine.ts#L995) keeps the final use undoable just like an earlier use, despite the [destruction cue](../../packages/game/src/timeline.ts#L189).
- **A legal alternative hides the refusal.** With only Allied teams, Suspected explains the block. Add Neutral 1 and Drive team offers just that van, without explaining either missing Allied van. With an Incident only at Paris, Commercial flight offers Madrid, New York and Rome. The slip gives the general destination rule and count, with no Watch List explanation. [Unavailable reasons](../../packages/game/src/view.ts#L290) operate on the whole action. I moved Neutral 1 to Atlanta and flew to Rome in the respective forks at both sizes.
- **Two wording questions.** [Operations 56](../game/records/operations/i34.md) says “additional card (of any affiliation)”. [Hesitant](../../packages/game/src/actions.ts#L370) refused Airlift as the extra card and accepted Paris. The face leaves the eligibility of unaffiliated Events unclear. [Tracking Device](../game/records/tile/c28507.md) has no printed once-per-turn limit. The [engine](../../packages/game/src/actions.ts#L325) and slip refused a second look. Neither question changes the 17 blocking IDs.

## How to reproduce

Use [Table & Turns](../../apps/ui/src/routes/debug/table/+page.svelte), Full view, seed 42, three seats `p1`–`p3`. Fork [lab-liabilities-blocks](../../packages/game/src/playtest.ts#L1647) at `playing.actions`. Clear the lab liabilities on all pages. Put only the listed sticker on black Allied or the listed restriction in both campaign and active restrictions. For the two regional marks use North America. Keep p1 in Washington with p2 unless specified. Transfer named cards from their holders, balancing supplies for token changes. Washington starts with two agents, an Incident, a bugged Control Center, a safehouse, North America’s Satellite and Allied 1. Allied 2 is in Atlanta.

I loaded disposable saves via Backup and the debug session. At 1440×932 and 1728×1117 I hovered each [order](../../apps/ui/src/lib/game/Orders.svelte#L93) in the built UI. A wholly blocked order showed a dash and an inspection slip naming the rule and condition below. Restrictions also displayed the Operations number and text. The document fit both viewports without scrolling. The tables distinguish these inspections from engine controls. I repeated the mixed choices, stacked exchange, last-box Undo and zero-action sequence through production controls at both sizes.

Use `./apps/playtest/play --run <run> --as p1 do <expression>` on a separate [lab](../../apps/playtest/lab) run loaded from each fork’s `saves/latest.json`. The expressions below returned `REJECTED` and exit 1 for all 18 attempts, counting both Watch List directions. For Oversight use `raw '{"type":"ACTION","action":{"a":"acquire-targets","objective":"lab-win"}}'` because the [parser](../../apps/playtest/src/commands.ts) can only resolve the short acquire key when offered. In the engine I compared [reject](../../packages/game/src/engine.ts#L338), [optionsFor](../../packages/game/src/options.ts#L1661) and session dispatch. The refused commands were absent from options and left the world unchanged. Each control appeared in options and dispatched successfully.

## Blocking liabilities

The [starting sheet](../game/records/sticker-sheet/liabilities.md) supplies eight stickers. Doors [11](../game/records/door/11.md), [16](../game/records/door/16.md), [21](../game/records/door/21.md) and [26](../game/records/door/26.md) supply four each. IDs follow the [registry](../../packages/game/src/content/pack.ts#L582). “Team move” means `drive-team:allied-1:atlanta`. “Give” means `share-give:seat-2:washington`.

| Sticker | Refused expression and condition shown | Accepted control |
| --- | --- | --- |
| Start · `authorities-watching` | `neutralize` with Incident | Remove Incident. Two agents fell to one. |
| [careless](../game/records/tile/a17770.md) | `neutralize` with Control Center | Remove Center and Bug, keep Incident. One agent removed. |
| [symptomatic](../game/records/tile/4d73f8.md) | `neutralize` with both p2 Symptoms transferred | Return Difficulty Breathing, retain Mild Paralysis. One agent removed. |
| Start · `cipher-decoded` | Give in marked region | Mark Europe instead. p2 received Washington. |
| Start · `tracked` | Team move while operative in marked region | Put p1 in Moscow. Same van reached Atlanta. |
| [suspected-allied-team](../game/records/tile/af1744.md) | Team move with Allied van | Add Neutral 1 in Washington. `drive-team:neutral-1:atlanta` succeeded. |
| Start · `airports-alerted-soviet` | `unrecorded:london` from Moscow | From Washington, discarded Washington. |
| [airports-alerted-neutral](../game/records/tile/cb43ea.md) | `unrecorded:london` from Mexico City | From Washington, discarded Washington. |
| [airports-alerted-allied](../game/records/tile/0ac850.md) | `unrecorded:london` from Washington | From Moscow, discarded Moscow. Held all three origin cards in each Airports fork. |
| [watch-list](../game/records/tile/e5595b.md) | `fly:paris` with Incident at Washington, then separately at Paris | Clear both ends and fly to Paris. With Paris still marked, fly to Rome. Both kept the Allied card. |
| [suspected-identify](../game/records/tile/593596.md) | `identify:lab-obj-uk:paris,rome,madrid` at Moscow safehouse | Remove sticker. Same three cards revealed Prague. |
| [bad-cover-story](../game/records/tile/ca010d.md) | `disable-satellite` at bugged Center | Remove sticker. North America lost its Satellite. |
| [marginalized](../game/records/tile/e9055a.md) | `checkpoint:atlanta:washington` | Remove sticker. Washington paid for the Atlanta edge. |

## Restrictions

For assembly use `assemble-team:washington,paris,rome,new-york,london` after moving London from p2. Use the same Moscow identification and Washington exchange as above. The last six rows describe prices and effects. Their paid options stayed available.

| Operations | Attempt and visible rule | Accepted result |
| --- | --- | --- |
| [50 · oversight-required](../game/records/operations/i40.md) | Acquire `lab-win` from Toronto despite Allied 1 in Washington. Washington required. | Move p1 to Washington. Objective completed. |
| [51 · erratic](../game/records/operations/i39.md) | Give in Washington | Move both players to Paris. Research Assistant still gave Washington. |
| [52 · too-cautious](../game/records/operations/i38.md) | Assemble in Washington even at 5/5 Allied | Put p1 at a Paris safehouse. Same five cards placed Allied 3. |
| [59 · callous](../game/records/operations/i31.md) | Team move with p1 in Toronto outside a safehouse | Put p1 at Moscow safehouse. Same van reached Atlanta. |
| [53 · passive](../game/records/operations/i37.md) | Build in Paris paying only Paris | Add Madrid as `extraCard`. Safehouse built. |
| [54 · evasive](../game/records/operations/i36.md) | Three Europe cards alone refused | Add Washington, consistent with the any-region erratum. Prague revealed. |
| [55 · arrogant](../game/records/operations/i35.md) | Five Allied cards alone refused | Add Madrid. Allied 3 placed in Washington. |
| [56 · hesitant](../game/records/operations/i34.md) | Commercial flight to neutral Madrid with no extra | Discard Madrid and Paris. |
| [57 · unpredictable](../game/records/operations/i33.md) | `fly:paris` accepted in both forks | Paris discarded automatically with 57, kept without it. No separate unpaid command. |
| [58 · soft](../game/records/operations/i32.md) | Give with no `extraDiscard` | p1 discarded Paris, p2 received Washington. |

## Overlapping rules and exceptions

- With Erratic, Soft and Cipher Decoded, Give first named Erratic. [Call Sabik](../../packages/game/src/actions.ts#L331) with two boxes ignored 51 for free. A repeat was refused. Share intel then named Cipher Decoded and still showed 58. Changing to Soviet removed the active liability. Soft still required payment. After giving Washington and discarding Paris, p1 had two actions left. Separately, [Undocumented Actions](../game/records/legacy/04-22.md) removed Erratic from the game, kept it in the campaign and allowed Give at full starting actions.
- At zero actions the first refusal was “No actions left this turn”. All three [free actions](../../packages/game/src/actions.ts#L110) worked. Use the last Sabik box for Erratic, look at two Threat cards with Tracking Device, close Known threats, then spend an [Action token](../game/records/tile/8004f3.md). Actions went 0 → 0 → 0 → 1. In engine continuations the peek barred Undo, Give spent the new action and Erratic blocked p2’s return transfer after handoff.
- In Toronto, Callous took precedence over Tracked and Suspected. Ignoring Callous exposed Tracked and exhausted the last box. Watch List blocked even a fully paid Hesitant flight from Washington. Marginalized blocked the ordinary checkpoint action, but [Border Security](../game/records/legacy/05-09.md) let p1 mark that same edge at four actions. p2 could not answer p1’s decision. p1 finished, then p2 and p3 passed.

## Eleven triggered liabilities

I followed [lab-liabilities-passive](../../packages/game/src/playtest.ts#L1500) through six turns, counting commands from one. Use the starting sheet for Soviet, [11](../game/records/door/11.md) for neutral and [21](../game/records/door/21.md) for Allied variants. Ten liabilities triggered during [turn resolution](../../packages/game/src/flow.ts). Incautious triggered during [Disrupt Trial](../../packages/game/src/actions.ts#L1261).

| IDs | Observed result |
| --- | --- |
| `hassled-soviet`, [hassled-neutral](../game/records/tile/add460.md), [hassled-allied](../game/records/tile/8370a1.md) | Without safehouses in Moscow, Mexico City and Toronto, the respective active seats discarded Moscow, Istanbul and Toronto after drawing, steps 4, 11 and 18. |
| `followed-soviet`, [followed-neutral](../game/records/tile/1f7195.md), [followed-allied](../game/records/tile/77aa24.md) | Same cities, zero agents before handoff. One added at steps 6, 13 and 20. |
| `monitored-soviet`, [monitored-neutral](../game/records/tile/d499f0.md), [monitored-allied](../game/records/tile/c71e6c.md) | After moving to Washington and changing to Allied, Allied and Soviet respectively, Warsaw/Prague, Osaka/Manila and London/Paris cost one cover each at 26, 36 and 44. p3 chose Careless at 45. This counted as acquisition only. |
| `recognized-region` | At 27 the New York Incident cost p1 another cover in Washington, inside the marked North America region. |
| [incautious](../game/records/tile/d06bb8.md) | At 32 p2 used `disrupt-trial:lab-trial` and gained Mild Paralysis and Difficulty Breathing. p1 chose `door14:open` at 33. |

## Evidence limits

- I ran [recording coverage](../../scripts/recording-coverage.ts) in plain and `--json` modes separately per embedded save. **120/120 commands verified, 45/45 end saves matched**, including 100 commands in 35 engine forks and 20 in ten UI forks. Four Help uses were undone. All 165 [frames](../../packages/game/src/record.ts) passed invariants. Independent forks overlap and cannot be combined as one history. Prior results and completion of these in-progress attempts remain unverified.
- The 18 play CLI audit rows identified all 17 blockers. Separately I captured 40 rejected dispatches, including the equivalent probes, stacked conditions, payment, authority and Undo checks. [Exact reason matching](../../apps/playtest/src/coverage.ts#L727) attributed 32 to 20 IDs, the blockers plus Passive, Soft and Hesitant. Arrogant and Evasive returned prices. Both audit sets alone yielded zero registry hits. Only accepted play established the 11 liability effects and six restriction costs, consistent with the [effect audit](effect-check.md).
- Lab 4’s bare Identify probe gives p2 no payment in Washington with only two European cards. Removing Suspected alone cannot make it legal. Its briefing also says one Washington agent while the board has two. The labs stock even assigned stickers as available. I chose an unused sticker at 45. The November forks reintroduce restrictions directly despite [11-02](../game/records/legacy/11-02.md) clearing them on the CIA path. These cases establish enforcement, without proving campaign reachability, other power combinations or network consent.
