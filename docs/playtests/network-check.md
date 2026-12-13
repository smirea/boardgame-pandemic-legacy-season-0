# Shared rooms and recovery · D02 D04 D05 B09–10 V04

**Lead and reviewers only.** December 12, 2026, built revision `6b8d329`. The same three people recovered four operatives, a reading and the first turn. **A guest who presses Continue while disconnected can lose the ability to advance that line after reconnecting.**

## Two findings for the lead

1. **Continue stays disabled after the connection returns.** Start a two-person Prologue. At 00-01, navigate the host tab from `/#table` to `/` without leaving through the menu. Wait for the guest to see “Nobody is hosting room …” and “reconnecting”. Continue is still enabled. Press it, then restore the host in the same tab by navigating to `/#table` and reloading. The guest still sees the same line. The menu says connected, a new chat message arrives, yet Continue remains disabled even after closing the menu. At 1728×1117, reloading the guest enabled Continue and pressing it advanced both screens. At 1440×932 on 00-02, a disconnect and return without the press left Continue enabled. Repeating with the press disabled it again. The host could advance and the guest could then draw. No skipped card. [StoryScene](../../apps/ui/src/lib/story/StoryScene.svelte#L48) marks the line submitted before [advance](../../apps/ui/src/lib/session/session.svelte.ts#L462) drops the offline input. [Briefing](../../apps/ui/src/lib/campaign/Briefing.svelte#L28) still supplies the callback for that seated guest.
2. **A missing room gives no explanation on first join.** Entered the unused code `NOPE` from Join a table at 1440×932. Samples over 56 seconds showed only “Connecting to NOPE…” and Return home. That button worked, and the same tab joined a listed room. The [opening screen](../../apps/ui/src/lib/campaign/Station.svelte#L152) omits the nonfatal notice visible on a previously connected table. The sample establishes neither a final timeout nor permanent failure.

## How the clients ran

Used Bun 1.4.5, `bun run build`, then `env-manager run -- bun run start` in development. The built poster and WebRTC clients used this worktree’s loopback port 26241 and its [development relay](../../apps/server/src/index.ts) at `/signal`. The [BrowserHarness](../../scripts/interaction-harness.ts) drove disposable Chrome profiles using exposed controls, pointer gestures, keys and the browser file picker. No injected game state or packets. Ada and Cam normally had 1728×1117, Ben and Dee 1440×932. The four live profiles had distinct stored player IDs. The replacement tab shared Ben’s. Checked document dimensions matched both viewports and sampled controls were reachable without document scroll. Chrome audio output was muted. Ada also muted the in-game mixer while Ben retained sound controls.

## Seating, invitations and consent

| Exercise | Observed result |
| --- | --- |
| One screen | Started two-, three- and four-seat Prologues. Renamed Dee and Ed, swapped green and black by choosing green for Dee and added the other two players. In the four-seat game, completed five cards, nine opening Threats and the deal. Ended Player 3’s actions. Reload after drawing Rome kept first draw Rome, 48 in the deck and Draw second card. After the second draw and both Threats, Player 4 began turn two with Madrid, Bangkok and four actions. |
| Separate people | Started independent two-, three- and four-person rooms. A lowercase direct code worked. In the three-person room Cam and Dee voted. Ada’s browser closed, the seat became Away and the vote waited. Her return with the same profile removed Cam’s pending cover request, preserved the two Start votes and allowed her to agree. In the four-person room, three checkmarks waited for Cam. Ben drew, Dee continued, Ada drew and Cam advanced for everyone. |
| Protected room | Copy invitation changed to Link copied. Entered the room via its listing and separately via `/?join=<code>`. A wrong password exposed no table. Try this room again retained the code and Ben’s name. Entering the correct password worked. Ben left a seat, saw Take seat and reclaimed it. Ada chose January while Ben chose Start. Both distinct labels stayed visible and each withdrew. |
| Four operatives, three people | Ben added and named Fox. Ada assigned Fox the pink passport, moving Cam to white. Ben could edit his two names. Only the host had passport buttons. With Cam away, Ben declined Ada’s cover request, then approved the next. The two Start votes cleared. On Cam’s return, Ben approved, withdrew and approved returning the seat. Ada’s final approval raced Ben’s Agree on the old Start proposal. Ben saw “The table has moved on. Choose again.” All three showed Waiting. |
| Replacement and observer | A second tab in Ben’s profile joined the protected room. It retained Ben and Fox. The first tab said “This player joined the room from another tab” and offered retry or home. Three fresh votes started play. The late observer had Waiting for draw, no Continue and disabled setup and deal controls. Concurrent draws by Cam and Ben revealed 00-01 once. |
| Live handover | Ben left on turn one. The table showed two away. Dee requested Ben’s seat as an observer. Ada and Cam approved. Ben rejoined controlling Fox while Dee still held Ben. Dee drove to Toronto, spending one action. Ben requested his seat back. His own assent plus Ada and Cam still waited on Dee. After Dee approved, Ben had enabled orders and three actions, Dee had disabled orders and the log had one drive. |

## What survived

- **Host close and import.** Save now at 00-01 reported “Saved to this browser”. Ben advanced and Ada drew 00-02. Closed Ada’s browser without saving again. Peers stayed on that reading, lost chat and could leave through the menu. Reopening the profile kept Ada’s ID. Continue → Host online issued a new code. Ben and Cam left the old room and joined the new listing at 00-02 with Fox still assigned to Ben. Downloaded that backup. A truncated 250-byte copy produced a JSON error. Importing the complete file and hosting it separately returned the same reading to all three. Cam advanced while Ada had the menu open. Closing it showed the first objective.
- **Commitments and history.** Reloaded the host at Briefing complete with Ben and Cam ready. The same room reconnected automatically at that step with all three Waiting. Votes had to be recast. Three votes opened setup with nine Threats left. Compared the original download with the imported game after Toronto. The recording ID changed, the serialized first step matched, and the 13 steps comprised one start, nine opening flips, one Event confirmation, one turn start and one drive. Two objectives, nine Threat discards, 49 player cards left, two per hand. The original remained separately downloadable at reading index 3 with one start. Ben and Cam had no saved campaigns after leaving.
- **Table talk.** Ben’s pointer at (680, 435) projected near (816, 521) on Ada’s larger screen with Ben’s name. Ada used G, Right, Enter and Ben received the labeled ping. Ben and Ada drew crossing lines. On the observer’s screen Erase mine split Ben’s 122-pixel path into two 41-pixel pieces while Ada’s stayed 122. Undo restored both whole. Peer and host reloads recovered both marks. Importing the turn backup on Dee’s browser kept the three-action turn without ink. Ben and Ada exchanged “Trace the route” and “Mark here” once each. Reloaded clients had empty chat while Ben’s still-open tab retained both messages.
- **Version boundary.** Built archived UI and game sources from `3700f36` (protocol v2) with the same installed dependencies and current static assets. Its private Vite preview on 26240 proxied signaling to 26241. Tried a v2 guest against the protected v3 host and a v3 guest against a listed v2 host. Both guests saw the different-version warning with Reload game and Return home. Reloading the v3 guest against the unchanged old host repeated the warning. Imported the old host’s one-seat lobby backup on the current build, added a player and reached 00-01.

All six root checks passed. Ran `bun run lint:ci`, `bun run lint:design`, `bun run lint:arch`, `bun run typecheck`, `bun run test` (154 passed) and `bun run build` (large chunk warning). This covers local signaling and sampled interactions. Storage denial, production routing, WAN conditions, deep historical migrations, audio quality and exhaustive disclosure, accessibility and performance checks remain outside this run. See the [contract audit](contracts-check.md) for the projection and storage boundaries.

## Integrated recheck on December 12

The original failures above were reproducible. One guest submitted a story step after the host left and lost the ability to continue the same reading on reconnect. Joining a code with no host looked like an ordinary connection attempt.

The built client now explains when no one is hosting and keeps listening. At 1440×932 and 1728×1117, the message outlasted a transient toast. Return home worked. In a separate three-profile run both guests joined before the host returned and recovered the Prologue reading without a reload. I interrupted the host on two readings, clicked where the guest's advance button had been, and restored the host. Both guests could continue the same line after receiving fresh state. Simultaneous presses advanced a single step.

At Briefing complete I restarted the host with two votes cast. Withdraw disappeared offline. The same step returned with all three people waiting. After two new votes a withdrawal left one ready. Recasting and then adding the host's vote delivered all three browsers to Setup with nine Threat cards left. Both sizes fit with zero document overflow. This used the built client and real local signaling and WebRTC. Public deployment and adverse wide-area conditions remain outside the rehearsal.

## Handover during a shared reading

I reopened the May booklet in an isolated three-person WebRTC room. Nina left, Martin pressed Turn page and I held his outgoing advance on the data channel. Clare asked to cover Nina and Martin approved. That changed the host revision on page one. Releasing the old message correctly left the room on page one, but the original guest could no longer press Turn page. After tying the pending click to the revision that issued it, the same sequence enabled Martin’s button. His next click moved both clients to page two exactly once. I repeated this with the guest at each laptop size and the host at the other. Both windows stayed within the viewport.

I also opened an absent room and disabled network access in the waiting browser. The status changed to Offline and kept Return home available. After restoring connectivity the room displayed the last unsuccessful host check. Two hosts renamed their seats, saved and left. In each tab both Join and Host then suggested the changed name.

I exercised a January report vote with the guest at 1440×932. During a host disconnect the last choice stayed visible, both reports were locked, and the instruction to withdraw disappeared. When the host reopened the campaign, both voters returned to Waiting. Martin submitted a new vote and withdrew it.

In a four-seat game on one screen I reproduced two Player 4 labels after removing Player 2 and adding a new person. With the fix the replacement took the open name Player 2. After I gave a different seat the name “player 2”, the new seat took Player 3. Both sizes kept all four identities distinct without document scroll. The one-seat January decision belongs to D03.

On the result sheet at 1728×1117 the guest's Begin debrief button was enabled while connected, disabled during host loss and enabled again when the same room came back. Local signaling covered these cases. This did not exercise a production relay or a host takeover.

## Host confirmation of names

With the integrated fixes after `11fdfe1`, I hosted a January lobby and opened a second browser as Martin. Before the fix, leaving the host and editing the disconnected guest's name saved the refused name in the browser. After the fix, typed a new name without submitting it, interrupted the host, then reopened it. The guest field reverted to Martin while disabled, local storage stayed Martin and the field became editable again. Submitted Accepted after reconnecting and saw the new name on the host's passport controls and in guest storage. Changed it back. Repeated with the laptop sizes reversed, 1440×932 and 1728×1117. Neither document overflowed.

## June exchange during Begin turn

Copied the June table before turn 14 into an isolated three-browser room. Proposed Encoded Messages from Martin’s hand while Clare had the Begin turn button. Before the fix, starting the turn removed both Agree and Withdraw without moving either card. With the fix, the proposal remained, and the third player could see the proposed cards without getting a vote.

- Host at 1728×1117, guests at 1440×932. Clare agreed after starting the turn. All three clients showed Buenos Aires in Clare’s hand and Riyadh in Martin’s, with the Event spent once.
- Host at 1440×932, guests at 1728×1117. Clare declined after starting. All hands stayed as dealt, Martin kept the Event and saw who declined. No document overflow.

The host rechecks the swap against the current holder and rules after Begin turn or an ordinary action without a presentation. It still issues a new revision. A different holder, missing card, seat handover, turn boundary or shared reveal needs fresh consent. The agreement test covers a counterproposal, a missing card and a transferred Event.

## Production room recheck

After `7d805e2`, the Bun server in production mode returned the poster HTML with status 200 for WebSocket upgrades to both `/signal` and `/signal/`. The client requests that route in every build. Enabled the same signaling handler in both server modes. A watcher on each path received a room list and ordinary requests with `?role=watch` received 426. The status route still returned `ok`.

I ran `bun run start` with the production setting and then served the compiled `apps/server/dist/index.js` on loopback. Clare hosted a staged January on a 1728×1117 laptop. Martin and Nina joined from independent 1440×932 browser profiles. Martin drove to Atlanta. All three showed one move, then Undo restored four actions everywhere. On a signaling restart Clare saw “Table connected · Restoring invites”. The table stayed open. The listing came back, the host reloaded and Martin drove to New York. All three showed the one move and three actions left.

Nina’s pointer at (680, 435) landed at (816, 521) for Clare. Both guests saw Clare’s G → Right → Enter ping. Two simultaneous chat messages arrived once each in every browser. Nina and Clare drew crossing lines. On Martin’s screen Erase mine cut Nina’s 210-pixel mark into two 89-pixel segments while Clare’s 207-pixel line stayed intact. Undo restored the full line. The host and a guest each reloaded and recovered both lines and the same three-action turn. No document scroll. Both guests left and the host saved and left.

This exercises separate WebRTC peers and the built production handler on one machine. It does not establish public routing, cross-network reachability or TURN service. All six project checks passed with 171 tests.

## Shared signaling in production

On December 12 I repeated the January room on the production Bun build with the published game-networking 0.6.0. The identical room rules run on its Cloudflare and Bun adapters. The package passed its four checks and both real-browser runs of `./scripts/netcheck.ts`, 26 checks apiece. A live socket capture exposed a separate handover bug. Replacing a listed host first broadcast an empty host and published the same listing removal twice. After `0642f5d`, replacement by the same ID and takeover by a different ID both sent one successor directly, one listing update and one close to the old host. An actual departure still sent a null host.

- Opened the compiled production server with Clare hosting at 1728×1117, Martin and Nina at 1440×932. Both `/signal` and `/signal/` accepted watch sockets and rejected ordinary fetches with 426. I drove to Atlanta, undid the drive and reloaded Martin. All three agreed on four remaining actions.
- Left the relay up and took only the host page away. Both peers reported no host and kept retrying. A drive attempted while offline left the four actions intact. Reopening the host restored all three players. A second tab for Nina replaced the original and displayed the reason there. Rejoining from the original worked. Duplicating the host tab displaced the first host, which offered a backup. Closing the replacement and reloading the original restored the room.
- I compiled the older protocol 6 client from `379ccd1`, using the corresponding archive records, against this production relay. Both an old guest at a protocol 7 host and a new guest at an old host received the version warning, Reload game and Return home. Neither opened the incompatible board.
- With boardgame-engine 0.4.4 installed I repeated the three-player move, Undo and guest reload with the laptop sizes reversed. The same chat line appeared on all three screens. I drew a line, erased it, undid the erasure and pinged. All three showed the recovered mark and ping. No document scroll at either size.

These were independent WebRTC clients on a single machine. The other Mac was unreachable during this run. No public deployment, TURN service or wide-area connection was exercised. The built host still serves its own relay and supplies an empty ICE server list.

## July consent and interruptions

Three connected clients on the local production relay, using isolated copies. Reversed laptop sizes at 1440×932 and 1728×1117. No document overflow. The original campaign stayed on the July result.

- A request to take Khartoum raised the offered card in its holder’s hand. Only the person being asked saw the gold request and its Agree and Decline buttons. After Martin withdrew, both the focused Agree and Withdraw returned to the turn heading. Declining kept the original hand. Agreeing on a fresh request moved the card once. Martin spent the card on a safehouse and assembled the Neutral team.
- Nina picked Neutral 1 in Khartoum and Madrid in Scramble Teams. Martin drew the first card. Before this change the choices vanished temporarily and focus went to the document. The held route now remained visible with the reason play was blocked. On drawing the second card the same team and destination returned, including keyboard focus. Repeated with only the team selected at the other size. Playing the Event updated the Madrid objective for everyone and moved the Event to discard.
- Offered Hanoi for Toronto through Encoded Messages. Clare agreed. Martin substituted Tokyo. Both other players had to agree to the new terms. Only then did the card leave Nina’s hand. All three clients showed Tokyo with Clare and Hanoi and Toronto with Martin.
- Both sizes kept a 361-character draft visibly unsent on Enter and labeled the closed chat button. Reopening and deleting one character allowed sending. A peer read the message. A peer withdrawing a July assessment while Agree had focus returned focus to the unanswered questionnaire. Withdrawing a finish vote in upgrades returned focus to Budget.


## Replay steps and interrupted choices

After `ef5aaa6`, exercised the rebuilt client at 1440×932 and 1728×1117 with isolated saves. In Renderer the first two Opening steps now flew Moscow and Khartoum across a busy board. Reconnect at the same index and seeking back both removed the flight immediately. Through Continue, Save and leave and Replays, the staged October recording showed its first draw in flight. Step back restored the starting hand immediately. Play went from 0/2 to 2/2 and the deck went from 60 to 58 cards at both sizes.

Three profiles shared the local Bun room. Martin ended actions. Nina kept Hanoi and Madrid selected for an Encoded Messages exchange with Clare through the first draw and proposed during the second. Before the change the board stopped moving on all three clients as soon as the ballot appeared. On the repeat all three boards stayed busy past the proposal and settled after the flight. Nina withdrew. Both parties returned to turn 13.

On a separate draw Nina had focused the untouched Neutral team in Khartoum for Scramble Teams. Clare had focused Play Event for One Quiet Night. Before the change both lost focus to the document body on the first card. Both now got “Finish revealing the pair first” and recovered their original controls after the second card. The unsent badge now uses dark ink (16, 29, 38) on saffron (247, 179, 69) at both sizes.

Clare proposed, Nina focused Agree and Clare withdrew. Both returned to Start Prologue in the lobby, Begin debrief at the June result, File four passports after Soviet signing and The briefcase heading after Set aside. None of those proposals advanced the game. Sampled pages had no document overflow. These are controlled interactions over loopback.

## Funding edits after a vote

On the integrated build after `035b13e`, used July with ten funded Events. Clare proposed Shuffle and deal. Nina focused Agree to deal and Clare stayed on Withdraw. Martin removed Airlift. Previously the funding panel unmounted, the board became busy briefly and both voters ended up at the document body. With the correction, the original deal control stayed mounted and the board stayed still. Both voters regained focus on the section named “Event funding · 9 of 10 funded” in the accessibility tree. Martin retained focus on Airlift. The vote cleared. Replaced Airlift and obtained three new votes. Each seat reached its own identity choice. Repeated with the two laptop sizes exchanged. No document overflow. This was a loopback rehearsal with focus and accessible names inspected, without spoken output.
