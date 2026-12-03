# Sources

Workshop save and rulebook used for this archive. Nothing here is a substitute mod.

## Rulebook

- File: `source/rulebook-1j1ju.pdf`
- Fetched from `https://cdn.1j1ju.com/medias/d3/af/a2-pandemic-legacy-saison-0-rulebook.pdf`
- PDF 1.7, 16 pages, A4, dated 2020-12-06 in the file metadata
- Printed identity: Department of Sabotage Field Manual No. N4245.3, Pandemic Legacy Season 0, © 2020 Z-Man Games
- Page images are the PDF's own pages: a record points at `source/rulebook-1j1ju.pdf#page=<n>`
- The file has almost no text layer on the early pages. `rules/rulebook.md` is the cleaned manual with every rule sticker in its slot, plus attributed inline BGG errata and rule clarifications (preserving verbatim printed text). A comment before each sticker says which card unlocks it. The page images are the book before those stickers
- Publisher contents cross-check: `https://www.zmangames.com/game/pandemic-legacy-season-0/` (same component list as page 2)

## Workshop mod

- Steam workshop file `2618224591`, title "Pandemic Legacy Season 0 English Mod v2"
- Version in the description and the save: 1.17.1 (2023-02-18)
- Save date stored in the file: `2/18/2023 7:19:12 AM`. `EpochTime` 1676698176. TTS `VersionNumber` `v13.2.2`
- Download: Steam `GetPublishedFileDetails` `file_url` `https://cdn.steamusercontent.com/ugc/2057618944672246448/FF7C5056CCEB84172DBB5051B75F4AD57C26BCF9/` (1,725,692 bytes)
- The upload is one BSON document (the first four bytes are the document length). Stored as `source/workshop-2618224591.bson`
- `source/workshop.json` is that document decoded to JSON
- Asset URLs inside the save use `http://cloud-3.steamusercontent.com/ugc/...`. Those hosts return 403 to a plain fetch. The same path on `https://cdn.steamusercontent.com/ugc/...` returned every file. `media/url-map.json` keys are the original save URLs
- 500 unique asset URLs, 0 failures: 424 JPEG, 69 PNG, 7 OBJ
- The 15 card sheets (Tabletop Simulator `CustomDeck` faces and unique backs, up to 7250×7154 PNG) were split into `media/split/` and then deleted, about 700 MB. Every cell was checked against its crop of the sheet before deletion. To get a sheet back, fetch its URL from `media/url-map.json` on `cdn.steamusercontent.com`
- The images are for reading, not for the product. Files in `media/original/` are capped at 2000 px on the long edge and re-encoded (JPEG quality 85, PNG kept as PNG), so `bytes` in `url-map.json` is the downloaded size, not the stored one. Full resolution is the same URL on the CDN
- Card-sheet cells in `media/split/` are WebP at quality 85
- Not kept, each marked `dropped` in `url-map.json`: the secondary image `c9e4842e…png`, which no record uses, and the passport scratch states 2–11, which differ from state 1 only in the scratched pips their records list
- September helper workshop `2608806457` is not available (`GetPublishedFileDetails` result 9, no `file_url`). The PEARL compound tiles numbered 1–14 plus Entrance are already inside this mod's bag `0003`. They are labeled as that bag, not imported from the other workshop

## Not the corpus

- AppointedPie's original mod `2486331092` is credited by this mod and was not downloaded
- Tabletop Simulator Lua in the save (hotkeys, token reset, scripted setup) is not reproduced as rules

## BGG forum errata & rule clarifications

Attributed post-release errata, designer rulings, print typos, community consensus, and unresolved edge cases are merged directly into the canonical rule files so the archive stays a single source of truth: rulebook-level clarifications live inline in `rules/rulebook.md` wrapped in paired `<!-- clarification id="..." authority="..." attribution="..." url="..." -->` / `<!-- /clarification -->` comments, and component-specific clarifications live in the optional `clarifications` array of the matching `records/<id>.json` + `records/<id>.md` files. `scripts/gen-content.ts` strips the comment blocks from verbatim sticker text and emits both `RULEBOOK_CLARIFICATIONS` (44 entries) and per-sticker/per-record `clarifications` into `parsed.json` and `packages/game/src/content/archive.generated.ts`.

