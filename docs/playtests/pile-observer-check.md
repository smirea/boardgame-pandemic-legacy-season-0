# Watching the piles from Decks

December 13, 2026 · E10 E11 H06 B05–07 V04 · Full spoilers

On `ff4c9520` a seated peer opened Decks before Agent 2 pressed Intensify. At 73 ms East Berlin was moving. The Threat pile and menu still said 40. Field supplies said 49 and Player discard said 1 even though the Escalation was still face up. The pile reached 49 at 315 ms and the Escalation landed at 663 ms.

The [Decks inspection](../../apps/ui/src/lib/game/GameTable.svelte) now reads the same visible stock as the piles. This covers both deck totals, both discards, Game End and the separate face-up slot. Turns of supplies, draw probabilities, risk, Threat level and the permitted peek count come from the last settled engine view for the same viewer and seat. They update when board motion finishes. A folder or known-card button is disabled while its contents differ from what the inspection shows. No new control, animation, timer or access to the hidden order.

## Rehearsal

Built with Bun and served with `bun run start` on the worktree port. Used fresh Chrome contexts and synthetic three-seat milestones at seed 42. No earned save. For each of the three positions below I used full-view Table & Turns, One screen, a second browser in a local room and Replays. Each ran at 1440×932 and 1728×1117 with ordinary and reduced motion, 48 forward runs in all on `0864f07b`. The follow-up below adds the review cases.

- **August.** From `august-soviet` follow `advanceThroughMonth` to the first Intensify, 34 in the deck and 24 discarded. Move the first six discards to the bottom of the deck and set its single stratum to 40. Move the first four and last five remaining discards to Game End. This leaves nine Infections topped by East Berlin. Keep Agent 2's actual Escalation decision.
- **December.** From each of `december-cia` and `december-sabik` move the first Infection and first City out of Threat discard into Game End. In the original put Cairo above Algiers. In the sealed branch put Algiers above Manila. Stage Player deck exhausted with no objectives completed and the over stack. Continue as p1. Save the last reading of that transition with `saveCampaign`. These seeds supplied Algiers as the first Infection. Both starts and both outcomes passed `violations`, as did August.
- Record the one command per position with `createRecording` and `recordGameStep`. Import all three as pending replays on a fresh lobby. Save and leave, then open Replays. For August open Decks at 0/1 and Step forward. For December use End, Step back to 18/19, Step forward and open Decks as the warning clears.
- In Table and One screen press Enter on Intensify or Continue, then open Decks with Enter. In Host online claim Agent 2, join by room code, request Agent 1 and approve. On the peer use Escape to inspect the board during the December warning. Open Decks on the peer before the host advances.

## What landed

Sampled the flight ID, exposed pile names, Threat deck accessible count, menu, panel, focus, board canvas and document dimensions on animation frames. Across the forward runs there was one viewport-wide canvas, at most one moving card and zero document overflow on either axis. No unexpected face or known-card control appeared in the inspection. Times below are milliseconds from starting observation just before the host's keypress. Each pair gives 1440 first, then 1728.

| Peer observation | Ordinary | Reduced |
| --- | --- | --- |
| August, Threat reaches 49 | 347 / 317 | 42 / 48 |
| August, Player discard reaches 1 | 680 / 666 | 42 / 48 |
| Cairo lands, Algiers lifts | 1022 / 1030 | 299 / 296 |
| Algiers lands in reserve | 2088 / 2097 | 668 / 667 |
| Algiers returns first, Manila lifts | 1030 / 1032 | 298 / 287 |
| Manila lands on Threat discard | 2144 / 2204 | 674 / 662 |

In August the discard emptied on lift. The menu and open panel held 47/40 with Escalation faceup through the East Berlin flight. At 47/49 the Escalation lifted and its label cleared. Reduced motion resolved both by the first changed frame. In December Game End went 2 → 1 → 0 on departure. Threat discard went 24 → 25 on the city landing only. Both decks stayed at 57/39. Annual review followed the second landing once. Replay reached 19/19 with the same exposed cities. In replay the last flight ended at 2.12–2.16 s ordinarily and about 0.68 s reduced.

## Interruptions

- In Table at 1440 press Draw threat before Intensify finishes. The open panel followed 40 → 49 → 48, with Leopoldville lifting after the Escalation and reaching Threat discard at 1.76 s. On the unstaged August turn-three draw the panel showed 48 player cards while the first card traveled. First draw · Escalation appeared only on landing. Escape returned focus to Decks. Drawing New York left 47 cards, 23 turns and one face-up Escalation.
- Repeated all three replay advances at both sizes and motion settings with Step back during travel or just after the instant reduced August return. Each restored the original exposed piles and cleared the flight. During rewind I also saw outgoing inert pile buttons briefly overlap their replacements in the DOM. On August rewind Neon measured two campaign trees for 14 frames (262 ms) while the old inspection faded. The outgoing tree kept an inert pile set and frozen East Berlin flight. The replacement was interactive. This pre-existing replay teardown is outside the Decks change. A single board canvas does not establish whether both HTML layers painted. No persistent duplicate remained.
- At both sizes reloaded the peer about 120 ms after host input, in August under both motion settings and in December with original ordinary and sealed reduced. No flight replayed on rejoin. August reopened at 47/49 with one Player discard. December restored the final review at −690 or −700. On the last sealed rejoin Inspect board → Decks showed 25 Threat discards, Manila on top and Game End empty.

