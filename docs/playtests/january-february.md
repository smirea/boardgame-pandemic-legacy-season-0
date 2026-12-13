# January’s first budget and the February handoff

December 13 · Partial evidence for M01, M02, D05, H07, B02, F02, T05 · Campaign spoilers

Built `2ba9c1c2` and ran `bun run start` on local signaling. Used fresh Chrome profiles, Table & Turns → Backup first, then Continue → import on the poster. Checked 1440×932 and 1728×1117 in Debug and One screen. The standard animated room had a 1728 host and a 1440 guest throughout. These checks cover the first spend and handoff only. Sampled document dimensions matched the viewports. All six root checks passed, including 237 tests.

## Saves from the earlier engine

Extracted `packages/game` at `d5b57dc1`, the parent of the seated filing change. Ran that source with the installed dependencies. Created synthetic version 2 saves with its own `toSave`, two seats and seed 42. These are newly generated engine backups without browser recordings.

- At `january-forge`, dispatched the first available `SIGN_PASSPORT` for p1 and saved. Repeated for p2 and saved again. In Table & Turns at both widths the first save put Agent 2 up after Agent 1. Signing the second alias resumed Coop. The second save offered File passports and also resumed Coop on confirmation.
- Repeated through the poster. At 1440, Skip → Passport → Sign alias completed the seated pair. At 1728 the second import already showed Dr. Carter and Dr. Bennett signed. File passports moved past the old pending decision. Both One screen runs reached Coop’s Asia and South America line, kept it on reload and required no spare signature.
- Separately ran `advanceThroughMonth` from `january-play` until February. Both January results were Failing. At 1728 this lobby opened February attempt 1. Start February reached Coop in Debug and One screen. Continue in One screen led to sealed L.

## Current first attempt

From the current `january-play` with two seats and seed 42, cloned the world and placed neutral teams 1–3 in Santiago, São Paulo and Karachi respectively. In a new session dispatched `acquire:jan-1`, `acquire:jan-2`, `file-report:60` and `continue` from options. Read both acquisitions from p2, the active seat. Exported upkeep with no invariant violations. This stages travel, team assembly, both acquisitions and debrief. The one-turn win explains the calendar below.

- In Table & Turns at both sizes, opened Review upgrades with all three points left, canceled, then chose Tracking Device → Dr. Carter → Place. Review upgrades → Finish upgrades reached February. Started February, opened L and 35, pressed the stickers and reached the African trial spread.
- In One screen at both sizes, placed the same device before reviewing. The shop showed Sold out, one refundable receipt, two points remaining and the warning that finishing forfeits them. Review upgrades unfolded the confirmation and focused Cancel. Cancel retained the receipt. Reviewing again and pressing Finish upgrades reached February.
- Downloaded both One screen lobby backups, closed the profiles and imported each in a fresh profile. At 1728, Field files showed Operations 60 under Intelligence. Backups taken again after February setup began still held one live Tracking Device on the black passport and none in stock.
- Hosted the original budget at 1728. Claimed Agent 1 and approved the 1440 guest for Agent 2. The guest placed the same device. Only the guest opened Review upgrades. Both still showed 0 of 2. The guest pressed Vote to finish, saw 1 of 2 and the waiting message, then pressed Withdraw. Both returned to 0 of 2 with the receipt intact. The host voted first on the second pass. Guest review still showed 1 of 2. The guest’s vote took both to February attempt 1. The February lobby backup from the host had one purchase, one finish command per seat and one January result. It contained the device on the black passport and none in stock. These are backup checks. I did not use the device in play.

## What the table learned

The guest chose Start February. The host saw one Start and one Waiting until also choosing Start February. Coop mentioned trials without a rule link. The guest continued and opened L. The host pressed the sticker into the manual. Selecting “active team” opened the CIA teams explanation for the guest while the host stayed on the manual text. The host continued to 35 and opened it. The guest pressed the four references into place. Both reached the African trial spread after the reference reading. In One screen at both widths, Disrupt trials explained one action across matching teams.

Both people confirmed setup. With nine Threats left, the guest clicked crossed-out January and saw one Succeeding mission, one turn and funding 5 → 4. The host simultaneously inspected Disrupt the First Trial with Algiers, Johannesburg and Leopoldville at 0/1 each. The same January result appeared at both sizes after One screen restore.

The earlier saves exercise engine state only. Browser recording migrations, older shared signing and replay are outside this pass. The disclosure check follows the presented sequence and linked terms only. I did not search the manual or inspect the covered board before opening L. See the [separate budget checks](budget-check.md) for refunds, city targeting and contention.

Checked settled transitions and intermediate controls, including the Filed state on 35. No frame-by-frame or audible timing check. Stopped before drawing February Threats. The [separate February rehearsal](february-opening.md) covers trial resolution and retry.
