# Arrival stamps at a crowded table

12 December 2026 · F05–06, C02, D07, V04 · `travel-arrival-stamps` on `de3b21f`

Ran `bun run build` and `bun run start` in the worktree. Used incognito T3 previews at 1440×932 and 1728×1117, separate host and guest storage namespaces and this worktree's signaling server. The December starts and near-complete registers were staged. No earned saves or external submissions.

## What changed

With a full chat, Tab from the draft to Send and have a teammate play Airlift. At 1728 the chat ended at y=779 and the passport reached y=756. The handle descended across the draft. Without chat at 1440 the booklet ended at y=745, one pixel above the hand area. The round Atlanta impression used little of the page.

The booklet now sits a little higher and gives the impression more space. A round impression uses the spare canvas margin, except for the specially drawn Paris and Istanbul marks. Opening chat moves the stamp and art recovery controls to its right, above even a raised hand card. The stamp still passes pointer input through to the table.

During remote Undo I also saw focus drop to the document body from **Return to reward** and **Retry travel art**. The reveal uses the table's focus helper. Players can enter the artwork warning long after it appears, so the warning remembers the control they came from when they focus it.

## Repeat the checks

- **Travel Rewards.** Repeat gave no new entry. At two seats with Paris, Arrive together and Reduced motion, Europe showed one piece then three. Passport showed Monte Carlo and Ivory holder, then Chamonix and five prints. Inspect board, pause and resume preserved the case. Tab, Enter and Escape returned to Play Region. Simulating a failed book image kept the alert on a failed retry. Restoring the image and retrying showed one quiet arrival. Skip animation returned to Play Arrival.
- **Table & Turns.** Use both [crowded December starts](crowded-check.md), four people and seed 42 at both sizes. Drive Alexandra to Atlanta without carrying the team. Expand a seven-card teammate hand or immediately open another route. The stamp stayed below the fan, left of orders and objectives, and above the hand. The booklet ended at y=731 and y=878 respectively. The second route kept keyboard focus on Los Angeles. A trip to Mexico City also showed the stamp beside the hand-limit decision. No document scroll.
- **Fast travel.** Drive Los Angeles → Atlanta → Washington → Atlanta in succession. Saw Atlanta and Washington in order. Black Neutral retained three cities including the starting entry. Separately, in Bun, supplied each of the 12 booklets' 48 destinations twice to the arrival projection. Each produced 48 visits, six regional pieces, one outfit and zero visits when repeated against the same register.
- **Staged finish.** In a copy of crowded Sabik, move Airlift from the player deck into Alexandra's hand, discarding Atlanta. Give Christopher's Green Allied book 47 stamps except Atlanta. Give Black Neutral the North American cities except Washington. The save passed engine invariants and parsing. In Table & Turns drive to Atlanta and Washington. Field files, Action log and the staging menu each held the presentation. North America showed Flat top. Undo during inspection removed the return button and restored seven entries. Undo immediately after a fresh drive also canceled the pending case. Driving again showed it once. Restore the eight-entry checkpoint after Continue and the case stays closed.
- **Connected seats.** Import that copy via Continue and Host online. Join as Christopher. Play Alexandra's Airlift on Christopher to Atlanta. Both clients showed his Allied stamp, then Chamonix with Cascades in one reveal. After rejoining, his book read 48/48 and the wardrobe still showed Chamonix · New. Drive Alexandra via Atlanta to Washington. Rejoining while inspecting the regional reward restored the move without replaying the reveal.
- **Interruption.** With several multiline messages and a draft, leave focus on Send. On the peer, block the book image, retry, unblock and retry again. Hover Karachi during the stamp. Across sampled frames at the two sizes, the moving book and visible handle cleared chat by at least 20 and 24 pixels. The book cleared the raised card by 50 and 60 pixels. The alert also cleared chat and retreated during Field files. On both sizes the host undid Washington with the peer focused first on a failed retry and separately on Return to reward. Focus returned to Send with the draft intact. Repeating the drive restored the case. Normal Continue after inspection and Escape also preserved the draft.

The motion checks used the debug toggle and a temporary reduced-motion media query override for JavaScript in the host tab. Image failures used an invalid book image source in the preview. These checks did not change OS settings or simulate a signaling outage. The preview throttles inactive tabs, so the measurements describe placement and order, not frame rate. See [portrait recovery](portrait-recovery.md) for the separate artwork failure matrix.

All six root checks passed with `bun run` — `lint:ci`, `lint:design`, `lint:arch`, `typecheck`, `test` (161 passed) and `build`. No tests changed.

## After Neon review of `afb635b`

Reproduced lost focus after closing Decks and after entering the warning from Open box when the warning first appeared without a focused control. A host's Undo bypassed the normal exit through Retry or Skip. All three exits now restore focus on removal if the warning held focus.

Repeated in the built app with a connected peer at both sizes. Used crowded Sabik with Black Neutral missing Washington in North America, drove to Atlanta, then drove to Washington with the book blocked. On separate visits, open Decks or Field files, press Escape, retry while blocked and have the host undo. Focus returned to the respective button. Starting with focus on the document body, move to Open box and retry. Undo returned to Open box. In chat, Tab from a new draft to Send, retry, Tab to Skip and undo. Send regained focus with the draft intact. At 1728 I also restored the book and retried with Enter. The North America case opened once and Undo during inspection returned to Send. At both sizes the debug Skip, successful Retry and Escape returned to the launcher. All six checks passed again.

## Integrated spectator recovery

After `f20b707`, drove to Atlanta from both crowded December starts in the built Table. The stamp read Alexandra's Neutral passport. At 1440×932 its lower edge stopped near y=733. At 1728×1117 the stamp reached y=878. Focus remained on Drive or ferry. In Travel Rewards, repeating Paris issued nothing. With two people arriving and reduced motion on, Tab and Enter went from Continue to Inspect board to Return to reward. Both presentations finished and focus returned to Play Region.

I also tried three independent connections to an isolated crowded Sabik table. The host controlled Alexandra. Another person took Christopher's seat with approval. A spectator opened the table without focusing anything. I blocked the image of the passport on this third client. The host drove from Atlanta to Washington to complete North America. At first, undoing the arrival while the spectator focused Retry travel art sent focus to the hidden map control, which immediately blurred.

The integrated return path now prefers the prior control and uses the table menu if there was none. Repeated the remote Undo with the spectator at both sizes. The menu regained focus at each size. Starting from Field files or Send instead returned to that control. The chat draft survived unsent. After restoring the image and retrying, the reward played once. Undo during board inspection returned everyone to play. No document overflow or external communication. All six checks passed, including 163 tests.
