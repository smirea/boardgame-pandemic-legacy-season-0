<script lang="ts">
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
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import Briefcase from "./Briefcase.svelte";
  import { destinationLabel, itemLabel, priceList, refundIndex, type Article } from "./budget.ts";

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
  let receiptPage = $state(0);
  let aliasPage = $state(0);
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
  const recipientPages = $derived(recipients.map(target => {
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
  // Reserve space for a covering player without repaging a focused choice on handover.
  const aliasSize = $derived(session.attendance || view.table.seats.some(seat => seat.name.length > 10) ||
    recipientPages.some(({ alias }) => alias.name.length > 14) ? 4 : 6);
  const recipientIndex = $derived(recipients.findIndex(order => key(order) === recipient));
  const order = $derived(recipients[recipientIndex]);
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
  const pageSize = $derived(entries.some(entry => entry.destination.length > 32) ? 3 : 5);
  const lastPage = $derived(Math.max(0, Math.ceil(entries.length / pageSize) - 1));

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
      ? refundIndex(previous, bought, requested, receiptPage * pageSize, local) : undefined;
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
      receiptPage = lastPage;
      if (recipientIndex >= 0) aliasPage = Math.floor(recipientIndex / aliasSize);
      else if (aliasPage * aliasSize >= recipients.length) aliasPage = 0;
      const invalidTarget = (recipient && recipientIndex < 0) || (location && !city);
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
    aliasPage = 0;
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

  function choose(item: Article, keyboard: boolean, another = false) {
    reset();
    wanted = item.name;
    confirm = false;
    if (another && !asset && item.cities.length) showCities(true);
    else if (keyboard) void tick().then(() => sheet.querySelector<HTMLButtonElement>(".place button:enabled")?.focus());
    soundscape.playFoley("paper-slide");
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

{#snippet pages(label: string, page: number, last: number, turn: (page: number) => void)}
  {#if last > 0}
    <div class="pages">
      <button type="button" aria-label={`Previous ${label} page`} aria-disabled={page === 0} onclick={() => page > 0 && turn(page - 1)}>←</button>
      {#key page}<small data-response>{label} · {page + 1} / {last + 1}</small>{/key}
      <button type="button" aria-label={`Next ${label} page`} aria-disabled={page === last} onclick={() => page < last && turn(page + 1)}>→</button>
    </div>
  {/if}
{/snippet}

<svelte:document onkeydown={escape} />

<section class:restored bind:this={sheet} inert={!!passport} class:dense={stock.length > 14} class:packed={ledger.bought.length > 4} {@attach feedback("Budget", () => ({ balance, wanted, recipient, city }))}>
  <div class="catalog">
    <PaperSheet {palette} tilt={-1.3} stock="manila" elevated seed={6}>
      <div class="sheet">
        <header><h1>Upgrades</h1><span>Cost</span></header>
        <nav aria-label="Available upgrades">
          {#each stock as item (item.name)}
            <button type="button" data-ping={`upgrade:${item.id}`} data-motion={actor("slot", "upgrade/" + item.name)}
              aria-pressed={selected?.name === item.name} class:unavailable={!item.count || (view.viewerSeat && !item.orders.length)}
              onclick={event => choose(item, !event.detail)}>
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
        <div class="sheet place" class:many={placing && selected && selected.cities.length > 38}
          data-ping-fallback={selected ? `upgrade:${selected.id}` : undefined} data-ping-no-feedback>
          {#if !selected}
            <h2>{view.viewerSeat ? "No upgrades available" : "Shared budget"}</h2>
            <p>{view.viewerSeat ? "Finish upgrades to continue." : "Inspect the upgrades while the seated players decide."}</p>
          {:else if placing && !asset && selected.orders.length && selected.cities.length}
            {@render cities(selected)}
          {:else}
            <div class="product" data-ping={`upgrade-detail:${selected.id}`}>
              {#if asset?.category === "contact"}
                <img alt="" src={contactPhoto(asset.id)} {@attach watchPrint(failures, () => asset.name)} />
              {:else if !asset}
                <span class="symbol"><InlineSymbol id={selected.id === "permanent-safehouse" ? "safehouse" : "surveillance"} /></span>
              {/if}
              <div><h2>{selected.name}</h2><p><RulesCopy help text={selected.text} /></p></div>
            </div>
            {#if failures.local}{@render printNotice(failures, '.catalog nav [aria-pressed="true"]')}{/if}
            {#if placed}
              <div data-present class="placed" role="status">
                <h3>Placed</h3>
                <strong>{destinationLabel(view, placed)}</strong>
                {#if placed.t === "counter-surveillance"}
                  <span>Surveillance remaining · {view.game!.cities[placed.city].surveillance}</span>
                {/if}
                {#if view.viewerSeat}
                  <p>{available ? "Choose another upgrade or finish." : "Finish upgrades or refund a purchase."}</p>
                  {#if selected.orders.length}
                    <button type="button" class="another" onclick={event => choose(selected, !event.detail, true)}>Preview another →</button>
                  {/if}
                {/if}
              </div>
            {:else if selected.orders.length}
              {#if recipients.length}
                <h3>Choose a passport</h3>
                <div class="recipients" data-present>
                  {#each recipientPages.slice(aliasPage * aliasSize, (aliasPage + 1) * aliasSize) as { target, alias, holder, cover, assets, free } (key(target))}
                    <button type="button" data-ping={`upgrade-recipient:${target.passport}:${target.affiliation}`} data-motion={actor("slot", target.passport + "-" + target.affiliation)}
                      onclick={event => {
                      campaign?.prepare(true);
                      recipientOpener = event.currentTarget;
                      wanted = selected.name;
                      recipient = key(target);
                      confirm = false;
                    }} class:white={target.passport === "white"} style:--seat={palette.seat[target.passport].color}>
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
                {@render pages("Passports", aliasPage, Math.ceil(recipients.length / aliasSize) - 1, page => aliasPage = page)}
              {:else}
                {@render locate(selected)}
                {@render place(selected)}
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
    <PaperSheet {palette} tilt={1.5} stock="manila" seed={18} elevated>
      <div class="sheet">
        <header>
          <h2 tabindex="-1" data-vote-return><RuleTerm topic="budget" text="Upgrade points" /></h2>
          <b>{ledger.budget}</b>
        </header>
        {#if award}<small>Includes {award} from the briefcase</small>{/if}
        <RuleLinks topics={["assets", "permanent", "counter"]} />
        <div class="bought" aria-live="polite" data-motion-hidden={restoring ? "" : undefined}>
          {#each entries as item (item.motion)}
            {#if Math.floor(item.index / pageSize) !== receiptPage}
              <span hidden data-motion={item.motion}></span>
            {:else}
              <div class="entry" data-ping={`receipt:${item.index}`} data-motion={item.motion}
                data-origin={actor("slot", "upgrade/" + item.name)} data-preview-origin={actor("slot", "placement/" + item.name)}>
                {#if item.purchase.t === "asset"}
                  <button class="revisit" type="button" aria-label={"Open passport · " + item.destination + " · " + item.name}
                    onclick={() => { campaign?.prepare(true); receiptIndex = item.index; confirm = false; }}>
                    {item.name}<small>{item.destination} →</small>
                  </button>
                {:else}
                  <p>{item.name}<small>{item.destination}</small></p>
                {/if}
                <b>{item.cost ? `−${item.cost}` : "Free"}</b>
                {#if item.refund}
                  <button type="button" aria-label={`Refund ${item.name} · ${item.destination} · ${item.cost}`} onclick={() => item.refund && refund(item.refund)}>Refund</button>
                {/if}
              </div>
            {/if}
          {/each}
        </div>
        {@render pages("Receipt", receiptPage, lastPage, page => { campaign?.prepare(true); receiptPage = page; })}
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
            <div class:buttons={confirm} data-preview={confirm ? "" : undefined}>
              {#if confirm}
                <button type="button" data-vote onclick={() => review(false)}>Cancel</button>
              {/if}
              <TableVote {session} type="FINISH_UPKEEP" ping="budget:finish" variant="finish" step={!confirm}
                label={approvals ? "Vote to finish →" : "Finish upgrades →"} voted="Voted to finish"
                disabled={!canFinish} onclick={submitFinish} />
            </div>
          {/if}
        {/if}
      </div>
    </PaperSheet>
  </div>
</section>

{#if passport}
  <div class="update" bind:this={update} class:group={!!approvals} data-vote-return tabindex="-1" role="group"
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

{#snippet surveillance(id: CityId, remove = false)}
  {@const count = view.game!.cities[id].surveillance}
  {#if count}
    <span class="count"><InlineSymbol id="surveillance" /> {remove ? `${count} → ${count - 1}` : count} surveillance</span>
  {/if}
{/snippet}

{#snippet locate(item: Article)}
  <button class="locate" type="button" data-passport-action onclick={() => { wanted = item.name; showCities(true); }}>
    {#if city}
      <span><InlineSymbol id={pack.cityById[city].affiliation} labeled /> {pack.cityById[city].name}</span>
      {@render surveillance(city, item.id === "counter-surveillance")}
      <span class="change">Change</span>
    {:else}Choose a city <span>→</span>{/if}
  </button>
{/snippet}

{#snippet place(item: Article)}
  <button class="commit" type="button" data-passport-action disabled={!candidate}
    onkeydown={event => { if (event.repeat && event.key === "Enter") event.preventDefault(); }}
    onclick={event => candidate && event.detail < 2 && buy(candidate)}>Place · {item.cost}</button>
{/snippet}

<style>
  section { display: flex; align-items: center; justify-content: center; gap: var(--space-5); font-variant-numeric: tabular-nums; }
  section[inert] { visibility: hidden; }
  .update { position: absolute; inset: 2.6rem 0 0; display: grid; place-items: center; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .update.group { bottom: 6.25rem; }
  .update:focus-visible { outline-offset: -2px; }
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
  .catalog { width: 19rem; }
  .order { width: 35rem; }
  .receipt { width: 20rem; }
  .sheet { display: grid; gap: var(--space-3); padding: var(--space-5); }
  .place, .receipt .sheet { display: flex; flex-direction: column; }
  .receipt h2 { font-size: var(--font-size-sheet-title); }
  .receipt .sheet { min-height: 23rem; }
  .bought { flex: 1 1 auto; }
  .pages { display: flex; justify-content: space-between; align-items: center; }
  .pages button { padding: var(--space-1) var(--space-3); }
  .pages button[aria-disabled="true"] { opacity: 0.5; cursor: default; }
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
  .place { --city-width: 13rem; }
  .city-picker .place { --city-width: 15rem; }
  .order .sheet { gap: var(--space-4); }
  /* Leave the last row clear of the shared vote strip. */
  .place.many { --city-width: 10rem; padding-inline: var(--space-2); }
  .many :global(button[aria-pressed]) {
    display: grid;
    grid-template-columns: auto auto 1fr auto;
    column-gap: var(--space-1);
    row-gap: 0;
    font-size: var(--font-size-label);
  }
  .many :global(button[aria-pressed] > svg) { grid-row: 1 / span 2; height: 100%; }
  .many :global(button[aria-pressed="true"])::after { grid-column: 4; grid-row: 1 / span 2; }
  .many .count { grid-area: 2 / 2 / 3 / 4; margin-left: 0; }
  .count { margin-left: auto; white-space: nowrap; font-family: var(--font-display); font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .product { justify-content: flex-start; gap: var(--space-5); }
  .product h2 { margin-bottom: var(--space-2); }
  .product p { font-size: var(--font-size-card-title); }
  img { width: 6.5rem; height: 7rem; object-fit: cover; padding: var(--space-1); background: var(--surface-sticker); box-shadow: var(--shadow-slip); rotate: -3deg; }
  .symbol { font-size: var(--font-size-poster); }
  .place:has(.recipients) { gap: var(--space-2); padding-block: var(--space-3); }
  .place:has(.recipients) h3 { padding-top: var(--space-1); }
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
  .entry small { display: block; margin-top: var(--space-1); }
  .locate { font-family: var(--font-typewriter); font-weight: 700; background: var(--surface-sticker); border-bottom: thin solid currentColor; padding: var(--space-3); }
  .back { padding: var(--space-2); }
  .commit { padding: var(--space-3) var(--space-5); font-size: var(--font-size-card-title); color: var(--ink-primary); background: var(--surface-desk); }
  .commit:enabled:hover { background: var(--ink-stamp-neutral); }
  .order .commit { align-self: flex-end; }
  .placed { display: grid; gap: var(--space-2); }
  .placed strong { font-size: var(--font-size-sheet-title); }
  .another { justify-self: start; padding: var(--space-2) 0; font-weight: 700; }
  nav button:focus-visible, .recipients button:focus-visible, .entry button:focus-visible { outline-offset: -2px; }
  .reason { font-family: var(--font-typewriter); }
  .entry { padding: var(--space-2) 0; border-bottom: thin solid var(--border-paper); }
  .entry p { margin-right: auto; }
  .entry p, .placed strong { overflow-wrap: anywhere; }
  .entry button { font-size: var(--font-size-label); padding: var(--space-1); text-decoration: underline; }
  .entry .revisit { margin-right: auto; min-width: 0; font-size: inherit; text-decoration: none; text-align: left; overflow-wrap: anywhere; }
  .entry .revisit small { text-decoration: underline; text-underline-offset: 0.15em; }
  .entry b, nav small { white-space: nowrap; }
  .briefcase { display: flex; gap: var(--space-1); }
  .briefcase:empty { display: none; }
  @keyframes arrive { from { opacity: 0; transform: translateY(2rem) rotate(-3deg); } }
</style>
