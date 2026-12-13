# A Mac host and a Linux guest

December 13, 2026 · D04, D07, P02, V04 · build `bc7cceab`

The Linux player discovered the Mac’s room, made and undid two drives on turn one and regained control after a tab replacement. While signaling was down, the Mac received one chat message from Linux. I did not try sending from the Mac during the outage. No duplicate move or lost seat surfaced in this run.

## What crossed the network

I ran the compiled Bun server in production mode on macOS. A temporary Bun preload restricted the listener to the VM’s private VZ NAT bridge. Chrome on the Mac and Chromium 156 in a disposable Debian 13 ARM64 VM opened that same HTTP origin, explicitly treated as secure for these browser processes. The VM had two CPUs, 3 GiB of memory and no shared mounts. I unpacked the guest browser and libraries in its home directory. SSH forwarded browser control only. The guest loaded the UI and used `/signal` directly across the bridge.

I used [BrowserHarness](../../scripts/interaction-harness.ts) with fresh profiles, muted output and synthetic identities matching the seats in a two-player `prologue-play` milestone, seed 42. I imported the save with a fresh recording through Continue and chose Host online as Agent 2. The Linux player opened Join a table, saw the empty list populate, selected the listing and joined as Agent 1.

I retained references to the browser’s peer connections at construction to inspect `getStats()`. Both selected pairs reported connected transports and succeeded UDP pairs. Linux reported a host candidate locally and a peer-reflexive candidate remotely. Chrome reported two peer-reflexive candidates. The address fields were blank. The selected local and remote ports reversed across the two reports. I matched the Linux local port to Chromium with `ss` inside the VM and the Mac local port to Chrome with `lsof` on the host. On the first sample the Mac sent 44,782 bytes and received 3,334. Linux showed the inverse. These were separate OS sockets. The reports do not identify the exact ICE interfaces.

## What each player saw

- **Mac 1728×1117, Linux 1440×932.** The Linux player chose Drive or ferry and Atlanta. Both showed three actions and the Mac log showed the drive. Undo returned both to four actions and removed the Atlanta entry.
- Moving the Linux pointer put Agent 1’s label on the Mac map. On the Mac I used G, Right and Enter. Linux showed a ping labeled Agent 2. I drew a line on the Mac and crossed it with Erase mine. The Linux SVG showed one 167-pixel stroke, then two 70-pixel pieces, then the original length after Undo last mark. Each length was present twice for outline and ink.
- I stopped the Bun process with both pages open. The Mac menu read “Table connected · Restoring invites”. Linux sent “Keep the route” with Enter. Each open chat showed it once before restart. After restarting the same listener, the menu reported connected. The Mac pair counters read 111,142 sent and 7,458 received, again reversed on Linux.
- I navigated the Linux tab to the poster. The Mac menu showed Agent 1 Away and offered Cover seat. I left the seat uncovered.
- **Mac 1440×932, Linux 1728×1117.** I selected the restored listing again. Away cleared, the guest had enabled orders and the line was present. I took the Mac tab to the poster. Linux reported no host. Returning the Mac tab to `/#table` and reloading restored both to turn one with four actions. Linux retained the line and drove to Toronto. Both showed exactly one Toronto drive and three actions.
- A second Linux tab using the same profile joined from the listing at three actions in Toronto. The original showed “This player joined the room from another tab”, Try this room again and Return home. Its peer connection was closed. I chose Try this room again and Join table. The replacement then showed the warning. Undo in the original tab restored four actions and removed the Toronto entry on both systems.

Document scroll width and height matched each viewport at sampled table states, including chat during the outage and the final Undo. All six root checks passed (`lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` with 223 passing, and `build` with a chunk-size warning). I stopped the browsers, server and control tunnel and deleted the VM and scratch profiles.

This covers two OS network stacks on one physical Mac. It leaves WAN, TURN, unrelated networks, default HTTP security behavior and independent player decisions unverified. I exercised a stale tab with matching builds. [Version mismatch](version-15-room.md) remains a separate local check. No earned save or active room was used.
