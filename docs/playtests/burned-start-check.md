# Starting April with a burned passport

December 13 · D03, E02, F02, F04, V04 · partial. Reproduced on `300aecce` and checked the corrections in `afa24691`. The [roster rehearsal](funding-roster-check.md) covers lobby consent, funding bounds and recording names separately.

## Reproduce the deal

Use [Step 10 and the burned character rule](../game/rules/rulebook.md) and the [setup decision](../design/directives/007-rebuild.md#when-a-debrief-scratches-several-passports). In the three-seat `april-passport2` milestone, seed 42, advance through signing and Threats to `setup.events`. On a copy set burned and count through the flame on Black Allied and Neutral (10 each) and Pink Allied (8). Leave Green intact. Name the seats Bea, Gil and Pia respectively. Keep the unissued pages untouched. Save before funding confirmation and again after CONFIRM_EVENTS. Both passed `violations`.

Imported the dealt copy into built Table & Turns first. In One screen and a private room, imported the earlier copy and dealt at 10/10. In the room Bea proposed and Gil and Pia agreed separately. Each hand got three cards. Turn one waited for the last identity.

- **Bea** could take any of the four temporary cards. Before choosing, checked each face at both sizes and the descriptions linked to the buttons against the [four originals](../game/records/alias/temporary-1.md). Research Assistant gives any City card or lets another player take one through Share Intel. [Medical Conference Coordinator](../game/records/alias/temporary-2.md) spends an action to move a team or another pawn up to three cities, skipping intermediate cities. [Hospital Administrator](../game/records/alias/temporary-3.md) assembles with one fewer card. [Clinic Planner](../game/records/alias/temporary-4.md) builds without a City card and can spend an action and a City card at a safehouse to move anywhere. All four describe discarding one card per lost cover if possible.
- **Gil** could choose Dr. Bennett, Medical Conference Coordinator, Treat, Cover 8 with Followed (Soviet), or Sasha Lind, Cargo Pilot, Transport Crew, Cover 10. Both showed occupation and specialty rules. No temporary choices on Gil’s own screen.
- **Pia** already had Robin Cruz, the surviving Neutral identity. Waiting for Bea · Gil showed four disabled cards. Enter on Research Assistant left Bea’s Clinic Planner in place and Gil still awaited. The original footer told Pia she could return a card even then. The correction shows the rule only to a person with a take or return command and says the opportunity ends when everyone has an identity.

## Returning a card

In One screen, take Hospital Administrator and point at the middle of Return temporary card for Bea below Gil’s choices. At 1440×932 with reduced motion the old 20.8px button moved up 12px, alternating between top 745.125 and 733.125 on ten consecutive frames. The stationary pointer missed every other frame. The click failed. Enter worked.

After the fix the button underlines in place. In Table & Turns and One screen it stayed hovered for 12 sampled frames at each size, 44px high at 1440 and 52.8px at 1728. Clicking returned the card and focused Take Research Assistant. Enter claimed it. Reload restored Gil’s two choices, the return control and the rule. Choosing Sasha put Bea on duty in Washington. Stepping through Replays showed Bea at 1/5, Gil at 2, Bea again at 3 and turn one at 5. No live return hint or actionable return appeared during those setup stops. Both downloaded five-command recordings reproduced their saved worlds with `replayRecording`.

In the first private room Bea took Clinic Planner, reloaded as host, returned it and took Research Assistant. Gil chose Sasha. The three screens showed Research Assistant, Cargo Pilot and Electrician. Repeated with the host at the larger size after correcting the hint. Pia saw the holder and waiting names without the return instruction. On a separate copy of the first room’s turn one, applied `scratchOneCoverNow` to Bea for Surveillance. In Table & Turns then One screen at both sizes chose List discards → Discard Cairo → Confirm. The hand went from three to two. Both One screen exports kept Bogotá and Riyadh and every passport matched the pre-loss copy.

## Passing the burned booklet to another person

Advanced a copy of the first shared export with `advanceThroughMonth` to the April retry lobby. Hosted that save in a fresh room. Assigned Black to Gil. Host reload kept Green for Bea, Black for Gil and Pink for Pia. All three agreed to replay and set up. After nine reveals and agreement to deal, Bea now saw Bennett and Lind. Gil had the four temporary cards and chose Clinic Planner. Pia waited for Bea. Only Gil had Return.

Disconnected Gil. Bea requested Cover seat and Pia approved. Bea’s two identity choices now included Return temporary card for Gil and the rule. Enter removed both the return button and hint, left Bea’s choice open and focused Bennett. Enter chose Bennett, then Bea took Hospital Administrator for Gil. The retry recording reproduced the exported world in 15 commands. Its final four commands belonged to Gil, Gil, Bea and Gil respectively. Green stayed Allied, Pink stayed Neutral and Gil had only the temporary occupation.

## Limits

Used `bun run start` on worktree port 40241, disposable profiles and local signaling. Checked 1440×932 reduced motion and 1728×1117 normal motion, including a muted host. Sampled choice screens fit the document at both sizes. All six root checks passed, including 207 tests. The burns, between-game advance and surveillance loss were staged. No earned sessions, remote network, audio audit, full motion audit or assistive technology session.
