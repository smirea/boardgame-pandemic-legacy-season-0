<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DialogueTheater, { type DialogueBeat } from "#lib/story/DialogueTheater.svelte";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { CAST_ROSTER, characterBustFor, type CharacterId, type PoseId } from "./cast.ts";

  type Props = {
    palette: Palette;
    selectedId?: CharacterId;
    sabikUnmasked?: boolean;
  };
  let { palette, selectedId = $bindable("coop"), sabikUnmasked = false }: Props = $props();

  const character = $derived.by(() => {
    const found = CAST_ROSTER.find((c) => c.id === selectedId);
    if (!found) throw new Error(`Unknown cast character "${selectedId}"`);
    return found;
  });
  const selectionKey = $derived(`${character.id}:${sabikUnmasked}`);
  let beatSelection = $state<{ key: string; index: number } | null>(null);
  let poseSelection = $state<{ key: string; pose: PoseId } | null>(null);

  const defaultBeatIndex = $derived(character.id === "sabik" && sabikUnmasked ? 1 : 0);
  const beatIndex = $derived(beatSelection?.key === selectionKey ? beatSelection.index : defaultBeatIndex);
  const poseOverride = $derived<PoseId | null>(poseSelection?.key === selectionKey ? poseSelection.pose : null);

  $effect(() => {
    void selectedId;
    untrack(() => {
      if (soundscape.auditioningCast) soundscape.stopVoice();
    });
  });

  const activeBeat = $derived.by(() => {
    const beat = character.beats[beatIndex];
    if (!beat) throw new Error(`CastBoard beatIndex ${beatIndex} out of bounds for ${character.id}`);
    return beat;
  });
  const activePoseId = $derived<PoseId | undefined>(
    poseOverride ??
      (character.id === "sabik" && sabikUnmasked ? "bitter" : activeBeat.pose ?? character.poses?.[0]?.id),
  );

  const toneForCharacter = (id: CharacterId): DialogueBeat["tone"] => {
    if (id === "morris") return "crimson";
    if (id === "sabik") return "medusa";
    if (id === "narrator") return "steel";
    return "amber";
  };

  const dialogueBeats = $derived<DialogueBeat[]>(
    character.beats.map((b, idx) => {
      const chosenPose = idx === beatIndex ? activePoseId : b.pose;
      return {
        id: b.id,
        voiceBeatId: b.id,
        speaker: character.id,
        speakerName: character.name,
        speakerRole: character.callsign,
        side: character.side,
        bustUrl: characterBustFor(character, chosenPose),
        month: `${b.month} · ${b.title.toUpperCase()}`,
        title: b.title,
        line: b.line,
        tone: toneForCharacter(character.id),
        poseLabel: chosenPose,
      };
    }),
  );

  const SEATS = ["black", "green", "pink", "white"] as const;
</script>

<DeskSurface {palette} padded={false}>
  <div
    class="cast-stage"
    {@attach feedback("CastBoard", () => ({ selectedId, beat: activeBeat.id, pose: activePoseId ?? null }))}
  >
    {#key selectionKey}
      <DialogueTheater
        {palette}
        beats={dialogueBeats}
        {beatIndex}
        poses={character.poses}
        {activePoseId}
        onselectpose={(id) => (poseSelection = { key: selectionKey, pose: id })}
        onselectbeat={(idx) => {
          poseSelection = null;
          beatSelection = { key: selectionKey, index: idx };
        }}
        onstep={character.beats.length > 1
          ? (delta) => {
              poseSelection = null;
              beatSelection = {
                key: selectionKey,
                index: (beatIndex + delta + character.beats.length) % character.beats.length,
              };
            }
          : undefined}
      />
    {/key}

    <!-- Compact Operative Roster Strip along the dark walnut lower edge (transparent cutouts, zero beige boxes) -->
    <div class="agent-rail" aria-label="Active table operatives" {@attach feedback("OperativeRosterRail", () => ({ seats: SEATS.length }))}>
      {#each SEATS as seat (seat)}
        {@const id = agentRoster[seat]}
        <div
          class="agent-chip"
          style:--seat-col={seat === "white" ? "var(--seat-white-rim)" : seat === "black" ? "var(--seat-black-rim)" : `var(--seat-${seat})`}
          {@attach feedback("RosterOperative", () => ({ seat, surname: id.surname, affiliation: id.affiliation }))}
        >
          <div class="chip-cutout" aria-hidden="true">
            <AgentPortrait {palette} {seat} size="sm" transparent />
          </div>
          <div class="chip-copy">
            <span class="chip-name">
              <InlineSymbol id={id.affiliation} size="sm" />
              <strong>{id.surname}</strong>
            </span>
            <span class="chip-occ">{pack.occupationById[id.aliases[id.affiliation].occupationId]?.name ?? ""}</span>
          </div>
        </div>
      {/each}
    </div>
  </div>
</DeskSurface>

<style>
  .cast-stage {
    display: grid;
    grid-template-rows: 1fr auto;
    min-height: clamp(29.5rem, calc(100vh - 11.4rem), 40.5rem);
  }

  .agent-rail {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3);
    padding: var(--space-2) var(--space-4) var(--space-3);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border-top: 1px solid var(--border-strong);
  }

  .agent-chip {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2-5);
    padding: var(--space-1-5) var(--space-2-5) var(--space-1-5) var(--space-2);
    background: color-mix(in srgb, var(--surface-chrome) 84%, transparent);
    border: 1px solid var(--border-subtle);
    border-left: 3.5px solid var(--seat-col);
  }

  .chip-cutout {
    flex: none;
    margin-top: calc(-1 * var(--space-4));
    filter: drop-shadow(0 6px 10px color-mix(in srgb, var(--ink-paper) 72%, transparent));
  }

  .chip-copy {
    display: grid;
    gap: var(--space-0-5);
    min-width: 0;
  }

  .chip-name {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--surface-map-margin);
  }

  .chip-occ {
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  @media (max-height: 780px), (max-width: 1340px) {
    .agent-rail {
      gap: var(--space-2);
      padding: var(--space-1-5) var(--space-3) var(--space-2);
    }

    .agent-chip {
      gap: var(--space-1-5);
      padding: var(--space-1) var(--space-2) var(--space-1) var(--space-1-5);
    }

    .chip-name {
      gap: var(--space-1);
      font-size: var(--font-size-control);
      letter-spacing: 0.03em;
    }

    .chip-occ {
      font-size: var(--font-size-label);
    }
  }
</style>
