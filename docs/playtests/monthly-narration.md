# Who advances the briefing?

December 13, 2026 · B08, D04, D05, D07, G03, M00–03 · built `bd367350`, protocol 20

No blocker observed in these two-person rehearsals. I used [BrowserHarness](../../scripts/interaction-harness.ts) with disposable Chrome profiles, normal motion and the built Bun server bound to loopback. The live screens sampled at 1440×932 and 1728×1117 fit without document scroll. I checked the displayed controls and the host’s saved `narrationMaster` field at the handoffs. One screen gives the local reader the controls without a shared role label.

## The draw and the next month

- **Fresh Prologue.** New campaign on One screen at 1440 had no saved master in the lobby and a seated ID after Play Prologue. In a fresh shared room the 1728 host voted first. After the 1440 guest voted, both named Rain, the guest. Only Rain had Next line. Space there brought both to Coop’s greeting.
- **Replay Prologue.** I started from a staged timeout in Table & Turns, then imported separate copies through Continue. In the room, Agent 1 hosted at 1728 and Agent 2 joined at 1440. After both voted to debrief, Agent 2 replayed and stopped the voice, pressed Space and clicked the empty continuation area. Both stayed on 166. Only Agent 1 had Continue and advanced through 150 and the report. The host save held Agent 1 before debrief, in the retry lobby and after both voted Replay Prologue. Setup still needed both votes.
- **Leaving training.** A separate synthetic timeout made with the pre-role fixture from `6fa2e255` had no master. Hosting it assigned Agent 1. Both voted to debrief. After 166, 150 and the report, both chose Start January. The January lobby save had no master. Both chose Begin briefing. Agent 1 was selected again. Coop went straight to the alias introduction. Guest reload restored that line without Create aliases. The host advanced to the fitting room. On a separate current One screen copy at 1728 I also followed the report through Start January and Begin briefing to Create aliases.
- **Direct January.** Wind hosted at 1440 and Rain joined at 1728. Both chose Start January. No master in the lobby save. Both chose Begin briefing. Rain alone got Next line on the opening background story. Space on Wind’s screen left that line in place. Rain advanced to Coop’s greeting. Reloading the host restored both players to that greeting with Rain still leading.
- **February to March.** On One screen at 1728, the staged February success report had Agent 2 saved. I dragged both objectives down to tear them, reviewed the budget and finished upgrades with three points unspent. The March lobby save had no master. Start March reached Briefing complete with Agent 1 saved. The milestone had already processed story material. This checks the month boundary only.

## A substitute and a passport holder

In the direct January room Rain chose Leave room. Wind saw Away and used Cover seat. The same greeting now named Wind and offered Next line. Rain rejoined without Next line. Space there left the greeting unchanged. Rain requested Return to seat. Wind opened Seat request and approved. Next line and the role returned to Rain without moving the reading.

In Table & Turns I opened Dr. Bennett’s first Surveillance scratch and selected the circle twice. On One screen at 1440, reloading after confirmation restored Clear. Continue returned to Agent 2’s turn with four actions.

In a separate copy, Agent 1 was the saved narrator and host at 1440. Agent 2 held the passport at 1728. Only Agent 2 could select the first circle. While Confirm scratch was armed, Space on the host left the foil unresolved. Neither screen’s visible text or exposed controls named the result before confirmation. After Agent 2 confirmed, the host saw Clear and a wait for Agent 2. Only the holder had Clear · Continue. Host reload preserved the revealed mark and the same ownership. The guest continued to turn one with four actions.

## Version boundary and scope

A 1440 guest built from the protocol 19 UI at `8b13ad26` using the worktree’s installed dependencies joined the protocol 20 March room via a second loopback port proxying the same local signaling server. The guest saw a different-version warning, Reload game and Return home, without the table. Reload game repeated the warning. I did not reverse the versions or exercise public signaling.

For reproduction use [tableFixture](../../apps/ui/src/lib/debug/table.ts) with two seats, seed 42 and ordinary hands. Use `endFixture` with `prologue-play` and `none`, or `february-play` and `all`. For the mark use `coverFixture` with `march-medusa` and burn off, setting the master to `p1`. Match the disposable room IDs to the fixture players `p1` and `p2`. These are staged mission outcomes and a pending scratch. No earned saves, full intervening turns, random distribution study, packet inspection or frame-by-frame motion audit. The observed controls and saved values cover the handoffs above.

All three root lints, typecheck, 268 tests and build passed.
