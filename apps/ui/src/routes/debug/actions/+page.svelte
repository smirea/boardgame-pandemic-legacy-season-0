<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { pack, toSave } from "@repo/game";
  import { onDestroy, onMount, untrack } from "svelte";
  import { registerSessionFeedback } from "#lib/feedback.ts";
  import Campaign from "#lib/game/Campaign.svelte";
  import { orders } from "#lib/game/orders.ts";
  import { provideRehearsal } from "#lib/game/rehearsal.ts";
  import { loadDeskAssets } from "#lib/scene/deskAssets.svelte.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import { provideDeckSettings } from "#lib/cards/editionContext.svelte.ts";
  import { provideSessionGuide } from "#lib/tutorial/guide.svelte.ts";
  import { deal, table, windows } from "../events/fixture.ts";
  import { cases, stage, type Kind } from "./fixtures.ts";

  const assets = loadDeskAssets();
  const actions = Object.keys(orders) as Kind[];
  const kind = $derived(actions.find(k => k === page.url.searchParams.get("action")) ?? "drive");
  const variants = $derived(cases[kind]);
  const current = $derived(variants[Number(page.url.searchParams.get("case"))] ?? variants[0]!);
  const event = $derived(pack.events.find(item => item.id === page.url.searchParams.get("event")));
  const world = $derived.by(() => {
    if (!event) return stage(kind, current);
    const base = table();
    const params = page.url.searchParams;
    const holder = base.game!.seats.find(id => id === params.get("holder")) ?? base.game!.active;
    return deal(base, event.id, holder, windows.find(w => w === params.get("window")) ?? "Actions", params.has("crowded"));
  });
  const home = $derived(world.game!.players[world.game!.active].location);
  let wide = $state(false);
  let session = $state.raw<GameSession>();
  provideDeckSettings(() => session?.view, true);
  const guide = provideSessionGuide(() => session);
  guide.enabled = false;
  provideRehearsal({
    get action() { return kind; },
    get city() { return wide || event ? undefined : home; },
  });

  $effect.pre(() => {
    const save = toSave(world);
    untrack(() => {
      wide = false;
      guide.closeHandbook();
      session?.close();
      session = new GameSession({ mode: "solo", player: "p1", save, persist: false });
    });
  });
  onDestroy(() => session?.close());
  onMount(() => registerSessionFeedback("debug-actions", () => session, {
    label: () => event?.name ?? `${orders[kind][0]} · ${current.label}`,
  }));
</script>

<main>
  <header data-debug-tools>
    {#if event}
      <a href="/debug/events">Events</a>
      <span>{event.name} · Choose the Event in hand</span>
    {:else}
      <label>Scenario
        <select value={kind} onchange={e => goto(`?action=${e.currentTarget.value}`, { reset: false })}>
          {#each actions as action (action)}
            <option value={action}>{orders[action][0]}</option>
          {/each}
        </select>
      </label>
      {#if variants.length === 1}
        <span>{current.label}</span>
      {:else}
        {#each variants as variant, index (variant.label)}
          <a href={`?action=${kind}&case=${index}`} data-sveltekit-reset="false" aria-current={variant === current ? "true" : undefined}>
            {variant.label}
          </a>
        {/each}
      {/if}
      <button type="button" aria-pressed={wide} onclick={() => wide = !wide}>
        {wide ? `Focus ${pack.cityById[home].name}` : "Whole map"}
      </button>
    {/if}
  </header>
  <section data-debug-stage="[data-orders]" aria-label="Action rehearsal">
    {#await assets}
      <p>Preparing the map…</p>
    {:then bundle}
      {#if session?.view}
        {#key session}
          <Campaign {session} assets={bundle} />
        {/key}
      {/if}
    {:catch problem}
      <p role="alert">{String(problem)}</p>
    {/await}
  </section>
</main>

<style>
  main { height: 100%; display: flex; flex-direction: column; }
  header, label { display: flex; align-items: center; gap: var(--space-2); }
  header { flex-wrap: wrap; padding: var(--space-2) var(--space-3); }
  label { margin-right: var(--space-2); }
  a, button, select { padding: var(--space-1) var(--space-2); background: var(--surface-chrome); font-size: var(--font-size-label); cursor: pointer; }
  span { color: var(--ink-muted); font-size: var(--font-size-label); }
  a:hover, button:hover { color: var(--signal-attention); }
  a[aria-current], button[aria-pressed="true"] { color: var(--ink-paper); background: var(--surface-manila); }
  button { margin-left: auto; }
  section { flex: 1; min-height: 0; position: relative; }
  :global(.shell.full) [data-debug-tools] { display: none; }
</style>
