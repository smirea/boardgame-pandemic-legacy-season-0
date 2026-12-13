# From training to January

M00, M01, B02, B09 and H05 on the build based on `39058317`. Used disposable Chrome contexts and worktree signaling. No Riviera data. At 1440×932 with ordinary motion and 1728×1117 with reduced motion, the document fit without scrolling.

For a synthetic timeout, clone the world from `createMilestoneScenario("prologue-play", { playerCount: 2, seed: 42 })`, call `endGameNow(world, "Player deck exhausted")`, set `world.stack = stackForPhase("over")` and export `toSave(world)`. Zero violations. This stages the result directly and skips deck consumption. Resume in Table & Turns first, then import from Continue in separate new contexts.

- Before the fix, the host voted with the second seat away. The strip showed Debrief and Withdraw. Begin debrief stayed enabled and focused even after another Enter.
- In Table & Turns and One screen, Enter took the result through 166, 150 and the report. Review leaving training opened the warning with Stay here focused. On One screen, Enter cancelled back to Review. Reopen, Tab and Enter on Leave training reached Start January. A fresh start kept Skip training beside Start Prologue.
- Host online at the larger size, request the first seat, then join at the smaller size and request the second. An observer saw a disabled button. Both host with an away seat and guest after approval got a disabled Voted to debrief and focus on Withdraw. Enter restored Begin debrief. Enter again restored Withdraw. The other person could still vote. Agreement led to 166 once.
- After the report, the guest opened Review leaving training. Both people still showed Waiting. Tab and Enter on Vote to leave training gave a disabled Voted to leave training and focused Withdraw. The host chose Replay Prologue. Guest withdrawal left the host’s vote intact. The host withdrew and voted to leave. Guest agreement focused Start January for both. Starting separately by agreement reached Coop and Create aliases.
- Reversed sizes in a second room. The guest voted, withdrew and lost the host. Begin debrief disabled when the guest reported retrying. In the completed One screen Replay at 1440, the result at 0/4 and both lobby choices at 4/4 were disabled.

The sheet and lobby controls change text in place on confirmed ballots. Existing vote-strip focus handles withdrawal. The warning replaces the two choices in the same footer and closes on cancellation, ballot change or revision. No new motion, input binding or engine request. This check covers confirmed votes, without simulated network delay.

## Keeping focus when Withdraw disappears

After review, added the report heading as the existing focus handler’s fallback. Repeated Table & Turns at both sizes and One screen at 1440. Begin debrief still received focus and Enter reached Continue. Joined as observers at both sizes and landed on the Prologue heading. With a seated guest at 1440 focused on Withdraw, closed that guest’s WebRTC connection in Chrome while the host stayed up. Focus moved to Prologue when Withdraw disappeared and stayed there through automatic reconnection. The confirmed debrief vote remained disabled. Tab passed the Incident count and reached Withdraw. Enter restored Begin debrief.
