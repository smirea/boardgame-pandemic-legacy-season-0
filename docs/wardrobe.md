# Passports and the shared wardrobe

Travel stamps and the wardrobe are a digital house rule. A disguise costs no actions, gives no abilities and takes no asset slots. The printed game rules still govern cover, occupations, specializations, assets, liabilities, infection and alias changes.

## Dress and sign an alias

Open `/character-builder` for an in-memory signing table. Choose January, April or August, then choose a seat. Each operative has one face and three aliases. Each alias can wear its own disguise.

- Choose a face to see the hair, hats and accessories that fit. Men have their own haircuts, hats and facial hair. Women have their own hairstyles, hats and earrings. The cabinet leaves out locked pieces and pieces worn by another booklet.
- Hover or focus a piece to see it on the portrait. Its name appears beside the tile. For earned pieces, the tooltip names the traveler, the month and the completed region or passport. A red corner marks a new reward. Click the portrait to zoom.
- Click to wear a piece. Click a checked optional piece again to return it. Pick another haircut to change hair. Several pins can share a lapel. A pipe, cigar or bubble takes the mouth slot and leaves the other accessories in place.
- Open **Passport** at the top right. Edit the alias beside the photograph and choose **Change occupation** on the facing page. **Wardrobe** returns to the same disguise with both choices intact. The occupation stays available to everyone until a player signs.
- When choosing a first portrait, you can use a face pictured on an unclaimed spare. Your previous face moves to the spare. Other players keep their portraits. In an online fitting, **Fitted by** shows who last dressed the spare. If its photo changes before your signature arrives, check it and sign again.
- **Sign alias** fixes the face for all three affiliations. Before signing, changing faces returns incompatible pieces and keeps the rest of the disguise. A signed seat stays read-only during signing. Once the passport is issued, its owner can change clothes again.

Use Tab to move between trays, Left and Right to compare pieces, and Up and Down to move between shelves. Enter or Space fits a selection. Escape dismisses the active tooltip or returns one step. **Reset preview** or leaving the builder discards the sample table. The signed look travels with the operative in campaign saves and replays.

## Change a disguise or place an upgrade

Open a portrait at the table and pick an issued passport. Choose **Wardrobe** under the open booklet to change the outfit. Use **Passport** to see the updated photo. Looking at another booklet leaves the active alias in play.

During upgrades, choose an asset and its destination passport. The right page shows how the asset fits. Choose a city if required. The owner can go to **Wardrobe** and come back without losing that choice. **Place** charges the shared budget. **Upgrades** returns to the list without placing anything. Clothing changes are independent of spending and refunds.

Select a passport entry on the receipt to reopen it. Anyone spending the shared budget can preview an eligible destination. Only the player controlling the operative can change its clothes. Burned booklets stay closed to new fittings.

## Travel and ownership

1. **Arrive in a city.** The traveling pawn’s active booklet gets a dated entry on its first visit, including when another player moves that pawn. Passing over a city, setup placement, a repeat visit, switching aliases in place and traveling without a passport give no stamp. A Visa asset keeps its printed movement effect.
2. **Fill a register.** Each color and affiliation tracks 48 cities separately. Black Allied and Black Neutral can each earn a Paris stamp.
3. **Release a reward.** Completing a region releases one piece. Finishing the last of 48 cities also releases a full outfit. The 12 booklets yield 72 regional pieces, including 28 hairstyles, and 12 outfits. The Black Neutral and Black Soviet passports unlock Cabaret and Bordeaux respectively.
4. **Borrow and return.** The day suit and starting haircuts are always available. Everything else has one copy for the table. Both cuts of a jacket use that same copy. Fittings stay with their booklet across seat changes, alias changes and burned covers. Replacing or removing a piece immediately returns it to the collection. Removing one pin leaves the others in place.
5. **See what’s new.** Each viewer keeps a separate list. Wearing a new piece, or inspecting it for three quarters of a second with the window active, marks that piece seen. Opening the cabinet and watching an unlock animation leave the list alone. Solo play uses one viewer across all hands.

Only the player who controls a seat can dress it. The host accepts the first valid request for a contested piece. Undoing a qualifying arrival reverses the awards that depended on that stamp.

## Two or three operatives

All 84 rewards are available at every table size. Each booklet releases its own reward as soon as it qualifies. Once every seated operative completes the same region on the same affiliation, the other editions of that reward join the collection too. The same rule applies to a full passport.

For example, Black finishes Allied Asia and releases the paper crane. Green finishes Allied Asia and releases the jade drops, the topknot and the chignon. Pink and White keep their own stamp counts. The shared awards credit Black and Green and retain that date even if Pink or White later completes Asia.

The seated operatives at the start of play determine the group. Changing the lobby or disconnecting cannot release gear. When a new roster begins play, the group gets credit for sections it has already completed together. Released gear survives future changes of roster.

## Inspect the collection

- `/debug/wardrobe` shows the entire collection that fits the selected operative, including locked and borrowed pieces. The same fitting rules apply in the workbench and at the table. Black Allied has 48 example entries. White Soviet wears the aviator jacket. Inspect any piece for its source or wearer without modifying the campaign.
- **Compare** opens **Hats** with each operative’s 20 hairstyles, nine hats and a no-hat column. Switch to **Outfits** for the full cast. Hover or use arrows for a larger view, then select a combination to wear it. Close or press Escape to leave the selection unchanged.
- `/debug/passports` opens the same wardrobe on an editable sample booklet. Choose **Replay** to reset the example.
- `/debug/travel-rewards` lists every award and visa. Select a reward for its reveal or choose the traveler, city and final arrival. When the current traveler cannot wear a reward, the case shows the piece on felt.

## Campaign data

The [catalog](../packages/game/src/wardrobeCatalog.ts) maps each reward to a booklet and destination. The [fitting rules](../packages/game/src/wardrobe.ts) determine ownership and eligibility. [Movement](../packages/game/src/helpers.ts) records arrivals in `enterCity`. [The engine](../packages/game/src/engine.ts) validates fitting commands, signatures and receipts.

Wardrobe version 2 stores a haircut ID and an ordered pin list on each booklet. A shared section records the qualifying colors, released editions and date. A player view includes only that viewer’s receipts. [The upgrade](../packages/game/src/wardrobeUpgrade.ts) carries forward stamps, compatible gear and receipts. The default cut follows the face. Old alternate cuts map to starting hairstyles, and retired or incompatible pieces come off. A retired reward’s receipt follows its original booklet and destination. Older shared sections derive their date from the qualifying entries.

Saves from before travel registers start with the basic collection. On an issued passport with no fixed face, the first face selection fixes the operative. You can try gear before choosing. Sample data never grants campaign stamps.

See the [illustration and fit guide](design/operative-art.md) for new art and the [travel directive](design/directives/003-travel.md) for reward sequences.
