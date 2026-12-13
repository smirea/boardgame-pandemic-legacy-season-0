# Lift the lid · December 12, 2026

G05–06, B05–07 and V04. Built from the change to OpeningDesk on `45f88b8`. Used two disposable Chrome profiles, an isolated local server and synthetic saves only. Checked 1440×932 and 1728×1117 with no document overflow.

## Rehearsal

- In Box & Dossiers, select 0005. Lift by clicking, pressing Enter or Space, or pulling the print upward. A partial pull, Escape after a full pull and switching to Read only during the gesture left the lid closed. A double click on 0003 stopped at the tray. Dragging the tray face moved focus to the tab. There was no 0003 compartment in the DOM until the tab was pulled. Unsealing it led to the sticker press and Filed. Pocket 43 retired its folio as its contents came out.
- Held the lid request past 400 ms. Lifted the paper backing, then released the request. The print appeared at the right without moving the tray. Aborted the request separately, focused Retry lid image, pressed Enter and checked focus returned to the lid. One Put away completed the delivery once.
- At quarter speed, advanced while the print was arriving. The tray faded in as it moved left. Dragged and immediately pressed Enter to unseal during the carry. On the large debug desk the last held frame measured 244,301 at 798×607. The first carry frame kept those bounds and the first departure frame measured 244,301 at 797×607. The inert copy cleared after withdrawal.
- In Table & Turns, imported the first November lobby from `createSeatedCampaign(2, 42)`, Begin January and `advanceThroughMonth`. Started November, drew both cards, chose Accept, confirmed and continued from Debrief 242. Sampled animation frames through the cold arrival, drag, release and unseal. The old 675×24 strip and 254 px heading jump at the smaller size disappeared. The heading now settles by about 3 px on arrival and holds through the lift.

| Viewport | Reserved print, before tilt | Held left, top | Intermediate left edges | Resting left, top and size |
| --- | --- | --- | --- | --- |
| 1440×932 | 675×507 | 374,213 | 564, 669, 720 | 731,319 · 523×404 |
| 1728×1117 | 810×608 | 448,254 | 534, 728, 830 | 877,382 · 627×484 |

## Shared table and recovery

Hosted the same backup from Home, joined locally, claimed the two original seats and agreed to the start and offer. Delayed and failed the host's print, then retried. While the host held a 30 px pull the guest pressed Enter. The host's first accepted frame still showed the lid at 374,206 and the old release did nothing. Both focused 0005. Reloaded the guest at the tray and continued through Put away. In the resulting recording, stepping forward from 7/12 moved to the tray. Stepping back restored the closed lid directly with no departing copy. Checked reduced motion in the package controls and Chrome. The held lid stayed still and the lift went straight to the open layout.

The existing campaign layout owns `sheet/game-box-lid`, `slot/game-box-tray` and `sheet/dossier-folio`. Debug uses the same layout locally. The empty tray anchor starts under the closed lid. Only the accepted step mounts compartments. The same print travels from the center to the right. Unsealing withdraws it from its current pose. Delivery still measures `[data-opening]` inside `[data-tray]`.

## Separate handoff after delivery

For 0005, Put away leaves the 16-card parcel stationary during the session's 1,050 ms Filed hold. The next reading is the box insert. On Continue, the outgoing `leaf/217/box/0005/false/0/0` and incoming tear control were both fully opaque at 77 and 82 ms in the smaller run and 73 and 81 ms in the larger run. At 115 ms in the larger run the insert was still 53% opaque. The tear control stayed at 100%. This later handoff belongs to the reading and destruction surfaces and remains outside the lid change.

All six repository checks passed, including 185 tests. These checks cover staged play and local WebRTC. They do not establish physical touch behavior, audio timing or natural campaign progression.

## Independent review and corrections

Neon identified three regressions on `296c29e`. Rechecked the corrections in the built app at both sizes.

- Unsealed 0004, 0006 and 0007 after the lift at normal speed and 45 ms into the lift at quarter speed. The tray now yields its slot to the reference layout before Delivery measures the compartment. Simply removing the slot left an interrupted translation in place long enough to misplace 0006 by 203 px horizontally. Clearing that translation on transfer put the first visible parcel at the compartment center in all six quarter-speed runs. At normal speed the first visible samples were within 4 px. The tray stayed 16 or 19 px above the paper. Pressed the two 0006 stacks and saw one completion.
- Delayed the lid image by 1.3 seconds after Debrief 242 in Table & Turns. Clicked and dragged the middle of the reserved space during the hold. Neither action opened the invisible lid. Clicked the visible backing while the image was still loading, unsealed 0005 with Space and pressed Enter to file. Both sizes reached the insert.
- Failed the lid and pocket 43 folio prints in Box & Dossiers. With Read only enabled, Enter on Retry moved focus to the Game box section at both sizes. With control restored, Retry returned focus to the lid or pocket. All six checks passed again with 185 tests.
