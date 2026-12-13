# 008 · Teach at the table

Owner direction, December 12, 2026. This extends [007](007-rebuild.md) with optional local guidance. Assume familiarity with the previous seasons and no knowledge of this one.

## Show the difference

In either starting path, introduce the high-level mission first, then point to the actual map, the Threat pile, the cities the players just drew, their objectives, and their own operative identity. Show three groups of three cards with the number of agents in each city. Let the player continue drawing while the guide is open. Explain affiliations and regions, Soviet agents and Incidents, CIA teams (all three types work for the CIA) and active vs. inactive teams with a visual example, surveillance eyes, safehouses, flights, and turns without using jargon before defining it. Keep the hand, orders and log usable. The first turn should put the objective within reach.

Cover temporary aliases during Prologue selection and permanent passports during January alias creation and January’s first turn: creating Allied aliases (name, occupation, cosmetic disguises, specialization later), eventually holding three aliases (one active at a time), switching characters between games, scratching cover, the three cover marks (discard, liability on that alias only, and permanently burned), and end-of-game assets and contacts. Keep all guidance updated for digital play, stripping physical-only handling. Provide an on-demand **Field guide** spread (`Key concepts`, `Objectives & teams`, `Turns & travel`, `Characters & cover`) from the lobby, opening handoff, alias creation, table tour, table nav, and table menu.

## Let a word teach

In Coop’s opening briefing, “Soviet agents” gets the hostile piece. His greeting to the operatives and Agent Sabik get no such mark. Show one example city with agents, then a safehouse and the team van, then all three affiliations and six patterned regions. Explain how to get into a Soviet city when he mentions the Reds. Use the player’s familiar pieces and two or three short points. Keep the spoken and printed words intact.

A first introduction appears above the dialogue as the speaker reaches the phrase. Anchor it to the reading, line and words in data. Follow the actual voice clock, including a change of speed or a stall. For a silent reading, allow local browsing. Hover, keyboard focus and selection can bring an explanation back. The next line, face, page or screen releases the old explanation. Leave narrative uses of a word alone.

## Preserve discovery

A hint can use only the current disclosed material and the viewer’s projection. An unanswered question, unexplored room, unearned rule, hidden mark or undrawn card stays unknown. Keep the same boundary for accessible text. Use the typeset reading or terms adjacent to a game card. Keep [source scans](009-originals.md) in debug.

The guide never dispatches, advances a reading, changes a vote or blocks the next legal action. A player can skip a tour, turn help off or revisit introductions locally. A muted game and reduced motion must remain usable. Replays and debug rehearsals leave live progress alone.

## Author and rehearse

Use the [tutorials index](../../../apps/ui/src/routes/debug/tutorials/+page.svelte) with the production renderers. Keep the [topic registry](../../../apps/ui/src/lib/tutorial/topics.ts), [sequences](../../../apps/ui/src/lib/tutorial/sequences.ts) and [dialogue references](../../../apps/ui/src/lib/tutorial/dialogue.ts) independent of scene choreography. Bind targets to the same projections and physical piles as the board. Review every new card face and line for genuine teachable terms, even when the answer is none. Check fast advance, repeat, interruption, silence and opt-out at both laptop sizes.

1. Start with a topic. Choose an example city, the affiliation and region key, a draw group or a few steps. Reuse the game’s painters. Give a later discovery its disclosure condition in [the guide](../../../apps/ui/src/lib/tutorial/guide.svelte.ts). A new condition needs a check against the projected campaign, including the reading in progress.
2. For a demonstration, pick a phase or decision and a target for each step. A city, the latest revealed Threat city, a pile and a named table element all work. Set a draw threshold only when the player’s action should move the guide along. Let the table provide coordinates each frame.
3. For a reading, use its reference and append `#1` for a second line. Add the exact phrase and topic in [briefings](../../../apps/ui/src/lib/tutorial/briefings.ts) or [debriefs](../../../apps/ui/src/lib/tutorial/debriefs.ts). Use `occurrence` for repeated words and `at` in recording seconds for spoken phrases. Leave written phrases untimed. Give a reviewed line without a teaching point an empty list. Verify the phrase in both the caption and filed copy wherever it appears.
4. For print, connect the visible side in [card topics](../../../apps/ui/src/lib/tutorial/cards.ts). Use [rules vocabulary](../../../apps/ui/src/lib/tutorial/vocabulary.ts) for mechanical prose and [references](../../../apps/ui/src/lib/tutorial/references.ts) for decisions, printed rules and symbols. Keep quotations on their reviewed phrases. Inside a button or inspection slip, put links in the adjacent detail surface so the original action stays accessible.
5. Open the index by reference. Try voice, silent reading, turning the object, the next line, reset and disabled guidance. Then use a real campaign projection on each side of any new disclosure. Debug’s unrestricted catalog alone cannot verify the boundary.

**Working assumptions.** The preference belongs to this browser. First introductions belong to a campaign on that browser. A private inspection can interrupt a hint without delaying anyone else. The printed rules and engine take precedence over example wording.
