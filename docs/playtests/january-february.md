# January’s first budget and the February handoff

December 13 · M01, M02, D05, H07, B02, F02, T05 · Campaign spoilers

Built `2ba9c1c2` and ran `bun run start` on local signaling. Used fresh Chrome profiles, Table & Turns → Backup first, then Continue → import on the poster. Checked 1440×932 and 1728×1117 in Debug and One screen. The shared room had one person at each size. Sampled document dimensions matched the viewports. All six root checks passed, including 237 tests.

## Saves from the earlier engine

Extracted `packages/game` at `d5b57dc1`, the parent of the seated filing change. Ran that source with the installed dependencies. Created synthetic version 2 saves with its own `toSave`, two seats and seed 42. These are newly generated engine backups without browser recordings.

- At `january-forge`, dispatched the first available `SIGN_PASSPORT` for p1 and saved. Repeated for p2 and saved again. The first import showed Agent 1 signed and Agent 2 up. At 1440, Skip → Passport → Sign alias completed the seated pair. At 1728 the second import already showed Dr. Carter and Dr. Bennett signed. File passports moved past the old pending decision. Both One screen runs reached Coop’s Asia and South America line, kept it on reload and required no spare signature.
- Separately ran `advanceThroughMonth` from `january-play` until February. Both January results were Failing. At 1728 this lobby opened February attempt 1. Start February reached Coop in Debug and One screen. Continue in One screen led to sealed L.

## Current first attempt

From the current `january-play` with two seats and seed 42, cloned the world and placed neutral teams 1–3 in Santiago, São Paulo and Karachi respectively. In a new session dispatched `acquire:jan-1`, `acquire:jan-2`, `file-report:60` and `continue` from options. Exported upkeep with no invariant violations. This stages travel, team assembly, both acquisitions and debrief. The one-turn win explains the calendar below.

- Both objectives showed Completed. Selected Tracking Device → Dr. Carter → Place. Sold out, one refundable receipt and two of three points remaining. Review upgrades showed the forfeiture warning and focused Cancel. Cancel retained the receipt. Reviewing again and pressing Finish upgrades reached February.
- Downloaded both One screen lobby backups, closed the profiles and imported each in a fresh profile. Field files retained Operations 60. Backups taken again after February setup began still held one live Tracking Device on the black passport and none in stock.
- Hosted the original budget at 1728. Claimed Agent 1 and approved the 1440 guest for Agent 2. The guest placed the same device. Review upgrades left both at 0 of 2. Vote to finish gave 1 of 2. Withdraw restored 0 of 2 with the receipt intact. The host voted first on the second pass. Guest review still showed 1 of 2. The guest’s vote took both to February attempt 1. The host backup had one purchase, one finish command per seat and one January result.

## What the table learned

The guest chose Start February. The host saw one Start and one Waiting until also choosing Start February. Coop mentioned trials without a rule link. The guest continued and opened L. The host pressed the sticker into the manual. The guest opened the active team explanation privately. The host continued to 35 and opened it. The guest pressed the four references into place. Both reached the African trial spread after the reference reading. In One screen, Disrupt trials explained one action across matching teams.

Both people confirmed setup. With nine Threats left, the guest clicked crossed-out January and saw one Succeeding mission, one turn and funding 5 → 4. The host simultaneously inspected Disrupt the First Trial with Algiers, Johannesburg and Leopoldville at 0/1 each. The same January result appeared at both sizes after One screen restore.

Checked settled transitions and intermediate controls, including the Filed state on 35. No frame-by-frame or audible timing check. Stopped before drawing February Threats. The [separate February rehearsal](february-opening.md) covers trial resolution and retry.
