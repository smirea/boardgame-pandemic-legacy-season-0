# Opening a recording or a room

December 13 · D01 D04 D06 D07 B02 · base `300aecce`

I used `bun run build` and `bun run start` with a disposable Chrome profile, two separate loopback origins and the worktree relay. I exercised 1440×932 and 1728×1117, including reduced motion at the larger size. I used synthetic data throughout.

## Recording

I kept an IndexedDB summary and withheld its matching record. Before the fix I could only go home. With six summaries I paged to the last one and pressed Enter. Retry opening took focus, including after another failure. I restored the same key with a recording from `createRecording(toSave(createSeatedCampaign(2, 42)))`. Enter opened the two-seat Prologue. Closing focused Replays, then Enter selected the same sixth row.

I held a read behind a write transaction, activated a second poster control during opening and cancelled back to the poster. Releasing the transaction left the newly opened Join form intact. In another run I navigated to Debug during the read. The late result left Debug in place.

## Room

- Before the fix a stopped relay and an empty list looked identical. With the relay stopped and Chrome online, looking for tables changed to room list unavailable after five seconds. Refresh retained the code and password. A successful empty snapshot showed No tables listed in the isolated campaign while the regular browser still listed the real protected room.
- I selected that room, refreshed and saw the same pressed row and code. The relay refused entry without the password. Try this room again focused the code with the password blank. The invitation contained only the code.
- With the relay stopped during entry, the guest explained the delay after fifteen seconds. Restarting signaling let the same attempt reach the two-seat lobby. I also returned through Edit room details, refreshed, entered the password and joined. A separate signaling host accepted offers without answering them. I observed two offers and the delayed message. This exercised the negotiation timeout, not an internet relay or a specific NAT failure.
- I opened the guest's Table menu and interrupted signaling with the real WebRTC channel established. The menu stayed over the inert table. The host kept both seats and reported restoring invites. Escape returned to the table. Leave room returned focus to Join a table.
- Six additional protected listings used 48-character titles and 24-character host names. Five rows had pushed Join offscreen. Three rows plus paging fit from y=43 to 889 and y=52 to 1065. The document matched each viewport. Reduced motion removed the folder entrance.

The transport exposes snapshots and silently backs off after transient failures. Refresh opens a fresh watch and the delayed message leaves automatic recovery running. A quiet list after a successful snapshot cannot reveal a dropped socket until refresh or a browser offline event. Exact signaling versus ICE failure reporting would require shared transport events.

## Motion handoff

Two new click bindings. Refresh list keeps the folder and focused button in place while the list clears and refills. Edit room details closes the pending peer and brings the existing Join folder from the right to rest with the code focused. Escape returns focus to Join. Retry opening uses the existing recovery control and replaces the status with playback or the same focused retry. Leaving or unmounting invalidates the pending read. Reduced motion skips the folder travel.

All six project checks passed, including 207 tests. No tests changed.

## Review corrections

At `e3e447ac`, Edit room details wrote a LAB code to the debug URL. Reset showed the poster here, but a reload reopened Join. At both sizes after the fix, the code stayed focused for editing, the isolated URL stayed clean, and Reset and reload both showed the poster. The regular route still carried its room code.

I captured a real empty snapshot, paused the local relay, refreshed and delivered that snapshot through the previous socket's message handler. This forced the late delivery for the check. Before the fix it incorrectly ended the search. At both sizes after the fix, the search continued until the current watch got its own snapshot when I resumed the relay. All six checks passed again.
