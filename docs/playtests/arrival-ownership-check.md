# Who keeps the stamp and who has seen the reward?

December 12 · Partial D03, F01–02, F05, M01 and V04 on local master `3193b9d8`. **Two open findings** affect personal New markers and keyboard focus. Both went to the lead.

I ran the built UI with `bun run start` on port 39763. I used Table & Turns first, then imported synthetic backups through Continue for One screen and a local WebRTC room. Host, guest and observer had separate disposable Chrome browser contexts. Sampled documents matched their 1440×932 or 1728×1117 viewport with no document scroll. The six root checks passed, including 186 logic tests. No player histories, external submissions or production relay.

## A cover inherits the owner's receipts

Start from `january-play`, seed 42, three people. Map Lin to seat 1 (Black) and host Rue to seat 2 (Green) using their browser player IDs. Leave Sol away in seat 3 (Pink). Fix the three faces. Give Green and Pink all 48 Allied entries and Black all except Atlanta, dated January attempt one. Run `recordSharedSections` and put Allied 1 in Washington. Join Dana as an observer.

1. Open Lin’s and Rue’s own wardrobes. Both show **Chamonix · New** and **Admiralty · New**. Focus Chamonix on Lin for over 750 ms. Only Lin loses that marker. Dana can inspect Lin’s passport without a Wardrobe button.
2. Have Dana request Sol. Rue approves, Lin declines and the seat stays away. Lin leaves the room. Dana now requests Lin and Rue approves. On Dana’s first visit to Lin’s wardrobe **Chamonix already lacks New**.
3. Dana fits Admiralty and presses Enter again to return it. Rue sees **Admiralty · New · Worn by Dr. Carter**, then **Admiralty · New**. Lin rejoins, can inspect but cannot dress, and requests the seat back. Rue’s approval alone leaves Dana in control. After Dana approves, Dana’s fitting closes and Lin can dress again. **Lin has lost New on Admiralty** without inspecting or fitting it.
4. Lin leaves again. Keep Rue’s own Dr. Bennett fitting open. Both pieces still say New. Open Seats, cover Lin and press Escape. Both markers disappear from the same fitting.

