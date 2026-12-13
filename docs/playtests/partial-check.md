# Partial refusals and team relocation

**December 12, 2026 · `0b9ea2f` · B01 B03 E03 E05 E06 E12 V03.** Rehearsal for the two findings shared by [orders](action-check.md) and [refusals](refusal-check.md). Used a disposable browser profile and the local build. Table & Turns in full view, One screen and Replays each fit 1440×932 and 1728×1117 with zero document scroll.

## Inspect a legal order

Start [lab-liabilities-blocks](../../packages/game/src/playtest.ts) at seed 42 with three seats. Clear black’s liabilities, activate Neutral with Watch List and Suspected Allied Team, move Washington’s Incident to Paris and place Neutral 1 in Washington.

- In Table & Turns at both sizes, hover and Tab showed Paris and the Watch List Incident rule under Commercial flight. Drive team named Allied 1 and Allied 2 with one Suspected reason. Agent 2 could inspect both orders and could not act. Agent 1 had Madrid, New York and Rome, and three routes for Neutral 1. Drove to Atlanta and flew to Rome in separate runs.
- At 1728, leaving the Incident at Washington and Neutral 1 in supply gave two wholly disabled orders with their original reasons. In the mixed case with Hesitant, Madrid stayed available and I paid Madrid and Paris. The hand fell to three.

## Follow a specific van

Add Arrogant to both restriction lists, transfer London and Toronto from Agent 2 and place Allied 3 in London. Import the combined position through Continue → One screen. Both sizes showed Paris and all three blocked Allied vans on hover and Tab. Drive team still offered Neutral 1. Assemble team offered Allied 2 and Allied 3.

1. At 1440, drive Neutral 1 to Atlanta and Undo. Assemble by paying everything except Washington. Allied 2 moved from Atlanta to Washington. Undo restored seven cards.
2. At 1728, fly to Rome, keep Rome and Undo. Repeat payment for Allied 3 from London. Both the short and full logs identified the selected van, source and Washington once per move. In debug, Agent 2 saw the same London route at both sizes. A separate 1440 debug run with Allied 3 in supply kept “Assembled Allied team in Washington”.
3. Save and leave → Replays. Step through the seven commands at 1440 and back at 1728. At both sizes the opening slips remained inspectable. Frames 3 and 7 showed the two different routes and one card. Frames 2, 4 and 6 showed seven cards and the original turn. Stepping back and forward repeated the result.
4. Continue the live save and change to Allied. The Suspected refusal cleared and 13 routes appeared. Drive Allied 3 to New York. At both sizes the full log retained London → Washington beneath the later drive.

The existing order slip and history text changed. No gestures, anchors, piece paths or interruption handling changed. These synthetic cases cover local seats and replay. Remote consent, earned campaign progression and other movement powers were outside this pass.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (182 passed) and `bun run build`.
