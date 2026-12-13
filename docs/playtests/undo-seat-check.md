# Undo after a seat changes hands

E12, D03, D05 and D06 · December 13 · Synthetic January Play, two players, seed 42, starting at `a4c86342`.

## Engine and recordings

Agent 2 drove from Washington to New York. Relief took seat 2 and undid the drive. The old engine returned the pawn to Washington and silently put Agent 2 back in control. The new regression also drove to Toronto before handing over. It failed on the first reversal on the base. Now the original player cannot undo either drive. Relief can undo both and remains seated in New York and Washington.

Undo keeps the current table seats while restoring the earlier game and campaign. A same-player rename survived Undo. In a separate run I stamped Black's Allied booklet across all cities, drove twice, renamed the driver between moves and replaced both players. A covering viewer inspected the mariner hat and Relief inspected the cigar. After each Undo both receipts still belonged to their respective viewers and both new players kept their seats. The eight- and nine-command backups matched command replay and the last recorded frame.

I saved three recordings before the fix. The original handoff and a rename alone each took three commands. The five-command case included the second drive and a second Undo by the previously reinstated player. All three passed recording inspection and reproduced their original final worlds. Only an Undo whose patch changes table seats gets the historical behavior. New recordings leave the seats alone on Undo.

Restoring the old backup at the handoff kept Relief. Save files store the current world without the Undo stack, so a fresh session still reported “Nothing to undo”. A backup already saved after the old reversal retains the historical occupant. There is no save migration.

## Built Table and shared play

At 1440×932 and 1728×1117 I imported the rehearsal into Table & turns, drove to New York and used Undo. Washington returned and Undo disabled. I then hosted a copy with the two temporary browser identities in the seat list. The live UI changes attendance through the table menu. It does not issue a midturn TAKE_SEAT.

- Dana at 1440 drove to New York and Toronto and left. Rue at 1728 saw Dana away, chose Cover seat and undid Toronto. Dana rejoined at 1728 and saw Rue still covering. Dana requested the seat back. Rue approved and Dana undid New York.
- Dana at 1728 drove both legs again and left. Rue at 1440 covered and undid both. The menu still said Dana was played by the host. The downloaded backup reopened with that assignment, Washington and no Undo left. Its eight commands and final recorded frame matched the saved world. Neither viewport had document overflow.

All six root checks passed, including 208 tests. No earned saves, UI changes or new motion paths.
