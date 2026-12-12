<script lang="ts">
  import { appearanceFor, pack, type PublicTokenView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { nameOf } from "#lib/game/orders.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import type { BlueprintProps } from "#lib/game/surfaces.ts";
  import SecurityToken from "#lib/pieces/SecurityToken.svelte";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { planFor } from "./plan.ts";

  let { view, site, palette, corridors, selected, selectedToken, onroom, onedge, ontoken, onclose }: BlueprintProps = $props();
  const plan = $derived(planFor(view, site, corridors));
  const compound = $derived(site === "pearl");
  const paper = $derived(paperTextureUrl(palette, "blueprint", { crease: true }));
  const active = $derived(view.game?.active);
  const picking = $derived(view.game?.pendingTop);
  const acting = $derived(active === view.viewerSeat && !picking);
  const group = $derived(view.campaign.openedBoxes.includes("0003") ? "0003" : "0006");

  function tokenPick(token: PublicTokenView) {
    if (!ontoken || !compound || !picking || !("seat" in picking) || picking.seat !== view.viewerSeat) return false;
    if (picking.t === "room-choice" && picking.room === "pearl-access-panel") return token.revealed;
    return picking.t === "reveal-pearl-tokens" && !token.revealed;
  }
</script>

{#if plan}
  {@const { viewW, viewH, compass } = plan.layout}
  <section
    aria-label={plan.def.name}
    class:compound
    style:background-image={`url(${paper})`}
    {@attach feedback("Blueprint", () => ({ site }))}
  >
    <header>
      <h2>{plan.def.name}</h2>
      <span><InlineSymbol id={plan.def.requiredAffiliation} /> {pack.cityById[plan.def.city].name}</span>
      {#if onclose}<button type="button" onclick={onclose}>Return to map ↗</button>{/if}
    </header>
    <svg class="drawing" aria-hidden="true" viewBox={`0 0 ${viewW} ${viewH}`} preserveAspectRatio="none" fill="none" stroke="currentColor">
      <rect x="11" y="11" width={viewW - 22} height={viewH - 22} />
      {#each [1, 2] as part (part)}
        {@const x = part * viewW / 3}
        <path d={`M${x},0v${viewH}`} stroke={palette.ink} stroke-width="9" opacity=".09" />
        <path d={`M${x + 4},0v${viewH}`} stroke-width="2" opacity=".35" />
      {/each}
      {#each Array(Math.floor(viewW / 20) - 1) as _, i (i)}
        <path d={`M${20 * (i + 1)},${viewH - 11}v-${i % 5 ? 4 : 9}`} opacity=".7" />
      {/each}
      <g transform={`translate(${compass.x} ${compass.y})`} opacity=".8">
        <circle r="27" /><circle r="22" stroke-dasharray="1 4" stroke-width="5" />
        <path d="M-36,0H36M0,-38V38M-8,0L0,-36L8,0L0,28Z" />
        <path d="M-8,0L0,-36V28L8,0Z" fill="currentColor" />
      </g>
      {#each plan.paths as path (path.edge.id)}
        <g class:legal={path.route?.legal} class:tunnel={path.tunnel}>
          <polyline points={path.points} stroke-width="18" />
          <polyline points={path.points} stroke-width="14" stroke={palette.stampBlue} />
          <polyline points={path.points} stroke-width="2" stroke-dasharray={path.edge.hatchway && !path.tunnel ? "2 4" : "7 4"} />
        </g>
      {/each}
    </svg>

    {#each plan.areas as area (area.id)}
      {@const { target, unlock, details } = area}
      {@const current = active && area.seats.includes(active)}
      {@const chosen = selected && area.ids.includes(selected)}
      {@const occupants = area.seats.map(s => nameOf(view, s)).join(", ")}
      {@const mission = area.objective?.status === "active" ? area.objective.description : area.objective?.status}
      <div
        class="area"
        style:left={`${area.x / viewW * 100}%`} style:top={`${area.y / viewH * 100}%`}
        style:width={`${area.w / viewW * 100}%`} style:height={`${area.h / viewH * 100}%`}
      >
        <InspectSlip {palette} headline={area.label} align="center" compact
          tone={target ? "legal" : details.length ? "refusal" : "normal"}
          stamp={area.choice ? "Decide" : target ? "Available" : details.length ? "Blocked" : current ? "Here" : undefined}
        >
          {#snippet trigger()}
            <button
              type="button" class="room"
              class:sealed={!area.open} class:current class:chosen class:legal={!!target}
              class:occupied={occupants} class:sticker={area.replaced}
              aria-label={[area.label, occupants, mission, area.hazard && area.effect, area.choice && "Choose", ...details].filter(Boolean).join(" · ")}
              aria-pressed={!!chosen}
              aria-disabled={!acting || !target || !onroom}
              onclick={() => acting && target && onroom?.(target)}
            >
              {#if area.open}
                <span class="label">
                  {#if area.objective}<InlineSymbol id="target" />{/if}
                  {area.label}
                </span>
                {#if area.hazard}
                  <span class="hazard">{area.mopUp ? "Mop up" : "Entry"} −{area.hazard} <InlineSymbol id="cover" /></span>
                {:else if area.choice}
                  <span class="decision">Choose</span>
                {:else if area.objective}
                  <span class="objective">
                    {#if area.objective.status === "active"}
                      Discard {area.objective.infiltrationDiscardCount}
                      {#if area.objective.infiltrationDiscardAffiliation}
                        <InlineSymbol id={area.objective.infiltrationDiscardAffiliation} />
                      {/if}
                    {:else}{area.objective.status}{/if}
                  </span>
                {:else if area.replaced}
                  <span class="decision">{area.spent ? "Filed" : "LION’S TOOTH"}</span>
                {:else if !compound && !occupants}
                  <span class="note">{area.effect}</span>
                {/if}
                {#if area.visitors.length && !occupants}<span class="visit" aria-hidden="true">✓</span>{/if}
                {#if occupants}
                  <span class="people" aria-hidden="true">
                    {#each area.seats as seat (seat)}
                      {@const color = passportForSeat(view, seat)}
                      {@const affiliation = view.game!.players[seat].activeAlias ?? "allied"}
                      <span class:acting={seat === active} style:--seat={palette.seat[color].color}>
                        <AgentPortrait {palette} seat={color} {affiliation} transparent fill
                          appearance={appearanceFor(view.campaign.wardrobe, { color, affiliation })}
                        />
                      </span>
                    {/each}
                  </span>
                {/if}
              {:else}
                <span class="seal">{area.label}</span>
              {/if}
              {#if unlock}<span class="decision">Unlock</span>{/if}
            </button>
          {/snippet}
          {#each details as detail, i (i)}<p><b>{detail}</b></p>{/each}
          {#if area.effect}
            <RulesCopy text={area.effect} />
          {:else}
            Enter the connected room to open this door.
          {/if}
          {#if area.objective}
            <p>{area.objective.title} · {area.objective.status}</p>
            {#if compound}<RulesCopy text={area.objective.description} />{/if}
          {/if}
          {#if occupants}<p>Here · {occupants}</p>{/if}
          {#if area.visitors.length}<p>Recent visits · {area.visitors.join(", ")}</p>{/if}
        </InspectSlip>
      </div>
    {/each}

    {#each plan.paths as path (path.edge.id)}
      {@const ready = acting && path.route?.legal && onedge}
      <div class="checkpoint" class:vertical={path.edge.id === "p-e7" || path.edge.id === "p-e8"}
        style:left={`${path.x / viewW * 100}%`} style:top={`${path.y / viewH * 100}%`}>
        <InspectSlip {palette} headline={path.name} compact align="center" tone={path.route?.legal ? "legal" : path.route ? "refusal" : "normal"}>
          {#snippet trigger()}
            {#if path.edge.hatchway}
              <button type="button" class="hatch" class:tunnel={path.tunnel} class:legal={path.route?.legal}
                aria-label={`${path.marking} · ${path.name}`}
                aria-disabled={!ready} onclick={() => ready && onedge?.(path.edge.id)}>
                {#if path.tunnel}<InlineSymbol id="tunnel" size="lg" />{:else}×{/if}
              </button>
            {:else}
              {#each path.tokens as token (token.id)}
                {@const pick = tokenPick(token)}
                <span class="disc">
                  <span inert>
                    <!-- The shared painter only reads the symbol on its front. Keep null on the back, including in feedback. -->
                    <SecurityToken {palette} box={token.revealed && token.symbol?.kind === "keypad" ? "0006" : group}
                      flipped={token.revealed} symbol={token.symbol} matched={pick || !!path.route?.legal}
                      size={compound ? "blueprint" : "md"} />
                  </span>
                  <button type="button" class="hit"
                    aria-label={`${path.name} · ${path.marking} · Token ${token.slotIndex + 1}`}
                    aria-pressed={pick ? selectedToken === token.id : undefined}
                    aria-disabled={!pick && !ready}
                    onclick={() => pick ? ontoken?.(token.id) : ready && onedge?.(path.edge.id)}></button>
                </span>
              {/each}
            {/if}
          {/snippet}
          <p>{path.marking}</p>
          {#if path.detail}<b>{path.detail}</b>{/if}
        </InspectSlip>
      </div>
    {/each}
  </section>
{/if}

<style>
  section {
    position: relative;
    isolation: isolate;
    container-type: size;
    width: 100%;
    height: 100%;
    background-color: var(--surface-blueprint-deep);
    background-size: 100% 100%;
    color: var(--ink-blueprint);
    box-shadow: var(--shadow-document), inset 0 0 0 0.2rem var(--border-blueprint);
    font-variant-numeric: tabular-nums;
    font-family: var(--font-display);
    line-height: 1.08;
  }
  header {
    position: absolute;
    inset: 0 2.25% auto;
    height: 14%;
    display: flex;
    gap: var(--space-4);
    align-items: center;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    border-bottom: 1px solid var(--border-blueprint);
  }
  .compound header { height: 9%; }
  h2 { font-size: var(--font-size-display); font-weight: 800; }
  header span, .hazard { display: inline-flex; align-items: center; gap: var(--space-1); }
  header span, header button { font-size: var(--font-size-card-title); }
  header button {
    cursor: pointer;
    margin-left: auto;
    padding: var(--space-1) var(--space-3);
    color: var(--ink-paper);
    background: var(--surface-manila);
    box-shadow: var(--shadow-slip);
    transform: rotate(1deg);
  }
  .drawing { width: 100%; height: 100%; pointer-events: none; }
  .drawing .legal { color: var(--signal-attention); }
  .drawing .tunnel { color: var(--signal-positive); }
  .area, .checkpoint { position: absolute; }
  .area > :global(.inspect-anchor), .room { width: 100%; height: 100%; }
  .room {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2);
    background: color-mix(in srgb, var(--surface-desk) 48%, transparent);
    border: 0.25rem double var(--ink-blueprint);
    cursor: help;
    box-shadow: inset 0 0 0 0.25rem var(--wash-subtle);
    transition: background-color var(--duration-fast);
  }
  .room::before, .room::after {
    content: "";
    position: absolute;
    width: 16%;
    height: 10%;
    top: 5%;
    left: 3%;
    border-top: 2px solid var(--border-blueprint);
    border-left: 2px solid var(--border-blueprint);
  }
  .room::after { top: auto; left: auto; bottom: 5%; right: 3%; transform: rotate(180deg); }
  .compound .room { gap: var(--space-0-5); padding: var(--space-1); }
  .room.sealed {
    background: color-mix(in srgb, var(--surface-blueprint) 80%, transparent);
    border: 1px solid var(--ink-paper);
    border-left: 0.375rem double var(--border-blueprint);
    box-shadow: var(--shadow-slip), inset 0 0 0 1px var(--border-blueprint);
  }
  .seal {
    padding: var(--space-0-5) var(--space-2);
    border: 1px solid;
    font-size: var(--font-size-card-title);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    transform: rotate(-3deg);
  }
  .room.current { background: var(--surface-chrome); }
  .room.legal, .hatch.legal { outline: 0.2rem solid var(--signal-attention); }
  .room.legal::before { border: 0; content: "➜"; font-size: var(--font-size-card-title); color: var(--signal-attention); }
  .room.chosen { background: var(--ink-stamp-neutral); outline: 0.25rem solid var(--signal-positive); }
  .room:is(:hover,:focus-visible) { background: var(--ink-stamp-allied); outline: 0.2rem solid var(--ink-blueprint); }
  .label { font-weight: 800; font-size: var(--font-size-overlay-title); text-transform: uppercase; text-wrap: balance; }
  .compound .label { font-size: var(--font-size-card-title); }
  .compound .occupied .label { font-size: var(--font-size-body); }
  .note { font-family: var(--font-ui); font-size: var(--font-size-body); text-wrap: balance; line-height: 1.2; }
  .hazard, .decision, .objective {
    padding: var(--space-0-5) var(--space-1);
    background: var(--signal-espionage-deep);
    font-size: var(--font-size-body);
    font-weight: 700;
    text-transform: uppercase;
  }
  .decision, .objective { color: var(--ink-paper); background: var(--surface-manila); transform: rotate(-2deg); }
  .sticker .decision { background: var(--signal-attention); }
  .visit { position: absolute; bottom: 3%; left: 4%; color: var(--signal-positive); font-size: var(--font-size-sheet-title); }
  .people { display: flex; align-items: end; justify-content: center; }
  .people > span {
    width: 3.5rem;
    background: var(--surface-map-margin);
    border-radius: 50% 50% 0 0;
    border-bottom: 0.375rem solid var(--seat);
    box-shadow: var(--shadow-slip);
  }
  .people > span + span { margin-left: calc(-1 * var(--space-2)); }
  .people .acting { outline: 2px solid var(--signal-attention); z-index: 1; }
  .compound .people > span { width: min(2.75cqw, 5.35cqh); }
  .compound .occupied:has(.hazard, .objective, .decision) .people > span { width: min(2.125cqw, 4cqh); }
  .compound .occupied { gap: var(--space-1); }
  .people > span { max-width: 3.75cqw; }
  .compound .occupied :is(.hazard,.decision,.objective) { font-size: var(--font-size-label); }
  .checkpoint { transform: translate(-50%, -50%); display: flex; }
  .checkpoint > :global(.inspect-anchor) { gap: var(--space-1); }
  .vertical > :global(.inspect-anchor) { flex-direction: column; }
  .disc { position: relative; display: block; }
  .hit { position: absolute; inset: 0; border-radius: 50%; cursor: help; }
  .hit[aria-pressed="true"] { box-shadow: 0 0 0 0.25rem var(--signal-attention), var(--shadow-document); }
  .hit:is(:hover,:focus-visible), .hatch:is(:hover,:focus-visible) { outline: 0.2rem solid var(--ink-blueprint); }
  .hatch {
    display: grid;
    place-items: center;
    width: 2.5cqw;
    height: 2.5cqw;
    background: var(--surface-blueprint-deep);
    border: 0.2rem double var(--ink-blueprint);
    box-shadow: var(--shadow-slip);
    font-size: var(--font-size-sheet-title);
    cursor: help;
  }
  .hatch.tunnel { background: var(--surface-manila); border: 0; transform: rotate(5deg); }
  button[aria-disabled="false"] { cursor: pointer; }
  p { margin: 0; }
</style>
