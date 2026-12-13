# Liabilities and restrictions at the table

**Campaign spoilers · December 12, 2026 · `5d47d542` · B01 B03 E06 E12 V01 V03.** All [24 liabilities and ten restrictions](../../packages/game/src/content/pack.ts) affected play. Eleven liabilities fired and six restrictions changed a payment in retained recordings. The other 13 stickers and four restrictions blocked otherwise payable orders. The [refusal audit](refusal-check.md) supplies rejected commands. Below are built controls and outcomes. [Equipped effects](equipped-check.md) already covers 12 occupations, three specializations and 31 assets including seven distinct Visa moves.

## Initial finding

Fixed in `a72e80c`. See the [short-reserve verification](illness-check.md#incautious-with-a-short-reserve). The reproduction below describes `5d47d542`.

**[Incautious](../game/records/tile/d06bb8.md) overstates the cost of disruption.** In Lab 4, discard Agents 2 and 3’s Cities, leave their Symptoms, then give Agent 2 four more and Agent 3 six (1440) or five (1728). Put Incautious on Agent 1. Both the Disrupt trial slip and confirmation promised “Gain two symptoms.” Disrupt Atlanta from Washington for one action and advance 154. With zero left, the hand stayed at five. With one, only Radiating Back Pain arrived. The [order](../../packages/game/src/options.ts#L1329) assumes two even though [the reserve](../../packages/game/src/helpers.ts#L454) can run out. Only the latter earned a trigger.

## Repeat the starts

Run `bun run build` then `API_PORT=46193 bun run start` on a free private port. In Debug → Table & Turns select three people, seed 42, Lab 4, F8. At 1440×932 hover Neutralize and disable North America’s Satellite. At 1728×1117 Undo restored four actions and the order. Share intel explained Cipher Decoded.

For fresh forks use [getScenario](../../packages/game/src/playtest.ts) with seed 42 and p1–p3 named Agent 1–3. Lab 3 is `lab-liabilities-passive`, Lab 4 is `lab-liabilities-blocks`. In Lab 4 clear every alias’s liabilities. Apply the indicated stickers to black Allied unless specified, mark North America and set both restriction lists alike. Activate the indicated alias or change to it at a safehouse. Keep Lab 3’s prepared aliases except where replaced. Move named cards from existing hands or deck, maintain deck piles and balance supplies. Use `giveSymptomCard` for new Symptoms. Stage Draw or Threat with [stackForPhase](../../packages/game/src/engine.ts), zero actions and for Threat one drawn, one left. Import `save = toSave(world)` with `save.record = createRecording(structuredClone(save))` via Continue → Import a backup → One screen. Used [disposable Chrome profiles](../../scripts/interaction-harness.ts) with reduced motion. Widths below identify the acting view.

## Draw, discard and handoff

| Lab 3 start | Observed result |
| --- | --- |
| 1440 · stock, end actions, turn both Player cards, confirm discard, turn both Threats. Begin each next turn and clear surveillance. | **Hassled** Soviet, Neutral and Allied cost Moscow, Istanbul and Toronto respectively at commands 4, 11 and 18. **Followed** added one agent in Moscow, Mexico City and Toronto at 6, 13 and 20. |
| 1728 · start at Draw with a Moscow safehouse, then repeat with one agent there too | Both went straight from five cards to Threats. Only the empty city gained a Followed agent. Separately at 1440 in Lab 4 place Agent 1 with Followed Allied in empty Toronto. Distribute agents elsewhere in groups of up to three, leaving Bangkok empty and one in supply. Bangkok took it on the last Threat. Report 0/3, log “needed an agent in Toronto”, zero there. The [old false placement](effect-check.md) is fixed. |
| Draw in Moscow with a safehouse, one agent and **Monitored** alongside Hassled Soviet. Swap the pair to the top. | Warsaw + Prague (Soviet, 1728), Osaka + Manila (Neutral, 1440) and London + Paris (Allied, 1440) each cost one cover on the second draw. Without the house or agent at 1440, the Soviet scratch came first, then Hassled took Prague. At 1728 with neither house nor agent and only Monitored Allied and Monitored Neutral, San Francisco + Bogotá cost no cover. |
| Host online, host Agent 1 at 1728, approve guest Agent 2 at 1440. Start Agent 2 at Draw. | After San Francisco and Bogotá, only the guest could choose. Reload guest, discard Bogotá, draw both Threats. Both saw Followed add one in Mexico City. Host replay showed Hassled pending at 2, discard at 3 and placement at 5. Step back restored one Threat due. |
| Reverse widths. At Threat move New York from seventh to first. Give each active alias **Recognized** for North America. Place seats in Washington, New York and Moscow. | New York’s fourth agent drew Istanbul. Host scratched once even inside Washington’s house. Guest scratched for the Incident, reloaded and scratched mark two for Recognized. Only the current holder could scratch. Moscow lost nothing. One recorded draw, three losses. |

## Refused and paid orders

Hover the named order before each change. Lab 4 starts with two Washington agents, an Incident, a bugged Center, a safehouse and Allied 1. Agent 1 holds Washington, Paris, Rome, Madrid and New York. Ordinary actions cost one.

| Rule and blocked condition | Legal comparison |
| --- | --- |
| 1728 · **Authorities Watching** with Incident, **Careless** with Center on Soviet, **Bad Cover Story** there with Satellite | In separate Allied starts remove just the Incident or just the Center and Bug with the corresponding sticker. Neutralize took one each time. At 1440 without Bad Cover Story, disable the Satellite and Undo. |
| 1728 · **Symptomatic** with Agent 2’s two Symptoms | Return Difficulty Breathing, neutralize, Undo twice. The block returned. Separately stack Incautious and Symptomatic. Disruption gave Lack of Coordination and Slurred Speech, disabled Undo and blocked Neutralize. Treat Slurred Speech, neutralize and Undo twice. Replay End showed the block, Step back allowed removal. |
| **Airports Alerted** Allied, Soviet and Neutral blocked Unrecorded flight from Washington, Moscow and Mexico City respectively at 1728 with origin card held | At 1440 hold all three origins. With both Soviet and Neutral stickers fly from Washington to London. With Allied fly from Moscow to London. Each spent just its origin. |
| 1728 · **Marginalized** and **50 Oversight Required** in Mexico City with its card | Switch to Neutral, pay Madrid for the Atlanta edge, Undo, fly unrecorded to London. At 1440 in Washington acquire the Washington target under 50. |
| 1728 · **Suspected** (Identify) in Moscow with Moscow added. **54 Evasive** separately with only Paris, Rome and Madrid. | Switch to Soviet and pay those three to reveal Prague. Under 54 at 1440 add Washington as the fourth payment per [errata](../game/rules/rulebook.md#identify-target-city). Prague appeared, New York stayed, Undo locked. |
| **59 Callous**, **Tracked** and **Suspected** (Allied Team) | At 1728 in Toronto, Callous came first. Call Sabik for free with three boxes to expose Tracked. At 1440 in Moscow under 59 and Tracked, drove Allied 1 to Atlanta. Suspected alone on team movement blocked both Allied vans. Add Neutral 1 in Washington at 1728. Both refusals remained on hover and Neutral 1 reached Atlanta. |
| **Watch List**, **56 Hesitant**, **57 Unpredictable** | Washington Incident blocked all flights at 1440. Switch to Neutral without the sticker, fly to Paris, Undo and repeat. Paris discarded under 57. With both ends clear and Watch List alone at 1728, Paris stayed. Move the Incident to Paris under 56 + 57 and Watch List. Hover named Paris, Madrid cost Madrid + Paris. Undo, drive Neutral 1 as above and repeat the flight. |
| 1440 · [56](../game/records/operations/i34.md) with Madrid alone or Madrid + Airlift | Both required another City. Add Moscow, fly to Madrid, keep only Airlift. The printed “additional card (of any affiliation)” leaves unaffiliated Events ambiguous. This confirms the game’s City-only interpretation. |
| **52 Too Cautious** and **55 Arrogant** with London added in Washington at 1440 | 52 blocked even at 5/5 with Madrid extra. At 1728 without 52 or Madrid the slip said 5/5, need one extra. With both rules and all six cards at a Paris safehouse, Allied 3 deployed for all six. |
| 1440 · **53 Passive** in Paris with Paris alone | Add Madrid. Confirmation named both discards. Build, Undo and rebuild left zero cards and three actions. |
| **51 Erratic**, **Cipher Decoded**, **58 Soft** | At 1440 the Washington card alone could not fund Give under 58. At 1728 in Paris with all three rules, Research Assistant gave Washington for Paris. See shared reversal below. |

**Shared reversal.** Host Agent 1 at 1440 and guest Agent 2 at 1728 in Washington. With three Sabik boxes both saw 51, then Cipher Decoded after waiving 51 for free, then only 58 after switching to Neutral. Guest declined Give with no charge, then agreed to Give and Take. Both proposals named Washington and Agent 1’s respective discards, Paris and Madrid. Hands went 5/5 → 3/6 → 3/5. Host replay showed the three successive slips at 0–2 and both transfers at 3–4. Stepping back restored the guest’s sixth card.

## Evidence boundary

Table menu → Download backup, then [recording coverage](../../scripts/recording-coverage.ts) with `--json` separately per file. **34/34 end saves matched, 95/95 commands verified including nine Undos, 129/129 [frames](../../packages/game/src/record.ts) passed invariants.** Three host downloads contributed ten commands. No credit for inspections, declines, sticker collection, debug or undone effects. No document scroll in sampled views. All six root checks passed, including 185 tests and a build with a chunk size warning.

These are synthetic positions. Lab 4 reinstates restrictions even after [11-02](../game/records/legacy/11-02.md). The forks establish neither campaign reachability nor every combination, prior history or full motion continuity.
