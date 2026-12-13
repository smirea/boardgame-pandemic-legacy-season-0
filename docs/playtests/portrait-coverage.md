# Fitted portraits outside the pilot frame

December 13, 2026 · `2d145c95` · F01 F02 C04 V02 V04

**Keep F01 open for garment framing.** In built Debug → Wardrobe, choose June → Greatcoat and leave Close-up off. The red scarf loses its tip in the [poster canvas](../../apps/ui/src/lib/agents/identity.svelte.ts) before the [mirror](../../apps/ui/src/lib/passports/FittingRoom.svelte) trims it further. I saw no missing fitted pin or detached mouth prop in these samples.

I checked the source plates with ImageMagick at alpha above 127. Projecting their horizontal bounds with the [garment offsets and scales](../../apps/ui/src/lib/agents/builderCatalog.ts) gives the following extents before the 860×1316 canvas clips to columns 0–859. For source column x the projection is `430 + 2 × (x − cx) × scale`.

| Fitting | Source columns | Projected columns | Lost detail |
| --- | --- | --- | --- |
| June · Greatcoat · female-wool | 2–427 | 18 to 868 | Right scarf tip |
| June · Bordeaux · female-bordeaux | 26–581 | −32 to 856 | Left elbow |
| Frank · Opera · male-velvet-1 | 3–562 | −12 to 1005 | Both sides, especially the peacock cape |

The same poster framing applies to Compare, Inspect outfit and travel posters and proofs. The mirror adds a second crop. With the debug header I measured 518×884 and 622×1060, which remove about 44 source pixels per side with centered cover. June’s Greatcoat had painted pixels from x19 through x859, so even the left sleeve loses ground. At full viewport height in Forge the 36% column implies about 64 pixels per side at both sizes, calculated from `(860 − 1316 × width / height) / 2`. I did not measure the live crop directly.

## Reproduction

Ran `bun run start` after the build, with two incognito previews on separate loopback origins and private signaling. Used 1440×932 and 1728×1117, switching host and guest sizes between rooms. Sampled document dimensions matched both viewports. Debug first, then Home → Continue → Import a backup → Host online. Each host requested Agent 1 and approved a guest for Agent 2. No earned saves.

