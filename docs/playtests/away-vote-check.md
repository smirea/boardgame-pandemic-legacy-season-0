# A submitted vote while away

B09–11, D04, H07, V04–05 · December 13 · base `28e280ee`. Full spoilers. Built UI and WebRTC signaling on this worktree’s private port 39241. All positions were synthetic. Used 1440×932 and 1728×1117 with no document overflow in the measured vote states.

## Rehearsal

Start two clients in **Debug → Campaign** in full view. Host a table, join it and have the guest start the Prologue. Navigate the guest off the table. The host saw “Eli · Away” over “✓ Start” at both sizes. Agree advanced to the Legacy draw.

For the other rooms use seed 42, export the listed milestones with `toSave`, then use **Continue → Import a backup → Host online**. Give each browser a separate storage namespace and the matching player ID. Use an unrelated ID to observe. Disconnect by navigating away and rejoin with the same ID and room code. All staged positions passed `violations`.

- **January postgame, two people.** Set funding to 9 and take CONTINUE before export, as in the [briefcase rehearsal](../../apps/ui/src/routes/debug/box/briefcase.ts). Agent 2 chose Blow up, confirmed destruction and disconnected. The host saw “Agent 2 · Away”, “✓ Blow up” and the button named “Agree with Agent 2 · Blow up”. Open could oppose it. The observer saw both choices without controls. The host withdrew and the returning guest could withdraw the original proposal. Disconnecting again left just Away, with no check or Agree. The host's Set aside alone could not advance.
- **Same room.** Agent 2 rejoined, proposed Blow up again and left. Tab reached Withdraw, then Agree. Rejoining and leaving again kept the same response node and focused Agree button. Enter opened the sealed pocket 24 prompt. In a three-person copy a reduced-motion Chrome client saw the same offer at 1440, agreed at 1728 and could withdraw. Covering the absent voter with the third person's approval left two Waiting.
- **December standoff, three people.** From Choose, two people confirmed “Try to stop Sabik by force” and “Try to talk Sabik down”. With the first proposer away, both choices fit in full at both sizes. Agent 3 could hit either Agree. The observer had neither. Cover seat and Approve cleared both proposals. The host held two seats with one vote. The returning owner could only observe until both connected voters approved Return to seat. This cleared Agent 3's new proposal too. After another explicit force proposal and disconnect, the two remaining people agreed separately. Only the last agreement opened the archive tape about returning Cooper.
- **Prologue play, three people.** Give Saigon to Agent 2. Decline left four actions. Agree on a fresh offer transferred one card and left three. Repeated with the first two controller IDs swapped before export so the giver could disconnect. The recipient saw the complete offer, Agent 1 · Away and ✓ Proposed at both sizes. Only the recipient could answer. Agent 3 and the observer saw the terms. Agree moved Saigon to Agent 2 and spent one action.
- **January postgame without advancing, two people.** Enter on Begin debrief, then disconnect. The host saw ✓ Debrief alongside the away name at both sizes. Agree started the reading.

## Finish upgrades

In **Debug → Table & turns → January — Spend Budget**, Finish upgrades focused Review. Escape and activating Review returned to Finish upgrades. Tab from Review and Enter confirmed the solo transition to January attempt two.

In a four-person `january-upkeep` room, repeat Finish upgrades → Tab from Review → Enter on Confirm finish. Before the change Pink at 1440 and White at 1728 briefly focused Finish upgrades and then lost focus to the body when ✓ Finish arrived. Both now reach Withdraw on acknowledgement. Enter returns to Finish upgrades. The host focused “You agreed. Waiting for the other players.” and Tab reached Withdraw. Escape from Review cast no vote. With Pink away after voting, 3 of 4 still required Green's own confirmation. There was no shortcut Agree. A separate reduced-motion guest confirmed at 1440 and withdrew at 1728 with the same focus destinations. The observer saw ✓ Finish with no vote controls.

**Separate handoff.** After the final confirmation replaces Budget with the retry lobby, the host focused Replay January. Green and White ended on the document body, as did solo Debug. Reported this screen change to the lead. The pending ballot and its withdrawal were verified while Budget remained open. No screen reader audio or internet latency measurements.

## Review follow-up