All six Bun checks passed, including 219 tests. These checks used local rooms and synthetic recordings. They do not measure remote latency, every Forecast permutation or a full campaign.

## Review follow-up

Neon reproduced two additional early disclosures on `0864f07b`. The odds gave away the next Escalation and the folder links opened the post-command pile. Sampled the full Field supplies text and button availability on animation frames after the correction.

- Use the same August milestone and stop before drawing on turn three. The natural first card is Escalation. In Table its odds stayed at 33% during the lift. On a copy swap the first two deck entries to put New York first. Draw each separately. On the 1440 ordinary peer New York left the slot at 71 ms, with 48 cards, 24 turns and 20% Escalation odds. At 361 ms the deck dropped to 47 as Escalation lifted. Only at 1426 ms did the panel show Escalation faceup, 23 turns and 0%. The replay of those two commands changed at 1362 ms.
- For a known pair, retain all 24 discards before the first Intensify and split the 34 cards into strata of 1, 1 and 32. On the 1440 ordinary peer the two known cards stayed counted but unavailable during the shuffle. The count cleared and four 8% risk rows appeared when the sequence settled at 682 ms. Player discard was unavailable at zero during the return. Clicking then left the inspection open. After landing the enabled button opened Field files with Escalation, 1 / 1.
- On the original December peer both Threat discard and Game End were unavailable during Cairo. Once Cairo landed, both matched their folders and reopened even while Algiers traveled. On the sealed branch Game End became available at zero when Manila lifted. Threat discard stayed unavailable at 24 until Manila landed. The unaffected Player discard remained available. The guard covers links from Decks. It does not change an independently opened Field files window.

Repeated the New York then Escalation draw in Table, One screen, seated peer and Replay at both sizes and speeds. On rapid consecutive draws at 1440 the odds held at the original 33% through both flights and changed to 0% at 2169 ms. Also repeated both December orders and the 40 → 49 shuffle in Table, One screen and Replay at both sizes and speeds. On peers repeated original ordinary and sealed reduced at both sizes, plus the 34 → 58 known pair at 1440 ordinary. No document overflow. All six checks passed again with 219 tests.

## Integrated check

The lead advanced a private copy of August attempt one to its intensify step with 40 Threat cards and 9 discards. The 1440 Table menu held 22/40 through lift. The open folder showed 20 in Player discard and its link was disabled. After landing the menu showed 22/49 and the link enabled on 21. Reduced motion at 1728 settled at the same counts.

In One screen I used both three-seat December positions above with seed 42 at both widths. At 1728 the open panel had one Game End card left and 24 in Threat discard during each return. Both links were disabled. The original branch ended on Cairo and the sealed branch on Manila at both sizes. Reduced motion at 1440 kept the same order. No document overflow. The earlier Step back observation about brief overlapping inert controls is separate from the counts.

## Passing the turn with a folder open

After `47a1aa49` I used a copy of the 40/9 August Intensify with one Escalation still faceup. I set One Quiet Night and split the first two Threat cards into known singletons, Lima Infection and Havana. These are controlled changes. The resulting command passed recording verification. Kit’s Intensify went directly to Morgan’s surveillance step. Threats went to 49, Player discard to 21 and the team’s two known cards disappeared under the shuffled pile.

In the old Replay, pressing Step forward at 1440 removed “Inspect 2 known threats” on departure. In Field files at 1728 the index grew to 21 at 182 ms, with the Escalation arriving at 758 ms. On the integrated build the same 1728 index held 20 until the card landed at 779 ms. At 1440 the two known threats remained listed through the shuffle and disappeared at 755 ms on landing. Stepping again with Known threats already open kept the spread through landing and closed it back to the transport. The reduced-motion pass at 1728 settled the entire shuffle and discard on the same sampled frame. Both debug tables gave the same order at normal speed after Intensify → Decks.

In a private room the guest pressed Intensify. The host at 1728 kept Player discard open. Its index stayed at 20 until landing, then showed Kiev selected at 2 of 21 under Escalation. The unseated observer at 1440 saw 20 then 21 and never had a link to inspect the two cards. The guest’s attempted mid-flight click on the changing Decks label missed. The settled status showed 22/49 and the next player’s surveillance. No document scrolling.

In two additional saved December finishes with Lagos Infection below a Threat, I opened Inspect board → Field files → Game end area on the final reading, position 18/19. The 1440 original version removed Cairo at 155 ms and the 1728 sealed version removed Manila at 159 ms. Each left just Lagos until its own departure at 1122 / 1131 ms. “Nothing filed” then held through landing around 2.2 s. The game was still intact on stepping back.