The [house rule](../wardrobe.md#travel-and-ownership) assigns receipts to the viewer. On this build the [session](../../apps/ui/src/lib/session/session.svelte.ts) projects the first controlled operative’s receipts and [Booklets](../../apps/ui/src/lib/campaign/Booklets.svelte) uses that operative for writes. Covering an earlier seat changes that key. On One screen, fitting and returning Admiralty on Lin cleared its marker for Rue too, as intended.

## Manual selection drops focus during signing

In `january-forge` with the same three seats, focus Lin, Tab to Rue and press Enter at 1728. Repeat from Rue to Sol at 1440. The new operative opens but focus lands on the document body. The next Tab starts at Close-up. Observed on One screen and also lost focus switching manually in Table & Turns and to a covered Sol online. Automatic handoff after a signature did focus the next signer.

In the room, Lin held keyboard focus on Walter while Rue took him from the spare. Enter left Jack selected. Rue returned to Helen. Walter stayed at x=928 at 1728, lost the holder label and accepted Lin’s next Enter. Lin fitted Aviator. After Lin approved Rue covering Sol, Rue claimed the displaced Jack for Sol. Signing Lin, Sol and Rue brought both controllers to Reserve 1 with Grant. Rue fitted Greatcoat, Lin saw **Fitted by Rue** and signed Dr. Hayes. Escape from inspecting the reserve in review returned to its card. Only Lin and Rue voted. Dana saw the next draw waiting. See [shared fits](wardrobe-shared-check.md) and [signature checks](signature-check.md) for conflicts and delayed signatures.

## What moved and what survived

- In the first fixture, Coordinate the Allied team to Atlanta in Table & Turns. No impression. Coordinate Lin there. Dr. Carter’s Allied stamp preceded Monte Carlo with Boston skipper, Québec fox and Highlands.
- In the room Rue controlled both Lin and Rue. Leave Dana’s keyboard focus on **Inspect Rue** before Rue moves Lin to Atlanta. At 1440 and 1728 the host’s booklet rose from about y=668 to 615 and 800 to 737 respectively, took ink and receded. The poster opened from a central slit. With reduced motion Dana’s page stayed at y=614 and 736 respectively with ink visible and the poster open on arrival. Continue returned Rue to Coordinate. While Dana used Inspect board, Rue pressed Undo. Return to reward disappeared and focus went back to Inspect Rue at both sizes.
- Repeat the move in the room, fit Highlands on covered Lin, save and reload the host, then reload Dana. Both saw Atlanta without a stamp or reward replay. The host still covered Lin and saw **Remove Highlands** on Dr. Carter’s page.
- On a separate One screen copy, Coordinate Lin to Atlanta and fit Highlands on Rue’s Dr. Bennett. Undo removed the piece. Repeating the arrival restored **Highlands · New**. Fit it on Rue again, then Coordinate Lin back through Washington to Atlanta. Both visits were repeats. No stamp or poster appeared over 4.3 seconds of sampled frames. Save and reload kept Highlands equipped on Rue.
- Separately, fit Aviator on Black in a fresh January turn, call `burnActiveAlias` with immediate return and stage Research Assistant as the replacement. Coordinate that temporary pawn to Los Angeles in debug at 1440 and One screen at 1728. Both returned focus to Coordinate without an impression. The downloaded save had the pawn there and zero entries across all twelve books. The burned page had no Wardrobe control. Green could not borrow Aviator.

## Changing the group

Use three-seat `january-upkeep`, seed 42, only Black and Green full Allied. Forfeit three points. In the retry lobby on One screen, add a fourth player, remove that player and Sol, then download. Zero shared sections. Replay January and download again. All six regions and the world now credit Black and Green, release Pink and White and carry January attempt two. Advance that copy to February’s lobby with `advanceThroughMonth` and forced loss. Import, add two players, give Lin White and start February. The downloaded wardrobe matched January’s retry exactly, including Allied counts of 48, 48, 0 and 0 in Black, Green, Pink, White order. All three downloads parsed and passed invariants.

## Engine coverage

A disposable, typechecked Bun sweep used `createGameSession` and legal dispatches on copies of `october-play`. Swap the active seat’s color into both seating and player data, fix seated faces and stage Allied 1 in Washington. Repeat for each of four colors × three affiliations at each size. Use seed 42 for two and four, 41 for three. At three with 42, Atlanta gave Mild Paralysis and correctly left nothing to undo.

| Each of 36 cases | Observed |
| --- | --- |
| Change to the target alias in Washington, drive the team to Atlanta, then drive the pawn | Zero entries until the pawn moved. One Atlanta entry dated October attempt one on the target page. A separate Atlanta → Washington → Atlanta run kept two entries. |
| Seed that affiliation full for seated colors except the target’s Atlanta, record shared sections and drive there | Two, three and four seats added six, four and two pieces respectively. Total stamps were 96, 144 and 192. Only the smaller groups recorded a shared world section. |
| Check the outfit with `reject`, then fit and send a receipt | Locked before arrival. Wrong seat, unseated viewer, simulated burned page and borrowing while worn refused. Also refused a reserve destination in the 24 smaller groups. After save parsing the wearer, teammate and observer projections had one, zero and zero receipts. |
| Add Clipper and undo the qualifying drive | Target back at 47. Outfit and receipt gone, pin retained, shared sections identical to the pre-drive copy. |

These were staged journeys and sampled frames. They supplement the [arrival interruptions](arrival-check.md), [art and unlock sweep](travel-check.md) and [opening alternatives](opening-check.md). They do not certify every illustration, every motion frame, audio, long-session performance, the full January mission or an earned campaign.
