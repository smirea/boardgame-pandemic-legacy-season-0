# Tracking Device after Quarantine

December 13 · B01, E05, E06, E10, D06, V04 · Disposable starts on `dc29db9d` with this change. Campaign spoilers.

[The tile](../game/records/tile/c28507.md) permits a free look during Do Actions. It has no once-per-turn limit. Apply [Using effects](../game/rules/rulebook.md#using-effects) with the [shared knowledge ruling](../design/directives/007-rebuild.md#table-knowledge-and-covering-a-seat). The team can already inspect a run of single-card groups at the top. This includes a lone remaining card. When either of the first two positions is unknown, a new look clears Undo. Otherwise the refusal points to **Decks → Inspect known threats**. That inspection is local. This supersedes the earlier [short deck recheck](equipped-check.md#short-deck-recheck).

## Reproduce the second look

In a copy of `september-pearl` with two players and seed 7, clear active restrictions. Give Agent 2's active alias Tracking Device. Replace the first objective with Operations 68 (Debrief 233 on success), place both Soviet teams in Shanghai and move the Shanghai Infection to second in the Threat deck. Set one unknown group of the deck's full size. These changes stage the mid-turn interaction without playing through the retry.

- Ran the built Table & Turns first, then imported the same start through Continue → One screen at 1440×932 with motion and 1728×1117 with reduced motion. Confirmed Tracking Device with Enter. Four actions remained. Algiers was first and Shanghai Infection second. At 1440 drove to Atlanta, read the refusal, reopened both cards from Decks and successfully undid the drive.
- Acquired Shanghai, continued 233, tore the Infection and peeled its sticker with Enter. Escape disarmed the first tear at 1440. Only Algiers remained known. Drove to Atlanta again and confirmed the free look. Two actions remained. Undo cleared and the pair became Algiers and Pyongyang. At 1728 skipped the drives, closed the second spread immediately and reopened the pair from Decks. No document scroll on sampled screens.
- Shared table on the worktree relay, three disposable profiles. The 1440 host held Agent 2. The 1728 peer stayed on the map during the first look and inspected the pair independently. The peer's open one-card spread gained Pyongyang on the second look. Reload restored the table quietly and Decks still showed both faces. An unseated observer had no inspection in Decks on either look.
- On separate One screen imports, the empty deck gave its own refusal at zero actions. The old one-card position reopened Saigon locally and the old Forecast order reopened all six cards. In Passports → Used this turn at both sizes only Politician and Authorization Code 424 showed the mark.

No new input, cue or motion path. The existing [Orders and ThreatSpread paths](../design/motion.md#operatives-setup-and-turns) open the permitted deck faces in numbered slots. Algiers kept its first slot. The second changed from Shanghai Infection to Pyongyang only after removal and a new look. Measured left edges for the pairs were 424 and 728 px at 1440, 509 and 874 px at 1728. Escape returns to the table. The public log identifies the look without naming either city.

## Recording boundary

The old command appended a Tracking Device turn marker, even after Forecast. Only a recorded addition of that marker selects the old rule. A continued save keeps the historical data. Live options and passport status ignore the marker. No save or wire version changed.

Used `./scripts/recording-coverage.ts` per file. All 24 commands across nine files verified and the embedded end saves matched. These include overlapping staged runs. Compared each parsed backup with its last patch frame, command replay and last UI replay frame. All 33 initial and subsequent command frames passed `violations`.

| Source | Files | Commands |
| --- | ---: | ---: |
| Before editing, ordinary peek, one-card peek and peek after reversing Forecast | 3 | 5 |
| Reconstructed older peek field and private log | 1 | 1 |
| Table & Turns, both One screen downloads and host download | 4 | 15 |
| One screen resume after an old marked peek, then Quarantine and a fresh peek | 1 | 3 |

Reversing the unknown suffix in each of the four mixed-history positions left both player views, the observer view and the refusal unchanged. Checked zero actions and deck sizes 0, 1, 2, 3, 4 and 6 separately. A three-card group becomes entirely known by elimination after the first two. No earned campaigns, WAN or audible playback checked.

## Integrated look after quarantine

With `36b866a1` and the compact site choices, repeated the seed 7 September rehearsal in Table and One screen at both laptop sizes. The first look showed Algiers and Shanghai. After acquiring Shanghai, reading 233, tearing the Infection card and peeling its sticker, the free look returned. It showed Algiers and Pyongyang with three actions still available. The three-command copy replayed through all five presentation stops. The 12 earned recordings through the September result also passed 2,288 commands and 2,908 frames, including 608 presentation stops. The second look was exercised in the controlled start.
