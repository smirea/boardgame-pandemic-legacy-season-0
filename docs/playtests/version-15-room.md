# A refused guest and a reserved seat

December 13 · D04, B04, H01–03, V04 · base `6d61bdab`

I built v14 from `44a89b22` in a temporary archive with its UI, game, records, rules and locked dependencies. The worktree served v15 and local signaling through `bun run start`. Vite preview on a second loopback port forwarded `/signal` to that server. I used six disposable Chrome profiles through BrowserHarness, with two rooms and no traffic interception.

I imported synthetic [Rule R](../../apps/ui/src/lib/debug/infiltration.ts) backups with four seats, seed 42 and a fresh recording. I set matching synthetic player IDs in private storage and in the save for Agent 2 (host) and Agent 1 (active guest). Each host selected Host online. Guests used Join a table and selected the listing. The other two seats stayed unclaimed.

## Why the seat appeared occupied

Before the fix, either combination of v14 and v15 refused the guest without showing the board. The guest saw “The host is running a different version of the game. Reload both browsers to reconnect.” Reload game repeated the warning against an unchanged host. While it stayed open, the host counted two away instead of three and lost Cover seat for Agent 1. Return home restored the missing control. Joining again reproduced the problem.

The guest treats an invalid snapshot as terminal. The networking session otherwise drops that snapshot and keeps the connection. The [guest error handler](../../apps/ui/src/lib/session/session.svelte.ts) now closes that connection, which stops automatic retries. The saved room and recovery controls remain available.

- **v14 host, updated v15 guest.** At 1728×1117 the warning remained while the 1440×932 host showed Agent 1 away and Cover seat enabled. Reload game at 1440×932 repeated the refusal. I covered Agent 1 from the host while the guest still saw the warning. The host showed “Played by you”.
- **Updated v15 host, v14 guest.** The 1440×932 guest saw the warning. The 1728×1117 host still counted that guest as present. The old guest runs the old handler. The version travels in the host snapshot, so the host cannot tell from the connection alone whether the guest accepted it. Leave the warning with Return home or reload with the updated build.

## Recovery on v15

I restarted preview with the updated build on the same port. The former v14 guest used Reload game and regained Agent 1 in the original room. In the other room I reloaded the former v14 host. The guest stayed on the warning until I pressed Reload game at 1728×1117. Agent 2 still covered Agent 1. Return to seat and the host’s Approve restored control to Agent 1.

A fresh observer joined each room. Both guests reloaded. Across all six screens the offer named Door 2, one action and Santiago. The token labels used Entrance and Door 2. I found no Gatehouse, Courtyard or Laboratory in the exposed control labels before the move. Each guest selected Door 2 and pressed Enter to spend one action. Both observers saw the reading without Continue. A host advanced one room and a guest advanced the other. All six showed Gatehouse, one entry in the log for entering it and three actions left. Reloading both hosts preserved the position and action count. Document dimensions matched both laptop viewports before and after the move.

No controls or motion changed. All three root lints, typecheck, 219 tests and build passed. This covers local WebRTC and visible labels. See the [projection checks](closed-room-check.md) for serialized views. No live campaign, public relay, WAN or packet inspection.

## Integrated room check

Used the v14 client built from `44a89b22` against `50d56c62`, with one shared loopback signal server. On a 1440×932 v14 host, an incompatible updated 1728×1117 guest saw Reload game and Return home, no board. Repeating Reload game left all three absent seats available to the host. I covered the active guest and saw “Martin · Played by you” while the warning remained open. A v14 guest against the updated host still required Return home to release the seat. That handler belongs to the older code.

On a fresh join with matching clients the 1728×1117 host and two 1440×932 guests showed three people and one away. At the Clinical Trial Room the active guest paid for Door 11 by showing Lagos. The room name was absent from all three blueprints until entry. Continue put focus on Manufacturing Facility with Martin and one Action token on all three. No document overflow.
