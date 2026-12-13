# Duplicate receipts · December 12, 2026

H07, B05–07 and V04. Built from `ed76b15` with the receipt changes. Used Table & Turns first, then two seated players in an isolated Campaign room on the worktree server. Both documents fit 1440×932 and 1728×1117 with no document scroll. All six repository checks passed, including 185 tests.

## Reproduction

Start with January upkeep, two players and seed 42. Set the disposable budget to 12 and London’s surveillance to three. The original rehearsal set it to four, beyond the limit for an imported starting position. The integrated run used three and verified the recording from its initial frame. Buy Counter-surveillance in London, Havana, Kiev, Lagos, Riyadh and London in order. Turn back to the first receipt page and refund London. On `ed76b15` the first row slid to the bottom. The off-page marker disappeared and no slip returned to stock.

With the fix, press Shift+Tab five times from Previous Receipt page to reach the first refund and press Enter. At 1440 the inert slip moved from x=1036 through 763 and 368 toward Counter-surveillance in the catalog. The sixth key stayed with London, the four other rows moved up and focus returned to Counter-surveillance. The balance rose from six to seven.

## Same labels and interruptions

- At 1728 interleave London, Dr. Carter's Atlanta Visa, Havana, Dr. Bennett's Atlanta Visa, London, Lagos and London. Refunding the fifth line moved only that slip from x=1238 through 917 and 441. The first and seventh kept their keys. Opening Bennett's Visa and pressing Escape restored focus to her receipt. Refunding Carter's Visa left Bennett's in place.
- With five lines left, refund the last London and buy it again during departure. The same key reversed, with one copy at a time. Sending two refunds before the next paint removed just the first London and Bennett's Visa. Havana, Lagos and the remaining London kept their keys. The engine only offers Undo during actions. These reversals used accepted budget commands.
- With identical London rows fifth and sixth, refund the fifth with the reduced-motion media query emulated in the tab. The sixth retained its key, with no translated or departing slip. Restoring the six-line fixture with normal motion also produced no flight.

## Two seats

Rechecked on the build from `3c99a08e` with the revision fix. The earlier eight-row example used four London stickers, which exceeds the cap of three. Use the January setup above and buy London, Carter’s Atlanta Visa, Havana, Bennett’s Atlanta Visa, London, London, Lagos and **Kiev**. Engine replay accepted all eight commands and every frame passed `violations`, starting with three surveillance in London.

The host at 1728 and guest at 1440 both turned back to page one. The guest pressed Shift+Tab from Previous Receipt page, then Enter. Only row five left, moving from x=1238 to 161 on the host and 1032 to 134 on the guest. The sixth key stayed with London. The host refunded the first London, then the guest refunded Carter’s Visa. Both kept Havana, Bennett’s Visa, the sixth London, Lagos and Kiev with seven points remaining. Escape from Bennett’s passport returned focus to her receipt.

For the two-page boundary alone, buy London, Havana, Kiev, Lagos, London and London. Starting with the host at 1440 and guest at 1728, refund row five as the guest. Both saw one slip leave. The host placed London again. The slip moved from the catalog to page two on both screens. The host turned back to page one while the guest refunded row six. Only the guest saw the departure. Both retained row five.

After swapping viewport sizes, the guest bought London again. We held the guest’s outgoing refund of row five until the host refunded it. The guest saw “The table has moved on. Choose again.” Both got one point back. After another placement we closed the guest’s reliable channel on the outgoing fifth-row refund. The ledger kept all six. On retry from page two only row six left on both screens. Both ended with five rows and seven points. Neither document scrolled.

The host has the surviving engine objects. The sender also has the requested index. A receiving guest sees an ordered list without a refund index. Matching both ends identifies separated repeats. For indistinguishable adjacent copies, a guest without the index uses a visible matching row when possible. Exact agreement on which adjacent copy left across different pages would require the host to send that identity.

## Restore and edit before the next paint

At `3c99a08e`, the first example below lifted London from the catalog at x=162 and 194. The second returned a phantom Havana. A restore skips the transition listeners. Live and replay listeners now receive the revision immediately before the edit. A gap resets the receipt keys and cancels motion for that paint, even if the resulting list looks familiar.

In the built `/debug/table`, choose two people, seed 42, January — Spend Budget (Upkeep), then F8. In this disposable tab’s console run the following once.

