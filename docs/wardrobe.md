# Passports and the shared wardrobe

**Original digital house rule.** Travel stamps and the cosmetic wardrobe are additions to this app. The physical game’s printed rules still govern occupations, specializations, assets, liabilities, cover, infection and alias changes. Dressing an alias costs no actions, gives no abilities and uses no asset slots.

## At the table

Choose a face in the fitting room when you first join, even if you join in a later month. The cabinet shows the entire available collection for that build, grouped by type. Hover or focus a piece to see the details and try it on the large portrait. Click to wear it. A check marks your current choice.

Choose **Open passport**, click the name to type an alias and select an available occupation. **Back to wardrobe** keeps your unfinished name, occupation and fittings. You can try different faces until you choose **Sign & seal passport**. Other players can work on their own booklets at the same time. All three aliases under one color keep that operative’s face and build. Each has its own hair, clothing and accessories. The day suit and hair belong to the person. The rest of the pieces come from one campaign wardrobe.

During play, double-click an operative’s portrait or use **Open Passport** on the inspection slip. You can also open the physical booklet on the desk and choose **Open dossier**. Select a cover to inspect another affiliation. Browsing and dressing leave your active alias unchanged. **Change alias** appears when the game allows the action at a safehouse.

1. **Visit a city.** On arrival, the traveling pawn’s active booklet gets one dated entry for that city. Another player can move you. Setup placement, passing over a city, returning to an already stamped city, switching aliases in place and traveling without a passport earn nothing. A Visa asset retains its printed movement effect. Holding that asset gives no stamp.
2. **Check your progress.** Open **Visas** to turn through the actual entries. **Regional tally** lists the 48 cities. Each color and affiliation has a separate register. For example, eight North American entries in Black Allied count as zero in Black Neutral.
3. **Finish a region.** Each of six completed regions releases one small piece into the shared wardrobe. The last of 48 cities also releases a tailored outfit. Twelve booklets can release 72 small pieces and 12 outfits, each exactly once. Every travel award fits both frames. Travel is the main source of additional cosmetics beyond the starting collection.
4. **Dress an alias.** Open **Wardrobe** and choose a booklet. Anyone with a compatible operative can take an available piece, including another player’s travel reward. Both cuts of the aviator jacket share one copy. A colored badge shows which booklet holds a piece. Inspect it to see the wearer’s name. Swapping pieces or choosing **Remove** or **Day suit** returns the previous piece immediately. Changing seats, changing active aliases and burning a cover leave fittings in place. Open the original booklet to return a piece.
5. **Find new gear.** Each player sees **New** until they choose a piece or inspect it with the pointer or keyboard for three quarters of a second in the active window. Opening the cabinet leaves unseen badges intact. Returning an item never reissues it. Solo play uses one viewer across all hands.

The host orders simultaneous requests. If two people click the same available piece, the first valid request gets it. Other players can read your dossier but cannot dress your aliases. Undoing an arrival also unwinds any awards that needed that stamp.

## Two or three operatives

You can earn all 84 pieces with any supported player count. Each booklet unlocks its own piece as soon as it qualifies. When every operative playing that month finishes the same region on the same affiliation, the remaining editions join the wardrobe too.

For example, at a two-seat table Black finishes Allied Asia and earns one piece. Green finishes Allied Asia and releases Green’s piece plus Pink’s and White’s. Pink and White still have empty registers. If both complete all 48 Allied cities, all four Allied outfits become available. Neutral and Soviet travel counts separately.

The seated operatives at the start of play determine the group, including in hotseat play. Disconnects and lobby changes cannot release pieces. At the start of a new game the new group also gets credit for regions already completed together. Once released, pieces stay available across changes of roster.

## Campaign data

[The catalog and fitting rules](../packages/game/src/wardrobe.ts) live in `@repo/game`. Each campaign stores one operative per color, three booklets per operative, and separate seen receipts by player ID. Each booklet stores its fitted IDs and the first arrival month and attempt for each canonical city ID. The engine checks personal progress with `earned` and collection access with `awardUnlocked`. Each shared section records the qualifying colors once, up to 21 entries across the campaign. On load, each entry must match the actual stamps for those colors.

[Movement](../packages/game/src/helpers.ts) records the traveler in `enterCity`. [The engine](../packages/game/src/engine.ts) validates signatures, ownership of the seat, frame restrictions, availability and receipts before applying a command. Changes travel with normal game state through reconnects, saves, JSON export and recordings. Solo uses the first seated player as the campaign viewer even when the active hand changes. The receipt list in a player view includes only that viewer.

Saves with travel registers retain their stamps, fittings and receipts. Saves from before group unlocks get credit for the saved roster on resuming a game, or when the next roster begins play between months. Saves from before travel registers retain gameplay progress and start with empty registers and the basic wardrobe. In the wardrobe of an already issued passport, selecting a face fixes it across all three aliases. You can try hair and gear first without committing to a face. The old browser-only illustrations and sample stamp histories cannot establish campaign travel or exclusive possession. The app leaves those local records unused. Previously recorded cities are only recoverable from actual moves in a recording.

See the [travel directive](design/directives/003-travel.md) for the visual direction and group reward examples.

## Previewing the collection

- `/debug/wardrobe-2d` puts every piece in the production cabinet. Black Allied has 48 sample entries and White Soviet starts with a borrowed item. A star marks an earned award and a padlock marks a locked award. Inspect a piece for its source, including the exact passport and region or full register. Selecting a claimed piece transfers it in the preview. Selecting a frame-specific piece can switch the model. These changes stay in the workbench.
- `/debug/character-builder` lets you try the three signing milestones with a four-seat table or solo hands.
- `/debug/passports` opens a sample dossier. Choose **Full equipment** for the larger loadout, then try the cover, contact, charges, visa leaves and tally.

## Adding a fitted piece

1. Give it a stable design name and slot in the [catalog](../packages/game/src/wardrobe.ts). The ID combines slot, design and finish. Frame limits are metadata on that one entry. Use a male restriction for facial hair. Keep the edition order and existing assignments stable across releases, since old saves derive unlocks from them. Keep cosmetic unlocks independent of printed story rewards.
2. Draw on transparent stock in the same three-quarter pose and lighting. For a coat named `linen`, place `male-linen.webp` and `female-linen.webp` in [riviera](../apps/ui/src/lib/agents/riviera/). Leave the head and neck open. Supply every eligible fit. There is no composite bitmap for a complete disguise.
3. Register both cuts in [builderCatalog.ts](../apps/ui/src/lib/agents/builderCatalog.ts). Each tailoring tuple gives collar center X, rim Y, half-width of the neck, depth of the opening, then lapel X and Y in garment pixels. The aviator design is `flight`. Hats use width, height and offsets in the same collar space. Pins use `pin-<design>.webp`. Glasses and facial hair use paths in [the portrait painter](../apps/ui/src/lib/agents/identity.svelte.ts).
4. For a new person, append a profile and cut labels, one transparent head per cut named by person and zero-based index, and a skin palette. Mark the two pupils and upper lip in the head image’s pixel coordinates. Preserve the order of existing cuts. The painter aligns those anchors, applies the collar fit and places glasses, facial hair, hat and pin. The passport, character poster, HUD, pilot and map standee share this painter.
5. Check the startup validations for unique IDs, complete awards, artwork and fit metadata. Inspect the full collection at `/debug/wardrobe-2d` on both frames, including short and tall hair, hats with glasses and open collars with pins. This workbench supplies sample progress to the production forge. Check the live forge, a signed passport and the transparent map cutout at 1440×900 and 1280×720. Verify campaign behavior through actual play and reload in the production build.
