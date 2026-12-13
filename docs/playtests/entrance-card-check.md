# Entrance card 47 · December 12, 2026

G05–06, B05–07 and M09. Read root AGENTS.md fully on entry, handoff and immediately after every compaction. Repeat this instruction in every assignment and handoff.

## Box & Dossiers

On `4fc6a136`, selected Entrance card 47 in the built registry and clicked the blue card. At 1440×932 the back stayed at x 279 while a separate front moved from x 278 to 700. Both remained visible after arrival.

On `3622914a`, the accepted turn measures the center, height and current Y rotation of `[data-door="47"]` before releasing the grip. The package Stage moves one `[data-entrance]` on the manifest. Its front, heading and destination wait for the card to turn edge-on. Put away can receive focus immediately and works after landing. The existing turn responds to click, drag, Space and Enter. OpeningDesk adds one click binding for Retry card image. No other input bindings changed. Delivery keeps Retry images.

- Canceled a 20 px drag by release and a full drag with Escape. At quarter speed the held 48° turn continued from its projected width. Reduced motion went directly to the manifest. Restored pocket during a stalled decode and released the old request. Only the sealed card remained.
- Aborted the back request. A printed 47 remained usable. Failed a retry, then unblocked it and pressed Enter. Focus returned to the card. Held front decode past landing and rejected it. The archive transcription remained on the same stock. Retry images recovered the scan and focused Put away. Also blocked the front request, retried twice and filed once.
- In Opened 0005, inspected 47 and pressed Return to box. Focus returned to the small card. Peeled 43 and filed three stickers in reserve.

## September at the table

Ran the built app with isolated Chrome profiles on a private local port. Generated a synthetic lobby with `createSeatedCampaign(2, 42)`, BEGIN_JANUARY and `advanceThroughMonth` until September. Imported it through Continue, started September, tore 72 and 73, drew the Legacy card and opened 0003 through lid, tray, tab and compartment. Pressed the stickers and read both pages. Downloaded a backup at Turn over card 47 and resumed it at both sizes. No earned saves were used.

These are measured center positions and projected scan widths in CSS pixels on One screen. Both sizes had zero horizontal and vertical document overflow.

| Window and input | Back x, width | In flight x, width | Front x, width | Manifest x, width | Reading x, width |
| --- | --- | --- | --- | --- | --- |
| 1440×932 · Enter | 458, 196 | 598, 91 | 735, 109 | 860, 196 | 720, 152 |
| 1728×1117 · drag | 508, 158 | 572, 103 | 690, 16 | 1032, 236 | 864, 182 |

A second Enter during the turn left Put away focused. At a shared table, two people each covered an absent seat. The 1440 guest pressed Space while the 1728 host held a full drag. The host's scan went from x 508 at width 158 to x 510 at width 156. The stale release did nothing. Both focused Put away. Reloading the guest restored the face at rest. Filing led both to the entrance reading.

## Replay and integration

In the two-seat recording, step from 15/18 to 16/18 to turn the card. Step back mid-flight to restore the sealed back. Forward through 17/18 and 18/18 goes from Filed to the reading. Tried rapid forward steps and Chrome reduced motion. No old card survived a rewind.

Before the matching slot, the reading and outgoing manifest showed the same scan at 44% and 36% opacity in one frame. The manifest now relinquishes the print on withdrawal. The live insert receives `slot/entrance-47` and keeps the issued image behind StoryArt until decode finishes. On this branch the parent reading leaf still adds a fade and about 26 px of translation to the start of that transfer. The lead owns the static wrapper in ReadingPrint. After integration, sample 17 → 18 again. Check that the new slot starts at the manifest center, that the retiring sheet has no visible print and that only one print arrives over the rule. Check a delayed scan as well as a cached one.

All six root checks passed with 193 tests and no type diagnostics. This was staged play. Physical touch and audio were outside this check.

## Independent review corrections · December 13

Neon identified three timing defects on `dec1dc4d`. Reproduced all three in Chrome and repeated the checks after the corrections.

- In Box & Dossiers, warmed the front at Delivery, held decode for 260 ms and restored Filed. The cached scan had disappeared for the delay. It now stayed visible in every sample at both sizes. In a fresh profile, delayed the actual scan request 1,130 ms and aborted it. The rule appeared after the turn, the retry notice followed the failure, and Retry images restored the print in place.
- In a staged September recording, stepped forward from 15/18, waited 120 ms, stepped to Filed and stepped to the reading another 80 ms later. Before the change the large card was still turning at x 576 on Filed. Afterward the first Filed frame already had the full width and no turn transform at x 860 (208 px) or x 1032 (250 px).
- Held the reading scan decode for 120 ms. The previous backing disappeared with the image still at 41% opacity. With the correction the last waiting frame kept the backing, then the first frame without it showed the image at 100% in both windows. The separate parent translation above is still visible on this branch. Both readings ended with zero document overflow.

All six checks passed again, including 193 tests.

## Integrated transfer

On `a0ab3d6b` with the reading wrapper changed, the static `slot/entrance-sheet` lets `slot/entrance-47` carry the face without a second rise or fade. I used copies of September's opening in Table & Turns and One screen at 1440×932 and 1728×1117. I also stepped from 17 to 18 in a short replay ending at the reading.

Enter on the sealed card turned its blue back edge on, from 207 to 10 pixels wide on the smaller screen and 249 to 12 on the larger one around 340 ms. Its face settled at 208 and 250 pixels wide on the manifest. After Put away, the face stayed opaque from the first new frame. I sampled the moving rectangle at (756, 333, 208), (734, 322, 199), (697, 305, 184) before it settled at x 640. At the larger size those (left, top, width) samples were (907, 399, 250), (880, 386, 238), (836, 364, 220) and the final x was 768. The paper no longer fades out the moving print.
