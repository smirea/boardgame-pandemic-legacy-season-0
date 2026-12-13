# Duplicate receipts · December 12, 2026

H07, B05–07 and V04. Built from `ed76b15` with the receipt changes. Used Table & Turns first, then two seated players in an isolated Campaign room on the worktree server. Both documents fit 1440×932 and 1728×1117 with no document scroll. All six repository checks passed, including 185 tests.

## Reproduction

Start with January upkeep, two players and seed 42. Set the disposable budget to 12 and London’s surveillance to three. The original rehearsal set it to four, beyond the limit for an imported starting position. The integrated run used three and verified the recording from its initial frame. Buy Counter-surveillance in London, Havana, Kiev, Lagos, Riyadh and London in order. Turn back to the first receipt page and refund London. On `ed76b15` the first row slid to the bottom. The off-page marker disappeared and no slip returned to stock.

With the fix, Shift+Tab from Previous Receipt page to the first refund and press Enter. At 1440 the inert slip moved from x=1036 through 763 and 368 toward Counter-surveillance in the catalog. The sixth key stayed with London, the four other rows moved up and focus returned to Counter-surveillance. The balance rose from six to seven.

## Same labels and interruptions

- At 1728 interleave London, Dr. Carter's Atlanta Visa, Havana, Dr. Bennett's Atlanta Visa, London, Lagos and London. Refunding the fifth line moved only that slip from x=1238 through 917 and 441. The first and seventh kept their keys. Opening Bennett's Visa and pressing Escape restored focus to her receipt. Refunding Carter's Visa left Bennett's in place.
- With five lines left, refund the last London and buy it again during departure. The same key reversed, with one copy at a time. Sending two refunds before the next paint removed just the first London and Bennett's Visa. Havana, Lagos and the remaining London kept their keys. The engine only offers Undo during actions. These reversals used accepted budget commands.
- With identical London rows fifth and sixth, refund the fifth with the reduced-motion media query emulated in the tab. The sixth retained its key, with no translated or departing slip. Restoring the six-line fixture with normal motion also produced no flight.

## Two seats

The host at 1440 and guest at 1728 started with London, Carter's Visa, Havana, Bennett's Visa, London, London, Lagos and London. Both turned back. The guest refunded row five. Only that London left on both screens. The host refunded the first London, then the guest refunded Carter's Visa. Both kept Bennett's Visa and the surviving London keys.

The host placed London again. Only the sixth receipt flew from the catalog to the new page. With both players back on page one, the host refunded row five and both saw that slip return. The guest placed London again, then refunded it on page two while the host inspected page one. Only the guest saw a departing slip. The host retained the fifth London. Both settled with five rows, seven points, two surveillance in London and no departing copies.

The host has the surviving engine objects. The sender also has the requested index. A receiving guest sees an ordered list without a refund index. Matching both ends identifies separated repeats. For indistinguishable adjacent copies, a guest without the index uses a visible matching row when possible. Exact agreement on which adjacent copy left across different pages would require the host to send that identity.

## Independent review follow-up

Neon identified three gaps in `1198c55`. The rebuilt app passed all six checks, including 185 tests.

- **Restore and edit together.** With an empty budget ledger in Table & Turns, loading six purchases and sending a refund in the same JavaScript turn reproduced a duplicate-key error and a 500 page. At 1440 the corrected view settled directly to five distinct rows and seven points. A subsequent ordinary refund flew back and raised the balance to eight. At 1728 replaced six identical rows with six mixed ones and immediately refunded the fifth. The five surviving rows settled quietly. On a fresh load, Shift+Tab and Enter refunded row five with the sixth key intact.
- **Interrupted guest.** Closed the guest's reliable channel on the outgoing fifth-row refund in the disposable room. Reconnected with all six rows intact. Turned to page two and refunded London there. Only row six left on the host at 1440 and guest at 1728. Both retained row five and seven points. Rejection notices also clear the request. The exercise covered disconnection and retry, without forcing a separate server rejection.
- **Replay.** To stress row identity beyond the legal supply, loaded a synthetic recording of six identical London purchases with an older save shape that required migration. The migrated frames shared no receipt objects. Played the recorded refund of row six at 1440. The visible slip moved from x=1035 through 286 and 169 toward stock. The other five keys remained, with seven points left. Replay uses the same ordered-list matching as a receiving guest.
