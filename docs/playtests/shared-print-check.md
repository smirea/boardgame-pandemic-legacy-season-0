# Shared table during print failure

13 December 2026 · `02d2db3d` including `357baf00` · D07, A08, B09, V04

**One vote survived reload.** Both people could finish funding after repeated local failures. The July draw remained playable, but some failed thumbnails looked like blank cards.

## Rehearsal

I built the app and ran its compiled Bun server bound to 127.0.0.1 on port 24241. I used the repository BrowserHarness with two disposable Chrome profiles, disabled cache, muted output and no external ICE servers. The password-protected rooms used the local relay and connected WebRTC peers. I started in Table & Turns at 1440×932, then imported synthetic backups through Continue. Four seats, seed 42. In the room Agent 1 hosted and covered Agent 3. Agent 2 joined and covered Agent 4. I used synthetic profile IDs and backup assignments. The host used ordinary motion and the guest reduced motion. I started with a 1440×932 host and 1728×1117 guest, then exchanged sizes for funding and July.

## Funding

Stop Prologue setup at Event funding with all five Events selected. Block `event-a-holdover-from-the-war.webp` before entry. In the first room I blocked it on both clients and also blocked the guest’s Threat back. In the second only the guest lost the Event.

- The failed Event retained its name and selection check. The top notice left the cards, deal button and bottom portrait strip clear. The guest proposed the deal. Both saw Agent 2 checked for Deal and Agent 1 waiting. The guest had Withdraw and the host could agree. Clicking Retry images and pressing Enter again while blocked left focus on Retry and the tally unchanged.
- After a guest reload at each size, the connection returned with one Deal, Withdraw available and focus on Event funding · 5 of 5 funded. At the larger guest size, Shift+Tab from Retry reached Withdraw. Enter returned both people to Waiting. After the host proposed, the guest removed Airlift. Both votes showed Waiting, the host focused Event funding · 4 of 5 funded and the guest retained Airlift. Restoring it required a fresh proposal.
- I restored the host’s 750-pixel Event while the guest still had a failure. Inspect board on the guest exposed only the archive warning. Recovering the back there and returning with Escape still left the Event warning on funding. Restoring the Event and retrying returned focus to Table menu. Tab to Agree to deal and Enter led to separate temporary alias choices.
- With widths exchanged I sent Enter with three repeat keydowns on the guest’s proposal and again on the host’s agreement after guest reload and recovery. One check appeared for the proposal. Both reached alias selection once with all four choices available. No alias was taken. The host focused Take Research Assistant and the guest retained Table menu. These are visible outcomes, without counting packets or recording commands.

## Broken scan and hand

I repeated the [Prologue failure](table-print-retry.md) in Table & Turns and the first pair of laptop sizes in a separate room. Block the Event and the actual Threat back `aa482b9d84bb83f3f3e4fd9d3fdd13fb6f68103e.jpg`. The image had zero natural width. Its accessible name said Threat card, face down, Image unavailable. No city appeared there.

In debug and on the active guest, I opened the Event and retried while blocked. Restoring just the scan and pressing Enter produced a 725-pixel image, kept Retry focused and left only the artwork warning. The next recovery restored both guest Event canvases at 750 pixels and focused the inspection. Escape returned to the hand card. The host still lacked both files. The guest drove to Atlanta. The host saw the move once with three actions left, then recovered the back and teammate card and focused the table menu.

## July draw and remaining physical issues

Use July — Recon Satellites. Give Agent 3 Mild Paralysis from supply. Put South America Satellite then Escalation 1 on top, recounting each pile. Block `symptom-mild-paralysis.webp`, `satellite-orbit.webp` and `escalation-alert.webp`. Confirm End actions, draw twice and wait for Advance threat marker.

I ran this in debug and both room layouts. Only the controller had End actions and the two draw controls. The deck went from 57 to 55. On the first pair I sampled the Satellite moving from the deck through the central reveal to discard. Reduced motion showed the central face early and settled before the host’s longer travel. Escalation followed it to the face-up position beside the discard. The guest saw Waiting for Agent 3.

- **Blank thumbnails.** At rest on both sizes the Satellite discard and the Escalation in the right order were dark rectangles without printed names. The separate face-up Escalation showed its title. The log, order heading and accessible controls still identified the cards. Both blank positions use thumbnail mode, which omits the unavailable title in [PlayingCard](../../apps/ui/src/lib/cards/PlayingCard.svelte). Opening the discard showed South America and opening the order brought up Escalation.
- **Clipped teammate title.** With Agent 2 watching, the collapsed Agent 3 hand cut off Mild Paralysis at both widths. At 1440 the failed face measured 48 CSS pixels wide with 73 pixels of content. Hover expanded the fan and made the name readable. The controller’s own hand showed one readable title.

In debug and on the first guest I retried with Escalation open. After unblocking, the hand and inspection had 750-pixel canvases and the three small prints had 250-pixel canvases. Focus stayed in the inspection. The host still had five failures. Closing before recovery restored four prints and focused Table menu. Advance threat marker remained available. Activating it brought both seats to the bottom Threat draw. With widths exchanged I recovered the open host inspection and the guest’s four table prints separately. Retry replaced faces in place without replaying either draw.

## Bounds

Document dimensions matched the sampled viewports. I used screenshots, keyboard and pointer input, browser focus, image sizes and sampled positions. This does not establish frame-by-frame continuity, spoken output, physical network behavior or replay coverage. No earned save, WAN or production room. No blocked check within this rehearsal.

All six root commands passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (211 passed) and `build`.
