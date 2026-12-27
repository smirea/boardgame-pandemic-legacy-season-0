<script lang="ts">
  import { keypadsIssued, provideKeypads } from "#lib/cards/editions.ts";
  import type { PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Announcements, modalFocus, provideCovers, rememberTrigger, rememberVote, restoreTrigger, Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { tick, untrack } from "svelte";
  import { deriveAudioSnapshot, evaluationMusic } from "#lib/audio/contract.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { campaignMotion } from "#lib/motion/layout.svelte.ts";
  import { storyLine } from "#lib/story/reading.ts";
  import AliasChoice from "#lib/campaign/AliasChoice.svelte";
  import { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { PrintFailures, provideReplayPrints } from "#lib/cards/print.ts";
  import ThreatSpread from "#lib/cards/ThreatSpread.svelte";
  import { canRequest, isPresent } from "#lib/session/attendance.ts";
  import Booklets, { wardrobeControls } from "#lib/campaign/Booklets.svelte";
  import Briefing from "#lib/campaign/Briefing.svelte";
  import { fundingNote } from "./history.ts";
  import Funding from "#lib/campaign/Funding.svelte";
  import Lobby from "#lib/campaign/Lobby.svelte";
  import FieldFiles from "#lib/files/FieldFiles.svelte";
  import { pendingFile } from "#lib/files/documents.ts";
  import type { FileAnswer, Folder } from "./surfaces.ts";
  import GameBox from "#lib/packages/GameBox.svelte";
  import CharacterBuilder from "#lib/passports/CharacterBuilder.svelte";
  import TravelNotice from "#lib/passports/TravelNotice.svelte";
  import { trackTravel } from "#lib/passports/travel/arrivals.svelte.ts";
  import Briefcase from "#lib/resolution/Briefcase.svelte";
  import Resolution from "#lib/resolution/Resolution.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import type { Moment } from "#lib/session/presentation.ts";
  import type { Proposal } from "#lib/session/agreement.ts";
  import { canAdvance, narration, roomAuthor, type SessionView } from "#lib/session/session.svelte.ts";
  import TableTalk from "#lib/communication/TableTalk.svelte";
  import FieldGuide from "#lib/tutorial/FieldGuide.svelte";
  import { getGuide } from "#lib/tutorial/guide.svelte.ts";
  import { gameKeys } from "./gameKeys.ts";
  import GameTable from "./GameTable.svelte";
  import UndoVote from "./UndoVote.svelte";
  import VoteStrip from "./VoteStrip.svelte";
  import { passportForSeat } from "./seatHelpers.ts";
  import { signingOrder } from "#lib/session/agreement.ts";

  let { session, assets: shared, onmenu, onshortcuts, paused = false }: {
    paused?: boolean;
    session: SessionView;
    assets: DeskAssetBundle;
    onmenu?: () => void;
    onshortcuts?: () => void;
  } = $props();

  // The desk cache survives replay seeks. Only this mounted table owns its retry callbacks.
  const tableAssets = $derived({ ...shared, failures: new PrintFailures(printsCleared) });
  const assets = $derived({ ...shared, failures: new PrintFailures(printsCleared) });
  let root = $state<HTMLElement>();
  let desk = $state<ReturnType<typeof GameTable>>();
  const communication = $derived(desk?.communication());
  const covers = provideCovers();
  const view = $derived(session.view!);
  const keypads = $derived(keypadsIssued(view.campaign));
  provideKeypads(() => keypads);
  const palette = $derived(assets.palette);
  const report = $derived(desk?.pendingReport());
  const placingIncident = $derived(report?.dealing === false);
  const revealing = $derived(placingIncident || !!desk?.revealing());
  const decision = $derived(view.game?.pendingTop);
  const awaitingReveal = $derived(report?.dealing || revealing && (!!session.moment || !!decision || placingIncident || view.phase === "upkeep"));
  const moment = $derived(revealing ? undefined : session.moment);
  $effect.pre(() => {
    // A deferred briefcase can produce readings and setup decisions before the first Legacy face.
    const { readings, results, month, attempt } = view.campaign;
    const opening = view.phase === "lobby" || view.phase === "setup.legacy";
    const briefing = opening && (moment?.kind === "ready" || (moment?.kind === "reading" && (moment.reading.kind === "legacy" || moment.reading.ref === "campaign/intro"))
      || (attempt === 1 && readings.some(r => (r.kind === "legacy" || r.ref === "campaign/intro") && r.month === month && r.gameIndex === results.length)));
    const reading = moment?.kind === "reading" ? moment.reading
      : briefing && moment && moment.kind !== "ready" ? readings.at(-1) : undefined;
    const hint = reading && storyLine(reading.ref, moment?.kind === "reading" ? moment.line : 0)?.beat.moodHint;
    const accent = moment?.kind === "tally" ? evaluationMusic(moment.report.result.evaluation)
      : hint === "confrontation" || hint === "epilogue" || (hint === "infiltration" && reading?.kind === "box") ? hint : undefined;
    const score = deriveAudioSnapshot(view, accent, opening && !briefing);
    untrack(() => soundscape.syncState(score));
  });
  const fileBallot = $derived.by(() => {
    const mine = session.ballots.find(b => b.player === session.player);
    if (mine?.type === "DECIDE" && mine.answer.t === pendingFile(view)?.t) return mine.answer;
  });
  const proposals = $derived.by(() => {
    const form = pendingFile(view);
    if (!form || !session.ballots.length) return [];
    return session.ballots.flatMap(b => {
      if (b.player === session.player || b.type !== "DECIDE" || b.answer.t !== form.t) return [];
      const { name, seat } = roomAuthor(session, b.player);
      return seat ? [{ name, color: passportForSeat(view, seat), answer: b.answer }] : [];
    });
  });
  const seatStatus = $derived.by(() => {
    const room = session.attendance;
    if (!room) return null;
    if (room.request) return "Seat request";
    if (view.table.seats.some((s) => s.player === session.player && canRequest(room, s, session.player))) return "Return to seat";
    const away = view.table.seats.filter((s) => !isPresent(room, s.player));
    return away.length ? `${away.length} away · Seats` : null;
  });
  let seatOpener: HTMLButtonElement | undefined;
  function openSeats(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    seatOpener = event.currentTarget;
    onmenu?.();
  }
  function coverReturn() {
    return root?.querySelector<HTMLElement>(".attendance") ??
      root?.querySelector<HTMLElement>('.peek [aria-label="Table menu"], .cover [data-lobby-menu]') ??
      root?.querySelector<HTMLElement>('.cover :is([data-briefing-step]:enabled, [data-open-passport], [data-turn], [aria-label="Passports"] .close, [data-review]):not([inert] *, [hidden] *, [hidden])') ??
      root?.querySelector<HTMLElement>('.cover [aria-label="Occupation"] button[aria-pressed="true"]:not([aria-disabled], [inert] *)') ??
      root?.querySelector<HTMLElement>(".cover .book .exit:enabled:not([inert] *)") ??
      root?.querySelector<HTMLElement>(".cover [data-vote-return]:not([inert] *)");
  }
  $effect.pre(() => {
    if (paused) return;
    void session.attendance;
    void view.table.seats;
    const origin = seatOpener ?? root?.querySelector<HTMLButtonElement>("[data-seat-menu]:focus");
    seatOpener = undefined;
    if (!origin) return;
    if (guide?.handbook) {
      handbook.trigger = origin;
      return;
    }
    void tick().then(() => {
      if (paused || (inspecting && !undoVote) || !root?.isConnected) return;
      if (origin.isConnected && !origin.closest("[inert]")) return restoreTrigger(origin);
      if (undoVote) {
        restoreTrigger(root.querySelector<HTMLElement>('[data-testid="undo-vote"] button:enabled, .undo-menu button'));
        return;
      }
      if (!covered && !upkeep) {
        restoreTrigger(null, { prefer: () => {
          desk?.focusMenu();
          return true;
        } });
        return;
      }
      restoreTrigger(coverReturn());
    });
  });
  let inventory = $state(false);
  let folder = $state<Folder>();
  const guide = getGuide();
  const undoVote = $derived(!session.readOnly && view.table.undoVote);
  const files = modalFocus(() => !!folder);
  const handbook = modalFocus(() => !!guide?.handbook, undefined, {
    fallback: () => {
      if (!root?.isConnected || paused || inspecting) return;
      const target = root.querySelector<HTMLElement>("[data-tip-guide]:not([inert] *)") ??
        root.querySelector<HTMLElement>("[data-field-guide]:not([inert] *), [data-orders] [data-vote-return]:not([inert] *)") ??
        coverReturn();
      target?.focus({ preventScroll: true });
    },
  });
  function keepGuideFocus(event: FocusEvent) {
    if (event.relatedTarget) return;
    // A page turn can disable the focused arrow and leave shortcuts aimed at the table.
    void tick().then(() => {
      if (guide?.handbook && document.activeElement === document.body) {
        handbook.element?.focus({ preventScroll: true });
      }
    });
  }
  function onfiles(section: Folder) {
    folder = section;
  }
  let booklets = $state<PassportColor>();
  const settling = $derived(awaitingReveal || (view.phase === "setup.events" || view.phase === "over" ||
    view.phase === "finished" || (moment?.kind === "ready" && moment.destination === "upkeep")) && desk?.resolving());
  export function replaySettling() {
    return settling || desk?.turnPending() || !!folder || !!guide?.handbook;
  }
  const surfaces = {
    trials: "briefing", reading: "briefing", handling: "briefing", ready: "briefing",
    scratch: "briefing", mark: "briefing", tally: "tally", annual: "annual",
  } as const satisfies Record<Moment["kind"], "briefing" | "tally" | "annual">;
  const stage = $derived.by(() => {
    if (awaitingReveal || (moment?.kind === "ready" && settling)) return null;
    if (moment) return surfaces[moment.kind];
    if (inventory) return "inventory";
    if (booklets && view.game) return "passports";
    if (decision?.t === "forecast" && view.viewerSeat && decision.cards.length) return "forecast";
    if (decision?.t === "door14-briefcase") return "briefcase";
    if (pendingFile(view)) return "decision";
    if (decision) return decision.t === "create-aliases" ? "forge" : null;
    if (settling) return null;
    if (view.phase === "over" || view.phase === "upkeep" || view.phase === "finished") return view.phase;
    if (view.phase === "lobby" || view.phase === "setup.events" || view.phase === "setup.aliases") return view.phase;
    return null;
  });
  let aside = $state(false);
  const moving = campaignMotion(() => session, () => root, () => [stage, aside], () => soundscape.prefersReduced);
  let handoff: "setup.threat" | "upkeep" | undefined;
  $effect.pre(() => {
    const current = session.moment;
    if (handoff && !current && view.phase === handoff && moving() && !session.readOnly) {
      untrack(() => soundscape.playFoley(session.mode === "solo" ? "ui-confirm" : "consensus-vote"));
    }
    handoff = current?.kind === "ready" ? (current.destination === "setup" ? "setup.threat" : "upkeep") : undefined;
  });
  const travel = trackTravel(() => session);
  let reviewing = $state(false);
  const vote = $derived(stage === "forge" ? reviewing : session.ballots.length > 0 || moment?.kind === "ready" || stage === "briefcase" || stage === "decision" ||
    (!moment && !decision && (view.phase === "lobby" || view.phase === "setup.events" || view.phase === "over" || view.phase === "upkeep")));
  let back = $state<HTMLButtonElement>();
  rememberTrigger(() => aside, { returnButton: () => back });
  rememberTrigger(() => !!booklets || inventory);
  $effect(() => {
    if (aside || inventory) back?.focus({ preventScroll: true });
  });
  let resolution = $state<ReturnType<typeof Resolution>>();
  const upkeep = $derived(stage === "upkeep" && !aside ? resolution?.upkeepMap() : undefined);
  const covered = $derived(stage !== null && !aside && !upkeep);
  const briefing = $derived(!session.readOnly && (report?.dealing || (awaitingReveal && (!!session.moment || (!!decision && !placingIncident))) ||
    stage === "briefing" || stage === "tally" || stage === "upkeep" ||
    stage === "annual" || stage === "over" || stage === "finished" || stage === "setup.events" || stage === "setup.aliases" ||
    stage === "forge" || stage === "decision" || stage === "forecast" || stage === "lobby"));
  function nextOrder() {
    if (decision?.t === "room-choice") {
      return root?.querySelector<HTMLElement>(".blueprint .room:has(.acting)") ??
        root?.querySelector<HTMLElement>("[data-orders] .go:enabled");
    }
    return root?.querySelector<HTMLElement>("[data-orders] .go:enabled, [data-orders] [data-decision]:enabled, [data-deck-action]:enabled");
  }
  const beforeBriefing = rememberTrigger(() => briefing, {
    returnButton: () => root?.querySelector<HTMLElement>("[data-orders] [data-vote-return]") ?? undefined,
    prefer: () => {
      if (covered || paused || inspecting) return false;
      if (desk?.focusOrderSheet()) return true;
      if (desk?.focusReveals()) return true;
      if (!decision && view.phase !== "playing.surveillance") return false;
      if (decision?.t === "room-choice" && decision.seat !== view.viewerSeat) return false;
      const target = nextOrder();
      if (!target) return false;
      target.focus({ preventScroll: true });
      return target === document.activeElement;
    },
    fallback: () => {
      if (covered || paused || inspecting) return;
      if (desk?.focusOrderSheet()) return;
      const target = nextOrder() ??
        root?.querySelector<HTMLElement>(".blueprint .room:has(.acting), [data-orders] .row:enabled, [data-orders] [data-vote-return]");
      target?.focus({ preventScroll: true });
    },
  });
  $effect(() => {
    if (!briefing || !(covered || !!upkeep) || !root || paused || inspecting || undoVote) return;
    if (beforeBriefing.current?.matches("[data-orders] [data-vote-return]")) beforeBriefing.current = null;
    void moment;
    void session.revision;
    void session.status;
    const focus = document.activeElement;
    if (focus === document.body || focus?.closest(".base[inert]") || focus?.matches("[data-scratch-status], .cover .surface [data-vote-return], .cover [data-briefing-step]:disabled")) {
      const target = root.querySelector<HTMLElement>(".cover .advance, [data-scratch]:enabled, [data-scratch-next]:enabled, [data-briefing-step]:enabled:not([hidden] *)") ??
        root.querySelector<HTMLElement>("[data-scratch-status], .cover .surface [data-vote-return]");
      target?.focus({ preventScroll: true });
    }
  });
  const inspecting = $derived(!!folder || !!guide?.handbook || !!communication?.inspecting);
  const replayFiles = $derived(session.readOnly && (stage === "lobby" || stage === "forge" || stage === "setup.aliases"));
  $effect.pre(() => {
    if (!replayFiles) return;
    void session.revision;
    folder = undefined;
    return () => {
      folder = undefined;
    };
  });
  const inspect = $derived(stage !== null && stage !== "lobby");
  const returnTo = $derived.by(() => {
    if (moment?.kind === "scratch" || moment?.kind === "mark") return "passport";
    if (moment?.kind === "ready" && moment.destination === "upkeep") return "debrief";
    if (moment?.kind === "handling") {
      if (moment.task.kind === "quarantine") return "quarantine";
      if (moment.task.kind === "expose") return "exposure";
      if (moment.task.kind === "mark") return moment.task.sticker === "bug" ? "Bug" : "Control Center";
      if (moment.task.kind === "destroy") {
        const loss = moment.task;
        if (loss.item === "card") return "card";
        if (loss.item === "restrictions" || loss.item === "objectives") return loss.label;
        if (loss.item === "infection") return "Infection card";
        if (loss.item === "blanks") return loss.count === 1 ? "card" : "cards";
        if (loss.item === "legacy-deck") return "Legacy deck";
      }
      return moment.task.kind === "door" ? "dossier" : "box";
    }
    switch (stage) {
      case "upkeep": return "budget";
      case "finished": case "annual": return "review";
      case "briefcase": return "briefcase";
      case "decision": return "form";
      case "forecast": return "Forecast";
      case "setup.events": return "funding";
      case "forge": case "setup.aliases": return "aliases";
      case "over": case "tally": return "report";
      default: return "briefing";
    }
  });
  $effect(() => {
    void stage;
    untrack(() => { aside = false; });
  });
  $effect(() => {
    void session.revision;
    if (session.readOnly) untrack(() => { booklets = undefined; });
  });
  $effect(() => {
    const clear = !view.game || !!moment;
    if (clear) untrack(() => { inventory = false; booklets = undefined; });
  });

  rememberVote(() => root, () => [session.ballots, session.status]);

  function orderThreats(order: string[]) {
    session.send({ type: "DECIDE", player: view.viewer, answer: { t: "forecast", order } });
  }

  const replayCover = $derived(session.readOnly && !moment && !inventory && !booklets && stage !== "finished");
  provideReplayPrints(() => replayCover ? assets.failures : undefined);
  const failures = $derived(covered || (replayCover && !!upkeep) ? assets.failures : tableAssets.failures);
  const showRetry = $derived(!folder && !guide?.handbook && !paused && failures.size > 0);

  function printsCleared(list: PrintFailures) {
    if (list !== failures || !root?.querySelector(".print-retry :focus")) return;
    const target = root?.querySelector<HTMLElement>('[role="dialog"]:not([inert], [inert] *), section.aim button') ??
      root?.closest(".playback")?.querySelector<HTMLInputElement>('.bge-transport input[type="range"]') ??
      root?.querySelector<HTMLElement>('button[aria-label$="Table menu"]:not([inert] *), .cover button:enabled:not([inert] *)');
    target?.focus({ preventScroll: true });
  }

  function propose(answer: FileAnswer) {
    session.send({ type: "DECIDE", player: view.viewer, answer });
  }

  function agree(choice: Proposal) {
    if (choice.type === "ADVANCE") session.advance(session.revision);
    else if (choice.type === "DECIDE" && desk && !stage) desk.commit({ ...choice, player: view.viewer });
    else session.send({ ...choice, player: view.viewer });
  }

  // A fast second press can reach an unrelated control beneath a dismissed reading.
  let lastAdvance: { x: number; y: number; at: number; pointer?: number } | undefined;
  let repeatedPress = false;
  function checkPress(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0) return;
    const advancing = event.target instanceof Element && event.target.closest("[data-story-advance]");
    repeatedPress = !!lastAdvance && event.timeStamp - lastAdvance.at < (advancing ? 200 : 500) &&
      Math.hypot(event.clientX - lastAdvance.x, event.clientY - lastAdvance.y) <= 8;
    if (repeatedPress) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    lastAdvance = advancing
      ? { x: event.clientX, y: event.clientY, at: event.timeStamp, pointer: event.pointerId } : undefined;
  }

  function checkRelease(event: PointerEvent) {
    // A peer can remove the button before its click fires.
    if (event.type === "pointercancel" && event.isPrimary) repeatedPress = false;
    if (lastAdvance?.pointer !== event.pointerId) return;
    lastAdvance.pointer = undefined;
    if (event.type === "pointercancel") lastAdvance = undefined;
    else if (event.isPrimary && event.button === 0 && !repeatedPress) lastAdvance.at = event.timeStamp;
  }

  function checkClick(event: MouseEvent) {
    if (!event.detail || !repeatedPress) return;
    repeatedPress = false;
    event.preventDefault();
    event.stopPropagation();
  }

  const hotkey = gameKeys(() => paused ? undefined : root, {
    pan: key => desk?.pan(key),
    fitMap: () => desk?.fitMap(),
    help: untrack(() => onshortcuts),
    notify: hint => session.notify(hint),
  });

  function key(e: KeyboardEvent) {
    if (undoVote || paused || e.defaultPrevented || e.repeat || e.key !== "Escape") return;
    if (covers.closeTop() || desk?.dismissTop()) {
      e.preventDefault();
      return;
    }
    if (stage === "passports" || !inspect) return;
    e.preventDefault();
    if (inventory) inventory = false;
    else aside = !aside;
  }
</script>

<svelte:document onkeydown={session.readOnly || undoVote ? undefined : hotkey} />
<svelte:window onkeydown={key} onpointerupcapture={checkRelease} onpointercancelcapture={checkRelease} />

<div class="campaign" data-running={moving() ? "" : undefined} data-choreography bind:this={root}
  onpointerdowncapture={checkPress} onclickcapture={checkClick}
  {@attach feedback("Campaign", () => ({ stage, month: view.campaign.month, phase: view.phase }))}>
  {#if replayFiles || (inspect && stage !== "passports" && (stage !== "forge" || aside))}
    {const reader = $derived(narration(session))}
    <div class={['peek', { docked: !!upkeep, aside, signing: stage === "forge" && !aside }]} inert={inspecting || !!undoVote}>
      {#if reader && !aside && moment?.kind !== "reading"}
        <span class="reader" role="status" data-ping="story:narrator">Narration Master · {reader.label}</span>
      {/if}
      {#if aside && view.campaign.month && (view.phase === "lobby" || view.phase === "setup.legacy")}
        <span class="funding" data-response data-ping="hud:funding">{fundingNote(view.campaign) ?? `Funding ${view.campaign.funding}`}</span>
      {/if}
      {#if replayFiles && guide}
        <button type="button" hidden={aside} data-ping="hud:guide" onclick={(event) => {
          handbook.trigger = event.currentTarget;
          guide.showHandbook(stage === "setup.aliases" || view.campaign.month ? "characters" : "concepts");
        }}>Field guide</button>
      {/if}
      {#if replayFiles || (aside && !view.game)}
        <button type="button" hidden={aside && !!view.game} data-ping="hud:files" onclick={(event) => { files.trigger = event.currentTarget; onfiles("intelligence"); }}>Field files</button>
      {/if}
      {#if inspect}
        <button bind:this={back} type="button" data-ping={!aside ? "hud:board" : stage === "forecast" ? "hud:forecast" : undefined} onclick={() => { if (inventory) inventory = false; else aside = !aside; }}>{inventory ? "Close box" : aside ? `Return to ${returnTo}` : "Inspect board"} · Esc</button>
      {/if}
      {#if onmenu && !aside && stage !== "finished"}<button type="button" onclick={openSeats} aria-label="Table menu">☰</button>{/if}
    </div>
  {/if}
  <TableTalk {session} {palette} surface={communication?.surface} hidden={inspecting}
    onreset={!covered && !inspecting && desk?.mapMoved() ? () => desk?.fitMap() : undefined}
    writing={!covered && !!communication?.writing} sequence={covered}>
    {#snippet children(marks)}
      <div class={['base', { docked: !!upkeep }]} data-ping-fallback="hud:board" data-ping-no-feedback inert={!!undoVote || covered || !!folder || !!guide?.handbook}>
        <GameTable bind:this={desk} {upkeep} {marks} {session} assets={tableAssets} {covered} obscured={!!undoVote || paused || !!folder || !!guide?.handbook} onmenu={onmenu && openSeats} {onfiles} {seatStatus} onbox={stage && !inventory ? undefined : () => inventory = true} onpassport={stage ? undefined : (seat) => booklets = passportForSeat(view, seat)} passive={settling || stage !== null || session.readOnly} />
      </div>
    {/snippet}
  </TableTalk>
  {#if stage}
    <div class={['cover', { docked: !!upkeep, aside }]} data-motion-hidden={aside ? "" : undefined} inert={!!undoVote || aside || !!folder || !!guide?.handbook}>
      {#key stage}
        <div class={['surface', { replayForge: replayFiles && stage === "forge" }]} inert={replayCover} data-replay-cover={replayCover ? "" : undefined}>
          {#if stage === "tally" || stage === "annual" || stage === "over" || stage === "finished" || stage === "upkeep"}
            <Resolution bind:this={resolution} {session} {palette} {onmenu} />
          {:else if moment}
            <Briefing {session} {assets} {moment} paused={paused || aside || inspecting} />
          {:else if inventory}
            <GameBox {view} {palette} task={{ kind: "inventory" }} />
          {:else if stage === "passports" && booklets}
            <Booklets {view} {palette} color={booklets} controls={wardrobeControls(session, view, booklets)}
              onclose={() => booklets = undefined} />
          {:else if stage === "briefcase"}
            <Briefcase {view} {session} {palette} initial oncommand={canAdvance(session) ? cmd => session.send(cmd) : undefined} />
          {:else if stage === "forecast"}
            <div class="forecast" tabindex="-1" data-vote-return>
              <ThreatSpread {view} stock={assets}
                liveStage={session.liveStage?.kind === "forecast" ? session.liveStage : null}
                onstage={canAdvance(session) ? stage => session.setLiveStage(stage) : undefined}
                onorder={canAdvance(session) ? orderThreats : undefined} />
            </div>
          {:else if stage === "lobby"}
            <Lobby {session} {view} {palette} onmenu={onmenu && openSeats} onfiles={() => onfiles("intelligence")} />
          {:else if stage === "decision"}
            <div class={['paperwork', { group: session.mode !== "solo" }]}>
              <FieldFiles {view} {palette} section="decision" ballot={fileBallot} {proposals} solo={session.mode === "solo"}
                onanswer={canAdvance(session) ? propose : undefined} />
            </div>
          {:else if decision?.t === "create-aliases"}
            <CharacterBuilder {palette} live={{
              session, decision,
              seats: signingOrder(view),
              onstepaside: () => aside = true,
              onreview: visible => reviewing = visible,
            }} />
          {:else if stage === "setup.events"}
            <Funding {session} {view} {assets} />
          {:else if stage === "setup.aliases"}
            <AliasChoice {session} {view} {assets} />
          {/if}
        </div>
      {/key}
    </div>
  {/if}
  {#if folder}
    <div class="records" data-replay-inspection inert={!!undoVote}>
      <Scrim bind:element={files.element} label="Field files" onclose={() => folder = undefined} rise>
        <div class="files" data-ping-fallback="hud:files" data-ping-no-feedback>
          <FieldFiles view={desk?.visibleView() ?? view} infections={desk?.visibleStock()?.infections} {palette} section={folder} onnavigate={onfiles} onclose={() => folder = undefined} />
        </div>
      </Scrim>
    </div>
  {/if}
  {#if guide?.handbook}
    <div class="records" data-replay-inspection inert={!!undoVote}>
      <Scrim bind:element={handbook.element} label="Field guide" onclose={() => guide.closeHandbook()} rise>
        <div class="handbook" data-ping-fallback="hud:guide" data-ping-no-feedback onfocusout={keepGuideFocus}>
          <FieldGuide {palette} initial={guide.handbook} onclose={() => guide.closeHandbook()} />
        </div>
      </Scrim>
    </div>
  {/if}
  {#if vote && !settling && !aside && !folder && !guide?.handbook && session.mode !== "solo"}
    <div class={['votes', { inplay: !stage }]} inert={inspecting || !!undoVote}><VoteStrip {session} {view} {palette} onagree={agree} /></div>
  {/if}
  {#if onmenu && seatStatus && (covered || !!upkeep || !!undoVote)}
    <button type="button" class={['attendance', { 'over-top': !!undoVote }]} hidden={!undoVote && (!!folder || !!guide?.handbook)} inert={inspecting && !undoVote} data-preview data-seat-menu onclick={openSeats}>{seatStatus}</button>
  {/if}
  {#if undoVote && onmenu}
    <div class="undo-menu" data-preview>
      <button type="button" onclick={openSeats} aria-label="Table menu" data-seat-menu>☰</button>
    </div>
  {/if}
  {#if travel.current}
    {#key travel.current}
      <TravelNotice visit={travel.current} {palette} reduced={soundscape.prefersReduced} paused={paused || revealing || stage !== null || inspecting || !!undoVote || !!folder || !!guide?.handbook || !!booklets || inventory} busy={travel.busy} focusMenu={() => desk?.focusMenu()} onfinish={travel.advance} />
    {/key}
  {/if}
  {#if undoVote}
    <Scrim kind="top" label="Undo vote" modal restoreFocus>
      <UndoVote {session} {view} {palette} vote={undoVote} />
    </Scrim>
  {/if}
  {#if showRetry}
    {const raised = $derived(covered || inspecting || (replayCover && !!upkeep))}
    <div class={['print-retry', { raised }]} data-preview>
      {@render printNotice(failures, undefined, !raised)}
    </div>
  {/if}
  <div class="notice" data-session-notice data-preview>
    <Announcements toasts={session.toasts} />
  </div>
</div>

<style>
  .campaign, .base, .cover, .surface { position: absolute; inset: 0; }
  /* The dock can narrow the map without changing the layout of the whole campaign. */
  .campaign {
    isolation: isolate; overflow: hidden; container: campaign / size;
    --budget-width: clamp(20rem, calc(var(--screen-width) * 0.45), 30rem);
    --table-side: 15.25rem; --table-top: 4.5rem; --table-hand: 10.25rem;
  }
  @container campaign (width < 84rem) or (height < 49rem) {
    .base, .votes, .peek { --table-side: 13.75rem; --table-top: 7.25rem; --table-hand: 7.5rem; }
    .handbook { height: calc(100cqh - var(--space-6)); padding-top: var(--space-10); }
  }
  .base { z-index: 0; }
  .base.docked { right: calc(var(--budget-width) - 14rem); }
  .peek.docked { right: calc(var(--budget-width) + var(--space-6)); }
  .cover.docked {
    left: auto;
    width: calc(var(--budget-width) + var(--space-5));
    background: var(--surface-desk);
    pointer-events: none;
  }
  .cover { z-index: var(--z-cover); background: color-mix(in srgb, var(--surface-desk) 92%, transparent); visibility: visible; transition: opacity 260ms var(--ease-mechanical), visibility 0s; }
  .cover.aside { opacity: 0; pointer-events: none; visibility: hidden; transition: opacity 260ms var(--ease-mechanical), visibility 0s linear 260ms; }
  .surface { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; }
  .replayForge :global(button.inspect) { display: none; }
  .records { position: absolute; inset: 0; z-index: var(--z-menu); }
  .forecast { width: min(95%, 104rem); height: min(72cqh, 44rem); }
  .files { width: min(88rem, 100cqw - 2rem); height: min(52rem, 88cqh); }
  .handbook { width: min(86rem, 100cqw - 2rem); }
  .paperwork { position: absolute; inset: 0 0 var(--space-3); }
  .paperwork.group { bottom: 6.25rem; }
  .peek { position: absolute; top: var(--space-3); right: var(--space-4); z-index: var(--z-menu); display: flex; gap: var(--space-1); }
  .peek.signing { left: var(--space-4); right: auto; }
  .peek.aside { top: 5.75rem; right: 17rem; }
  .reader { display: flex; align-items: center; padding-inline: var(--space-3); background: var(--surface-desk); color: var(--light-window); }
  .funding { display: flex; align-items: center; padding-inline: var(--space-3); background: var(--surface-manila); color: var(--ink-paper); font-variant-numeric: tabular-nums; font-weight: 700; }
  button { padding: var(--space-2) var(--space-3); background: var(--surface-desk); cursor: pointer; }
  button:hover { color: var(--signal-attention); }
  .votes { position: absolute; bottom: var(--space-4); left: 50%; width: max-content; max-width: 95%; transform: translateX(-50%); z-index: var(--z-menu); }
  .votes.inplay { bottom: 12.5rem; max-width: calc(100% - 36rem); animation: uncover 200ms ease-out; }
  @container campaign (width < 84rem) or (height < 49rem) {
    .peek.aside { top: calc(var(--table-top) + var(--space-2)); right: var(--table-side); }
    .peek button { min-width: var(--touch-target, 0rem); min-height: var(--touch-target, 0rem); padding-inline: var(--space-2); }
    .peek:not(.aside) { max-width: calc(100% - 9rem); flex-wrap: wrap; justify-content: end; }
    .peek .reader { font-size: var(--font-size-label); }
    .votes.inplay {
      bottom: calc(var(--table-hand) + var(--space-2));
      left: calc((100% - var(--table-side)) / 2); max-width: calc(100% - var(--table-side) - 1rem);
    }
  }
  .attendance { position: absolute; left: var(--space-4); top: 4.5rem; z-index: var(--z-menu); color: var(--ink-paper); background: var(--surface-saffron); box-shadow: var(--shadow-slip); }
  .attendance.over-top { z-index: var(--z-host); }
  .undo-menu { position: absolute; top: var(--space-3); right: var(--space-4); z-index: var(--z-host); display: flex; gap: var(--space-1); }
  .attendance:hover { color: var(--ink-paper); background: var(--surface-manila); }
  .print-retry { position: absolute; top: 8.5rem; left: var(--space-3); z-index: var(--z-hud); box-shadow: var(--shadow-slip); }
  .campaign:not(:has(:global(section.aim))) .print-retry.raised { top: var(--space-1); left: 50%; translate: -50% 0; z-index: var(--z-host); }
  .notice { position: absolute; inset: 0; pointer-events: none; z-index: var(--z-host); }
  .notice:popover-open { position: fixed; width: 100%; height: 100%; margin: 0; padding: 0; border: none; background: transparent; }
  .notice :global(.bge-toasts) { max-width: 30rem; }
  .notice :global(.bge-toasts > div) { font-size: var(--font-size-body); overflow-wrap: anywhere; box-shadow: var(--shadow-slip); }
  @keyframes uncover { from { opacity: 0; } }
</style>
