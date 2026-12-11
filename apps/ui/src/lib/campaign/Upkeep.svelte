<script lang="ts">
  import { pack, purchaseCost, type AssetId, type Purchase, type UpkeepState } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { fitLine } from "#lib/passports/prints.ts";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import type { CampaignDesk } from "./campaign.ts";
  import EquipmentPassport, { type Recipient } from "./EquipmentPassport.svelte";
  import type { UpkeepCityTargetRequest } from "./LiveCampaignOverlay.svelte";

  let { view, game, session, palette, inspect, upkeep, onpickcity }: CampaignDesk & {
    upkeep: UpkeepState;
    onpickcity?: (request: UpkeepCityTargetRequest) => void;
  } = $props();

  const tabs = [
    { id: "gear", title: "Gear" },
    { id: "contact", title: "Contacts" },
    { id: "visa", title: "Visas" },
    { id: "board", title: "Board stickers" },
    { id: "receipt", title: "Purchases" },
  ] as const;
  type Tab = (typeof tabs)[number]["id"];
  let tab = $state<Tab>("gear");
  let leaf = $state(0);
  let chosen = $state<Recipient>();
  const campaign = $derived(view.campaign);
  const remaining = $derived(upkeep.budget - upkeep.spent);
  const orders = $derived(view.options.flatMap(({ command }) => command.type === "PURCHASE" ? [command] : []));
  const finish = $derived(view.options.find(({ command }) => command.type === "FINISH_UPKEEP")?.command);
  const recipients = $derived(pack.affiliations.flatMap((affiliation) =>
    view.table.seats.flatMap(({ seat }) => {
      const color = passportForSeat(view, seat);
      const alias = campaign.passports[color].aliases[affiliation];
      return alias.created && !alias.burned ? [{ color, affiliation }] : [];
    }),
  ));
  const target = $derived(recipients.find((r) => r.color === chosen?.color && r.affiliation === chosen.affiliation) ?? recipients[0]);
  const offers = $derived.by(() => {
    const table = new Map<AssetId, (typeof orders)[number]>();
    for (const order of orders) {
      const p = order.purchase;
      if (p.t === "asset" && p.passport === target?.color && p.affiliation === target.affiliation) table.set(p.asset, order);
    }
    return table;
  });
  const pool = $derived([...new Set(campaign.availableAssets)].filter((id) => pack.assetById[id].category === tab));
  const count = $derived(tab === "receipt" ? upkeep.bought.length : pool.length);
  const perPage = $derived(tab === "receipt" ? 5 : 6);
  const pages = $derived(Math.ceil(count / perPage));
  const page = $derived(Math.max(0, Math.min(leaf, pages - 1)));
  const offset = $derived(page * perPage);
  const stickers = $derived(pool.slice(offset, offset + perPage));
  const full = $derived(target && campaign.passports[target.color].aliases[target.affiliation].assets.length === 3);

  function turn(next: Tab, index = 0) {
    soundscape.playFoley("paper-slide");
    tab = next;
    leaf = index;
  }

  function buy(asset: AssetId) {
    const order = offers.get(asset);
    if (!order || !target) return;
    const def = pack.assetById[asset];
    if (def.needsCity) {
      soundscape.playFoley("radio-click");
      onpickcity?.({
        kind: "asset", asset, passport: target.color, affiliation: target.affiliation,
        sovietOnly: Boolean(def.sovietOnly),
      });
      return;
    }
    soundscape.playFoley(session.send(order) ? "ui-reject" : "sticker-press");
  }

  function describe(p: Purchase) {
    if (p.t !== "asset") {
      const title = p.t === "permanent-safehouse" ? "Permanent safehouse" : "Counter-surveillance";
      return `${title} · ${pack.cityById[p.city].name}`;
    }
    const name = campaign.passports[p.passport].aliases[p.affiliation].name;
    const place = p.city ? " · " + pack.cityById[p.city].name : "";
    return `${pack.assetById[p.asset].name}${place} / ${name} (${p.affiliation})`;
  }

  function sign() {
    if (!finish) return;
    if (session.mode === "solo") {
      for (const { seat } of view.table.seats) {
        const order = session.optionsForSeat(seat).find(({ command }) => command.type === "FINISH_UPKEEP");
        if (order && session.send(order.command)) return;
      }
    } else if (session.send(finish)) return;
    soundscape.playFoley("folder-tuck");
  }