- **Scraped:** 2026-12-03 via Firecrawl `/v2/scrape` (`https://api.firecrawl.dev/v2/scrape`) against BGG game `314040` (`https://boardgamegeek.com/boardgame/314040/pandemic-legacy-season-0`)
- **Forum index:** All 10 pages of the Rules forum (`forums/66`, **486 threads** total), plus hot threads in General (`forums/65`) and Files
- **Threads scraped in full:** **57 threads** (**438 posts**), prioritized by errata, thumbs, and reply count—including all 3 pages (62 posts) of Matt Leacock's [Official Errata for Pandemic Legacy: Season 0](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), 54 additional Rules threads, and 2 rules-focused General threads; captures **10 direct designer posts** by Matt Leacock (`@mleacock`) and Rob Daviau (`@RobDaviau`) plus **1 relayed designer email ruling**
- **Authority tags:** `official-errata` (Matt Leacock's OP in BGG #2543098), `designer-ruling` (direct post by `@mleacock` or `@RobDaviau`), `relayed-designer-ruling` (designer email quoted on BGG), `verified-print-typo` (typo reported on BGG and verified verbatim against `docs/game/`), `community-consensus` (settled community reading consistent with the printed manual and records), `unresolved-edge-case` (genuine rulebook gap with no official ruling in scraped threads)

### Verified non-errata reported on BGG (checked against `docs/game/`)

- **Rulebook p. 15 *Overlooked Rules* (Share Intel):** Reminder that taking is allowed alongside giving; does not disable giving (p. 11) ([BGG #2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Operations Card 80 (`operations/i10`) referencing `DEBRIEF NUMBER 113`:** Not a typo—`debrief/113` instructs you to place Card 80 into the Intelligence File ([BGG #2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Debrief 215 (`debrief/215`) not granting Operations Card 69:** Not a typo—`legacy/08-11f` directs failing August Attempt 1 to `debrief/212`, which grants Operations Card 69 ([BGG #2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Door 23 (`door/23`) appearing unused:** Not a bug—`legacy/09-12` (PAUSE card at end of September Game 1) explicitly opens Door 23 ([BGG #2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Legacy Card `10-05b` (`legacy/10-05`) offering `4–6` on a `1–5` question:** Not a typo—the previous line adds `+1` if Operations Card 65 is in the Intelligence File ([BGG #2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

### Unscraped high-activity BGG Rules threads (coverage boundary)

Scraping stopped at thread 57 of 486 after Firecrawl's keyless free tier reached its daily credit cap (`HTTP 429`, `reason: "credits"`). Highest-signal remaining threads for a follow-up scrape:

- **Referenced in Official Errata (`2543098`):** [2631077](https://boardgamegeek.com/thread/2631077/interaction-of-a-role-with-another-game-effect-apr) (Electrician + Ops 54 Evasive; cited as official answer), [2560796](https://boardgamegeek.com/thread/2560796/april-pause) (April Pause / Debrief 156), [2574194](https://boardgamegeek.com/thread/2574194/july-spoilers-asset-question) (Shortwave Radio), [2582806](https://boardgamegeek.com/thread/2582806/july-spoiler-debrief-entry-question) (Ops 80 / Debrief 113), [2584345](https://boardgamegeek.com/thread/2584345/unknown-target-objectives-in-second-half-of-month) (Attempt 2 objective setup)
- **Top remaining Rules threads (5+ replies):** [3399097](https://boardgamegeek.com/thread/3399097/research-assistant) (Research Assistant, 15), [2552841](https://boardgamegeek.com/thread/2552841/asset-neutral-passports) (Asset - Neutral Passports, 13), [2541722](https://boardgamegeek.com/thread/2541722/incidents-threat-cards) (Incidents Threat Cards?, 11), [2579904](https://boardgamegeek.com/thread/2579904/prologue-confirm-how-dispatcher-role-works) (Dispatcher role, 10), [2559476](https://boardgamegeek.com/thread/2559476/may-question-how-to-correctly-complete-objective-s) (May objective, 10), [2609872](https://boardgamegeek.com/thread/2609872/identify-target-city-question) (Identify target city, 9), [2587034](https://boardgamegeek.com/thread/2587034/october-completed-objective-1-query-spoilers) (October Obj 1, 9), [2561412](https://boardgamegeek.com/thread/2561412/spoiler-june-question-about-recorded-flight) (June Recorded Flight, 9), [2538182](https://boardgamegeek.com/thread/2538182/spoiler-clarification-of-rules-related-to-tokens-a) (Tokens after September, 9), [2943091](https://boardgamegeek.com/thread/2943091/door-45-and-other-doors) (Door 45, 8), [2588323](https://boardgamegeek.com/thread/2588323/budgets-plus-spending-quick-question) (Budgets + Spending, 8), [2543326](https://boardgamegeek.com/thread/2543326/spoiler-october-rule-rs) (October Rule R/S, 8), [3451825](https://boardgamegeek.com/thread/3451825/question-about-identity-and-flights-to-cities) (Identity & flights, 7), [3344978](https://boardgamegeek.com/thread/3344978/run-out-of-action-tokens) (Run out of action tokens, 7), [2967883](https://boardgamegeek.com/thread/2967883/can-i-be-at-any-safehouse-to-assemble-team) (Assemble Team safehouse, 7), [2863959](https://boardgamegeek.com/thread/2863959/infrared-goggles-loophole) (Infrared Goggles, 7), [2630106](https://boardgamegeek.com/thread/2630106/no-spoilers-question-about-detailed-rules-timing-o) (Action card timing, 7), [2549972](https://boardgamegeek.com/thread/2549972/rule-e-spoiler-up-to-end-of-march) (Rule E, 7), [2541055](https://boardgamegeek.com/thread/2541055/do-i-setup-a-completed-objective-in-second-attempt) (Completed objective Attempt 2, 7), [2540004](https://boardgamegeek.com/thread/2540004/question-about-operations-card-50-spoiler) (Ops Card 50, 7), [2704159](https://boardgamegeek.com/thread/2704159/hassled-symptom) (Hassled + Symptom, 6), [2671917](https://boardgamegeek.com/thread/2671917/incident-and-restriction-blocking-objective-questi) (Incident & Restriction blocking objective, 6), [2617169](https://boardgamegeek.com/thread/2617169/question-about-a-cards-and-hand-limits-minor-spoil) (Cards & hand limits, 6), [2554392](https://boardgamegeek.com/thread/2554392/rule-g-and-questions-linked-to-this-rule-spoilers) (Rule G, 6), [3498481](https://boardgamegeek.com/thread/3498481/forged-papers-commercial-flight-reveal-or-discard) (Forged Papers, 5), [2580942](https://boardgamegeek.com/thread/2580942/action-tokens-mechanic-spoilers-for-december) (Action tokens December, 5), [2578895](https://boardgamegeek.com/thread/2578895/rule-q-and-rule-r-spoilers-through-september) (Rule Q & R, 5), [2544826](https://boardgamegeek.com/thread/2544826/event-card-timing-prologue-spoilers) (Event timing, 5), [2544058](https://boardgamegeek.com/thread/2544058/couple-of-debrief-book-error-spoiler) (Debrief book errors, 5)
