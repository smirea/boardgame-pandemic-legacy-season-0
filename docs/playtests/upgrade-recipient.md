# Choosing a passport for an upgrade

H07, F02, F03, B09 and V04. Built from `b48f6d7b` on a private worktree port. Used fresh Chrome contexts at 1440×932 and 1728×1117 with ordinary and reduced motion. No earned recordings.

## Rehearsal

Start with two seats at January upkeep, seed 42. Substitute the same seats’ October play passports, stock all 31 assets and give the table 15 points. Attach 424 and Tracking Device to Carter, 715 and 405 to Bennett, Gunbrella to Mercer and Black Book to Hayes with the engine purchase function. Save with a fresh recording. In a second copy use 28-character seat names and 36-character aliases made of wide letters and numeric suffixes. Both backups parsed with zero engine violations. This deliberately combines milestones to stress the layout.

- In Table and Turns, import the backup and enter full view. At the first checkpoint Shop Owner showed all 12 standard pages together beside 27 catalog rows and the six-purchase ledger. The review below changed that layout. Carter had 7 cover and one free asset slot. Reserve Hayes had two free. Petrov’s button exposed Soviet, Collective Manager, 10 cover and three free slots. The White stripe retained its dark outline. Long names took three pages of four. On the third page Escape from the last preview returned focus to that same reserve.
- In One screen, Enter on Spy Camera focused Carter. Enter again opened the booklet. Placing it reduced the balance from seven to six and left eleven choices for Code Book. Refunding restored seven and Carter’s last slot. The recording showed Carter’s receipt at step one, its removal at step two and seven remaining at the end after a second purchase and refund.
- In a password-protected room Ella took Agent 1 and approved Nora for Agent 2. The picker showed Agent 1 (Ella) and Agent 2 (Nora) with the six reserve pages on page two. Escape returned Nora to Petrov. She placed Spy Camera on Carter while Ella kept Shop Owner open. Carter disappeared there and returned with one slot on Ella’s refund. Swapped viewport sizes, checked focus on Bennett and confirmed separately. Nora saw one of two agreed before both reached January attempt two. The host used ordinary motion and the guest used reduced motion. Document dimensions matched the viewports sampled.

## Source and motion

Only engine purchase options appear. The free count follows [checkPurchase](../../packages/game/src/legacy.ts) and the [Goggles display](../../apps/ui/src/lib/game/OrderSheet.svelte). Both use the engine’s exported `ASSET_SLOTS`. Spent assets still occupy slots. Cover comes from the public identity details. The seat stays visible when someone covers it.

The recipient button keeps its slot key. The booklet opens from that choice and returns to it on dismissal. Placement moves from preview to receipt, refund removes the receipt and restores availability. A remote purchase updates the open list. Replay seeks restore the ledger quietly. No new input, transfer, anchor or cue. These checks cover staged purchases and returns, without a frame-by-frame audit or a full campaign.


## After the Neon review of `54ebe9d6`

Wide letters at the old 14-character boundary pushed the last two buttons under the vote strip. A handover could also move a focused recipient to another page. The picker at that checkpoint showed six choices per page, or four for longer operative names or aliases. A covering player changes the label in place. Their name has no effect on page size.

Repeated with three seats, the same six purchases, 10-character seat names ending in different digits, and 14 W characters on all 12 aliases. Used Cobbler in built Table and a private room. Jo and Kit covered the first two seats. Kit approved Alexander for the third and focused Street Cleaner on page two before Jo approved. The same button kept focus, showed Alexander and reopened with Enter. Escape returned to it. Jo opened the last reserve and returned there too.

| Viewport | First page bottom | Second page bottom | Vote strip top |
| --- | ---: | ---: | ---: |
| 1440×932 | 778 | 780 | 856 |
| 1728×1117 | 932 | 935 | 1026 |

At both sizes, hit testing three pixels above the lower edge of each bottom-row button reached the button or its contents on both pages. The host had ordinary motion and Kit had reduced motion. In One screen the 28-character seats and 36-character duplicate aliases fit on three pages at both sizes. Escape returned to the last White reserve on page three. The two new backups parsed with zero violations. All six checks passed with 223 tests.

## Combined purchase

I re-opened a copy of the earned October retry budget before the first purchase. In built Table and One screen at both laptop sizes, Dr. Robert offered Jo's Viktor with seven cover and two free slots and Kit’s Elena with four cover and two free slots. Selecting Elena opened Choose a city. I chose Prague and placed the asset for two units. Both Open passport and Refund named Elena and Prague. Refunding made Dr. Robert available again. Both documents fit. The capacity used for eligibility, the visible count, the goggles and the Armory now comes from the same engine value, including assets already spent.

## Covering players and asset counts at `095ee136`

Repeated the three-seat rehearsal with fresh recordings and isolated Chrome profiles. The holder line showed the operative followed by the covering person in parentheses. With 10-character seat names, 14-character aliases and a 24-character coverer, the old six-choice Cobbler pager ended at 837 and 1004 px, only 19 and 22 px above the vote strip. It still responded in that sample. Shared rooms now keep four choices per page from the start, including while a seat is away. One screen retains six for short names and four for longer names.

In built Table and Turns, then One screen, used 28-character seat names and 36-character aliases. In private rooms repeated both sets with 24-character coverers. Used unbroken W strings with distinguishing suffixes on seats and people. Each cell below gives the lowest recipient and pager edges across all three pages of Cobbler in CSS pixels. All recipient and arrow buttons passed hit testing three pixels above their bottom edge. Document height matched each viewport.