</script>

<section
  class="requisition"
  aria-label="Between-months asset requisition"
  {@attach feedback("UpkeepSpread", () => ({ remaining, tab, bought: upkeep.bought.length }))}
>
  {#if target}
    <EquipmentPassport {view} {palette} {recipients} {target} select={(r) => (chosen = r)} />
  {:else}
    <div class="notice">No active passports. Board stickers are still listed in the case.</div>
  {/if}

  <div class="supplies">
    <header {@attach feedback("UpkeepHeader", () => ({ remaining, budget: upkeep.budget, target }))}>
      <div class="budget" aria-live="polite">
        <strong class="headline">{remaining} BU</strong>
        <span class="type">of {upkeep.budget} left</span>
      </div>
      <div class="brief">
        <h2 class="headline">{campaign.monthName} upkeep</h2>
        <span>
          {#if !finish}
            Waiting for the team to sign off
          {:else if tab === "receipt"}
            Refund purchases before signing off.
          {:else if tab === "board"}
            Choose a sticker, then a city.
          {:else if full}
            All slots filled. Choose another passport.
          {:else if target}
            Click to equip <b>{campaign.passports[target.color].aliases[target.affiliation].name}</b>
          {:else}
            No passport can take assets.
          {/if}
        </span>
      </div>
      <div class="actions">
        <button class="action primary" type="button" disabled={!finish} data-testid="finish-upkeep" onclick={sign}>
          {finish ? "Finish upkeep →" : "Signed off"}
        </button>
        <button class="action quiet" type="button" data-testid="campaign-step-aside" onclick={inspect}>Inspect board</button>
      </div>
    </header>

    <div class="case">
      <nav aria-label="Requisition categories">
        {#each tabs as item (item.id)}
          <button
            type="button"
            aria-pressed={tab === item.id}
            onclick={() => turn(item.id)}
            data-testid={`upkeep-tab-${item.id}`}
            {@attach feedback("UpkeepCategoryTab", () => ({ tab: item.id }))}
          >
            {item.title}{item.id === "receipt" && upkeep.bought.length ? " · " + upkeep.bought.length : ""}
          </button>
        {/each}
      </nav>

      {#key tab + page}
        {#if tab === "receipt"}
          <article class="receipt deal-in">
            <div class="type">Purchases / {upkeep.spent} BU spent</div>
            {#each upkeep.bought.slice(offset, offset + perPage) as { purchase, cost }, i (offset + i)}
              {@const index = offset + i}
              {@const refund = view.options.find(({ command }) => command.type === "REFUND" && command.index === index)}
              <div class="line" {@attach feedback("UpkeepReceiptRow", () => ({ index, type: purchase.t }))}>
                <span>{describe(purchase)}</span>
                <b>{cost} BU</b>
                <button
                  class="action quiet"
                  type="button"
                  disabled={!refund}
                  data-testid={`refund-purchase-${index}`}
                  onclick={() => {
                    if (refund && !session.send(refund.command)) soundscape.playFoley("ui-undo");
                  }}
                >Refund</button>
              </div>
            {:else}
              <p>No purchases this month.</p>
            {/each}
          </article>
        {:else if tab === "board"}
          <div class="board">
            {#each (["permanent-safehouse", "counter-surveillance"] as const) as kind (kind)}
              {@const safehouse = kind === "permanent-safehouse"}
              {@const legal = orders.filter(({ purchase }) => purchase.t === kind)}
              {@const cost = purchaseCost({ t: kind })}
              {@const stock = safehouse ? campaign.availablePermanentSafehouses : campaign.availableCounterSurveillance}
              <button
                class="sticker deal-in"
                type="button"
                disabled={!legal.length || !onpickcity}
                onclick={() => {
                  soundscape.playFoley("radio-click");
                  onpickcity?.({ kind });
                }}
                data-testid={`buy-${kind}`}
                {@attach feedback("UpkeepBoardSticker", () => ({ kind, cost, stock }))}
              >
                <div class="art"><div class="emblem"><InlineSymbol id={safehouse ? "safehouse" : "surveillance"} size="fill" /></div></div>
                <span class="price">{cost} BU</span>
                <h3>{safehouse ? "Permanent safehouse" : "Counter-surveillance"}</h3>
                <p>{safehouse ? "Make a temporary safehouse permanent." : "Permanently reduce a city’s surveillance by one."}</p>
                <em>{!stock ? "None left" : cost > remaining ? "Over budget" : !legal.length ? "No eligible cities" : "Choose city →"}</em>
              </button>
            {/each}
          </div>
        {:else}
          <div class="inventory" class:single={stickers.length <= 3}>
            {#each stickers as id, i (id)}
              {@const def = pack.assetById[id]}
              {@const available = offers.has(id) && (!def.needsCity || !!onpickcity)}
              <button
                class="sticker deal-in"
                style:--delay={`${i * 28}ms`}
                type="button"
                disabled={!available}
                onclick={() => buy(id)}
                data-testid={`buy-asset-${id}`}
                {@attach feedback("UpkeepAssetCard", () => ({ id, cost: def.cost, available }))}
              >
                <div class="art"><img src={getCardArtUrl("asset", id)} alt="" draggable="false" /></div>
                <span class="price">{def.cost} BU</span>
                <h3><span {@attach fitLine}>{def.name}</span></h3>
                <p><RulesCopy text={def.text} /></p>
                {#if def.needsCity}<em>{def.sovietOnly ? "Choose Soviet city" : "Choose city"} →</em>{/if}
              </button>
            {:else}
              <div class="notice">No stickers left on this sheet.</div>
            {/each}
          </div>
        {/if}
      {/key}
      {#if pages > 1}
        <footer>
          <button type="button" aria-label="Previous sheet" disabled={page === 0} onclick={() => turn(tab, page - 1)}>←</button>
          Sheet {page + 1} / {pages}
          <button type="button" aria-label="Next sheet" disabled={page === pages - 1} onclick={() => turn(tab, page + 1)}>→</button>
        </footer>
      {/if}
    </div>
  </div>
</section>

<style>
  .requisition {
    display: grid;
    grid-template-columns: 23rem minmax(0, 1fr);
    gap: var(--space-8);
    width: min(74rem, 100%);
    height: min(45rem, 89dvh);
  }
  .supplies, .case {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-height: 0;
  }
  .supplies { gap: var(--space-4); }
  header {
    background: var(--stock) center/cover;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-5);
    align-items: center;
    box-shadow: var(--shadow-lifted);
    padding: var(--space-3) var(--space-5) var(--space-3) var(--space-3);
    rotate: 0.65deg;
  }
  .budget {
    display: grid;
    align-content: center;
    text-align: center;
    color: var(--ink-primary);
    background: var(--ink-paper) var(--paper);
    background-blend-mode: multiply;
    align-self: stretch;
    padding: var(--space-1) var(--space-4);
    gap: var(--space-1);
  }
  .budget strong { color: var(--surface-saffron); }
  .brief { overflow-wrap: anywhere; }
  .brief h2 { margin-bottom: var(--space-1); }
  .actions { display: grid; justify-items: center; }
  .case {
    padding: var(--space-4) var(--space-5);
    border: 0.4rem solid var(--surface-passport-neutral);
    box-shadow: 0 0.6rem var(--surface-valise-well), var(--shadow-document), inset 0 0 0 0.1rem var(--border-strong);
    background: var(--surface-passport-neutral) url("../game/art/linen.webp") center/cover;
    background-blend-mode: luminosity;
    gap: var(--space-3);
    rotate: 0.35deg;
  }
  nav, footer {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--font-size-card-title);
    font-family: var(--font-display);
    font-weight: 800;
    text-transform: uppercase;
  }
  nav button {
    padding: var(--space-1-5) var(--space-4);
    text-transform: inherit;
    background: var(--stock);
    box-shadow: var(--shadow-slip);
    border-radius: 0.18rem;
  }
  nav button:last-child { margin-left: auto; }
  nav button:is(:hover, [aria-pressed="true"]) { background: var(--surface-saffron) var(--paper); background-blend-mode: multiply; }
  footer { justify-content: center; color: var(--ink-primary); }
  footer button { font-family: var(--font-ui); padding: 0 var(--space-2); }
  footer button:disabled { opacity: 0.4; }
  footer button:enabled:hover { color: var(--surface-saffron); }
  .inventory {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .inventory.single, .board {
    align-self: center;
    grid-template-rows: minmax(0, 1fr);
    height: min(100%, 36dvh, 20rem);
  }
  .board {
    display: grid;
    grid-template-columns: repeat(2, 18rem);
    gap: var(--space-6);
    justify-content: center;
  }
  .sticker {
    position: relative;
    display: flex;
    flex-direction: column;
    text-align: left;
    padding: var(--space-2) var(--space-3) var(--space-3);
    color: var(--ink-paper);
    background: var(--surface-sticker) var(--paper);
    background-blend-mode: multiply;
    box-shadow: var(--shadow-slip);
    border-radius: 0.4rem;
    rotate: -0.85deg;
    transition: translate var(--duration-fast), scale var(--duration-fast);
    font-size: var(--font-size-body);
    line-height: 1.08;
    min-height: 0;
  }
  .sticker:nth-child(even) { rotate: 0.85deg; }
  .sticker:enabled:is(:hover, :focus-visible) {
    z-index: 1;
    translate: 0 -0.3rem;
    scale: 1.025;
    box-shadow: var(--shadow-lifted);
  }
  .sticker:disabled { filter: brightness(0.8) grayscale(0.75); }
  .art {
    min-height: 0;
    flex: 1;
    width: 100%;
    display: grid;
    place-items: center;
    grid-template-rows: minmax(0, 1fr);
  }
  .art img { width: 100%; height: 100%; object-fit: contain; mix-blend-mode: multiply; filter: brightness(1.18) saturate(0.8); }
  .emblem { width: 5rem; height: 5rem; rotate: -8deg; box-shadow: var(--shadow-slip); border-radius: 20%; }
  h3, .price {
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    line-height: 1;
  }
  .price {
    position: absolute;
    right: -0.12rem;
    top: var(--space-2);
    background: var(--surface-lagoon);
    color: var(--surface-sticker);
    padding: var(--space-1) var(--space-2);
    rotate: 2deg;
  }
  h3 {
    display: flex;
    width: 100%;
    border-top: 0.12rem solid var(--border-paper);
    padding-top: var(--space-1);
    margin-bottom: var(--space-1);
    text-transform: uppercase;
    font-style: italic;
  }
  h3 span { flex: none; width: max-content; transform-origin: left; }
  .sticker p { font-family: var(--font-print); font-weight: 600; }
  em {
    margin-top: var(--space-1);
    color: var(--ink-stamp-soviet);
    font-weight: 600;
    font-size: var(--font-size-label);
  }
  .receipt, .notice {
    align-self: center;
    justify-self: center;
    padding: var(--space-4) var(--space-5);
    background: var(--stock);
    box-shadow: var(--shadow-document);
    rotate: -1deg;
  }
  .notice { grid-column: 1/-1; }
  .requisition > .notice { grid-column: 1; }
  .receipt { width: 96%; }
  .type { padding-block: var(--space-1); }
  .receipt .type { color: var(--ink-stamp-soviet); padding-bottom: var(--space-3); }
  .line {
    display: grid;
    align-items: center;
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: var(--space-3);
    border-top: 1px solid var(--border-paper);
    padding: var(--space-1) 0;
    overflow-wrap: anywhere;
  }
</style>
