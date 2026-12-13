# Turn introductions and settled counts

December 13, 2026 · B04 B05 B07 C09 D06 E10 E11 V04

Built from the checkout based on `66ce29ae`. Used Chrome with full motion, an isolated local signal server and fresh browser profiles. The document matched 1440×932 and 1728×1117. Checked the production components in Table & Turns first, then One screen, Replay and a password-protected room. Observations below are samples from animation frames. Timing varies with rendering.

## Turn handoff

Start with the October [event fixture](../../apps/ui/src/routes/debug/events/fixture.ts), stage surveillance and record Agent 2 beginning the turn, driving to Atlanta and Los Angeles, then ending actions. Import the synthetic backup, open One screen, save and leave, then play the October recording.

- At 1728 and 1× the portrait appeared at 1,594 ms and left at 3,296 ms. The first drive started at 4,852 ms. The next two steps followed at 6,354 and 7,861 ms. At 2× the portrait lasted 868 ms at 1728 and 870 ms at 1440. Changing from 2× to 4× during the introduction still let it close before the drive.
- Pause during the introduction stayed at 1/4 with four actions after the portrait returned. Step back during the introduction restored 0/4 without a second entrance. Two quick forward steps stopped at 2/4 in Atlanta. A separate two-seat seed 42 recording of Begin January and Start Game advanced from the introduction to Coop’s greeting.
- In One screen at 1440, Treat interrupted the introduction about 130 ms after it appeared. Three actions remained and the cube returned to supply. In the private room the 1728 guest reloaded during their turn introduction and returned to four actions. The 1440 host saw one introduction.

## Transfer and inspection

Stage October before two Threats with zero drawn. Keep Atlanta and Warsaw on top. For the Incident fork move three agents from reserve to Atlanta. For Escalation stage the Player draw with the first Escalation swapped into slot one, leaving Khartoum second.

- Both debug sizes showed seven Incident tokens until the Atlanta draw, placement and bottom card finished. The open Reserve slip and pill changed to six together, and Threat depth went from 39 to 37.
- At 1440, drawing the pair left three cards in Agent 2’s hand. Advance, draw bottom, Intensify and spread pursuit stayed separate. Washington landed with the reserve still at 18. At settlement the city changed from zero to three agents, reserve to 15 and Threat depth to 38. Intensify returned 27 cards. São Paulo and Lagos took one cube each. The last cube count stayed at six through the spread and changed to five as the cards gathered.
- The host drew while the guest kept keyboard inspection on Atlanta, then Warsaw. On Atlanta’s landing the host’s open slip and pill both read 18. The guest saw zero agents. At settlement the counts became 17 and one. On Warsaw the host hovered Decks and saw 60/38 during the gather. In One screen at 1728, pointer inspection of Warsaw showed zero agents and 3% next at 2,190 ms, then one agent and Discard after the gather at 2,690 ms. Reserve opened Field supplies with 28 discards.
- Two quick Replay steps queued both Threats. With Atlanta under the pointer the reserve and deck went from 18/39 to 17/38 as the second flight began, then 16/37 after Warsaw gathered. Atlanta changed once, at the first boundary.

## Motion inventory delta

Replay Play waits from the queued turn cue through the portrait’s return to its seat. The transport starts the ordinary frame interval on release. Live commands and manual steps can still interrupt. Seeking or restoring discards the old presentation. Cards still fly from pile to discard, pieces from reserve to city, and spread cards back into the stack. The city facts, reserve pill and deck labels follow the same completed batch as the inspection slips. No new control, animation duration or save field.