Use two seats, seed 42 and the [January setup](portrait-final-check.md#reproduce-the-table) with all 48 cities stamped in all 12 books, including Atlanta. Keep Agent 1 and Agent 2 as seat names. Use these Allied fittings, distributing the seven pins across the books.

| Book | Look |
| --- | --- |
| Black | Frank, Topknot, Aviator, Boxed beard, Briar pipe, Anchor tattoo, Swallow and Rose |
| Green | June, Beehive, Cabaret, Tango rose, Gold hoops, Clipper and Paper crane |
| Pink | Ellis, Gold-bound locs, Greatcoat, Braided beard, Cigar and Inca sun |
| White | Sylvie, Aspen, Baltic, Bubblegum, Blue morpho and Pearl dragon |

Used `january-forge` for signatures. In `january-play` exchanged Black’s Counter-Intelligence with Airlift at player deck index 20. For the separate transmission vote, start from the January play milestone with the fittings and original deal, read 00-05 then 04-01 using the [file fixture](../../apps/ui/src/routes/debug/files/fixtures.ts) month, Legacy order, index and frame scope. This isolates the form on an artificial deal. Used stock `prologue-aliases` for temporary cards. Wardrobe validation and save parsing passed and `violations` returned empty for each. Loaded positions in Table & Turns with `__season0.loadSave`. Used DOM clicks and programmatic focus with preview key presses.

## From the cabinet to the signed review

- In Wardrobe I put all seven pins on Frank’s Aviator and June’s Cabaret separately. The last pin stayed above the glove and belt respectively. The pipe cleared the pin group and the rose met the mouth. At 1440, with Beehive, Emerald veil, hoops, rose and the two Green pins, the 860×1316 June · Cabaret preview in Compare → Outfits matched the mirror’s PNG data exactly. The grid had 204 cells plus the preview. Right then Enter fitted Ken. This compares the flat canvases before CSS cropping.
- At 1728 a private no-store proxy returned 503 for `face-june`. With Beehive, Cabaret, hoops, rose and both pins selected, Enter on Retry artwork left 42 marked canvases. Restoring the file and pressing Enter cleared all 42 and focused Close-up. I focused Retry programmatically from the document body. This exercises the first failed drawing’s fallback button. It does not establish a Tab return to a prior shelf control. At 1440 three immediate clicks on Emerald veil, Aspen and Emerald veil left the veil over the same face.
- In shared Forge, Marigold held Black at 1728 and Alexandria Montgomery held Green at 1440. Enter on Frank showed the assignment to Agent 1 and left June in place. Black switched to Grant. Without moving focus Green pressed Enter and got Frank with Green’s rose, Cabaret and two pins. Green released Frank by choosing June. Black reclaimed him. I reselected Beehive after the frame change reset the hair. Gold hoops had also cleared and stayed off for this signing.
- After both signed, focus reached Reserve 1. From Reserve 2 Enter could not take Ellis until the host chose Ken on Reserve 1. The focused name updated in place. Enter then put Ellis in Baltic with Bubblegum and White’s pins. Returned to Sylvie, restored Aspen and reclaimed Ellis on Pink. Both fitter names wrapped inside their buttons. Signing Pink then White by keyboard put Mercer and Hayes alongside Carter and Bennett. In the enlarged review canvases both Cabaret pins cleared the bottom and the pompom, braid and cigar remained visible. The review prints measured 220×264 and 264×317. File four passports then guest agreement reached the Legacy draw on both screens.

## During play

- **Chat and seats.** Both opened Room chat and sent with Enter. “Pipe ready” carried Marigold’s Frank and “Rose ready” carried Alexandria Montgomery’s June on both clients. The messages fit 424 and 509 pixel rows and focus stayed in the composer. At 40×48 and 48×58 the hair and props distinguished the speakers. After the guest left, the host covered Agent 2. Both seat rows showed the host in control and the transcript retained the two author labels. The returning guest saw both seats covered. I did not reclaim an original player ID.
- **Airlift.** Changed passengers in Debug Events, then opened Black’s card in Table and in the room. Sender and passenger heads measured about 40×41 and 48×49. Rapidly choosing 1 then 2 left the check beside 2. Played to Sydney with Enter. The guest log credited Agent 1 and showed Agent 2 in Sydney with four actions. Download backup and reimport through One screen retained the entry and fitted faces. In another Table pass put Ellis with locs, Greatcoat, braid and cigar on Black, Frank in Aviator on Pink and Emerald veil over June’s Beehive. The braid, cigar, veil and rose fit the 116×118 head prints. No pixels above half alpha touched their top or side edges.
- **Transmission.** Guest at 1440 proposed Airborne, host at 1728 proposed Animal Contact using Space, Tab and Enter. Each form showed the other person’s head beside their answer, June at about 29 pixels on the host and Frank at 24 on the guest. The strip named the voters. The guest withdrew and agreed by keyboard. Both logs recorded `animal-contact`. A document-wide query on the host still returned three extra 116×118 canvases with Agent 1, Agent 1 and Agent 2 labels. The last had the same PNG data as June’s proposal. I did not trace those nodes across room changes, so this comparison cannot establish their origin or prove agreement with the earlier Airlift print.
- **Temporary jobs.** [AliasChoice](../../apps/ui/src/lib/campaign/AliasChoice.svelte) uses four printed cards with holder text here. The guest could not take the host’s Research Assistant. The host exchanged it for Clinic Planner and returned that card. Focus stayed on Take Clinic Planner. The guest claimed it and the host saw Agent 2 beneath it. Taking Hospital Administrator started Turn 1. Both hands showed Temporary and each viewer saw the right occupation. This covers Prologue. The [shared burns](shared-burn-check.md) establish loss and return, leaving the all-burned setup and temporary replacement unverified here.

## Caller boundary

[AgentPortrait](../../apps/ui/src/lib/agents/AgentPortrait.svelte) also serves AliasChoice for issued identities, PlayerHand, Lobby, Seats, VoteStrip, PassportIdentity, CharacterBuilder, FittingRoom, TravelNotice, Proof and Poster. Debug Wardrobe and Travel Rewards also mount it directly. See [individual fits and Compare](portrait-surfaces.md), [corrected photos](portrait-placement-check.md), [votes and rewards](portrait-final-check.md), [identity choices and remote release](portrait-travel-check.md) and [recovery](portrait-recovery.md). Pawn’s [cutouts and corrected pilots](pilot-frame-check.md) and the swatch painter use the same layered art. I found no caller of `paintPassportBearer` in the UI source.

EventTable, DecisionSheet and RoomChat received the live samples above. No fitted close inspection here of Blueprint, Budget targets, GameTable’s person detail, every Lobby or approval portrait, other Event layouts or other decision forms. DOM clicks and programmatic focus leave pointer hit testing and end-to-end Tab order unverified. No new archive census, exhaustive permutations, compositor trace, cold network race, reduced-motion run, replay or campaign progression. No control or [motion](../design/motion.md) changed. All six root checks passed, including 210 tests.
