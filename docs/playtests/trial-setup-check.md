# Trial cities before funding

E01 E02 M02 M04 M06 M08 M09 D05–06 · synthetic tables, two seats, seed 42. No campaign data from players.

## Before the change

Built `d505f86e`. Advanced January upkeep through the retry to the February lobby. Set funding to two and the discretionary supply to three on the copy. Started and turned nine Threats. In Table & Turns the objective still said “Awaiting The Deal”. Spent a box and picked a third Event. Only after Shuffle and deal did the log show Khartoum, Johannesburg and Cairo, after the permanent spend.

## Setup and recovery

Compared setup commands with recorded worlds from both the old and current engines, from the January retry through the September retry. All 195 steps per build matched through confirmation. The old attempts had empty trial slots at funding. The new attempts had the following faceup counts.

| Printed instruction | Region | Cards |
| --- | --- | --- |
| [02-03](../game/records/legacy/02-03.md) | Africa | 3 |
| [04-19](../game/records/legacy/04-19.md) | South America | 3 |
| [06-03](../game/records/legacy/06-03.md) | Europe | 4 |
| [08-02](../game/records/legacy/08-02.md) | Asia | 4 |
| [09-03](../game/records/legacy/09-03.md) | North America | 3 |

Replacement objectives on these retries drew none. The new shuffle happens as the objective arrives, so a fresh start can differ from the same seed on the old build. Old setup copies kept their existing Threat order. Resumed before the first flip, at funding and with one proposed box. Appended a flip, a selection or confirmation respectively and checked command replay against patch playback. Also reopened both dealt copies. No hidden target in the funding row. February still offered eight possible North American cities before dealing.

Zero funding is outside the calendar’s 1–10 save bounds. A forced in-memory zero reached turn one. A valid backup with no unlocked Events showed the three cities and went directly from Shuffle and deal to turn one.

## Built interactions

Ran Table & Turns first, then One screen and a password-protected local room in isolated browser contexts. Measured zero horizontal and vertical document overflow at 1440×932 and 1728×1117.

- In February, Tab from the funding section reached A Holdover from the War. Enter removed and restored it. The three City cards have no voting controls or tab stops. In August, four cards and all 16 Events fit at both sizes. Confirming reached identity choice.
- One screen at 1440 restored the old three-Event proposal and the same three cities through reload. Confirmed, saved and left. In Replays, End showed turn one and one spend. Left returned to the original blind frame at 28/29. Right restored the cities and the deal. At 1728, a fresh setup showed Algiers, Lagos and Johannesburg. Spent a box and selected Forecast by keyboard.
- The host at 1440 and guest at 1728 saw the same fresh cities. Changing the budget cleared the host’s vote. A keypress before the updated allowance arrived did nothing. Once 2/3 appeared, Enter selected Forecast. The guest proposed and the host agreed. Both received four cards and saw one spend.
- The ninth Threat brings the noninteractive City row in with the Event pool on the existing 185 ms entrance. At 1440 the first card moved from y 130.7 to 121.9 at x 384, opacity zero to one. With reduced motion at 1728 all 22 samples were at y 145.6, opacity one. Edits and peer changes left the rows in place. Reload restored the drawn set without a second selection.

## The shared draw

After `2d145c95`, the table shows each issued objective only after the last line of its instructions. Step 1 now includes the draw. The briefing shows the regional stack and three or four City faces. Continue hands back to Legacy. Protocol 14 carries this extra step and cursor version 10 records it. Saved version 9 readings keep their original positions. Old recordings where the deal happened later still wait for that deal.

- In Table & Turns at both laptop sizes, started with February 02-03 on screen. Enter dealt Algiers, Lagos and Johannesburg. At 1440, the first card moved from the edge at x 362 to x 486, widening from 0 to 208 px. The last stopped at x 950. Escape showed the three cities in the log, their single objective and empty decks. The next Legacy back had focus after Continue. The handoff reached Reveal threat, then the Event funding heading after nine reveals. Tab reached A Holdover from the War. Space changed 9/9 to 8/9 without moving any trial card.
- August after signing dealt Baghdad, Shanghai, Bangkok and Novosibirsk. At 1728 with reduced motion, the last face stayed at x 1279 with full opacity from the first 148 ms sample through 697 ms. In production One screen the September draw showed Los Angeles, Washington and New York. April accepted a second advance during the deal at 1440 and left only the next back. At 1728 the save stopped at the three cities. Replay End reached each distinct stop. Stepping back past the draw removed both the objective and the names. A forward step restored São Paulo, Lima and Bogotá. Both sizes had zero document overflow.
- In a private June room the host, seated guest and observer saw no Istanbul before the guest continued. All three saw Istanbul, Prague, Kiev and Leningrad together. Reloading the host kept the faces, returned guest focus to Continue and left the observer unable to advance. Advancing the following objective changed one visible objective to two on all clients.
- Restored 139 synthetic reading positions across those five starts and compared the last replay moment with the save. Exercised 110 version 9 stops reconstructed from prior attempt recordings without an extra stop. The 13 earned recordings through October attempt one still played through 3,199 frames, including 650 presentation stops. These are separate from the staged interactions. Local signaling only. Sound quality was outside this check.

### Leaving the trial draw

After `fb19cec7`. At both laptop sizes on Table & Turns, advance 02-03 to the deal and use Enter again. Before the correction the four frames disappeared at once. Applying the tilt to the measured container also changed the 160 and 192 px widths to 179 and 215 px. The corrected unrotated wrapper measured 160 and 192 px. The first Algiers face stayed at x 486 and 583 across the handoff. I followed the stack and all three faces through nine outgoing samples, then zero remaining copies. In a second run I advanced about 190 ms into the August deal. The first face was still partway through its turn, at 62 percent opacity. It withdrew from that pose along with the other visible sheets. Undealt faces did not flash.

An initial change moved the wrappers but lost each bitmap when Svelte detached the print. The final version leaves the drawn face in the departing node. A change of public card identity or a switch to the reverse replaces that print area immediately. At canvas pixel (390, 355) the deck and Algiers samples retained their original RGBA values through departure. In production One screen, June's five departing sheets and February's three visible sheets in a fast handoff all retained opaque ink at the sampled pixel. September with reduced motion had no departing copies. Keyboard focus reached the next Legacy back in every case. January’s blind acquisition still began at a 180 degree turn and landed in its hand slot. No viewport overflow. These are checks of the built client with disposable synthetic saves, separate from a full network campaign.