```js
const desk = window.__season0;
const empty = structuredClone(desk.getSave());
empty.world.game.upkeep.budget = 12;
empty.world.campaign.cities.london.surveillance = 3;
const send = match => desk.send(desk.legalOptions().find(match).command);
const buy = city => send(o => o.key === "buy:counter-surv:" + city);
const refund = index => send(o => o.command.type === "REFUND" && o.command.index === index);
const restore = save => desk.loadSave(structuredClone(save));
restore(empty);
buy("london");
buy("havana");
const two = structuredClone(desk.getSave());
buy("kiev");
buy("lagos");
const four = structuredClone(desk.getSave());
restore(empty);
```

Run each setup separately and let it paint. Submit the **entire middle cell in one console evaluation**, with no wait between calls. Refund indices start at zero.

| Setup | Same turn | At rest |
| --- | --- | --- |
| `restore(empty)` | `restore(two); refund(1)` | London, 11 points |
| `restore(two)` | `restore(empty); buy("london")` | London, 11 points |
| `restore(two)` | `restore(four); refund(3)` | London, Havana, Kiev, 9 points |
| `restore(two)` | `restore(four); refund(3); refund(2)` | London and Havana with fresh keys, 10 points |

At 1440×932 and 1728×1117 no receipt translated or departed in these cases. In the last case focus moved from the replaced refund button to Counter-surveillance. An interrupted refund followed by a restore and two edits also cleared the old departure. With uninterrupted live edits the last London reversed in flight under the same key, and two refunds before paint moved just the two removed rows. Reduced motion kept row six in place after refunding row five. In the Prologue, Drive or ferry to Atlanta and Undo returned Agent 1 to Washington and restored the log.

In Replays at both sizes, stepped through the six-city recording and its seventh command, a refund of row six. That slip returned from x=1035 to 134 and 1242 to 161. The five surviving keys stayed put. ArrowLeft restored six rows quietly. Engine replay accepted all seven commands and every frame passed `violations`. All six repository checks passed, including 185 tests.

## Focus after replacement

Neon found two ways to lose focus on `da7cf614`. Both reproduced at 1440×932 and 1728×1117. We repeated the following checks at both sizes after the focus fix.

- In the console setup above, substitute `send(o => o.key === "buy:asset:visa-1:black:allied:atlanta")` for `buy("havana")`. Restore two rows and open Carter’s Visa. Run `restore(four); refund(3); refund(2)` together, then press Escape. Focus returned to the replacement Visa button. A plain two-row restore followed by Upgrades returned there too.
- With the original two-point budget, buy London and Havana. Save that position. Choose Finish upgrades and Shift+Tab from Review to Havana’s refund. Restoring the same position kept the confirmation open and returned focus to Review. In the built campaign, Escape returned to Finish upgrades. After refunding Havana, previewing a Visa and pressing Escape returned to Carter’s portrait.
- In a disposable room, leave the spectator focused on Carter’s Visa. Take that browser offline and close its reliable channel while the host buys and refunds Havana. On reconnect the old button was detached, both clients had the same two purchases and ten points, and the spectator had focus on the Budget heading. A direct host refund of the focused Visa also moved focus to Budget. At 1728 we repeated the disconnect with the passport open. Escape after reconnect focused the new Visa button.

## Earlier independent review follow-up

Neon identified three gaps in `1198c55`. The rebuilt app passed all six checks, including 185 tests.

- **Restore and edit together.** With an empty budget ledger in Table & Turns, loading six purchases and sending a refund in the same JavaScript turn reproduced a duplicate-key error and a 500 page. At 1440 the corrected view settled directly to five distinct rows and seven points. A subsequent ordinary refund flew back and raised the balance to eight. At 1728 replaced six identical rows with six mixed ones and immediately refunded the fifth. The five surviving rows settled quietly. On a fresh load, Shift+Tab and Enter refunded row five with the sixth key intact.
- **Interrupted guest.** Closed the guest's reliable channel on the outgoing fifth-row refund in the disposable room. Reconnected with all six rows intact. Turned to page two and refunded London there. Only row six left on the host at 1440 and guest at 1728. Both retained row five and seven points. Rejection notices also clear the request. The exercise covered disconnection and retry, without forcing a separate server rejection.
- **Replay.** To stress row identity beyond the legal supply, loaded a synthetic recording of six identical London purchases with an older save shape that required migration. The migrated frames shared no receipt objects. Played the recorded refund of row six at 1440. The visible slip moved from x=1035 through 286 and 169 toward stock. The other five keys remained, with seven points left. Replay uses the same ordered-list matching as a receiving guest.

## Integrated quiet restoration

Repeated the four console cases above after `3193b9d` at both sizes, selecting the two-person seed 42 January upkeep milestone in the built Table. Remaining points were 11, 11, 9 and 10 respectively. No receipt moved during those restores. A subsequent standalone purchase of Kiev moved its receipt into the ledger and left 9. Both sizes fit without document overflow.
