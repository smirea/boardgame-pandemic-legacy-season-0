# 011 · Effortless table and direct play

Owner direction, December 13, 2026. This builds on [007](007-rebuild.md) and refines the resting-table and inspection rules in [004](004-december-table.md) and [007](007-rebuild.md) so the fastest, clearest play pattern is always the natural default.

## Information at rest and on hover

- **Show key counts where the eye already looks.** Keep Player and Threat decks and discards free of count badges, show exact counts in inspection headlines and accessible labels, keep the Threat deck's draw-risk pressure readable at a glance, and show all drawable cities in a tiered probability heatmap ("Could come up") alongside primed Incident and Outbreak flashpoints.
- **Answer inspection questions on hover.** Open compact, pointer- or anchor-adjacent slips using `chooseAnchorSide` (`@stefan.inc/boardgame-engine`) so city and piece telemetry appears beside the hovered target while clearing printed labels, open rings, and screen edges.
- **Preview objectives, calendar, box, and hands without clicking into dialogs.** Hovering an objective reveals its full target, team counts, progress, and board marks; hovering the Month track previews campaign months and chronicle summaries; hovering a Game Box compartment previews its contents (clicking pins or opens); hovering a City card in any hand lights that city on the map, and hovering a seat or portrait lifts and highlights its standee.
- **Let reference collections scroll naturally.** Lay out Legacy Readings (grouped by month), Field Files, Game Box inventories (with cross-box kind filters), and Between-game Upkeep passports and receipts as scannable, scrollable views (`/* lint-design:allow-scroll */`) instead of splitting them into small manual pages. Keep the resting tabletop itself at zero document scroll across `1440×932` and `1728×1117`.

## Direct-on-table play over modals

- **Act directly on the city, card, or piece.** Clicking a city either performs its unambiguous move or opens a radial action ring (`radialArcLayout` from `@stefan.inc/boardgame-engine`) beside the disc, opposite the hover slip.
- **Pick payments right in the hand and off-board cards in a floating spread.** When an action or Event needs City cards from your hand, illuminate eligible cards directly in `PlayerHand` (`handPick`) with `Beacon` instead of cloning cards into a detached dialog. When a choice draws from off-board piles (discards, Threat deck, teammate hands), float real cards over the live map (`CardPick`).
- **Play Event cards on the table.** Aim map-targeted Events (Airlift, Border Security, Safehouse placement, agent/cube removals, Forecast, team moves) directly on cities, pawns, vans, or a floating `CardPick` rather than opening a full-screen Event dialog.
- **Keep the Orders rail lean and decisive.** Show legal actions first with inline target/cost summaries and faded unavailable actions below so players can hover refusal reasons directly. Let `Done` advance immediately once all actions are spent, confirming inline only while actions remain.
- **Dock between-game spending beside the live board.** Mount `Budget` inside `Scrim` with `asideMode="dock-right"` so players inspect and click cities directly on the pannable map when placing Permanent Safehouses and Counter-Surveillance stickers.
- **Keep post-action turn resolution in one steady zone.** Avoid bouncing the pointer between the sidebar and distant desk corners during Player draws, Escalations, and Threat flips; stack flipped Threat cards with hover-to-front focus and scale hold timing to actual danger.

## One visual cue for next actions

- **Standardize on `Beacon`.** At rest, mark only the active player with a bouncing bar beneath the portrait and cards. Show travel destinations only after an action is chosen. Keep the hovered object unmarked. Use hover to identify related objects elsewhere when the connection needs explaining. Every "click me next" cue uses `#lib/symbols/Beacon.svelte` and the [local workbench](../beacons.md) with semantic tones (`attention`, `danger`, `warn`, `muted`, `accent`, `info`) across cities, standees, vans, hand cards, decks, and action buttons.

## Spacious, pannable, idle-silent tabletop

- **Let the player frame the map.** Support bounded pan and zoom (`OrbitControls` drag and wheel, `WASD`/Arrows pan, `R` reset/fit) paired with `measurePanels` (`@stefan.inc/boardgame-engine/svelte`) so the resting camera dynamically clears open rails and docked drawers.
- **Keep idle WebGL work at zero.** Avoid `backdrop-filter` over the canvas and use `restWhenStill`. Beacon animates in the overlay while the window is focused. Pause it on blur or hide.

## Shared multiplayer undo and living audio

- **Use the engine's multiplayer undo tribunal.** Routine moves undo instantly; moves that revealed hidden information open a unanimous table vote via `@stefan.inc/boardgame-engine`'s `requestUndo`/`castUndoVote`/`pruneUndoVote` and `UndoTribunal`, showing each voter's illustrated portrait, choice, and retraction.
- **React audibly to live play.** Pair the adaptive period score and rising tension motifs with contextual, non-intrusive handler/radio voice lines responding to gameplay milestones (escalations, outbreaks, burn warnings, objectives, infiltrations).

### Operative voices · December 13, 2026

Give each face a recognizable voice and a personal way of speaking. Follow [Season 2’s example](https://github.com/smirea/boardgame-pandemic-legacy-season-2) for brief, varied encounters. Jack might offer to get you a table, then ask you to save his seat as he leaves. Keep that same charm when he changes passports. His Allied accent is American, his Neutral one European and his Soviet one Russian. Let the accent come through naturally and keep the dialogue easy to follow.

**Working assumptions.** The active passport determines the accent wherever the operative travels. Temporary identities use the American voice. Give each operative a specific European accent for their Neutral passport. Let the recipient answer a handoff and the outgoing identity respond when a cover burns.

### Contacts in the city · December 13, 2026

Give every human contact a name, a recognizable voice and a sense of how they know you. Hear their greeting when they join a passport. A familiar face gets a warm welcome on arrival. Under another alias, Nico Serra still recognizes your shoes. Another operative gets his best guess at their shoe size. Let contacts react in character when their ability works.

**Working assumptions.** The contact knows the passport they joined. Other aliases on the same operative count as disguises. Use one speaker per arrival, favoring a contact who just helped, then a familiar face, then someone who sees through a disguise. Retire contacts with their crossed-out sticker or burned alias. Visas and equipment keep the operative’s existing reaction.

### Voices at the table · December 13, 2026

Let the person affected speak. A passenger can complain about the driving, a teammate can thank the person who just helped and an operative who spots new agents can warn the table. Keep illness and recovery personal. On a signature, try the new accent immediately. Save the souvenir line for completing a travel collection. Let the first operative on a second attempt acknowledge the setback.

Give each team one voice and call sign across its vans. Bluebird is confident, Kestrel dry and Volna precise. Let a single team report a successful sweep. When teams are recalled, keep the Incident effects and give the radio to the returning crew.

Rotate common lines per speaker and cover. Every fourth spoken reunion leaves room for the other operative to reply in their own accent. Drop the reply if play moves on. Give readings priority, keep ordinary draws and solo travel quiet, and never hold the next action for a line.
