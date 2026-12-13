# Starting a turn and undoing a teammate’s Event

December 13, 2026 · B05, D05, E03, E09, E10 · integrated build `6adf5aa1`.

I ran the built UI and local signaling server with synthetic three-seat saves. I started in Table & Turns, then used Home → Continue → Import a backup for One screen and Host online. Agent 1 hosted, Agents 2 and 3 joined. I used incognito preview tabs with separate DEBUG_ID storage and repeated the handoff in three fresh Chrome contexts. Both laptop sizes, 1440×932 and 1728×1117, fit without document scroll. Tutorials were off and motion ran at 1×. All six root checks passed, including 263 tests.

## The incoming player

I used January Play, seed 42, with Agent 2 in Washington. For the opening check I restored the surveillance stack before the first turn log entry with four actions available. For the ordinary handoff I staged one Threat remaining with Paris on top. I counted accepted commands in the local recording and checked the prompt, introduction and focused element in the browser.

- Returning from the staging panel started Agent 2 once. The introduction showed Dr. Bennett, Washington, the hand count, occupation and cover. One BEGIN_TURN remained in the recording.
- In One screen at 1440, Agent 2 drew Paris. After placement, Agent 3’s introduction appeared over four actions at about 3 seconds and left at 4.7 seconds. Focus reached Drive or ferry. Reload reopened the same four actions without another introduction or command. The recording still contained just the draw by Agent 2 and one start by Agent 3.
- In the room, Agent 2 at 1440 drew Paris. Agent 3 at 1728 briefly saw Starting turn, then Your turn. I counted one outgoing BEGIN_TURN on Agent 3’s data channel and one accepted start in the host recording. Preview tabs could pause between observations, so I sampled each separately. These timings cannot establish synchronization across tabs.
- In Chrome, after the manual retry below, Agent 2 ended actions, confirmed, drew both Player cards, then drew Paris and Saigon separately. All three screens showed the same incoming operative. Only Agent 3 saw Your turn. The host recorded one BEGIN_TURN by Agent 3 after the two Threat draws.

**Keyboard friction.** In both joined handoffs the incoming guest’s focus stayed on the document body through the introduction and after it cleared. In Chrome, Tab then reached Washington on the map. The outgoing guest had focus on Turn 2. The incoming guest could use the same landing on Drive or ferry that One screen provided.

## A teammate protects the active seat

I moved Agent 2 to Atlanta with one surveillance and no safehouse. I put A Holdover from the War and Forecast in Agent 1’s hand from the Player deck. I kept the same opening stack. In Table & Turns I used the Agent 1 and Agent 2 views, then repeated the exchange with the host at 1728 and active guest at 1440.

1. Check surveillance stayed up with one cover at risk. Agent 1 selected A Holdover from the War, Atlanta and Play Event. The hand fell from five to four. The safehouse removed the risk. Agent 2 had Undo and Begin turn together for over seven seconds. The host recording contained only PLAY and still waited at surveillance.
2. I reloaded the host. Agent 2 kept both choices and Agent 3 waited. Agent 2 clicked Undo. The host recording showed PLAY by Agent 1 and UNDO by Agent 2. The Event returned to Agent 1’s five-card hand, the safehouse was gone and focus returned to Check surveillance. In the isolated rehearsal I also pressed that button. Focus went to Scratch cover mark 1. Selecting and confirming revealed Clear. Continuing left nine cover.
3. In the room Agent 1 placed the safehouse again, then played Forecast. The six-card look opened on Paris. Agent 2 lost Undo while Agent 1 held the order. Confirming the unchanged order led to the automatic start below. Neither reversal nor a second start appeared in the recording.

## A slow response

I delayed the active guest’s outgoing BEGIN_TURN before transport. This simulated a slow request, with no change to the host or animation clock. After Forecast I held it for 3.6 seconds. Starting turn gave way to Begin turn after about 1.5 seconds. I left it alone. The single send reached the host and the introduction replaced the fallback with four actions.

In fresh Chrome contexts I held the first automatic send indefinitely on the zero-loss January opening. Agent 2 at 1728 clicked Begin turn once. The second send started play and focus reached Drive or ferry. I then released the original send. The host at 1440 recorded only one start and Agent 2 kept four actions. The guest nevertheless saw “The table has moved on. Choose again.” with Dismiss. This warning asks the player to repeat a choice that already succeeded. I did not delay a host acknowledgment after acceptance.

## What the last Threat leaves behind

