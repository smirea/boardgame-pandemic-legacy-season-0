<script lang="ts">
  import { pack, type CityId, type InfiltrationSiteId, type PlayerView, type ObjectiveView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import SymbolTrack from "#lib/symbols/SymbolTrack.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { SYMBOL_BY_ID } from "#lib/symbols/symbols.ts";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { actionDescription, pursuitWarning, readyOrder } from "./orders.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";

  const guide = getGuide();

  let { view, escalating, recalled, palette, choosing, presenting = false, onpreview, onblueprint }: {
    view: PlayerView;
    escalating: boolean;
    recalled: ReadonlyMap<CityId, number>;
    palette: Palette;
    choosing: boolean;
    presenting?: boolean;
    onpreview: (id?: string) => void;
    onblueprint: (site: InfiltrationSiteId) => void;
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

  function quarantineProgress(o: ObjectiveView) {
    if (o.kind !== "quarantine-exposed" || o.status !== "active" || !o.positions.length) return;
    const required = o.positions[0]!.required;
    if (!required) throw new Error(`Missing team requirement for ${o.id}`);
    const covered = o.positions.filter(isCovered);
    if (covered.length) return { required, locations: covered };

    const best = Math.max(...o.positions.map(p => p.active));
    const closest = o.positions.filter(p => p.active === best);
    if (closest.length === 1) return { required, locations: closest };
    return { required, locations: [], best, label: best ? `${closest.length} cities tied` : "Best coverage" };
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
    {const ready = $derived(presenting ? undefined : readyOrder(view, o))}
    {const quarantine = $derived(quarantineProgress(o))}
    {const locations = $derived(quarantine?.locations ?? o.positions)}
    {const needsTeams = $derived(o.status === "active" && (locations.length === 1 || o.kind === "known-cities") && locations.some(p => p.required))}
    {const lost = $derived(o.status === "active" ? o.positions.filter(p => p.required && p.active < p.required && p.active + (recalled.get(p.city) ?? 0) >= p.required) : [])}
    {const warning = $derived(o.pursuit && pursuitWarning(o.pursuit))}
    {const active = $derived(o.status === "active")}
    {const blueprint = $derived(active && o.infiltrationSite && view.game?.infiltrationSites[o.infiltrationSite])}
    {#snippet teams(point: Position)}
      {const affiliation = $derived(pack.cityById[point.city].affiliation)}
      {#if point.required}
        <em class={{ ready: isCovered(point) }}>
          <SymbolTrack id={`van-${affiliation}`} filled={point.active} total={point.required} size="lg" />
          {point.active}/{point.required}
        </em>
      {:else if o.kind === "pursuit"}
        <em>{palette.affiliation[affiliation].label} team</em>
      {/if}
    {/snippet}
    {#snippet note()}
      <PaperSheet {palette} stock="manila" tilt={i === 1 ? 1.5 : -1} seed={i + 3}>
        <div class="copy">
          {#key o.status}<strong data-ink>{o.title}</strong>{/key}
          {#if quarantine && o.positions.length > 1}
            <span class="summary">{quarantine.required} active {quarantine.required === 1 ? "team" : "teams"} in any 1 of {o.positions.length} cities</span>
          {/if}
          {#if quarantine || needsTeams}
            {#each locations as point (point.city)}
              {const city = $derived(pack.cityById[point.city])}
              <span>
                <span data-ink>
                  <CityBadge city={city.id} size="lg" />
                  {city.name} · {palette.affiliation[city.affiliation].label}
                </span>
                {#if point.required}
                  <em><SymbolTrack id={`van-${city.affiliation}`} filled={point.active} total={point.required} size="lg" /></em>
                {/if}
              </span>
            {/each}
            {#if quarantine?.label}
              {#key quarantine.label + quarantine.best}
                <span class="summary" data-ink>
                  <InlineSymbol id="target" />{quarantine.label}
                  <em>{quarantine.best}/{quarantine.required} teams</em>
                </span>
              {/key}
            {/if}
          {:else if o.status === "completed"}
            <span class="summary" data-ink>✓ Completed</span>
          {:else}
            <span class={{ summary: o.status === "active" && (o.kind === "pursuit" || o.kind === "quarantine-exposed") }}>
              <InlineSymbol id={o.kind === "pursuit" ? "pursuit" : "target"} />{progress(o)}
            </span>
            {#if o.pursuit}
              {#key o.pursuit.needed + "/" + warning}
                <span class={['summary', { danger: !!warning }]} data-ink>{warning ? "At risk · " : ""}Next spread needs {o.pursuit.needed}</span>
              {/key}
            {/if}
          {/if}
          {#if ready}<span class="summary ready" data-ink>Ready · {ready}</span>{/if}
          {#if lost.length}
            <span class="danger">{lost.length === 1 ? pack.cityById[lost[0]!.city].name : lost.length + " cities"} uncovered</span>
          {/if}
        </div>
      </PaperSheet>
    {/snippet}
    <InspectSlip {palette} align="right" placement="left" wide interactive delay={0}
      tone={o.status === "failed" ? "refusal" : ready || o.status === "completed" ? "legal" : "normal"} disabled={choosing}>
      {#snippet trigger()}
        {#if blueprint}
          <button type="button" class="note blueprint" data-objective={o.id} data-ping={`objective:${o.id}`} disabled={choosing} onclick={() => onblueprint(blueprint.site)}>
            {@render note()}
          </button>
        {:else}
          <div class={['note', { completed: o.status === "completed", failed: o.status === "failed" }]} data-objective={o.id} data-ping={`objective:${o.id}`}>
            {@render note()}
          </div>
        {/if}
      {/snippet}
      <section class="briefing" data-ping={`objective:${o.id}`} {@attach active ? preview(o.id) : undefined}>
        <p><RulesCopy text={o.description} /></p>
        {#if o.hint}<p><RulesCopy text={o.hint} /></p>{/if}
        {#if lost.length}
          <p class="danger">Teams Compromised · {lost.map(p => pack.cityById[p.city].name).join(", ")} → Washington</p>
        {/if}
        {#if warning}<p class="danger">{warning}</p>{/if}
        {#if o.remainingCandidates}
          <strong>{o.remainingCandidates.length} possible {o.remainingCandidates.length === 1 ? "city" : "cities"}</strong>
        {:else}
          {#each o.positions.toSorted((a, b) => pack.cityById[a.city].name.localeCompare(pack.cityById[b.city].name)) as point (point.city)}
            {const city = $derived(pack.cityById[point.city])}
            <span data-ping={`city:${city.id}`}>
              <CityBadge city={city.id} size="xl" labeled />{city.name}
              {@render teams(point)}
            </span>
          {/each}
        {/if}
        {#if o.pursuit}
          <span class="summary">
            <InlineSymbol id="pursuit" />{escalating ? "This Escalation" : "Next Escalation"} needs {o.pursuit.needed}
            <em>{view.game!.supplies.pursuitTokens} in supply</em>
          </span>
        {/if}
        <details>
          <summary data-ping={`objective-rules:${o.id}`}>Rules</summary>
          <div>
            {#if o.cardCode === "10-04"}<p>Objective 3 · The British exporter from the briefing.</p>{/if}
            {#if o.acquireRule}<p><RulesCopy text={o.acquireRule} /></p>{/if}
            {#if o.identify}<p>Identify city · <RulesCopy text={o.identify} /></p>{/if}
            {#if o.infiltrationSite}
              <p>{pack.sites[o.infiltrationSite].name} · {actionDescription(view, "enter-infiltration")} {actionDescription(view, "infiltrate")}</p>
            {:else if o.kind === "pursuit"}
              <p>{SYMBOL_BY_ID.pursuit.meaning}</p>
              <p>The objective fails if a token reaches a Soviet city or you need more tokens than remain in supply.</p>
            {:else}
              <p>{actionDescription(view, o.kind === "disrupt-trial" ? "disrupt-trial" : "acquire-targets")}</p>
            {/if}
          </div>
        </details>
      </section>
    </InspectSlip>
  {/each}
</nav>

<style>
  nav { display: grid; gap: var(--space-2); width: 100%; min-width: 0; }
  nav :global(.inspect-anchor) { width: 100%; }
  .note { position: relative; cursor: default; text-align: left; width: 100%; }
  .briefing {
    display: grid; gap: var(--space-2);
    max-height: calc(var(--screen-height) * 0.75); overflow-y: auto; /* lint-design:allow-scroll */
    font-variant-numeric: tabular-nums;
  }
  .briefing details > div { display: grid; gap: var(--space-2); padding-top: var(--space-1); }
  summary { cursor: pointer; font-size: var(--font-size-label); font-weight: 700; }
  summary:hover { color: var(--ink-stamp-allied); }
  .briefing em { display: flex; align-items: center; gap: var(--space-2); }
  .blueprint:enabled { cursor: pointer; }
  .blueprint:enabled:hover .copy { color: var(--ink-stamp-allied); }
  .copy { padding: var(--space-2) var(--space-3); display: grid; gap: var(--space-1); line-height: 1.1; border-left: 0.25rem solid var(--ink-stamp-soviet); }
  strong { font-family: var(--font-display); font-weight: 700; font-size: var(--font-size-card-title); }
  span { display: flex; gap: var(--space-1-5); align-items: center; font-size: var(--font-size-label); text-transform: capitalize; }
  .blueprint .copy { transition: color var(--duration-fast); }
  .danger, .summary { text-transform: none; font-variant-numeric: tabular-nums; }
  .danger { font-weight: 700; color: var(--ink-stamp-soviet); }
  em { margin-left: auto; font-weight: 700; font-style: normal; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ready { color: var(--ink-stamp-allied); font-weight: 700; }
  .completed span { font-weight: 700; }
  .completed .copy { border-color: var(--ink-stamp-neutral); color: var(--ink-stamp-neutral); }
  .completed strong, .failed strong { text-decoration: line-through; }
  @container campaign (width < 84rem) or (height < 49rem) {
    nav {
      align-content: start; flex: none; gap: var(--space-1); min-height: 0; max-height: 34cqh;
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain;
    }
    .copy { padding: var(--space-1-5) var(--space-2); min-height: var(--touch-target, 0rem); align-content: center; }
    .copy span { flex-wrap: wrap; gap: var(--space-1); }
  }
  .failed .copy { color: var(--ink-stamp-soviet); }
</style>
