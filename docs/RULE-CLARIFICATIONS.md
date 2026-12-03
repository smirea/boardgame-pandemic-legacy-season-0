# BGG Rule Clarifications & Official Errata: Pandemic Legacy — Season 0

> [!WARNING]
> **Full campaign spoilers** — this document compiles official errata, designer rulings, verified print typos, and community rules clarifications from BoardGameGeek's [Pandemic Legacy: Season 0](https://boardgamegeek.com/boardgame/314040/pandemic-legacy-season-0) forums (Prologue through December), cross-referenced against the archived components in [docs/game/](game/) and [docs/game/rules/rulebook.md](game/rules/rulebook.md).

## Source & Scraping Coverage

- **Scraped:** 2026-12-03 via Firecrawl's `/v2/scrape` endpoint (`https://api.firecrawl.dev/v2/scrape`).
- **Forum index:** All 10 pages of the [Rules forum (`forums/66`)](https://boardgamegeek.com/boardgame/314040/pandemic-legacy-season-0/forums/66) (**486 threads** total), plus hot threads in General (`forums/65`) and Files.
- **Threads scraped in full:** **57 threads** (**438 posts**), prioritized by official errata, thumb count, and reply count:
  - All 3 pages (62 posts) of Matt Leacock's [Official Errata for Pandemic Legacy: Season 0](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0).
  - The top 54 additional Rules threads and 2 rules-focused General threads.
  - Captures **10 direct designer posts** by Matt Leacock (`@mleacock`) and Rob Daviau (`@RobDaviau`), plus **1 relayed email ruling** from Rob Daviau.
- **Coverage boundary:** Scraping stopped at thread 57 of 486 after Firecrawl's keyless free tier reached its daily credit cap (`HTTP 429`, `reason: "credits"`). The [Appendix](#appendix-unscraped-high-activity-bgg-rules-threads) lists the highest-activity unscraped threads (including 5 threads linked from the Official Errata discussion) for future follow-up.

### Authority Tags

- **`[Official Errata]`** — Listed by Matt Leacock in the opening post of [thread 2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0).
- **`[Designer Ruling]`** — Direct forum post by Matt Leacock (`@mleacock`) or Rob Daviau (`@RobDaviau`).
- **`[Relayed Designer Ruling]`** — Email reply from a designer quoted on BGG.
- **`[Verified Print Typo]`** — Typo reported on BGG and verified verbatim in [docs/game/](game/).
- **`[Community Consensus]`** — Settled community reading consistent with the rulebook and component archive.
- **`[Unresolved Edge Case]`** — Genuine gap in the printed rules with no official designer ruling in the scraped threads.

---

## 1. Official Errata & Verified Print Typos

| Component / Month | Issue & Official Correction | Authority | Source |
| --- | --- | --- | --- |
| **Rulebook p. 7** (*Liabilities and Getting Burned*) | The sentence *"When you start your next turn, choose a temporary alias. Use that temporary alias for the rest of that game."* should have been indented as part of the **burned (flame icon)** bullet only—it does **not** apply to discard-card or liability icons. | `[Official Errata]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0) |
| **February** (failed 1st attempt) | Infection cards created for undisrupted First Trial cities go into the Game End area at the end of Early February, but Rule B is not revealed until Early March setup. For **Late February**, leave those Infection cards in the Game End area (or reserve)—do **not** shuffle them into the Threat deck; exposed cities do not become active until March. | `[Official Errata]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), [2542052](https://boardgamegeek.com/thread/2542052/failed-first-half-of-february-question-about-new-r), [2531246](https://boardgamegeek.com/thread/2531246/question-about-failing-february-spoilers) |
| **April** ([`debrief/156`](game/records/debrief/156.md), Obj. 1 Failed) | Printed text says *"Create an Infection card for all three trial cities and place them in the Game End area"* without explicitly mentioning **Exposed City stickers**. Follow full Rule F (`Marking Exposed Cities`): place Exposed City stickers on all 3 failed trial cities as well as creating their Infection cards, matching the completed-trial debrief. | `[Verified Print Typo]` `[Community Consensus]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), [2539309](https://boardgamegeek.com/thread/2539309/failed-april-questions-spoilers), [2680148](https://boardgamegeek.com/thread/2680148/april-spoilers-failed-objective-1) |
| **June** (Operations Card 54 / [`operations/i36`](game/records/operations/i36.md), *EVALUATION: EVASIVE*) | Printed text reads *"You must discard an additional City card (of any affiliation) when you do the Identify Target City action."* Confirmed typo: should read **`(from any region)`**—any extra City card is valid. | `[Official Errata]` `[Designer Ruling]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), [2537497](https://boardgamegeek.com/thread/2537497/operations-card-54-clarification) |
| **June** ([`debrief/190`](game/records/debrief/190.md), Obj. 1 Failed) | Four trial cities are affected, not three. Text should read *"…now active in **four** new cities."* and *"Move all **four** City cards under the Disrupt Trial objective to the Player discard pile."* | `[Official Errata]` `[Verified Print Typo]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0) |
| **June** ([`debrief/206`](game/records/debrief/206.md), Obj. 1 Completed) | Same copy-paste typo as Debrief 190: reads *"Move all **three** City cards under the Disrupt Trial objective to the Player discard pile"* when there are **four** trial City cards. Move all four. | `[Verified Print Typo]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0) |
| **August** ([`debrief/100`](game/records/debrief/100.md), Obj. 1 Failed) | Two printed omissions/typos: (1) says *"Move all **three** City cards"* instead of **four** (unlike completed [`debrief/203`](game/records/debrief/203.md), which correctly says `all 4 City cards`); (2) omits explicit mention of placing **Exposed City stickers** (place Starting Intensity 2 Exposed City stickers per Rules F & G on all 4 cities). | `[Verified Print Typo]` `[Community Consensus]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0) |
| **August** (*Red Army Doctor* occupation) | Interaction when entering a Soviet city containing Disease cubes and/or a Contamination sticker: **you do not take any Symptom cards and you return all of your Symptom cards to the supply.** | `[Official Errata]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), [2550957](https://boardgamegeek.com/thread/2550957/question-about-an-interaction-august-spoilers) |
| **September** ([`debrief/178`](game/records/debrief/178.md), Obj. 1 Failed) | Printed first sentence (*"Turn each city where the trial was NOT disrupted into an Exposed City…"*) is a copy-paste error from earlier months. Should read **"Turn each trial city into an Exposed City (following the rules for Marking Exposed Cities)."** September's trial objective is all-or-nothing (cannot partially disrupt). | `[Official Errata]` `[Relayed Designer Ruling]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), [2536236](https://boardgamegeek.com/thread/2536236/september-objective-question-spoilers) |
| **September** ([`debrief/230`](game/records/debrief/230.md), Obj. 1 Completed) | Does not explicitly instruct you to destroy the 3 unused Starting Intensity 3 Infection cards when all North American trials are stopped/prevented. No further trials occur; leave them unused / destroy them. | `[Community Consensus]` | [2536236](https://boardgamegeek.com/thread/2536236/september-objective-question-spoilers) |
| **October** ([`legacy/10-03`](game/records/legacy/10-03.md) & [`legacy/10-04`](game/records/legacy/10-04.md)) | Both cards print the header **`OCTOBER OBJECTIVE 2`**. `10-04b` (*Hunt Down the Soviet "Exporter"*) should be **`OCTOBER OBJECTIVE 3`**. | `[Verified Print Typo]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0) |
| **Passport scratch-offs** (physical production note) | First-printing foil circles are unusually hard to scratch without tearing the grey paper underneath (blank spaces closely match the foil color). All copies share identical fixed cover tracks per pawn color × affiliation (archived in `docs/game/records/passport/`). | `[Official Errata]` `[Community Consensus]` | [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), [2541438](https://boardgamegeek.com/thread/2541438/can-cover-be-blank-or-faulty), [2537291](https://boardgamegeek.com/thread/2537291/burned-cover-not-scratching-off-spoiler-picture-wh) |

### Frequently Reported Non-Errata (Verified Against `docs/game/`)

- **Rulebook p. 15 *Overlooked Rules* ("Share Intel allows you to take a card"):** This reminds players that *taking* is legal in addition to *giving*—it does **not** remove the ability to give a card (Rulebook p. 11 and reference card remain authoritative). (`[Community Consensus]`, [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Operations Card 80 (`operations/i10`) referencing `DEBRIEF NUMBER 113`:** Not a typo—[`debrief/113`](game/records/debrief/113.md) is the entry that puts Card 80 into the Intelligence File; Card 80 is recording that clue rather than instructing you to read 113 again. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Debrief 215 (`debrief/215`) not granting Operations Card 69:** Not a typo—when you fail August Attempt 1, `legacy/08-11f` directs you to [`debrief/212`](game/records/debrief/212.md), which grants Operations Card 69 if you failed *Bug the Control Center*. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Door 23 (`door/23`) appearing unused:** Not a bug—[`legacy/09-12`](game/records/legacy/09-12.md) (PAUSE card read at the end of September Game 1) explicitly opens Door 23. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **Legacy Card `10-05b` (`legacy/10-05`) offering outcome `4–6` on a `1–5` question:** Not a typo—the previous line adds `+1` to your response if Operations Card 65 is in your Intelligence File, making `6` reachable. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

---

## 2. Core Rules, Turn Structure, Actions & Events

### Turn order is fixed clockwise
- **`[Community Consensus]`** — There are no "rounds" in Pandemic Legacy: Season 0. After randomizing the starting player at Setup Step 11, turns strictly proceed clockwise to the player on the left for the entire game. ([2567557](https://boardgamegeek.com/thread/2567557/player-turn-order-fixed))

### Allied card two-action flight to any city
- **`[Community Consensus]`** — Holding a single Allied City card lets you reach any city on the board in 2 actions: (1) **Commercial Flight** (reveal the Allied card without discarding it to fly there), then (2) **Unrecorded Flight** (discard that same Allied card to fly to any city, including Soviet cities). ([2467330](https://boardgamegeek.com/thread/2467330/link-to-rules))

### Acquire Targets completes one objective per action
- **`[Community Consensus]`** — Each **Acquire Targets** action resolves exactly **one** objective. If active teams are simultaneously positioned to satisfy two different objectives (or if you want to resolve a known objective before deciding whether to gamble on an unknown-target objective), you choose which single objective to target per action. ([2697812](https://boardgamegeek.com/thread/2697812/no-spoilers-acquire-targets-question-prologue-poin))

### Funding & newly unlocked Event cards
- **`[Community Consensus]`** — Newly unlocked Event cards are always added to the **selectable pool** of Event cards, never straight into the Player deck for free. At Setup Step 7, you choose Event cards from the pool equal to your current funding level (minimum `1`, maximum `10`; first time funding would exceed `10`, cap at `10` and open Door 14). ([2610440](https://boardgamegeek.com/thread/2610440/no-spoilers-regarding-funding-and-new-events), [2467330](https://boardgamegeek.com/thread/2467330/link-to-rules))

### Encoded Messages (`legacy/01-08`) & Symptom cards
- **`[Designer Ruling]`** (`@mleacock`, 2021-09-02) — *Encoded Messages* ("Choose 2 players. They select 1 card from their hands and swap them.") swaps 1 card from each player's hand simultaneously (City or Event cards are legal), **but you CANNOT swap Symptom cards**. ([2714718](https://boardgamegeek.com/thread/2714718/january-spoilers-event-card-question), superseding earlier community discussion in [2660439](https://boardgamegeek.com/thread/2660439/april-spoilers-card-interaction-question))

---

## 3. Incidents, Escalations, Surveillance & Safehouses

### Incidents can chain onto the same city repeatedly
- **`[Designer Ruling]`** (`@mleacock`, 2020-10-25) — Unlike disease Outbreaks (Rule Z), Incidents have **no per-city limit** within a chain. If an Incident draws a Threat card whose Incident effect (e.g. *Sleeper Cells Activate*) places a 4th agent in the same city again, another Incident occurs in that city, placing another Incident token, costing cover again if no safehouse is present, and drawing another bottom Threat card. ([2528005](https://boardgamegeek.com/thread/2528005/how-many-times-do-incidents-chain), [2567922](https://boardgamegeek.com/thread/2567922/confirming-we-understand-incident-chaining-rules))
- **`[Community Consensus]`** — Incidents never advance the Threat Level track (only Escalation cards do), and Incidents do not spread agents to adjacent cities unless the drawn bottom Threat card's Incident text says so. ([2528005](https://boardgamegeek.com/thread/2528005/how-many-times-do-incidents-chain))

### *RECOGNIZED* Incident ("Region X or Region Y")
- **`[Designer Ruling]`** (`@mleacock`, 2021-01-06) — On Threat cards reading *"Players in [Region X] or [Region Y] (that are not in a safehouse) each lose 1 cover"*, the **"or"** is inclusive (not a player choice between regions):
  - Every player in Region X loses 1 cover.
  - Every player in Region Y loses 1 cover.
  - Players inside a safehouse are immune. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

### *TEAMS COMPROMISED* Incident ("Shift … to Washington")
- **`[Designer Ruling]`** (`@RobDaviau`, 2020-10-29) — *"Shift each team in a city with surveillance (that is not in a safehouse) to Washington"* moves every affected team **directly to Washington** regardless of distance (not 1 step toward Washington). ([2530672](https://boardgamegeek.com/thread/2530672/teams-compromised-incident-ability))

### *SAFEHOUSE COMPROMISED* Incident vs. permanent safehouses
- **`[Community Consensus]`** — Permanent safehouses (including Washington) are **not** immune to *Safehouse Compromised* Incidents. Remove the safehouse token for the remainder of the current game; because the permanent safehouse sticker stays on the board, the safehouse is placed back during Setup Step 2 of the next game. ([2563236](https://boardgamegeek.com/thread/2563236/permanent-safehouses-plus-incidents))

### Surveillance stickers can cover Counter-Surveillance stickers
- **`[Designer Ruling]`** (`@RobDaviau`, 2020-10-21) — Counter-Surveillance stickers do **not** permanently lock or protect a surveillance circle. A Counter-Surveillance sticker reduces the city's surveillance by 1, and a future Surveillance sticker placed at Game End Step 2 **can cover up a Counter-Surveillance sticker** (up to the city's cap of 3 active surveillance icons). ([2525823](https://boardgamegeek.com/thread/2525823/rules-question-no-spoilers-can-surveillance-cover), [2552914](https://boardgamegeek.com/thread/2552914/can-you-place-a-surveillance-sticker-over-top-a-co))

### Escalation Step 2 drawing a city that already has agents
- **`[Unresolved Edge Case]`** — Normally, a city drawn from the bottom of the Threat deck during Escalation Step 2 (*"Place three agents in that city"*) has 0 agents. However, `Followed` liabilities (or moving an Incident token onto an undrawn city followed by *Sleeper Cells Activate*) can place 1+ agents there beforehand. Season 0's rulebook omits Pandemic / Season 1's cap-and-outbreak clause, and Matt Leacock did not post a ruling when asked in the Errata thread. Community players default to Pandemic / Season 1 behavior: **add agents up to 3 total and trigger 1 Incident** (with alternative readings being no incident or 1 incident per overflow agent). ([2567095](https://boardgamegeek.com/thread/2567095/escalation-card-place-3-agents), [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

---

## 4. Characters, Aliases, Cover, Occupations & Assets

### Medical Conference Coordinator (Allied occupation)
- **`[Designer Ruling]`** (`@mleacock`, 2020-11-30) — *"As an action, you may move a team or a different player's pawn up to 3 cities away from its current city. (The team/pawn does not enter any cities in between.)"*
  - Not limited to once per turn: you may spend multiple actions on the same turn to move the **same** team or pawn repeatedly (e.g., up to 9 spaces for 3 actions).
  - You cannot use this ability on your own pawn.
  - Because the moved pawn/team teleports and **does not enter intermediate cities**, it skips intermediate Disease cubes / Contamination Symptoms and does **not** clear Pursuit tokens in skipped intermediate cities—only the destination city counts as entered. ([2549749](https://boardgamegeek.com/thread/2549749/question-about-medical-conference-coordinator), [2623323](https://boardgamegeek.com/thread/2623323/rule-k-spoilersmay-ish))

### Red Army Doctor (Soviet occupation)
- **`[Official Errata]`** — When entering a Soviet city that has Disease cubes and/or a Contamination sticker, you **do not take any Symptom cards** and you **return all of your Symptom cards to the supply**. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0), [2550957](https://boardgamegeek.com/thread/2550957/question-about-an-interaction-august-spoilers))
- **`[Community Consensus]`** — Using **Change Alias** in a Soviet safehouse to switch to the Red Army Doctor does **not** count as "entering" that city; likewise, exiting an Infiltration site does not count as entering the city. ([2550957](https://boardgamegeek.com/thread/2550957/question-about-an-interaction-august-spoilers))

### Shortwave Radio (Asset)
- **`[Community Consensus]`** — *"You may do the Identify Target City action from any safehouse (regardless of region)."* Only removes the requirement to be in a safehouse inside the target region; you must still discard **3 City cards matching the unknown target's region**. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

### "Contacts" asset category
- **`[Community Consensus]`** — Late-campaign instructions that reference a **"Contact"** refer to Assets originally grouped under the `"Contacts"` header on the sticker sheets (assets depicting a person tied to a chosen city). Once peeled onto a passport, the sticker itself does not repeat the word "Contact." ([2815383](https://boardgamegeek.com/thread/2815383/where-is-contacts-defined))

### Action tokens (Rule E) availability
- **`[Community Consensus]`** — When Rule E is introduced in April (Box 0007), only specific Neutral cover occupations initially generate Action tokens (later Events, Assets, and PEARL rooms also grant them). Having no way for other characters to generate them right away in April is normal. ([2536543](https://boardgamegeek.com/thread/2536543/start-of-april-have-we-missed-something-spoilers))

---

## 5. Trials, Exposed Cities, Disease Cubes, Contamination & Symptoms

### Disrupt Trial (Rule L) is resolved in one single action
- **`[Community Consensus]`** — In February, April, June, and August, you cannot disrupt trial cities piecemeal across turns. The **Disrupt Trial** action requires an active team in at least 1 trial city and **immediately completes the entire objective** (triggering its debrief right away). Any trial cities that have an active team at that moment are saved; all other trial cities in that objective become Exposed Cities. ([2551482](https://boardgamegeek.com/thread/2551482/understanding-disrupt-action-minor-spoiler), [2534728](https://boardgamegeek.com/thread/2534728/february-objective-question-mild-spoiler), [3428668](https://boardgamegeek.com/thread/3428668/clarification-on-new-february-disrupt-trial-action), [2568971](https://boardgamegeek.com/thread/2568971/spoiler-june-objective-question))

### September Disrupt Trial is all-or-nothing
- **`[Relayed Designer Ruling]`** (Rob Daviau via email, quoted 2021-01-10) — Unlike earlier months, September Objective 1 ([`legacy/09-03`](game/records/legacy/09-03.md)) requires disrupting **all** remaining North American trial cities simultaneously (or preventing them via PEARL's Loading Dock). You **cannot** partially disrupt 1 or 2 trial cities in September. ([2536236](https://boardgamegeek.com/thread/2536236/september-objective-question-spoilers))

### Exposed Cities vs. Disease Cubes vs. Contamination Stickers
- **`[Community Consensus]`** — Three distinct concepts often conflated:
  1. **Exposed City (Rules F & G):** Only created when a MEDUSA trial is not disrupted. You write the city on a blank Infection card (put in the Game End area) and apply an Exposed City sticker (matching the card's starting intensity). **Outbreaks spreading Disease cubes to adjacent cities do NOT make those neighbors Exposed Cities and do NOT create Infection cards for them.**
  2. **Contamination Sticker (Rule BB, Box 0001):** Applied at Game End to every city holding 1+ Outbreak tokens (max 1 Contamination sticker per city).
  3. **Taking Symptom Cards (Rules H & J):** Entering a city with 1+ Disease cubes gives **1** Symptom card; entering a city with a Contamination sticker gives **1** additional Symptom card (so a city with both gives **2** Symptom cards). Entering an **Exposed** city that has **0** Disease cubes and **no** Contamination sticker gives **0** Symptom cards. ([2798069](https://boardgamegeek.com/thread/2798069/how-does-infection-exposure-contamination-etc-work), [2660566](https://boardgamegeek.com/thread/2660566/confirming-i-understand-april-spoilers-mechanic-co), [2596934](https://boardgamegeek.com/thread/2596934/spolier-question), [2535120](https://boardgamegeek.com/thread/2535120/have-i-missed-a-rule-sticker-start-of-april-spoile))
- **`[Community Consensus]`** — Being moved into a city with Disease cubes or Contamination by another player's ability or an Event card still counts as entering that city and triggers Symptom card(s) (except explicit exemptions: Rule P exiting an Infiltration site, and Medical Conference Coordinator's skipped intermediate cities). ([2798069](https://boardgamegeek.com/thread/2798069/how-does-infection-exposure-contamination-etc-work))

### Infection cards during Setup (Rule B) & regular Threat cards
- **`[Community Consensus]`** — Under Setup Step 5 (Rule B), named Infection cards are placed faceup straight into the **Threat discard pile** *after* Step 4's initial 9 Threat card draws—they are **not** shuffled into the Threat deck before Step 4, so they enter play only after the first Escalation intensifies the discard pile onto the deck. ([2702882](https://boardgamegeek.com/thread/2702882/rule-b-setup-question-spoiler), [2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **`[Community Consensus]`** — Creating an Infection card for a city does **not** remove its original Threat card; both cards remain in the Threat deck (regular Threat card adds an agent; Infection card adds a Disease cube). ([2761263](https://boardgamegeek.com/thread/2761263/spoilers-for-februarymarch-remove-cards), [2572691](https://boardgamegeek.com/thread/2572691/clarification-feb-through-april-spoilers))
- **`[Community Consensus]`** — Destroy unused blank Infection cards when instructed by the month's debrief/legacy cards; later trials supply fresh blank Infection cards with higher starting intensities. If you disrupted every early trial, having zero Exposed cities and zero Disease cubes on the board through March–May is completely normal. ([2876597](https://boardgamegeek.com/thread/2876597/end-of-februarystart-of-march-questions-spoilers-c), [2536543](https://boardgamegeek.com/thread/2536543/start-of-april-have-we-missed-something-spoilers), [2775904](https://boardgamegeek.com/thread/2775904/pandemic-legacy-season-0-february-objectives-spoil), [2798069](https://boardgamegeek.com/thread/2798069/how-does-infection-exposure-contamination-etc-work))

### Chronic Infection stickers & *RELAPSE* (`legacy/09-11`)
- **`[Community Consensus]`** — Chronic Infection stickers on the front of a passport are only acquired if players sabotage MEDUSA delivery inside PEARL during September. If your group never received Chronic Infection stickers, `RELAPSE` still gets drawn/discarded normally with 0 Symptoms taken. ([2609603](https://boardgamegeek.com/thread/2609603/spoiler-question-card-09-11a-end-of-september), [2798069](https://boardgamegeek.com/thread/2798069/how-does-infection-exposure-contamination-etc-work))

### Unresolved Symptom & Outbreak-End edge cases
- **`[Unresolved Edge Case]`** — Three Symptom edge cases raised in the Errata thread have no official designer ruling in the scraped threads: (1) whether exhausting the Symptom card supply does nothing or ends the game (Rule AA only lists Outbreak tokens and Disease cubes, not Symptom cards); (2) whether a cover-scratch "discard a Player card" icon can discard a Symptom card (Symptom card text only forbids discarding for exceeding hand limit, and Symptom cards are not Player cards); (3) what happens if a player already holding 7 Symptom cards enters a city with a Disease cube. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **`[Unresolved Edge Case]`** — When a game ends immediately under Rule AA because the Outbreak token supply is empty during an Outbreak, the rulebook states *"The game ends immediately"*, leaving open whether cubes from that triggering outbreak finish spreading (relevant only for Contamination/end-of-game effects, though Rule BB adds Contamination only where Outbreak tokens sit). ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

---

## 6. Pursuit Tokens (Rules K & X — May & October)

### Maximum 1 Pursuit token per city
- **`[Designer Ruling]`** (`@RobDaviau`, 2020-10-30) — During Escalation Step 4 (Rule X), Pursuit tokens spread to adjacent cities, with a maximum of **1 Pursuit token per city** (cities already holding a Pursuit token do not receive additional tokens). ([2531607](https://boardgamegeek.com/thread/2531607/start-of-may-spoilers-rules-question))

### Active teams both remove and block Pursuit tokens
- **`[Community Consensus]`** — Under Rule K, whenever an active team enters (or is assembled in) a city with a Pursuit token, immediately remove that Pursuit token—you can clear multiple Pursuit tokens across multiple cities in a single turn (not restricted to Mop Up). Under Rule X, a city occupied by an active team **does not receive** a Pursuit token during Escalation Step 4 spread. ([2623323](https://boardgamegeek.com/thread/2623323/rule-k-spoilersmay-ish))

---

## 7. Infiltration & PEARL Compound (Rules P, Q, R, S, U, V — June–December)

### Crossing Security tokens requires matching ALL symbols
- **`[Designer Ruling]`** (`@mleacock`, 2020-11-13) — When crossing into an adjacent room under Rule Q (*Infiltrate*), you must reveal card(s) matching **all** Security tokens on that crossing (not just 1 of them). Revealed cards are **not discarded**—you only need them in your hand. ([2540432](https://boardgamegeek.com/thread/2540432/june-rule-question-spoilers), [2750144](https://boardgamegeek.com/thread/2750144/june-question-spoiler-in-june), [2547090](https://boardgamegeek.com/thread/2547090/rules-about-a-mission-in-june-spoilers))

### Restricted actions while inside an Infiltration site
- **`[Community Consensus]`** — Rule Q states you may only perform `Infiltrate` and `Enter/Exit Infiltration Site` (plus objective-specific actions printed for a room, and `Unlock Hatchway` once Rule U is added). General alias *"as an action"* powers (such as retrieving a Soviet card from the Player discard pile) **cannot** be used while your pawn is inside an Infiltration site. ([2647487](https://boardgamegeek.com/thread/2647487/spoilers-for-august-rule-question))

### Stepping between rooms, exiting, and *Get Out!* (Rule V)
- **`[Community Consensus]`** — Moving through **each** room inside an Infiltration site costs 1 action, even if that room and its Security tokens were already revealed on an earlier turn. To exit manually during your actions step, you must be in the `ENTRANCE` room and spend 1 action (Rule P). At the end of Mop Up, **Get Out!** (Rule V) shifts your pawn back to the Infiltration city if your pawn is **anywhere** inside the Infiltration site—you cannot stay deep inside PEARL between turns. ([2659493](https://boardgamegeek.com/thread/2659493/questions-about-rules-p-q-and-v-september-spoil), [2809334](https://boardgamegeek.com/thread/2809334/rule-v-question-with-spoilers))

### Resetting Security tokens between games
- **`[Community Consensus]`** — Per the last sentence of Rule Q, all Security tokens inside an Infiltration site (including PEARL) reset facedown at the start of every new game with an Infiltration objective. ([2570907](https://boardgamegeek.com/thread/2570907/reset-shield-tokens-in-pearl))

### Hatchways & Tunnels (Rules U & S — November–December)
- **`[Community Consensus]`** — Under Rule U (*Unlock Hatchway*), you only need to see the hatchway in your current room to discard City cards totaling 10+ keypad value and place a Tunnel sticker—you do **not** need the far room to already be revealed. ([2615278](https://boardgamegeek.com/thread/2615278/november-rules-question-rule-u-spoilers))
- **`[Community Consensus]`** — Under Rule S (*Infiltration Update*), *"reveal any 1 City card"* means **any single City card** in your hand—not specifically a card with keypad number `1`. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

### PEARL Records Room vs. Archive (September)
- **`[Community Consensus]`** — September's PEARL infiltration objective targets the **Records Room** (located under the same dossier tile as the Archive) and is reachable in September without vent/tunnel rules (Rule U). ([3765892](https://boardgamegeek.com/thread/3765892/september-objective-1-a-how-do-we-determine-the-ta))

---

## 8. Objectives, Repeating Months, Game End & Campaign Files

### Immediate debrief reading & Game End objective failure
- **`[Community Consensus]`** — Read an objective's Completed or Failed debrief **immediately** when it resolves during play (for example, when an objective rewards adding its City card to your hand, you get that card right away to use during the rest of the game). Any objectives still incomplete when the game ends are marked `Failed` and their Failed debriefs are read during Game End Step 1 (*Check Objectives*)—**including on the first attempt of a month** (you cannot dodge Failed debrief consequences by leaving objectives undone on Attempt 1). ([2682777](https://boardgamegeek.com/thread/2682777/march-debrief-question-spoilers), [2540734](https://boardgamegeek.com/thread/2540734/at-what-point-do-i-consider-an-incomplete-objectiv), [2697805](https://boardgamegeek.com/thread/2697805/july-objective-help-spoilers))

### Setting up a repeated month (Attempt 2 after FAILING Attempt 1)
- **`[Community Consensus]`** — Starting in May (when there are 3 objectives), any objective completed on Attempt 1 starts marked `COMPLETE` on Attempt 2: do **not** place City cards under that already-completed objective during Attempt 2 setup, and do **not** re-trigger its Completed debrief bonus. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))
- **`[Community Consensus]`** — Failed unknown-target objectives that remain active for Attempt 2 are set up fresh with a newly randomized target City card from the Player deck. Failed Disrupt Trial and Bug Control Center objectives are **not** retried directly—their Failed debrief / PAUSE card replaces them with follow-up Operations objectives (such as quarantining an exposed city). ([2467330](https://boardgamegeek.com/thread/2467330/link-to-rules), [2697805](https://boardgamegeek.com/thread/2697805/july-objective-help-spoilers), [2680148](https://boardgamegeek.com/thread/2680148/april-spoilers-failed-objective-1), [2539309](https://boardgamegeek.com/thread/2539309/failed-april-questions-spoilers))

### Game End Step 5: Budgetary units are a communal pool
- **`[Community Consensus]`** — Budgetary units (`number of characters played + 1 if all objectives complete`) form a **single communal pool** for the group (not per player). If two humans play two characters each (4 characters total), treat the game as a 4-player game (`4` base units, or `5` if all objectives complete). ([2531320](https://boardgamegeek.com/thread/2531320/game-end-step-5-spend-budget))

### Intelligence & Personnel File answers are permanent
- **`[Community Consensus]`** — Once you record an answer on a card placed in the Intelligence File or Personnel File (e.g., guessing MEDUSA's deployment method), you **cannot** retroactively edit that answer in a later month after learning new information. ([2543098](https://boardgamegeek.com/thread/2543098/official-errata-for-pandemic-legacy-season-0))

---

## Appendix: Unscraped High-Activity BGG Rules Threads

The 486-thread Rules forum index was scraped in full, but scraping thread bodies paused at 57 threads due to Firecrawl's keyless daily credit limit. The following unscraped threads are either **referenced directly in the Official Errata discussion** or are the **highest-reply remaining rules threads** worth scraping in a future pass:

### Directly Referenced in Official Errata (`2543098`)
- [Interaction of a role with another game effect (April & June spoilers)](https://boardgamegeek.com/thread/2631077/interaction-of-a-role-with-another-game-effect-apr) — *Electrician + Operations Card 54 (Evasive) interaction; cited in Errata post #43 as containing an official answer* (3 replies)
- [April Pause?](https://boardgamegeek.com/thread/2560796/april-pause) — *Debrief 156 / April failed trial Exposed City stickers* (1 thumb, 3 replies)
- [July spoilers asset question](https://boardgamegeek.com/thread/2574194/july-spoilers-asset-question) — *Shortwave Radio card region requirement* (7 replies)
- [July Spoiler; Debrief Entry Question](https://boardgamegeek.com/thread/2582806/july-spoiler-debrief-entry-question) — *Operations Card 80 / Debrief 113* (3 replies)
- [Unknown target objectives in second half of month](https://boardgamegeek.com/thread/2584345/unknown-target-objectives-in-second-half-of-month) — *Repeating month objective setup* (9 replies)

### Highest-Reply Unscraped Rules Threads (6+ Replies)
- [Research Assistant](https://boardgamegeek.com/thread/3399097/research-assistant) (15 replies)
- [Asset - Neutral Passports](https://boardgamegeek.com/thread/2552841/asset-neutral-passports) (13 replies)
- [Incidents Threat Cards?](https://boardgamegeek.com/thread/2541722/incidents-threat-cards) (11 replies)
- [Prologue - Confirm how dispatcher role works](https://boardgamegeek.com/thread/2579904/prologue-confirm-how-dispatcher-role-works) (10 replies)
- [May question - how to correctly complete objective (spoilers)](https://boardgamegeek.com/thread/2559476/may-question-how-to-correctly-complete-objective-s) (10 replies)
- [Identify target city question](https://boardgamegeek.com/thread/2609872/identify-target-city-question) (9 replies)
- [October Completed Objective 1 Query - Spoilers!](https://boardgamegeek.com/thread/2587034/october-completed-objective-1-query-spoilers) (9 replies)
- [Spoiler - June question about Recorded Flight](https://boardgamegeek.com/thread/2561412/spoiler-june-question-about-recorded-flight) (9 replies)
- [(Spoiler) Clarification of rules related to tokens after September](https://boardgamegeek.com/thread/2538182/spoiler-clarification-of-rules-related-to-tokens-a) (9 replies)
- [Door 45 ? And other doors…](https://boardgamegeek.com/thread/2943091/door-45-and-other-doors) (8 replies)
- [Budgets + Spending (quick question)](https://boardgamegeek.com/thread/2588323/budgets-plus-spending-quick-question) (8 replies)
- [Spoiler - October - Rule R/S?](https://boardgamegeek.com/thread/2543326/spoiler-october-rule-rs) (8 replies)
- [Question about identity and flights to cities](https://boardgamegeek.com/thread/3451825/question-about-identity-and-flights-to-cities) (7 replies)
- [Run out of action tokens?](https://boardgamegeek.com/thread/3344978/run-out-of-action-tokens) (7 replies)
- [Can I be at any safehouse to Assemble Team?](https://boardgamegeek.com/thread/2967883/can-i-be-at-any-safehouse-to-assemble-team) (7 replies)
- [Infrared Goggles Loophole?](https://boardgamegeek.com/thread/2863959/infrared-goggles-loophole) (7 replies)
- [Question about detailed rules timing of action cards](https://boardgamegeek.com/thread/2630106/no-spoilers-question-about-detailed-rules-timing-o) (7 replies)
- [Rule E (Spoiler up to End of March)](https://boardgamegeek.com/thread/2549972/rule-e-spoiler-up-to-end-of-march) (7 replies)
- [Do I setup a completed objective in second attempt at month?](https://boardgamegeek.com/thread/2541055/do-i-setup-a-completed-objective-in-second-attempt) (7 replies)
- [Question about Operations Card 50 spoiler](https://boardgamegeek.com/thread/2540004/question-about-operations-card-50-spoiler) (7 replies)
- [Hassled + Symptom](https://boardgamegeek.com/thread/2704159/hassled-symptom) (6 replies)
- [Incident and Restriction Blocking Objective - Question with Spoilers September](https://boardgamegeek.com/thread/2671917/incident-and-restriction-blocking-objective-questi) (6 replies)
- [Question about a cards and hand limits. (Minor Spoilers April)](https://boardgamegeek.com/thread/2617169/question-about-a-cards-and-hand-limits-minor-spoil) (6 replies)
- [Rule G, and questions linked to this rule (spoilers if you are not in june yet)](https://boardgamegeek.com/thread/2554392/rule-g-and-questions-linked-to-this-rule-spoilers) (6 replies)
- [Forged Papers commercial flight - reveal or discard card?](https://boardgamegeek.com/thread/3498481/forged-papers-commercial-flight-reveal-or-discard) (5 replies)
- [Action tokens mechanic *spoilers for December*](https://boardgamegeek.com/thread/2580942/action-tokens-mechanic-spoilers-for-december) (5 replies)
- [Rule Q and rule R. (Spoilers Through September)](https://boardgamegeek.com/thread/2578895/rule-q-and-rule-r-spoilers-through-september) (5 replies)
- [Event Card Timing (Prologue Spoilers)](https://boardgamegeek.com/thread/2544826/event-card-timing-prologue-spoilers) (5 replies)
- [couple of debrief book error? !SPOILER!](https://boardgamegeek.com/thread/2544058/couple-of-debrief-book-error-spoiler) (5 replies)
