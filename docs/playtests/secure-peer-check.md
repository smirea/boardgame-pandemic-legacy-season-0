# A private Prologue across two OS network stacks

December 13, 2026 · D04, D07, P02, V04 · Mac host and Linux guest · base `f9201b5f`

**The guest could play through a signaling outage.** Both players saw each chat line and one drive to Atlanta. Restarting the server preserved the conversation. A separate full reload cleared the guest’s chat history while restoring the seat, drawing and move. I reported the difference to the lead.

## Refusal and recovery in the same room

I built the [previous v14 client](version-15-room.md) from a Git archive of `44a89b22` with its locked dependencies installed offline. I used [BrowserHarness](../../scripts/interaction-harness.ts) with two disposable profiles, muted output and synthetic player IDs matching the two seats in `prologue-play` with seed 42. The backup included a fresh recording.

1. On Mac Chrome at 1728×1117, I used Continue → Import a backup → Host online, entered a password and hosted as Agent 2. The menu showed a private room and Agent 1 away.
2. On Debian Chromium at 1440×932, I opened Join a table and selected the protected listing. Joining without a password showed “Wrong password for this room”. Try this room again focused Room code.
3. With the password and a working ICE path, the current v15 guest saw “The host is running a different version of the game. Reload both browsers to reconnect.” Reload game had focus, Return home was available and no board appeared. Reload game repeated the refusal. The guest peer closed and the host still showed Agent 1 away with Cover seat enabled.
4. I switched the host’s static files to v15 and reloaded the host on the same origin. The loaded entry changed from `app.CdTqpBV-.js` to `app.CiJwOIt-.js`, matching Linux. The warning stayed up until I pressed Reload game on Linux. The guest regained Agent 1 with four actions and enabled orders. The host menu still showed “Private room” with the same code and “connected”. Away cleared. I did not try a fresh passwordless join after the upgrade.

## What survived the interruption

Moving the Linux pointer to (615, 395) put Agent 1’s label at 42.71% across and 42.38% down the Mac map. With Draw, I dragged 200 pixels horizontally on Linux. The Mac showed a 240-pixel stroke. Crossing it with Erase mine left two 101-pixel pieces. Undo last mark restored 240. I measured the remote SVG paths rounded to pixels, counting outline and ink together as one stroke.

I stopped the compiled Bun server. A request to its HTTPS status endpoint failed on the Mac. The host menu showed “Table connected · Restoring invites”. In Room chat the host typed “Meet in Atlanta” and pressed Enter. Linux displayed it and sent “Copy from Linux” back. Both chats showed each line once. The Linux status request also failed while the messages were visible.

I swapped widths to Mac 1440×932 and Linux 1728×1117. Both chat lines remained and the Mac now showed a 200-pixel stroke. Still offline from signaling, Linux chose Drive or ferry and pressed Enter on Atlanta. Each log showed one “Agent 1 → Atlanta” and both players saw three actions. I restarted the listener. The Mac menu returned to connected, the selected UDP ports stayed the same and reopening both chats showed each line once.

I then reloaded the Linux tab. A fresh peer pair connected. Linux showed Atlanta, three actions and the restored 240-pixel stroke on the map, but Room chat showed only “Messages stay in this room.” The host retained both lines. Undo from Linux returned both to Washington with four actions and removed the Atlanta entry. Moving the Mac pointer to (640, 390) put Agent 2’s label at 44.44% across and 41.84% down the Linux map. G, Right and Enter on Linux produced an Agent 1 ping on the Mac. Linux sent “Back in Washington”. The guest saw just that line and the host saw all three.

## Transport and limits

- A temporary Bun preload bound the compiled server to the private VZ bridge, enabled TLS and initially served the old static UI to Mac Chrome only. Both browsers used the same HTTPS origin and its real `/signal` route over WSS. I pinned the throwaway certificate’s public key with a process flag and mapped the test hostname locally. Both reported secure contexts. Linux OpenSSL verified the hostname and certificate against the temporary certificate file and received HTTP 200. No host trust changes. SSH carried browser control only.
- The disposable Debian 13 ARM64 VM had two CPUs, 3 GiB of RAM and no host mounts. I unpacked Chromium 156 and dependencies from signed Debian repositories in the guest home directory. Game traffic stayed private. I retained browser peer references for statistics and replaced the default public STUN configuration at construction. With no STUN, both sides offered only local mDNS names and Linux showed “Still trying to reach” with Edit room details. I used that control, reentered the password and used a temporary STUN binding responder restricted to the Mac and guest on the bridge for the successful runs.
- Chrome’s nominated UDP pair used local port 56587 and remote port 52034. Chromium reported the reverse. I matched each local port to its browser with Mac `lsof` and Linux `ss`. Before drawing the Mac reported 44,799 bytes sent and 3,435 received. After the restart it reported 88,701 and 16,399. Linux reported the inverse each time. After the full guest reload the ports were 56022 and 42030.
- Document dimensions matched both viewports at sampled table and chat states. The harness also reported no document overflow on the Mac import form and the Linux Join, wrong-password and version-warning screens. I exercised those forms and Draw, Erase mine and Undo last mark only before swapping widths. All six root checks passed, including 228 tests. The build warned about chunk size. I removed the VM, browsers, temporary listeners, control tunnel and scratch files.
- This extends the [earlier cross-OS check](remote-room-check.md) on one physical Mac. It covers an old host with a current guest using the local Bun relay. This run did not exercise the production Cloudflare Worker or its SignalHub Durable Object. It leaves the reverse version combination across OSes, default public ICE services, WAN, TURN, public certificate trust and independent player decisions unverified.
