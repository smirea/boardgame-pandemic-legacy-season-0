# Digital readings · card and voice progress

**Full campaign spoilers.** Read [AGENTS.md](../../AGENTS.md) in full on entry, on handoff and immediately after every compaction before resuming. Blind players should close this file.

December 12, 2026 · T07, G01–03, G09, F02. [Editorial direction](directives/010-digital-readings.md) · [Tutorial audit](../playtests/tutorial-check.md) · [Verification](#4-verification).

**January 01-01** now goes from Coop’s greeting straight to **Create aliases**. Each player dresses their operative, names their alias, chooses an available occupation and signs. The last signature opens 01-02 on everyone’s screen. The [printed example](reference/january-printed-instructions.png) is available for comparison.

**Operations 50–59** show the evaluation name, its rule and the Restriction stamp separately. The [evaluation paper](../playtests/assessment-print.md) uses the rule from the game pack once and keeps the numbered back.

## How to read this file

The rows retain the IDs and recommendations from the Neon Medium review of the original material. **Rev** means the source was examined individually. **Impl** means the decision has a route in the shipped content, presentation or existing rule. See the verification section for which routes were played, simulated or checked against data. A checked row does not certify a human listening pass.

| Original inventory | Keep | Trim | Act | Skip | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Legacy cards, both sides | 6 | 38 | 100 | 6 | 150 |
| Story lines, voiced and written | 215 | 3 | 3 | 2 | 223 |
| Cast preview lines, one shared with the story | 1 | 0 | 0 | 8 | 9 |
| Unreferenced audio | 0 | 0 | 0 | 4 | 4 |

- **KEEP** preserves a meaningful line, discovery or rule.
- **TRIM** removes table handling, handwriting directions or an unearned lead-in. The retained words and action are listed together.
- **ACT** hands control to a form, object or decision, or lets the game apply the effect directly.
- **SKIP** leaves this material out of live play. The debug cast still has its eight exclusive samples. The original faces and transcriptions stay in [Originals](directives/009-originals.md).

The card verdict describes the main change. Each face and individual line can have its own verdict. Of 150 Legacy records, 45 carry dialogue, three can present an assessment result and one can announce Relapse. **101 require no separate reading screen.** An automatic card can still add an objective, introduce new Events, open a package or trigger an irreversible decision.

Review [dispositions](../../apps/ui/src/lib/story/dispositions.ts), [player-facing copy](../../apps/ui/src/lib/story/digital.ts), [the presentation sequence](../../apps/ui/src/lib/session/presentation.ts) and [voice generation](../../scripts/gen-voices.ts) together when changing a row.

## 1. Legacy Deck Records (150 / 150)

Every record in `docs/game/records/legacy/` and `pack.legacyArchive`, audited on both Front (`F`) and Back (`B`).

| Stable Ref | Verdict | F / B | Rev | Impl | Preserve / Cut / Digital Replacement |
| --- | --- | --- | :---: | :---: | --- |
| `legacy/00-01` | `TRIM` | SKIP / KEEP | [x] | [x] | Cut F (`PART 1 / Read page 3 aloud`) — Page 3 now opens directly as `campaign/intro` before the first mission (`00-01` or skipped `01-01`). Keep B Coop briefing (`legacy-00-01`) with tutorial phrase anchors. |
| `legacy/00-02` | `SKIP` | SKIP / — | [x] | [x] | Cut F (`Draw next 2 cards`, debrief & board-reference reminders). App deals objectives and auto-triggers debriefs. |
| `legacy/00-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F shuffling prose. Engine auto-picks hidden Europe city & adds Prologue Obj 1 to Objectives rail. |
| `legacy/00-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F flip prose. Engine adds Prologue Obj 2 (Novosibirsk) directly to Objectives rail. |
| `legacy/00-05` | `TRIM` | KEEP / TRIM | [x] | [x] | Keep F Coop quote (`legacy-00-05`) & B Coop's Notes questions. Cut `"Place this card in your Intelligence file"` and auto-file to Intelligence File. |
| `legacy/01-01` | `ACT` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`STOP`) & both B instruction paragraphs. Preserve Coop's single short quote (`legacy-01-01`), hand directly to `CharacterBuilder` in seat order for each alias + passport signature, then auto-advance to `01-02`. |
| `legacy/01-02` | `KEEP` | KEEP / — | [x] | [x] | Keep F Coop January briefing (`legacy-01-02`). |
| `legacy/01-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F flip prose. Engine adds Jan Obj 1 (Santiago + São Paulo) to Objectives rail. |
| `legacy/01-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F Asia-deck shuffling prose. Engine auto-picks hidden Asia city & adds Jan Obj 2 to Objectives rail. |
| `legacy/01-05` | `TRIM` | KEEP / ACT | [x] | [x] | Keep F Coop intro (`legacy-01-05`). Replace B bubble-sheet & filing prose with `psych-questions` (Q1–3) UI, auto-filed to Personnel File. |
| `legacy/01-06` | `ACT` | SKIP / ACT | [x] | [x] | Omit the pause and setup instructions. Show the four new Events (01-07 through 01-10) together before the budget. They join the setup pool automatically. |
| `legacy/01-07` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Bureaucratic Entanglements` to Event pool (compact unlock arrival, no Legacy reading modal). |
| `legacy/01-08` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Encoded Messages` to Event pool. |
| `legacy/01-09` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Weekend Rendezvous` to Event pool. |
| `legacy/01-10` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Scramble Teams` to Event pool. |
| `legacy/02-01` | `TRIM` | SKIP / KEEP | [x] | [x] | Cut F (`STOP`). Keep B Coop February briefing (`legacy-02-01`). Teach Disrupt on the trial spread, after Rule L. |
| `legacy/02-02` | `ACT` | ACT / — | [x] | [x] | Cut F door-open & reference-sheet prose. `GameBox` opens Doors `L` & `35` directly and updates reference cards. |
| `legacy/02-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F Africa-deck setup prose. Engine deals 3 face-up Africa trial cities & adds Feb Obj 1 to Objectives rail. |
| `legacy/02-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F North America shuffling prose. Engine picks hidden NA city & adds Feb Obj 2 to Objectives rail. |
| `legacy/02-05` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B 4-step exposure prose. Engine + `GameBox` expose undisrupted cities, destroy unused blanks, discard trial cities. |
| `legacy/02-06` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #1. Engine writes exposed city or `GameBox` destroys unused blank. Never shown as a reading. |
| `legacy/02-07` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #2. Same as `02-06`. |
| `legacy/02-08` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #3. Same as `02-06`. |
| `legacy/02-09` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B router text. `GameBox` opens Door `12`, auto-triggers `debrief/163` if failing, adds `02-10` Event. |
| `legacy/02-10` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Diversion` to Event pool. |
| `legacy/03-01` | `TRIM` | SKIP / TRIM | [x] | [x] | Cut F (`STOP`) & B `"OPEN 0001 and read its contents"`. Keep Coop March briefing (`legacy-03-01`), then hand directly to `GameBox` Box `0001`. |
| `legacy/03-02` | `ACT` | ACT / ACT | [x] | [x] | Cut F Pacific Rim shuffling prose. Engine picks hidden PR city & adds Mar Obj 1 to Objectives rail. |
| `legacy/03-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F flip prose. Engine adds Mar Obj 2 (Prague, 2 active teams) to Objectives rail. |
| `legacy/03-04` | `TRIM` | TRIM / ACT | [x] | [x] | Keep F Coop quote (`legacy-03-04`), cut `"Fill out the other side... Personnel file"`. Replace B with `psych-questions` (Q4) UI. |
| `legacy/03-05` | `KEEP` | KEEP / — | [x] | [x] | Keep F Coop bridge quote (`legacy-03-05`) leading into `AssessmentSlip` tally. |
| `legacy/03-06` | `ACT` | ACT / ACT | [x] | [x] | Replace F/B Psych Eval #1 scoring table & lookup (`D143`/`D207`/`D228`) with digital `AssessmentSlip` tally + auto-route to debrief & Personnel File. |
| `legacy/03-07` | `TRIM` | SKIP / TRIM | [x] | [x] | Label Coop’s sheet March debrief. Keep his quote and the three-use rule. Each use adds one extra setup Event. The budget goes into Reserve. |
| `legacy/03-08` | `ACT` | ACT / — | [x] | [x] | Cut F router prose. `GameBox` opens Doors `A` & `13` and adds `03-09` Event. |
| `legacy/03-09` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `One Quiet Night` to Event pool. |
| `legacy/04-01` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`STOP`) & B `"Check one box and place in Intelligence file"`. Keep Coop quote (`legacy-04-01`) and hand directly to `transmission-report` UI. |
| `legacy/04-02` | `TRIM` | TRIM / — | [x] | [x] | Keep F Coop April briefing (`legacy-04-02`), cut `"OPEN 0007 and read its contents"`. Hand directly to `GameBox` Box `0007` (which triggers Neutral `create-aliases`). |
| `legacy/04-03` | `TRIM` | TRIM / — | [x] | [x] | Keep F Coop MEDUSA warning (`legacy-04-03`), cut `"Right Now Open doors H 29 J 40 / add Symptom & Infection cards"`. `GameBox` opens H/29/J/40 and stocks reserve. |
| `legacy/04-04` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Mild Paralysis` auto-added to reserve by `04-03`. No Legacy reading modal. |
| `legacy/04-05` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Difficulty Breathing` auto-added to reserve by `04-03`. |
| `legacy/04-06` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Lack of Coordination` auto-added to reserve by `04-03`. |
| `legacy/04-07` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Slurred Speech` auto-added to reserve by `04-03`. |
| `legacy/04-08` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Tremors` auto-added to reserve by `04-03`. |
| `legacy/04-09` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Slow Response Time` auto-added to reserve by `04-03`. |
| `legacy/04-10` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Tingling Limbs` auto-added to reserve by `04-03`. |
| `legacy/04-11` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Blurred Vision` auto-added to reserve by `04-03`. |
| `legacy/04-12` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Memory Loss` auto-added to reserve by `04-03`. |
| `legacy/04-13` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Weakness` auto-added to reserve by `04-03`. |
| `legacy/04-14` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Persistent Headache` auto-added to reserve by `04-03`. |
| `legacy/04-15` | `ACT` | ACT / ACT | [x] | [x] | Symptom `Radiating Back Pain` auto-added to reserve by `04-03`. |
| `legacy/04-16` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #1 (April). Engine/GameBox handles exposure/destruction automatically. |
| `legacy/04-17` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #2 (April). Same as `04-16`. |
| `legacy/04-18` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #3 (April). Same as `04-16`. |
| `legacy/04-19` | `ACT` | ACT / ACT | [x] | [x] | Cut F SA trial setup prose. Engine deals 3 SA trial cities & adds Apr Obj 1 to Objectives rail. |
| `legacy/04-20` | `ACT` | ACT / ACT | [x] | [x] | Cut F Europe shuffling prose. Engine picks hidden Europe city & adds Apr Obj 2 to Objectives rail. |
| `legacy/04-21` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B router prose. `GameBox` opens Doors `11`, `16`, `18`, auto-triggers `debrief/227` if failing, adds Events `04-22..23`. |
| `legacy/04-22` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Undocumented Actions` to Event pool. |
| `legacy/04-23` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Extended Time` to Event pool. |
| `legacy/05-01` | `TRIM` | SKIP / TRIM | [x] | [x] | Cut F (`STOP`) & B inline `"If Discretionary Budget is in reserve, destroy it"`. Keep Morris takeover & Cooper eulogy (`legacy-05-01`), then trigger `GameBox` tear of `03-07` if present. |
| `legacy/05-02` | `TRIM` | TRIM / — | [x] | [x] | Keep F Morris May briefing (`legacy-05-02`), cut `"OPEN 0004 and read its contents"`. Hand directly to `GameBox` Box `0004`. |
| `legacy/05-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F pursuit setup prose. Engine places Pursuit token in Johannesburg & adds May Obj 1 to Objectives rail. |
| `legacy/05-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F flip prose. Engine adds May Obj 2 (Istanbul + Peking) to Objectives rail. |
| `legacy/05-05` | `ACT` | ACT / ACT | [x] | [x] | Cut F SA shuffling prose. Engine picks hidden SA city & adds May Obj 3 to Objectives rail. |
| `legacy/05-06` | `TRIM` | TRIM / ACT | [x] | [x] | Keep F Morris 1-line intro (`legacy-05-06`), cut `"Take your Transmission Method report... turn over"`. Replace B lookup (`D121`/`D154`/`D135`/`D213`) & destroy prose with engine auto-routing. |
| `legacy/05-07` | `TRIM` | TRIM / ACT | [x] | [x] | Keep Morris’s introduction and ask the team to agree. Replace the printed form and filing instructions with questions 5–7. |
| `legacy/05-08` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B router prose. `GameBox` opens Door `15`, triggers `debrief/177` if failing, adds Event `05-09`. |
| `legacy/05-09` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Border Security` to Event pool. |
| `legacy/06-01` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`STOP`) & B Ops 62/63 lookup (`D189`/`D200`/`D221`). Keep Morris intro (`legacy-06-01`), then engine auto-routes to matching debrief. |
| `legacy/06-02` | `TRIM` | TRIM / — | [x] | [x] | Keep F Morris June briefing (`legacy-06-02`), cut `"OPEN 0006 and read its contents"`. Hand directly to `GameBox` Box `0006`. |
| `legacy/06-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F Europe trial setup prose. Engine deals 4 Europe trial cities & adds Jun Obj 1 to Objectives rail. |
| `legacy/06-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F Ops 70/71 & Security token setup prose. Engine sets up Sabik's Safehouse blueprint & adds Jun Obj 2 to Objectives rail. |
| `legacy/06-05` | `ACT` | ACT / ACT | [x] | [x] | Cut F Asia shuffling prose. Engine picks hidden Asia city & adds Jun Obj 3 to Objectives rail. |
| `legacy/06-06` | `TRIM` | KEEP / ACT | [x] | [x] | Keep F Morris intro (`legacy-06-06`). Replace B Likert form & filing prose with `psych-questions` (Q8–9) UI. |
| `legacy/06-07` | `ACT` | ACT / ACT | [x] | [x] | Replace F/B Psych Eval #2 scoring table & lookup (`D122`/`D133`/`D197`) with `AssessmentSlip` tally + auto-route to debrief & Personnel File. |
| `legacy/06-08` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B (`Draw next 4 cards and continue reading`). Engine + `GameBox` handle trial exposure & blanks directly. |
| `legacy/06-09` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #1 (Intensity 1). Handled automatically by engine/`GameBox`. |
| `legacy/06-10` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #2 (Intensity 1). Same as `06-09`. |
| `legacy/06-11` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #3 (Intensity 1). Same as `06-09`. |
| `legacy/06-12` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #4 (Intensity 1). Same as `06-09`. |
| `legacy/06-13` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B router prose. `GameBox` opens Doors `O`, `36`, `17`, `22`, triggers `debrief/116` if failing, adds Event `06-14`. |
| `legacy/06-14` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Trial Vaccine` to Event pool. |
| `legacy/end-of-part-1` | `SKIP` | SKIP / SKIP | [x] | [x] | Pure cardboard deck divider (`WARNING! END OF PART 1`). Never shown in digital play. |
| `legacy/07-01` | `TRIM` | SKIP / TRIM | [x] | [x] | Cut F (`PART 2 / STOP`) & B `"OPEN 0008 and read its contents"`. Keep Morris July briefing (`legacy-07-01`), then hand to `GameBox` Box `0008`. |
| `legacy/07-02` | `ACT` | ACT / ACT | [x] | [x] | Cut F pursuit setup prose. Engine places Pursuit token in Los Angeles & adds Jul Obj 1 to Objectives rail. |
| `legacy/07-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F flip prose. Engine adds Jul Obj 2 (Warsaw + Madrid) to Objectives rail. |
| `legacy/07-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F Africa shuffling prose. Engine picks hidden Africa city & adds Jul Obj 3 to Objectives rail. |
| `legacy/07-05` | `TRIM` | KEEP / ACT | [x] | [x] | Keep F Morris intro (`legacy-07-05`). Replace B Likert form (Q10–11, preserving Q11 `[REDACTED]`) & filing prose with `psych-questions` UI. |
| `legacy/07-06` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B router prose. `GameBox` opens Doors `T`, `37`, `25`, `30`, triggers `debrief/108` if failing, adds Event `07-07`. |
| `legacy/07-07` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Spectrum Interference` to Event pool. |
| `legacy/08-01` | `TRIM` | SKIP / TRIM | [x] | [x] | Cut F (`STOP`) & B `"OPEN 0002 and read its contents"`. Keep Morris August briefing (`legacy-08-01`), then hand to `GameBox` Box `0002` (triggers Soviet `create-aliases`). |
| `legacy/08-02` | `ACT` | ACT / ACT | [x] | [x] | Cut F Asia trial setup prose. Engine deals 4 Asia trial cities & adds Aug Obj 1 to Objectives rail. |
| `legacy/08-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F Ops 72/73 & Security token setup prose. Engine sets up Sabik's HQ blueprint & adds Aug Obj 2 to Objectives rail. |
| `legacy/08-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F NA shuffling prose. Engine picks hidden NA city & adds Aug Obj 3 to Objectives rail. |
| `legacy/08-05` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #1 (Intensity 2). Handled automatically by engine/`GameBox`. |
| `legacy/08-06` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #2 (Intensity 2). Same as `08-05`. |
| `legacy/08-07` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #3 (Intensity 2). Same as `08-05`. |
| `legacy/08-08` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #4 (Intensity 2). Same as `08-05`. |
| `legacy/08-09` | `ACT` | ACT / ACT | [x] | [x] | Replace F/B Psych Eval #3 scoring table & lookup (`D153`/`D127`) with `AssessmentSlip` tally + auto-route to debrief & Personnel File. |
| `legacy/08-10` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`PAUSE`) & B `"Check 1 box and place in Intelligence file"`. Keep Morris intro (`legacy-08-10`) and hand directly to `deployment-report` UI. |
| `legacy/08-11` | `ACT` | ACT / — | [x] | [x] | Cut F router prose. `GameBox` opens Doors `20`, `21`, `26` and triggers `debrief/212` if failing. |
| `legacy/09-01` | `TRIM` | SKIP / TRIM | [x] | [x] | Cut F (`STOP`) & B `"OPEN 0003 and read its contents"`. Keep Morris September briefing (`legacy-09-01`), then hand to `GameBox` hidden Box `0003` reveal. |
| `legacy/09-02` | `KEEP` | KEEP / — | [x] | [x] | Keep F Morris September final-trials & PEARL loading-dock briefing (`legacy-09-02`). |
| `legacy/09-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F NA trial setup prose. Engine deals 3 NA trial cities & adds Sep Obj 1 to Objectives rail. |
| `legacy/09-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F PEARL Security token setup prose. Engine sets up PEARL blueprint & adds Sep Obj 2 (Records Room) to Objectives rail. |
| `legacy/09-05` | `ACT` | ACT / ACT | [x] | [x] | Cut F Pacific Rim shuffling prose. Engine picks hidden PR city & adds Sep Obj 3 to Objectives rail. |
| `legacy/09-06` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #1 (Intensity 3). Handled automatically by engine/`GameBox`. |
| `legacy/09-07` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #2 (Intensity 3). Same as `09-06`. |
| `legacy/09-08` | `ACT` | ACT / — | [x] | [x] | Blank Infection card #3 (Intensity 3). Same as `09-06`. |
| `legacy/09-09` | `TRIM` | KEEP / ACT | [x] | [x] | Keep F Morris intro (`legacy-09-09`). Replace B Likert form (Q12) & filing prose with `psych-questions` UI. |
| `legacy/09-10` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B conditional Relapse prose. Engine checks chronic infections and either adds `09-11` to Player discard or triggers `GameBox` tear of `09-11`. |
| `legacy/09-11` | `ACT` | ACT / — | [x] | [x] | When someone has a Chronic Infection, explain Relapse as it enters the discard. Otherwise go straight to tearing up the card. |
| `legacy/09-12` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B router prose. `GameBox` opens Door `23`, triggers `debrief/220` if failing, adds Event `09-13`. |
| `legacy/09-13` | `ACT` | ACT / — | [x] | [x] | Auto-add Event `Decryption Book` to Event pool. |
| `legacy/10-01` | `TRIM` | SKIP / KEEP | [x] | [x] | Cut F (`STOP`). Keep B Morris October briefing (`legacy-10-01`). |
| `legacy/10-02` | `ACT` | ACT / ACT | [x] | [x] | Cut F PEARL setup prose. Engine sets up PEARL & adds Oct Obj 1 (Medical Ward) to Objectives rail. |
| `legacy/10-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F flip prose. Engine adds Oct Obj 2 (Johannesburg, 2 active teams) to Objectives rail. |
| `legacy/10-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F pursuit setup prose. Engine places Pursuit token in London & adds Oct Obj 3 (printed "OBJECTIVE 2" on source) to Objectives rail. |
| `legacy/10-05` | `TRIM` | KEEP / ACT | [x] | [x] | Keep F Morris final-probation quote (`legacy-10-05`). Replace B Q12 + Ops 65 lookup (`D199`/`D110`) with `AssessmentSlip` tally + auto-route. |
| `legacy/10-06` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`PAUSE`) & B `"RIGHT NOW Open door 27"`. `GameBox` opens Door `27`, keep Morris quote (`legacy-10-06`), hand directly to `free-infrared-goggles` choice UI. |
| `legacy/11-01` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`STOP`) & B `"Read Operations card: 76"`. Keep Sabik's folded note (`legacy-11-01`), then auto-present `operations/76` and `sabik-offer` vote. |
| `legacy/11-02` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`PAUSE`) & B `"Destroy all of your restrictions. Raise your funding by 2."`. Keep Morris full-agent speech (`legacy-11-02`), then trigger `GameBox` restriction tear & funding +2. |
| `legacy/11-03` | `TRIM` | TRIM / TRIM→ACT | [x] | [x] | Keep Morris’s briefing. Drop “One more thing.” Let GameBox open U, 39, 42 and S. Only Help from Sabik triggers D231. |
| `legacy/11-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F PEARL setup prose. Engine sets up PEARL & adds Nov Obj 1 (Manufacturing Facility) to Objectives rail. |
| `legacy/11-05` | `ACT` | ACT / ACT | [x] | [x] | Cut F Allied shuffling prose. Engine picks hidden Allied city & adds Nov Obj 2 (no Identify) to Objectives rail. |
| `legacy/11-06` | `ACT` | ACT / ACT | [x] | [x] | Cut F pursuit setup prose. Engine places Pursuit token in Sydney & adds Nov Obj 3 to Objectives rail. |
| `legacy/11-07` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B (`Open Door 28 / Destroy 0005 without opening it / recyclable paper`). `GameBox` opens Door `28` and runs Box `0005` destruction directly. |
| `legacy/12-01` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`STOP`) & B Deployment Report lookup (`D126`/`D209`/`D140`/`D120`). Keep Morris 1-line intro (`legacy-12-01`), then engine auto-routes to matching debrief. |
| `legacy/12-02` | `KEEP` | KEEP / KEEP | [x] | [x] | Keep both F & B Morris December briefing as two voiced lines on their own sheets (`legacy-12-02-morris`, then `legacy-12-02`). No manual card-flip needed. |
| `legacy/12-03` | `ACT` | ACT / ACT | [x] | [x] | Cut F PEARL setup prose. Engine sets up PEARL & adds Dec Obj 1 (Laboratory) to Objectives rail. |
| `legacy/12-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F pursuit setup prose. Engine places Pursuit token in San Francisco & adds Dec Obj 2 (Capture Sabik) to Objectives rail. |
| `legacy/12-05` | `ACT` | ACT / ACT | [x] | [x] | Cut F Control Center shuffling prose. Engine picks hidden Control Center city & adds Dec Obj 3 (no Identify) to Objectives rail. |
| `legacy/12-06` | `TRIM` | SKIP / TRIM | [x] | [x] | Cut F (`PAUSE`) & B physical rules (`Even if FAILING... Do not spend budgetary units. Continue reading.`). Keep brief stand-down beat (`legacy-12-06`) before epilogue. |
| `legacy/12-07` | `SKIP` | ACT / — | [x] | [x] | Cut F epilogue lookup table (`D243`/`D247`/`D245`/`D252`). Engine routes directly to the earned closing debrief. |
| `legacy/12-08` | `ACT` | ACT / ACT | [x] | [x] | Replace F/B Annual Review scoring rubric & tier lookup (`D236`–`D240`) with `AnnualReview` screen + auto-route to final evaluation debrief & permanent record. |
| `legacy/end-of-legacy-deck` | `SKIP` | SKIP / SKIP | [x] | [x] | Pure cardboard deck divider (`WARNING! END OF LEGACY DECK`). Never shown in digital play. |
| `legacy/sealed-11-01` | `TRIM` | TRIM→ACT / TRIM→ACT | [x] | [x] | Cut F steps 1–3 (`Destroy remaining cards / Replace deck / Turn over`), keeping `"You're allied with Sabik. Play it cool."` flavor with `GameBox` deck tear. Keep B Morris speech (`legacy-sealed-11-01`), cut `"Destroy all Restriction cards"` (`GameBox` restriction tear). |
| `legacy/sealed-11-02` | `TRIM` | TRIM / — | [x] | [x] | Keep F Morris sealed Nov briefing (`legacy-sealed-11-02`), cut `"Open doors U 39 42 S"`. `GameBox` opens doors directly. |
| `legacy/sealed-11-03` | `TRIM` | TRIM→ACT / ACT | [x] | [x] | Cut F PEARL setup prose. Keep Sabik's quote (`legacy-sealed-11-03`) + trigger interactive 4-Security-token reveal (`flow.ts`) & add Sealed Nov Obj 1 to Objectives rail. |
| `legacy/sealed-11-04` | `TRIM` | TRIM→ACT / ACT | [x] | [x] | Cut F pursuit setup prose. Keep Sabik's quote (`legacy-sealed-11-04`) + trigger `place-free-checkpoint` decision (`flow.ts`) & add Sealed Nov Obj 2 to Objectives rail. |
| `legacy/sealed-11-05` | `KEEP` | KEEP / — | [x] | [x] | Keep F Sabik's shadow briefing (`legacy-sealed-11-05`) explaining COdA and Langley infiltration. |
| `legacy/sealed-11-06` | `ACT` | ACT / ACT | [x] | [x] | Cut F Ops 74/75 & Security token setup prose. Engine sets up Langley blueprint & adds Sealed Nov Obj 3 (Cold Storage) to Objectives rail. |
| `legacy/sealed-11-07` | `ACT` | SKIP / ACT | [x] | [x] | Cut F (`PAUSE`) & B (`Open door 28`). `GameBox` opens Door `28` directly. |
| `legacy/sealed-12-01` | `TRIM` | SKIP / TRIM→ACT | [x] | [x] | Cut F (`STOP`) & B Deployment Report lookup (`D126`/`D109`/`D140`/`D120`). Keep Morris 1-line intro (`legacy-sealed-12-01`), then engine auto-routes. |
| `legacy/sealed-12-02` | `KEEP` | KEEP / KEEP | [x] | [x] | Keep both F Morris briefing (`legacy-sealed-12-02-morris`) and B Sabik plea (`legacy-sealed-12-02`) as sequential two-speaker lines. |
| `legacy/sealed-12-03` | `TRIM` | TRIM / ACT | [x] | [x] | Cut F PEARL setup prose. Keep Sabik's tactical clue (`legacy-sealed-12-03`, `"The Laboratory is in the southeast corner"`) & add Sealed Dec Obj 1 to Objectives rail. |
| `legacy/sealed-12-04` | `ACT` | ACT / ACT | [x] | [x] | Cut F Control Center shuffling prose. Engine picks hidden Control Center city & adds Sealed Dec Obj 2 (no Identify) to Objectives rail. |
| `legacy/sealed-12-05` | `ACT` | ACT / ACT | [x] | [x] | Cut F flip prose. Engine adds Sealed Dec Obj 3 (San Francisco, 2 active teams) to Objectives rail. |
| `legacy/sealed-12-06` | `TRIM` | SKIP / TRIM | [x] | [x] | Cut F (`PAUSE`) & B physical rules (`Even if FAILING... Do not spend budgetary units. Continue reading.`). Keep brief stand-down beat (`legacy-sealed-12-06`). |
| `legacy/sealed-12-07` | `SKIP` | ACT / — | [x] | [x] | Cut F epilogue lookup table (`D246`/`D244`/`D248`/`D250`). Engine routes directly to the earned closing debrief. |
| `legacy/sealed-12-08` | `ACT` | ACT / ACT | [x] | [x] | Replace F/B Annual Review scoring rubric & tier lookup (`D236`–`D240`) with `AnnualReview` screen + auto-route to final evaluation debrief & permanent record. |
| `legacy/sealed-end-of-legacy-deck` | `SKIP` | SKIP / SKIP | [x] | [x] | Pure cardboard deck divider (`END OF LEGACY DECK`). Never shown in digital play. |

