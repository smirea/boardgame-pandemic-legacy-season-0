<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { appearanceFor, formatSecuritySymbol, pack } from "@repo/game";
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
  import { onMount, untrack } from "svelte";
  import { attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { Discovery } from "./discovery.svelte.ts";
  import { planFor, tokenTargets } from "./plan.ts";

  let { view, site, palette, corridors, selected, selectedToken, ontransition, speed = 1, onroom, onedge, ontoken, onclose }: BlueprintProps = $props();
  const plan = $derived(planFor(view, site, corridors));
  const compound = $derived(site === "pearl");
  const paper = $derived(paperTextureUrl(palette, "blueprint", { crease: true }));
  const active = $derived(view.game?.active);
  const picking = $derived(view.game?.pendingTop);
  const acting = $derived(active === view.viewerSeat && !picking);
  const targets = $derived(tokenTargets(view));
  const group = $derived(view.campaign.openedBoxes.includes("0003") ? "0003" : "0006");

  let sheet = $state<HTMLElement>();
  const motion = new Discovery();
  const presenting = $derived(motion.presenting);
  onMount(() => attachStageRaf(motion.stage));
  $effect(() => ontransition?.(motion.accept));
  $effect(() => { motion.stage.speed = speed; });
  $effect(() => {
    const current = plan;
    const projection = view;
    const root = sheet;
    const subscribed = !!ontransition;
    untrack(() => {
      if (current && root) motion.update(root, current, projection, subscribed);
      else motion.reset();
    });
  });

  export function beforeDiscovery() {
    return motion.previous?.view;
  }

  export function focusBlueprint() {
    const target = sheet?.querySelector<HTMLButtonElement>('.hit[aria-pressed="false"]')
      ?? sheet?.querySelector<HTMLButtonElement>("header button");
    target?.focus({ preventScroll: true });
  }
</script>

<svelte:document onvisibilitychange={() => { if (document.hidden) motion.stage.tick(100_000); }} />

{#if plan}
  {@const { viewW, viewH, compass } = plan.layout}
  <section
    bind:this={sheet}
    aria-label={plan.def.name}
    aria-busy={presenting}
    class:compound
    data-ping-fallback="hud:blueprints"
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
        <g class:legal={!presenting && path.route?.legal} class:tunnel={path.tunnel && motion.progress(path.edge.id) >= 0.7}>
          <polyline points={path.points} stroke-width="18" />
          <polyline points={path.points} stroke-width="14" stroke={palette.stampBlue} />
          <polyline points={path.points} stroke-width="2" stroke-dasharray={path.edge.hatchway && !path.tunnel ? "2 4" : "7 4"} />
        </g>
      {/each}
    </svg>

    {#each plan.areas as area (motion.areaKey(area))}
      {@const { target, unlock } = area}
      {@const flap = motion.flaps.find(f => f.ids.includes(area.id) && motion.progress(f.id) < 0.5)}
      {@const details = presenting ? [] : area.details}
      {@const current = active && area.seats.includes(active)}
      {@const prior = motion.previous?.plan.areas.find(a => a.id === area.id)}
      {@const choice = !presenting && area.choice}
      {@const pickTokens = !presenting && compound && !!ontoken && targets.size && (
        (area.choice && area.id === "pearl-access-panel") ||
        (area.id === "pearl-monitoring-room" && current && picking?.t === "reveal-pearl-tokens")
      )}
      {@const available = !presenting && target && onroom && (acting || choice)}
      {@const chosen = selected && area.ids.includes(selected)}
      {@const occupants = area.seats.map(s => nameOf(view, s)).join(", ")}
      {@const overlay = area.replaced ? motion.progress("overlay") : 1}
      {@const shown = prior?.open ? prior : area}
      {@const mission = shown.objective?.status === "active" ? shown.objective.description : shown.objective?.status}
      <div
        class="area"
        style:left={`${area.x / viewW * 100}%`} style:top={`${area.y / viewH * 100}%`}
        style:width={`${area.w / viewW * 100}%`} style:height={`${area.h / viewH * 100}%`}
      >
        <InspectSlip {palette} headline={flap?.label ?? area.label} align="center" compact
          tone={presenting ? "normal" : target ? "legal" : details.length ? "refusal" : "normal"}
          stamp={presenting ? undefined : area.choice ? "Decide" : target ? "Available" : details.length ? "Blocked" : current ? "Here" : undefined}
        >
          {#snippet trigger()}
            <button
              type="button" class="room"
              data-ping={area.open ? `room:${area.id}` : `room-door:${pack.roomById[area.id].pearlDoor ?? area.id}`}
              class:sealed={!area.open} class:covered={!!flap} class:current={current && !presenting} class:chosen class:legal={!presenting && (!!target || !!pickTokens)}
              class:occupied={occupants} class:sticker={area.replaced}
              aria-label={flap?.label ?? [area.label, presenting ? "" : occupants, mission, shown.reward, area.open && shown.effect, (choice || pickTokens) && "Choose", ...details].filter(Boolean).join(" · ")}
              aria-pressed={!!chosen}
              aria-disabled={!available && !pickTokens}
              onclick={() => pickTokens ? focusBlueprint() : available && target && onroom?.(target)}
            >
              {#if available || pickTokens}<Beacon shape="box" intent="action" tone={choice || pickTokens ? "attention" : "accent"} />{/if}
              {#if area.open}
                {#if area.replaced}
                  <span class="patch" style:--left={1 - overlay}>
                    <span class="label">{area.label}</span>
                    <span class="decision">{shown.spent ? "Filed" : "LION’S TOOTH"}</span>
                  </span>
                {:else}
                  <span class="label">
                    {#if shown.objective}<InlineSymbol id="target" />{/if}
                    {area.label}
                  </span>
                {/if}
                {#if area.hazard}
                  <span class="hazard">{area.mopUp ? "Mop up" : "Entry"} −{area.hazard} <InlineSymbol id="cover" /></span>
                {:else if choice || pickTokens}
                  <span data-ink class="decision">Choose</span>
                {:else if shown.objective}
                  <span class="objective">
                    {#if shown.objective.status === "active"}
                      Discard {shown.objective.infiltrationDiscardCount}
                      {#if shown.objective.infiltrationDiscardAffiliation}
                        <InlineSymbol id={shown.objective.infiltrationDiscardAffiliation} />
                      {/if}
                    {:else}{shown.objective.status}{/if}
                  </span>
                {:else if shown.reward && (compound || occupants)}
                  <span class="reward">{shown.reward}</span>
                {:else if !compound && !occupants}
                  <span class="note">{shown.effect}</span>
                {/if}
                {#if (prior ?? area).visitors.length && !occupants}<span class="visit" aria-hidden="true">✓</span>{/if}
                {#if occupants}
                  <span class="people" aria-hidden="true">
                    {#each area.seats as seat (seat)}
                      {@const color = passportForSeat(view, seat)}
                      {@const affiliation = view.game!.players[seat].activeAlias ?? "allied"}
                      <span class="place" data-slot={seat}>
                        <span class="pawn" class:black={color === "black"} class:white={color === "white"} class:acting={seat === active} style:--seat={palette.seat[color].color}
                          style:transform={motion.transform(seat)} class:traveling={!!motion.transform(seat)}>
                          <AgentPortrait label={nameOf(view, seat)} {palette} seat={color} {affiliation} transparent fill
                            appearance={appearanceFor(view.campaign.wardrobe, { color, affiliation })}
                          />
                        </span>
                      </span>
                    {/each}
                  </span>
                {/if}
              {:else}
                <span class="seal">{area.label}</span>
              {/if}
              {#if !presenting && unlock}<span class="decision">Unlock</span>{/if}
            </button>
          {/snippet}
          {#if !flap}
          {#each details as detail, i (i)}<p><b>{detail}</b></p>{/each}
          {#if shown.reward}<b>{shown.reward}</b>{/if}
          {#if shown.effect}
            <RulesCopy text={shown.effect} />
          {:else}
            Enter the connected room to open this door.
          {/if}
          {#if shown.objective}
            <p>{shown.objective.title} · {shown.objective.status}</p>
            {#if compound}<RulesCopy text={shown.objective.description} />{/if}
          {/if}
          {#if !presenting && occupants}<p>Here · {occupants}</p>{/if}
          {#if !presenting && area.visitors.length}<p>Recent visits · {area.visitors.join(", ")}</p>{/if}
          {:else}<p>Opening…</p>{/if}
        </InspectSlip>
      </div>
    {/each}

    {#each motion.flaps as flap (flap.id)}
      {@const lifted = motion.progress(flap.id)}
      {#if lifted < 1}
        <div class="room sealed flap" aria-hidden="true"
          style:left={`${flap.x / viewW * 100}%`} style:top={`${flap.y / viewH * 100}%`}
          style:width={`${flap.w / viewW * 100}%`} style:height={`${flap.h / viewH * 100}%`}
          style:transform={`perspective(42rem) rotateY(${-92 * lifted}deg)`}>
          <span class="seal">{flap.label}</span>
        </div>
      {/if}
    {/each}

    {#each plan.paths as path (path.edge.id)}
      {@const placed = motion.progress(path.edge.id)}
      {@const name = presenting ? "Passage" : path.name}
      {@const detail = presenting ? undefined : path.detail}
      {@const marking = path.tokens.length ? path.tokens.map(t => motion.face(t) && t.symbol ? formatSecuritySymbol(t.symbol) : "Face down").join(" + ") : path.marking}
      {@const ready = !presenting && acting && path.route?.legal && onedge}
      <div class="checkpoint" class:moving={path.tokens.some(t => motion.transform(t.id))} class:vertical={path.edge.id === "p-e7" || path.edge.id === "p-e8"}
        style:left={`${path.x / viewW * 100}%`} style:top={`${path.y / viewH * 100}%`}>
        <InspectSlip {palette} headline={name} compact align="center" tone={presenting ? "normal" : path.route?.legal ? "legal" : path.route ? "refusal" : "normal"}>
          {#snippet trigger()}
            {#if path.edge.hatchway}
              <button type="button" class="hatch" class:legal={!presenting && path.route?.legal}
                data-ping={`passage:${path.edge.id}`}
                aria-label={[path.marking, name, detail].filter(Boolean).join(" · ")}
                aria-disabled={!ready} onclick={() => ready && onedge?.(path.edge.id)}>
                {#if ready}<Beacon intent="action" tone="accent" />{/if}
                ×
                {#if path.tunnel}
                  <span class="tunnel" style:--left={1 - placed}><InlineSymbol id="tunnel" size="fill" /></span>
                {/if}
              </button>
            {:else}
              {#each path.tokens as token (token.id)}
                {@const pick = !presenting && !!ontoken && compound && targets.has(token.id)}
                {@const front = motion.face(token)}
                <span class="disc" data-slot={token.id}>
                  <span inert style:transform={motion.transform(token.id)}>
                    <!-- The shared painter only reads the symbol on its front. Keep null on the back, including in feedback. -->
                    <SecurityToken {palette} box={front && token.symbol?.kind === "keypad" ? "0006" : group}
                      flipped={front} symbol={front ? token.symbol : null} matched={!presenting && (pick || !!path.route?.legal)}
                      size={compound ? "blueprint" : "md"} />
                  </span>
                  <button type="button" class="hit"
                    data-ping={`security-token:${token.id}`}
                    aria-label={[name, marking, `Token ${token.slotIndex + 1}`, detail].filter(Boolean).join(" · ")}
                    aria-pressed={pick ? selectedToken === token.id : undefined}
                    aria-disabled={!pick && !ready}
                    onclick={() => pick ? ontoken?.(token.id) : ready && onedge?.(path.edge.id)}>
                    {#if pick || ready}<Beacon intent="action" tone={pick ? "attention" : "accent"} />{/if}
                  </button>
                </span>
              {/each}
            {/if}
          {/snippet}
          <p>{marking}</p>
          {#if detail}<b>{detail}</b>{/if}
          {#each presenting ? [] : path.notes as note (note)}<p>{note}</p>{/each}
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
  .drawing g { transition: color var(--duration-fast); }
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
  .room.covered > :not(.people) { visibility: hidden; }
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
  .room.legal::before { z-index: 1; border: 0; content: "➜"; font-size: var(--font-size-card-title); color: var(--signal-attention); }
  .room.chosen { background: var(--ink-stamp-neutral); outline: 0.25rem solid var(--signal-positive); }
  .room:hover { background: var(--ink-stamp-allied); outline: 0.2rem solid var(--ink-blueprint); }
  .label { font-weight: 800; font-size: var(--font-size-overlay-title); text-transform: uppercase; text-wrap: balance; }
  .compound .label { font-size: var(--font-size-card-title); }
  .compound .occupied .label { font-size: var(--font-size-body); }
  .reward { font-family: var(--font-ui); font-size: var(--font-size-label); line-height: 1.1; }
  .note { font-family: var(--font-ui); font-size: var(--font-size-body); text-wrap: balance; line-height: 1.2; }
  .hazard, .decision, .objective {
    padding: var(--space-0-5) var(--space-1);
    background: var(--signal-espionage-deep);
    font-size: var(--font-size-body);
    font-weight: 700;
    text-transform: uppercase;
  }
  .decision, .objective { color: var(--ink-paper); background: var(--surface-manila); transform: rotate(-2deg); }
  .room.flap {
    position: absolute;
    z-index: var(--z-cover);
    pointer-events: none;
    transform-origin: left;
    backface-visibility: hidden;
    background: var(--surface-blueprint);
  }
  .patch {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
    width: 100%;
    gap: inherit;
    background: color-mix(in srgb, var(--surface-blueprint) 55%, transparent);
    border: 1px solid var(--ink-blueprint);
    box-shadow: var(--shadow-slip);
    pointer-events: none;
  }
  .sticker:is(.current,.chosen,:hover) .patch { background: inherit; }
  .sticker .decision { background: var(--signal-attention); }
  .patch, .hatch .tunnel {
    transform: translate(calc(28% * var(--left)), calc(-65% * var(--left))) rotate(calc(-14deg * var(--left))) scale(calc(1 + 0.17 * var(--left)));
    clip-path: inset(0 0 calc(var(--left) * 100%) 0);
  }
  .visit { position: absolute; bottom: 3%; left: 4%; color: var(--signal-positive); font-size: var(--font-size-sheet-title); }
  .people { display: flex; align-items: end; justify-content: center; }
  .place { width: 3.5rem; max-width: 3.75cqw; }
  .pawn {
    display: block;
    position: relative;
    pointer-events: none;
    background: var(--surface-map-margin);
    border-radius: 50% 50% 0 0;
    border-bottom: 0.375rem solid var(--seat);
    box-shadow: var(--shadow-slip);
  }
  .pawn:is(.black, .white)::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    transform: translateY(100%);
    border-bottom: inherit;
    outline: 1px solid var(--seat-white-rim);
    outline-offset: -1px;
  }
  .pawn.black::after { outline-color: var(--seat-black-rim); }
  .people > span + span { margin-left: calc(-1 * var(--space-2)); }
  .people .acting { outline: 2px solid var(--signal-attention); z-index: 1; }
  .compound .people > span { width: min(2.75cqw, 5.35cqh); }
  .compound .occupied:has(.hazard, .objective, .decision, .reward) .people > span { width: min(2.125cqw, 4cqh); }
  .compound .occupied { gap: var(--space-0-5); }
  .people .traveling { z-index: var(--z-flight); box-shadow: var(--shadow-lifted); }
  .compound .occupied :is(.hazard,.decision,.objective) { font-size: var(--font-size-label); }
  .checkpoint { transform: translate(-50%, -50%); display: flex; }
  .checkpoint > :global(.inspect-anchor) { gap: var(--space-1); }
  .vertical > :global(.inspect-anchor) { flex-direction: column; }
  .checkpoint.moving { z-index: var(--z-flight); }
  .disc > span { display: block; }
  .disc { position: relative; display: block; }
  .hit { transition: box-shadow var(--duration-fast); position: absolute; inset: 0; border-radius: 50%; cursor: help; }
  .hit[aria-pressed="true"] { box-shadow: 0 0 0 0.25rem var(--signal-attention), var(--shadow-document); }
  .hit:hover, .hatch:hover { outline: 0.2rem solid var(--ink-blueprint); }
  .hatch {
    transition: background-color var(--duration-fast), box-shadow var(--duration-fast);
    display: grid;
    place-items: center;
    width: 2.5cqw;
    height: 2.5cqw;
    line-height: 1;
    background: var(--surface-blueprint-deep);
    border: 0.2rem double var(--ink-blueprint);
    box-shadow: var(--shadow-slip);
    font-size: var(--font-size-card-title);
    cursor: help;
  }
  .hatch { position: relative; }
  .hatch .tunnel {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: var(--surface-manila);
    box-shadow: var(--shadow-slip);
    rotate: 5deg;
    pointer-events: none;
  }
  button[aria-disabled="false"] { cursor: pointer; }
  p { margin: 0; }
</style>
