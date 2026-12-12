<script lang="ts">
  import {
    type AliasView,
    type Wardrobe,
    type Booklet,
    AFFILIATIONS,
    PASSPORT_COLORS,
    applyFitting,
    createWardrobe,
    defaultAliasEntries,
    markSeen,
    pack,
    people,
    type Affiliation,
    type Decision,
    type OccupationId,
    type PassportColor,
  } from "@repo/game";
  import type { Snippet } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import PassportBook from "./PassportBook.svelte";
  import FittingRoom from "./FittingRoom.svelte";
  import { occupationPrint } from "./prints.ts";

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
    workbenchTools,
  }: {
    palette: Palette;
    live?: LiveForgeProps;
    milestone?: ForgeMilestone;
    coordination?: "solo" | "four-seat";
    workbench?: Wardrobe;
    workbenchTools?: Snippet<[Booklet]>;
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
  const drafts = $state<Record<string, { name: string; occupation: OccupationId }>>({});
  let focus = $state<PassportColor>();
  const mine = $derived(view?.campaign.seating.find((s) => s.seat === view?.viewerSeat)?.passport);
  const seat = $derived(focus && seats.some((s) => s === focus) ? focus : (mine ?? seats[0]!));
  function wearer(color: PassportColor) {
    return view?.table.seats.find((s) => s.seat === seatForPassport(view, color));
  }
  const player = $derived(wearer(seat)?.player);
  const key = $derived(seat + "-" + affiliation);
  let submitting = $state<{ key: string; revision: string; notice?: number }>();
  const canEdit = $derived(!signed[seat] && submitting?.key !== key &&
    (!live || (!!player && session?.localPlayers.includes(player))));
  const defaults = $derived(defaultAliasEntries(affiliation, signed));
  // Defaults redistribute unclaimed occupations after each signature. Only use them on first presentation.
  $effect.pre(() => {
    if (!workbench && canEdit) drafts[key] ??= defaults[seat];
  });
  const draft = $derived(signed[seat] ?? drafts[key] ?? defaults[seat]);
  const name = $derived(draft.name);
  const occupations = $derived(pack.occupations.filter((o) => o.affiliation === affiliation));
  const taken = $derived(new Map(Object.values(signed).map((s) => [s.occupation, s.name])));
  const occupation = $derived(draft.occupation);
  const conflict = $derived(canEdit && taken.has(occupation));
  const canSign = $derived(canEdit && !!name.trim() && !conflict);
  const viewer = $derived(session?.localPlayers[0] ?? session?.player ?? "bench");
  let editor = $state<HTMLDialogElement>();
  let jobButton = $state<HTMLButtonElement>();
  let preview = $state<HTMLDialogElement>();
  let inspecting = $state(false);
  let refused = $state<{ key: string; reason: string }>();
  const here = $derived({ color: seat, affiliation });
  const page = $derived(view?.campaign.passports[seat].aliases[affiliation]);
  const proof = $derived<AliasView>({
    affiliation, name, occupation, created: !!signed[seat],
    specialization: page ? page.specialization : milestone === "january-allied" ? null
      : pack.specializations.find((s) => s.affiliation === affiliation)?.id ?? null,
    assets: [], liabilities: [], coverScratched: 0, burned: false, revealedCoverTrack: [],
    coverTrackLength: page?.coverTrackLength
      ?? pack.passportTracks[`${seat}-${affiliation}`].length,
  });

  function chooseOccupation() {
    refused = undefined;
    if (preview?.open) preview.close();
    jobButton?.focus();
    editor?.showModal();
    const choice = editor?.querySelector<HTMLButtonElement>('.occupations button[aria-pressed="true"]:not([aria-disabled])')
      ?? editor?.querySelector<HTMLButtonElement>(".occupations button:not([aria-disabled])");
    choice?.focus();
  }

  function selectOccupation(id: OccupationId) {
    if (!canEdit || taken.has(id)) return;
    drafts[key] = { name, occupation: id };
    editor?.close();
  }

  function nextSigner() {
    return seats.find((s) => s !== seat && !signed[s] && (!live || live.session.localPlayers.includes(wearer(s)?.player ?? "")));
  }

  // On a guest, send only queues the command. A competing signature may reach the host first.
  $effect(() => {
    if (!submitting || !session) return;
    if (submitting.key === key && signed[seat]) {
      soundscape.playFoley("stamp-thump");
      focus = nextSigner() ?? seat;
    } else if (session.status === "connected" && session.revision === submitting.revision &&
      (!session.notice || session.notice.at === submitting.notice)) return;
    submitting = undefined;
  });

  function sign(event: MouseEvent) {
    if (!canSign || event.detail > 1) return;
    // The final signature closes the decision synchronously.
    const next = nextSigner();
    if (live && player) {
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
      if (live.session.mode === "join") {
        submitting = { key, revision: live.session.revision, notice: live.session.notice?.at };
        return;
      }
      soundscape.playFoley("stamp-thump");
    } else if (!live) {
      sampleSignatures[affiliation][seat] = { name: name.trim(), occupation };
      wardrobe.operatives[seat].fixed = true;
    }
    if (next) focus = next;
  }
</script>

<main {@attach feedback("CharacterBuilder", () => ({ seat, affiliation }))}
  onkeydown={(event) => {
    if (event.key !== "Escape") return;
    if (preview?.open && preview.querySelector('[data-top-layer="anchored"]')) {
      // Leave the key for InspectSlip's window listener, but cancel native dialog dismissal.
      event.preventDefault();
      return;
    }
    if (preview?.open || editor?.open || (event.target instanceof HTMLElement && event.target.matches('[aria-describedby="provenance"]'))) {
      event.stopPropagation();
    }
  }}>
  {#key key}
    <FittingRoom
      {palette}
      {wardrobe}
      {viewer}
      book={here}
      workbench={!!workbench}
      disabled={!canEdit}
      {view}
      sampleWearer={({ color, affiliation: aff }) => sampleSignatures[aff][color]?.name ?? (drafts[color + "-" + aff]?.name.trim() || defaultAliasEntries(aff)[color].name)}
      onfit={(f) => {
        if (live && player) live.session.send({ type: "FIT", player, ...f });
        else if (!live) applyFitting(wardrobe, f, workbench ? "preview" : "forge");
      }}
      onseen={(items) => {
        if (live) live.session.send({ type: "SEEN_GEAR", items, player: viewer });
        else markSeen(wardrobe, viewer, items);
      }}
    >
      {#snippet header()}
        <div class="seats" class:roster={!workbench} role="group" aria-label="Operatives">
          {#each seats as color (color)}
            {@const owner = wearer(color)}
            {@const alias = signed[color]?.name ?? drafts[color + "-" + affiliation]?.name}
            {@const label = owner?.name || alias || defaults[color].name}
            <button
              class="seat"
              type="button"
              aria-pressed={seat === color}
              aria-label={workbench ? `Select ${color} operative` : undefined}
              onclick={() => (focus = color)}
            >
              <i class:light={color === "white" || color === "pink"} style:background={`var(--seat-${color})`}>
                {#if signed[color]}<span aria-label="Signed">✓</span>{/if}
              </i>
              {#if !workbench}
                <span class="label" class:long={label.length > 15}>{label}</span>
              {/if}
            </button>
          {/each}
        </div>
        {#if workbench}
          <div class="affiliations" role="group" aria-label="Booklet">
            {#each AFFILIATIONS as aff (aff)}
              <button type="button" aria-pressed={aff === affiliation} onclick={() => (sampleAff = aff)}>
                <InlineSymbol id={aff} /> {aff}
              </button>
            {/each}
          </div>
        {:else}
          <button type="button" class="inspect" aria-haspopup="dialog" onclick={() => { inspecting = true; preview?.showModal(); }}>Passport</button>
          {#if live}
            <button type="button" class="inspect" onclick={live.onstepaside}>Inspect board</button>
          {/if}
        {/if}
      {/snippet}
      {#snippet identity()}
        {#if workbench}
          <div class="workbench">
            <strong>{people[wardrobe.operatives[seat].person].name}</strong>
            {@render workbenchTools?.(here)}
            <a href="/character-builder">Builder →</a>
          </div>
        {:else}
          <div class="identity">
            <label class="alias">
              <textarea
                onfocusin={() => (refused = undefined)}
                aria-label="Alias"
                rows="1"
                autocomplete="off"
                placeholder="Enter alias"
                maxlength="36"
                class:extended={name.length > 16}
                class:long={name.length > 26}
                required
                readonly={!canEdit}
                value={name}
                onfocus={(e) => e.currentTarget.select()}
                onkeydown={(e) => {
                  if (e.key !== "Enter" || e.isComposing) return;
                  e.preventDefault();
                  e.currentTarget.blur();
                }}
                oninput={(e) => (drafts[key] = { name: e.currentTarget.value.replace(/[\r\n]+/g, " "), occupation })}
              ></textarea>
              {#if canEdit}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <path d="m4 15-1 6 6-1L21 8l-5-5z M13 6l5 5" />
                </svg>
              {/if}
            </label>
            {#if canEdit}
              <button type="button" class="authorize" onclick={sign} disabled={!canSign}>Sign alias</button>
            {:else}
              <strong class="stamp">{signed[seat] ? "Signed" : "Awaiting signature"}</strong>
            {/if}
            <button
              class="job"
              type="button"
              aria-haspopup="dialog"
              bind:this={jobButton}
              onclick={chooseOccupation}
              aria-label={"Occupation · " + pack.occupationById[occupation].name + (conflict ? " · Taken · Choose another" : "")}
            >
              <InlineSymbol id={affiliation} />
              <span>{pack.occupationById[occupation].name}
                {#if conflict}<em role="alert">Taken · Choose another</em>{/if}
              </span>
              <svg aria-hidden="true" width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="2">
                <path d="m1 2 6 6 6-6" />
              </svg>
            </button>
          </div>
        {/if}
      {/snippet}
    </FittingRoom>
    {#if !workbench}
      <dialog class="preview" bind:this={preview} aria-label="Passport preview" onclose={() => inspecting = false}
        {@attach feedback("PassportPreview", () => ({ seat, affiliation, occupation }))}>
        {#if inspecting}
          <div class="proof">
            <PassportBook {palette} {wardrobe} color={seat} alias={proof} draft={!signed[seat]}
              infections={view?.campaign.passports[seat].chronicInfections} />
          </div>
          <button class="inspect" type="button" onclick={() => preview?.close()}>← Back to wardrobe</button>
          {#if conflict}
            <button class="inspect replace" type="button" onclick={chooseOccupation}>
              Occupation taken · Choose another
            </button>
          {/if}
        {/if}
      </dialog>
      {#if canEdit && refused?.key === key}
        <span class="reason" role="alert">{refused.reason}</span>
      {/if}
      <dialog bind:this={editor} aria-label="Occupation" closedby="any" {@attach feedback("OccupationPicker", () => ({ affiliation }))}>
        <form method="dialog">
          <header>
            <h2>Occupation</h2>
            <button type="submit" aria-label="Close">×</button>
          </header>
          <div class="occupations">
            {#each occupations as job (job.id)}
              {@const reserved = signed[seat]?.occupation !== job.id && taken.get(job.id)}
              <button
                type="button"
                aria-pressed={job.id === occupation}
                aria-disabled={reserved || !canEdit ? true : undefined}
                tabindex={reserved || !canEdit ? -1 : 0}
                onclick={() => selectOccupation(job.id)}
              >
                <img src={occupationPrint(job.id)} alt="" />
                <strong>{job.name}{#if reserved}<em>Taken by {reserved}</em>{/if}</strong>
                <span><RulesCopy text={job.text} /></span>
              </button>
            {/each}
          </div>
        </form>
      </dialog>
    {/if}
  {/key}
</main>

<style>
  main { width: 100%; height: 100%; min-height: 0; }
  button:enabled { cursor: pointer; }
  .seats, .affiliations { display: flex; justify-content: center; align-items: stretch; gap: var(--space-2); }
  .seats.roster { flex: 1; min-width: 0; }
  .seat, .affiliations button, .inspect, .authorize, a {
    min-width: 0;
    display: flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    background: var(--surface-manila) var(--paper, none);
    background-blend-mode: multiply;
    color: var(--surface-coffee);
    box-shadow: var(--shadow-document);
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-card-title);
    line-height: 1.06;
    border-radius: 0.16rem;
    white-space: nowrap;
  }
  .seat { flex: 1; }
  .seat:has(.long) { flex-grow: 1.7; padding-inline: var(--space-2); }
  .seat[aria-label] { padding-inline: var(--space-2-5); }
  .affiliations button { text-transform: capitalize; }
  .seat:is(:hover, [aria-pressed="true"]), .affiliations button:is(:hover, [aria-pressed="true"]), .inspect:hover, a {
    background-color: var(--surface-passport-allied);
    color: var(--surface-sticker);
    outline: 1px solid var(--ink-passport-foil);
  }
  .label {
    min-width: 0;
    white-space: normal;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .label.long { font-size: var(--font-size-body); }
  i {
    display: grid;
    place-items: center;
    width: 1.18rem;
    flex: none;
    aspect-ratio: 1;
    border: 1px solid var(--border-strong);
    border-radius: 50%;
    color: var(--surface-sticker);
    font-size: var(--font-size-label);
    font-family: var(--font-ui);
    font-style: normal;
    font-weight: 700;
    line-height: 1;
  }
  i.light { color: var(--surface-coffee); }
  .seat:is(:hover, [aria-pressed="true"]) i { border-color: var(--surface-manila); }
  .identity {
    display: grid;
    align-items: center;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--space-4);
    row-gap: var(--space-2);
  }
  .alias {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    padding-bottom: var(--space-1);
    color: var(--surface-passport-allied);
    border-bottom: 1px solid var(--surface-ashtray);
    cursor: text;
  }
  .alias textarea {
    resize: none;
    field-sizing: content;
    width: 100%;
    min-width: 0;
    line-height: 1.15;
    overflow-wrap: anywhere;
    font-size: var(--font-size-display);
    font-family: var(--font-print);
    font-weight: 600;
    font-style: italic;
  }
  .alias textarea.extended { font-size: var(--font-size-sheet-title); }
  .alias textarea.long { font-size: var(--font-size-card-title); }
  .alias textarea:focus { outline: none; }
  @supports not (field-sizing: content) {
    .alias textarea.extended { height: 2lh; }
  }
  .alias:focus-within { border-color: var(--ink-stamp-soviet); box-shadow: 0 2px var(--ink-stamp-soviet); }
  .authorize, .stamp {
    background-color: var(--ink-stamp-soviet);
    color: var(--surface-sticker);
    font-size: var(--font-size-sheet-title);
    padding: var(--space-3) var(--space-4);
    align-self: center;
  }
  .authorize:enabled:hover, a:hover { background-color: var(--surface-coffee); }
  .authorize:disabled { opacity: 0.58; }
  .stamp {
    background: transparent;
    color: var(--ink-stamp-soviet);
    border: 0.18rem double;
    rotate: -4deg;
    font-family: var(--font-display);
    text-transform: uppercase;
    padding: var(--space-1) var(--space-2);
  }
  .job {
    grid-column: 1;
    grid-row: 2;
    min-width: 0;
    display: flex;
    gap: var(--space-2);
    align-items: center;
    font-size: var(--font-size-sheet-title);
    text-align: left;
    max-width: 100%;
    width: fit-content;
  }
  .job svg { flex: none; }
  .job:hover, em { color: var(--ink-stamp-soviet); }
  em { display: block; font-size: var(--font-size-body); font-family: var(--font-ui); overflow-wrap: anywhere; }
  .workbench, header { display: flex; align-items: center; justify-content: space-between; }
  .workbench { gap: var(--space-2); }
  .workbench a { padding-inline: var(--space-1-5); font-size: var(--font-size-button); }
  .workbench strong, h2 {
    font-style: italic;
    font-weight: 600;
    font-size: var(--font-size-display);
    line-height: 1;
    font-family: var(--font-print);
    color: var(--surface-passport-allied);
  }
  .workbench strong { font-size: var(--font-size-sheet-title); }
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
  .preview > button { position: absolute; bottom: 1rem; left: 2rem; }
  .preview .replace { left: auto; right: 2rem; }
  .reason { position: absolute; inset: auto auto 1rem 1rem; padding: var(--space-3); background: var(--surface-manila); color: var(--surface-coffee); }
  dialog {
    margin: auto;
    width: min(68rem, 92%);
    padding: var(--space-5);
    background: var(--surface-manila) url("../game/art/grain.svg");
    color: var(--ink-paper);
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-print);
  }
  dialog::backdrop { background: color-mix(in srgb, var(--surface-desk) 70%, transparent); }
  header { margin-bottom: var(--space-3); }
  header button { font-size: var(--font-size-display); width: var(--token-size-md); line-height: 1.2; }
  .occupations {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .occupations button {
    display: grid;
    align-content: center;
    grid-template-columns: 24% minmax(0, 1fr);
    text-align: left;
    padding: var(--space-3);
    gap: var(--space-1) var(--space-4);
    background: var(--surface-sticker);
    border: 2px solid var(--border-paper);
  }
  .occupations img { grid-row: span 2; align-self: center; width: 100%; height: 8rem; object-fit: contain; }
  .occupations strong { font-size: var(--font-size-sheet-title); line-height: 1.1; }
  .occupations span { font-weight: 500; font-size: var(--font-size-body); line-height: 1.3; font-family: var(--font-ui); }
  .occupations button[aria-pressed="true"] { background: var(--surface-passport-page-allied); border-color: var(--surface-passport-allied); }
  .occupations button:hover:not([aria-disabled]) { border-color: var(--ink-stamp-soviet); }
  .occupations button[aria-disabled] { cursor: not-allowed; }
  .occupations button[aria-disabled]:not([aria-pressed="true"]) { opacity: 0.67; }
  @container room (height < 47rem) {
    .alias textarea { font-size: var(--font-size-overlay-title); }
    .job { font-size: var(--font-size-card-title); }
    .authorize { padding: var(--space-2) var(--space-3); }
  }
</style>
