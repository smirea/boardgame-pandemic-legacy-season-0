# Assembly and asset refusals

**December 12, 2026 · B01 B03 E04 E06 M08 · Campaign spoilers.** Reproduced the August reports on synthetic November starts. Used the local production build, Table & Turns first, then Continue → Import a backup → One screen and Replays. Both 1440×932 and 1728×1117 had zero document scroll. Only disposable profiles and staged recordings were used.

## Recreate the two reports

Start [lab-kit-occupations-events](../../packages/game/src/playtest.ts) at seed 42 with Agent 1 through Agent 3. Clear active restrictions. Make black Allied the active Hospital Administrator with no liabilities and codes 424, 715 and 405. Return all teams and agents to supply. Place Soviet 1 and two agents in Bangkok. Replace the active hand with London, Madrid, Rome, Moscow, Prague, Kiev and Warsaw. Move cards out of their previous piles or hands, maintain deck piles and balance supply. Start a fresh recording as in the [equipped checks](equipped-check.md).

- On the base build, Assemble team listed three counts. Use 715 repeated its printed rule. In the updated build, Agent 1 saw Washington limited to Allied teams and the matching safehouse rule. Allied read 2/4, need 2. Soviet read 4/4, Soviet city only. Agent 2 inspected the same active hand with Tab and hover. Pressing a disabled order left all four actions intact.
- With Allied 1, 2 and 3 in Washington, London and Atlanta respectively, Neutral 1 in Washington and Soviet 2 in Bangkok, 715 named all three active cities without agents. It grouped both inactive vans in Neutral Bangkok with its two agents. Rechecked the count in debug and One screen at both sizes.
- Separately, move the pawn to Prague. Four Soviet cards were ready but the safehouse was missing. Back in Washington with only London, Toronto, Rome and Washington, Arrogant left one extra City card to pay despite 4/4 Allied. At zero actions 715 reported the turn limit.

## Play and replay

Use the mixed position above. Move Neutral 1 to Bangkok, put three agents in Atlanta and deal Agent 1 London, Toronto, Rome, Washington, Moscow and Prague. Agent 2 could read the two relocation options without starting one. The acting seat committed these six commands through Home.

1. At 1440, spend the four Allied cards and relocate Allied 2 from London to Washington. A frame during payment showed London travelling toward the Player discard. The log named the chosen team and route.
2. Undo restored the six cards, four actions, original team and both options.
3. Use 424 in Atlanta. It removed one agent and reported its spent use.
4. Use 715 in Bangkok. Neutral 1 made the city eligible alongside both Soviet vans. Two agents left and Atlanta remained available.
5. At 1728, use 715 again in Atlanta. The last two agents returned to supply. The slip reported no agents on the board.
6. Relocate Allied 3 from Atlanta to Washington. With zero actions, 715 now reported no actions left.

Save and leave → Replays. Stepped forward at 1728 and back at 1440. The hand, log, 424 use, 715 availability and both refusals followed the displayed position. Rechecked End, Step back and Start with reduced motion. The existing slip opens to the left and clears on choosing. The hand slots, discard, van route, undo paths and sound bindings are unchanged. Seeking returned directly to the recorded state.

## Other denials and limits

In debug, an empty hand showed the missing exchange and gift cards. Crime Boss and Field Medic named the contact’s area with no eligible pieces. Checked Cobbler without a matching set, Test Pilot without satellites, a Visa in Washington and both 405 and Black Book with only London, a team and a safehouse there. Separate spectator projections covered a spent Tracking Device, a missing team in the Cobbler’s city and an exhausted replacement supply. These checks supplement the [legal effects](equipped-check.md). Live remote clients, audio playback and earned campaign history were outside this pass.

Passed `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (185 passed) and `bun run build` (chunk size warning).
