<script lang="ts">
  import { pack, type CityId, type Command, type PlayerView, type Purchase } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import CitySpread from "#lib/game/CitySpread.svelte";
  import { contactPhoto } from "#lib/passports/prints.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import Briefcase from "./Briefcase.svelte";
  import { destinationLabel, itemLabel, priceList, type Article } from "./budget.ts";

  let { view, palette, oncommand }: { view: PlayerView; palette: Palette; oncommand: (cmd: Command) => void } = $props();
  const ledger = $derived(view.game!.upkeep!);
  const balance = $derived(ledger.budget - ledger.spent);
  const stock = $derived(priceList(view));
  let wanted = $state<Article["id"]>();
  let recipient = $state<string>();
  let location = $state<CityId>();
  let confirm = $state(false);
  let placing = $state(false);
  const selected = $derived(stock.find((a) => a.id === wanted) ?? stock.find((a) => a.orders.length) ?? stock[0]!);
  const asset = $derived(selected.id !== "permanent-safehouse" && selected.id !== "counter-surveillance" ? pack.assetById[selected.id] : null);
  const finish = $derived(view.options.find((o) => o.command.type === "FINISH_UPKEEP"));
  const recipients = $derived(selected.orders.filter((o) => o.t === "asset"));
  const city = $derived(location && selected.cities.includes(location) ? location : undefined);
  const candidate = $derived.by((): Purchase | undefined => {
    if (!asset) return selected.orders.find((o) => o.city === city);
    const order = recipients.find((o) => key(o) === recipient);
    if (!order || (asset.needsCity && !city)) return;
    return asset.needsCity ? { ...order, city } : order;
  });

  $effect(() => {
    void ledger.bought;
    untrack(() => { confirm = false; });
  });

  function key(order: Extract<Purchase, { t: "asset" }>) {
    return order.passport + "/" + order.affiliation;
  }

  function choose(id: Article["id"]) {
    placing = false;
    wanted = id;
    recipient = undefined;
    location = undefined;
    confirm = false;
    soundscape.playFoley("paper-slide");
  }

  function buy(order: Purchase) {
    oncommand({ type: "PURCHASE", player: view.viewer, purchase: order });
    recipient = undefined;
    location = undefined;
    placing = false;
    wanted = undefined;
  }

  function unavailable() {
    if (!selected.count) return "Supply exhausted";
    if (selected.cost > balance) return `Costs ${selected.cost} · ${balance} remaining`;
    if (selected.id === "permanent-safehouse") return "No temporary safehouse to keep";
    if (selected.id === "counter-surveillance") return "No surveillance to remove";
    return "No eligible passport with space";
  }
</script>

