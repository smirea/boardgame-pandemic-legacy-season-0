<script lang="ts">
  import { pack, type CityId, type PlayerView, type ObjectiveView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  const guide = getGuide();

  let { view, palette, choosing, pinned, onpreview, oninspect }: {
    view: PlayerView;
    palette: Palette;
    choosing: boolean;
    pinned?: { id: string; city?: CityId };
    onpreview: (id?: string) => void;
    oninspect: (objective: ObjectiveView) => void;
  } = $props();

  function progress(o: ObjectiveView) {
    if (o.status !== "active") return o.status;
    if (o.infiltrationSite) return pack.sites[o.infiltrationSite].name;
    const count = o.positions.length;
    if (!count && view.phase.startsWith("setup.")) return "Awaiting the deal";
    const covered = o.positions.filter(p => p.required && p.active >= p.required);
    if (o.kind === "pursuit") return `${count} ${count === 1 ? "lead" : "leads"}`;
    if (o.remainingCandidates) return `${count} possible ${count === 1 ? "city" : "cities"}${covered.length ? " · " + covered.length + " covered" : ""}`;
    if (o.kind === "quarantine-exposed" && count > 1) return `Any one of ${count} cities`;
    if (o.kind === "disrupt-trial") return `${covered.length} of ${count} sites covered`;
    if (o.positions.length) return o.positions.map(p => `${p.required && p.active >= p.required ? "✓ " : ""}${pack.cityById[p.city].name}`).join(" + ");
    return "In progress";
  }
</script>

<nav aria-label="Objectives" {@attach guide?.mark("objectives")} {@attach feedback("FieldNotes", () => ({ month: view.campaign.month }))}>
  {#each view.game?.objectives ?? [] as o, i (o.id)}
    {@const marked = pinned?.id === o.id}
    {@const point = marked && pinned?.city ? o.positions.find(p => p.city === pinned?.city) : o.positions.length === 1 ? o.positions[0] : undefined}
    {@const team = o.status === "active" && point?.required ? pack.cityById[point.city].affiliation : undefined}
    <InspectSlip {palette} headline={o.title} align="right" placement="left" compact disabled={choosing || marked || o.status !== "active"}>
      {#snippet trigger()}
        <button type="button" class:marked class:completed={o.status === "completed"} class:failed={o.status === "failed"}
          onpointerenter={() => onpreview(o.id)} onpointerleave={() => onpreview()}
          onfocus={e => { if (e.currentTarget.matches(":focus-visible")) onpreview(o.id); }} onblur={() => onpreview()}
          onclick={() => { onpreview(); oninspect(o); }}>
          <PaperSheet {palette} stock="manila" tilt={i === 1 ? 1.5 : -1} seed={i + 3}>
            <div>
              <strong>{o.title}</strong>
              <span>
                {#if team && point && point.required}
                  <InlineSymbol id={team} />
                  {pack.cityById[point.city].name} · {palette.affiliation[team].label}
                  <em>{point.active >= point.required ? "✓ " : ""}{point.active}/{point.required}</em>
                {:else}
                  <InlineSymbol id="target" />{marked && pinned?.city ? pack.cityById[pinned.city].name : progress(o)}
                {/if}
                {#if marked}<b aria-label="Clear map marks">×</b>{/if}
              </span>
            </div>
          </PaperSheet>
        </button>
      {/snippet}
      <p>{o.description}</p>
      {#if o.acquireRule}<p>{o.acquireRule}</p>{/if}
      {#if o.identify}<p>Identify · {o.identify}</p>{/if}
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
  .marked div { background: var(--surface-sticker); border-color: var(--ink-stamp-allied); }
  b { margin-left: auto; }
  em { margin-left: auto; font-weight: 700; font-style: normal; white-space: nowrap; }
  .completed div { border-color: var(--ink-stamp-neutral); color: var(--ink-stamp-neutral); }
  .completed strong, .failed strong { text-decoration: line-through; }
  .failed div { color: var(--ink-stamp-soviet); }
</style>
