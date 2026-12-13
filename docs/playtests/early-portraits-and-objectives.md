# Early portraits and objectives

Campaign spoilers · M00–03, B02, B04, C04, V04 · December 13, 2026. Built `db250958` including `1d009c59`, `38dfe5b8`, `d62cecba` and `591555b5`. All six repository checks passed (262 tests).

Used `bun run start` on a dedicated loopback port with local signaling, fresh Chrome profiles, 1× and normal motion. Imported seed 42 milestone backups in Table & Turns first, then through Continue → One screen or Host online. Three seats unless specified. Set the named teams’ cities on copies before import. All copies passed engine invariants. These were staged turns, with no campaign progression, Player card draws (E08), audio assessment or network payload audit. Sizes below are 1440×932 and 1728×1117.

## March · four full hands

Use `march-medusa`, four seats, Fill milestone hands. In the private room the host took Agent 1 and approved the guest for Agent 4. Two seats stayed away. Checked the spread in debug, One screen and as guest at both sizes.

- Hover Hanoi in Agent 3’s stack. The seven cards fit below the row at 836 and 1003 CSS pixels (52.5rem cap less one gap). Hanoi settled from y=67 to 80 and 80 to 96, then returned to the stack on map entry. The fan temporarily covers northern cities. I could still read both objectives, Orders, my own hand and Action log without scrolling.
- At rest the miniatures showed their patterned edges. My São Paulo and Bogotá read South America, Delhi, Riyadh and Baghdad Asia, Moscow Europe. Browsing Agent 3 added North America for Mexico City and San Francisco, Africa for Leopoldville, Europe for Madrid and Asia for Shanghai, Calcutta and Hanoi. In the other two hands I also checked Manila (Pacific Rim), Istanbul (Europe) and Khartoum (Africa). Events had no region.
- Shift+Tab from Orders through the objectives and Agent 3’s cards to the portrait. Escape closed the dossier with focus on Inspect Agent 3. Escape on Hanoi kept its focused fan open. Opening Drive or ferry from a portrait preview cleared it. Canceling with Escape returned focus to the order.

**Finding · the portrait snaps shut.** On the guest hover Agent 3 for half a second, move to the center of the map for 200 ms and return to the same point. Repeat and stay out. A quick return within 55 ms retained a single preview. After the 160 ms grace period, frame samples at both sizes went straight from 282 or 338 px wide to zero. At 1440 the dossier was still mounted with `display: none` and the small portrait visible for the remaining outro. Re-entry grew the dossier again from the upper right. The [motion inventory](../design/motion.md) calls for a visible retreat and reversal.

## Prologue and January · coverage versus completion

- In `prologue-play` with no teams, One screen showed Novosibirsk 0/1. At 1728 hovering Acquire targets named the missing Soviet team and the separate candidate requirement. With Soviet 1 in Novosibirsk, debug showed 1/1 and Ready. Spend one action and inspect during 214 to see Completed.
- In One screen add Soviet 2 in Prague. At 1440 acquire the sample first. The confirmation gave 1 of 11 and warned of failure. Inspect board during the successful reading showed the sample completed and Novosibirsk still 1/1 without Ready. Returning to actions restored Ready. At 1728 acquiring Sabik led to 214 with both checked.
- In `january-play` put Neutral 1 in São Paulo and Neutral 2 in Lima. Debug’s Acquire refusal named both simultaneous requirements and singled out Santiago. In One screen at both sizes choose Drive team → Neutral 2 → Santiago. Acquire targets → Spend 1 action then changed the scientists to Completed with 147.

**Finding · Ready precedes the van.** Capture the first frame after choosing Santiago. At both sizes the note already showed two 1/1 counts and Ready while Neutral 2 was still beside Lima. The van then traveled to Santiago. At 1440 Undo restored 0/1 and repeating the move reproduced the mismatch. This concerns the move animation. The separate suppression during a reading worked.

## February · guest inspection

Use `february-play` with Allied 2 in Algiers, Neutral 2 in Leopoldville, Neutral 3 in Khartoum and Allied 1 in San Francisco. Rehearsed Disrupt trial in debug. In a private room the 1440 host played Agent 3 and covered Agent 2. The Agent 1 guest inspected each reading at both sizes.

1. Before spending, the trial showed 3 of 3 and Ready. The other note showed seven candidates, one covered. Guest inspection showed San Francisco at 1/1 among the seven without distinguishing the answer. No Ready on that gamble.
2. Host spent one action on Disrupt trial. The guest’s first sampled frame with the Inspect board control for 174 showed Completed behind the reading. Opening the board confirmed it. The hidden objective still showed seven candidates. The guest opened 46 and F, filed the pieces, pressed the rule and tore the three unused blanks.
3. Host chose Acquire targets. The confirmation warned a miss would fail at 1 of 7. After spending, the guest’s first sampled frame with Inspect board for 191 showed both completed. Inspection showed Completed without a stale candidate list. Continue reached 2 of 2 with both people waiting to begin debrief. No earlier answer or outcome appeared in the inspected controls.
