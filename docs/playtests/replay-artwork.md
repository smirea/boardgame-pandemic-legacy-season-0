# Artwork under replay covers

December 13, 2026 · D06 D07 A08 B02 V04 · Campaign spoilers · Base `ff4c9520`

## Reproduction

I used the built app with `bun run start`, a private worktree port and disposable Chrome contexts. No earned games or existing profiles. I followed [Handling a recorded game](handling-playback-check.md) with these changes.

- Before January, apply a preview fitting to the synthetic three-seat seed 42 wardrobe. Set black’s Allied base to Otto. That face loads after the default desk roster, so a 503 for `face-otto` reaches the mounted cover.
- Save the first January create-aliases decision and the first April CHOOSE_ALIAS as separate single-command excerpts. Keep the February Ignore decision as another excerpt. For Ledger buy Shop Owner for black’s Allied identity in Atlanta, refund it, buy counter-surveillance in Havana and finish with all three players. Record Case from the resulting lobby.
- Import through Continue, enter One screen, save and leave. Reload before opening Replays so the decoded face cannot mask a failure. Return HTTP 503 for `face-otto`, `nz-briefcase.webp` and the hashed Shop Owner contact image. Block only the desired assets during each recovery.

On the base build Case 0 showed a crossed Agent 1 without Retry artwork. Retry photo was visible but inert and calling focus left the body active. At Ledger 1 Retry images and Retry photo were both inside the inert cover.

## Built checks

I started in Box & Dossiers with **9 + 2 · Over 10** in full view. A second 503 left Retry photo focused. Unblocking and pressing Enter restored the photograph and focused Open. Repeated at 1440×932 and 1728×1117.

| Recording | What I saw |
| --- | --- |
| Case 0 | Retry artwork and Retry images were reachable outside the locked lobby. Another failure kept the retry available. Tab and Enter restored the photograph. Clicking the artwork retry restored Agent 1. The position slider received focus on recovery from the cover. A click over Revisit hit the cover and opened nothing. |
| Ledger 1 | One Retry images named the photo and Shop Owner. Clicking through another 503 retained focus. With only the briefcase unblocked, Enter restored its thumbnail and left Shop Owner on the same button. Space restored that image and focused the slider at 1. Natural widths were 960 and 368 pixels. Clicks over Refund and Finish upgrades hit the cover. The receipt stayed put with zero remaining. |
| Ledger inspection | Inspect board hid the two print failures and exposed the board's portrait retry. Escape restored only the print retry. The failed canvas behind the budget did not offer a second retry. |
| February decision 0 | The description remained on the print. Retry images restored the full photograph and focused the slider at 0. The answers stayed inert. |
| January forge and April aliases 0 | One Retry artwork covered the visible drawings. A repeat failure kept the button focused. Enter after unblocking cleared the crosses, including Dr. Carter and Alex Novak in April, and focused the slider. The alias controls stayed inert. |

Case and Ledger ran at both laptop sizes with ordinary and reduced motion. I also checked both sizes for the decision, builder, alias choice and board inspection. Sampled document dimensions matched the viewport. Seeking from Case 0 to 5 during delayed retries left no thumbnail or stale alert. Closing during delayed failures returned to Replays without a later focus change or alert. Closing during the Ledger retry also cleared the notice. Before and after replay, SHA-256 digests of the serialized rows matched in both recording stores, saves and summaries. A separate trace from opening Ledger through retry and close observed zero IndexedDB read-write transactions.

In active One screen at 1440, Retry photo returned to Revisit briefcase. I recovered Agent 1, opened the decision and pressed Escape to return. At 1728 I imported the post-purchase budget. The local Retry images returned to Shop Owner and the separate Retry photo restored the thumbnail. Only clicking Refund returned the three points. I did not exercise networking or the full campaign. All six project checks passed, including 219 tests.

## Motion and control handoff

No new input binding or cue. The existing campaign Retry images owns locked cover prints. Retry artwork sits above the transport and respects other inert layers. Photographs, portraits and swatches repaint in their original frames. Inspection switches the available retries with the visible layer. Unmount retires their callbacks, including on a seek or exit. Active play keeps its local controls.

## Integrated playback

At `25882a74`, imported an isolated February Ignore excerpt through Continue and opened the resulting recording after a reload with the briefcase request blocked. At both 1440×932 and 1728×1117 the photograph had a text description, all three choices were inside the inert replay cover and Retry images was outside it. A pointer retry under continued failure kept focus. Restored the URL and pressed Enter. The 960×720 photo appeared, the answers stayed locked and focus returned to Position in the game. Right then Left moved from 0/15 to 1/15 and back without a stale retry or document overflow. All six checks passed with 222 tests. This integration check covers the case decision. The other recoveries above ran on the isolated change.
