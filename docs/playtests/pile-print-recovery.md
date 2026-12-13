# Inspecting a pile through a failed print

December 13 · D07, A08, B02, C04, V04 · branch based on `96f14a94`

I repeated the July draw from the shared print check at `cfd0f5d8`. I used the built UI and compiled server on loopback port 28543, disposable Chrome profiles in BrowserHarness, muted output and disabled cache. The password room used local signaling and WebRTC with no external ICE servers.

## Reproduce

Stage July — Recon Satellites with four agents and seed 42. Give Agent 3 the first Symptom from supply, Mild Paralysis. Move South America Satellite and Escalation 1 to the top in that order and recount the existing piles. The synthetic backup passed game validation. Block `symptom-mild-paralysis.webp`, `satellite-orbit.webp` and `escalation-alert.webp`. Confirm End actions and draw twice.

I started in Table & Turns, then imported through Continue in One screen and Host online. Agent 1 covered Agent 3. Agent 2 joined and covered Agent 4. I used 1440×932 and 1728×1117 with normal and reduced motion, including exchanging the host and guest sizes and reloading both clients after the draws. The host used ordinary motion and the guest reduced motion. Document dimensions matched the viewports.

## What happened

- The Player deck went from 57 to 55. On the host I sampled South America Satellite at the central read, 219 pixels wide. It landed face up and moved to Player discard on draw two. While Escalation was leaving the host deck the reduced-motion peer already had it face up. At rest the Satellite had its medallion and Escalation a red exclamation mark. The order showed its title or the mark according to available width. The discard button named South America and Satellite. Blocking the Threat back separately in One screen gave a question mark, back/threat and a face-down label. The button named only the deck and 39.
- Opening the discard showed “South America Satellite”. Tab went to the single Retry images button. Enter while blocked retained that button and the enlarged face. Shift+Tab returned to the pile with the face open. Clicking Retry also kept the view. With only Mild Paralysis still blocked in One screen, the enlarged Satellite recovered at 750 pixels and Retry kept focus. On full recovery focus went to the enlarged card. Escape from Retry or the recovered face closed the view and focused its pile. Clicking again toggled it, clicking another pile switched faces and ordinary Tab from a healthy face-up pile went to Inspect supplies.
- The collapsed teammate Symptom showed a question mark in a 48 or 58 pixel slot. Hover and keyboard expansion exposed the title. After removing a duplicate loading label, the focused card showed one Mild Paralysis and measured 66×92 and 79×111 with matching content bounds.
- On reconnect the same piles and four missing table prints returned. Recovery on one client left the other blocked. At 1728 the host’s five pile positions and dimensions, 357×500 inspection and 139×195 hand slot matched before retry, after failure and after success. The next Advance threat marker reached Draw bottom Threat on the host and the guest retained its local focus. No repeated draw observed.

The pile click still opens a private enlargement. Its existing Retry images control now shares focus with the pile and its enlarged face. Leaving that group or changing the top card dismisses the inspection. The bitmap recovers in place. The pile lost two declarative DOM handlers (blur and keydown), replaced by scoped focusout and keydown listeners while open. No new controls or game commands.

All six root checks passed with Bun, including 217 tests. I sampled frames, visible controls, DOM labels, focus and dimensions. No screen reader, WAN, earned campaign or replay seek was exercised here.

## Review follow-up after `defead03`

Neon found three additional cases. I rebuilt on loopback port 28544 and ran all six checks again, with 217 tests passing.

- Renderer mounts the board without Campaign. At both sizes I advanced Escalation to step 1, enlarged North America Satellite on Player discard and saw a 750-pixel print. Escape kept the pile focused, Tab moved to Threat discard and the renderer controls stayed mounted.
- In Table & Turns I staged December CIA with South America Satellite discarded and blocked. While Retry held focus I loaded a copy with the active seat in the PEARL greenhouse. At both sizes the enlargement disappeared, the blueprint appeared and Shift+Tab went to Open box. With a Forecast decision instead, Inspect board showed no stale enlargement. The debug save replacement left focus on the body when the cover removed Retry. The cover’s focus destination belongs to Campaign.
- In a second private July room I put Forecast in Agent 3’s hand and the blocked Satellite on Player discard. The guest inspected Leningrad Infection and clicked Retry. The inspection survived the host’s drive to Atlanta. Playing Forecast replaced the missing Satellite and focus settled on the enlarged Infection. The two Player draws left it there. As Toronto landed on Threat discard the enlargement closed and focus moved to the Toronto pile button at 1440. At 1728 I also replaced a recovered Satellite with Cover of Darkness through the debug save loader. Focus returned to Player discard with the new name.

The inspection follows the physical card ID at its pile and retires when the board becomes inert. No additional input bindings.

## Forecast handoff

On integration I staged Forecast for the active player in an October copy, with the Asia Satellite at the top of Player discard. At both laptop sizes in Table I blocked the satellite image, opened the pile, tabbed to Retry images and pressed Enter. The title and enlargement stayed present while the request failed. Replacing the active position with the resulting Forecast via the debug save loader cleared the enlargement and put focus on Atlanta, the top card. Right arrow moved Atlanta to second. Confirm order returned to End actions.

In a separate One screen run at both sizes, unblocking the file and pressing Enter on Retry returned focus to the enlarged Satellite. Escape dismissed it. Playing Forecast from the hand then gave the same first-card focus, reorder and handoff. No document scroll.
