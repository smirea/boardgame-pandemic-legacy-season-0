# Issued and lost credentials

2026-12-12 · `f7abef1` on `a241ab2` · Partial F02, F04, E06, E09 and V03.

I used the built app in an isolated Chrome profile through `scripts/interaction-harness.ts`. Passports and Table & Turns both fit at 1440×932 and 1728×1117 with zero document scroll. The index scrolls inside the debug page. These are controlled rehearsals. They establish specific interactions and leave campaign coverage to the lead.

## Passports

- Before editing, Shop Owner showed Paris on the sticker but omitted it from the rule slip. The temporary job had no inspection. On the new Crowded spread, Code 715 states the action cost and explains which city loses its agents. Tab and hover revealed the printed rules for 715, San Francisco and the Buenos Aires Shop Owner. Recognized named North America. Escape dismissed the slip and left keyboard focus on the credential.
- Visas distinguished Mexico City, Istanbul and Johannesburg. Field kit and Spent showed a crossed-out Paris portrait and two versus three checked boxes. Used this turn marked the Politician, Tracking Device and 424. No credential button overflowed in the twelve-book inventory at either size.
- Inactive and Burned kept a different book active. No issue offered no edit, First issue had just the Allied book, and Read only offered no fitting. Replacement let me inspect the Clinic Planner rule alongside a burned Soviet book and two surviving books.
- In Mitigation, green Soviet, I discarded Delhi through Collective Manager, replayed and spent the last suitcase box, then replayed and armed the foil. Escape disarmed it. Two Enter presses revealed one liability. Switching from this result to Batch exposed a stale result during development. After the fix both scratch and suitcase outcomes switched cleanly. On green Allied, Batch showed mark nine before ten and withheld the burn until I confirmed ten.

## Table & Turns

I prepared copies of the four-seat `december-cia` milestone at seed 42, checked `violations` and used Backup and Resume. Each case starts independently.

- **Agent 3, pink Allied.** Add 715, the San Francisco Visa and Buenos Aires Shop Owner. Put an active team in Atlanta with agents. Use 715 offered Atlanta, spent one action and became unavailable. I undid the move. With a pending `kill-contact` choice I crossed out Shop Owner and confirmed. The portrait, name and inspection all showed the loss. The Politician was on white Allied.
- **Switching.** Give pink Neutral the Istanbul and Mexico City Visas and a suitcase with two boxes checked. I fitted a fedora to Allied and found it in the outfit slip. Browsing Neutral left Allied active. Change alias spent one action, opened Neutral as active and offered both Visa destinations. Moving to Mexico City spent another action and checked that city in the Neutral register. With a pending cover loss on Neutral I chose the suitcase instead and saw Spent, three of three used, with the same one mark revealed.
- **Agent 4, white Allied.** Give this book the Johannesburg Politician, 424 and Tracking Device. With Agent 4 active in Johannesburg, Pass intel gave Buenos Aires to Agent 1. The order refused repeat use and the Politician showed Used this turn, including on the slip.
- **Off-turn loss.** Keep Agent 3 active. Set white Allied just before its burn, call `scratchOneCoverNow` for seat four and save with `presentTransition`. I checkpointed before mark nine at 1440, armed it, canceled with Escape, then confirmed. Both of Agent 4’s cards left the hand. Agent 3 retained four actions. Dr. Hayes was permanently burned with no edit. The desk indicated a temporary alias was due. Restore returned to intact foil. At 1728 I confirmed again, ended actions, drew two cards and two threats, began Agent 4’s turn and chose Research Assistant. Its job slip appeared beside the still-burned Allied book. Checkpoint, Restage and Restore preserved both.

## Isolated Campaign

Hosting the equipped copy as an observer allowed inspection without fitting. Claiming only Agent 3 enabled that fitting room while both of Agent 4’s inspected books stayed read-only. In the pending off-turn copy the observer could browse away and back. The ninth mark stayed covered and only Agent 4 could scratch. In Table, Escape closed the focused 715 slip before the book.

In a one-screen copy with pink Neutral facing the ninth mark and a last suitcase use, I chose the scratch and saved before touching it. Replay stopped at the covered mark, including after End. Resuming the save let me confirm the burn. The hand emptied and the active player lost all remaining actions. Replay then showed covered, burned and covered again on forward, forward, back. No fitting or scratch input appeared during playback.

## Lead follow-up

The UI withholds fitting on burned books. In the off-turn copy immediately after the burn, `reject(after, { type: "FIT", player: "p4", color: "white", affiliation: "allied", slot: "hat", value: "hat-fedora-0" }, 0)` returned `null` despite `after.campaign.passports.white.aliases.allied.burned === true`. The engine’s FIT handler checks issuance and fit but misses the burn. Game commands are outside this change.

All six repository checks passed, including 144 logic tests. Independent review and integrated verification belong in the lead’s handoff. This rehearsal did not exercise every asset or liability, hand overflow, simultaneous losses across seats or a network reconnect.

## Neon review follow-up · 2026-12-12

Neon independently confirmed the off-turn, replay and permissions evidence on `28e3e9e`. I reproduced both findings on that revision. The Rome Field Medic and Moscow Dr. Robert had blank space under their cities, and the wide sticker read “RECOGNIZEDNorth America”.

After the corrections I opened Regional contacts on Passports and imported a matching set of contacts on Agent 3’s three books in Table & Turns. At 1440×932 and 1728×1117, Dr. Robert, Field Medic, Cobbler, Test Pilot and Army Doctor all had visible reminders and full rules on inspection. The wide stickers separated Recognized, Cipher Decoded and Tracked from their regions with a centered dot. I tabbed through both Allied contacts to the liability. Escape dismissed the inspection and retained focus, then closed the desk. No credential overflow, document scroll or browser errors appeared. All six checks passed again.
