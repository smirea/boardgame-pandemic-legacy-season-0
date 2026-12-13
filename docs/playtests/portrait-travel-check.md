# Fitted crews from Madrid to Toronto

December 13, 2026 · F01 C04 V02 · built at `a892e441`

**The pilot circle clips two details.** Ellis loses the tied end of his beard and Sylvie loses the top of her pompom. Both are intact on the standing pieces and the identity choices. I could follow the traveler through both rides. I did not reproduce the [blank hand](portrait-final-check.md#shared-movement-and-voting) after claiming White.

## Reproduce the trip

1. Build with Bun and run `bun run start`. I used two incognito T3 previews on separate loopback origins, 127.0.0.1 and localhost, with the same private signaling server. No player saves.
2. Use `toSave(createMilestoneScenario("january-play", { playerCount: 4, seed: 42 }))`. Take the [four Allied outfits and seat names](portrait-final-check.md#reproduce-the-table), including June's uncovered Beehive and Sylvie's Baltic. Stamp the 12 books as there, this time omitting **Toronto** alone from Pink Allied. Use January attempt one, call `recordSharedSections` and apply the fittings in preview mode. Move Pia, the active seat, to Madrid. The staged stamps unlock real wardrobe pieces. They are artificial history. The fixtures passed `validateWardrobe`, `parseSave` and `violations` with no violations.
3. In Debug → Table & Turns load with `__season0.loadSave` and open Full view. Choose Drive or ferry → Algiers, then Commercial flight → Toronto → Spend 1 action. Repeat from Home → Continue → Import a backup in One screen and Host online. Pia kept Toronto, reached two actions and logged both moves. In One screen at 1728, Enter on Drive or ferry focused Algiers. Enter on Commercial flight followed by Tab and Enter selected Toronto and focused Spend 1 action. I activated the focused destination and payment with DOM clicks.
4. For the other pilots in Table at 1440, start again, set the active seat to Ben, Gia or Wes and swap their starting hand with Pia's before placing the traveler in Madrid. Keep the original turn log, which still names Pia in the staged opening entry. Each new pair of entries named the actual traveler.

## What survives the crop

I retained weak references to canvases created while loading Table and inspected copies of the actual 512×640 standing pieces and 320×320 pilot prints. [Pawn](../../apps/ui/src/lib/scene/parts/Pawn.svelte) uses the same [medallion](../../apps/ui/src/lib/agents/identity.svelte.ts) in both cockpits. Each vehicle has one fitted face. The optional carried passengers in the order sheet are teams. I did not stage a team transfer.

| Operative | Standing piece | Pilot |
| --- | --- | --- |
| Frank | Swallow and Rose on the Aviator, above the crossed arm | Santa Fe, white frames, pipe and boxed beard read separately. The anchor sits on skin between frames and moustache. |
| June | Clipper and Paper crane on the dark bodice | The high hair nearly fills the top. Rose, hoops and tinted lenses remain distinct. |
| Ellis | The tied tip falls over the red scarf. Inca sun is clear on the lapel. | Boston skipper and Aviators still identify him. The cigar runs to the right edge. The cream rim cuts through the bottom of the braid. |
| Sylvie | Both pins sit together clear of the Baltic strap. The pompom is round. | The top rim flattens the red pompom. Hat pattern, horn rims, earring and bubble remain visible. |

The circle ends above the pin rows. At actual map scale I could follow the rim, the change from a standing figure to a Launch and the return to a figure in Algiers. The boat briefly covered part of Madrid's label as it turned. The Twin-Prop crossed the Atlantic with its shadow offset and the face above the fuselage. I saw the pink cap-and-scarf figure return above Toronto, clear of its name. The cockpit print was too small and foreshortened to judge a tattoo, pins or braid in transit. These detail observations come from the textures. I inspected moving frames from the rendered board in Table and One screen, including both One screen sizes.

## First departures in private rooms

I sampled the eight hand canvases on animation frames for about 2.2 seconds per action, reducing each print to 4×4 RGBA pixels and comparing a hash in DOM order against the first sample. I copied board frames less frequently. Counts below include the initial sample. All eight hashes stayed stable within each run.

| Viewer | Launch samples | Twin-Prop samples |
| --- | ---: | ---: |
| One screen 1440×932 | 117 | 119 |
| One screen 1728×1117 | 60 | 61 |
| Pink guest 1728×1117 | 54 | 60 |
| White guest 1440×932 | 68 | 61 |

- **First room.** The host took White and covered Black and Green. The guest requested Pink and the host approved. The first ride showed the Launch on both clients. Both received Dr. Mercer's Admiralty poster and loose Key Largo with Toronto's completion. On the enlarged reward the beard tie reached the gold collar and the sun sat between the buttons. Tab from Continue and Enter on Inspect board exposed the table. Enter returned to the reward. After guest Undo, both logs ended with the Algiers move and the poster was gone.
- **Fresh room.** Host Pink at 1728 approved White at 1440 with Black and Green away. The first sampled moving boat was already over Madrid on White. White kept Novosibirsk and Algiers while Pink flew. Enter on the enabled guest Continue dismissed the reward and both clients returned to play. Both had all eight 750-pixel-wide hand canvases, including Toronto, at button opacity 1.
- **Limits.** The White sampling call followed the host click immediately. It could miss the start. Background preview tabs sometimes skipped frames. The hashes measure canvas contents and cannot exclude a compositor flash, an obscuring layer or a change between samples. This was a first ride after claims with already loaded assets, without forced cache eviction.

## Identity and vote

In Table I staged the same January deal with the start-turn and wait-aliases stack, empty aliasesChosen and null active aliases. I focused and clicked each choice in order. The four seats accumulated once each. The portraits measured 220×264 and 264×317 CSS pixels. The name began 8 and 9.6 pixels below the canvas respectively. The larger crops retained Frank's anchor above the beard, June's two pins near the lower edge, Ellis's braid and Sylvie's full hat. Preview Enter did not advance the debug choices in my attempts. I did not establish whether those keys reached the page.

In a separate four-seat `january-upkeep` room with the same fittings, Basil held Pink at 1728 and Willa requested White at 1440. After approval the seat list kept Pia and Wes while the vote portraits used Basil and Willa. At 40×48 and 48×58 the hat shapes, pink bubble and red scarf distinguished the voters. The pin designs were indistinct. From Review, Tab focused Confirm finish. Enter showed Willa's ✓ Finish and focused Withdraw. Enter again restored Waiting and focused Finish upgrades. I repeated by click and saw the host count change from one of four to zero. Both documents fit their viewports. No final commitment.

All six root commands passed with Bun, including 204 tests. No source, controls or [motion](../design/motion.md) changed. This extends the [fit survey](portrait-surfaces.md), [placement](portrait-placement-check.md) and [swatch](swatch-handoff.md) checks. It does not cover every fit, chat, every decision or event portrait, reduced motion, replay, a campaign run or a new archive count.
