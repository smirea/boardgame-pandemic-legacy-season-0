<script lang="ts">
  import { pack, type PlayerView, type ObjectiveView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";

  let { view, palette, choosing, oninspect }: {
    view: PlayerView;
    palette: Palette;
    choosing: boolean;
    oninspect: (objective: ObjectiveView) => void;
  } = $props();

  function progress(o: ObjectiveView) {
    if (o.status !== "active") return o.status;
    if (o.revealedTargetCity) return pack.cityById[o.revealedTargetCity].name;
    if (o.targetCities?.length) return o.targetCities.map((id) => pack.cityById[id].name).join(" + ");
    if (o.remainingCandidates) return `${o.remainingCandidates.length} possible cities`;
    if (o.trialCities.length) return `${o.trialCities.length} trial sites`;
    if (o.infiltrationSite) return pack.sites[o.infiltrationSite].name;
    if (o.kind === "pursuit") {
      const count = Object.values(view.game!.cities).filter((c) => c.pursuit).length;
      return `${count} ${count === 1 ? "lead" : "leads"}`;
    }
    return "In progress";
  }
</script>

<nav aria-label="Objectives" {@attach feedback("FieldNotes", () => ({ month: view.campaign.month }))}>
  {#each view.game?.objectives ?? [] as o, i (o.id)}
    <InspectSlip {palette} headline={o.title} align="right" placement="left" compact disabled={choosing || o.status !== "active"}>
      {#snippet trigger()}
        <button type="button" class:completed={o.status === "completed"} class:failed={o.status === "failed"} onclick={() => oninspect(o)}>
          <PaperSheet {palette} stock="manila" tilt={i === 1 ? 1.5 : -1} seed={i + 3}>
            <div>
              <strong>{o.title}</strong>
              <span><InlineSymbol id="target" />{progress(o)}</span>
            </div>
          </PaperSheet>
        </button>
      {/snippet}
      {o.description}
    </InspectSlip>
  {/each}
</nav>

<style>
  nav { display: grid; gap: var(--space-2); width: 15.25rem; }
  nav :global(.inspect-anchor) { width: 100%; }
  button { cursor: pointer; text-align: left; width: 100%; transition: translate var(--duration-standard) var(--ease-mechanical); }
  button:hover, button:focus-visible { translate: -0.625rem 0; }
  div { padding: var(--space-2) var(--space-3); display: grid; gap: var(--space-1); line-height: 1.1; border-left: 0.25rem solid var(--ink-stamp-soviet); }
  strong { font-family: var(--font-display); font-weight: 700; font-size: var(--font-size-card-title); }
  span { display: flex; gap: var(--space-1-5); align-items: center; font-size: var(--font-size-label); text-transform: capitalize; }
  .completed div { border-color: var(--ink-stamp-neutral); color: var(--ink-stamp-neutral); }
  .completed strong, .failed strong { text-decoration: line-through; }
  .failed div { color: var(--ink-stamp-soviet); }
</style>
