# One screen after removing the first seat

December 13 · D03 D05 D06 F02 F05 · January spoilers

At `28e280ee` in the built Table & Turns, I inspected Chamonix on Rue during upgrades and left Admiralty alone. After finishing upgrades, removing Lin with × and replaying January, Rue showed **both** pieces as New. The world still had Lin's receipt. The viewer had changed from p1 to p2.

## Rehearsal

Use `january-upkeep` with seed 42 and three seats named Lin, Rue and May. Fix the portraits and give Green and Pink all Allied stamps, Black all except Atlanta. Date them January attempt one and call `recordSharedSections`. I used the built client with disposable profiles, the local Bun server and local WebRTC signaling. I checked 1440×932 and 1728×1117, with no document scroll on the sampled screens.

- **Debug first.** Select Visa, Dr. Bennett and Wardrobe. Tab twice from Passport, then Right to Chamonix. After the focus dwell, Chamonix lost New and Admiralty kept it. Return through Passport and Upgrades, finish, confirm, remove Lin, replay January and set up the board. Inspect Rue and open Wardrobe. Only Admiralty was New of the two.
- **One screen.** Repeat through removal. Save, download and reload in the two-person lobby. Keep two at 1440 and add a new first seat at 1728. Both retained the same markers. Reveal the nine threats, deal and begin May's turn. Drive to New York, fit and return an outfit on May and Undo. I made two trips per width, including Admiralty on both. Undo returned May to Washington with four actions and kept both reads on Rue. I used arrows and Enter in the rack, including Enter to return the selected outfit. Focus stayed on Undo after the reversal.
- **Old backups.** Import the three-seat lobby saved on the original build, remove Lin, download and add a replacement. May kept Chamonix read. In another profile, import the two-seat download and begin the retry. Rue retained the same markers. In Debug I also gave Rue a separate Admiralty receipt. After removal and re-expansion, One screen kept only Lin's Chamonix at 1440. With no Lin receipt at 1728 both outfits stayed New.
- **Shared table.** Use the same registers in `january-play`. Start with Chamonix read on One screen and Admiralty read by Lin. Host as Rue and join as Lin. Rue saw both New. Lin inspected Chamonix and left. Rue covered Lin, still saw both New, wore Admiralty on Lin and returned it. On rejoining, Lin could inspect the booklet but had no Wardrobe control until Rue approved the return. Lin then had both read. Rue still had Chamonix New. Importing the host download on One screen showed only Admiralty New of the two. Downloading again preserved all three lists.

## Receipts and recordings

One screen has a campaign-local receipt key that the networking package rejects as a peer ID. Older saves without that key retain their first viewer's existing list. Before that seat leaves in solo, the session preserves exactly that list, including an empty one when only others have receipts. It leaves individual records intact. A backup that had already lost its first seat under the old code cannot reliably distinguish a former solo viewer from an absent online player. No attempt is made to combine their histories.

I ran the coverage CLI separately for each fork and compared command replay, the final recorded frame and the downloaded world by SHA-256 of JSON with sorted object keys. Prefixes below also matched after import and another download.

| Recording | Commands verified | 1440 | 1728 |
| --- | ---: | --- | --- |
| January retry through both reversals | 20/20 | `5558594a38cbece2` | `90b23b37d257627b` |
| Shared inspection and two fits | 3/3 | `da9ab65f778071d9` | `da9ab65f778071d9` |

The original four-step recording ended at `a28c0d64de32e862` before and after import and removal. Its steps were unchanged. Lobby edits occur after that boundary. Applying the receipt handoff and LEAVE to the replayed world reproduced each lobby download. Starting the retry from the older two-seat download matched the new one-command recording at `a27af7b7c5ba1f47` on both sizes. In Replays, Play, End, Step back and Start worked. End showed 21/21 with four actions on each imported retry.

No new inputs, cues or motion paths. The removed portrait leaves its lobby slot, the booklet still opens from its stack and the rack previews on the portrait. The New corner clears in place. Reload and import restore at rest. No earned campaigns or external relay were used.
