<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { tick, untrack } from "svelte";
  import type { BoxId, DoorId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { GameBoxProps } from "#lib/game/surfaces.ts";
  import { actor, liveMotion, watchLayout } from "#lib/motion/layout.svelte.ts";
  import { ownsRetryFocus } from "#lib/surfaces/retryFocus.ts";
  import { paperTextureUrl, valiseFeltTextureUrl } from "#lib/surfaces/materials.ts";
  import Illustration from "#lib/Illustration.svelte";
  import rivieraLid from "#lib/game/art/riviera.webp";
  import { type PackagePiece, DOOR_PRINTED_CUE, DOSSIER_FOLIOS, TRAY_BOX_IDS } from "./packageData.ts";
  import { boxes, contents, doors, disclosed, origin, slotState, type Opening } from "./openings.ts";
  import { labelsFor } from "./pocketPrints.ts";
  import { openingPull } from "./openingPull.ts";
  import { packageRate, type EntranceGrip } from "./motion.svelte.ts";
  import DepositBox from "./DepositBox.svelte";
  import Delivery from "./Delivery.svelte";

  let { view, task, palette, step, oncomplete }: Required<Pick<GameBoxProps, "step">> & GameBoxProps = $props();
  let releaseTarget = $state<HTMLElement>();
  const pull = openingPull(object => releaseTarget = object);
  const initialStep = untrack(() => step);
  const restored = initialStep === "delivery" || initialStep === "filed";
  const campaign = $derived(view.campaign);
  const inventory = $derived(task.kind === "inventory");
  const target = $derived(task.kind === "door" || task.kind === "box" ? task : undefined);
  const categories = {
    book: "Rules", deck: "Cards", sticker: "Stickers", pass: "Passports", plan: "Sites",
    cubes: "Components", chit: "Components", satellite: "Components", barrier: "Components", briefcase: "Components",
  } satisfies Record<PackagePiece["kind"], string>;
  let pointed = $state<Opening>();
  let filter = $state("All");
  const offsets = new Map<string, number>();

  function rememberList(node: HTMLElement) {
    if (preview) return;
    const category = kind;
    node.scrollTop = offsets.get(category) ?? 0;
    const save = () => offsets.set(category, node.scrollTop);
    node.addEventListener("scroll", save);
    return () => node.removeEventListener("scroll", save);
  }
  const slots: Opening[] = [
    ...boxes.map(id => ({ kind: "box" as const, id })),
    ...doors.map(id => ({ kind: "door" as const, id })),
  ];
  const filed = $derived(inventory ? slots.filter(item => disclosed(campaign, item))
    .map(item => ({ item, pieces: contents(item) })) : []);
  const filters = $derived(["All", ...new Set(filed.flatMap(slot => slot.pieces.map(piece => categories[piece.kind])))]);
  const kind = $derived(filters.includes(filter) ? filter : "All");
  const preview = $derived(filed.find(({ item }) => item.kind === pointed?.kind && item.id === pointed.id));
  const matches = $derived(filed.map(({ item, pieces }) => ({
    item, pieces: pieces.filter(piece => kind === "All" || categories[piece.kind] === kind),
  })).filter(slot => slot.pieces.length));

  function look(item: Opening) {
    return {
      onpointerenter: () => { if (inventory && disclosed(campaign, item)) pointed = item; },
      onpointerleave: () => { pointed = undefined; },
    };
  }

  let inspection = $state<Opening>();
  const opened = $derived(step === "delivery" || step === "filed");
  const layer = $derived(opened && target?.kind === "box" && target.id === "0003" ? "bottom" : step);
  const done = $derived(step === "filed");
  let source = $state<Opening>();
  let desk = $state<HTMLElement>();
  const current = $derived(inventory && inspection && disclosed(campaign, inspection) ? inspection : target);
  const past = $derived(current && disclosed(campaign, current));
  const revealed = $derived(current && (past || opened) ? current : undefined);
  const entrance = $derived(revealed?.kind === "door" && revealed.id === "47");
  let grip = $state.raw<EntranceGrip>();
  const transfer = $derived(revealed && labelsFor(revealed).length > 0);
  const closed = $derived(target?.kind === "box" && !past && layer === "lid");
  const concealed = $derived(target?.kind === "box" && target.id === "0003" && !past && layer !== "bottom");
  const showTray = $derived(!current || current.kind === "box");
  const illustrated = $derived(paperTextureUrl(palette, "manila-deep"));
  const felt = $derived(valiseFeltTextureUrl(palette));
  const folios = $derived(DOSSIER_FOLIOS.filter((folio) =>
    !current || (current.kind === "door" && folio.doors.includes(current.id))));
  const tray = $derived<BoxId[]>(campaign.openedBoxes.includes("0003") ? [...TRAY_BOX_IDS, "0003"] : [...TRAY_BOX_IDS]);
  const motion = liveMotion();
  const speed = packageRate();
  const quiet = () => motion ? !motion.moving() : step === initialStep && step !== "lid" && step !== "pocket";
  const prepare = motion?.prepare ?? watchLayout(() => desk, () => step, {
    speed, reduced: () => !speed(), quiet,
  });
  let bareCover = $state(false);
  let ready = $state(false);
  const presented = $derived(ready || bareCover);
  let failed = $state(false);
  let retry = $state<HTMLButtonElement>();
  let attempt = $state(0);

  function decodeCover(node: HTMLElement) {
    const image = node.querySelector("img")!;
    let current = true;
    function showStock() {
      if (presented) return;
      prepare();
      bareCover = true;
    }
    // A slow print must never hold up the shared gesture. Bring in the stock first.
    const timer = setTimeout(showStock, 400);
    image.addEventListener("error", event => event.stopImmediatePropagation(), { capture: true, once: true });
    void image.decode().then(() => {
      if (!current) return;
      clearTimeout(timer);
      if (!presented) prepare();
      if (desk && ownsRetryFocus(retry)) {
        (desk.querySelector<HTMLButtonElement>("button[data-pull]:enabled") ?? desk).focus({ preventScroll: true });
      }
      ready = true;
      failed = false;
    }, () => {
      if (!current) return;
      clearTimeout(timer);
      showStock();
      failed = true;
    });
    return () => {
      clearTimeout(timer);
      current = false;
    };
  }

  $effect.pre(() => {
    if (!entrance || inventory || !desk) {
      grip = undefined;
      return;
    }
    const card = desk.querySelector<HTMLElement>('[data-door="47"]');
    if (!card) return;
    const angle = parseFloat(getComputedStyle(card).rotate.replace("y ", "")) || 0;
    grip = { bounds: card.getBoundingClientRect(), angle };
  });

  $effect.pre(() => {
    if (!revealed || !desk || inventory) return;
    // The departure copy needs the hand's tilt as well as the layout stage's position.
    const lid = desk.querySelector<HTMLElement>(".lid");
    if (lid?.getAnimations().length) {
      const { translate, rotate, transform } = getComputedStyle(lid);
      Object.assign(lid.style, { translate, rotate, transform });
    }
    ready = bareCover = failed = false;
  });

  $effect.pre(() => {
    void step;
    void task;
    void view;
    void oncomplete;
    return pull.cancel;
  });

  $effect(() => {
    if (inventory || !oncomplete || !desk || done || (closed && !presented)) return;
    void step;
    if (document.activeElement === document.body || desk.contains(document.activeElement)) {
      desk.querySelector<HTMLButtonElement>("button[data-pull]:enabled, [data-finish]")?.focus({ preventScroll: true });
    }
  });

  function allowed(item: Opening) {
    if (inventory) return disclosed(campaign, item);
    return oncomplete && !done && !revealed && target?.kind === item.kind && target.id === item.id;
  }

  async function open(item: Opening) {
    if (!allowed(item)) return;
    if (!inventory) return oncomplete?.();
    pointed = undefined;
    source = item;
    inspection = item;
    await tick();
    desk?.querySelector<HTMLButtonElement>("[data-finish]")?.focus({ preventScroll: true });
  }

  async function finish() {
    if (inventory) {
      inspection = undefined;
      await tick();
      desk?.querySelector<HTMLButtonElement>("[data-return]")?.focus({ preventScroll: true });
    } else if (oncomplete && !done) {
      oncomplete();
    }
  }

  const heading = $derived(closed ? "Lift the lid" : !current || concealed ? "The game box" :
    current.kind === "box" && current.id === "0005" && campaign.destroyedBox0005 ? "Box 0005 · crushed" :
    revealed ? origin(current) : current.kind === "door" && current.id !== "47" ?
      `Peel open pocket ${current.id}` : current.kind === "door" ? "Turn over card 47" : `Unseal box ${current.id}`);
</script>

{#snippet compartment(id: BoxId)}
  {const item = $derived({ kind: "box", id } as const)}
  {const state = $derived(slotState(campaign, id))}
  {const active = $derived(current?.kind === "box" && current.id === id)}
  <button type="button" class={["safe", { active, spent: active && opened }]} data-ping={`box:${id}`} data-pull={inventory ? undefined : "unseal"}
    disabled={!allowed(item) || state === "destroyed"}
    aria-label={`${origin(item)} · ${state === "destroyed" ? "crushed" : active && opened ? "opened" : state}`}
    data-opening={active ? "" : undefined}
    data-return={source?.kind === "box" && source.id === id ? "" : undefined} data-box={id}
    {...look(item)} onclick={() => open(item)}>
    {#if active && allowed(item) && state !== "destroyed" && !releaseTarget}<Beacon shape="box" preset="nextAction" />{/if}
    <DepositBox {palette} {id} state={active && opened ? "opened" : state} />
  </button>
{/snippet}

{#snippet pocket(id: DoorId)}
  {const item = $derived({ kind: "door", id } as const)}
  {const active = $derived(current?.kind === "door" && current.id === id)}
  {const empty = $derived(campaign.openedDoors.includes(id) || (active && opened))}
  <button class={["pocket", { active, empty }]} data-ping={`door:${id}`} data-pull={inventory ? undefined : id === "47" ? "turn" : "peel"} type="button"
    disabled={!allowed(item)}
    aria-label={`${origin(item)} · ${empty ? "opened" : "sealed"} ${DOOR_PRINTED_CUE[id] ?? ""}`}
    data-opening={active ? "" : undefined}
    data-briefing-step={id === "47" && !inventory ? "" : undefined}
    data-return={source?.kind === "door" && source.id === id ? "" : undefined} data-door={id}
    {...look(item)} onclick={() => open(item)}>
    {#if active && allowed(item) && !releaseTarget}<Beacon shape="box" preset="nextAction" />{/if}
    <strong>{id}</strong>
    {#if DOOR_PRINTED_CUE[id] && !empty}<span>{DOOR_PRINTED_CUE[id]}</span>{/if}
  </button>
{/snippet}

<svelte:document onkeydown={pull.escape} />
<svelte:window onblur={pull.cancel} />

<section bind:this={desk} tabindex="-1" data-choreography={motion ? undefined : ""} class={{ browse: !current, catalog: !current && filed.length > 0, transfer, restored: restored || quiet(), closed }} aria-label="Game box" {@attach feedback("DepositTray")}
 
  onpointerdown={pull.start} onpointermove={pull.move} onpointerup={pull.release}
  onpointercancel={pull.interrupt} onlostpointercapture={pull.interrupt} onfocusout={pull.cancel}
  onclickcapture={pull.click}>
  {#if releaseTarget}<Beacon targets={[releaseTarget]} preset="selected" />{/if}
  <header data-motion={target ? actor("panel", "opening") : undefined}>
    <h2 aria-live="polite">{heading}</h2>
    {#if !current}
      <span>{filed.length ? "Hover to preview · Click to open" : "All seals intact"}</span>
    {:else if !inventory && !oncomplete && !done}
      <span>Observing</span>
    {/if}
  </header>

  <div class="spread" data-tray>
    <!-- Delivery measures on mount, before layout releases an interrupted tray slide. -->
    <div class="stock" data-motion={target?.kind === "box" && !transfer ? actor("slot", "game-box-tray") : undefined}
      style:translate={transfer ? "none" : undefined}>
      {#if showTray && !closed}
        <div class="tray" data-lift={concealed && layer === "tray" && oncomplete ? "" : undefined} style:background-image={`url(${felt})`}>
          {#if layer === "backing" || layer === "bottom"}
            {#if layer === "bottom"}
              <div class="hidden-safe">{@render compartment("0003")}</div>
            {:else}
              <button type="button" class="backing" data-pull="tab" disabled={!oncomplete} onclick={oncomplete}
                style:background-image={`url(${illustrated})`}>Pull the tab ↗</button>
            {/if}
          {:else}
            {#each tray as id (id)}{@render compartment(id)}{/each}
            {#if concealed}
              <button class="handle" data-pull="lift" type="button" disabled={!oncomplete} onclick={oncomplete}>{#if oncomplete && !releaseTarget}<Beacon shape="box" preset="nextAction" />{/if}Lift tray ↑</button>
            {/if}
          {/if}
        </div>
      {/if}
      {#if folios.length}
        <div class="folios">
          {#each folios as folio (folio.id)}
            <div class="folio" style:background-image={`url(${illustrated})`}>
              <h3>{folio.label}</h3>
              <div class="pockets">
                {#each folio.doors as id, index (index)}
                  {#if id}{@render pocket(id)}{:else}<span></span>{/if}
                {/each}
              </div>
            </div>
          {/each}
        </div>
      {/if}
      {#if (!revealed && current?.kind === "door" && current.id === "47") || (!current && campaign.openedDoors.includes("47"))}
        <div class="entrance">
          {@render pocket("47")}
        </div>
      {/if}
    </div>

    {#if !current && filed.length}
      <aside aria-label="Disclosed contents" data-ping-group="box:inventory" {@attach feedback("Box inventory")}>
        <nav aria-label="Filter contents">
          {#each filters as category (category)}
            <button type="button" aria-pressed={kind === category} data-ping={`box-filter:${category}`}
              onclick={() => filter = category}>{category}</button>
          {/each}
        </nav>
        {#key preview?.item ?? kind}
          <div class="inventory-list" {@attach rememberList}>
            {#each preview ? [preview] : matches as { item, pieces } (item.id)}
              <button type="button" class="slot" data-ping={`inventory:${item.kind}:${item.id}`}
                onclick={() => open(item)}>
                <strong>{origin(item)}</strong>
                {#each pieces as piece, i (i)}
                  <span>{piece.label}</span>
                {/each}
              </button>
            {/each}
          </div>
        {/key}
      </aside>
    {:else if revealed}
      <Delivery {palette} {view} {restored} {grip} item={revealed} history={!!past && (inventory || initialStep === "filed")} {done}
        onfinish={inventory || oncomplete ? finish : undefined} {inventory} />
    {:else if current}
      <div class="cover" data-motion={presented ? actor("sheet", showTray ? "game-box-lid" : "dossier-folio") : undefined}
        data-pending-print={!presented && closed ? "" : undefined}>
        <button type="button" class={['lid', { resting: !closed, waiting: !presented }]}
          style:background-image={bareCover ? `url(${illustrated})` : undefined}
          data-pull={closed ? "lift" : undefined} aria-label={closed ? "Lift the lid" : undefined}
          aria-hidden={!closed} disabled={!closed || !presented || !oncomplete} onclick={oncomplete}>
          {#if !ready}<strong>{failed ? "Image unavailable" : "Loading image…"}</strong>{/if}
          {#key attempt}
            <span class={{ printed: ready, late: bareCover }} {@attach decodeCover}>
              <Illustration src={showTray ? rivieraLid : "/art/packages/dossier-folio.webp"} label="" />
            </span>
          {/key}
        </button>
        {#if failed}
          <button type="button" class="retry" bind:this={retry} onclick={() => attempt++}>
            {showTray ? "Retry lid image" : "Retry folio image"}
          </button>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  section { width: min(96%, 67rem); position: relative; }
  header, .spread, .folios { display: flex; align-items: center; gap: var(--space-5); }
  header { justify-content: space-between; margin-bottom: var(--space-4); }
  h2, h3, strong { font-family: var(--font-display); font-weight: 700; }
  h2 { font-size: var(--font-size-display); }
  h3 { font-size: var(--font-size-card-title); text-align: center; }
  .spread { position: relative; justify-content: center; min-height: min(38rem, 76cqh); }
  .stock { width: 49%; display: grid; justify-items: center; gap: var(--space-4); position: relative; }
  .closed .stock { position: absolute; aspect-ratio: 1.25; opacity: 0; }
  section:not(.restored, .transfer) .stock { transition: opacity calc(var(--duration-fast) * var(--time-scale)) var(--ease-mechanical); }
  .transfer { width: min(96%, 82rem); }
  .transfer .spread {
    display: grid;
    grid-template-columns: 37% minmax(0, 1fr);
    grid-template-rows: auto auto;
    gap: var(--space-4);
    align-content: center;
  }
  .transfer .stock { width: 100%; align-self: end; }
  .transfer .tray { width: min(60%, 26cqh); padding: var(--space-2); gap: var(--space-1); }
  .transfer .folio { width: min(90%, 20rem); }
  .transfer .pocket { min-height: min(3rem, 5cqh); }
  .transfer .pocket strong { font-size: var(--font-size-card-title); }
  .restored .safe.spent, .restored .backing, .restored .hidden-safe, .restored .pocket.empty.active::before { animation: none; }
  .restored .pocket.empty.active::before { display: none; }
  .browse .stock { width: 100%; }
  .catalog { width: min(96%, 84rem); }
  .catalog .spread { display: grid; grid-template-rows: minmax(0, 1fr); grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); height: min(80cqh, 46rem); min-height: 0; }
  .catalog .stock, aside { min-height: 0; max-height: 100%; }
  .catalog .stock, .inventory-list {
    /* lint-design:allow-scroll */
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-2);
  }
  aside { align-self: stretch; display: flex; flex-direction: column; padding: var(--space-3); background: var(--surface-manila); color: var(--ink-paper); box-shadow: var(--shadow-document); }
  nav { display: flex; flex-wrap: wrap; gap: var(--space-1); padding-bottom: var(--space-2); border-bottom: 0.15rem solid; }
  nav button { padding: var(--space-1) var(--space-2); border-radius: 2rem; background: var(--surface-sticker); }
  nav button[aria-pressed=true] { color: var(--surface-sticker); background: var(--ink-stamp-allied); }
  .slot { display: grid; width: 100%; text-align: left; padding: var(--space-2); border-bottom: 0.08rem solid var(--border-paper); }
  .slot strong { font-size: var(--font-size-card-title); color: var(--ink-stamp-soviet); }
  aside button:enabled:hover { transform: none; background: var(--signal-attention); color: var(--ink-paper); }
  .closed .cover { width: min(63%, 84cqh); }
  .cover { position: relative; width: 47%; aspect-ratio: 4 / 3; }
  .lid {
    width: 100%; height: 100%; display: grid; place-items: center;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    transform: rotate(-2deg); box-shadow: var(--shadow-document); color: var(--ink-paper);
  }
  .lid span, .lid strong { grid-area: 1 / 1; }
  .lid span { width: 100%; height: 100%; }
  .lid span.late { transition: opacity calc(var(--duration-fast) * var(--time-scale)) var(--ease-mechanical); }
  .lid span:not(.printed) { opacity: 0; }
  .lid.resting { transform: rotate(3deg); pointer-events: none; }
  .lid.waiting { opacity: 0; pointer-events: none; }
  .retry { position: absolute; bottom: 0; left: 50%; translate: -50%; padding: var(--space-3); background: var(--surface-valise-well); z-index: 1; }
  .tray {
    display: grid;
    align-items: center;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    width: 100%;
    padding: var(--space-4);
    gap: var(--space-3);
    border: 0.5rem ridge var(--surface-ashtray);
    background-color: var(--surface-valise-well);
    box-shadow: inset 0 0 2rem var(--surface-valise-well), var(--shadow-document);
    aspect-ratio: 1.25;
  }
  .browse .tray {
    width: 70%;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    aspect-ratio: auto;
    animation: none;
  }
  .browse .safe { width: calc((100% - 3 * var(--space-3)) / 4); }
  button { cursor: pointer; transition: transform calc(var(--duration-fast) * var(--time-scale)) var(--ease-mechanical); }
  button:disabled { cursor: default; }
  [data-lift], button[data-pull]:enabled {
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  [data-lift], button[data-pull]:enabled, .lid {
    transition: transform calc(var(--duration-fast) * var(--time-scale)) var(--ease-mechanical),
      translate calc(var(--duration-fast) * var(--time-scale)) var(--ease-mechanical),
      rotate calc(var(--duration-fast) * var(--time-scale)) var(--ease-mechanical);
  }
  .lid.resting, button.lid[data-pull]:enabled { transition-timing-function: ease-in-out; }
  .restored .lid, :global(.still) .lid { transition: none; }
  [data-lift] .safe, button[data-pull] :global(img) { pointer-events: none; }
  [data-lift] { translate: 0 calc(-2.5rem * var(--pull, 0)); rotate: x calc(-6deg * var(--pull, 0)); }
  .lid { translate: 0 calc(-8% * var(--pull, 0)); rotate: x calc(-6deg * var(--pull, 0)); }
  .backing { translate: calc(2rem * var(--pull, 0)) calc(-2rem * var(--pull, 0)); }
  .safe[data-pull]:enabled { translate: 0 calc(-1rem * var(--pull, 0)); rotate: x calc(-32deg * var(--pull, 0)); }
  .pocket[data-pull]:enabled { transform-origin: left; rotate: y calc(-48deg * var(--pull, 0)); }
  section :global([data-pulling]:is(button:enabled, .tray)) {
    transition: none;
    cursor: grabbing;
    filter: brightness(calc(1 + 0.12 * var(--pull)));
  }
  :global(.still) button[data-pull]:enabled, :global(.still) [data-lift] { translate: none; rotate: none; }
  button:enabled:hover { transform: rotate(-2deg) translateY(-0.25rem); }
  .lid:enabled:hover { transform: rotate(-2deg) translateY(-0.8%); }
  :global(.still) .lid:enabled:hover { transform: rotate(-2deg); }
  .safe.spent { animation: unlatch calc(500ms * var(--time-scale)) var(--ease-mechanical); }
  .safe, .handle { position: relative; }
  .handle { height: 2.5rem; border-radius: 2rem; background: var(--surface-valise-well); box-shadow: inset 0 0.25rem 0.5rem var(--ink-paper); }
  .handle { grid-column: 2 / -1; }
  .tray:not(:has(.handle)) .safe:nth-child(7):last-child { grid-column: 2; }
  .handle:enabled { color: var(--signal-attention); }
  .hidden-safe, .backing { grid-column: 1 / -1; align-self: stretch; animation: lift calc(480ms * var(--time-scale)) var(--ease-mechanical); }
  .hidden-safe { display: grid; place-items: center; }
  .hidden-safe .safe { width: 65%; }
  .backing {
    display: flex;
    align-items: flex-end;
    justify-content: end;
    padding: var(--space-6);
    color: var(--ink-paper);
    font-weight: 700;
    clip-path: polygon(0 0, 100% 0, 100% 92%, 94% 100%, 0 100%);
  }
  .folios { width: 100%; gap: var(--space-3); justify-content: center; }
  .folio { width: min(100%, 26rem); background-size: cover; padding: var(--space-3); color: var(--ink-paper); box-shadow: var(--shadow-lifted); }
  .pockets { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2); margin-top: var(--space-2); }
  .pocket {
    position: relative;
    display: grid;
    place-content: center;
    min-height: 4.75rem;
    border: 0.125rem dotted var(--ink-paper-muted);
    box-shadow: var(--shadow-slip);
    background: var(--surface-manila-deep);
    line-height: 1.05;
  }
  .pocket::after {
    content: "";
    position: absolute;
    right: 0;
    top: 39%;
    width: 0.45rem;
    height: 1rem;
    background: var(--ink-paper-muted);
    border-radius: 1rem 0 0 1rem;
  }
  .browse .pocket { min-height: min(3.75rem, 6.5cqh); }
  .pocket strong { font-size: var(--font-size-overlay-title); }
  .pocket span { padding: 0 var(--space-2); font-size: var(--font-size-label); font-family: var(--font-display); }
  .pocket.empty { background: var(--surface-valise-felt); color: var(--surface-manila); border: none; box-shadow: inset 0 0.5rem 1rem var(--surface-valise-well); }
  .pocket.empty.active::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--surface-manila-deep);
    transform-origin: left;
    animation: peel calc(480ms * var(--time-scale)) var(--ease-mechanical) forwards;
  }
  .pocket.active:enabled:not([data-door="47"]) { background: var(--signal-attention); }
  .entrance { position: relative; }
  .entrance .pocket, .spread :global([data-entrance]) {
    font-size: var(--font-size-display);
    width: 13rem;
    aspect-ratio: 5 / 7;
    border: 0.4rem solid var(--surface-sticker);
    box-shadow: var(--shadow-slip);
    background: var(--surface-blueprint-deep);
    color: var(--ink-blueprint);
  }
  .entrance .pocket::after { display: none; }
  .entrance .pocket strong { font-size: var(--font-size-display); }
  .entrance .pocket:enabled:hover { transform: none; box-shadow: var(--shadow-lifted); }
  .browse .entrance { position: absolute; right: 2%; top: 3%; transform: rotate(4deg); }
  .browse .entrance .pocket { width: 6.5rem; }
  .browse.catalog .tray { width: 62%; padding: var(--space-2); }
  .browse.catalog .pocket { min-height: min(3.25rem, 6cqh); }
  .browse.catalog .pocket span { padding: 0; }
  .browse.catalog .entrance .pocket { width: 5rem; }
  @keyframes unlatch { from { transform: perspective(30rem) rotateX(-65deg); } }
  @keyframes peel { to { transform: perspective(20rem) rotateY(-120deg); opacity: 0; } }
  @keyframes lift { from { opacity: 0; transform: translateY(1rem); } }
</style>
