# Who played each attempt

December 13, 2026 · D01 D03 D05 D06 H08 · Synthetic campaigns only

On `de99248c` I rehearsed the January upkeep handoff in Debug → Campaign, then imported the same three-seat milestone into One screen in the built app. I chose Finish upgrades → Confirm, removed Agent 3, waited for the save, reloaded and chose Save and leave → Replays. January listed only Agents 1 and 2. End showed all three at 3/3.

The campaign backup still contained all three people in the recording. Restoring it treated that recording as active for one publication, using the new lobby as its summary. Completed recordings now return to the completed slot and follow the same recovery path as earlier pending recordings. Their final disclosed frame supplies the summary. The campaign still saves before replay publication.

## Built checks

- At 1440×932 I resumed the affected campaign in the original disposable profile. The same reel listed all three agents again. Comparing the serialized IndexedDB recording before and after showed identical contents, including ID and dates. A fresh January run with removal and reload kept all three. Starting the retry without reloading gave three people on the completed row and two on the active one.
- At 1728×1117 I imported a synthetic v1 lobby envelope made from the pre-fix download with its original recording. It received a new reel ID and kept its dates and three names. I started the two-seat retry, reloaded during the briefing and continued to setup on the same retry ID.
- In Host online at 1728×1117 I took Rue and covered Lin and Sol at February upkeep. I confirmed the upgrades and tore Cash and opals. I added an operative and edited seats two and four. A separate 1440×932 guest saw Rue, Dana, Sol and Lin. I used Save now, downloaded the backup and reloaded the host. The completed record remained byte-for-byte identical when serialized. I started the retry, continued to setup, reloaded again and revealed a threat. The guest reconnected. Save and leave → Replays showed Rue, Lin and Sol on attempt one and all four in lobby order on attempt two. End on attempt one reached 5/5 with three people. Importing the shared lobby download into One screen at 1440×932 and starting the retry also gave the two distinct rows.
- The game engine replayed the three January commands, three February commands and two retry commands. Each final world matched its recording's last patch frame. The library had zero document overflow at both sizes. All six root checks passed, including 206 tests.

No control, object path, interruption handling, storage format or protocol changed. Restoration remains quiet. This repairs a stale summary when its recording returns through campaign recovery. It does not scan unrelated archived reels. Shared checks used local signaling and a watching guest on the same machine.

## Integrated check after `9c02f565`

In built Table and One screen at 1440×932 and 1728×1117, finished and confirmed upgrades from January upkeep (three seats, seed 42). The retry lobby listed all three. On each One screen client removed Agent 3, let the save settle, reloaded and confirmed two people remained. Save and leave → Replays still named all three on the completed first January attempt. Opened it at End, 3/3, where the three names matched. Neither document scrolled.