---

## 2. Story Manifest Dialogue & Written Lines (229 / 229)

The original 221 references had 212 voiced and 11 written lines. The five removed entries remain below so their replacements can be traced. A second December line and five new opening lines bring the current manifest to 224, with 214 voiced and ten written. The ledger includes all 229 historical and current rows.

### 2A. Opening briefing & Original Legacy lines · 52 current lines across 46 readings, plus five retired entries

| Line Ref | Speaker / Pose | Voice ID | Verdict | Rev | Impl | Preserve / Cut / Edit / Digital Replacement |
| --- | --- | --- | --- | :---: | :---: | --- |
| `campaign/intro#0` | `narrator` | `campaign-intro-0` | `KEEP` | [x] | [x] | Rulebook p. 3 December 1961 preamble (*You were chosen to serve. You were willing to lead.*) on manila sheet + Nagra III Archive Tape. Delivered once on the first mission (`Prologue` or skipped `January`). |
| `campaign/intro#1` | `coop/warm` | `campaign-intro-1` | `KEEP` | [x] | [x] | Rulebook p. 3 Coop introduction (*Welcome agents, glad to see you made it through Swampy...*). |
| `campaign/intro#2` | `coop/commanding` | `campaign-intro-2` | `KEEP` | [x] | [x] | Rulebook p. 3 Project MEDUSA threat & medical training mission (*Analytics are telling us... time of great need.*). |
| `campaign/intro#3` | `coop/grim` | `campaign-intro-3` | `KEEP` | [x] | [x] | Rulebook p. 3 Agent Charles Sabik warning paired with his pre-capture March 1960 personnel file photo (`sabik-1960-photo.webp`). |
| `campaign/intro#4` | `coop/warm` | `campaign-intro-4` | `KEEP` | [x] | [x] | Rulebook p. 3 CIA red-tape warning & Coop sign-off (*your buddy Coop... Swampy's top of '61*). Hands straight into `legacy/00-01` or `legacy/01-01`. If the table skips training, show the seven questions beside this line. Add them to the visible Intelligence file only after Coop finishes. The filed reading preserves the full speech, as does the Sabik photograph on the preceding page. |
| `legacy/00-01#0` | `coop/commanding` | `legacy-00-01` | `KEEP` | [x] | [x] | Preserve Prologue briefing verbatim. Carries tutorial phrase anchors (`008-tutorials.md`). |
| `legacy/00-05#0` | `coop/warm` | `legacy-00-05` | `KEEP` | [x] | [x] | Preserve Coop's Notes intro (`gen-voices.ts` already condenses front+back cleanly). Auto-file notes. |
| `legacy/01-01#0` | `coop/warm` | `legacy-01-01` | `KEEP` | [x] | [x] | Preserve Coop's single short quote. Immediately hand to `CharacterBuilder` in seat order, then auto-advance to `01-02`. |
| `legacy/01-02#0` | `coop/commanding` | `legacy-01-02` | `KEEP` | [x] | [x] | Preserve January briefing verbatim. |
| `legacy/01-05#0` | `coop/warm` | `legacy-01-05` | `KEEP` | [x] | [x] | Preserve Q1–3 intro. Hand directly into `psych-questions` UI. |
| `legacy/02-01#0` | `coop/commanding` | `legacy-02-01` | `KEEP` | [x] | [x] | Preserve February briefing & trial advice verbatim. |
| `legacy/03-01#0` | `coop/commanding` | `legacy-03-01` | `KEEP` | [x] | [x] | Preserve March briefing. Hand directly to `GameBox` Box `0001` and teach treatment there. |
| `legacy/03-04#0` | `coop/warm` | `legacy-03-04` | `KEEP` | [x] | [x] | Preserve Q4 intro (`"Got another question for your personnel file..."`). Hand directly into `psych-questions` UI. |
| `legacy/03-05#0` | `coop/warm` | `legacy-03-05` | `KEEP` | [x] | [x] | Preserve brief Coop bridge into `AssessmentSlip` #1. |
| `legacy/03-07#0` | `coop/warm` | `legacy-03-07` | `KEEP` | [x] | [x] | Preserve Discretionary Budget monologue. Attach concise lasting rule and auto-add to reserve. |
| `legacy/04-01#0` | `coop/commanding` | `legacy-04-01` | `KEEP` | [x] | [x] | Preserve Transmission Report prompt. Hand directly into `transmission-report` UI. |
| `legacy/04-02#0` | `coop/commanding` | `legacy-04-02` | `KEEP` | [x] | [x] | Preserve April briefing. Hand directly to `GameBox` Box `0007`. |
| `legacy/04-03#0` | `coop/grim` | `legacy-04-03` | `KEEP` | [x] | [x] | Preserve MEDUSA symptoms warning. `GameBox` opens Doors H/29/J/40 and stocks Symptoms/Infections. |
| `legacy/05-01#0` | `morris/stern` | `legacy-05-01` | `KEEP` | [x] | [x] | Preserve Morris takeover & Cooper eulogy. `GameBox` destroys Discretionary Budget if present. |
| `legacy/05-02#0` | `morris/stern` | `legacy-05-02` | `KEEP` | [x] | [x] | Preserve May briefing. Hand directly to `GameBox` Box `0004`. |
| `legacy/05-06#0` | `morris/clinical` | `legacy-05-06` | `KEEP` | [x] | [x] | Preserve 1-line Transmission follow-up intro. Engine auto-routes to `D121`/`D154`/`D135`/`D213`. |
| `legacy/05-07#0` | `morris/clinical` | `legacy-05-07` | `TRIM` | [x] | [x] | Cut “Answer legibly, and” from the recording. Keep “Ensure that all members agree upon your responses.” Open questions 5–7. |
| `legacy/06-01#0` | `morris/stern` | `legacy-06-01` | `KEEP` | [x] | [x] | Preserve May report review intro. Engine auto-routes to `D189`/`D200`/`D221`. |
| `legacy/06-02#0` | `morris/clinical` | `legacy-06-02` | `KEEP` | [x] | [x] | Preserve June briefing. Hand directly to `GameBox` Box `0006`. |
| `legacy/06-06#0` | `morris/clinical` | `legacy-06-06` | `KEEP` | [x] | [x] | Preserve Q8–9 intro. Hand directly into `psych-questions` UI. |
| `legacy/07-01#0` | `morris/clinical` | `legacy-07-01` | `KEEP` | [x] | [x] | Preserve July briefing. Hand directly to `GameBox` Box `0008`. |
| `legacy/07-05#0` | `morris/clinical` | `legacy-07-05` | `KEEP` | [x] | [x] | Preserve Q10–11 intro. Hand directly into `psych-questions` UI. |
| `legacy/08-01#0` | `morris/stern` | `legacy-08-01` | `KEEP` | [x] | [x] | Preserve August briefing. Hand directly to `GameBox` Box `0002`. |
| `legacy/08-10#0` | `morris/clinical` | `legacy-08-10` | `KEEP` | [x] | [x] | Preserve Deployment Report prompt. Hand directly into `deployment-report` UI. |
| `legacy/09-01#0` | `morris/stern` | `legacy-09-01` | `KEEP` | [x] | [x] | Preserve September PEARL briefing. Hand directly to `GameBox` hidden Box `0003`. |
| `legacy/09-02#0` | `morris/clinical` | `legacy-09-02` | `KEEP` | [x] | [x] | Preserve September final-trials & loading-dock briefing verbatim. |
| `legacy/09-09#0` | `morris/impressed` | `legacy-09-09` | `KEEP` | [x] | [x] | Preserve Q12 intro. Hand directly into `psych-questions` UI. |
| `legacy/10-01#0` | `morris/stern` | `legacy-10-01` | `KEEP` | [x] | [x] | Preserve October Cuban crisis briefing verbatim. |
| `legacy/10-05#0` | `morris/impressed` | `legacy-10-05` | `KEEP` | [x] | [x] | Preserve final-probation intro. Hand directly into `AssessmentSlip` #4 & auto-route to `D199`/`D110`. |
| `legacy/10-06#0` | `morris/impressed` | `legacy-10-06` | `KEEP` | [x] | [x] | Preserve Infrared Goggles intro. `GameBox` opens Door `27` + hands to `free-infrared-goggles` UI. |
| `legacy/11-01#0` | `sabik/shadowed` | `legacy-11-01` | `KEEP` | [x] | [x] | Preserve Sabik's folded note (`"Please meet me. I'd like to talk. Sabik."`). Auto-present `operations/76`. |
| `legacy/11-02#0` | `morris/impressed` | `legacy-11-02` | `KEEP` | [x] | [x] | Preserve Morris full-agent promotion. `GameBox` tears restrictions & raises funding +2. |
| `legacy/11-03#0` | `morris/stern` | `legacy-11-03` | `TRIM` | [x] | [x] | Cut the final “One more thing.” The separate D231 reveal remains conditional on Help from Sabik. |
| `legacy/11-07#0` | `narrator` | `WRITTEN` | `ACT` | [x] | [x] | Cut `"Open Door 28. Then destroy 0005 without opening it."` — pure logistics replaced directly by `GameBox` Door `28` + Box `0005` destruction. |
| `legacy/12-01#0` | `morris/clinical` | `legacy-12-01` | `KEEP` | [x] | [x] | Preserve 1-line Deployment follow-up intro. Engine auto-routes to `D126`/`D209`/`D140`/`D120`. |
| `legacy/12-02#0` | `morris/stern` | `legacy-12-02-morris` | `KEEP` | [x] | [x] | Preserve the front of the CIA December briefing (line 0 of 2). Note on “genome from PEARL” at 2.16s. |
| `legacy/12-02#1` | `morris/stern` | `legacy-12-02` | `KEEP` | [x] | [x] | Preserve the back (line 1 of 2). Note on “fleeing to Soviet territory” at 10.26s. |
| `legacy/12-06#0` | `narrator` | `legacy-12-06` | `KEEP` | [x] | [x] | Preserve brief dramatic stand-down beat (`"December 1962. The operation has concluded..."`) while cutting physical card stop-rules. |
| `legacy/12-07#0` | `narrator` | `legacy-12-07` | `SKIP` | [x] | [x] | Cut invented lookup-table bridge (`"At last. Compile the final mission record..."`). Engine routes directly to earned epilogue `D243`–`D252`. |
| `legacy/12-08#0` | `narrator` | `legacy-12-08` | `ACT` | [x] | [x] | Replace invented tally prompt with `AnnualReview` tally screen + auto-route to `D236`–`D240`. |
| `legacy/sealed-11-01#0` | `morris/stern` | `legacy-sealed-11-01` | `KEEP` | [x] | [x] | Preserve Morris cover-story promotion. Pair with `GameBox` unread-deck & restriction tears. |
| `legacy/sealed-11-02#0` | `morris/clinical` | `legacy-sealed-11-02` | `KEEP` | [x] | [x] | Preserve Morris sealed Nov briefing. `GameBox` opens Doors U/39/42/S directly. |
| `legacy/sealed-11-03#0` | `sabik/bitter` | `legacy-sealed-11-03` | `KEEP` | [x] | [x] | Preserve Sabik's PEARL quote (`"This is where I was held. I know the place."`), paired with interactive 4-Security-token reveal (`flow.ts`). |
| `legacy/sealed-11-04#0` | `sabik/bitter` | `legacy-sealed-11-04` | `KEEP` | [x] | [x] | Preserve Sabik's Sydney quote (`"I've been tracking this Soviet agent since June..."`), paired with `place-free-checkpoint` decision (`flow.ts`). |
| `legacy/sealed-11-05#0` | `sabik/bitter` | `legacy-sealed-11-05` | `KEEP` | [x] | [x] | Preserve Sabik's shadow briefing (COdA & Langley heist) verbatim. |
| `legacy/sealed-12-01#0` | `morris/clinical` | `legacy-sealed-12-01` | `KEEP` | [x] | [x] | Preserve 1-line Operation LION'S TOOTH follow-up intro. Engine auto-routes to `D126`/`D109`/`D140`/`D120`. |
| `legacy/sealed-12-02#0` | `morris/stern` | `legacy-sealed-12-02-morris` | `KEEP` | [x] | [x] | Preserve Morris half of sealed December briefing (line 0 of 2). |
| `legacy/sealed-12-02#1` | `sabik/intense` | `legacy-sealed-12-02` | `KEEP` | [x] | [x] | Preserve Sabik's Cooper plea (line 1 of 2. `gen-voices.ts` tightens cleanly). |
| `legacy/sealed-12-03#0` | `sabik/intense` | `legacy-sealed-12-03` | `KEEP` | [x] | [x] | Preserve Sabik's tactical clue (`"The Laboratory is in the southeast corner of the compound."`). |
| `legacy/sealed-12-06#0` | `narrator` | `legacy-sealed-12-06` | `KEEP` | [x] | [x] | Preserve brief dramatic stand-down beat (`"December 1962. The operation has concluded. It's over."`). |
| `legacy/sealed-12-07#0` | `narrator` | `legacy-sealed-12-07` | `SKIP` | [x] | [x] | Cut invented lookup-table bridge. Engine routes directly to earned sealed epilogue `D244`/`D246`/`D248`/`D250`. |
| `legacy/sealed-12-08#0` | `narrator` | `legacy-sealed-12-08` | `ACT` | [x] | [x] | Replace invented tally prompt with `AnnualReview` tally screen + auto-route to `D236`–`D240`. |