<section class:dense={stock.length > 14} class:packed={ledger.bought.length > 6} {@attach feedback("Budget", () => ({ balance, wanted, recipient, city }))}>
  <div class="catalog">
    <PaperSheet {palette} tilt={-1.3} stock="manila" elevated seed={6}>
      <div class="sheet">
        <header><h1>Upgrades</h1><span>Cost</span></header>
        <nav aria-label="Available upgrades">
          {#each stock as item (item.id)}
            <button type="button" aria-pressed={selected.id === item.id} class:unavailable={!item.orders.length}
              onclick={() => choose(item.id)}>
              <span>{item.name}</span>
              {#if item.count > 1}<small>×{item.count}</small>{/if}
              <b>{item.cost}</b>
            </button>
          {/each}
        </nav>
      </div>
    </PaperSheet>
  </div>
  <div class="order">
    {#key selected.id}
      <PaperSheet {palette} stock="security" crease elevated>
        <div class="sheet place">
          {#if placing && selected.cities.length > 0}
            <header>
              <h2>{selected.name}</h2>
              <button type="button" class="back" onclick={() => placing = false}>← Cancel</button>
            </header>
            <CitySpread cities={selected.cities} selected={city} onpick={(id) => { location = id; placing = false; }} />
          {:else}
          <div class="product">
            {#if asset?.category === "contact"}
              <img alt="" src={contactPhoto(asset.id)} />
            {:else if !asset}
              <span class="symbol"><InlineSymbol id={selected.id === "permanent-safehouse" ? "safehouse" : "surveillance"} /></span>
            {/if}
            <div><h2>{selected.name}</h2><p><RulesCopy text={selected.text} /></p></div>
          </div>
          {#if selected.orders.length}
            {#if recipients.length}
              <div class="recipients">
                {#each recipients as order (key(order))}
                  {@const alias = view.campaign.passports[order.passport].aliases[order.affiliation]}
                  <button type="button" aria-pressed={recipient === key(order)} onclick={() => recipient = key(order)}
                    style:--seat={palette.seat[order.passport].color}>
                    <AgentPortrait {palette} seat={order.passport} affiliation={order.affiliation} size="xs" transparent />
                    <span>{alias.name}<small><InlineSymbol id={order.affiliation} /> {alias.occupation && pack.occupationById[alias.occupation].name}</small></span>
                  </button>
                {/each}
              </div>
            {/if}
            {#if selected.cities.length}
              <button class="locate" type="button" onclick={() => placing = true}>
                {#if city}<span><InlineSymbol id={pack.cityById[city].affiliation} /> {pack.cityById[city].name}</span> Change
                {:else}Choose a city <span>→</span>{/if}
              </button>
            {/if}
            <div class="preview">
              {#if candidate}
                {#if candidate.t === "asset"}<strong>{destinationLabel(view, candidate)}</strong>{/if}
                {#if candidate.t === "counter-surveillance"}
                  {@const amount = view.game!.cities[candidate.city].surveillance}
                  <span><InlineSymbol id="surveillance" /> {amount} → {amount - 1}</span>
                {/if}
              {/if}
              <button class="commit" type="button" disabled={!candidate} onclick={() => candidate && buy(candidate)}>Place · {selected.cost}</button>
            </div>
          {:else}
            <p class="refusal">{view.viewerSeat ? unavailable() : "Only seated players can spend"}</p>
          {/if}
          {/if}
        </div>
      </PaperSheet>
    {/key}
  </div>
  <div class="receipt">
    <PaperSheet {palette} tilt={1.5} stock="manila" seed={18} elevated coffeeRing>
      <div class="sheet">
        <header><h2>Budget</h2><b>{ledger.budget}</b></header>
        <div class="bought" aria-live="polite">
          {#each ledger.bought as item, i (i)}
            {@const refund = view.options.find((o) => o.command.type === "REFUND" && o.command.index === i)}
            {@const name = itemLabel(item.purchase)}
            <div class="entry">
              <p>{name}<small>{destinationLabel(view, item.purchase)}</small></p>
              <b>−{item.cost}</b>
              <button type="button" aria-label={`Refund ${name}`} disabled={!refund} onclick={() => refund && oncommand(refund.command)}>↶</button>
            </div>
          {/each}
        </div>
        <h3>Remaining <b>{balance}</b></h3>
        <div class="briefcase"><Briefcase {view} {oncommand} /></div>
        {#if confirm && finish}
          <p>Confirm these upgrades?{balance ? ` ${balance} unspent will be lost.` : ""}</p>
          <div class="buttons">
            <button type="button" onclick={() => confirm = false}>Review</button>
            <button type="button" class="commit" onclick={() => finish && oncommand(finish.command)}>Confirm →</button>
          </div>
        {:else}
          <button type="button" class="commit" disabled={!finish} onclick={() => confirm = true}>Finish upgrades →</button>
        {/if}
      </div>
    </PaperSheet>
  </div>
</section>

<style>
  section { display: flex; align-items: center; justify-content: center; gap: var(--space-5); font-variant-numeric: tabular-nums; }
  .catalog { width: 19rem; }
  .order { width: 35rem; }
  .receipt { width: 20rem; }
  .sheet { display: grid; gap: var(--space-3); padding: var(--space-5); }
  .catalog, .order, .receipt, .place, .entry { animation: arrive 340ms var(--ease-mechanical) both; }
  .receipt { animation-delay: 90ms; }
  .sheet, p { line-height: 1.23; }
  h1, h2, h3, .commit { font-family: var(--font-display); font-weight: 700; text-transform: uppercase; line-height: 1; }
  h1, h2 { font-size: var(--font-size-overlay-title); }
  h3 { font-size: var(--font-size-sheet-title); border-top: 0.2rem double; padding-top: var(--space-3); }
  header, h3, .entry, .buttons, .preview, .product, .locate { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
  header { border-bottom: 0.2rem solid; padding-bottom: var(--space-2); }
  header b, h3 b { font-size: var(--font-size-overlay-title); }
  button { cursor: pointer; }
  button:disabled { opacity: 0.55; cursor: default; }
  .dense .catalog { width: 30rem; }
  .dense .order { width: 33rem; }
  .dense .receipt { width: 19rem; }
  .dense nav { display: grid; grid-template-columns: 1fr 1fr; column-gap: var(--space-2); }
  .dense nav button { padding: var(--space-1-5) var(--space-1); font-size: var(--font-size-body); }
  .packed .entry { padding: var(--space-1) 0; font-size: var(--font-size-label); }
  .packed .entry small { margin-top: 0; }
  nav button { width: 100%; display: flex; gap: var(--space-2); padding: var(--space-2); align-items: center; font-size: var(--font-size-card-title); text-align: left; border-bottom: thin solid var(--border-paper); }
  nav b { margin-left: auto; }
  small { font-size: var(--font-size-label); }
  button.unavailable { color: var(--ink-paper-muted); }
  button:hover, button:focus-visible { background: var(--surface-manila-deep); }
  button[aria-pressed="true"] { background: var(--surface-desk); color: var(--ink-primary); }
  .order .sheet { gap: var(--space-5); padding: var(--space-6); }
  .product { justify-content: flex-start; gap: var(--space-5); }
  .product h2 { margin-bottom: var(--space-2); }
  .product p { font-size: var(--font-size-card-title); }
  img { width: 6.5rem; height: 7rem; object-fit: cover; padding: var(--space-1); background: var(--surface-sticker); box-shadow: var(--shadow-slip); rotate: -3deg; }
  .symbol { font-size: var(--font-size-poster); }
  .recipients { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--space-2); }
  .recipients button { display: flex; align-items: center; text-align: left; gap: var(--space-2); line-height: 1.12; padding: var(--space-1) var(--space-2); border-left: 0.3rem solid var(--seat); }
  .recipients button span { overflow-wrap: anywhere; }
  .recipients small, .entry small { display: block; margin-top: var(--space-1); }
  .locate { font-family: var(--font-typewriter); font-weight: 700; background: var(--surface-sticker); border-bottom: thin solid currentColor; padding: var(--space-3); }
  .back { padding: var(--space-2); }
  .commit { padding: var(--space-3) var(--space-5); font-size: var(--font-size-card-title); color: var(--ink-primary); background: var(--surface-desk); }
  .commit:enabled:hover { background: var(--ink-stamp-neutral); }
  .preview .commit { margin-left: auto; flex: none; }
  .refusal { color: var(--ink-stamp-soviet); font-family: var(--font-typewriter); }
  .entry { padding: var(--space-2) 0; border-bottom: thin solid var(--border-paper); }
  .entry p { margin-right: auto; }
  .entry button { font-size: var(--font-size-overlay-title); padding: 0 var(--space-1); }
  .briefcase { display: flex; gap: var(--space-1); }
  .briefcase:empty, .bought:empty { display: none; }
  @keyframes arrive { from { opacity: 0; transform: translateY(2rem) rotate(-3deg); } }
</style>
