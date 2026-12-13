<script lang="ts">
  import {
    type AliasView,
    type Wardrobe,
    type Booklet,
    AFFILIATIONS,
    PASSPORT_COLORS,
    SEAT_IDS,
    appearanceFor,
    applyFitting,
    createWardrobe,
    defaultAliasEntries,
    fittingAccess,
    signingStage,
    markSeen,
    pack,
    type Affiliation,
    type Decision,
    type OccupationId,
    type PassportColor,
  } from "@repo/game";
  import { tick, type Snippet } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { actor, liveMotion, quietArrival, watchLayout } from "#lib/motion/layout.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import { rememberVote } from "#lib/game/tableFocus.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { nextPassport } from "#lib/session/agreement.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { areAppearanceAssetsLoaded } from "#lib/agents/identity.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import PassportEditor from "./PassportEditor.svelte";
  import FittingRoom from "./FittingRoom.svelte";
  import { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { PrintFailures } from "#lib/cards/print.ts";
  import { occupationPrint, watchPrint } from "./prints.ts";

  export type ForgeMilestone = "january-allied" | "april-neutral" | "august-soviet";
  type Signing = Extract<Decision, { t: "create-aliases" }>;
  type LiveForgeProps = {
    session: SessionView;
    decision: Signing;
    seats: readonly PassportColor[];
    onstepaside: () => void;
    onreview: (visible: boolean) => void;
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
  const participants = $derived(
    live?.seats ?? (coordination === "solo" ? (["green", "black"] as const) : PASSPORT_COLORS),
  );
  const wardrobe = $derived(view?.campaign.wardrobe ?? workbench ?? sample);
  const sampleSignatures = $state<Record<Affiliation, NonNullable<Signing["signed"]>>>({
    allied: {},
    neutral: {},
    soviet: {},
  });
  const signed = $derived(live ? (live.decision.signed ?? {}) : sampleSignatures[affiliation]);
  const seating = $derived(view?.campaign.seating ?? participants.map((passport, i) => ({ seat: SEAT_IDS[i]!, passport })));
  const stage = $derived(signingStage(seating, signed));
  const access = $derived(workbench ? "preview" : fittingAccess(seating, { t: "create-aliases", affiliation, signed }));
  const reserves = $derived(PASSPORT_COLORS.filter(c => !participants.some(s => s === c)));
  const seats = $derived(stage === "personal" ? participants : [...participants, ...reserves]);
  const review = $derived(!!live && stage === "ready");
  const file = $derived(view?.options.find(o => o.command.type === "DECIDE" && o.command.answer.t === "create-aliases"));
  const voted = $derived(session?.ballots.some(b => b.player === session.player));
  const drafts = $state<Record<string, { name: string; occupation: OccupationId }>>({});
  const turn = $derived(workbench ? undefined : nextPassport(participants, signed));
  let focus = $state<{ turn: PassportColor | undefined; color: PassportColor }>();
  const mine = $derived(view?.campaign.seating.find((s) => s.seat === view?.viewerSeat)?.passport);
  const firstPending = $derived(seats.find(s => !signed[s] && canHandle(s)));
  const seat = $derived(focus && focus.turn === turn && seats.includes(focus.color) ? focus.color : (turn ?? firstPending ?? mine ?? seats[0]!));
  function wearer(color: PassportColor) {
    return view?.table.seats.find((s) => s.seat === seatForPassport(view, color));
  }
  function signer(color: PassportColor) {
    return wearer(color)?.player ?? (stage === "reserve" && reserves.includes(color) ? view?.viewer : undefined);
  }

  function canHandle(color: PassportColor) {
    return !live || live.session.localPlayers.includes(signer(color) ?? "");
  }

  const player = $derived(signer(seat));
  const canParticipate = $derived(!session || canAdvance(session));
  const signingHere = $derived(!!turn && canHandle(turn) && canParticipate);
  const key = $derived(seat + "-" + affiliation);
  let submitting = $state.raw<{ key: string; color: PassportColor; revision: string; notice: SessionView["notice"] }>();
  const ownsDraft = $derived(!signed[seat] && (!turn || seat === turn) && canHandle(seat) && canParticipate);
  const pending = $derived(submitting?.key === key);
  const canEdit = $derived(ownsDraft && !pending);
  const defaults = $derived(defaultAliasEntries(affiliation, signed, wardrobe));
  function sampleWearer({ color, affiliation: aff }: Booklet) {
    const signature = sampleSignatures[aff][color];
    if (signature) return signature.name;
    const reserve = reserves.indexOf(color);
    if (reserve >= 0) return `Reserve ${reserve + 1}`;
    return drafts[color + "-" + aff]?.name.trim() || defaultAliasEntries(aff, {}, wardrobe)[color].name;
  }

  // Defaults redistribute unclaimed occupations after each signature. Only use them on first presentation.
  $effect.pre(() => {
    if (canEdit) drafts[key] ??= defaults[seat];
  });
  const draft = $derived(signed[seat] ?? drafts[key] ?? defaults[seat]);
  const name = $derived(draft.name);
  const occupations = $derived(pack.occupations.filter((o) => o.affiliation === affiliation));
  const taken = $derived(new Map(Object.values(signed).map((s) => [s.occupation, s.name])));
  const occupation = $derived(draft.occupation);
  const conflict = $derived(ownsDraft && taken.has(occupation));
  const valid = $derived(!!name.trim() && !conflict);
  const viewer = $derived(view?.wardrobeViewer ?? "bench");
  let editor = $state<HTMLDialogElement>();
  const illustrations = new PrintFailures();
  const selectedIllustration = '.occupations button[aria-pressed="true"]:not([aria-disabled])';
  // The passport can recover a shared image without a click on the picker's own retry.
  $effect.pre(() => {
    if (illustrations.size || !editor?.open || !editor.querySelector(".notice :focus")) return;
    const target = editor.querySelector<HTMLButtonElement>(selectedIllustration)
      ?? editor.querySelector<HTMLButtonElement>(".occupations button:not([aria-disabled])");
    target?.focus({ preventScroll: true });
  });
  let jobButton = $state<HTMLButtonElement>();
  let signButton = $state<HTMLButtonElement>();
  let builder = $state<HTMLElement>();
  let opened = $state<{ key: string; turn: PassportColor | undefined }>();
  const inspecting = $derived(opened?.key === key && opened.turn === turn);
  const campaign = liveMotion();
  watchLayout(() => builder, () => [key, inspecting, review], {
    skipInitial: quietArrival(),
    quiet: () => !!session?.readOnly && !campaign?.moving(),
    speed: () => session?.playbackRate ?? 1,
  });
  let refused = $state<{ key: string; reason: string }>();
  const here = $derived({ color: seat, affiliation });
  const photoReady = $derived(areAppearanceAssetsLoaded(appearanceFor(wardrobe, here)));
  const page = $derived(view?.campaign.passports[seat].aliases[affiliation]);
  const proof = $derived<AliasView>({
    affiliation, name, occupation, created: !!signed[seat],
    specialization: page ? page.specialization : affiliation === "allied" ? null
      : pack.specializations.find((s) => s.affiliation === affiliation)?.id ?? null,
    assets: [], liabilities: [], coverScratched: 0, burned: false, revealedCoverTrack: [],
    coverTrackLength: page?.coverTrackLength
      ?? pack.passportTracks[`${seat}-${affiliation}`].length,
  });

  $effect.pre(() => {
    if (conflict && document.activeElement === signButton) jobButton?.focus({ preventScroll: true });
  });

  function chooseOccupation() {
    if (!canEdit) return;
    refused = undefined;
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
    return turn ? undefined : seats.find(s => s !== seat && !signed[s] && canHandle(s));
  }

  // On a guest, send only queues the command. A competing signature may reach the host first.
  $effect(() => {
    if (!submitting || !session) return;
    const signature = signed[submitting.color];
    if (signature) {
      const attempt = drafts[submitting.key];
      if (attempt?.name.trim() === signature.name && attempt.occupation === signature.occupation) {
        soundscape.playFoley("stamp-thump");
        advance(submitting.key === key ? nextSigner() : undefined);
      }
    } else {
      const notice = session.notice !== submitting.notice ? session.notice : null;
      if (!notice && session.status === "connected" && session.revision === submitting.revision) return;
      refused = { key: submitting.key, reason: notice?.text ?? "Check your draft and sign again." };
    }
    submitting = undefined;
  });

  function sign(event: MouseEvent) {
    if (!canEdit || !valid || !photoReady || event.detail > 1) return;
    refused = undefined;
    if (live && player) {
      const next = nextSigner();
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
        submitting = { key, color: seat, revision: live.session.revision, notice: live.session.notice };
        return;
      }
      soundscape.playFoley("stamp-thump");
      advance(next);
    } else if (!live) {
      const color = seat;
      sampleSignatures[affiliation][color] = { name: name.trim(), occupation };
      wardrobe.operatives[color].fixed = true;
      if (!workbench) advance(undefined);
    }
  }

  function advance(next: PassportColor | undefined) {
    opened = undefined;
    focus = next && { turn, color: next };
    void tick().then(focusDesk);
  }

  function focusDesk() {
    if (!builder || builder.closest("[inert]")) return;
    if (document.activeElement === document.body || builder.contains(document.activeElement)) {
      builder.querySelector<HTMLElement>('.seat[aria-pressed="true"], [data-file]:enabled, [aria-current="page"], [data-review]')?.focus({ preventScroll: true });
    }
  }

  function dress() {
    opened = undefined;
    void tick().then(() => builder?.querySelector<HTMLElement>(review ? `[data-review="${seat}"]` : "[data-open-passport]")?.focus({ preventScroll: true }));
  }

  function handleKey(event: KeyboardEvent) {
    if (event.repeat && event.key === "Enter" && event.target === signButton) event.preventDefault();
    if (!inspecting || event.defaultPrevented || event.key !== "Escape" || builder?.closest("[inert]")) return;
    event.stopPropagation();
    if (editor?.open) return;
    event.preventDefault();
    if (!event.repeat) dress();
  }

  // A disconnect can disable filing without changing the table's ballots.
  rememberVote(() => builder, () => canParticipate);

  $effect.pre(() => {
    if (opened && !inspecting) opened = undefined;
    // Remote signatures and fits can remove a focused shelf even for an observer.
    void view;
    void key;
    void stage;
    void ownsDraft;
    if (!builder?.contains(document.activeElement)) return;
    void tick().then(() => {
      if (document.activeElement === document.body) focusDesk();
    });
  });

  $effect(() => {
    const notify = live?.onreview;
    if (review && !inspecting && notify) {
      notify(true);
      return () => notify(false);
    }
  });
</script>

<svelte:document onkeydown={handleKey} />

<main data-choreography bind:this={builder} {@attach feedback("CharacterBuilder", () => ({ seat, affiliation }))}>
  {#key key}
    {#if inspecting}
      <PassportEditor {palette} {wardrobe} color={seat} alias={proof} draft={!signed[seat]}
        infections={view?.campaign.passports[seat].chronicInfections} onfit={review ? undefined : dress}
        exit={review ? { label: "Review passports", onclick: dress } : undefined}
        nameField={ownsDraft ? aliasField : undefined} signature={ownsDraft ? signHere : undefined}
        action={ownsDraft ? changeJob : undefined} />
      {#if ownsDraft}
        <dialog bind:this={editor} aria-label="Occupation" closedby="any" {@attach feedback("OccupationPicker", () => ({ affiliation }))}>
          <form method="dialog">
            <header>
              <h2>Occupation</h2>
              <button type="submit" aria-label="Close">×</button>
            </header>
            <div class="occupations">
              {#each occupations as job (job.id)}
                {@const reserved = taken.get(job.id)}
                <button
                  type="button"
                  aria-pressed={job.id === occupation}
                  aria-disabled={reserved ? true : undefined}
                  tabindex={reserved ? -1 : 0}
                  onclick={() => selectOccupation(job.id)}
                >
                  <img src={occupationPrint(job.id)} alt="" {@attach watchPrint(illustrations, () => job.name)} />
                  <strong>{job.name}{#if reserved}<em>Taken by {reserved}</em>{/if}</strong>
                  <span><RulesCopy text={job.text} /></span>
                </button>
              {/each}
            </div>
            {@render printNotice(illustrations, selectedIllustration)}
          </form>
        </dialog>
      {/if}
    {:else if review && live && session}
      <section class="review" data-motion={actor("panel", "review")} aria-label="Signed passports" {@attach feedback("SignedPassports", () => ({ affiliation }))}>
        <h2 data-vote-return tabindex="-1"><InlineSymbol id={affiliation} /> Four aliases signed</h2>
        <div class="passports">
          {#each seats as color (color)}
            {@const entry = signed[color]!}
            <button type="button" data-review={color} data-motion={actor("slot", color + "-" + affiliation)} style:--stripe={`var(--seat-${color})`}
              onclick={() => { focus = { turn, color }; opened = { key: color + "-" + affiliation, turn }; }}>
              <span>{wearer(color)?.name ?? "Reserve"}</span>
              <AgentPortrait label={entry.name} {palette} seat={color} {affiliation} transparent size="xl" />
              <strong>{entry.name}</strong>
              <span>{pack.occupationById[entry.occupation].name}</span>
            </button>
          {/each}
        </div>
        <div class="review-actions">
          <button type="button" class="inspect" onclick={live.onstepaside}>Inspect board</button>
          {#if file}
            <button type="button" class="authorize" data-file data-vote data-briefing-step disabled={!canParticipate || voted}
              onclick={() => session?.send(file!.command)}>{voted ? "Waiting for the table" : "File four passports →"}</button>
          {/if}
        </div>
      </section>
    {:else}
      <FittingRoom
        {palette}
        {wardrobe}
        {viewer}
        book={here}
        {access}
        disabled={!workbench && !canEdit}
        onpassport={() => { focus = { turn, color: seat }; opened = { key, turn }; }}
        {view}
        {sampleWearer}
        onfit={(f) => {
          if (live && player) live.session.send({ type: "FIT", player, viewer, ...f });
          else if (!live) applyFitting(wardrobe, f, workbench ? "preview" : "forge", viewer);
        }}
        onseen={(items) => {
          if (live && player) live.session.send({ type: "SEEN_GEAR", items, player, viewer });
          else if (!live) markSeen(wardrobe, viewer, items);
        }}
      >
        {#snippet header()}
          <div class="seats" class:roster={!workbench} role="group" aria-label="Operatives">
            {#each seats as color (color)}
              {@const owner = wearer(color)}
              {@const alias = signed[color]?.name ?? drafts[color + "-" + affiliation]?.name}
              {@const reserve = reserves.indexOf(color)}
              {@const label = reserve >= 0 ? `Reserve ${reserve + 1}` : owner?.name || alias?.trim() || defaults[color].name}
              <button
                class="seat" data-motion={actor("slot", "seat/" + color)}
                data-briefing-step={live && seat === color ? "" : undefined}
                type="button"
                aria-pressed={seat === color}
                aria-current={turn === color ? "step" : undefined}
                aria-label={workbench ? `Select ${color} operative` : undefined}
                onclick={() => (focus = { turn, color })}
              >
                <i class:light={color === "white" || color === "pink"} style:background={`var(--seat-${color})`}>
                  {#if signed[color]}<span data-ink aria-label="Signed">✓</span>{/if}
                </i>
                {#if !workbench}
                  <span class="label" class:long={label.length > 15}>
                    {label}
                    {#if !signed[color] && session?.reserveFitters?.[color]}
                      {#key session.reserveFitters[color]}<span class="by" data-ink>Fitted by {session.reserveFitters[color]}</span>{/key}
                    {/if}
                  </span>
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
            {@render workbenchTools?.(here)}
          {:else if live}
            <button type="button" class="inspect" onclick={live.onstepaside}>Inspect board</button>
          {/if}
        {/snippet}
      </FittingRoom>
    {/if}
  {/key}
  {#if turn && !inspecting}
    {@const who = wearer(turn)?.name || defaults[turn].name}
    <div class="signing" role="status">
      <span>{seats.indexOf(turn) + 1} / {seats.length}</span>
      {#if seat !== turn}
        <button type="button" onclick={() => focus = undefined}>Return to {who} →</button>
      {:else if signingHere}
        <div><strong>{who}</strong>Choose a look, then open Passport to sign.</div>
      {:else}
        <div>Waiting for <strong>{who}</strong></div>
      {/if}
    </div>
  {/if}
</main>

{#snippet aliasField()}
  <label class="alias">
    <span>Alias</span>
    <textarea
      aria-label="Alias"
      rows="1"
      autocomplete="off"
      placeholder="Enter alias"
      maxlength="36"
      readonly={pending}
      class:extended={name.length > 16}
      class:long={name.length > 26}
      required
      value={name}
      onfocus={(e) => e.currentTarget.select()}
      onkeydown={(e) => {
        if (e.key !== "Enter" || e.isComposing) return;
        e.preventDefault();
        jobButton?.focus();
      }}
      oninput={(e) => {
        refused = undefined;
        if (e instanceof InputEvent && e.inputType === "insertText" && !e.isComposing) {
          soundscape.playFoley("typewriter", { intensity: 0.55 });
        }
        drafts[key] = { name: e.currentTarget.value.replace(/[\r\n]+/g, " "), occupation };
      }}
    ></textarea>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
      <path d="m4 15-1 6 6-1L21 8l-5-5z M13 6l5 5" />
    </svg>
  </label>
{/snippet}

{#snippet signHere()}
  <div class="sign">
    <button type="button" class="authorize" bind:this={signButton} onclick={sign}
      disabled={!valid} aria-disabled={pending || !photoReady || undefined} aria-busy={pending || !photoReady}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6">
        <path d="M3 21l4-13 7-2 4 4-2 7-13 4 7-7m4-8 3-3 4 4-3 3M3 21h19"/>
        <circle cx="11" cy="13" r="1.6"/>
      </svg>
      {pending ? "Signing…" : !photoReady ? "Awaiting photo…" : name.trim() ? "Sign alias" : "Enter an alias"}
    </button>
    {#if refused?.key === key}
      <span class="reason" data-response role="alert">{refused.reason}</span>
    {/if}
    {#if session?.reserveFitters?.[seat]}
      {#key session.reserveFitters[seat]}<span class="by" data-ink role="status">Fitted by {session.reserveFitters[seat]}</span>{/key}
    {/if}
  </div>
{/snippet}

{#snippet changeJob()}
  <button class="job" type="button" bind:this={jobButton} aria-haspopup="dialog" aria-disabled={pending || undefined} onclick={chooseOccupation}
    aria-label={"Change occupation · " + pack.occupationById[occupation].name + (conflict ? " · Taken" : "")}>
    {#if conflict}<span data-response role="alert">Taken by {taken.get(occupation)} · Choose another</span>
    {:else}Change occupation{/if}
    <span aria-hidden="true">→</span>
  </button>
{/snippet}

<style>
  main { position: relative; overflow: clip; width: 100%; height: 100%; min-height: 0; }
  .signing {
    position: absolute;
    bottom: 4.6%;
    left: 2.85%;
    max-width: 30%;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: var(--surface-manila);
    color: var(--surface-coffee);
    box-shadow: var(--shadow-document);
    font-size: var(--font-size-body);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .signing span {
    border-right: 1px solid var(--border-strong);
    padding-right: var(--space-3);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .signing strong, .signing button, .signing span {
    display: block;
    font-family: var(--font-print);
    font-size: var(--font-size-card-title);
    font-weight: 600;
  }
  .signing button { text-decoration: underline; }
  button:enabled { cursor: pointer; }
  .review { height: 100%; display: grid; align-content: center; justify-items: center; gap: var(--space-8); padding-bottom: var(--space-16); }
  .review h2 { color: var(--surface-sticker); font-size: var(--font-size-display); font-family: var(--font-display); text-transform: uppercase; }
  .passports, .review-actions { display: flex; gap: var(--space-4); }
  .passports button {
    transition: transform var(--duration-fast), background-color var(--duration-fast);
    display: grid; width: min(20vw, 21rem); grid-template-rows: auto 1fr auto auto; justify-items: center; align-items: center;
    padding: var(--space-5); gap: var(--space-3); color: var(--ink-paper); font-size: var(--font-size-body);
    background: var(--surface-manila) var(--paper, none); box-shadow: var(--shadow-document); border-top: var(--space-3) solid var(--stripe);
    overflow-wrap: anywhere;
  }
  .passports button:is(:hover, :focus-visible) { transform: translateY(-0.5rem); background-color: var(--surface-saffron); }
  .passports strong { font-size: var(--font-size-sheet-title); line-height: 1.1; }
  .seats, .affiliations { display: flex; justify-content: center; align-items: stretch; gap: var(--space-2); }
  .seats.roster { flex: 1; min-width: 0; }
  .seat, .affiliations button, .inspect, .authorize, .job {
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
  .seat:is(:hover, [aria-pressed="true"]), .affiliations button:is(:hover, [aria-pressed="true"]), .inspect:hover {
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
  .alias {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-2);
    align-items: center;
    width: 100%;
    color: var(--surface-coffee);
    border-block: 0.18rem double;
    padding: var(--space-2) 0 var(--space-3);
    cursor: text;
  }
  .alias span {
    grid-column: 1 / -1;
    font-weight: 600;
    font-size: var(--font-size-label);
    font-family: var(--font-ui);
    text-transform: uppercase;
    letter-spacing: 0.13em;
  }
  .alias textarea {
    resize: none;
    field-sizing: content;
    width: 100%;
    min-width: 0;
    line-height: 1.08;
    text-align: center;
    overflow-wrap: anywhere;
    font-size: var(--font-size-display);
    font-family: var(--font-print);
    font-weight: 600;
    font-style: italic;
    color: var(--surface-passport-neutral);
  }
  .alias textarea.extended { font-size: var(--font-size-overlay-title); }
  .alias textarea.long { font-size: var(--font-size-sheet-title); }
  .alias textarea:focus { outline: none; }
  .alias:hover, .alias:focus-within { color: var(--ink-stamp-soviet); }
  .alias:focus-within { box-shadow: 0 2px var(--ink-stamp-soviet); }
  .sign { display: grid; justify-items: center; gap: var(--space-1); }
  .authorize, .job {
    padding: var(--space-3) var(--space-5);
    font-family: var(--font-print);
    font-size: var(--font-size-sheet-title);
    font-weight: 600;
    line-height: 1.1;
    color: var(--surface-sticker);
    justify-self: center;
  }
  .authorize { background-color: var(--ink-stamp-soviet); }
  .job { background-color: var(--surface-passport-allied); white-space: normal; overflow-wrap: anywhere; }
  .job:has([role="alert"]) { background-color: var(--ink-stamp-soviet); }
  .authorize:enabled:hover:not([aria-disabled]), .job:hover:not([aria-disabled]) { background-color: var(--surface-coffee); }
  .authorize[aria-busy="true"], .job[aria-disabled] { cursor: progress; }
  .authorize:disabled { opacity: 0.6; }
  .by { display: block; font-weight: 500; font-size: var(--font-size-label); line-height: 1.15; font-family: var(--font-ui); overflow-wrap: anywhere; }
  .reason, em { display: block; font-weight: 500; font-size: var(--font-size-body); font-family: var(--font-ui); overflow-wrap: anywhere; color: var(--ink-stamp-soviet); }
  header { display: flex; align-items: center; justify-content: space-between; }
  h2 {
    font-style: italic;
    font-weight: 600;
    font-size: var(--font-size-display);
    line-height: 1;
    font-family: var(--font-print);
    color: var(--surface-passport-allied);
  }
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
</style>