Neon found that Chromium omitted the paragraph's atomic flag when only the whole strip was live. The paragraph now stays mounted and owns both attributes. On the rebuilt four-person table, Chrome's accessibility tree showed `live=polite` and `atomic=true` on all four voter paragraphs. The same node for Agent 4 went from Waiting to ✓ Finish, then “Agent 4 · Away” with ✓ Finish and back to “Agent 4” with ✓ Finish. In Debug at both sizes a guest leaving after Start kept the same response span. Agree reached the Legacy draw.

Neon also found that Withdraw lost focus with a passport open over the inert ledger. In Table & turns, preview Crime Boss on Dr. Carter and select London. The preview name omitted the city until selection. In the four-person room both host (1440) and guest (1728) voted Finish, opened this draft and turned to Regions. Tab from Next page through Upgrades to Withdraw and press Enter. Focus returned to the named preview group with a visible outline. Regions stayed open. The next Tab reached Wardrobe for the owner and Previous page for the teammate. Back on Identity both still showed London, Place · 2 and four available points. Withdrawing one vote kept the other votes, including an away person's ✓ Finish.

The host placed the upgrade, spending two points and clearing the remaining vote. Both voted Finish again, opened the receipt and withdrew. The named receipt kept focus and Escape returned to its original button. A reduced-motion client also withdrew into the same receipt at 1728. No new tab stop or input binding.

## Motion and input

Zero new input bindings, controls, cues or anchors. The existing response and portrait stay in the voter's slot. Casting raises the portrait and shows the checked choice. Withdrawal lowers it. Presence changes update the same paragraph in place without replaying a cast. The polite live region groups each name, presence and choice as an atomic response. Reconnection keeps the current projection. A change of controller clears pending marks. Budget uses the same vote focus handler for Finish, Review, Confirm and the waiting line. No new animation or timer.

All six repository checks passed, including 196 tests.

## From a shared vote to the next lobby

After integrating `cd7b6427`, in a private two-seat January-upkeep room, the first voter could reach Withdraw by keyboard. The last guest to confirm landed on the document body. In this run solo Debug already reached Replay January. I extended the existing briefing focus handoff to the lobby and marked the submitted start button as disabled until withdrawal or a change of proposal.

- In the rebuilt client with a 1440×932 and a 1728×1117 window, exchanged window sizes and repeated with each size as guest. After Finish upgrades, Tab and Enter on Confirm finish, the guest landed on Withdraw. The host's last confirmation moved both seats to Replay January. Enter there submitted once, replaced the arrow with a check, disabled the button and focused Withdraw. Enter withdrew and returned to Replay January. On the 1728 guest I voted again and left. The 1440 host saw Martin · Away, ✓ Start and Agree. Agree moved to Set up the board.
- In a fresh three-person Prologue room I chose Skip training on two seats. Focus moved to Stay here. Enter restored Skip training, then Enter followed by Tab reached Begin January. Both proposals received a disabled check and focused Withdraw. Withdrawal let the guest cancel on Stay here and return to Skip training. Both sizes had zero document scroll.
- At both sizes in Table & Turns, used the [three-seat lobby setup](solo-receipt-check.md) with the first viewer's old Chamonix receipt. Finish, remove Lin, replay January, set up, inspect Rue, then open Wardrobe. Chamonix was read and Admiralty was New. Both Lin and the solo viewer retained their own copy of the original receipt.
- Repeated the [host reload](shared-burn-check.md) at each size using the Tokyo case in [Incident order](incident-order.md). The guest armed mark 1, intercepted that button's removal blur and waited for the host to reload. Focus returned to Scratch cover mark 1, Enter reached Confirm scratch, and a second Enter yielded Clear once. No document scroll in the sampled views.

The lobby and voter keep their existing motion positions. The change adds no input bindings. The wider network and spoken output were outside this pass.

## Integrated check after `f7d33066`

In a three-person Prologue lobby, open Skip training and vote for January. Then switch to starting training, or agree with someone proposing training while the confirmation is open. The original client could reopen the January prompt over its own changed vote. Tested in shared play with a 1440×932 guest and 1728×1117 host. Changing the vote now leaves the checked, disabled Start button visible with focus on Withdraw. Withdrawing returns to the Start control. A revision or a change to one's own vote dismisses the old question.
