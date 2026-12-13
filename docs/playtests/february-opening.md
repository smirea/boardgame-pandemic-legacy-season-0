# February opening and consequences

Campaign spoilers · M02, E01, T07 · built `0aa157e6` with `bun run build` and `bun run start`. No PEARL crossing occurs here, so this adds no H01 evidence. These are separate synthetic positions, with travel and assembly skipped.

## Reproduce

Use three seats and seed 42 in [scenarios](../../packages/game/src/scenarios.ts). Export each world with `toSave`. Start in Table & Turns → Backup, then import separate copies through Continue on the poster.

- **Lobby.** From `january-play`, call `advanceThroughMonth` while the campaign month is January. Stop in the February lobby.
- **Partial.** Clone the `february-play` world. Set Allied 2 in Algiers, Neutral 2 in Leopoldville and Allied 1 in San Francisco via `game.teams[id].city`. For full coverage add Neutral 3 in Khartoum.
- **Loss.** From untouched `february-play`, move all but the first Player deck card to discard with `removePlayerDeckCard`. End actions, confirm and end the mission.

## What reached the table

**One screen.** Replay line requested `legacy-02-01.mp3`. Coop’s “trials” offered no rule before L. Open L, press the manual sticker, then open 35 and press the four action references. Selecting Disrupt Trial explained matching teams and the single action. Algiers, Leopoldville and Khartoum appeared before setup. Nine Threats preceded 9/9 funding. After the deal, Field files → Field manual linked the active-team term. Replay steps 1–3 showed Coop, sealed L and its contents in order.

**Partial.** Disrupt trial → Spend 1 action led to 174, pocket 46 and rule F. In a password-protected local room the muted guest handled both pockets. Reloading the host restored focus to the Khartoum sticker on both clients. Pressing it filed one unnumbered Infection. Reloading the guest canceled the armed tear. Two presses destroyed two blanks and left three actions. In Table & Turns, Acquire targets in San Francisco led to 191 and Field files → Intelligence showed Operations 77. In the room, both people approved debrief and later forfeited four budget points. The report counted one Infection. Both agreed to start March and reached Coop.

**Full coverage.** The same action still opened 46 and F. No sticker prompt intervened. Tearing three blanks left three actions and Field files → Game end area said “Nothing filed”.

**Loss and retry.** After 169, 46 and F, press Algiers, Leopoldville and Khartoum in order. No blanks remained. After 149 the report set aside three Infections and capped funding at ten. Save and leave at the pocket 14 choice, host the save privately and split three seats between two people. The guest confirmed Open, withdrew and confirmed again. The host’s agreement opened 19 once. Pocket 12 issued 715 and 405. After 163 only the trial tore. Operations 85 required two matching teams. Both people forfeited nine points, then Cash and opals tore. Replay February skipped the first briefing. After nine Threats and a 10/10 deal, Agent 2 began turn one with Scientists and all three exposed cities available for quarantine.

## Recovery and limits

Ordinary motion at 1440×932 and 1728×1117, reduced motion in Chrome at 1728×1117. Sampled document overflow was zero on both axes. Reduced motion restored 174 on reload and reset the armed tear. Partial Replay steps 10–14 showed a blank, Khartoum filed, intact blanks, destruction and the turn. Checked voice requests, controls and captions without measuring speaker output or word timing. The retry stopped at its first turn. March followed the separate partial win.

All six root checks passed, including 231 tests.
