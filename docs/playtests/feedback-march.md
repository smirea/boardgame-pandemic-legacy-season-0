# Feedback at the March briefing

B04, D04, D06 and V04 · December 13, 2026. Used the built UI, the Bun server on loopback and two separate incognito origins at 1440×932 and 1728×1117. The host and guest switched sizes. Document height matched each viewport. WebRTC used the local signal route with external ICE servers disabled in the browser. All names, saves and recordings were synthetic. Opened the Feedback editor, inspected the generated JSON files locally and used Save File and Download snapshot. No submission.

## What the table knew

In Table & Turns, started Lab 6 with four people and seed 42. On the original build at `e6d2d2fd`, Coop was still reading 03-01. The Game panel showed no opened box. The history already listed box 0001, 03-04, six log entries, turn 1 and a question the table had yet to see.

Reloaded at 03-01. The corrected history agreed with the lobby, with 36 past readings, no box, no turn, no pending decision and an empty log. Continue moved to Lift the lid with 37 past readings through 03-01. The box remained closed. The save still held the resolved world and its presentation cursor.

Imported the two-person version from Continue and hosted it. Captured the restored line, then started March anew from the corresponding lobby in a second room. On both starts the guest received only history.json with their own view. After Continue, downloaded the host copy of the earlier mark and used Attach to Feedback. The fresh start retained the 03-01 cue. The restored start retained its quiet cue list. The host save and recording both reopened on the marked line through the campaign parser and Replay loader. The local ZIP for the restored mark had the same history, save and recording as Download snapshot. Game Setup still said lobby (reading) and Connection retained the marked revision. The editor picture shows the host screen at attachment time.

In Replays, returned from the tray to Start and stepped forward. At frame zero history contained zero commands. At frame one both sizes showed 03-01, one command and reading index 1. The full recording retained index 3. The reconstructed save retained its six engine entries while the visible history had zero.

## Marks close together

- Captured 03-01 twice inside two seconds. Both guest reports had the same snapshot ID and timestamp. The host had one mark.
- Lifted the lid between captures. The next capture began 526 ms after the first and reported the new tray position. Dismissed the latest mark before another pair's second capture at 543 ms with older marks still available. In both cases the guest kept its local history and reported the host snapshot unavailable after the existing three-second timeout. Capturing again outside cooldown produced a fresh ID.
- Voted to start March, captured and withdrew. The command revision stayed the same. The guest's second capture at 701 ms had no ballots and no host ID. The download of the first mark still contained the host's vote.

## A longer log

Hosted a seed 42 October fixture with 72 entries. Drove from Los Angeles to Atlanta. The guest view had 60 recent entries and its report had all 74 public entries, without commands or authoritative files. The host editor included all four files. Used Undo to return to Los Angeles, then downloaded the earlier peer mark. It retained turn 3, three actions, threat level 2, the pawn move cue, 74 entries, 29 recorded commands and one Undo position. The live player had four actions.

All six root checks passed, including 263 tests. This run covered local signaling and synthetic captures. It did not exercise remote delivery or an external feedback destination.
