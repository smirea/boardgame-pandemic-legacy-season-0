# Inspecting a passage before spending a token

December 13 · B01, B04, E05, H02, H03, V04 · synthetic December CIA only. Started at `ba7b9e01`. Read root [AGENTS.md](../../AGENTS.md) fully on entry, handoff and immediately after every compaction. Repeat this instruction in assignments and handoffs.

## Reproduction

Use the four-seat seed 42 [Visit fixture](../../apps/ui/src/lib/debug/infiltration.ts) at Gatehouse or Entrance. Set actions left to zero and give the acting seat one Action token. For a short hand keep only Tokyo or return everything to the bottom Player pile, adjusting its size. For an open tunnel place the Gatehouse sticker and decrement the reserve. For no stock set the reserve to zero with the hatch still locked. For sealed rooms keep only doors 1 and 2 open. Run `project`, then export `toSave(world)` with a fresh recording. Import each backup in a separate browser context.

Before the fix the empty-hand tunnel at 1440 and the one-card hatch at 1728 both said only “No actions left this turn”. The Infiltrate summary repeated the limit for each passage without naming its destination.

## Built observations

- Debug Infiltration. At 1440×932 Enter on the Gatehouse hatch brought up the keypad picker. At 1728×1117 Two routes showed Door 10 and Greenhouse from Laboratory with Istanbul as a reveal.
- One screen. Tab and Shift+Tab showed the one-City tunnel requirement at 1440 and keypad total 1 against 10 at 1728. Enter on each disabled control opened no order. Spending the token removed only the action limit. Undo restored both messages. With no stock the locked hatch reported no Tunnel stickers in reserve. Infiltrate listed the limit once, then Entrance, Loading Dock and Monitoring Room with their separate requirements. At Entrance the preview named Novosibirsk. After spending the token, Enter offered three reveals. Revealing Novosibirsk reached Courtyard with seven cards.
- Shared. The 1728 guest held seat one and the 1440 host observed. Both read Reveal Tokyo on the tunnel. After spending the token the guest chose Tokyo from six options. Both saw one crossing to Monitoring Room, seven cards and two pending reveals. Only the guest had the choice.
- Reversed sizes. Both saw Door 3 missing #3 and Door 7 requiring a Tokyo and Novosibirsk discard. The guest unlocked the hatch with those two cards. The log still called it Door 7, the hand held five and the tunnel preview named Shanghai. Undo restored seven cards and the closed hatch on both clients. The isolated playtest CLI showed unopened Door 3 and Door 7 in `sites` without either hidden room ID. The existing historical briefing in `status` mentions a loading dock.
- Chrome with reduced motion. Document dimensions matched both viewports. All three lints, typecheck, 224 tests and build passed.

Only projected refusal text changed. Existing focus and hover open the inspection slip. Inspection moves no piece. A confirmed crossing still moves the pawn between rooms, and unlocking moves the payment from hand to discard and puts the sticker on the hatch. Escape dismisses the picker and Undo restores eligible actions. No binding, command, save, network or animation changes.

## Integrated December check

A separate copy from the Monitoring Room retained Peking and three action tokens, with zero actions left. The closed Archives hatch’s accessible name and hover both identified the exhausted actions and the two points available against a requirement of ten. Checked in built Table & Turns and One screen at 1440×932 and 1728×1117.
