<script lang="ts">
  import {
    type Wardrobe,
    AFFILIATIONS,
    PASSPORT_COLORS,
    applyFitting,
    createWardrobe,
    defaultAliasEntries,
    markSeen,
    pack,
    type Affiliation,
    type Decision,
    type OccupationId,
    type PassportColor,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import FittingRoom from "./FittingRoom.svelte";
  import PassportBooklet from "./PassportBooklet.svelte";
  import { fitLine } from "./prints.ts";

  export type ForgeMilestone = "january-allied" | "april-neutral" | "august-soviet";
  type Signing = Extract<Decision, { t: "create-aliases" }>;
  type LiveForgeProps = {
    session: SessionView;
    decision: Signing;
    seats: readonly PassportColor[];
    onstepaside: () => void;
  };
  let {
    palette,
    live,
    milestone = "january-allied",
    coordination = "four-seat",
    workbench,
  }: {
    palette: Palette;
    live?: LiveForgeProps;
    milestone?: ForgeMilestone;
    coordination?: "solo" | "four-seat";
    workbench?: Wardrobe;
  } = $props();
  const sample = $state(createWardrobe());
  let sampleAff = $state<Affiliation>("allied");
  const affiliation = $derived(
    live?.decision.affiliation ?? (workbench ? sampleAff : (milestone.split("-")[1] as Affiliation)),
  );
  const session = $derived(live?.session);
  const view = $derived(session?.view);
  const seats = $derived(
    live?.seats ?? (coordination === "solo" ? (["green", "black"] as const) : PASSPORT_COLORS),
  );
  const wardrobe = $derived(view?.campaign.wardrobe ?? workbench ?? sample);
  const sampleSignatures = $state<Record<Affiliation, NonNullable<Signing["signed"]>>>({
    allied: {},
    neutral: {},
    soviet: {},
  });
  const signed = $derived(live ? (live.decision.signed ?? {}) : sampleSignatures[affiliation]);
  const drafts = $state<Record<string, { name: string; occupation?: OccupationId }>>({});
  let focus = $state<PassportColor>();
  const mine = $derived(view?.campaign.seating.find((s) => s.seat === view?.viewerSeat)?.passport);
  const seat = $derived(focus && seats.some((s) => s === focus) ? focus : (mine ?? seats[0]!));
  const player = $derived(view?.table.seats.find((s) => s.seat === seatForPassport(view, seat))?.player);
  const canEdit = $derived(!signed[seat] && (!live || (!!player && session?.localPlayers.includes(player))));
  const key = $derived(seat + "-" + affiliation);
  const preset = $derived(defaultAliasEntries(affiliation, signed)[seat]);
  const name = $derived(signed[seat]?.name ?? drafts[key]?.name ?? preset.name);
  const occupations = $derived(pack.occupations.filter((o) => o.affiliation === affiliation));
  const taken = $derived(Object.values(signed).map((s) => s.occupation));
  const occupation = $derived(signed[seat]?.occupation ?? drafts[key]?.occupation ?? preset.occupation);
  const viewer = $derived(session?.mode === "solo" ? session.localPlayers[0]! : (session?.player ?? "bench"));
  const scratches = $state<Record<string, number>>({});
  let opened = $state(false);
  const here = $derived({ color: seat, affiliation });

  function sign() {
    if (!canEdit) return;
    // The final signature closes the decision synchronously.
    const next = seats.find((s) => s !== seat && !signed[s]);
    if (live && player) {
      const solo = live.session.mode === "solo";
      const reason = live.session.send({
        type: "SIGN_PASSPORT",
        player,
        color: seat,
        affiliation,
        name,
        occupation,
      });
      if (reason) return;
      soundscape.playFoley("stamp-thump");
      if (!solo) return;
    } else if (!live) {
      sampleSignatures[affiliation][seat] = { name, occupation };
      wardrobe.operatives[seat].fixed = true;
    }
    if (next) { focus = next; opened = false; }
  }
</script>

{#snippet controls()}
  {#if workbench}
    <strong class="status">Preview only</strong>
  {:else if signed[seat]}
    <strong class="status">Signed · Waiting for the table</strong>
  {:else if canEdit}
    <button type="button" class="authorize" onclick={sign} disabled={!name.trim() || taken.includes(occupation)}>
      Sign &amp; seal passport
    </button>
  {:else}<strong class="status">Awaiting signature</strong>{/if}
  {#if live}<button type="button" onclick={live.onstepaside}>Inspect board</button>{/if}
{/snippet}

{#snippet choices()}
  <section class="occupations" aria-label="Occupation">
    {#each occupations as job (job.id)}
      <button
        type="button"
        aria-pressed={job.id === occupation}
        disabled={!canEdit || taken.includes(job.id)}
        onclick={() => (drafts[key] = { name, occupation: job.id })}
      >
        {job.name}
        {#if taken.includes(job.id) && signed[seat]?.occupation !== job.id}<em>Taken</em>{/if}
      </button>
    {/each}
  </section>
{/snippet}

<main
  class:live={!!live || !!workbench}
  {@attach feedback("PassportForge", () => ({ seat, affiliation }))}
>
  {#key key}
    {#if opened}
      <PassportBooklet
        {palette}
        {seat}
        activeAffiliation={affiliation}
        bind:coverScratched={scratches[key]}
        draft={{
          wardrobe, name, occupation, choices, controls,
          authorized: !!signed[seat] || !!workbench,
          onname: canEdit ? (value) => (drafts[key] = { ...drafts[key], name: value }) : undefined,
          onreturn: () => (opened = false),
          scratchable: !!workbench,
        }}
      />
    {:else}
      <FittingRoom
        {palette}
        {wardrobe}
        {viewer}
        book={here}
        forging
        workbench={!!workbench}
        disabled={!canEdit}
        wearerName={({ color, affiliation: aff }) => aff === affiliation
          ? signed[color]?.name ?? view?.table.seats.find((s) => s.seat === seatForPassport(view, color))?.name
          : view?.campaign.passports[color].aliases[aff].name}
        onfit={(f) => {
          if (live && player) live.session.send({ type: "FIT", player, ...f });
          else if (!live) applyFitting(wardrobe, f, "forge");
        }}
        onseen={(items) => {
          if (live) live.session.send({ type: "SEEN_GEAR", items, player: viewer });
          else markSeen(wardrobe, viewer, items);
        }}
      >
        {#snippet header()}
          {#if workbench}
            <a href="/debug" aria-label="Back to workbenches">←</a>
            {#each PASSPORT_COLORS as color (color)}
              <button type="button" class="seat" aria-label={`Select ${color} operative`} aria-pressed={seat === color} onclick={() => (focus = color)}>
                <i style:background={`var(--seat-${color})`}></i>
              </button>
            {/each}
            {#each AFFILIATIONS as aff (aff)}
              <button type="button" aria-pressed={aff === affiliation} onclick={() => (sampleAff = aff)}>
                <InlineSymbol id={aff} /> {aff}
              </button>
            {/each}
          {:else}
            {#each seats as color (color)}
              {@const owner = view?.table.seats.find((s) => s.seat === seatForPassport(view, color))}
              <button type="button" class="operative" aria-pressed={seat === color} onclick={() => (focus = color)}>
                <i style:background={`var(--seat-${color})`}></i>
                <span class="label"><span {@attach fitLine}>{owner?.name ?? agentRoster[color].aliases[affiliation].surname}</span></span>
                {signed[color] ? "✓" : ""}
              </button>
            {/each}
            {#if live}<button type="button" onclick={live.onstepaside}>Inspect board</button>{/if}
          {/if}
        {/snippet}
        {#snippet identity()}
          {#if workbench}
            <div class="sample-heading">{wardrobe.operatives[seat].person} · {seat} {affiliation}</div>
            <span>Starting pieces · ★ Earned ·
              <svg width="12" height="14" viewBox="0 0 16 18" aria-hidden="true" style="display:inline">
                <path d="M4 9V6a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2" fill="none" />
                <rect x="1" y="8" width="14" height="9" rx="2" fill="currentColor" />
              </svg>
              Locked awards</span>
            <small>Try any piece here. Changes stay in this preview.</small>
          {:else}
            <span class="label name"><span {@attach fitLine}>{name || "Enter alias"}</span></span>
            <span class="role"><InlineSymbol id={affiliation} /> {pack.occupationById[occupation].name}</span>
          {/if}
        {/snippet}
        {#snippet caption()}
          <button
            type="button"
            class="authorize"
            onclick={() => {
              scratches[key] ??= 0;
              opened = true;
            }}
          >Open passport</button>
          {#if !workbench && canEdit}<span class="hint">Edit alias, choose occupation &amp; sign</span>
          {:else if !workbench}<strong>{signed[seat] ? "Signed" : "Awaiting signature"}</strong>{/if}
        {/snippet}
      </FittingRoom>
    {/if}
  {/key}
</main>

<style>
  main { width: 100%; height: 100%; min-height: 0; }
  main.live { width: 100vw; height: 100dvh; flex: none; }
  .occupations {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
    rotate: 1deg;
  }
  button, a, .status {
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    color: var(--surface-coffee);
    padding: var(--space-1-5) var(--space-3);
    font-size: var(--font-size-card-title);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    line-height: 1.06;
    box-shadow: var(--shadow-document);
    text-transform: capitalize;
    justify-content: center;
    border-radius: 0.2rem;
  }
  .operative { min-width: 0; }
  .seat { padding-inline: var(--space-2); }
  .label {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
  }
  .label span { width: max-content; white-space: nowrap; }
  i { width: 1.15rem; flex: none; aspect-ratio: 1; border: 1px solid var(--border-paper); border-radius: 50%; }
  button:enabled { cursor: pointer; }
  button:disabled { opacity: 0.68; }
  .occupations button {
    padding: var(--space-3);
    font-size: var(--font-size-sheet-title);
    outline: 1px solid var(--surface-ashtray);
    outline-offset: -0.23rem;
  }
  .authorize {
    background: var(--ink-stamp-soviet);
    color: var(--surface-sticker);
    text-transform: none;
    font-size: var(--font-size-sheet-title);
    white-space: nowrap;
  }
  button:hover:enabled, button[aria-pressed="true"] {
    background: var(--surface-passport-allied);
    color: var(--surface-sticker);
    outline: 1px solid var(--ink-passport-foil);
  }
  .name, .sample-heading {
    width: 100%;
    color: var(--surface-passport-allied);
    font-size: var(--font-size-display);
    font-style: italic;
  }
  .name { text-transform: none; }
  .hint { font-size: var(--font-size-body); font-style: italic; }
  small { font-size: var(--font-size-body); text-transform: none; }
  .role { display: flex; gap: var(--space-2); }
  @container room (height < 49rem) {
    .sample-heading { font-size: var(--font-size-overlay-title); }
  }
</style>