| Surface | 1440×932 | 1728×1117 |
| --- | ---: | ---: |
| Table and Turns and One screen, long | 701 / 745 | 841 / 893 |
| Three connected people, short seats | 704 / 747 | 844 / 896 |
| One person covering all three, long seats | 755 / 799 | 906 / 958 |
| Vote strip top in both rooms | 856 | 1026 |

The guest at 1440×932 used ordinary motion and the host at 1728×1117 used reduced motion. On page two the guest kept Electrician focused while the host approved a third person. The label gained the covering name. A fourth isolated profile with the synthetic original player ID requested Return to seat. The host focused Electrician before the final approval. The covering name disappeared and Enter and Escape still opened and returned to Electrician. On both clients Escape from the last Reserve booklet returned to Collective Manager. No new bindings, cues or transfers. The observing player kept the same keyed button in these two handovers. The covering player’s own draft needed a separate fix below.

In One screen, placed Spy Camera on Research Assistant and refunded it. In the room the guest placed it while the host kept Cobbler open. The full alias vanished from the host’s list and the receipt named Research Assistant. The host refunded it. The alias returned with one slot and the guest saw seven points again.

The synthetic saves passed engine validation. With a third asset on black/allied, `./apps/playtest/play` status identified that full alias in upkeep and in a staged free Goggles decision. Files showed all four counts from 0/3 to 3/3. `./apps/playtest/lab status` returned JSON for January upkeep. The player CLI has no JSON output switch, so separately serialized and parsed the compact state packet from `renderCompactState` for the two- and three-asset saves. Black/allied changed from 2/3 to 3/3 and all twelve aliases were present. All six checks passed with 223 tests.

## When the covering person takes an earlier seat

Neon reproduced a reset on the covering person’s own screen at `0b022521`. Taking Seat 1 while holding Seat 2 changed the acting operative, so the picker went back to the last purchase. Returning Seat 1 had the same effect. In a shared room Budget now tracks whether the person is seated for draft resets. One screen still tracks the selected operative. A purchase still uses the current acting operative.

Repeated the three-seat rehearsal with distinct 14-character aliases. In built Table and Turns and One screen at both sizes, Enter and Escape returned to the same first button on the second page. In a private room the host took Seat 3. At 1440×932 with ordinary motion the Seat 2 guest requested to cover Seat 1, returned to Cobbler and focused Cargo Pilot, alias 05 on page two of three. The host approved. The original Seat 1 profile then requested its seat back. The guest approved first and focused Cargo Pilot again before the host approved. Both times the focused DOM node was identical before and after approval. The vote strip went from three people to two and back to three.

Repeated both changes at 1728×1117 with reduced motion and the guest’s Cobbler preview open. Choose a city kept focus. Escape after cover returned to the same Cargo Pilot button. On return, both the preview and its focused control remained mounted. From that preview the guest chose Prague and placed Cobbler. The host saw one receipt for alias 05 in Prague, refunded it and the guest saw seven remaining. No new binding or motion path. All six checks passed with 223 tests.

## When the seat request disappears

After `7cb08c58` I opened an isolated copy of the October retry budget with the same six available Cobbler recipients. The shorter names fitted on one page in Table and Turns. With two 24-character names both sizes showed four on page one, two on page two. On the second page, selecting Morgan Sato focused Choose a city. Escape returned to Morgan. A private copy of the terminal launcher and daemon used a separate January upkeep save with Spy Camera, 424 and Tracking Device on Carter. `./apps/playtest/play --as p1 status` identified black/allied as full at 3/3. Files showed the same count and the free pages at 0/3.

For the built shared table, leave Nina in seat one away. Seat two has a 24-character name including 21 consecutive Ws. Clare holds seat three and hosts. As seat two, preview Cobbler on Morgan, use the seats control and request to cover Nina. Approve from Clare’s menu. The open preview already survived. If I had returned to the table before approval, the Seat request button vanished with my keyboard focus. Staying in the menu could also strand focus on the page as the request replaced the button or approval removed the question.

At 1440×932 and 1728×1117 with the correction, Cover seat focused the question. Approval focused Nina’s revised player line on both screens when both menus stayed open. Back to table reached Table menu. With the guest already back at 1728, the disappearing Seat request transferred focus to Table menu. The guest retained Choose a city in the open preview. Escape reached Morgan on page two in both pairings. The long holder and owner fitted inside the host’s four-recipient page. No document overflow. No new control, cue or transfer. Returning the seat, spending and refunding are covered in the separate handover runs above.

## Asset cities after integration

The full-width Visa and Contact list uses different tracks from the Permanent safehouse order. On `3ef862e7`, Test Pilot on Viktor with 48 cities at two surveillance showed an overrun of 22 and 23 CSS pixels for a selected Johannesburg at 1440×932 and 1728×1117. The check mark is part of the required width.

In the built Table debug and One screen I chose Test Pilot, Viktor, Johannesburg, Change. Four columns now leave 275 and 330 pixels per city. None of the 48 buttons overflowed before or after selection. The last row ended at y706 and y813. Enter reselected Johannesburg. In One screen, Place spent one and Test Pilot sold out. The receipt identified Viktor and Johannesburg. Refund restored the offer for one and removed the receipt. Neither document scrolled. This staged stress case gives every city the same surveillance.
