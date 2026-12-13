# Full view and keyboard focus

December 12, 2026 · A05, B02, V04. Used the built client on an isolated local server in T3 Preview and Chrome at 1440×932 and 1728×1117. No campaign saves were used. The document stayed within the viewport at both sizes.

## Reproduction

On the app from `dec2cae`, choosing Pocket 43 in Box and pressing F8 left focus on the registry button. Enter staged the same pocket again. The registry was still visible. The shell header disappeared, and clicking its Full view button left focus on the document body.

## Retest

- **Box.** Selected Pocket 43 and tried both F8 and the Full view button. The sealed pocket received focus. Enter opened it and Put away received focus. Exiting during delivery retained Put away. Filing completed once at normal speed and with reduced motion. An immediate F8 round trip returned to the registry choice. Switching to Pocket 35 while full kept the new choice visible when the header returned. Entering again targeted seal 35. In read-only mode the unavailable seal yielded to the named region. Reset remounted the initial inventory and kept the Reset button available.
- **Table and Renderer.** With staging open, Tab from the region reached People and Seed, skipping the inert game. With staging closed, F8 from Staged hid that button and returned to it on exit. Tab instead reached Washington. On Renderer, arrow navigation reached Madrid and Paris and retained the selected city across toggles.
- **Story and Files.** A reading choice led to Show front. Find a reading kept focus across toggles. Choosing a manual led to its search field. Entering text there kept the value and focus through exit. An untouched round trip returned to the staging choice.
- **Pieces and Wardrobe.** Toggled inside the stand inspection and the comparison matrix. Close stayed focused in Pieces. ArrowRight moved from No hat to Fedora in Wardrobe. Escape returned to the stand and Compare respectively.
- **Infiltration.** Entered from the header and used Tab to reach the site buttons. PEARL Compound and Sabik’s HQ retained focus when restoring the header.

F8 changes the debug layout in place. Fixtures, gameplay controls and animations keep their existing identities. A named region provides a keyboard starting point where no stage is declared or no stage control is available. Further navigation follows the browser’s normal Tab order.

## Review follow-up

Reproduced four issues on `5d7fe3c` and checked the corrections in Chrome at both sizes.

- Activated Full view with `click()` while focus stayed on a registry choice or Reset. Pocket 35 led to its seal. Reset led to the named region. This exercised activation without pointer focus in Chrome. Safari and Firefox were not run.
- Pressed PageDown twice in the late February manual. The manual reached page 3 of 111 and F8 left focus in its search field.
- Clicked Full view while inspecting Decks or Readings on Table and while the Table menu was open in a new isolated, single-screen debug Campaign. Focus stayed in the dialog, including on Close inspection. Escape returned to the opening control.
- In Files, 01-05 focused the first radio and Space marked it. Decision 210 focused Operations 60. Read-only questions and Empty files landed on the region. Enter left the empty file open. The document boundary excludes the file navigation and Close controls.
