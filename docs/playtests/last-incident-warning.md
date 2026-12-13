# The last Incident token

B04, C09, E11, V04 · December 13, 2026. Used disposable four-seat copies from seed 42 in the built app on a private loopback server. No earned saves. Started in Table & Turns, then opened One screen and a password-protected room in separate browser contexts.

## What the warning counts

Before the change, a Prologue with three agents each in Paris and Rome showed “1 Incident token left”. Only Decks showed the two risks. Orders now adds “2 cities at risk · See Decks” to that same status. It counts distinct cities in the viewer’s Decks risk list. This excludes chain destinations and full cities outside the current draw window unless they have their own entry.

In October, return the Infection discards to the Threat deck, use one stratum, put three agents each in Bogotá and Rome and three cubes in Bogotá. Leave two tokens. Decks showed Bogotá twice (Incident and Outbreak) and Rome once. Orders counted two cities. Enter opened Decks and Escape restored focus at both sizes. One screen showed the same three rows at 1728×1117. In the private room the unseated visitor saw only stock and no rows in Decks. After the host took Agent 2 and approved Agent 1 on the second browser, both saw two cities and the same three rows. End actions, both Player draws, the satellite launch and a Threat draw kept the two seats in agreement after settling.

## Changes in play

- At 1728×1117 with reduced motion in Table & Turns and 1440×932 with ordinary motion in One screen, start Prologue Threats with two tokens and Paris on top. Draw threat kept the stock warning alone during resolution. Paris triggered an Incident with Lagos on the bottom. Afterward Orders showed one token and one city. One screen’s Decks named Rome.
- Checked zero tokens with the mission-ending warning, one city with singular wording, two tokens with no risks and three tokens with no warning. An impossible pending Player pair took precedence even at zero tokens. During Threats with one Player card left, the next-turn shortage took priority over one token. At zero tokens the mission-ending warning took priority and included the cities.
- In the October action phase, the warning occupied 61 and 73 CSS pixels at 1440×932 and 1728×1117. The active sheet used 601 of 664 and 722 of 797 pixels. The seated observer used 565 and 677 pixels after checking both widths with the peer roles unchanged. Type measured 14 and 16.8 pixels. No horizontal Orders overflow or document scroll.

The existing status updates in place. No new control, moving object or inventory entry. Decks still opens over the table and closes to its trigger. The extra line steps aside during Incident placement. Ordinary transfers retain the settled Decks count.

## After the first review

Neon found the new line could push Spy camera over Undo and End actions in crowded December. On the CIA crowded fixture with seed 42, put five tokens on Cairo and keep two in supply. Drive to Atlanta. The 21 orders fit in my browser even before the fix, but the reviewer measured only 385 and 463 pixels available for them. Crowded token warnings now keep the latest log entry, with older entries available through Action log. The list can compress to 18 pixels per row at the smaller size.

In the rebuilt Table & Turns, Alexandra’s list occupied 469 and 564 pixels after driving, with five distinct cities at risk. Also constrained the sidebar temporarily to give the list just 385 and 463 pixels. The top and center of both footer buttons hit the correct targets and Undo returned to the turn marker. With Alexandrina Constantinou, the list used 451 and 542 pixels of the 684 and 821 pixel Orders panels at normal sizing. End actions opened its confirmation at both sizes. Repeated the drive in One screen with the long name. The same 21 rows fit with no list or document overflow.

Reproduced a premature count on the final Threat draw with one token left, two safe cards in the first stratum and three agents each in Manila and San Francisco in the next.

## Keeping the count still

The second review found that hiding the line during all board motion shifted Undo by 16 pixels and left the next count in the DOM. GameTable now passes the same settled risk list to Decks and Orders. No CSS mask or separate timing logic.

- In Table & Turns and One screen, drove from Washington to Atlanta with two tokens and two cities at risk, then used Undo. The Prologue warning stayed 45 and 54 pixels high. The first row stayed at y=270.6 and 323.6 and the footer at y=644.5 and 772.2. The first Player draw kept its footer at y=233.5 and 279.1 through landing. In crowded December the five-city warning stayed 53 and 64 pixels high during the drive.
- With two opening Threats left and the same low stock, Setup had no warning before, during or after Reveal threat. In play, the Paris Incident still showed stock alone during resolution and settled at one token and one city.
- Repeated the final Threat draw with two tokens in Table & Turns and in a new private room. The host at 1440×932 and seated observer at 1728×1117 had only the token warning in DOM text during flight. The observer kept Decks open. Manila and San Francisco appeared there as the count reached two on landing. In a separate Intensify, the warning had no count in the DOM during the shuffle of nine discards and two cities afterward.
