<script lang="ts">
  import { assetLabel } from "#lib/audio/contacts.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import TableVote from "#lib/game/TableVote.svelte";
  import { ASSET_SLOTS, briefcaseAward, pack, type BoughtEntry, type CityId, type Command, type PlayerView, type Purchase } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import RuleLinks from "#lib/tutorial/RuleLinks.svelte";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { isEqual } from "es-toolkit";
  import { tick, untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { actor, liveMotion, quietArrival } from "#lib/motion/layout.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Booklets, { wardrobeControls } from "#lib/campaign/Booklets.svelte";
  import { voterSeats } from "#lib/session/attendance.ts";
  import { identityDetails } from "#lib/passports/identityDetails.ts";
  import CitySpread from "#lib/game/CitySpread.svelte";
  import { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { PrintFailures } from "#lib/cards/print.ts";
  import { contactPhoto, watchPrint } from "#lib/passports/prints.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import SymbolTrack from "#lib/symbols/SymbolTrack.svelte";
  import CityBadge from "#lib/symbols/CityBadge.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import Briefcase from "./Briefcase.svelte";
  import { destinationLabel, itemLabel, priceList, refundIndex, type Article, type UpkeepMap } from "./budget.ts";

  let { session, view, palette, approvals }: {
    session: SessionView;
    view: PlayerView;
    palette: Palette;
    approvals?: { count: number; total: number; mine: boolean };
  } = $props();
  const oncommand = (cmd: Command) => session.send(cmd);
  const restored = quietArrival();
  const campaign = liveMotion();
  const ledger = $derived(view.game!.upkeep!);
  const award = $derived(briefcaseAward(view.campaign, view.game!));
  const balance = $derived(ledger.budget - ledger.spent);
  const stock = $derived(priceList(view));
  const available = $derived(stock.find(item => item.orders.length));
  const latest = $derived(ledger.bought.at(-1)?.purchase);
  const finish = $derived(view.options.find(o => o.command.type === "FINISH_UPKEEP"));
  let sheet: HTMLElement;
  const failures = PrintFailures.forCover();
  $effect.pre(() => {
    if (!failures.size && sheet?.querySelector(".order .notice :focus")) {
      sheet.querySelector<HTMLElement>('nav [aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  });
  let update = $state<HTMLElement>();
  let recipientOpener: HTMLButtonElement | undefined;
  let receiptIndex = $state<number>();
  let wanted = $state<string>();
  let recipient = $state<string>();
  let location = $state<CityId>();
  let confirm = $state(false);
  let pendingFinish = $state.raw<Pick<SessionView, "revision" | "notice">>();
  const canFinish = $derived(!!finish && canAdvance(session));
  $effect.pre(() => {
    if (!canFinish || approvals?.mine) confirm = false;
    if (!pendingFinish) return;
    if (!canFinish || approvals?.mine || pendingFinish.revision !== session.revision) {
      pendingFinish = undefined;
    } else if (session.notice && session.notice !== pendingFinish.notice) {
      pendingFinish = undefined;
      if (sheet?.querySelector(".finish:focus")) void focusAfterChange(".finish");
    }
  });
  let placing = $state(false);
  const placed = $derived(wanted ? undefined : latest);
  const title = $derived(wanted ?? (placed && itemLabel(placed)));
  const selected = $derived(stock.find(item => item.name === title) ?? available);
  const asset = $derived(selected && selected.id !== "permanent-safehouse" && selected.id !== "counter-surveillance" ? pack.assetById[selected.id] : null);
  const recipients = $derived(selected?.orders.filter(o => o.t === "asset") ?? []);
  const players = $derived(voterSeats(view.table.seats, session.attendance));
  const booklets = $derived(recipients.map(target => {
    const game = view.game!;
    const seat = game.seats.find(id => game.players[id].passport === target.passport)
      ?? view.campaign.seating.find(entry => entry.passport === target.passport)?.seat;
    const alias = view.campaign.passports[target.passport].aliases[target.affiliation];
    const owner = view.table.seats.find(entry => entry.seat === seat);
    const player = players.find(entry => entry.seat === seat);
    const holder = owner && player && owner.name !== player.name ? `${owner.name} (${player.name})` : owner?.name ?? "Reserve";
    const { cover, assets } = identityDetails(alias);
    return { target, alias, holder, cover, assets, free: ASSET_SLOTS - alias.assets.length };
  }));
  const order = $derived(recipients.find(order => key(order) === recipient));
  const applied = $derived(receiptIndex !== undefined ? ledger.bought[receiptIndex]?.purchase : undefined);
  const passport = $derived(order ?? (applied?.t === "asset" ? applied : undefined));
  let serial = 0;
  let previous = untrack(() => ledger.bought);
  let ids = $state.raw(previous.map(() => serial++));
  let returned: { entry: BoughtEntry; id: number } | undefined;
  let accepted = untrack(() => session.revision);
  let requested: number | undefined;
  let restoring = $state(false);
  const entries = $derived(ledger.bought.map(({ purchase, cost }, index) => ({
    index, purchase, cost, name: itemLabel(purchase),
    motion: actor("receipt", ids[index]!),
    destination: destinationLabel(view, purchase),
    refund: view.options.find(o => o.command.type === "REFUND" && o.command.index === index)?.command,
  })));

  let catalogScroll = $state(false);
  let choicesScroll = $state(false);
  let stickerOffset = 0;
  function restoreStickerList(list: HTMLElement) {
    if (untrack(() => selected?.id) !== "counter-surveillance") return;
    void tick().then(() => {
      if (list.isConnected) list.scrollTop = stickerOffset;
    });
  }

  function indicateOverflow(show: (overflow: boolean) => void) {
    return (list: HTMLElement) => {
      const observer = new ResizeObserver(() => show(list.scrollHeight > list.clientHeight));
      observer.observe(list);
      return () => observer.disconnect();
    };
  }

  let receiptCount = 0;
  $effect(() => {
    if (entries.length > receiptCount) {
      const list = sheet.querySelector<HTMLElement>(".bought");
      if (list) list.scrollTop = list.scrollHeight;
    }
    receiptCount = entries.length;
  });

  function restoreReceipts(bought: BoughtEntry[]) {
    if (sheet?.querySelector(".bought")?.contains(document.activeElement)) void focusAfterChange();
    previous = bought;
    ids = bought.map(() => serial++);
    returned = undefined;
    requested = undefined;
    accepted = session.revision;
  }

  function replaceDuringEdit(bought: BoughtEntry[]) {
    restoreReceipts(bought);
    restoring = true;
    void tick().then(() => restoring = false);
  }

  // Observe each accepted edit, even when several arrive before the next layout measurement.
  $effect(() => session.onTransition((_, next, previousRevision) => {
    const bought = next.game?.upkeep?.bought;
    if (!bought) return;
    // A restore can skip the pending pre-effect even when the final ledger looks unchanged.
    if (previousRevision !== accepted) return replaceDuringEdit(bought);
    const local = session.mode !== "join" && !session.readOnly;
    const index = bought.length === previous.length - 1
      ? refundIndex(previous, bought, requested, local) : undefined;
    if (index !== undefined) {
      returned = { entry: previous[index]!, id: ids[index]! };
      ids = ids.toSpliced(index, 1);
    } else if (bought.length === previous.length + 1 && isEqual(previous, bought.slice(0, -1))) {
      // A quick reversal should pick up the departing slip at its current pose.
      ids = [...ids, returned && isEqual(returned.entry, bought.at(-1)) ? returned.id : serial++];
      returned = undefined;
    } else if (!isEqual(previous, bought)) return replaceDuringEdit(bought);
    previous = bought;
    accepted = session.revision;
    requested = undefined;
  }));

  $effect.pre(() => {
    if (session.revision !== accepted) restoreReceipts(ledger.bought);
    if (session.mode === "join" && (session.status !== "connected" || session.notice)) requested = undefined;
  });

  function refund(command: Command) {
    if (command.type !== "REFUND") return;
    requested ??= command.index;
    if (oncommand(command)) requested = undefined;
  }

  const city = $derived(location && selected?.cities.includes(location) ? location : undefined);
  const candidate = $derived.by((): Purchase | undefined => {
    if (!asset) return selected?.orders.find(o => o.city === city);
    if (!order || (asset.needsCity && !city)) return;
    return asset.needsCity ? { ...order, city } : order;
  });

  // Covering an earlier seat changes the acting operative, but the same person keeps the draft.
  const draftOwner = $derived(session.attendance ? !!view.viewerSeat : view.viewer);
  const revision = $derived(JSON.stringify([draftOwner, ledger.budget, ledger.bought]));
  let previousOwner: string | boolean | undefined;
  let submitted: { index: number; order: Purchase } | undefined;
  $effect.pre(() => {
    void revision;
    untrack(() => {
      const bought = submitted && isEqual(ledger.bought[submitted.index]?.purchase, submitted.order);
      submitted = undefined;
      const focused = (update ?? sheet)?.contains(document.activeElement);
      receiptIndex = undefined;
      confirm = false;
      const invalidTarget = (recipient && !order) || (location && !city);
      if (bought || previousOwner !== draftOwner || invalidTarget || !selected?.orders.length) reset();
      previousOwner = draftOwner;
      if (focused) void focusAfterChange();
    });
  });

  async function focusAfterChange(selector?: string) {
    await tick();
    if (!sheet?.isConnected || (document.activeElement !== document.body && !document.activeElement?.matches(":disabled"))) return;
    const target = selector ?? (available ? 'nav [aria-pressed="true"]' : ".buttons button, .finish:not(:disabled)");
    const root = update ?? sheet;
    (root.querySelector<HTMLElement>(target) ?? root.querySelector<HTMLElement>("[data-vote-return]"))?.focus();
  }

  function key(order: Extract<Purchase, { t: "asset" }>) {
    return order.passport + "/" + order.affiliation;
  }

  function reset() {
    submitted = undefined;
    placing = false;
    wanted = undefined;
    recipient = undefined;
    receiptIndex = undefined;
    location = undefined;
  }

  function closePassport() {
    campaign?.prepare(true);
    const index = receiptIndex;
    if (recipient) location = undefined;
    recipient = undefined;
    receiptIndex = undefined;
    void tick().then(() => {
      if (!sheet?.isConnected) return;
      const button = index === undefined ? recipientOpener :
        sheet.querySelector<HTMLButtonElement>(`[data-motion="${entries[index]?.motion}"] .revisit`);
      button?.focus({ preventScroll: true });
    });
  }

  function choose(item: Article) {
    reset();
    wanted = item.name;
    confirm = false;
    soundscape.playFoley("paper-slide");
  }

  function pickCity(id: CityId) {
    if (!selected?.cities.includes(id) || asset || placed || session.readOnly) return;
    wanted = selected.name;
    location = id;
    confirm = false;
  }

  const map = $derived<UpkeepMap>({
    cities: new Set(!asset && !placed && !session.readOnly ? selected?.cities : []),
    hint: selected?.name,
    pick: pickCity,
  });

  export function upkeepMap() {
    return passport ? undefined : map;
  }

  function showCities(open: boolean) {
    placing = open;
    const target = city ? '.place button[aria-pressed="true"]' : ".back";
    void focusAfterChange(open ? target : ".locate");
  }

  function review(open: boolean) {
    confirm = open;
    void focusAfterChange(open ? ".buttons button" : ".finish");
  }

  function submitFinish() {
    if (!finish || !canFinish || pendingFinish) return;
    const { revision, notice } = session;
    if (oncommand(finish.command)) return review(false);
    confirm = false;
    if (session.mode === "join") {
      pendingFinish = { revision, notice };
      void focusAfterChange(".finish");
    }
  }

  function escape(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || event.repeat || applied || (update ?? sheet).closest("[inert]")) return;
    if (placing) showCities(false);
    else if (confirm) review(false);
    else if (event.target instanceof Element && sheet.contains(event.target) && event.target.closest(".order")) {
      sheet.querySelector<HTMLButtonElement>('nav [aria-pressed="true"]')?.focus();
    } else return;
    event.preventDefault();
  }

  function buy(order: Purchase) {
    submitted = { index: ledger.bought.length, order };
    oncommand({ type: "PURCHASE", player: view.viewer, purchase: order });
  }

  function unavailable(item: Article) {
    if (!item.count) return "Sold out";
    if (item.cost > balance) return `Costs ${item.cost} · ${balance} remaining`;
    if (item.id === "permanent-safehouse") return "No temporary safehouse to keep";
    if (item.id === "counter-surveillance") return "No surveillance to remove";
    return "No eligible passport with space";
  }
</script>

<svelte:document onkeydown={escape} />

<section class={{ restored, group: !!approvals }} bind:this={sheet} inert={!!passport} {@attach feedback("Budget", () => ({ balance, wanted, recipient, city }))}>
  <div class="catalog">
    <PaperSheet {palette} stock="manila" elevated seed={6}>
      <div class="sheet">
        <header><h1>Upgrades · {stock.length}</h1>{#if catalogScroll}<small>↕ Scroll</small>{/if}<span>Cost</span></header>
        <nav aria-label="Available upgrades" {@attach indicateOverflow(value => catalogScroll = value)}>
          {#each stock as item (item.name)}
            <button type="button" data-ping={`upgrade:${item.id}`} data-motion={actor("slot", "upgrade/" + item.name)}
              aria-pressed={selected?.name === item.name} class={{ unavailable: !item.count || (view.viewerSeat && !item.orders.length) }}
              onclick={() => choose(item)}>
              <span>{item.name}</span>
              {#if !item.count}<small>Sold out</small>{:else if item.count > 1}<small>×{item.count}</small>{/if}
              <b>{item.cost}</b>
            </button>
          {/each}
        </nav>
      </div>
    </PaperSheet>
  </div>
  <div class="order">
    {#key selected?.name}
      <PaperSheet {palette} stock="security" crease elevated>
        <div class="sheet place"
          data-ping-fallback={selected ? `upgrade:${selected.id}` : undefined} data-ping-no-feedback>
          {#if !selected}
            <h2>{view.viewerSeat ? "No upgrades available" : "Shared budget"}</h2>
            <p>{view.viewerSeat ? "Finish upgrades to continue." : "Inspect the upgrades while the seated players decide."}</p>
          {:else}
            <div class="product" data-ping={`upgrade-detail:${selected.id}`}>
              {#if asset?.category === "contact"}
                <img alt="" src={contactPhoto(asset.id)} {@attach watchPrint(failures, () => asset.name)} />
              {:else if !asset}
                <span class="symbol"><InlineSymbol id={selected.id === "permanent-safehouse" ? "safehouse" : "surveillance"} /></span>
              {/if}
              <div><h2>{asset ? assetLabel(asset.id) : selected.name}</h2><p><RulesCopy help text={selected.text} /></p></div>
            </div>
            {#if failures.local}{@render printNotice(failures, '.catalog nav [aria-pressed="true"]')}{/if}
            {#if placed}
              <div data-present class="placed" role="status">
                <h3>Placed</h3>
                <strong>{destinationLabel(view, placed)}</strong>
                {#if placed.t === "counter-surveillance"}
                  {const remaining = $derived(view.game!.cities[placed.city].surveillance)}
                  <span>{remaining ? `Surveillance remaining · ${remaining}` : "No surveillance stickers left"} <SymbolTrack id="surveillance" filled={remaining} total={3} /></span>
                {/if}
                {#if view.viewerSeat}
                  <p>{available ? "Choose another upgrade or finish." : "Finish upgrades or refund a purchase."}</p>
                  {#if selected.orders.length}
                    <button type="button" class="another" onclick={() => choose(selected)}>Preview another →</button>
                  {/if}
                {/if}
              </div>
            {:else if selected.orders.length}
              {#if recipients.length}
                <h3>Choose a passport · {booklets.length} {#if choicesScroll}<small>↕ Scroll</small>{/if}</h3>
                <div class="recipients" data-present {@attach indicateOverflow(value => choicesScroll = value)}>
                  {#each booklets as { target, alias, holder, cover, assets, free } (key(target))}
                    <button type="button" data-ping={`upgrade-recipient:${target.passport}:${target.affiliation}`} data-motion={actor("slot", target.passport + "-" + target.affiliation)}
                      onclick={event => {
                      campaign?.prepare(true);
                      recipientOpener = event.currentTarget;
                      wanted = selected.name;
                      recipient = key(target);
                      confirm = false;
                    }} class={{ white: target.passport === "white" }} style:--seat={palette.seat[target.passport].color}>
                      <AgentPortrait {palette} seat={target.passport} affiliation={target.affiliation} label={alias.name} size="xs" transparent />
                      <span>
                        <strong>{holder}</strong>
                        <span><InlineSymbol id={target.affiliation} labeled /> {alias.name}</span>
                        {#if alias.occupation}<small>{pack.occupationById[alias.occupation].name}</small>{/if}
                        <small>Cover {cover} · <b>{free}</b> asset {free === 1 ? "slot" : "slots"} free</small>
                      </span>
                      {#if assets.length}<small>{assets.join(", ")}</small>{/if}
                    </button>
                  {/each}
                </div>
              {:else}
                <h3>
                  Choose on the map or below · {selected.cities.length} {selected.cities.length === 1 ? "city" : "cities"}
                  {#if choicesScroll}<small>↕ Scroll</small>{/if}
                </h3>
                <div class="targets" {@attach indicateOverflow(value => choicesScroll = value)} {@attach restoreStickerList}
                  onscroll={event => { if (selected?.id === "counter-surveillance") stickerOffset = event.currentTarget.scrollTop; }}>
                  <CitySpread cities={selected.cities} selected={city} onpick={pickCity} marker={selected.id === "counter-surveillance" ? stickers : undefined} />
                </div>
                <div class="purchase" data-motion={actor("slot", "placement/" + selected.name)}>
                  {#if city}
                    <div><strong>{pack.cityById[city].name}</strong>{@render surveillance(city, selected.id === "counter-surveillance")}</div>
                  {/if}
                  {@render place(selected)}
                </div>
              {/if}
            {:else}
              <p class="reason">{view.viewerSeat ? unavailable(selected) : "Only seated players can spend"}</p>
            {/if}
          {/if}
        </div>
      </PaperSheet>
    {/key}
  </div>
  <div class="receipt">
    <PaperSheet {palette} stock="manila" seed={18} elevated>
      <div class="sheet">
        <header>
          <h2 tabindex="-1" data-vote-return><RuleTerm topic="budget" text="Upgrade points" /></h2>
          <b>{ledger.budget}</b>
        </header>
        {#if award}<small>Includes {award} from the briefcase</small>{/if}
        <RuleLinks topics={["assets", "permanent", "counter"]} />
        <div class="bought" aria-live="polite" data-motion-hidden={restoring ? "" : undefined}>
          {#each entries as item (item.motion)}
            <div class="entry" data-ping={`receipt:${item.index}`} data-motion={item.motion}
              data-origin={actor("slot", "upgrade/" + item.name)} data-preview-origin={actor("slot", "placement/" + item.name)}>
              {#if item.purchase.t === "asset"}
                <button class="revisit" type="button" aria-label={"Open passport · " + item.destination + " · " + item.name}
                  onclick={() => { campaign?.prepare(true); receiptIndex = item.index; confirm = false; }}>
                  {item.name}<small>{item.destination} →</small>
                </button>
              {:else}
                <p>{item.name} · {item.destination}</p>
              {/if}
              <b>{item.cost ? `−${item.cost}` : "Free"}</b>
              {#if item.refund}
                <button type="button" aria-label={`Refund ${item.name} · ${item.destination} · ${item.cost}`} onclick={() => item.refund && refund(item.refund)}>Refund</button>
              {/if}
            </div>
          {/each}
        </div>
        <h3 aria-live="polite" data-ping="budget:remaining">Remaining {#key balance}<b data-ink>{balance}</b>{/key}</h3>
        <div class="briefcase"><Briefcase {view} {session} oncommand={canAdvance(session) ? oncommand : undefined} /></div>
        {#if !view.viewerSeat}
          <p>Watching · Seated players decide</p>
        {:else}
          {#if balance}<p>{!available && latest ? "No more upgrades available. " : ""}Finishing forfeits {balance} unspent {balance === 1 ? "point" : "points"}.</p>{/if}
          {#if approvals}
            <p aria-live="polite">
              {#key approvals.count}<b data-ink>{approvals.count} of {approvals.total} agreed</b>{/key}
              {#if !approvals.mine && !pendingFinish}
                {#if approvals.count + 1 === approvals.total} · Your vote finishes upgrades
                {:else if confirm} · You haven’t voted{/if}
              {/if}
            </p>
          {/if}
          {#if pendingFinish}
            <p class="finish" tabindex="-1" data-vote role="status">Vote sent. Waiting for host…</p>
          {:else if available && !confirm && !approvals?.mine}
            <button type="button" data-ping="budget:finish" data-vote data-briefing-step class="commit finish" disabled={!canFinish} onclick={() => review(true)}>Review upgrades →</button>
          {:else}
            <div class={['decision', { buttons: confirm }]} data-preview={confirm ? "" : undefined}>
              {#if confirm}
                <button type="button" data-vote onclick={() => review(false)}>Cancel</button>
              {/if}
              <span class="finish-wrap">
                {#if canFinish && !approvals?.mine && !available}<Beacon shape="box" preset="nextAction" />{/if}
                <TableVote {session} type="FINISH_UPKEEP" ping="budget:finish" variant="finish" step={!confirm}
                  label={approvals ? "Vote to finish →" : "Finish upgrades →"} voted="Voted to finish"
                  disabled={!canFinish} onclick={submitFinish} />
              </span>
            </div>
          {/if}
        {/if}
      </div>
    </PaperSheet>
  </div>
</section>

{#if passport}
  <div class={['update', { group: !!approvals }]} bind:this={update} data-vote-return tabindex="-1" role="group"
    aria-label={`${order ? "Preview" : "Receipt"} · ${itemLabel(passport)} · ${destinationLabel(view, order ? { ...order, city } : passport)}`}>
    {#if placing && order && selected}
      <div class="city-picker" data-ping-fallback={`upgrade:${selected.id}`} data-ping-no-feedback>
        <PaperSheet {palette} stock="security" crease elevated>
          <div class="sheet place">{@render cities(selected)}</div>
        </PaperSheet>
      </div>
    {:else}
      <Booklets {view} {palette} color={passport.passport} onclose={closePassport}
        controls={wardrobeControls(session, view, passport.passport)}
        upgrade={{
          affiliation: passport.affiliation,
          origin: receiptIndex === undefined ? undefined : entries[receiptIndex]?.motion,
          preview: order && { id: order.asset, city: city ?? null, dead: false, boxesChecked: 0 },
          action: order ? placement : undefined,
        }} />
    {/if}
  </div>
{/if}

{#snippet placement()}
  {#if selected}
    <div class="placement" data-motion={actor("slot", "placement/" + selected.name)}>
      <div><small>Preview · {balance} available</small><strong>{selected.name}</strong></div>
      {#if selected.cities.length}{@render locate(selected)}{/if}
      {@render place(selected)}
    </div>
  {/if}
{/snippet}

{#snippet cities(item: Article)}
  <header>
    <h2>{item.name}</h2>
    <button type="button" class="back" onclick={() => showCities(false)}>← Back</button>
  </header>
  <CitySpread cities={item.cities} selected={city} marker={surveillance} onpick={(id) => { location = id; showCities(false); }} />
{/snippet}

{#snippet stickers(id: CityId)}
  <span class="count"><InlineSymbol id="surveillance" labeled /> {view.game!.cities[id].surveillance}</span>
{/snippet}

{#snippet surveillance(id: CityId, remove = false)}
  {const count = $derived(view.game!.cities[id].surveillance)}
  {#if count || remove}
    <span class="count">
      {count} <SymbolTrack id="surveillance" filled={count} total={3} />
      {#if remove} → {Math.max(0, count - 1)} <SymbolTrack id="surveillance" filled={Math.max(0, count - 1)} total={3} />{/if}
    </span>
  {/if}
{/snippet}

{#snippet locate(item: Article)}
  <button class="locate" type="button" data-passport-action onclick={() => { wanted = item.name; showCities(true); }}>
    {#if city}
      <span><CityBadge city={city} labeled /> {pack.cityById[city].name}</span>
      {@render surveillance(city, item.id === "counter-surveillance")}
      <span class="change">Change</span>
    {:else}Choose a city <span>→</span>{/if}
  </button>
{/snippet}

{#snippet place(item: Article)}
  <button class="commit" type="button" data-passport-action disabled={!candidate}
    onclick={event => candidate && event.detail < 2 && buy(candidate)}>
    {#if candidate}<Beacon shape="box" preset="availableAction" />{/if}
    Place · {item.cost}
  </button>
{/snippet}

<style>
  section {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: var(--space-2);
    width: var(--budget-width);
    height: 100%;
    font-variant-numeric: tabular-nums;
  }
  section.group { height: calc(100% - 6.25rem); }
  section[inert] { display: none; }
  .update { position: absolute; inset: 2.6rem 0 0; display: grid; place-items: center; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .update.group { bottom: 6.25rem; }
  .city-picker { width: min(72rem, 90vw); }
  .placement {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    border-top: 0.18rem double var(--surface-ashtray);
    /* Leave room for the fully lifted page corner and its focus ring. */
    padding: var(--space-3) var(--space-9) 0 0;
    line-height: 1.1;
    font-family: var(--font-ui);
  }
  .placement small { font-weight: 500; }
  .placement strong { display: block; font-style: italic; font-size: var(--font-size-sheet-title); line-height: 1.12; font-family: var(--font-print); }
  .placement div { margin-right: auto; }
  .placement .commit { white-space: nowrap; }
  .placement .locate { font-size: var(--font-size-body); }
  .placement .locate:has(.count) { display: grid; row-gap: var(--space-1); }
  .placement .count { grid-area: 2 / 1; margin-left: 0; }
  .placement .locate:has(.count) .change { grid-area: 1 / 2 / 3; }
  .change { font-family: var(--font-ui); font-size: var(--font-size-label); text-decoration: underline; text-underline-offset: 0.15em; }
  .sheet { display: grid; gap: var(--space-2); padding: var(--space-3); }
  .receipt h2 { font-size: var(--font-size-sheet-title); }
  .order { container-type: size; }
  .order .place {
    display: flex;
    flex-direction: column;
    max-height: calc(100cqh - 0.25rem);
  }
  .order .place > :not(.targets, .recipients) { flex-shrink: 0; }
  .order .place:has(.targets, .recipients) { height: calc(100cqh - 0.25rem); }
  .order .place, nav, .bought, .city-picker, .targets, .recipients {
    /* lint-design:allow-scroll */
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  nav { max-height: 18vh; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--space-2); }
  h3 small { font-family: var(--font-ui); font-weight: 500; text-transform: none; }
  .bought { max-height: 10vh; }
  .bought:empty { display: none; }
  .city-picker { max-height: 100%; }
  .purchase { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); min-height: 2.5rem; }
  .purchase .count { display: block; }
  .finish-wrap, .commit { position: relative; }
  .finish-wrap { display: inline-flex; justify-self: start; }
  .catalog, .order, .receipt, .place { animation: arrive 340ms var(--ease-mechanical) both; }
  .receipt { animation-delay: 90ms; }
  .restored :is(.catalog, .order, .receipt, .place) { animation: none; }
  .sheet, p { line-height: 1.23; }
  h1, h2, h3, .commit { font-family: var(--font-display); font-weight: 700; text-transform: uppercase; line-height: 1; }
  h1, h2 { font-size: var(--font-size-overlay-title); }
  h3 { font-size: var(--font-size-sheet-title); border-top: 0.2rem double; padding-top: var(--space-3); }
  header, h3, .entry, .buttons, .product, .locate { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
  header { border-bottom: 0.2rem solid; padding-bottom: var(--space-2); }
  header b, h3 b { font-size: var(--font-size-overlay-title); }
  button { cursor: pointer; }
  button:disabled { opacity: 0.55; cursor: default; }
  nav button { display: flex; gap: var(--space-1); padding: var(--space-1); align-items: center; font-size: var(--font-size-body); line-height: 1.15; text-align: left; border-bottom: thin solid var(--border-paper); }
  nav b { margin-left: auto; }
  small { font-size: var(--font-size-label); }
  button.unavailable { color: var(--ink-paper-muted); }
  button:hover { background: var(--surface-manila-deep); }
  button[aria-pressed="true"] { background: var(--surface-desk); color: var(--ink-primary); }
  .place { --city-width: 13rem; }
  .city-picker .place { --city-width: 15rem; }
  .count { margin-left: auto; white-space: nowrap; font-family: var(--font-display); font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .product { justify-content: flex-start; gap: var(--space-5); }
  .product h2 { margin-bottom: var(--space-2); }
  .product p { font-size: var(--font-size-body); }
  img { width: 6.5rem; height: 7rem; object-fit: cover; padding: var(--space-1); background: var(--surface-sticker); box-shadow: var(--shadow-slip); rotate: -3deg; }
  .symbol { font-size: var(--font-size-poster); }
  .targets, .recipients { flex: 1 1 3rem; min-height: 3rem; }
  .targets { scroll-snap-type: y mandatory; }
  .place h3 { padding-top: var(--space-1); }
  .receipt .sheet { gap: var(--space-1); }
  @container (height < 19rem) {
    .place { gap: var(--space-1); padding-block: var(--space-2); }
    .product { gap: var(--space-2); }
    .product h2 { font-size: var(--font-size-sheet-title); margin-bottom: var(--space-1); }
    .symbol { font-size: var(--font-size-display); }
    .product img { width: 4rem; height: 4.5rem; }
    .purchase .commit { padding-block: var(--space-2); }
  }
  .recipients { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--space-1); }
  .recipients button { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; text-align: left; column-gap: var(--space-2); line-height: 1.12; padding: var(--space-1) var(--space-1) var(--space-1) var(--space-2); border-left: 0.3rem solid var(--seat); }
  .recipients .white { position: relative; }
  .recipients .white::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 0;
    transform: translateX(-100%);
    border-left: inherit;
    outline: 1px solid var(--seat-white-rim);
  }
  .recipients button > span { display: grid; min-width: 0; overflow-wrap: anywhere; font-size: var(--font-size-label); }
  .recipients button > small { grid-column: 1 / -1; }
  .recipients strong { font-size: var(--font-size-body); }
  .entry small { display: block; }
  .locate { font-family: var(--font-typewriter); font-weight: 700; background: var(--surface-sticker); border-bottom: thin solid currentColor; padding: var(--space-3); }
  .back { padding: var(--space-2); }
  .commit { padding: var(--space-3) var(--space-5); font-size: var(--font-size-card-title); color: var(--ink-primary); background: var(--surface-desk); }
  .commit:enabled:hover { background: var(--ink-stamp-neutral); }
  .order .commit { margin-left: auto; }
  .placed { display: grid; gap: var(--space-2); }
  .placed strong { font-size: var(--font-size-sheet-title); }
  .another { justify-self: start; padding: var(--space-2) 0; font-weight: 700; }
  .reason { font-family: var(--font-typewriter); }
  .entry { padding: var(--space-1) 0; border-bottom: thin solid var(--border-paper); }
  .entry p { margin-right: auto; }
  .entry p, .placed strong { overflow-wrap: anywhere; }
  .entry button { font-size: var(--font-size-label); padding: var(--space-1); text-decoration: underline; }
  .entry .revisit { margin-right: auto; min-width: 0; font-size: inherit; text-decoration: none; text-align: left; overflow-wrap: anywhere; }
  .entry .revisit small { text-decoration: underline; text-underline-offset: 0.15em; }
  .entry b, nav small { white-space: nowrap; }
  .briefcase { display: flex; gap: var(--space-1); }
  .briefcase:empty { display: none; }
  @container campaign (width < 84rem) or (height < 49rem) {
    section { gap: var(--space-1); }
    .catalog .sheet, .receipt .sheet { padding-block: var(--space-2); gap: var(--space-1); }
    header { padding-bottom: var(--space-1); }
    nav { max-height: min(16cqh, 8.25rem); }
    section.group nav { max-height: 2.875rem; }
    .receipt .sheet {
      grid-template-columns: 1fr 1fr; column-gap: var(--space-3); align-items: center;
      max-height: 30cqh; overscroll-behavior: contain;
      overflow-y: auto; /* lint-design:allow-scroll */
    }
    .receipt .sheet > * { grid-column: 1 / -1; }
    .receipt .sheet header, .receipt .sheet h3 {
      grid-row: 1; border: 0; padding: 0; gap: var(--space-1);
    }
    .receipt .sheet header { grid-column: 1; }
    .receipt .sheet h3 { grid-column: 2; border-left: thin solid var(--border-paper); padding-left: var(--space-3); }
    header h1, header b, .receipt h2, .receipt h3, .receipt h3 b { font-size: var(--font-size-sheet-title); }
    .bought { max-height: var(--space-12); }
    .placed { grid-template-columns: auto 1fr; align-items: center; gap: var(--space-1) var(--space-2); }
    .placed h3 { border: 0; padding: 0; }
    .placed > :is(span, p, button) { grid-column: 1 / -1; }
    .purchase .count { display: inline-flex; margin-left: var(--space-2); }
  }
  @media (any-pointer: coarse) {
    nav button, .commit, .entry button, .another, .back, .decision button { min-height: var(--touch-target); }
  }
  @keyframes arrive { from { opacity: 0; transform: translateY(2rem) rotate(-3deg); } }
</style>
