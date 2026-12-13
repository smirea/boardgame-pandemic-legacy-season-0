# Who proposed each report

B09, C04, F07, F08, V04 · December 12 · base `a72e80c2`

## Reproduce

In the built Field Files debug page, enable **Wait for group**. Open 210, 223 and 123 in turn. These offer 60/61, 62/63 and 64/65. The peer starts on the second copy. Choose the first copy and propose it. Use **Peer withdraws**, then propose either copy for the peer. Check the same controls in **Read only**. The local File and Destroy stamps follow the viewer's choice. The peer's portrait and Proposed label follow only the peer's submitted copy. Before this change there was no peer mark on either copy.

For a live rehearsal, clone the seed 42 three-player Prologue play milestone and call `readDebrief` in frame scope for one of the three numbers. For 223 complete the grant as in the [debug fixture](../../apps/ui/src/routes/debug/files/fixtures.ts). Import a backup with p1 covered by p2, host as p3, join as p2 and then as p1. These synthetic positions isolate the decision from the path to each debrief.

## Observed in built Chrome at 1440×932 and 1728×1117

- In separate browser contexts on private loopback signaling, Agent 2 originally showed Agent 1's black portrait. The strip and report now show Agent 2 once in green. The off-turn host in pink proposed 60 against 61. The returning owner saw both proposals with read-only copies and no vote controls. Chrome exposed the corresponding “Proposed by Agent 3” and “Proposed by Agent 2” descriptions.
- Enter selected 61 and Tab reached **Propose to group**. Submitting moved focus to **Withdraw**. Withdrawing removed the peer mark on other screens, retained the local draft and returned focus to **Propose to group**. Rejoining as the spectator and as the reduced-motion proposer restored the live disagreement. Restarting a separate host retained assignments and cleared the uncommitted votes.
- With 62 and 63 opposed, p1 requested their seat back. The operative list kept p1 black and p2 green. In the approval row p2's portrait matched the second operative's canvas at both sizes. The host approved, withdrew and approved again after p2 approved. All three returned to Waiting. After p1 disconnected, p2 covered the seat again with the host's approval. Agreeing on 63 focused the tear of 62. Two Enter presses completed the tear and returned to the table.
- In a separate backup p2 covered p1 while p4 covered p2. The strip and both report copies used black for Agent 2 and green for Agent 4. Neither could borrow a portrait from a seat they no longer held.
- At a four-person table, three proposed 65 against the host's 64. The host's description named Agents 1, 4 and 2. The mark cleared the last line by 51 and 62 pixels respectively and stayed left of Destroy. Neither size scrolled the document. Separate three-seat proposals retained the full Q1–3 answers and the Jellyfish deployment label with Agent 2's own portrait.

## Motion inventory

No new production inputs, cues or measurement anchors. The existing report buttons stay mounted. Peer portraits use the existing in-place `data-response` at the lower left of the proposed copy, opposite the local stamp. Withdrawal removes the mark. A changed proposal appears on its current copy without moving either sheet. Seat approval and vote text retain their existing response and focus paths. Debug-only controls change the simulated peer.

## Integrated keyboard handoff

Rechecked after `3193b9d` at 1440×932 and 1728×1117. In Field Files with Wait for group, proposing a report left focus on the body. The workbench now shares the campaign handoff. Tried 60/61, 62/63 and 64/65. Submitting led to Withdraw and withdrawing returned to Propose to group with the local draft still selected. Withdrawing the simulated peer's proposal removed the portrait and its accessible description.

In the built three-person room, the second operative covered the first while the third hosted. The second selected 61. Both the host and the covered owner saw that person named on the proposal and portrait. After the host opposed with 60, the observer saw two distinct proposals. The host withdrew, then agreed to 61. Both voters focused on tearing 60 and the observer had no tear control. This used a synthetic 210 decision in a private local room.
