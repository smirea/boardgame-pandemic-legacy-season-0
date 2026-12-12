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
    type AliasView,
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
  import PassportBook from "./PassportBook.svelte";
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
  let editor = $state<HTMLDialogElement>();
  let preview = $state<HTMLDialogElement>();
  let inspecting = $state(false);
  let refused = $state<{ key: string; reason: string }>();
  const here = $derived({ color: seat, affiliation });
  const proof = $derived<AliasView>({
    affiliation, name, occupation, created: !!signed[seat], specialization: null,
    assets: [], liabilities: [], coverScratched: 0, burned: false, revealedCoverTrack: [],
    coverTrackLength: view?.campaign.passports[seat].aliases[affiliation].coverTrackLength
      ?? pack.passportTracks[`${seat}-${affiliation}`].length,
  });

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
      if (reason) {
        refused = { key, reason };
        return;
      }
      soundscape.playFoley("stamp-thump");
      if (!solo) return;
    } else if (!live) {
      sampleSignatures[affiliation][seat] = { name: name.trim(), occupation };
      wardrobe.operatives[seat].fixed = true;
    }
    if (next) focus = next;
  }
</script>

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

<main {@attach feedback("CharacterBuilder", () => ({ seat, affiliation }))}>
  {#key key}
    <FittingRoom
      {palette}
      {wardrobe}
      {viewer}
      book={here}
      forging
      workbench={!!workbench}
      disabled={!canEdit}
      {view}
      sampleWearer={({ color, affiliation: aff }) => sampleSignatures[aff][color]?.name ?? wardrobe.operatives[color].person}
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
        {#if !workbench && (canEdit || signed[seat])}
          <button type="button" onclick={() => { inspecting = true; preview?.showModal(); }}>Passport</button>
        {/if}
        {#if workbench}
          <a href="/character-builder">Character builder →</a>
        {:else if canEdit}
          <button type="button" onclick={() => { refused = undefined; editor?.showModal(); }}>Edit identity</button>
          <button class="authorize" type="button" onclick={sign} disabled={!name.trim() || taken.includes(occupation)}>Sign alias</button>
        {:else}
          <strong>{signed[seat] ? "Signed" : "Awaiting signature"}</strong>
        {/if}
        {#if canEdit && (taken.includes(occupation) || refused?.key === key)}
          <span class="reason" role="alert">{taken.includes(occupation) ? "Occupation taken · Edit identity" : refused?.reason}</span>
        {/if}
      {/snippet}
    </FittingRoom>
    <dialog class="preview" bind:this={preview} aria-label="Passport preview" onclose={() => inspecting = false}>
      {#if inspecting}
        <div class="proof">
          <PassportBook {palette} {wardrobe} color={seat} alias={proof} draft={!signed[seat]}
            infections={view?.campaign.passports[seat].chronicInfections} />
        </div>
        <button type="button" onclick={() => preview?.close()}>← Back to wardrobe</button>
      {/if}
    </dialog>
    {#if !workbench && canEdit}
      <dialog bind:this={editor} aria-label="Edit identity">
        <form method="dialog">
          <label>Alias
            <input
              type="text" autocomplete="off" required maxlength="36" value={name}
              oninput={(e) => (drafts[key] = { name: e.currentTarget.value, occupation })}
            />
          </label>
          {@render choices()}
          <p>{pack.occupationById[occupation].text}</p>
          <button class="authorize" type="submit" disabled={!name.trim() || taken.includes(occupation)}>Done</button>
        </form>
      </dialog>
    {/if}
  {/key}
</main>

<style>
  main { width: 100%; height: 100%; min-height: 0; }
  dialog {
    margin: auto;
    width: min(40rem, 92%);
    padding: var(--space-6);
    background: var(--surface-manila);
    color: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
  }
  dialog::backdrop { background: var(--signal-attention-halo); }
  .preview {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    padding: 0;
    background: var(--surface-coffee) url("./art/desk.webp") center / cover;
    overflow: hidden;
  }
  .preview[open] { display: grid; place-items: center; }
  .proof { width: min(96vw, 144vh); height: min(65vw, 98vh); }
  .preview button { position: absolute; bottom: 1rem; left: 2rem; }
  form, label { display: grid; gap: var(--space-4); }
  label { gap: var(--space-1); }
  input {
    font-size: var(--font-size-overlay-title);
    padding: var(--space-2);
    background: var(--surface-map-margin);
    border: 1px solid var(--border-paper);
  }
  form p { min-height: 3rem; }
  .occupations {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }
  button, a {
    background: var(--surface-manila) var(--paper, none);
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
  small { font-size: var(--font-size-body); text-transform: none; }
  .role { display: flex; gap: var(--space-2); }
  .reason {
    position: absolute;
    bottom: 100%;
    padding: var(--space-2);
    background: var(--surface-manila);
    color: var(--ink-stamp-soviet);
  }
  @container room (height < 49rem) {
    .sample-heading { font-size: var(--font-size-overlay-title); }
  }
</style>
