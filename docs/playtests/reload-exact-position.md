# Reload at the saved position

December 13, 2026 · B09, D04–05, V04 · controlled checks from `7855eb70`.

I ran the built app with its own signaling server and fresh Chromium profiles. I used Table & Turns for an isolated Prologue drive and Undo, then the synthetic March MEDUSA scenario with seed 42 and three seats. Solo, the host and remote players used both 1440×932 and 1728×1117. The table fit each viewport without document scroll. No earned game or public room was involved.

## An interrupted drive

On the earlier build I aborted the IndexedDB transaction as it wrote Atlanta. Washington remained in the database while local storage already held one undo entry. With the change, the campaign, undo stack and pending votes travel in the same transaction and pagehide recovery copy. Older saves still load. Their separate local-storage undo and votes cannot establish which position they belong to, so they are ignored.

- I aborted the first drive and saw the save warning. After a renderer crash without pagehide, Continue opened Washington with four actions and no Undo.
- I committed Atlanta, held the next IndexedDB write behind an open read-write transaction, clicked Undo and drove to Toronto, then back to Washington. Atlanta and Toronto both had 25 log entries with the same active player, turn and campaign. I crashed the renderer, reopened the same save from Home and saw Atlanta. One Undo restored Washington at 23 entries and exhausted the stack. I repeated this with New York on the larger laptop.
- I left an old, unbound undo entry in local storage. Washington opened without Undo. I aborted a drive to Toronto and refreshed normally this time. The recovery copy restored Toronto and one Undo. The backup downloaded from Home contained only `version`, `world` and `record`. Undo returned to Washington and a further reload kept it there.

## Direct transfers

The later table rules transfer cards directly. Host votes still cover major decisions, the start of play and the budget. A former Share Intel or Encoded Messages proposal cannot recover into a vote or execute a transfer.

## Integration after the exchange rules changed

I used three synthetic browsers at the private built site, including hosts at 1440×932 and 1728×1117. I installed this change over a version 17 profile holding a saved drive to Atlanta and the older, separate Undo entry. The table reopened in Atlanta with three actions and no Undo. I then drove to Washington from the remote seat. The campaign record held Washington with two actions and one Undo. I reloaded the host and reversed that drive as the guest. All three browsers returned to Atlanta. The subsequent host save had no Undo.

I aborted the IndexedDB transaction on that drive and temporarily blocked the browser's emergency storage write. The host showed its save warning. Reload restored Atlanta with three actions and no way to undo the lost drive. I repeated the abort, this time allowing normal page exit recovery. Reload restored Washington with two actions and one Undo. The active remote player spent that Undo and returned to Atlanta.

At Event funding, Martin voted to deal. The host reloaded to Agree with Martin and Martin still had Withdraw. After withdrawing, I reloaded the host again. The saved ballot was absent and the table offered Shuffle and deal. With two Threats left to draw in another trial, Clare played Airlift to move Martin from London to Atlanta. A host reload kept the Event's Undo. Martin reversed it, returning to London and restoring Airlift to Clare. Both Threats remained to draw and the stack emptied.
