# Token Events and the map

Partial B03, C06, E07 and V04 on the branch based on `4870525a`. The August observation was that the Trial Vaccine grid covered the map. The [three token Events](../../packages/game/src/eventTargets.ts) shared a full-screen grid. Only Diversion exposed a map choice, and only for the destination.

## What to try

Open an Event from its holder’s hand. Choose an individual piece in the grid or use **Select cube**, **Select agent** or **Select Incident** on the map. Use Shift+Tab from Back to card, then arrows or a city prefix and Enter or Space. Escape returns without changing the draft. The map adds the first available piece at the marked city. With no more additions available it offers **Deselect** and removes the highest selected number at that city. The grid always lets the holder change a particular numbered piece. The engine supplies each choice, refusal and next draft.

The count, numbered pieces and any Diversion destination stay visible while switching between the grid, city list and map. Removing the last source clears the destination too. Only Play Event pays. Holding Enter on a map target previously sent a second activation to the newly focused Play Event button. On the corrected build a repeat left Toronto selected and a fresh Enter played the card.

## Built rehearsal

Used `bun run build` and `bun run start` on the worktree port. First used [Events](../../apps/ui/src/routes/debug/events/+page.svelte), which mounts the grid without a board. At 1440×932, Tab and Enter selected the second Toronto cube after the first. At 1728×1117, two Atlanta agents came off a crowded board and one London Incident moved to Tokyo. All three payments reached Player discard.

For [isolated Campaign](../../apps/ui/src/routes/debug/campaign/+page.svelte), start with [the October fixture](../../apps/ui/src/routes/debug/events/fixture.ts) and `deal(table(), "trial-vaccine", "seat-1", "Actions", false)`. Move Diversion and Bureaucratic Entanglements into Agent 1’s hand and Forecast into Agent 2’s, removing any existing copies from deck, discard and hands and registering the Events in playerCards. Move one supply agent to Washington. The world had no invariant violations. Import `toSave(world)` through Continue. The three connected clients used separate fresh browser contexts and muted sound. Host took the active second seat, approved the guest for the first and left the observer unseated.

- At 1440 the holder selected Washington and opened the agent map. Host neutralized that agent. The holder returned to an empty grid with “The target changed. Choose again.” and could immediately reopen the map. A rapid pair of Escapes returned to the original hand card without payment.
- The holder picked Toronto #3 in the grid and clicked Toronto on the map. Back on the map London was unavailable. The host played Forecast. The map closed, the paused card named Toronto #1 and #3 and the same two checks returned after Confirm order. Space deselected #3 by city, Enter picked #2 and a separate confirmation removed two cubes. The observer saw inspection only and then the public removal in the log.
- At 1728 with reduced motion, London #2 stayed in place when the destination control became available. Added #1 by map and Lima by grid. The city list retained all three names. London refused destination input. Tokyo worked. Escaping the source map preserved all three choices and Tokyo. Both other clients at 1440 saw the three Incidents move there. Played Bureaucratic Entanglements for one Toronto agent. Agent 1 finished at 2/7 after three payments.
- In a separate one-screen import at 1728, selected Warsaw by map and Toronto #2 by grid for Trial Vaccine. At 1440 removed the only Diversion source after selecting Atlanta, then verified a new source had no destination. Moved one London Incident to Atlanta by city list. Removed Toronto and Washington agents together. Weekend Rendezvous still accepted Tokyo by map and Escape returned to its hand card.

The measured document overflow was zero in both dimensions at both sizes. All six repository checks passed, including 185 tests. No earned saves, blind play, private data, new tests, replay certification or listening checks.

## Motion handoff

The [Event and board rows](../design/motion.md) still own payment and physical changes. The source button uses the same private transition as destination aiming. The grid yields to the marked board and the prompt enters at the upper edge. A pick or Escape returns to the same Event. At an intermediate frame the outgoing scrim was inert, with opacity 0.83 and the incoming prompt at 0.48. Only the prompt remained at rest. The check and count use data-response in place. With reduced motion the prompt and checks were settled at the sampled frame while the inert dimmer faded. The interruption left one live card and no map prompt.

EventTable replaces two map click bindings with one shared snippet for both map roles and adds one repeat guard for Enter and Space. Net change to declarative bindings is zero. No new cue, shared surface or public projection.

## Held Space after review

Neon XHigh flagged Space on `023e1328`. At 1440 a repeated keydown armed Play Event after selecting the Toronto agent. Releasing Space paid immediately. Extended the existing Enter guard to Space and reran all six checks with 185 tests passing. After checking a fresh Space press in Events, repeated the hold in an isolated one-screen campaign. At 1440 the first Trial Vaccine cube left focus on Select cube on map. The second cube with held Enter and the Toronto agent with held Space each left Play Event idle. At 1728 with reduced motion, holding Space on Trial Vaccine’s last cube and Diversion’s source and destination left the next control idle after release. Fresh presses paid once. Both sizes had zero document overflow.
