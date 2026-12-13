# Wardrobe receipts when someone covers a seat

December 12, 2026 · F05 D03 D05 D06 B09 · January spoilers

On `9ea453e9`, Dana opened Lin’s wardrobe for the first time and found Chamonix already read. Dana fitted Admiralty and returned it. The host backup credited both reads to Lin. When Rue covered Lin, both flags disappeared in Rue’s open wardrobe.

## Rehearsal

Use the built Bun server, fresh browser contexts and local signaling. Import a copy of `january-play` with seed 42 and three seats. Name p1 Lin, p2 Rue and p3 May. Stamp Allied Black in every city except Atlanta, and Allied Green and Pink in all 48. Call `recordSharedSections` on the campaign. Leave May away. Start Rue as host and connect Lin and Dana separately. First exercise the isolated Campaign debug page in One screen.

At **1440×932 and 1728×1117**, I observed these results in the built app with no document scroll.

| Action | Result |
| --- | --- |
| Inspect Lin before approval as Dana | No Wardrobe control. |
| Open both owners’ wardrobes and focus Chamonix as Lin for over 750 ms | Lin’s New cleared. Rue still saw both flags. |
| Disconnect Lin, request the seat as Dana and approve as Rue | Both pieces were New to Dana. |
| Wear Admiralty, return it and reload as Dana | Only Chamonix remained New to Dana. The recording contained the two fits with Dana as viewer, with no separate click receipt. |
| Reconnect Lin and have Rue and Dana approve the return | Dana lost editing access. Only Admiralty remained New to Lin. |
| Disconnect Lin again and cover the earlier seat as Rue | Both flags remained in Rue’s open wardrobe. |
| Drive Rue to Atlanta, inspect Chamonix and fit and return Admiralty on Lin, then Undo | Rue returned to Washington. In Rue’s own wardrobe neither piece was New. Lin and Dana retained their separate receipts. |

On the smaller laptop I also sent invalid requests through Dana’s connection at the private table. The host rejected Lin’s ID as viewer on both commands, a numeric viewer, a non-item and a seat Dana did not control. Both flags remained. No refused command appeared in the recording.

## Saves and playback

One screen keeps the first table player as the viewer across all hands, including on an imported campaign. Inspecting Chamonix and wearing Admiralty on Rue cleared both for Lin and, after reload, May. I opened the pre-fix backup and checked the same three wardrobes. Its two recorded receipts stayed on p1. Older saves have no evidence of who really inspected a piece during a handover, so the fix preserves those entries.

I used Play, End, Step back and Start in Replays. In a fresh Bun process I compared both command replay and the last recorded frame with the exported world. The four pre-fix commands and each new eight-command recording matched exactly. The old engine cannot replay the new ownership distinction. Table protocol 12 keeps mixed clients apart. The save and wardrobe versions are unchanged.

The host retains the complete backup. A seated client’s wardrobe projection contains only that person’s receipts. Spectators receive none. The session still checks the operative’s seat and the engine checks the booklet and fit. The host binds the receipt to the connection. Accepted wear clears New in the same command. Focus and hover keep their independent dwell. The rack, portrait and check mark use the existing motion. The handoff closes a former controller’s fitter and restores the booklet. No new input or animation was added.

These were separate browser contexts on one machine with local signaling. No remote relay, earned campaign or physical devices were involved.

## Manual signer selection · F02 V04

In January Forge, seed 42 with three seats, Enter on the second signer used to leave focus on the document body. The next Tab went to Close-up. The keyed mirror replaces its seat buttons when the signer changes. The existing focus handoff now includes a focused signer button. It acts only if focus falls to the body during replacement. The mirror still changes in place.

After checking Campaign debug I exercised the built One screen and Host online paths at both sizes. From Lin, Tab and Enter retained Rue, then May. The next Tab reached Inspect board. Tabbing immediately after Enter on Rue still reached May after settlement. Signing Rue advanced to Lin. With Rue covering Lin, Shift+Tab and Enter kept Lin focused. Signing Lin advanced to Rue. The host run at 1440 used reduced motion. No document scrolled.

For this host rehearsal I also copied the Allied stamp registers into Forge. Rue inspected Chamonix, wore Admiralty on Lin and returned it. Both three-command recordings replayed to the exported world with only Rue’s receipts. In another rehearsal, removing an already worn Admiralty without dwelling left New intact. All six root checks passed, including 187 logic tests.

### Reserve focus after review

At `3f84f5db` the reserve stage stopped tracking the selected seat. In Campaign debug, signing two personal booklets and switching from Reserve 1 to Reserve 2 dropped focus to the body. The next Tab focused Close-up. The handoff now reads the selected signature in every stage. I repeated the switch in debug and in the built One screen campaign at both sizes. Tab and Shift+Tab followed by Enter kept the chosen reserve focused. I also moved to signed Rue and back in the two-seat game and signed May and back in the three-seat game. Each retained the selected button with zero document scroll.

### Undo with a different wearer after review

An older position can have a piece unlocked but reserved by someone else. Undo now retains the receipt independently of whether that earlier outfit can be changed. The logic regression failed on `3f84f5db` because the covering player got New back.

At both sizes I hosted January Play with two seats, seed 42, Black fully stamped and Green missing Atlanta. Rue wore Monte Carlo on Green. Dana obtained approval to cover Lin on Black. Rue drove to Atlanta, unlocked Chamonix and wore it. Dana took Monte Carlo. With Dana’s wardrobe open, Rue undid the drive. Chamonix vanished and Monte Carlo returned to Rue. Dana saw the holder and no New marker. When Rue removed it, the available tile still had no New marker for Dana. Both downloaded backups contained exactly Dana’s Monte Carlo receipt. Command replay and the final recorded frame matched each five-step backup exactly. No document scrolled. All six checks passed with 188 tests.

## Integrated return at the three-person table

At `ab587bbb`, Clare hosted at 1728×1117. Martin and Nina joined at 1440×932. All three saw Chamonix and Admiralty marked New in the January fixture above. Martin hovered Chamonix and left. Nina requested control of his earlier seat. Clare approved. Both markers were still present for Nina, who wore Admiralty on Martin and removed it. In Nina’s own wardrobe, only Chamonix remained New. Both remained New to Clare.

Martin rejoined at 1728×1117. After both approvals, he saw only Admiralty marked New. The host exported a recording containing Martin’s Chamonix receipt and both of Nina’s fits for Martin. The coverage CLI verified all three commands. The host’s two markers were still there on restoring the backup in One screen at each size. In the built Table and One screen, selecting the second and third signers in January Forge with Tab then Enter kept focus on each chosen person. The document fit the viewport. This pass used local network clients and a rehearsal save.
