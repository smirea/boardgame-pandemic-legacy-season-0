# Short supplies at the table

**December 13 · E10, E11, H05 · synthetic positions from `a4c86342`.** Campaign spoilers. Use the [October table](../../apps/ui/src/routes/debug/events/fixture.ts) with four seats and seed 42 unless specified. Import separate saves into Table & Turns, then Continue → One screen. I used the built client at 1440×932 and 1728×1117 with reduced motion. Neither document scrolled.

## Escalation and Threat draws

Swap Escalation 1 with the first Player card, draw the pair and advance the marker. Move the named Infection from discard to the bottom of the deck and adjust the stratum before drawing. The prior build took Khartoum’s cube supply from seven to six and reported only the discard. The corrected draw identified the Infection, city, one cube and discard in the same entry. The prompt before the draw did not name the bottom card.

- **xInf** and **xEmpty** ran in both clients at both sizes. Toronto at three cubes spent one Outbreak token and spread four cubes. The Escalation entry came before the existing Outbreak event. With all 65 Threat cards in discard and no strata, Continue reported the empty deck. Intensify returned all 65 and offered Pursuit. A separate last ordinary Threat draw with no cards reported no draw.
- With no cubes, Khartoum stopped immediately. With all seven tokens in Lima, Toronto stopped before an Outbreak. With no cubes and a token available, Toronto broke out and the stop named New York. These reports retained the mission-ending reason. No Intensify followed a loss.
- In synthetic Prologue setup, leave Buenos Aires empty and distribute agents elsewhere up to three per city. With one opening draw left and no agents, the old report claimed one. The table showed zero. With nine draws left and one agent, One screen showed one of the requested three. Both stopped on the missing agent.

These cases preserve the [existing deck interpretations](threat-check.md#first-and-second-card) and [Infection rules](../game/rules/rulebook.md#drawing-infection-cards-y).

## Missing Symptoms

[Rule H](../game/rules/rulebook.md#disease-cubes-h) leaves exhaustion open. Give out the available cards in order and keep playing. Only cards that reached a hand produced gains. Each affected seat saw one shortfall for the unfilled part of that request.

- **symEmpty** ran in both clients at both sizes. Put [Relapse](../game/records/legacy/09-11.md) before Escalation 1, give seats one and two respectively one and two Chronic Infections, and give seats three and four five Symptoms each. Draw the second card. Seat one received both remaining cards. Seat two was short four of four. Escalation was still ready to advance.
- With three cards left, seat two received Radiating Back Pain and was short three of four. At 1440 the host covered seat two and approved the 1728 guest for seat one. Both saw the same gain and shortage after the host drew. Reloading the guest preserved the result.
- Add Contamination to Toronto and drive there from Washington. With zero remaining the driver was short two. With one, the confirmation offered one, the hand received one and the log reported one missing. The staged holders with eight cards still needed to discard.
- Repeat [Lab 4](limits-check.md#initial-finding) with [Incautious](../game/records/tile/d06bb8.md). Disrupt Atlanta, finish the debrief line and open the full log. Zero remaining left Agent 1 at five cards, short two. One remaining brought the hand to six, short one.

## Recording boundary

Ran `./scripts/recording-coverage.ts --json` separately on each fork. All 15 pre-change and 15 corrected single-command recordings verified and matched their end saves. Replayed an older silent Toronto arrival, paid the two outstanding hand limits, drove back and entered again. The new shortage appeared and the mixed recording replayed to the same world. The regression in [record.test.ts](../../packages/game/src/record.test.ts) checks that contract using a shorter staged drive.

There are no new controls or motion paths. A bottom draw still goes from deck to discard, and only physical Symptom cards travel to a hand. The existing Outbreak and end events retain their order. Restoring the staged result required no second draw. These rehearsals do not establish campaign reachability or full-speed animation timing.

## Opening save boundary

After `96f14a94`. In three-seat training at seed 42, reveal Moscow and save. On a disposable copy leave seven cards in the deck and set its only stratum to seven. The old importer let eight pending draws proceed. In the corrected built Table and Continue → Import a backup, both 1440×932 and 1728×1117 refused the short deal. In the very same browser the intact copy opened on eight. Reveal placed three agents in Khartoum and left seven. In a second two-seat setup distribute all but one available agent outside Moscow. Both clients logged one in Moscow and ended the mission on the shortage. No document scroll.

Check only City cards against the remaining flips. The first validation pass also counted old Infection discards, which rejected five genuine recordings from March through July. Corrected that boundary and loaded all 14 private recordings through October 2, all 3,484 positions and 192 independent scenario combinations. The new logic regression passes a partial save through the public parser, then shortens its deck below the remaining draw count.

In the same builds both December branches showed nine to ten and one Infection set aside, then requested an early objective tear. Keep that sequencing issue open. The simulated branch recordings opened 19, finished without a pending award and replayed exactly. In January, take two drives and transfer the active seat to Relief. Both Undos preserved the new holder. Loading the result in Table and One screen showed Relief with four actions at both sizes.

An independent recheck caught a second malformed opening with an Infection in the draw pile. The importer now requires City cards throughout the opening deck, while still permitting the historic early Infection discard. The real Table import rejected the altered first card at both laptop sizes. All 14 archived records, 2,798 commands and 3,484 positions through the October retry still passed.
