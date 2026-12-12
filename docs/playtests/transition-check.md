# Recorded transitions · B07 P08 V01

**Lead only, full spoilers.** December 12, 2026. Controlled engine rehearsals from `f74e135` with disposable recordings. I ran [the executable](../../scripts/recording-coverage.ts) in text and JSON modes and compared ordered cue lists with the original session output. The [guide](../../apps/playtest/GUIDE.md#reading-the-transition-evidence) defines the counts.

## Observed

- Seed 42, three seats, January through December. I recorded `BEGIN_JANUARY` and each attempt using `advanceThroughMonth` with Sabik declined, no voluntary actions and one recording per attempt. All 23 results matched the final save. The 1,785 verified steps covered 12/27 command types, 13/13 phases and 7/7 active and failed objective kinds. All 61 objectives failed. December reached `finished` on step 57. All 3,775 cues matched in order across 36/55 kinds and 1,184 multi-cue steps.
- Separate Prologue, same seed and seats. I drove to Atlanta on step 12 and undid it on step 13. The 68 commands generated 130 cues in order, including 47 multi-cue steps. Step 0 generated a phase change, five readings and one filing. The drive generated one pawn move. Undo generated no cues and removed the drive from retained effects. Step 67 closed the game with two newly failed objectives and no objective resolution cues.
- A separate November `lab-liabilities-gain` board had a team in Washington. Acquiring `lab-win` generated a phase change, a reading, an objective resolution and game end, in that order. The report credited one known-cities completion. A recording starting on that result and continuing to upkeep earned no completion.
- The Prologue, an embedded copy, a prefix, an interior slice, a standalone save and a repeated audit refusal gave one history, two matched checkpoints and one refusal. Existing JSON fields matched the base executable. Both formats repeated byte for byte. Reversing file order and splitting at frame 16 preserved the counts. An empty recording, a commandless step, a snapshot and refusals alone gave zero transition evidence.
- A conflicting drive, a partial overlap and a repeated drive from a world restored by Undo each produced exit 1 and excluded the competing file. A rejected command and a mismatched patch at step 1 each left only step 0 credited. An unknown command with an empty patch earned nothing and exited 1.

## Compatibility and limits

- A recording missing historical Intensify membership recovered the public discard and generated one escalation cue. A legacy single-pin fitting verified as one recorded `FIT`. Its replay can expand into several internal commands. The game exposes only the final world on that path, so the report warns and leaves the cue batch unavailable. The same applies when legacy replay corrects an Undo result.
- The [live recorder](../../apps/ui/src/lib/session/session.svelte.ts) normally starts a fresh history on `START_GAME`. A seated lobby cannot prove the preceding joins, renames or passport assignments. The rehearsal used the combined `DECIDE` answer for creating aliases. Individual `SIGN_PASSPORT` commands need their own evidence. The terminal phase rejects further commands. Its incoming transition establishes the visit.
- [Debrief 157](../../apps/ui/src/lib/story/dispositions.ts) is a decoy. No reading of it is expected. A generic reading cue cannot verify the identity or treatment of any story item. The 55 kinds remain in the denominator even when a branch or a particular recording cannot produce them.

## Still open

The year rehearsal leaves 15 command types, 19 cue kinds and every completion kind missing on that path. The Prologue and lab evidence stay separate. Reconcile the actual campaign, alternate branches, available controls and outcomes by ID. Check animation order and intermediate positions on both seats, including simultaneous travel, interruption, reversal, reduced motion and tab restoration. Check sound and player discovery in the built UI. This offline report cannot certify those behaviors.
