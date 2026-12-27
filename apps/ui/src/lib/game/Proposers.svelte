<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import SeatAvatar from "#lib/agents/SeatAvatar.svelte";
  import type { Palette } from "#lib/scene/palette.ts";

  /** The people proposing one answer to a group decision. `id` names them for the answer's own control. */
  let { people, id, palette, onLight = false }: {
    people: readonly { name: string; color: PassportColor }[];
    id: string;
    palette: Palette;
    onLight?: boolean;
  } = $props();
</script>

{#if people.length}
  <span {id} hidden>Proposed by {people.map(p => p.name).join(", ")}</span>
  <span class="proposers" aria-hidden="true">
    {#each people as person (person.color)}
      <SeatAvatar {palette} seat={person.color} label={person.name} size="xs" {onLight} response />
    {/each}
  </span>
{/if}

<style>
  .proposers { display: flex; }
  .proposers > :global(* + *) { margin-left: calc(-1 * var(--space-2)); }
</style>