### 2B. Debrief lines · 153 voiced across 152 readings, plus the D157 decoy

Each spoken line was reviewed separately. The engine and GameBox handle doors, stickers and restrictions. The live debrief keeps the story and shows any immediate cost or consequence.

| Line Ref | Speaker / Pose | Voice ID | Verdict | Rev | Impl | Preserve / Cut / Edit / Digital Replacement |
| --- | --- | --- | --- | :---: | :---: | --- |
| `debrief/100#0` | `narrator` | `debrief-100` | `KEEP` | [x] | [x] | Preserve Asia trial fail + jellyfish clue. |
| `debrief/101#0` | `narrator` | `debrief-101` | `KEEP` | [x] | [x] | Preserve Oct exporter interrogation (ragweed pollen clue). |
| `debrief/102#0` | `narrator` | `debrief-102` | `KEEP` | [x] | [x] | Preserve PEARL Manufacturing sabotage outcome. |
| `debrief/103#0` | `narrator` | `debrief-103` | `KEEP` | [x] | [x] | Preserve control center bugged (cleaning staff). |
| `debrief/104#0` | `narrator` | `debrief-104` | `KEEP` | [x] | [x] | Keep the safehouse discovery. Show the return to Mexico City and file the freight bill (Operations 79). |
| `debrief/105#0` | `narrator` | `debrief-105` | `KEEP` | [x] | [x] | Preserve PEARL Loading Dock sacrifice consequence. |
| `debrief/106#0` | `narrator` | `debrief-106` | `KEEP` | [x] | [x] | Preserve Africa control center bug failed. |
| `debrief/107#0` | `narrator` | `debrief-107` | `KEEP` | [x] | [x] | Keep the theft of the genome and destruction of the lab. Show the return to Novosibirsk and the Records Room clue. |
| `debrief/108#0` | `morris/stern` | `debrief-108` | `KEEP` | [x] | [x] | Preserve Morris July half-month fail reprimand. |
| `debrief/109#0` | `morris/clinical` | `debrief-109` | `KEEP` | [x] | [x] | Preserve Morris sealed-Dec Deployment Report (answered Sabik). |
| `debrief/110#0` | `morris/stern` | `debrief-110` | `KEEP` | [x] | [x] | Preserve Morris Psych Eval #4 (4–6) warning. |
| `debrief/111#0` | `narrator` | `debrief-111` | `KEEP` | [x] | [x] | Preserve Asia control center bug failed. |
| `debrief/112#0` | `narrator` | `debrief-112` | `KEEP` | [x] | [x] | Preserve July defector escaped (attempt 1). |
| `debrief/113#0` | `narrator` | `debrief-113` | `KEEP` | [x] | [x] | Preserve July Sabik execution (attempt 2). Auto-files `operations/80`. |
| `debrief/114#0` | `narrator` | `debrief-114` | `KEEP` | [x] | [x] | Preserve Prague Charles Bridge intercept & satellite launch intel. |
| `debrief/115#0` | `narrator` | `debrief-115` | `KEEP` | [x] | [x] | Preserve South America quarantine failed. |
| `debrief/116#0` | `morris/clinical` | `debrief-116` | `KEEP` | [x] | [x] | Preserve Morris June half-month fail notice. |
| `debrief/117#0` | `narrator` | `debrief-117` | `KEEP` | [x] | [x] | Preserve Operation LION'S TOOTH failed (balloons launched). |
| `debrief/118#0` | `narrator` | `debrief-118` | `KEEP` | [x] | [x] | Preserve control center bug failed (tight security). |
| `debrief/119#0` | `sabik/bitter` | `debrief-119` | `KEEP` | [x] | [x] | Preserve Sabik message on sealed Nov Obj 3 attempt-2 fail. |
| `debrief/120#0` | `morris/impressed` | `debrief-120` | `KEEP` | [x] | [x] | Preserve Morris Dec Deployment Report (answered "We Don't Know"). |
| `debrief/121#0` | `morris/stern` | `debrief-121` | `KEEP` | [x] | [x] | Preserve Morris Transmission Report (answered Animal Contact). |
| `debrief/122#0` | `morris/clinical` | `debrief-122` | `KEEP` | [x] | [x] | Preserve Morris Psych Eval #2 (1–8) restriction notice. |
| `debrief/123#0` | `coop/grim` | `coop-d123` | `KEEP` | [x] | [x] | Keep the 1961 memo. The second speaker and return location stay hidden here. |
| `debrief/123#1` | `sabik/shadowed` | `debrief-123` | `KEEP` | [x] | [x] | Keep the confrontation and PEARL reveal. Show the return to Leningrad after this speaker, then let the table choose the report. |
| `debrief/124#0` | `narrator` | `debrief-124` | `KEEP` | [x] | [x] | Preserve city quarantine completed. |
| `debrief/125#0` | `narrator` | `debrief-125` | `KEEP` | [x] | [x] | Preserve Africa control center bug failed (satellite active). |
| `debrief/126#0` | `narrator` | `debrief-126` | `KEEP` | [x] | [x] | Preserve Dec Deployment Report (answered Jellyfish). |
| `debrief/127#0` | `morris/stern` | `debrief-127` | `KEEP` | [x] | [x] | Preserve Morris Psych Eval #3 (7–10) deception debrief. |
| `debrief/128#0` | `narrator` | `debrief-128` | `KEEP` | [x] | [x] | Preserve Oct KGB officer interrogation failed. |
| `debrief/129#0` | `narrator` | `debrief-129` | `KEEP` | [x] | [x] | Preserve sealed Dec Cooper rescue failed (Cooper dead). |
| `debrief/130#0` | `sabik/intense` | `debrief-130` | `KEEP` | [x] | [x] | Preserve Sabik warning on sealed Nov Obj 3 attempt-1 fail. Triggers `kill-contact`. |
| `debrief/131#0` | `narrator` | `debrief-131` | `KEEP` | [x] | [x] | Preserve Jan SA scientists escaped. |
| `debrief/132#0` | `narrator` | `debrief-132` | `KEEP` | [x] | [x] | Preserve city quarantine completed (treatable if cure found). |
| `debrief/133#0` | `morris/clinical` | `debrief-133` | `KEEP` | [x] | [x] | Preserve Morris Psych Eval #2 (9–16) restriction notice. |
| `debrief/134#0` | `narrator` | `debrief-134` | `KEEP` | [x] | [x] | Preserve Nov Sabik ally bribe failed. |
| `debrief/135#0` | `morris/clinical` | `debrief-135` | `KEEP` | [x] | [x] | Preserve Morris Transmission Report (answered Saliva). |
| `debrief/136#0` | `narrator` | `debrief-136` | `KEEP` | [x] | [x] | Preserve May SA control center bug failed. |
| `debrief/137#0` | `narrator` | `debrief-137` | `KEEP` | [x] | [x] | Preserve Nov Sydney pursuit failed. |
| `debrief/138#0` | `sabik/bitter` | `debrief-138` | `KEEP` | [x] | [x] | Preserve Sabik aftermath message (sealed Dec standoff). |
| `debrief/139#0` | `sabik/intense` | `debrief-139` | `KEEP` | [x] | [x] | Preserve Sabik fury on declined Nov offer. Triggers `kill-contact`. |
| `debrief/140#0` | `morris/impressed` | `debrief-140` | `KEEP` | [x] | [x] | Preserve Morris Dec Deployment Report (answered Pollen). |
| `debrief/141#0` | `narrator` | `debrief-141` | `KEEP` | [x] | [x] | Preserve July defector interrogation (pollen & orange groves). |
| `debrief/142#0` | `narrator` | `debrief-142` | `KEEP` | [x] | [x] | Preserve Aug Sabik's HQ infiltration failed. |
| `debrief/143#0` | `coop/warm` | `debrief-143` | `KEEP` | [x] | [x] | Preserve Coop Psych Eval #1 (0–2) restriction notice. |
| `debrief/144#0` | `narrator` | `debrief-144` | `KEEP` | [x] | [x] | Preserve CIA Dec standoff (forcefully stop Sabik, Cooper rescued). |
| `debrief/145#0` | `narrator` | `debrief-145` | `KEEP` | [x] | [x] | Preserve Sep PEARL Records Room infiltration failed. |
| `debrief/146#0` | `narrator` | `debrief-146` | `KEEP` | [x] | [x] | Preserve May pursuit completed (rubberized silk from Jade Manufacturing). |
| `debrief/147#0` | `narrator` | `debrief-147` | `KEEP` | [x] | [x] | Preserve Jan SA scientists interrogation (MEDUSA paralytic effect). |
| `debrief/148#0` | `narrator` | `debrief-148` | `KEEP` | [x] | [x] | Preserve May pursuit failed (attempt 2). |
| `debrief/149#0` | `narrator` | `debrief-149` | `KEEP` | [x] | [x] | Preserve Feb NA scientists failed. |
| `debrief/150#0` | `narrator` | `debrief-150` | `KEEP` | [x] | [x] | Preserve Prologue Sabik search failed. |
| `debrief/151#0` | `narrator` | `debrief-151` | `KEEP` | [x] | [x] | Preserve Aug NA control center bugged (PEARL blueprint fragment). Auto-files `operations/82`. |
| `debrief/152#0` | `narrator` | `debrief-152` | `KEEP` | [x] | [x] | Preserve quarantine failed (spread too far). |
| `debrief/153#0` | `morris/stern` | `debrief-153` | `KEEP` | [x] | [x] | Preserve Morris Psych Eval #3 (2–6) deception debrief. |
| `debrief/154#0` | `morris/impressed` | `debrief-154` | `KEEP` | [x] | [x] | Preserve Morris Transmission Report (answered Airborne). |
| `debrief/155#0` | `narrator` | `debrief-155` | `KEEP` | [x] | [x] | Preserve Operation LION'S TOOTH stopped. |
| `debrief/156#0` | `narrator` | `debrief-156` | `KEEP` | [x] | [x] | Preserve Apr SA trials failed. |
| `debrief/157` | `—` | `DECOY` | `SKIP` | [x] | [x] | Intentional decoy (`dispositions.ts: "decoy"`, absent from `storyManifest.generated.ts`). Never enters play. |
| `debrief/158#0` | `narrator` | `debrief-158` | `KEEP` | [x] | [x] | Preserve sealed Dec standoff (stop Sabik, cover story to Morris). |
| `debrief/159#0` | `narrator` | `debrief-159` | `KEEP` | [x] | [x] | Preserve May Sabik operatives failed (Langley explosives). |
| `debrief/160#0` | `narrator` | `debrief-160` | `KEEP` | [x] | [x] | Preserve Prologue MEDUSA sample analysis. |
| `debrief/161#0` | `narrator` | `debrief-161` | `KEEP` | [x] | [x] | Preserve Mar Pacific Rim manufacturing investigation failed. |
| `debrief/162#0` | `narrator` | `debrief-162` | `KEEP` | [x] | [x] | Preserve quarantine failed. |
| `debrief/163#0` | `coop/commanding` | `debrief-163` | `KEEP` | [x] | [x] | Preserve Coop Feb half-month fail quarantine briefing. |
| `debrief/164#0` | `narrator` | `debrief-164` | `KEEP` | [x] | [x] | Preserve CIA Dec standoff (talk Sabik down, Cooper rescued). |
| `debrief/165#0` | `narrator` | `debrief-165` | `KEEP` | [x] | [x] | Preserve Apr Europe control center bugged. |
| `debrief/166#0` | `narrator` | `debrief-166` | `KEEP` | [x] | [x] | Preserve Prologue MEDUSA sample courier escaped. |
| `debrief/167#0` | `narrator` | `debrief-167` | `KEEP` | [x] | [x] | Preserve May SA control center bugged (Siberian compound chatter). |
| `debrief/168#0` | `narrator` | `debrief-168` | `KEEP` | [x] | [x] | Preserve Pacific Rim control center bug failed (satellites active). |
| `debrief/169#0` | `narrator` | `debrief-169` | `KEEP` | [x] | [x] | Preserve Feb Africa trials failed. |
| `debrief/170#0` | `narrator` | `debrief-170` | `KEEP` | [x] | [x] | Preserve city quarantine completed. |
| `debrief/171#0` | `narrator` | `debrief-171` | `KEEP` | [x] | [x] | Preserve control center bugged (plumbers). |
| `debrief/172#0` | `narrator` | `debrief-172` | `KEEP` | [x] | [x] | Preserve Oct exporter escaped (attempt 1). |
| `debrief/173#0` | `narrator` | `debrief-173` | `KEEP` | [x] | [x] | Preserve control center bug failed. |
| `debrief/174#0` | `narrator` | `debrief-174` | `KEEP` | [x] | [x] | Preserve Feb Africa trial disrupted (city parks clue). |
| `debrief/175#0` | `narrator` | `debrief-175` | `KEEP` | [x] | [x] | Preserve city quarantine completed (cover story). |
| `debrief/176#0` | `narrator` | `debrief-176` | `KEEP` | [x] | [x] | Preserve control center bugged (Siberian compound chatter). |
| `debrief/177#0` | `morris/stern` | `debrief-177` | `KEEP` | [x] | [x] | Preserve Morris May half-month fail warning. |
| `debrief/178#0` | `narrator` | `debrief-178` | `KEEP` | [x] | [x] | Preserve Sep NA trials failed (virulent strain). |
| `debrief/179#0` | `sabik/bitter` | `debrief-179` | `KEEP` | [x] | [x] | Preserve Sabik vanished message (CIA Dec capture failed). |
| `debrief/180#0` | `narrator` | `debrief-180` | `KEEP` | [x] | [x] | Keep the Medical Ward discovery. Show the return to Novosibirsk and the option to infiltrate PEARL again. Offer a free checkpoint separately only while the Exporter objective is active. |
| `debrief/181#0` | `sabik/intense` | `debrief-181` | `KEEP` | [x] | [x] | Preserve CIA Dec San Francisco standoff. Hands directly to `december-choice` (`cia-sabik`). |
| `debrief/182#0` | `narrator` | `debrief-182` | `KEEP` | [x] | [x] | Keep the Records Room clinical log. Explain that the player returns to Novosibirsk and can infiltrate PEARL again. |
| `debrief/183#0` | `narrator` | `debrief-183` | `KEEP` | [x] | [x] | Preserve June Sabik's safehouse fail (attempt 1 warning). |
| `debrief/184#0` | `sabik/intense` | `debrief-184` | `KEEP` | [x] | [x] | Preserve sealed Dec San Francisco reckoning. Hands directly to `december-choice` (`sabik-cooper`). |
| `debrief/185#0` | `narrator` | `debrief-185` | `KEEP` | [x] | [x] | Preserve quarantine failed. |
| `debrief/186#0` | `narrator` | `debrief-186` | `KEEP` | [x] | [x] | Preserve July Africa control center encrypted note (`gen-voices.ts` speaks `????` as "redacted"). |
| `debrief/187#0` | `narrator` | `debrief-187` | `KEEP` | [x] | [x] | Preserve control center bugged (electricians). |
| `debrief/188#0` | `narrator` | `debrief-188` | `KEEP` | [x] | [x] | Preserve Nov Sydney pursuit intel (Fu-Go weather balloons & LION'S TOOTH). |
| `debrief/189#0` | `morris/stern` | `debrief-189` | `KEEP` | [x] | [x] | Preserve Morris June review (filed edited `operations/62`). |
| `debrief/190#0` | `narrator` | `debrief-190` | `KEEP` | [x] | [x] | June trial failure uses the corrected four-city recording. Link disruption at 0.20 s and exposure at 2.56 s. The paper transcription stays in Originals. |
| `debrief/191#0` | `narrator` | `debrief-191` | `KEEP` | [x] | [x] | Preserve Feb NA scientists intel (parks/trails). Auto-files `operations/77`. |
| `debrief/192#0` | `narrator` | `debrief-192` | `KEEP` | [x] | [x] | Keep the safehouse leak. Explain that each operative on this mission loses one cover on every alias. Show each affected passport. |
| `debrief/193#0` | `narrator` | `debrief-193` | `KEEP` | [x] | [x] | Preserve Apr Europe control center bug failed. |
| `debrief/194#0` | `narrator` | `debrief-194` | `KEEP` | [x] | [x] | Preserve control center bug failed (tight security). |
| `debrief/195#0` | `narrator` | `debrief-195` | `KEEP` | [x] | [x] | Preserve Jan Sabik search failed. |
| `debrief/196#0` | `narrator` | `debrief-196` | `KEEP` | [x] | [x] | Preserve Dec MEDUSA genome theft failed. |
| `debrief/197#0` | `morris/clinical` | `debrief-197` | `KEEP` | [x] | [x] | Preserve Morris Psych Eval #2 (17–25) restriction notice. |
| `debrief/198#0` | `narrator` | `debrief-198` | `KEEP` | [x] | [x] | Preserve July Sabik captors intercept (attaché case clue). |
| `debrief/199#0` | `morris/clinical` | `debrief-199` | `KEEP` | [x] | [x] | Preserve Morris Psych Eval #4 (1–3) caution. |
| `debrief/200#0` | `morris/impressed` | `debrief-200` | `KEEP` | [x] | [x] | Preserve Morris June review commendation (filed full `operations/63`). |
| `debrief/201#0` | `narrator` | `debrief-201` | `KEEP` | [x] | [x] | Preserve Nov Sabik ally interrogation (Cooper in San Francisco clue). |
| `debrief/202#0` | `narrator` | `debrief-202` | `KEEP` | [x] | [x] | Preserve May pursuit failed (attempt 1). |
| `debrief/203#0` | `narrator` | `debrief-203` | `KEEP` | [x] | [x] | Preserve Aug Asia trials disrupted (jellyfish sample clue). |
| `debrief/204#0` | `narrator` | `debrief-204` | `KEEP` | [x] | [x] | Preserve control center bug failed (constant surveillance). |
| `debrief/205#0` | `narrator` | `debrief-205` | `KEEP` | [x] | [x] | Preserve Mar Pacific Rim hydrogen facility discovery. |
| `debrief/206#0` | `narrator` | `debrief-206` | `KEEP` | [x] | [x] | Preserve June Europe trial disrupted (PEARL medical kit). Triggers `choose-return-symptom`. |
| `debrief/207#0` | `coop/warm` | `debrief-207` | `KEEP` | [x] | [x] | Preserve Coop Psych Eval #1 (3–4) restriction notice. |
| `debrief/208#0` | `narrator` | `debrief-208` | `KEEP` | [x] | [x] | Preserve control center bugged (delivery service). |
| `debrief/209#0` | `morris/clinical` | `debrief-209` | `KEEP` | [x] | [x] | Preserve Morris CIA-Dec Deployment Report (answered Sabik). |
| `debrief/210#0` | `sabik/shadowed` | `debrief-210` | `KEEP` | [x] | [x] | Preserve Jan Sabik bunker warning. Hands directly to `file-report` (`operations/60` vs `61`). |
| `debrief/211#0` | `narrator` | `debrief-211` | `KEEP` | [x] | [x] | Preserve quarantine failed (press noticing). |
| `debrief/212#0` | `morris/clinical` | `debrief-212` | `KEEP` | [x] | [x] | Preserve Morris Aug half-month fail dispatch. |
| `debrief/213#0` | `morris/clinical` | `debrief-213` | `KEEP` | [x] | [x] | Preserve Morris Transmission Report (answered Waterborne). |
| `debrief/214#0` | `narrator` | `debrief-214` | `KEEP` | [x] | [x] | Preserve Prologue Sabik sighting (bundled up). |
| `debrief/215#0` | `narrator` | `debrief-215` | `KEEP` | [x] | [x] | Preserve Aug NA control center bug failed. |
| `debrief/216#0` | `narrator` | `debrief-216` | `KEEP` | [x] | [x] | Preserve control center bugged (traveling salespeople). |
| `debrief/217#0` | `narrator` | `debrief-217` | `KEEP` | [x] | [x] | Preserve Oct PEARL Medical Ward infiltration failed. |
| `debrief/218#0` | `narrator` | `debrief-218` | `KEEP` | [x] | [x] | Preserve Sep Pacific Rim control center bug failed. |
| `debrief/219#0` | `narrator` | `debrief-219` | `KEEP` | [x] | [x] | Preserve July Sabik captors failed (attempt 1). |
| `debrief/220#0` | `morris/stern` | `debrief-220` | `KEEP` | [x] | [x] | Preserve Morris Sep half-month fail briefing. |
| `debrief/221#0` | `morris/stern` | `debrief-221` | `KEEP` | [x] | [x] | Preserve Morris June review (neither `62` nor `63` filed). |
| `debrief/222#0` | `narrator` | `debrief-222` | `KEEP` | [x] | [x] | Preserve Oct KGB officer interrogation (LION'S TOOTH reveal). |
| `debrief/223#0` | `sabik/shadowed` | `debrief-223` | `KEEP` | [x] | [x] | Preserve May Sabik denial message. Hands directly to `file-report` (`operations/62` vs `63`). |
| `debrief/224#0` | `narrator` | `debrief-224` | `KEEP` | [x] | [x] | Preserve Apr SA trial disrupted (Siberian compound sketch). Auto-files `operations/78`. |
| `debrief/225#0` | `narrator` | `debrief-225` | `KEEP` | [x] | [x] | Keep the Prague failure. Each operative loses one cover on their current alias. |
| `debrief/226#0` | `narrator` | `debrief-226` | `KEEP` | [x] | [x] | Preserve sealed Nov Langley Cold Storage COdA recovery. |
| `debrief/227#0` | `coop/grim` | `debrief-227` | `KEEP` | [x] | [x] | Preserve Coop Apr half-month fail warning (oversight tailing him). |
| `debrief/228#0` | `coop/warm` | `debrief-228` | `KEEP` | [x] | [x] | Preserve Coop Psych Eval #1 (5–6) commendation. |
| `debrief/229#0` | `narrator` | `debrief-229` | `KEEP` | [x] | [x] | Preserve June Asia control center bugged (satellite control reveal). |
| `debrief/230#0` | `narrator` | `debrief-230` | `KEEP` | [x] | [x] | Preserve Sep NA trials all disrupted. |
| `debrief/231#0` | `morris/impressed` | `debrief-231` | `KEEP` | [x] | [x] | Keep the internal inquiry only on the path that earns it. Every alias in every passport loses one cover. |
| `debrief/232#0` | `narrator` | `debrief-232` | `KEEP` | [x] | [x] | Preserve July defector spouse escaped (attempt 2). |
| `debrief/233#0` | `narrator` | `debrief-233` | `KEEP` | [x] | [x] | Preserve city quarantine completed. |
| `debrief/234#0` | `narrator` | `debrief-234` | `KEEP` | [x] | [x] | Preserve Sep Pacific Rim control center coded message (Fu-Go / LION'S TOOTH). |
| `debrief/235#0` | `narrator` | `debrief-235` | `KEEP` | [x] | [x] | Preserve Nov PEARL Manufacturing sabotage failed. |
| `debrief/236#0` | `narrator` | `debrief-236` | `KEEP` | [x] | [x] | Preserve Annual Review tier: Exemplary (800+). |
| `debrief/237#0` | `narrator` | `debrief-237` | `KEEP` | [x] | [x] | Preserve Annual Review tier: Expectations Exceeded (650–799). |
| `debrief/238#0` | `narrator` | `debrief-238` | `KEEP` | [x] | [x] | Preserve Annual Review tier: Adequate (450–649). |
| `debrief/239#0` | `narrator` | `debrief-239` | `KEEP` | [x] | [x] | Preserve Annual Review tier: Poor (300–449). |
| `debrief/240#0` | `narrator` | `debrief-240` | `KEEP` | [x] | [x] | Preserve Annual Review tier: MIA (≤299). |
| `debrief/241#0` | `narrator` | `debrief-241` | `KEEP` | [x] | [x] | Keep the second October escape result with the October score. The recording is unchanged. |
| `debrief/242#0` | `sabik/bitter` | `debrief-242` | `KEEP` | [x] | [x] | Preserve Sabik alliance acceptance. Hands directly to `GameBox` Box `0005` + unread-deck tear. |
| `debrief/243#0` | `narrator` | `debrief-243` | `KEEP` | [x] | [x] | Preserve CIA epilogue (both completed. Paired with `246`). |
| `debrief/244#0` | `narrator` | `debrief-244` | `KEEP` | [x] | [x] | Preserve sealed epilogue (genome yes, LION'S TOOTH no. Paired with `247`). |
| `debrief/245#0` | `narrator` | `debrief-245` | `KEEP` | [x] | [x] | Preserve CIA epilogue (genome no, LION'S TOOTH yes. Paired with `248`). |
| `debrief/246#0` | `narrator` | `debrief-246` | `KEEP` | [x] | [x] | Preserve sealed epilogue (both completed. Paired with `243`). |
| `debrief/247#0` | `narrator` | `debrief-247` | `KEEP` | [x] | [x] | Preserve CIA epilogue (genome yes, LION'S TOOTH no. Paired with `244`). |
| `debrief/248#0` | `narrator` | `debrief-248` | `KEEP` | [x] | [x] | Preserve sealed epilogue (genome no, LION'S TOOTH yes. Paired with `245`). |
| `debrief/249#0` | `narrator` | `debrief-249` | `KEEP` | [x] | [x] | Preserve CIA follow-up epilogue (Four Plagues + CIA COdA lockdown). |
| `debrief/250#0` | `narrator` | `debrief-250` | `KEEP` | [x] | [x] | Preserve sealed epilogue (both failed. Paired with `252`). |
| `debrief/251#0` | `narrator` | `debrief-251` | `KEEP` | [x] | [x] | Preserve sealed follow-up epilogue (Four Plagues + ZODIAC). |
| `debrief/252#0` | `narrator` | `debrief-252` | `KEEP` | [x] | [x] | Preserve CIA epilogue (both failed. Paired with `250`). |

### 2C. Operations lines · nine voiced

| Line Ref | Speaker / Pose | Voice ID | Verdict | Rev | Impl | Preserve / Cut / Edit / Digital Replacement |
| --- | --- | --- | --- | :---: | :---: | --- |
| `operations/60#0` | `narrator` | `operations-60` | `KEEP` | [x] | [x] | Preserve Jan Edited Report readback when filed. Paired with `61` destruction in `GameBox`. |
| `operations/61#0` | `narrator` | `operations-61` | `KEEP` | [x] | [x] | Preserve Jan Full Report readback when filed. Paired with `60` destruction. |
| `operations/62#0` | `narrator` | `operations-62` | `KEEP` | [x] | [x] | Preserve May Edited Report readback when filed. Paired with `63` destruction. |
| `operations/63#0` | `narrator` | `operations-63` | `KEEP` | [x] | [x] | Preserve May Full Report readback when filed. Paired with `62` destruction. |
| `operations/64#0` | `narrator` | `operations-64` | `KEEP` | [x] | [x] | Preserve Aug Edited Report readback when filed. Paired with `65` destruction. |
| `operations/65#0` | `narrator` | `operations-65` | `KEEP` | [x] | [x] | Preserve Aug Full Report readback when filed. Paired with `64` destruction. |
| `operations/76#0` | `sabik/bitter` | `operations-76` | `KEEP` | [x] | [x] | Preserve Sabik's November offer speech. Hands directly to `sabik-offer` vote. |
| `operations/79#0` | `narrator` | `operations-79` | `TRIM` | [x] | [x] | End the clip before “Cross-reference Debrief 104.” Keep the Leningrad freight bill, its date and the Intelligence File entry. |
| `operations/81#0` | `sabik/shadowed` | `operations-81` | `KEEP` | [x] | [x] | Keep the offer in Operations with its three favors. Show the current count and the marks, then let players tear up the spent card. |

### 2D. Box and door lines · ten written

The Rule F insert at door F uses the Field manual text. Place the city sticker first. The name then appears on the Infection card and the card goes to Game End. The original printed order stays in Originals.

| Line Ref | Speaker / Pose | Voice ID | Verdict | Rev | Impl | Preserve / Cut / Edit / Digital Replacement |
| --- | --- | --- | --- | :---: | :---: | --- |
| `box/0001#0` | `coop/warm` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve Coop's March doctors/treatment monologue. `GameBox` & `PackageInsert` handle physical contents. |
| `box/0002#0` | `morris/clinical` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve Morris's August Soviet-alias monologue. Hands into Soviet `create-aliases`. |
| `box/0003#0` | `morris/stern` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve Morris's September PEARL Compound briefing after hidden-box discovery. |
| `box/0004#0` | `morris/stern` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve Morris's May Pursuit monologue. `GameBox` delivers Pursuit pieces & rules. |
| `box/0006#0` | `morris/clinical` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve Morris's June Infiltration monologue. `GameBox` delivers infiltration rules. |
| `box/0007#0` | `coop/warm` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve Coop's April Neutral-alias monologue. Hands into Neutral `create-aliases`. |
| `box/0008#0` | `morris/clinical` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve Morris's July Satellites monologue. `GameBox` delivers Satellite pieces & rules. |
| `door/14#0` | `narrator` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve New Zealand briefcase doorstep scene. Hands directly to `door14-briefcase` choice UI. |
| `door/19#0` | `narrator` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve briefcase-opened outcome (+6 budgetary units after mission). |
| `door/24#0` | `narrator` | `WRITTEN` | `KEEP` | [x] | [x] | Preserve briefcase-detonated outcome (bugged). Hands directly to `place-counter-surveillance` choice UI. |

---

## 3. Other Distinct Voice Lines (`CAST_ROSTER` Showcase & Orphaned MP3s)

All distinct voice entries outside `storyManifest.generated.ts` (plus the 1 shared ID `coop-d123`), audited across `apps/ui/src/lib/characters/cast.ts`, `apps/ui/src/lib/characters/voices.generated.ts`, `scripts/gen-voices.ts`, and `apps/ui/static/voices/*.mp3`.

| Voice / Beat ID | Source | Speaker / Pose | Verdict | Rev | Impl | Duplicate / Live Status & Action |
| --- | --- | --- | --- | :---: | :---: | --- |
| `coop-d123` | `cast.ts` + `storyManifest` | `coop/grim` | `KEEP` | [x] | [x] | **Shared live ID** with `debrief/123#0` (1961 archival extraction-denial memo). Keep active in both live play and debug cast. |
| `coop-prologue` | `cast.ts` (`STORY_THEATER_SCENES`) | `coop/commanding` | `SKIP` | [x] | [x] | Debug showcase only (paraphrase of `legacy/00-01`). Never play in live campaign (G02). |
| `coop-budget` | `cast.ts` (`STORY_THEATER_SCENES`) | `coop/warm` | `SKIP` | [x] | [x] | Debug showcase only (paraphrase of `legacy/03-07`). Never play in live campaign (G02). |
| `morris-may` | `cast.ts` (`STORY_THEATER_SCENES`) | `morris/stern` | `SKIP` | [x] | [x] | Debug showcase only (paraphrase of `legacy/05-01`/`05-02`). Never play in live campaign (G02). |
| `morris-oct` | `cast.ts` (`STORY_THEATER_SCENES`) | `morris/impressed` | `SKIP` | [x] | [x] | Debug showcase only (paraphrase of `legacy/10-06`). Never play in live campaign (G02). |
| `sabik-hidden` | `cast.ts` (`STORY_THEATER_SCENES`) | `sabik/shadowed` | `SKIP` | [x] | [x] | Debug showcase only (composite dead-drop teaser). Never play in live campaign (G02). |
| `sabik-unmasked` | `cast.ts` (`STORY_THEATER_SCENES`) | `sabik/bitter` | `SKIP` | [x] | [x] | Debug showcase only (paraphrase of `operations/76`). Never play in live campaign (G02). |
| `sabik-standoff` | `cast.ts` (`STORY_THEATER_SCENES`) | `sabik/intense` | `SKIP` | [x] | [x] | Debug showcase only (paraphrase of `debrief/181`). Never play in live campaign (G02). |
| `narrator-d182` | `cast.ts` (`STORY_THEATER_SCENES`) | `narrator` | `SKIP` | [x] | [x] | Debug showcase only (abridged `debrief/182`). Live play uses full `debrief-182`. Never play in live campaign (G02). |
| `operations-77` | `voices.generated.ts` / `static/voices/` | `narrator` | `SKIP` | [x] | [x] | **Orphaned MP3** (not in `storyManifest`). `operations/77` is `auto-handled` Intelligence File clue (`Debrief 191 · Feb 1962`). Removed the unused clip and manifest entry. Show the date in the debrief, then file the clue. |
| `operations-78` | `voices.generated.ts` / `static/voices/` | `narrator` | `SKIP` | [x] | [x] | **Orphaned MP3** (not in `storyManifest`). `operations/78` is `auto-handled` Intelligence File clue (`Debrief 224 · Apr 1962`). Removed the unused clip and manifest entry. Show the date in the debrief, then file the clue. |
| `operations-80` | `voices.generated.ts` / `static/voices/` | `narrator` | `SKIP` | [x] | [x] | **Orphaned MP3** (not in `storyManifest`). `operations/80` is `auto-handled` Intelligence File clue (`Debrief 113 · Jul 1962`). Removed the unused clip and manifest entry. Show the date in the debrief, then file the clue. |
| `operations-82` | `voices.generated.ts` / `static/voices/` | `narrator` | `SKIP` | [x] | [x] | **Orphaned MP3** (not in `storyManifest`). `operations/82` is `auto-handled` Intelligence File clue (`Debrief 151 · Aug 1962`). Removed the unused clip and manifest entry. Show the date in the debrief, then file the clue. |

---

## 4. Verification

### Inventory and audio

- Reconciled all 150 Legacy record IDs with the pack and all 223 original story lines with the current manifest. Five presentation-only lines went away. Door 28 and destruction of the sealed box replace the written 11-07 instruction. Both December paths go straight to the earned epilogue and annual review. The result is 218 lines across 216 references, including 208 voiced and ten written lines. D157 remains a decoy.
- Three supplied recordings were edited in place. Morris no longer asks for legible handwriting or introduces a conditional follow-up unconditionally. The freight bill ends before the Debrief Book lookup. Updated the captions, generation inputs, manifests and phrase anchors. Rechecked the three cuts with speech recognition. A full human listening pass remains open under G04.
- Accounted for all 224 source MP3s. Removed the four replaced December lines and four unused lookup recordings. Verified all 216 remaining files against their generated byte counts and decoded each with FFmpeg. The 208 live clips and eight debug-only samples account for every file. Rebuilt the manifests with `./scripts/gen-voices.ts --manifest-only` and checked `./scripts/gen-voices.ts --dry-run`.
- Made a second local transcription of all 208 live clips with Whisper small.en. Compared both passes with the captions and the 175 timed phrases. Reviewed the possible references to physical handling in context. The requests to answer questions lead to actual group decisions. Neither pass found a remaining page, card or book instruction. In 07-01, D163 and D220 the recognizer placed the first word late. The recordings confirm the [briefing](../playtests/tutorial-briefings.md) and [debrief](../playtests/tutorial-debriefs.md) cues at 5.48, 6.98 and 1.55 seconds, just as speech resumes.
- Printed directions on unvoiced restrictions, replacement objectives, infiltration maps, clue cards and room pieces stay available in Originals. Four previously unvoiced Intelligence lookups now show the date with the earned debrief. The separate freight bill keeps its own reading.
- Legacy card codes stay with the printed deck in Originals and debug. A reading sheet, its replay and the action log name a Legacy reading by its own heading or as the month’s briefing. Field Files captions a filed copy with its month, and the assessment form carries no caption. The engine’s notes for Relapse, Full Agent Status and Sabik’s two contacts go by name. `readingTitle` in `story/digital.ts` is the one place that names a reading.

### Played in the built app

Used `bun run start` and the [physical input harness](../../scripts/ui-playtest-cli.ts) at 1440×932 and 1728×1117. Neither viewport needed document scrolling.

- Started January with four operatives shared across two browsers. Coop delivered just the greeting. The guest advanced both clients into the creator, inspected a passport out of turn and had no edit or sign controls. The host signed seat one. The guest’s inspection closed, the second creator opened, and a reload preserved the turn and the taken occupation. Seats three and four followed. The last signature brought both clients to 01-02, without repeating the alias introduction.
- Started a fresh Prologue and reloaded before the first voice cue. The silent note appeared. The two readings led to agreement, nine Threat draws, the deal and turn one. The log contained the two meaningful readings. The three preparatory records were absent.
- Rehearsed later alias creation, the January Event grant before the budget, the two voices in D123, the April dated clue, and each edited recording in the debug workbenches. Checked the filed and destroyed copies separately. See the [shared guide and archive results](../playtests/tutorial-check.md).

### Review and recovery

The independent review of `4058cec` confirmed the four [guide corrections](../playtests/tutorial-check.md#follow-up-in-the-digital-edition) and found two gaps. Both were reproduced and corrected.

- **Order.** The lobby retained the order of arrival after a seat move. The builder and the host now use the game’s seated passport list. At 1728×1117 Anna hosted and moved to seat three. Bruno joined seat one at 1440×932. With non-default passports, Bruno signed first. Anna could inspect only, reloaded on her turn, then signed. Both clients advanced immediately. The [seat-order check](../../apps/ui/src/lib/session/attendance.test.ts) covers the host and guest projections.
- **Results.** D180 and D192 previously lost their movement and cover consequences. Rechecked the related returns in D104, D107, D123 and D182 as well. The initial memo in D123 reveals neither the second speaker nor the destination. The second line and its result fit on one page at both sizes. D192’s selectable cover and alias terms temporarily use the same space as the spoken infiltration cue. Selecting a term leaves just one note open.
- **Continuity.** With muted audio, 01-01 introduced the alias, 01-02 showed targets, and restoring the campaign offered the next unseen note. Stepped through all four recorded positions in both directions. Checked the new backup reader against all 1,246 staged saved positions. The filed Operations 81 showed its remaining uses and current marks at both sizes. Its last use and the spent discretionary budget each showed three marks on the native card. Confirmed a single tear.
- **Branches.** Projected the D180 return with the Exporter objective active and complete. The optional route choice appeared only in the active case. D192 queued losses on active identities and marked each other available alias on the participating passports in two-, three- and four-seat June setups. The live and filed text matched.

Neon XHigh independently verified the order, results and recovery at `9f2aa6a`. After the briefing order changed, restored existing Prologue and January saves on the rebuilt app. The Prologue reached its map and draws. January retained the active signer across a reload and continued to 01-02 on the final signature. At `fd4d037`, the reviewer checked 2,828 positions across both branches and both versions of the briefing order. An old recording paused before a retired draw stops before the reveal even when live play can proceed.

The corrected D190 recording exposed a mismatch between the filed text and the original archive. The [search check](../../apps/ui/src/lib/tutorial/terms.test.ts) now runs the actual filed text of all 152 playable debriefs through the same speaker boundaries used for dialogue. At both sizes the voice moved from **Disrupt trials** to **Exposed cities**. Both links worked again in the filed copy.

### Replacement objectives

All 11 Operations replacements (66–69 and 83–89) share the engine’s title and goal with Field Files. This is a change in the mission. Give it a short reading immediately after the old objective is torn. Omit the deck draw, the two printed debrief numbers and all filing directions. [Originals](directives/009-originals.md) keeps the complete source.

These earlier rehearsals predate [direct handling on the table](../playtests/table-controls.md). Tearing now requires a full drag.

- In **Box & Dossiers**, cancelled a short drag and a keyboard confirmation. A full drag and a second Enter each completed a stack once. Checked one and three objectives and four restrictions. Each covered card exposes its own title. Only the top card shows its goal.
- In **Table & Turns**, staged a failed June at both laptop sizes. D190 named four cities. Marked Warsaw, Madrid, Istanbul and Rome. After D116, retired 06-05, read the new Control Center goal (66), retired 06-03 and read the new quarantine goal (89). The Safehouse carried over. The budget followed. Found both new goals in **Field files → Reserve**. Searching for “Control Center” preserved the links. Neither client requested a scan.
- Restored a two-player save at D116 in a private room. The host had the guide on at 1728×1117 and the guest had it off at 1440×932. Reloading after one Enter cancelled the guest’s unconfirmed tear. The guest then tore 06-05 by dragging. The host reloaded at 66 and confirmed the next tear by keyboard. Both clients reached 89. Each advance closed the host’s open note, and the budget waited for both people to agree. The saved replay showed D116 and both replacements in order, with the tear controls disabled. No original images loaded.
- Checked both branches across 46 staged results at two seats, including replacements issued by a later decision. The 44 stacks retired 86 cards. The 22 individual replacements covered all 11 templates. Reopened 116 positions each for v5 and v6 and 204 for v7, including retired draws and both sides of every tear. Old briefings kept their order. No recording disclosed a replacement before its reveal.

Neon XHigh approved the integration at `84a0f95`. The reviewer checked 34 transitions, including replacements after a decision, and 292 positions from older June and September recordings. The older recordings kept their original order. All 11 replacement goals and their links were available at their own reveal.

### Staged campaign coverage

Projected six accelerated campaigns through the engine, covering both November paths at two, three and four seats. Across the six runs with objective retirement, 10,671 commands produced 3,342 presentation steps. The combined sequences omit 771 redundant draws and 429 logistics readings. They retain all 12 Event additions and 66 replacement objectives. Restored 3,786 saved presentation positions across the two-seat runs in formats 5, 6 and 7. The [resume check](../../apps/ui/src/lib/session/presentation.test.ts) also covers a save paused at a superseded draw and the earlier stopping point required for its replay.

The staged paths reached 126 distinct Legacy references. The engine handles 23 more inside grouped grants. A separate September rehearsal covered the remaining record, with and without a Chronic Infection. The card arrived in the discard in one case and was torn up in the other. These runs exercise presentation order and recovery. The earned campaign has its own [play log](../playtests/seaside.md).
