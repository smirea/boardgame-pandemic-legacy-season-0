<script lang="ts">
  import { pack, type CityId, type PlayerView, type ObjectiveView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import SymbolTrack from "#lib/symbols/SymbolTrack.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import { pursuitWarning, readyOrder } from "./orders.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  const guide = getGuide();

  let { view, recalled, palette, choosing, presenting = false, pinned, onpreview, oninspect }: {
    view: PlayerView;
    recalled: ReadonlyMap<CityId, number>;
    palette: Palette;
    choosing: boolean;
    presenting?: boolean;
    pinned?: { id: string; city?: CityId };
    onpreview: (id?: string) => void;
    oninspect: (objective: ObjectiveView) => void;
  } = $props();

  type Position = ObjectiveView["positions"][number];

  function isCovered(point: Position) {
    return point.required !== null && point.active >= point.required;
  }

  function quarantineProgress(o: ObjectiveView, target?: Position) {
    if (o.kind !== "quarantine-exposed" || o.status !== "active" || !o.positions.length) return;
    const required = o.positions[0]!.required;
    if (!required) throw new Error(`Missing team requirement for ${o.id}`);
    const locations = target ? [target] : [];
    const covered = o.positions.filter(isCovered);
    if (covered.length) return { required, locations: [...locations, ...covered.filter(p => p !== target)] };

    const best = Math.max(...o.positions.map(p => p.active));
    if (target?.active === best) return { required, locations };
    const closest = o.positions.filter(p => p.active === best);
    if (closest.length === 1) return { required, locations: [...locations, ...closest] };
    return { required, locations, best, label: best ? `${closest.length} cities tied` : "Best coverage" };
  }

  function progress(o: ObjectiveView) {
    if (o.status !== "active") return o.status;
    if (o.infiltrationSite) return pack.sites[o.infiltrationSite].name;
    const count = o.positions.length;
    if (o.kind === "pursuit") {
      if (!count && o.pursuitStartCity) return `Starts in ${pack.cityById[o.pursuitStartCity].name}`;
      return `${count} ${count === 1 ? "lead" : "leads"} · ${view.game!.supplies.pursuitTokens} in supply`;
    }
    if (!count && o.kind === "quarantine-exposed") return "No exposed city";
    if (!count && view.phase.startsWith("setup.")) return "Awaiting the deal";
    const covered = o.positions.filter(isCovered);
    if (o.remainingCandidates) return `${count} possible ${count === 1 ? "city" : "cities"}${covered.length ? " · " + covered.length + " covered" : ""}`;
    if (o.kind === "disrupt-trial") return `${covered.length} of ${count} sites covered`;
    if (o.positions.length) return o.positions.map(p => pack.cityById[p.city].name).join(" + ");
    return "In progress";
  }
</script>

<nav aria-label="Objectives" {@attach guide?.mark("objectives")} {@attach feedback("FieldNotes", () => ({ month: view.campaign.month }))}>
  {#each view.game?.objectives ?? [] as o, i (o.id)}
    {@const ready = presenting ? undefined : readyOrder(view, o)}
    {@const marked = pinned?.id === o.id}
    {@const target = o.status === "active" && marked && pinned?.city ? o.positions.find(p => p.city === pinned?.city) : undefined}
    {@const quarantine = quarantineProgress(o, target)}
    {@const locations = quarantine?.locations ?? (target ? [target] : o.positions)}
    {@const needsTeams = o.status === "active" && (locations.length === 1 || o.kind === "known-cities") && locations.some(p => p.required)}
    {@const lost = o.status === "active" ? o.positions.filter(p => p.required && p.active < p.required && p.active + (recalled.get(p.city) ?? 0) >= p.required) : []}
    {@const warning = o.pursuit && pursuitWarning(o.pursuit)}
    <InspectSlip {palette} headline={o.title} align="right" placement="left" compact disabled={choosing || marked || o.status !== "active"}>
      {#snippet trigger()}
        <button type="button" data-objective={o.id} data-ping={`objective:${o.id}`} class:marked class:completed={o.status === "completed"} class:failed={o.status === "failed"}
          onpointerenter={() => onpreview(o.id)} onpointerleave={() => onpreview()}
          onclick={() => { onpreview(); oninspect(o); }}>
          <PaperSheet {palette} stock="manila" tilt={i === 1 ? 1.5 : -1} seed={i + 3}>
            <div>
              {#key o.status}<strong data-ink>{o.title}</strong>{/key}
              {#if quarantine && o.positions.length > 1}
                <span class="summary">{quarantine.required} active {quarantine.required === 1 ? "team" : "teams"} in any 1 of {o.positions.length} cities</span>
              {/if}
              {#if quarantine || needsTeams}
                {#each locations as point, j (point.city)}
                  {@const city = pack.cityById[point.city]}
                  <span>
                    <span data-ink>
                      <InlineSymbol id={city.affiliation} />
                      {city.name} · {palette.affiliation[city.affiliation].label}
                    </span>
                    {#if point.required}
                      <em><SymbolTrack id={`van-${city.affiliation}`} filled={point.active} total={point.required} size="lg" /></em>
                    {/if}
                    {#if marked && (target ? point === target : j === locations.length - 1)}<b aria-label="Clear map marks">×</b>{/if}
                  </span>
                {/each}
                {#if quarantine?.label}
                  {#key quarantine.label + quarantine.best}
                    <span class="summary" data-ink>
                      {quarantine.label}
                      <em><SymbolTrack id="target" filled={quarantine.best} total={quarantine.required} label={`${quarantine.best} of ${quarantine.required} teams`} /> teams</em>
                      {#if marked && !target}<b aria-label="Clear map marks">×</b>{/if}
                    </span>
                  {/key}
                {/if}
              {:else if o.status === "completed"}
                <span class="summary" data-ink>✓ Completed</span>
              {:else}
                <span class:summary={o.status === "active" && (o.kind === "pursuit" || o.kind === "quarantine-exposed")}>
                  <InlineSymbol id={o.kind === "pursuit" ? "pursuit" : "target"} />{target ? pack.cityById[target.city].name : progress(o)}
                  {#if marked}<b aria-label="Clear map marks">×</b>{/if}
                </span>
                {#if o.pursuit}
                  {#key o.pursuit.needed + "/" + warning}
                    <span class="summary" class:danger={!!warning} data-ink>Next spread · {o.pursuit.needed} needed{warning ? " · Fails" : ""}</span>
                  {/key}
                {/if}
              {/if}
              {#if ready}<span class="summary ready" data-ink>Ready · {ready}</span>{/if}
              {#if lost.length}
                <span class="danger">{lost.length === 1 ? pack.cityById[lost[0]!.city].name : lost.length + " cities"} uncovered</span>
              {/if}
            </div>
          </PaperSheet>
        </button>
      {/snippet}
      {#if ready}<p><strong>Use {ready} to complete this objective.</strong></p>{/if}
      {#if lost.length}
        <p>Teams Compromised · {lost.map(p => pack.cityById[p.city].name).join(", ")} → Washington</p>
      {/if}
      <p>{o.description}</p>
      {#if o.kind === "pursuit"}<p>{SYMBOL_BY_ID.pursuit.meaning}</p>{/if}
      {#if warning}<p>{warning}</p>{/if}
      {#if o.acquireRule}<p>{o.acquireRule}</p>{/if}
      {#if o.identify}<p>Identify · {o.identify}</p>{/if}
    </InspectSlip>
  {/each}
</nav>

<style>
  nav { display: grid; gap: var(--space-2); width: 14.5rem; }
  nav :global(.inspect-anchor) { width: 100%; }
  button { cursor: pointer; text-align: left; width: 100%; transition: translate var(--duration-standard) var(--ease-mechanical); }
  button:hover { translate: -0.625rem 0; }
  div { padding: var(--space-2) var(--space-3); display: grid; gap: var(--space-1); line-height: 1.1; border-left: 0.25rem solid var(--ink-stamp-soviet); }
  strong { font-family: var(--font-display); font-weight: 700; font-size: var(--font-size-card-title); }
  span { display: flex; gap: var(--space-1-5); align-items: center; font-size: var(--font-size-label); text-transform: capitalize; }
  div { transition: background-color var(--duration-fast), color var(--duration-fast), border-color var(--duration-fast); }
  .marked div { background: var(--surface-sticker); border-color: var(--ink-stamp-allied); }
  b { margin-left: auto; }
  .danger, .summary { text-transform: none; font-variant-numeric: tabular-nums; }
  .danger { font-weight: 700; color: var(--ink-stamp-soviet); }
  em { margin-left: auto; font-weight: 700; font-style: normal; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ready { color: var(--ink-stamp-allied); font-weight: 700; }
  .completed span { font-weight: 700; }
  .completed div { border-color: var(--ink-stamp-neutral); color: var(--ink-stamp-neutral); }
  .completed strong, .failed strong { text-decoration: line-through; }
  .failed div { color: var(--ink-stamp-soviet); }
</style>
