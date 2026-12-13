# Recovering the briefcase photograph

December 13, 2026 · D07, G08, B02, B05–07, V04. Campaign spoilers. Built UI at `308d111a` from `2d5f7ae9`. Used private tabs and synthetic three-seat January starts from Box & Dossiers, seed 42, at 1440×932 and 1728×1117. No player saves or recordings.

## Box & Dossiers

In `/debug/box`, return HTTP 503 for `/art/packages/nz-briefcase.webp` through a loopback proxy. On the base revision, **9 + 2 · Over 10** left a broken 584×24 image. Ignore → Set aside collapsed the thumbnail to 44×2. Revisit showed both failed images without recovery.

- On the repaired build a slow response showed Loading photo. Failure kept the description on the print. A second 503 left Retry photo focused. Across 26 frames of a 750 ms retry at 1440, one image occupied 584×438. The notice gave way to the loaded photo and the checked destruction radio regained focus. At 1728 the recovered print occupied 701×526. Read only kept the answers disabled and returned focus to the heading.
- At 1728, start a delayed retry in the inspection, press Escape and Tab to the compact retry. An early implementation lost focus when that button left. With the fix, focus returned to Revisit briefcase. At 1440, start from the thumbnail, reopen, mark destruction and Shift+Tab to Retry photo. The pending load completed on the checked radio. Three quick close and open cycles retained the same image node. Save & restore in upkeep returned to the sealed thumbnail and budget 3.
- Exactly 10 kept the case closed. Opening immediately, revisiting in upkeep and opening from the lobby each produced budget 9 at the appropriate step. Restoring the credited budget kept 9. With two targets, destruction offered six placements. After Havana and a restore, five remained and only Paris was eligible. Paris ended placement. With no targets the budget was 3.

## One screen and shared play

- At 1440, mark Ignore and retry through another 503. Stopping the proxy entirely produced a network failure with status 0. Restarting it and pressing Enter recovered the image and focused Ignore. Only the separate Set aside confirmation advanced to the Legacy deck.
- At 1728, open the inspection over Confirm finish in upkeep. Escape during a one-second retry returned to Revisit. Reopening and selecting destruction before recovery kept that radio and the underlying finish prompt. Escape, reopen, choose Open and confirm, peel 19, put it away and continue. The receipt included six once. Reloading kept nine remaining.
- In a shared decision, the host at 1728 covered two seats. The guest at 1440 proposed opening while the host's 1.8 second retry was pending. The host kept the checked answer and the guest's vote. Both reached sealed pocket 19 only after the host confirmed.
- In the shared lobby, swap the viewport sizes. Recovering the thumbnail left the host's destruction proposal and Withdraw in place. Reloading the host restored the sealed case with both players waiting. Propose destruction again, reopen privately, mark Open and retry with a three-second delay. The guest agreed to destruction during the wait. Both clients focused pocket 24. The late photo never returned or stole focus. The guest peeled it and the host put it away. Six placements were held for setup. Continuing returned to the lobby without Revisit.

The inspected pages had no document overflow or nested buttons. Emulated reduced motion in the private preview by activating the existing reduced-motion styles and media query in the page. The inspection transition measured 1 ms. The offline check disconnected the local origin. Neither check changed system preferences. These rehearsals cover the decision and its returns. The [earlier outcome rehearsal](briefcase-check.md) covers the deferred placements through setup.

## Motion inventory handoff

Add **Retry photo** to the Resolution / Briefcase row. Net **+1 DOM input binding** in the existing component, one click handler shared by both sizes. The load event is outside the input census. The photograph stays in its frame through failure and recovery. Revisit moves the same image from the reserve button into the existing top-layer preview. Escape returns it to the thumbnail. Only a focused retry hands focus back. A replacement decision retires the listener and loading notice. No new cue, reward, vote or command.

All six root checks passed, including 199 logic tests and typecheck with zero warnings. Vite reported its chunk-size warning. No tests changed.

## Integrated check after `f7d33066`

Blocked `*nz-briefcase.webp*` in built Box & Dossiers and in One screen at both laptop sizes. Retry photo failed again and retained focus. Restoring access and pressing Enter displayed the 960 px photograph in its existing 620 or 744 px space. The debug decision still had Ignore selected. Also opened the failed Revisit photo from the live lobby, recovered without opening the briefcase and confirmed zero document overflow. Local profiles and staged saves only.
