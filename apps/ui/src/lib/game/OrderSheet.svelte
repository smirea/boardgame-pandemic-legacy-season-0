<script lang="ts">
  import { pack, type Command, type OptionItem, type PlayerView, type RoomId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { SITE_LAYOUTS } from "#lib/packages/blueprints.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import CitySpread from "./CitySpread.svelte";
  import { readable, verb } from "./orders.ts";
  import { matchingPayments, pickCard, type Order } from "./orderPlan.ts";

  let { view, palette, order, room, onchange, onchoose, oncommit, oncancel }: {
    view: PlayerView;
    palette: Palette;
    order: Order;
    room?: RoomId;
    onchange: (order: Order) => void;
    onchoose: (title: string, options: OptionItem[]) => void;
    oncommit: (command: Command) => void;
    oncancel: () => void;
  } = $props();
  function asset(item: OptionItem) {
    const c = item.command;
    if (c.type !== "DECIDE" || c.answer.t !== "room-choice") return;
    const pick = c.answer.choice;
    if (pick.room === "lg-armory" && !pick.skip) return pack.assetById[pick.asset];
  }

  const left = $derived.by(() => {
    if (!room) return false;
    const layout = SITE_LAYOUTS[pack.roomById[room].site];
    const box = layout.rooms.find(item => item.id === room)!;
    return box.x + box.w / 2 > layout.viewW / 2;
  });
  const plan = $derived(order.plan);
  const picked = $derived(order.picked);
  let list = $state(false);
  const spread = $derived(
    (plan.kind === "groups" && plan.groups.length > 8)
    || (plan.kind === "cards" && plan.cards.size > 8)
    || (plan.kind === "cities" && plan.cities.size > 8 && (!plan.map || list))
  );
</script>

<section class:spread class:left={left && !spread} aria-label="Choose an order" {@attach feedback("OrderSheet", () => ({ title: order.label, count: order.choices.length }))}>
  <PaperSheet {palette} seed={9} stock="security" tilt={-0.6} elevated>
    <div class="slip">
      <header>
        <h2>{order.label}</h2>
        <button type="button" onclick={oncancel} aria-label="Cancel order">×</button>
      </header>
      {#if plan.kind === "single"}
        {@render confirm(plan.item)}
      {:else if plan.kind === "cards"}
        {@const { item, available } = matchingPayments(plan, picked)}
        {@const cards = plan.cards}
        {@const cities = [...cards.keys()]}
        <p>{plan.prompt} · {picked.length} selected</p>
        <CitySpread {cities}
          selected={cities.filter(city => picked.includes(cards.get(city)!))}
          unavailable={new Set(cities.filter(city => !available.has(cards.get(city)!)))}
          onpick={city => onchange(pickCard(order, cards.get(city)!)!)}
        />
        {#if item}{@render confirm(item)}{/if}
      {:else if plan.kind === "cities"}
        {@const cities = plan.cities}
        {#if plan.map && !list && cities.size > 8}
          <p>Choose one of the {cities.size} marked cities.</p>
          <button class="choice" type="button" onclick={() => list = true}>List destinations</button>
        {:else}
          <CitySpread cities={[...cities.keys()]} onpick={(id) => onchoose(pack.cityById[id].name, cities.get(id)!)} />
        {/if}
      {:else}
        <div class="choices">
          {#each plan.groups as group (group.choices[0]!.key)}
            {@const gear = asset(group.choices[0]!)}
            {#snippet pick()}
              <button class="choice" type="button" onclick={() => onchoose(group.choices.length === 1 ? order.label : group.label, group.choices)}>{group.label}</button>
            {/snippet}
            {#if gear}
              <InspectSlip {palette} headline={gear.name} compact trigger={pick}><RulesCopy text={gear.text} /></InspectSlip>
            {:else}
              {@render pick()}
            {/if}
          {/each}
        </div>
      {/if}
      <button class="cancel" type="button" onclick={oncancel}>Cancel</button>
    </div>
  </PaperSheet>
</section>

{#snippet confirm(item: OptionItem)}
  {@const gear = asset(item)}
  <p>{readable(view, item.label)}</p>
  {#if item.symptomsOnArrival}
    <p>Gain {item.symptomsOnArrival} {item.symptomsOnArrival === 1 ? "symptom" : "symptoms"} on arrival.</p>
  {/if}
  {#if gear}<RulesCopy text={gear.text} />{/if}
  <button type="button" class="commit" onclick={() => oncommit(item.command)}>{verb(item.command)} →</button>
{/snippet}

<style>
  section { position: absolute; right: 17rem; top: 6rem; width: 15.75rem; z-index: var(--z-pick); }
  section.left { right: auto; left: 1.25rem; top: 11rem; }
  section.spread { right: 17rem; width: calc(100% - 19rem); }
  section { animation: open-order var(--duration-standard) var(--ease-mechanical); }
  @keyframes open-order { from { opacity: 0; transform: translate(0.75rem,-1rem) rotate(2deg); } }
  @media (prefers-reduced-motion: reduce) { section { animation: none; } }
  .slip { display: grid; gap: var(--space-3); padding: var(--space-3); }
  header { display: flex; justify-content: space-between; gap: var(--space-2); border-bottom: 1px solid var(--border-paper); align-items: center; }
  h2 { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; font-weight: 700; line-height: 1.1; }
  button { cursor: pointer; }
  header button { font-size: var(--font-size-overlay-title); }
  .choices { display: grid; gap: var(--space-1); }
  .spread .choices { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .choices :global(.inspect-anchor), .choice { width: 100%; }
  .choice, .commit { padding: var(--space-2); background: var(--surface-manila); font-weight: 500; text-align: left; line-height: 1.25; }
  .commit { background: var(--ink-stamp-allied); color: var(--ink-primary); text-align: center; }
  .choice:hover, .commit:hover { color: var(--signal-attention); background: var(--ink-paper); }
  .cancel { text-decoration: underline; font-size: var(--font-size-label); justify-self: center; }
</style>
