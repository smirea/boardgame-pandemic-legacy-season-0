# Teaching the Prologue · December 13

M00, E02, B09, T01–02 on `0aa157e6`. Built with Bun and served with `bun run start` on the worktree port. Used fresh One screen and password-protected local campaigns in separate preview profiles. The two endings below are independent rehearsals. No earned campaign was opened.

At 1440×932 and 1728×1117, document dimensions matched the viewport at the sampled readings, setup, orders and results. Used ordinary motion at both sizes and set the loaded soundscape’s `prefersReduced` flag for the host at both sizes and the successful rehearsal at 1440. That flag covers story and campaign layout transitions only. The separate setup run below exercised reduced board cues. Preview kept its ordinary CSS media preference. Background previews pause frames. Let each seat finish its movement before comparing settled counts.

## First briefing and deal

- In Tutorials, compared Silent briefing, Prologue setup, January setup and First turn. Stepped through the nine-card diagram (three cities each at +3, +2, +1), agents, Incident, surveillance, teams and flights. Turning tutorials off removed the panel while Reveal threat remained available.
- With Coop · voice running, Forget tips let the first introduction appear again. At 8.8 seconds the clock showed Find a hidden target. On Replay line the notes progressed through Soviet agents, Teams, Read the map and Flying into Soviet cities. These were sampled in order, without measuring exact onset times. Giving the word teams focus in Tutorials recalled the five-card explanation.
- In One screen, 00-01 used a plain greeting and plain Agent Sabik. Europe brought up the hidden-target note. With no note open, Esc stepped aside and back. Selecting Soviet agents showed the hostile piece’s rules. Space advanced to Coop’s notes. In the follow-up run, Esc during 00-05 exposed both objectives behind the reading and Esc returned to Coop. 00-02’s directions were implicit. 00-03 and 00-04 appeared as objectives, with no extra lookup. Stopped and replayed the voice. Space left 00-05 at Briefing complete.
- Kept help on while drawing with Space. Washington, New York and Warsaw each got three. At four draws the Incident note was up, at five the eyes note explained temporary discards. Tokyo completed the last group. Reserve fell from 36 to 18 and Threat from 48 to 39. Dealt all five funded Events. Each hand had four cards before choosing. Returned Clinic Planner, took Hospital Administrator and gave Player 2 Research Assistant. Agent went first.
- Advanced Your turn → Acquire targets → Find a hidden target, then skipped. The sample sheet gave ten candidates and the three-Europe-card cost at a European safehouse. Sabik showed Novosibirsk, Soviet, 0/1. Neither inspection named the hidden answer. Drove to Atlanta, used Z, drove to New York and confirmed ending with three actions left. Space drew Escalation then Bombay. The Escalation note stayed up while advancing the marker.
- Reopened from Home → Continue → One screen at Draw bottom Threat. Slot 2/6, New York, five cards and both draws remained. Pyongyang got three, Intensify returned ten cards, Los Angeles and Tokyo each got one. Player 2 began Turn 2 with four actions and the Research Assistant hand.

## Reduced board cues and direct entry

In another fresh One screen campaign, made the preview tab’s JavaScript `matchMedia("(prefers-reduced-motion: reduce)")` return a matching query before opening the lobby. The shared motion helper reads this query on each check. Kept the browser’s native CSS settings unchanged. The query counter continued rising through the draws at both widths.

- At 1440×932 the map came first. São Paulo brought up the three draw groups, Johannesburg the Soviet agents note, Pyongyang the Incident note. It remained through Kiev.
- Changed to 1728×1117. Cairo and East Berlin showed surveillance, Peking teams and Algiers commercial flight costs. Osaka cleared the tour as Event funding appeared. After dealing and choosing both occupations, Open box showed All seals intact and the three dossier covers. Esc closed it.
- In a separate fresh lobby, Skip training → Begin January → Start January reached Coop’s alias introduction and Create aliases directly.

## Two people

Fern hosted with help on. Ash joined with help off. Ash voted Start and withdrew. Both returned to Waiting. Fern voted and Ash agreed. The guest had plain words while the host had field notes. Ash advanced the first line, Fern the second. At 1 of 2 ready Fern could withdraw and Ash saw Waiting on you. Both entered setup when Ash agreed. Fern proposed all five Events. Ash saw Agree to deal. Ash took and returned Clinic Planner, then took Research Assistant and saw Waiting for Fern. Fern took Hospital Administrator. Only then did Ash see Begin turn with an arrow. Space on Fern’s side did nothing. Ash began, ended actions, drew Kiev and Escalation, advanced the marker, drew from the bottom and intensified. Fern saw Waiting for Ash and local Escalation help. Cairo and Karachi each gained one. Fern began Turn 2 with the local tour and four actions. Ash retained the five-card hand.

In a second private lobby Ash voted Start while Fern confirmed Skip training. The table stayed in Prologue. Both portraits had a check and a written choice, Start or January. Ash chose Agree beside Fern. Both reached January attempt one with both people back at Waiting. This checks a split opening vote. We did not repeat the end-of-training ballot with two people.

**Catch-up friction.** Let the guest fall behind during nine host Space presses about 1.1 seconds apart. Bring the ordinary-motion guest forward at 1440×932. During a +2 draw the reserve still showed 27 and Decks showed 0/44, but the log already listed the last three +1 cities, Cairo, Novosibirsk and Saigon. After the queue drained the same seat showed 18 and 0/39. These draws were already committed by the room. The log ran ahead of the local reveals.

## Controlled endings

Made two saves from `createMilestoneScenario("prologue-play", { playerCount: 2, seed: 42 })` with `toSave`. Both worlds returned no `violations`. Opened each in Table & Turns first, then imported separately through Continue → One screen. These positions bypass the opening, team assembly and travel or deck consumption.

- **Success.** Put soviet-1 in Novosibirsk and soviet-2 in Prague, the seeded answer. Acquire targets offered both objectives. The sample warned that one of eleven cities was covered and a miss would fail. Spent an action. After 160, Prague joined Agent 1’s hand as the fifth card. Spent another action on Sabik. After 214 the table showed Mission Accomplished, 2/2. Begin debrief showed Succeeding. Continue to January asked for confirmation. Begin January led to the January lobby. Space started 01-01. Clicked alias for the occupation and cover note. Create aliases opened Agent 1’s fitting room, 1/2, with funding five.
- **Timeout.** Kept the first Player card and moved the rest to discard with `removePlayerDeckCard` and a discard push. Confirmed End actions, then End mission. Mission Ended showed 0/2 and the exhausted deck. Begin debrief gave 166, then Space advanced to Sabik’s cold trail and the Failing report. Replay Prologue went to Briefing complete without repeating Coop. Space opened setup with 36 agents and nine Threats left.
- **Recording versus retry.** Played the complete timeout recording at 1× without seeking. Mission Ended appeared at 2/6, then 166 about 5.3 seconds later at 3/6, 150 at 4/6, Failing at 5/6 and the training lobby at 6/6. Closed playback, reopened the live retry at 1440×932 and still had nine draws. Space gave Delhi three agents and left eight draws.

All six root checks passed, including 231 tests. These observations cover the displayed voice clock and reading controls. They do not judge the audio mix, simulate an OS motion preference change or play out a complete mission from the fresh deal.
