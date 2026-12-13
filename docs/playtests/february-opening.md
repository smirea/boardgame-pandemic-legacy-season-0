# February opening and consequences

Campaign spoilers · M02, E01, T07 · built `0aa157e6` with `bun run build` and `bun run start`. February has no open infiltration site, so this adds no H01 evidence. These are separate synthetic positions, with travel and assembly skipped.

## Reproduce

Use three seats and seed 42 in [scenarios](../../packages/game/src/scenarios.ts). Export each world with `toSave`. Start in Table & Turns → Backup, then import separate copies through Continue on the poster.

- **Lobby.** From `january-play`, call `advanceThroughMonth` while the campaign month is January. Stop in the February lobby.
- **Partial.** Clone the `february-play` world. Set Allied 2 in Algiers, Neutral 2 in Leopoldville and Allied 1 in San Francisco via `game.teams[id].city`. For full coverage add Neutral 3 in Khartoum.
- **Loss.** Clone a fresh `february-play` world. For each ID in `game.playerDeck.slice(1)`, call `removePlayerDeckCard(game, id)` and then `game.playerDiscard.push(id)`. This leaves one card in the deck and 48 in discard. End actions, confirm and end the mission.

## What reached the table

**One screen.** Replay line requested `legacy-02-01.mp3`. Coop’s “trials” offered no rule before L. Open L, press the manual sticker, then open 35 and press the four action references. Selecting Disrupt Trial explained matching teams and the single action. Algiers, Leopoldville and Khartoum appeared before setup. Nine Threats preceded 9/9 funding. After the deal, Field files → Field manual linked the active-team term. Replay steps 1–3 showed Coop, sealed L and its contents in order.

**Shared opening.** Host the lobby copy privately. Assign Agents 1 and 2 to guests and 3 to the host. All three confirmed February. The first guest opened L. On the host, Escape dismissed the active-team note with focus still on the term. Agent 2 had tutorials off, read plain text and opened 35. All three confirmed setup after the trial draw and approved the 9/9 deal after nine Threats. Agent 3 received Begin turn.

**Partial.** Disrupt trial → Spend 1 action led to 174, pocket 46 and rule F. In the private room the host controlled Agents 2 and 3. The muted guest took Agent 1 and handled both pockets. Reloading the host restored focus to the Khartoum sticker on both clients. Pressing it filed one unnumbered Infection. Reloading the guest canceled the armed tear. Two presses destroyed two blanks and left three actions. In Table & Turns, Acquire targets in San Francisco led to 191 and Field files → Intelligence showed Operations 77. The filed clue mentioned parks, hiking trails and other outdoor areas. The host also acquired San Francisco in the room. After 191 both people approved debrief. The report counted one Infection. Tear both objectives, open 12 and continue to New Events. The One screen repeat identified Diversion here. Both room participants voted to forfeit four budget points. Both agreed to start March and reached Coop.

**Full coverage in Table & Turns at 1728×1117, reduced motion.** The same action still opened 46 and F. No sticker prompt intervened. Tearing three blanks left three actions and Field files → Game end area said “Nothing filed”.

**Loss and retry.** After 169, 46 and F, press Algiers, Leopoldville and Khartoum in order. No blanks remained. After 149 the report set aside three Infections and capped funding at ten. Save and leave at the pocket 14 choice, host the save privately and split three seats between two people. The guest confirmed Open, withdrew and confirmed again. The host’s agreement opened 19 once. Pocket 12 issued 715 and 405. After 163 only the trial tore. Operations 85 required two active teams in one exposed African city at the same time. Both people forfeited nine points, then Cash and opals tore. Replay February skipped the first briefing. Diversion appeared in the retry chooser. After nine Threats and a 10/10 deal, Agent 2 began turn one with Scientists and all three exposed cities available for quarantine.

## Keyboard finding

At 1440×932 with reduced motion, focus Quarantine under Operations 85 and press Enter. The note explains removing the exposure mark and retiring the Infection. Shift+Tab through Teams and Acquire targets to Close, then Enter. The note disappears and focus drops to the document body. Reproduced with the keyboard and reported to the lead. The inline terms on 85 and F showed symbols. Selecting “becomes exposed” on F explained setting the card aside.

## Recovery and limits

Checked ordinary and reduced motion at 1440×932 and 1728×1117 across separate runs. Sampled document overflow was zero on both axes. Reduced motion restored 174 on reload and reset the armed tear. Partial Replay steps 10–14 showed a blank, Khartoum filed, intact blanks, destruction and the turn. Saving and leaving at 174 stopped Replay at 1/1. Inspect board → Field files → Game end area showed nothing filed. Returning kept 174. Voice requests on the two One screen branches followed 174 → 191 → March Coop and 169 → 149 → 163. Checked controls and captions without measuring speaker output or word timing. The retry stopped at its first turn. March followed the separate partial win.

All six root checks passed, including 231 tests.

## Return to the selected Quarantine term

Integrated recheck on December 13. An earlier focus repair stopped Close from dropping to the document body. On `689f933e`, Shift+Tab from the selected Quarantine term still passed through Teams and Acquire targets, silently pinning that last term when focus entered the note. Close returned to Acquire targets instead.

Use the February failure branch and the replacement Operations 85 card. Focus Quarantine, press Enter and Shift+Tab three times to Close. Enter now returns to Quarantine. Passing over the other links can still preview them. Close in March's first Infection guide returned to the phrase “plague flareups.” Checked Table & Turns and One screen at both laptop sizes, including with the Field guide integrated. No document overflow or new input binding. The prior shared run and its original observations above remain separate.
