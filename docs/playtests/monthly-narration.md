# Who advances the briefing?

December 13, 2026 · B08, D04, D05, D07, G03, M00–03 · built `bd367350`, protocol 20

I used [BrowserHarness](../../scripts/interaction-harness.ts) with disposable Chrome profiles, normal motion and the built Bun server bound to loopback. The live screens sampled at 1440×932 and 1728×1117 fit without document scroll. I checked the displayed controls and the host’s saved `narrationMaster` field at the handoffs. One screen gives the local reader the controls without a shared role label.

## Listener controls

**Finding before the [report correction](table-controls.md#reading-and-buying-upgrades).** In another Prologue timeout the guest led. The host had no Continue on 166 or 150, then saw a disabled Continue on the mission report at both widths. Space left the report in place. The guest’s Continue was enabled. [MissionReport](../../apps/ui/src/lib/resolution/MissionReport.svelte) renders the button even without a handler. The correction hides the listener’s advance on the tally and keeps the earlier Begin debrief vote.

In Story & Sound on 00-01, One screen and Narration Master offered Continue. Listener named Jo and omitted Continue. Read only also omitted Continue. With Jo (you), pressing Continue registered Advance received. On Box 0004 I turned to shared page two as master and switched to Listener. At both sizes the listener had no Turn page. Previous opened page one privately. Return to shared page restored page two and the shared counter stayed at two of four.

## The draw and the next month

- **Fresh Prologue.** New campaign on One screen at 1440 had no saved master in the lobby and a seated ID after Play Prologue. In a fresh shared room the 1728 host voted first. After the 1440 guest voted, both named Rain, the guest. Only Rain had Next line. Space there brought both to Coop’s greeting.
- **Replay Prologue.** I started from a staged timeout in Table & Turns, then imported separate copies through Continue. In the room, Agent 1 hosted at 1728 and Agent 2 joined at 1440. After both voted to debrief, Agent 2 replayed and stopped the voice, pressed Space and clicked the empty continuation area. Both stayed on 166. Only Agent 1 could advance through 150 and the report. The host save held Agent 1 before debrief, in the retry lobby and after both voted Replay Prologue. Setup still needed both votes.
- **Leaving training.** A separate synthetic timeout made with the pre-role fixture from `6fa2e255` had no master. Hosting it assigned Agent 1. Both voted to debrief. After 166, 150 and the report, both chose Start January. The January lobby save had no master. Both chose Begin briefing. Agent 1 was selected again. Coop went straight to the alias introduction. Guest reload restored that line without Create aliases. The host advanced to the fitting room. On a separate current One screen copy at 1728 I also followed the report through Start January and Begin briefing to Create aliases.
- **Direct January.** Wind hosted at 1440 and Rain joined at 1728. Both chose Start January. No master in the lobby save. Both chose Begin briefing. Rain alone got Next line on the opening background story. Space on Wind’s screen left that line in place. Rain advanced to Coop’s greeting. Reloading the host restored both players to that greeting with Rain still leading.
- **February retry.** In a shared room with a 1440 host and 1728 guest, I imported the first attempt’s budget with Agent 2 assigned. Both reviewed upgrades and voted to finish. Agent 1 saw Observing while Agent 2 dragged Cash and opals down to tear it. The save kept Agent 2 through the move to attempt two and both votes to Replay February. Setup waited for both people.
- **February to March.** I imported the second attempt’s budget in a separate room with the same seats. Both reviewed upgrades and voted to finish. The host save went from Agent 2 to no master in the March lobby. After both voted Start March, the save named Agent 2 again and the Legacy index advanced from 25 to 29. Both saw Coop’s March briefing. Space on the host left it unchanged. Only the guest could continue and lift the lid. The host saw Observing while the guest was offered sealed Box 0001.

## A substitute and a passport holder

In the direct January room Rain chose Leave room. Wind saw Away and used Cover seat. The same greeting now named Wind and offered Next line. Rain rejoined without Next line. Space there left the greeting unchanged. Rain requested Return to seat. Wind opened Seat request and approved. Next line and the role returned to Rain without moving the reading.

In Table & Turns I opened Dr. Bennett’s first Surveillance scratch and selected the circle twice. On One screen at 1440, reloading after confirmation restored Clear. Continue returned to Agent 2’s turn with four actions.

In a separate copy, Agent 1 was the saved narrator and host at 1440. Agent 2 held the passport at 1728. Only Agent 2 could select the first circle. While Confirm scratch was armed, Space on the host left the foil unresolved. Neither screen’s visible text or exposed controls named the result before confirmation. After Agent 2 confirmed, the host saw Clear and a wait for Agent 2. Only the holder had Clear · Continue. Host reload preserved the revealed mark and the same ownership. The guest continued to turn one with four actions.

## Version boundary and scope

A 1440 guest built from the protocol 19 UI at `8b13ad26` using the worktree’s installed dependencies joined the protocol 20 March room via a second loopback port proxying the same local signaling server. The guest saw a different-version warning, Reload game and Return home, without the table. Reload game repeated the warning. I did not reverse the versions or exercise public signaling.

For reproduction use [tableFixture](../../apps/ui/src/lib/debug/table.ts) with two seats, seed 42 and ordinary hands. Use `endFixture` with `prologue-play` and `none` for the training timeout. For the mark use `coverFixture` with `march-medusa` and burn off, setting the master to `p1`. Match the disposable player IDs to the fixture players `p1` and `p2`.

For the budgets use [createMilestoneScenario and advanceThroughMonth](../../packages/game/src/scenarios.ts) with the same seat count and seed. From `february-play`, run to the retry lobby, dispatch `START_GAME` as p1 and run to the March lobby. Capture `toSave` before the first `FINISH_UPKEEP` of each attempt and set `narrationMaster` to `p2` on each copy. Both had zero world violations. The room runs start at those budgets. The engine played the intervening turns separately.

**Invalid debug shortcut.** I discarded an earlier One screen run using `endFixture` with all objectives completed on `february-play`. It jumped to Briefing complete. Repeating the transition in the engine left the Legacy index at 19 and March with no objectives. Marking objectives complete bypasses [the trial debrief that consumes 02-05](../../packages/game/src/legacy.ts). This result is specific to the staged shortcut.

No earned saves, full intervening turns, random distribution study, packet inspection or frame-by-frame motion audit. The observed controls and saved values cover the handoffs above.

All three root lints, typecheck, 268 tests and build passed.

## Story & Sound and the shared opening · December 13, 2026

At 1440×932 and 1728×1117 the opening recording fit on one sheet with one copy of the speech. In Story & Sound, Seated player could advance ordinary dialogue and stopped before the personnel photo. Switching to Narration Master let the reader reveal it.

Two fresh browsers joined the same built game and voted to play the Prologue. The guest advanced the opening, then the host advanced Coop’s greeting. Only the guest had Next line for the photo. Space on the host left both on the same line. Advancing on the guest revealed the personnel file on both screens and returned Next line to both players.
