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
  import { onMount, tick, untrack, type Snippet } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { actor, liveMotion, quietArrival, watchLayout } from "#lib/motion/layout.svelte.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import { rememberVote } from "#lib/game/tableFocus.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { LiveStage } from "#lib/session/protocol.ts";
  import { nextPassport } from "#lib/session/agreement.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { areAppearanceAssetsLoaded } from "#lib/agents/identity.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { referencedMechanics } from "#lib/tutorial/mechanics.ts";
  import MechanicSlip from "#lib/tutorial/MechanicSlip.svelte";
  import RuleCard from "#lib/tutorial/RuleCard.svelte";
  import type { Topic } from "#lib/tutorial/topics.ts";
  import PassportEditor from "./PassportEditor.svelte";
  import FittingRoom from "./FittingRoom.svelte";
  import { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { PrintFailures } from "#lib/cards/print.ts";
  import { fitLine, occupationPrint, watchPrint } from "./prints.ts";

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
  const guide = getGuide();
  const forgeSteps: readonly Topic[] = ["creatingAlias", "cover", "assets"];
  let forgePage = $state(0);
  let forgeClosed = $state(false);
  $effect.pre(() => {
    void guide?.generation;
    void affiliation;
    forgeClosed = !live || affiliation !== "allied" || !guide || guide.seen("forge/allied");
    forgePage = 0;
  });
  function dismissForgeGuide() {
    const focused = document.activeElement?.closest(".forge-guide");
    guide?.remember("forge/allied");
    forgeClosed = true;
    if (focused) void tick().then(() => {
      if (document.activeElement === document.body && !builder?.closest("[inert]"))
        builder?.querySelector<HTMLElement>("[data-open-passport]")?.focus({ preventScroll: true });
    });
  }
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
  const seats = $derived(participants);
  // The last seated signature files the set. Only a table saved while it was signing spares waits here.
  const review = $derived(!!live && stage !== "personal");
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
  function canHandle(color: PassportColor) {
    return !live || live.session.localPlayers.includes(wearer(color)?.player ?? "");
  }

  const player = $derived(wearer(seat)?.player);
  const canParticipate = $derived(!session || canAdvance(session));
  const signingHere = $derived(!!turn && canHandle(turn) && canParticipate);
  const key = $derived(seat + "-" + affiliation);
  let submitting = $state.raw<{ key: string; color: PassportColor; revision: string; notice: SessionView["notice"] }>();
  const ownsDraft = $derived(!signed[seat] && (!turn || seat === turn) && canHandle(seat) && canParticipate);
  // The pen finishes the name before the command leaves, so the last signature is seen before the set is filed.
  let inking = $state<{ key: string; revision: string | undefined }>();
  const pen = new Stage();
  pen.add("signature", { written: 0, dry: 0 });
  onMount(() => attachStageRaf(pen));
  const written = $derived(pen.poses.signature!.written!);
  const following = $derived(!!live && !session?.readOnly && !canHandle(seat) && seat === turn);
  const shared = $derived(session?.liveStage);
  const mirror = $derived(following && shared?.kind === "forge" && shared.seat === turn &&
    shared.affiliation === affiliation ? shared : null);
  const inkingHere = $derived(!!inking && inking.key === key && inking.revision === session?.revision);
  const writing = $derived(inkingHere || !!mirror?.signing);
  const pending = $derived(submitting?.key === key || writing);
  const canEdit = $derived(ownsDraft && !pending);
  const defaults = $derived(defaultAliasEntries(affiliation, signed, wardrobe));
  function sampleWearer({ color, affiliation: aff }: Booklet) {
    const signature = sampleSignatures[aff][color];
    if (signature) return signature.name;
    const reserve = PASSPORT_COLORS.filter(c => !participants.some(s => s === c)).indexOf(color);
    if (reserve >= 0) return `Reserve ${reserve + 1}`;
    return drafts[color + "-" + aff]?.name.trim() || defaultAliasEntries(aff, {}, wardrobe)[color].name;
  }

  const draft = $derived(signed[seat] ?? mirror ?? drafts[key] ?? defaults[seat]);
  const name = $derived(draft.name);
  const occupations = $derived(pack.occupations.filter((o) => o.affiliation === affiliation));
  const taken = $derived(new Map(Object.values(signed).map((s) => [s.occupation, s.name])));
  const occupation = $derived(draft.occupation);
  const conflict = $derived(ownsDraft && taken.has(occupation));
  const valid = $derived(!!name.trim() && !conflict);
  const viewer = $derived(view?.wardrobeViewer ?? "bench");
  let choosing = $state<string>();
  const picking = $derived(following ? mirror?.step === "occupation" : choosing === key && canEdit);
  let slips = $state<HTMLElement>();
  const illustrations = new PrintFailures();
  const selectedIllustration = '.occupations button[aria-pressed="true"]:not([aria-disabled])';
  function focusSlip() {
    const target = slips?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:not([aria-disabled])')
      ?? slips?.querySelector<HTMLButtonElement>("button:not([aria-disabled])");
    target?.focus({ preventScroll: true });
  }
  // The passport can recover a shared image without a click on the picker's own retry.
  $effect.pre(() => {
    if (!illustrations.size && picking && slips?.querySelector(".notice :focus")) focusSlip();
  });
  let jobButton = $state<HTMLButtonElement>();
  let signButton = $state<HTMLButtonElement>();
  let builder = $state<HTMLElement>();
  let opened = $state<{ key: string; turn: PassportColor | undefined }>();
  const inspecting = $derived(following ? mirror?.step === "passport" || picking : opened?.key === key && opened.turn === turn);

  // Defaults redistribute unclaimed occupations after each signature. Only use them on first presentation.
  $effect.pre(() => {
    if (!canEdit || drafts[key]) return;
    if (shared?.kind === "forge" && shared.seat === seat && shared.affiliation === affiliation) {
      drafts[key] = { name: shared.name, occupation: shared.occupation };
      if (shared.step !== "fitting") opened = { key, turn };
      if (shared.step === "occupation") choosing = key;
    } else drafts[key] = defaults[seat];
  });

  type ForgeStage = Extract<LiveStage, { kind: "forge" }>;
  let sent: { revision: string; stage: ForgeStage } | undefined;
  $effect(() => {
    if (!session || session.mode === "solo" || !turn || !ownsDraft || submitting) {
      sent = undefined;
      return;
    }
    const table = session;
    const revision = table.revision;
    const stage: ForgeStage = {
      kind: "forge", seat, affiliation, name, occupation, signing: inkingHere,
      step: picking ? "occupation" : inspecting ? "passport" : "fitting",
    };
    function publish() {
      sent = { revision, stage };
      table.setLiveStage(stage);
    }
    if (sent?.revision === revision && sent.stage.seat === seat && sent.stage.affiliation === affiliation &&
        sent.stage.step === stage.step && sent.stage.occupation === occupation && sent.stage.signing === stage.signing) {
      if (sent.stage.name === name) return;
      const timer = setTimeout(publish, 80);
      return () => clearTimeout(timer);
    }
    untrack(publish);
  });

  const remoteSigning = $derived(!!mirror?.signing);
  $effect.pre(() => {
    if (remoteSigning) untrack(writeSignature);
    else if (following) untrack(() => {
      pen.reset();
      pen.add("signature", { written: 0, dry: 0 });
    });
  });
  const showForgeGuide = $derived(
    !!live && affiliation === "allied" && !inspecting && !review && !forgeClosed &&
    !!guide && guide.enabled && !guide.suspended(),
  );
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
    choosing = key;
    void tick().then(focusSlip);
  }

  function closeOccupations() {
    choosing = undefined;
    void tick().then(() => jobButton?.focus({ preventScroll: true }));
  }

  function selectOccupation(id: OccupationId) {
    if (!canEdit || taken.has(id)) return;
    drafts[key] = { name, occupation: id };
    closeOccupations();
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
      refuse(submitting.key, notice?.text ?? "Check your draft and sign again.");
    }
    submitting = undefined;
  });

  function refuse(draft: string, reason: string) {
    refused = { key: draft, reason };
    void tick().then(() => {
      if (document.activeElement === document.body) signButton?.focus({ preventScroll: true });
    });
  }

  function sign(event: MouseEvent) {
    if (picking || !canEdit || !valid || !photoReady || event.detail > 1) return;
    refused = undefined;
    inking = { key, revision: session?.revision };
    writeSignature();
  }

  function writeSignature() {
    pen.reset();
    pen.add("signature", { written: 0, dry: 0 });
    pen.play({ name: "Sign alias", steps: [
      { move: "signature", to: { written: 1 }, ms: Math.min(1400, 500 + 45 * name.trim().length), ease: "linear" },
      { move: "signature", to: { dry: 1 }, ms: 260, ease: "linear" },
    ] }, "passing");
  }

  $effect(() => {
    if (!inking) return;
    if (!inkingHere || !inspecting || !ownsDraft || !valid) inking = undefined;
    else if (pen.poses.signature!.dry! >= 1) commit();
  });

  function commit() {
    inking = undefined;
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
        refuse(key, reason);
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
      builder.querySelector<HTMLElement>('.seat[aria-pressed="true"], [data-file]:enabled, [data-turn], [data-review]')?.focus({ preventScroll: true });
    }
  }

  function dress() {
    opened = undefined;
    void tick().then(() => builder?.querySelector<HTMLElement>(review ? `[data-review="${seat}"]` : "[data-open-passport]")?.focus({ preventScroll: true }));
  }

  function handleKey(event: KeyboardEvent) {
    if (event.repeat && event.key === "Enter" && event.target === signButton) event.preventDefault();
    if (event.defaultPrevented || event.key !== "Escape" || builder?.closest("[inert]")) return;
    if (showForgeGuide) {
      event.stopPropagation();
      event.preventDefault();
      if (!event.repeat) dismissForgeGuide();
      return;
    }
    if (!inspecting || following) return;
    event.stopPropagation();
    event.preventDefault();
    if (event.repeat || pending) return;
    if (picking) closeOccupations();
    else dress();
  }

  // A disconnect can disable filing without changing the table's ballots.
  rememberVote(() => builder, () => canParticipate);

  $effect.pre(() => {
    if (opened && !inspecting) opened = undefined;
    if (choosing && (!inspecting || !picking)) choosing = undefined;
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
        infections={view?.campaign.passports[seat].chronicInfections} onfit={canEdit && !picking ? dress : undefined}
        busy={pending} locked={following}
        exit={following ? undefined : picking ? { label: "Cancel", onclick: closeOccupations }
          : { label: review ? "Review passports" : "Back to operatives", onclick: dress, awayFromPhoto: true }}
        nameField={ownsDraft ? aliasField : undefined} signature={ownsDraft || remoteSigning ? signHere : undefined}
        edit={ownsDraft ? changeJob : undefined} picker={picking ? occupationSlips : undefined} />
      {#if following && live}
        <div class="watching" role="status">
          Waiting for {wearer(seat)?.name || defaults[seat].name}…
          <button type="button" class="inspect" data-ping="hud:board" onclick={live.onstepaside}>Inspect board</button>
        </div>
      {/if}
    {:else if review && live && session}
      <section class="review" data-motion={actor("panel", "review")} aria-label="Signed passports" {@attach feedback("SignedPassports", () => ({ affiliation }))}>
        <h2 data-vote-return tabindex="-1"><InlineSymbol id={affiliation} /> Aliases signed</h2>
        <div class="passports">
          {#each PASSPORT_COLORS.filter(color => signed[color]) as color (color)}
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
          {#if guide}<button type="button" class="inspect" data-ping="hud:guide" onclick={() => guide.showHandbook("characters")}>Field guide</button>{/if}
          <button type="button" class="inspect" onclick={live.onstepaside}>Inspect board</button>
          {#if file}
            <button type="button" class="authorize" data-file data-vote data-briefing-step disabled={!canParticipate || voted}
              onclick={() => session?.send(file!.command)}>{voted ? "Waiting for the table" : "File passports →"}</button>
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
        onpassport={following ? undefined : () => { focus = { turn, color: seat }; opened = { key, turn }; }}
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
              {@const label = owner?.name || alias?.trim() || defaults[color].name}
              <button
                class="seat" data-ping={`forge-seat:${color}`} data-motion={actor("slot", "seat/" + color)}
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
            {@render workbenchTools?.(here)}
          {:else if live}
            {#if guide && !showForgeGuide}<button type="button" class="inspect" data-field-guide data-ping="hud:guide" onclick={() => guide.showHandbook("characters")}>Field guide</button>{/if}
            <button type="button" class="inspect" onclick={live.onstepaside}>Inspect board</button>
          {/if}
        {/snippet}
      </FittingRoom>
    {/if}
  {/key}
  {#if showForgeGuide && guide}
    <div class="forge-guide" aria-live="polite">
      <RuleCard {palette} topic={forgeSteps[forgePage]!}>
        {#snippet controls()}
          <button type="button" data-tip-guide data-ping="hud:guide" onclick={() => guide.showHandbook("characters")}>Field guide</button>
          {#if forgePage + 1 < forgeSteps.length}<button type="button" onclick={dismissForgeGuide}>Skip</button>{/if}
          <span>{forgePage + 1} / {forgeSteps.length}</span>
          <button type="button" aria-disabled={!forgePage} aria-label="Previous tip" onclick={() => { if (forgePage) forgePage--; }}>←</button>
          <button type="button" class="next" onclick={() => forgePage + 1 < forgeSteps.length ? forgePage++ : dismissForgeGuide()}>
            {forgePage + 1 < forgeSteps.length ? "Next →" : "Got it"}
          </button>
        {/snippet}
      </RuleCard>
    </div>
  {/if}
  {#if turn && !inspecting}
    {@const who = wearer(turn)?.name || defaults[turn].name}
    <div class="signing" role="status">
      <span>{seats.indexOf(turn) + 1} / {seats.length}</span>
      {#if seat !== turn}
        <button type="button" onclick={() => focus = undefined}>Return to {who} →</button>
      {:else if signingHere}
        <div><strong>{who}</strong>Choose a look. Open Passport, select Change on the occupation slip, then sign.</div>
      {:else}
        <div>Waiting for <strong>{who}</strong></div>
      {/if}
    </div>
  {/if}
</main>

{#snippet aliasField()}
  <label class="alias">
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
  {#if pending}
    <span class="autograph" {@attach fitLine}>
      <span style:clip-path={writing ? `inset(-40% ${(1 - written) * 100}% -40% -8%)` : undefined}>{name.trim()}</span>
      {#if writing && written > 0 && written < 1}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" style:left={written * 100 + "%"}>
          <path d="M3 21l4-13 7-2 4 4-2 7-13 4 7-7m4-8 3-3 4 4-3 3"/>
        </svg>
      {/if}
    </span>
  {:else}
    <div class="sign">
      <button type="button" class="authorize" data-ping={`forge-sign:${seat}`} data-passport-action bind:this={signButton} onclick={sign}
        disabled={!valid} aria-disabled={!photoReady || undefined} aria-busy={!photoReady}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6">
          <path d="M3 21l4-13 7-2 4 4-2 7-13 4 7-7m4-8 3-3 4 4-3 3M3 21h19"/>
          <circle cx="11" cy="13" r="1.6"/>
        </svg>
        {!photoReady ? "Awaiting photo…" : name.trim() ? "Sign alias" : "Enter an alias"}
      </button>
      {#if refused?.key === key}
        <span class="reason" data-response role="alert">{refused.reason}</span>
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet changeJob()}
  <button class="job" type="button" data-passport-action={conflict ? "" : undefined} bind:this={jobButton} aria-disabled={pending || undefined} onclick={chooseOccupation}
    aria-label={"Change occupation · " + pack.occupationById[occupation].name + (conflict ? " · Taken" : "")}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
      <path d="m4 15-1 6 6-1L21 8l-5-5z M13 6l5 5" />
    </svg>
    {#if conflict}<span data-response role="alert">Taken by {taken.get(occupation)} · Choose another</span>
    {:else}Change{/if}
  </button>
{/snippet}

{#snippet occupationSlips()}
  <div class="occupations" role="group" aria-label="Occupation" bind:this={slips} {@attach feedback("OccupationPicker", () => ({ affiliation }))}>
    {#each occupations as job (job.id)}
      {@const reserved = taken.get(job.id)}
      {@const jobMechanics = referencedMechanics(job.text, topic => guide?.allows(topic) ?? true)}
      <button
        type="button"
        data-ping={`occupation:${job.id}`}
        aria-pressed={job.id === occupation}
        aria-disabled={reserved || !canEdit ? true : undefined}
        tabindex={reserved || !canEdit ? -1 : 0}
        onclick={() => selectOccupation(job.id)}
      >
        <img src={occupationPrint(job.id)} alt="" {@attach watchPrint(illustrations, () => job.name)} />
        <strong>{job.name}{#if reserved}<em>Taken by {reserved}</em>{/if}</strong>
        <span><RulesCopy text={job.text} /></span>
        {#if jobMechanics.length}<MechanicSlip items={jobMechanics} {palette} />{/if}
      </button>
    {/each}
    {@render printNotice(illustrations, selectedIllustration)}
  </div>
{/snippet}

<style>
  main { position: relative; overflow: clip; width: 100%; height: 100%; min-height: 0; }
  .forge-guide {
    position: absolute;
    left: 2.85%;
    bottom: 15%;
    width: min(31%, 30rem);
    z-index: var(--z-hud);
  }
  .forge-guide span { margin-left: auto; font-size: var(--font-size-label); font-variant-numeric: tabular-nums; }
  .forge-guide button { cursor: pointer; padding: var(--space-1) var(--space-2-5); font-size: var(--font-size-label); font-weight: 600; }
  .forge-guide button[aria-disabled="true"] { opacity: 0.4; cursor: default; }
  .forge-guide .next { color: var(--ink-primary); background: var(--surface-desk); }
  .forge-guide button:not([aria-disabled="true"]):hover { color: var(--ink-paper); background: var(--surface-saffron); }
  .watching {
    position: absolute;
    right: 6%;
    bottom: 1%;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-4);
    background: var(--surface-manila);
    color: var(--surface-coffee);
    box-shadow: var(--shadow-slip);
  }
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
  .review h2 {
    color: var(--surface-sticker);
    font-size: var(--font-size-display);
    font-family: var(--font-display);
    font-style: italic;
    font-weight: 600;
    line-height: 1;
    text-transform: uppercase;
  }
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
    padding: var(--space-3) 0;
    cursor: text;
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
  .job {
    padding: var(--space-2) var(--space-4);
    font-size: var(--font-size-card-title);
    background-color: var(--surface-passport-allied);
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .autograph { position: relative; white-space: nowrap; width: max-content; }
  .autograph > span { display: block; }
  .autograph svg { position: absolute; bottom: 30%; width: 1.5rem; height: 1.5rem; color: var(--surface-coffee); }
  .job:has([role="alert"]) { background-color: var(--ink-stamp-soviet); }
  .authorize:enabled:hover:not([aria-disabled]), .job:hover:not([aria-disabled]) { background-color: var(--surface-coffee); }
  .authorize[aria-busy="true"], .job[aria-disabled] { cursor: progress; }
  .authorize:disabled { opacity: 0.6; }
  .reason, em { display: block; font-weight: 500; font-size: var(--font-size-body); font-family: var(--font-ui); overflow-wrap: anywhere; color: var(--ink-stamp-soviet); }
  .occupations { height: 100%; display: grid; grid-auto-rows: minmax(0, 1fr); gap: var(--space-3); }
  .occupations button {
    display: grid;
    align-content: center;
    grid-template-columns: 27% minmax(0, 1fr);
    grid-template-rows: auto auto;
    min-height: 0;
    text-align: left;
    padding: var(--space-3);
    gap: var(--space-1) var(--space-4);
    color: var(--ink-paper);
    background: var(--surface-manila) var(--paper, none);
    background-blend-mode: multiply;
    box-shadow: 0 0.12rem var(--surface-ashtray), var(--shadow-slip);
    outline: 1px solid var(--border-paper);
    outline-offset: -0.4rem;
    border-radius: 0.5rem;
    rotate: -0.7deg;
    transition: translate var(--duration-fast);
  }
  .occupations button:nth-child(even) { rotate: 0.6deg; }
  .occupations img { grid-row: 1 / -1; align-self: center; width: 100%; aspect-ratio: 5 / 4; object-fit: cover; }
  .occupations strong { align-self: end; font-size: var(--font-size-sheet-title); line-height: 1.1; color: var(--surface-passport-allied); font-style: italic; }
  .occupations span { align-self: start; font-weight: 500; font-size: var(--font-size-body); line-height: 1.25; font-family: var(--font-ui); }
  .occupations button[aria-pressed="true"] { outline: 0.16rem solid var(--surface-passport-allied); }
  .occupations button[aria-pressed="true"] strong::after { content: " ✓"; font-style: normal; color: var(--ink-stamp-soviet); }
  .occupations button:is(:hover, :focus-visible):not([aria-disabled]) { translate: 0 -0.15rem; outline: 0.16rem solid var(--ink-stamp-soviet); }
  .occupations button[aria-disabled] { cursor: not-allowed; }
  .occupations button[aria-disabled]:not([aria-pressed="true"]) { opacity: 0.67; }
</style>