- **January Incident.** I gave Paris three agents from supply. In Table & Turns and One screen the fourth agent triggered the Paris Incident. Lagos supplied Sleeper Cells Activate, which affected no cities. The Incident marker and bottom card resolved before Agent 3’s introduction. One screen at 1728 showed it at about 6.8 seconds. One draw and one automatic start were recorded.
- **March outbreak.** In March MEDUSA, seed 42, I moved the Algiers Infection from discard to the top, gave Algiers three cubes from supply and left one draw. In the first preview run I observed Turn 1 after the banner while the saved position already said Turn 2. Reload opened Agent 2’s Outbreak in Algiers with Continue. With continuous frame sampling in both Table & Turns and One screen the draw reached that same focused button in about five seconds without reloading. No automatic start bypassed it. Continue introduced Agent 2 and focused Drive or ferry in One screen. I could not reproduce a persistent stall during continuous observation.

## Pending decisions

- **Hand limit.** I filled Agent 2’s January hand to seven with City cards from the back of the deck, then drew Kiev and São Paulo. List discards → Toronto → Confirm left eight cards and focus on List discards. Undo restored nine. One screen also retained the eight-card choice and Undo across reload. In Table & Turns I discarded Toronto again, then Kiev. Reaching seven advanced to the Threat deck, focused the draw and cleared Undo at the phase change.
- **Border Security.** I used the later `lab-kit-occupations-events` scenario solely for the full checkpoint supply. Agent 1 played Border Security and moved London–Paris to Washington–Atlanta. Done passed the choice to Agent 2. Three successive Undos in Table & Turns returned the decision to Agent 1 with one placement, restored zero placements, then returned to actions with no Undo left. In One screen I reloaded after the move, undid it and chose Washington–Atlanta again. London–Paris was available as the source again.

## Follow-up after independent review

Neon XHigh found no factual errors in the first pass and flagged missing joined decisions, shared consequences, solo surveillance and viewport attribution. I returned to the same build in Chrome and used fresh rooms for those checks. The lead retains the checklist decisions. The keyboard and stale-command findings remain open.

| Setting | 1440×932 | 1728×1117 |
| --- | --- | --- |
| Table & Turns | Opening and Atlanta through selecting the scratch | Scratch confirmation onward, Incident, outbreak, hand limit, Border Security |
| One screen | Ordinary handoff, Atlanta and Forecast | Incident, outbreak, hand limit, Border Security |
| Preview room | Agent 2 | Agents 1 and 3 |
| Chrome rooms including the retry | Agent 1 | Agents 2 and 3 |

**Last Threat in a room.** Agent 2 drew Paris. On Agent 3’s screen I sampled the Incident at three seconds, the Lagos bottom card at five and six, then Your turn at seven and eight. All three settled on four actions. The host recorded one draw by Agent 2 and one start by Agent 3. In March, Agent 1 drew the Algiers Infection. After seven seconds all three showed Turn 2 and Outbreak in Algiers. The record held just the draw. Only Agent 2 could Continue, with focus initially on the body. Pressing Continue brought up the introduction on all three screens, focused Drive or ferry for Agent 2 and recorded one start. I saw no lingering Turn 1 in Chrome.

**Atlanta on One screen.** I focused Agent 1’s Holdover and pressed Enter, chose Atlanta and played it. Begin turn held focus alongside Undo. Undo restored the risk. I checked surveillance, selected and confirmed the scratch, then continued past Clear. Agent 2’s introduction appeared with four actions. Focus landed on End actions and stayed there after the portrait left. The recording showed Agent 1’s play, Agent 2’s reversal and Agent 2’s start. On a fresh copy I followed Holdover with Forecast. Undo disappeared during the six-card look. Confirm order produced one automatic start for Agent 2.

**Atlanta in a room.** Agent 2 pressed Check surveillance. The other screens said Waiting for Agent 2 to scratch. Agent 2 selected and confirmed the mark. All three saw Clear, with Continue enabled only for Agent 1. After Agent 1 continued, all three saw Agent 2’s introduction. Agent 2 had four actions and focus on End actions through and after the introduction. The host recorded a single start with one clear mark from surveillance in Atlanta.

**A teammate’s overflow.** In January Play, seed 42, I put Agents 1 and 2 in Toronto and filled Agent 1’s hand to seven from the back of the deck. Agent 2 used Share intel → Give to Agent 1 → Spend 1 action. Only Agent 2 had Undo while Agent 1 chose from eight cards. Agent 1 discarded Osaka and confirmed. Agent 2 undid the discard. Agent 1 reopened List discards and Osaka was available again. With that list open Agent 2 undid the transfer. The list closed, Agent 1 had seven cards and all screens showed four actions. The host recorded both reversals by Agent 2.

**A teammate’s checkpoint.** Agent 1 played Border Security and passed without placing. Only Agent 1 had Undo. Agent 2 moved London–Paris to Washington–Atlanta, confirmed and opened Choose again. Agent 1 undid that move. The open list closed and Agent 2 retained the choice with zero placements. Agent 2 chose Washington–Atlanta again and could select London–Paris as the source.

I did not replay the earlier Threat-phase Airlift or Counter-Intelligence checks.
