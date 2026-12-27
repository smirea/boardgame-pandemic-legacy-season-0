<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { CloseButton } from "@stefan.inc/boardgame-engine/svelte";
  import { AFFILIATIONS, type Affiliation } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { temporaryCard } from "#lib/cards/catalog.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { PassportDeskProps } from "#lib/game/surfaces.ts";
  import { actor, liveMotion, watchLayout } from "#lib/motion/layout.svelte.ts";
  import { leatherTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import PassportBook from "./PassportBook.svelte";
  import { fitLine, papers } from "./prints.ts";

  let { view, color, palette, initial, onclose, onfit, scratch }: PassportDeskProps = $props();
  const temporaryRule = $props.id();
  let temporaryPinned = $state(false);
  function dismissTemporary() {
    temporaryPinned = false;
  }
  const passport = $derived(view.campaign.passports[color]);
  const issued = $derived(AFFILIATIONS.filter((a) => passport.aliases[a].created));
  const seat = $derived(seatForPassport(view, color));
  const player = $derived(seat && view.game?.players[seat]);
  let desk = $state<HTMLElement>();
  const campaign = liveMotion();
  const task = $derived(scratch && color + "-" + scratch.affiliation + "-" + scratch.index);
  let completed = $state<string>();
  const pending = $derived(scratch && !scratch.revealed && (task !== completed || passport.aliases[scratch.affiliation].coverScratched <= scratch.index));
  const aliases = $derived.by(() => {
    if (!scratch) return passport.aliases;
    const { affiliation, index } = scratch;
    const target = passport.aliases[affiliation];
    if (!target.created || !Number.isInteger(index) || index < 0 || index >= target.coverTrackLength || index > target.coverScratched) {
      throw new Error("Passport scratch must land on the next mark of an issued booklet");
    }
    // A command may already have resolved several losses. The conductor presents one mark at a time.
    const coverScratched = pending ? index : index + 1;
    const revealedCoverTrack = target.revealedCoverTrack.slice(0, coverScratched);
    const burned = target.burned && revealedCoverTrack.includes("burned");
    return { ...passport.aliases, [affiliation]: { ...target, coverScratched, revealedCoverTrack, burned } };
  });
  const showStatus = $derived(!scratch || aliases[scratch.affiliation].burned);
  const active = $derived(showStatus && player?.passport === color && player.activeAlias && !aliases[player.activeAlias].burned
    ? player.activeAlias : undefined);
  let chosen = $state<{ color: typeof color; affiliation: Affiliation | null }>();
  $effect.pre(() => {
    if (!scratch && !initial && chosen?.color !== color && player?.activeAlias) {
      chosen = { color, affiliation: player.activeAlias };
    }
  });
  const selected = $derived.by(() => {
    if (scratch && pending) return scratch.affiliation;
    if (chosen?.color === color && (!chosen.affiliation || issued.includes(chosen.affiliation))) return chosen.affiliation;
    return [initial, player?.activeAlias, ...issued].find((a) => a && issued.includes(a));
  });

  const restored = () => !onclose && !!campaign && !campaign.moving();
  const prepare = watchLayout(() => desk, () => [color, selected, task], { frame: campaign?.frame, quiet: restored });
  const fit = $derived(selected && !scratch && !aliases[selected].burned ? onfit : undefined);
  $effect.pre(() => {
    if (!fit && !scratch && desk?.querySelector("[data-change-outfit]:focus")) focusAfterFit();
  });
  $effect(() => { if (!task) completed = undefined; });
  export function focusAfterFit() {
    if (!desk) return;
    const target = (fit && desk.querySelector<HTMLElement>("[data-change-outfit]")) ??
      desk.querySelector<HTMLElement>('.closed[aria-pressed="true"]') ??
      desk.querySelector<HTMLElement>(".bge-close");
    target?.focus({ preventScroll: true });
  }
  function reveal() {
    if (!scratch?.onreveal || scratch.submitted) return;
    completed = task;
    chosen = { color, affiliation: scratch.affiliation };
    scratch.onreveal();
  }
  function choose(affiliation: Affiliation) {
    if (pending || scratch?.revealed) return;
    prepare(true);
    chosen = { color, affiliation: selected === affiliation ? null : affiliation };
  }
</script>

<section data-choreography class={{ restored: restored() }} bind:this={desk} aria-label="Passports" style:--seat={'var(--seat-' + color + ')'}
  {@attach feedback("PassportDesk", () => ({ color, affiliation: selected }))}>
  {#if onclose}<CloseButton label="Close" onclick={onclose} style="position: absolute; z-index: 1; top: var(--space-3); right: var(--space-4);" />{/if}
  <aside>
    {#if showStatus && player?.tempAlias}
      {const job = $derived(temporaryCard(player.tempAlias))}
      <InspectSlip {palette} headline={job.name} stamp="Temporary alias" compact retainOnActivation
        pinned={temporaryPinned} ondismiss={dismissTemporary}>
        {#snippet trigger()}
          <button type="button" class="temporary" data-ping={`temp-alias:${player.tempAlias}`} aria-describedby={temporaryRule} aria-pressed={temporaryPinned}
            onclick={() => temporaryPinned = !temporaryPinned} onfocusout={dismissTemporary}>
            Temporary alias
            <strong>{job.name}</strong>
            <span hidden id={temporaryRule}>{job.label} · {job.ability} {job.cover}</span>
          </button>
        {/snippet}
        <InlineSymbol id={job.affiliation} /> <strong>{job.label}</strong> · <RulesCopy text={job.ability} />
        <p>{job.cover}</p>
      </InspectSlip>
    {:else if showStatus && player?.needsTempAlias}
      <div class="temporary">Temporary alias due at turn start.</div>
    {/if}
    <div class="stack">
      {#each issued as affiliation, i (affiliation)}
        {const alias = $derived(aliases[affiliation])}
        <button type="button" class="closed" data-ping={`passport:${color}:${affiliation}`} data-home={actor("book", color + affiliation)} aria-pressed={affiliation === selected}
          disabled={!!pending || scratch?.revealed}
          style:--delay={i * 125 + "ms"}
          style:background-image={'url("' + leatherTextureUrl(palette, affiliation) + '")'}
          onclick={() => choose(affiliation)}>
          {#if affiliation === selected}<Beacon shape="box" preset="selected" />{/if}
          <span class="heading"><InlineSymbol id={affiliation} /> {affiliation}</span>
          <span class="surname"><strong {@attach fitLine}>{alias.name}</strong></span>
          <span class="type">{papers[affiliation].heading} <br />Passport</span>
          {#if alias.burned}
            <em>Burned</em>
          {:else if active === affiliation}
            <em>Active</em>
          {/if}
        </button>
      {/each}
    </div>
  </aside>
  <div class="place">
    {#if selected}
      {#key color + selected}
        <div class="open" data-ping-fallback={`passport:${color}:${selected}`} data-ping-no-feedback data-motion={actor("book", color + selected)}>
          <PassportBook {palette} {color} wardrobe={view.campaign.wardrobe} alias={aliases[selected]}
            infections={passport.chronicInfections}
            used={showStatus && player?.passport === color && view.game?.active === player.seat ? player.usedThisTurn : []}
            onfit={fit}
            scratch={scratch && (pending || scratch.revealed) ? { ...scratch, onreveal: scratch.onreveal && reveal } : undefined} />
        </div>
      {/key}
    {:else}
      <p class="empty" data-preview>
        {#if issued.length}
          Open a passport from the stack to inspect it.
          {#if view.phase === "setup.threat" || view.phase === "setup.events" || view.phase === "setup.legacy"}
            <br />Choose your starting identity after the deal.
          {:else}
            <br />Browsing leaves your identity unchanged.
          {/if}
        {:else}
          No passport issued
        {/if}
      </p>
    {/if}
  </div>
</section>

<style>
  section {
    position: relative;
    overflow: clip;
    display: grid;
    height: 100%;
    width: 100%;
    container-type: size;
    grid-template-columns: 16% minmax(0, 1fr);
    align-items: center;
    font-family: var(--font-print);
    font-weight: 600;
    background: var(--surface-coffee) url("./art/desk.webp") center / cover;
  }
  aside, .stack { display: flex; flex-direction: column; align-items: center; }
  aside { gap: var(--space-5); }
  .stack { width: 100%; }
  button { cursor: pointer; }
  .closed {
    position: relative;
    display: grid;
    justify-items: center;
    align-content: start;
    width: 77%;
    height: min(15rem, 28cqh);
    border-radius: 0.42rem 1rem 1rem 0.42rem;
    padding: var(--space-4) var(--space-3);
    color: var(--ink-passport-foil);
    border-left: 0.29rem solid var(--border-paper);
    outline: 1px solid;
    outline-offset: -0.5rem;
    box-shadow: inset 0 0 0.75rem var(--surface-coffee), 0.15rem 0.2rem var(--surface-manila-deep),
      0.21rem 0.36rem var(--surface-coffee), var(--shadow-lifted);
    rotate: -6deg;
    animation: land var(--duration-deliberate) var(--ease-mechanical) var(--delay) backwards;
    transition: translate var(--duration-fast);
    position: relative;
  }
  .closed::before { content: ""; position: absolute; left: 0.72rem; top: 0; width: 0.94rem; height: 9%; background: var(--seat); }
  .closed:nth-child(even) { rotate: 4deg; }
  .closed + .closed { margin-top: calc(-1 * var(--space-20)); }
  .closed[aria-pressed="true"] { translate: 7% 0; }
  .closed:enabled:hover { translate: 10% -2%; }
  .closed:disabled { cursor: default; }
  .heading {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--font-size-card-title);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .surname {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    width: 100%;
    color: var(--surface-manila);
    font-size: var(--font-size-sheet-title);
  }
  strong { width: max-content; white-space: nowrap; }
  .type { font-size: var(--font-size-body); text-transform: uppercase; line-height: 1; margin-top: var(--space-3); }
  em { color: var(--surface-manila); font-size: var(--font-size-body); }
  .empty {
    font-size: var(--font-size-sheet-title);
    line-height: 1.4;
    color: var(--surface-manila);
    text-align: center;
    text-shadow: 0 1px var(--surface-coffee);
  }
  .temporary {
    background: var(--surface-manila) url("../game/art/grain.svg");
    padding: var(--space-2) var(--space-4);
    color: var(--surface-coffee);
    font-size: var(--font-size-sheet-title);
    box-shadow: var(--shadow-slip);
    text-align: center;
  }
  .temporary { rotate: -3deg; width: 84%; font-size: var(--font-size-card-title); line-height: 1.12; }
  aside :global(.inspect-anchor) { width: 100%; justify-content: center; }
  button.temporary { position: relative; cursor: help; }
  p { margin-top: var(--space-2); }
  .temporary strong { display: block; width: auto; white-space: normal; }
  .place { display: grid; place-items: center; height: 100%; }
  .open {
    width: min(83cqw, 146cqh);
    height: min(56cqw, 98cqh);
  }
  @container (width < 84rem) or (height < 49rem) {
    aside { gap: var(--space-2); padding-top: var(--space-10); }
    .closed { width: 84%; padding: var(--space-3) var(--space-2); grid-template-columns: minmax(0, 1fr); }
    .heading, .type, em { font-size: var(--font-size-label); letter-spacing: normal; }
    .surname { font-size: var(--font-size-body); }
    .closed + .closed { margin-top: calc(-1 * var(--space-16)); }
    .open { height: min(63cqw, 98cqh); }
  }
  @keyframes land { from { transform: translateY(-36%) scale(1.14); opacity: 0; } }
  .restored .closed { animation: none; }
  .restored :global([data-response]) { transition: none; }
  @media (prefers-reduced-motion: reduce) { .closed { animation-delay: 0ms; } }
</style>
