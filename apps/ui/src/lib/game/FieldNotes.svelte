<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { pack, type CityId, type PlayerView, type ObjectiveView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import SymbolTrack from "#lib/symbols/SymbolTrack.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import CitySpread from "./CitySpread.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { actionDescription, pursuitWarning, readyOrder } from "./orders.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  const guide = getGuide();

  let { view, escalating, recalled, palette, choosing, passive = false, presenting = false, pinned, onpreview, oninspect }: {
    view: PlayerView;
    escalating: boolean;
    recalled: ReadonlyMap<CityId, number>;
    palette: Palette;
    choosing: boolean;
    passive?: boolean;
    presenting?: boolean;
    pinned?: { id: string; city?: CityId };
    onpreview: (id?: string) => void;
    oninspect: (objective: ObjectiveView, city?: CityId) => void;
  } = $props();

  type Position = ObjectiveView["positions"][number];

  let previewing: string | undefined;
  function preview(id: string) {
    return () => {
      previewing = id;
      onpreview(id);
      return () => {
        if (previewing === id) {
          previewing = undefined;
          onpreview();
        }
      };
    };
  }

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
    {@const active = o.status === "active"}
    {@const blueprint = active && o.infiltrationSite && view.game?.infiltrationSites[o.infiltrationSite]}
    {@const canPin = active && !blueprint && !!o.positions.length}
    {#snippet teams(point: Position)}
      {@const affiliation = pack.cityById[point.city].affiliation}
      {#if point.required}
        <em class:ready={isCovered(point)}>
          <SymbolTrack id={`van-${affiliation}`} filled={point.active} total={point.required} size="lg" />
          {point.active}/{point.required}
        </em>
      {:else if o.kind === "pursuit"}
        <em>{palette.affiliation[affiliation].label} team</em>
      {/if}
    {/snippet}
    <InspectSlip {palette} headline={o.title} stamp={o.status} align="right" placement="left" wide interactive delay={0}
      tone={o.status === "failed" ? "refusal" : ready || o.status === "completed" ? "legal" : "normal"} disabled={choosing}>
      {#snippet trigger()}
        <button type="button" data-objective={o.id} data-ping={`objective:${o.id}`} class:marked class:completed={o.status === "completed"} class:failed={o.status === "failed"}
          aria-pressed={canPin ? marked : undefined}
          onclick={() => oninspect(o)}>
          {#if ready && !passive && !choosing && view.viewerSeat === view.game?.active}<Beacon tone="accent" turns={2} />{/if}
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
                      <InlineSymbol id="target" />{quarantine.label}
                      <em>{quarantine.best}/{quarantine.required} teams</em>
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
      <section class="briefing" data-ping={`objective:${o.id}`} {@attach active ? preview(o.id) : undefined}>
        {#if ready}<strong class="ready">Use {ready} to complete this objective.</strong>{/if}
        {#if lost.length}
          <p class="danger">Teams Compromised · {lost.map(p => pack.cityById[p.city].name).join(", ")} → Washington</p>
        {/if}
        {#if o.cardCode === "10-04"}<p>Objective 3 · The British exporter from the briefing.</p>{/if}
        <p><RulesCopy text={o.description} /></p>
        {#if o.acquireRule}<p><RulesCopy text={o.acquireRule} /></p>{/if}
        {#if o.identify}<p>Identify city · <RulesCopy text={o.identify} /></p>{/if}
        {#if o.hint}<p><RulesCopy text={o.hint} /></p>{/if}
        {#if o.infiltrationSite}
          <p>{pack.sites[o.infiltrationSite].name} · {actionDescription(view, "enter-infiltration")} {actionDescription(view, "infiltrate")}</p>
        {/if}
        {#if o.kind === "pursuit"}
          <p><InlineSymbol id="pursuit" /> {SYMBOL_BY_ID.pursuit.meaning}</p>
          <p>The objective fails if a token reaches a Soviet city or you need more tokens than remain in supply.</p>
          {#if o.pursuit}
            <p>{escalating ? "This Escalation" : "Next Escalation"} · {o.pursuit.needed} needed · {view.game!.supplies.pursuitTokens} in supply</p>
          {/if}
          {#if warning}<p class="danger">{warning}</p>{/if}
        {/if}
        {#if o.remainingCandidates}<strong>{o.remainingCandidates.length} possible {o.remainingCandidates.length === 1 ? "city" : "cities"} remaining</strong>{/if}
        {#if o.positions.some(p => p.required)}<p>Active teams / required</p>{/if}
        {#if canPin}
          <CitySpread cities={o.positions.map(p => p.city)} selected={target?.city} onpick={city => oninspect(o, city)}>
            {#snippet marker(city)}{@render teams(o.positions.find(p => p.city === city)!)}{/snippet}
          </CitySpread>
          <p>{marked ? "Click the objective to clear map marks." : "Click the objective to pin all locations, or a city to pin just that one."}</p>
        {:else}
          {#each o.positions as point (point.city)}
            {@const city = pack.cityById[point.city]}
            <span><InlineSymbol id={city.affiliation} labeled />{city.name} {@render teams(point)}</span>
          {/each}
          {#if blueprint}<p>Click the objective to open the blueprint.</p>{/if}
        {/if}
      </section>
    </InspectSlip>
  {/each}
</nav>

<style>
  nav { display: grid; gap: var(--space-2); width: 14.5rem; }
  nav :global(.inspect-anchor) { width: 100%; }
  button { position: relative; cursor: pointer; text-align: left; width: 100%; }
  .briefing {
    display: grid; gap: var(--space-2); --city-width: 100%;
    max-height: 75vh; overflow-y: auto; /* lint-design:allow-scroll */
    font-variant-numeric: tabular-nums;
  }
  .briefing em { display: flex; align-items: center; gap: var(--space-2); }
  button:hover { color: var(--ink-stamp-allied); }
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
