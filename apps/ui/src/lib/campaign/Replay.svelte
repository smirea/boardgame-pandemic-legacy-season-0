<script lang="ts">
  import { formatReplayClock, REPLAY_SPEEDS } from "@stefan.inc/boardgame-engine";
  import { isModalOpen, isTyping } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { ReplayTransport } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, tick, untrack } from "svelte";
  import { tableRoot } from "./tableRoot.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { provideDeckSettings } from "#lib/cards/editionContext.svelte.ts";
  import { watchPackageTransfers } from "#lib/packages/motion.svelte.ts";
  import { registerReplayFeedback } from "#lib/feedback.ts";
  import Campaign from "#lib/game/Campaign.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import { replayTurn, type LoadedReplay } from "#lib/session/replay.ts";
  import { recordedResult } from "#lib/session/replays.ts";
  import { ReplaySessionView } from "#lib/session/replay.svelte.ts";
  import { LS } from "#lib/storage.ts";
  import { getGuide, provideSessionGuide } from "#lib/tutorial/guide.svelte.ts";

  let { replay, assets, initialFrame = 0, persist = false, onframe, onexit }: {
    replay: LoadedReplay;
    assets: DeskAssetBundle;
    initialFrame?: number;
    persist?: boolean;
    onframe?: (frame: number) => void;
    onexit: () => void;
  } = $props();

  const session = new ReplaySessionView();
  provideDeckSettings(() => session.view, untrack(() => !persist));
  const transferring = watchPackageTransfers();
  if (untrack(() => persist)) {
    const savedSpeed = LS.get("replay", { speed: 1, panel: true, bubbles: true }).speed;
    if (REPLAY_SPEEDS.includes(savedSpeed as (typeof REPLAY_SPEEDS)[number])) {
      session.playbackRate = savedSpeed;
    }
  }
  const preferences = getGuide();
  const guide = provideSessionGuide(() => session, { review: true });
  guide.enabled = preferences?.enabled ?? true;
  const total = $derived(replay.frames.length - 1);
  const mountCampaign = tableRoot(table);
  let campaign = $state.raw<ReturnType<typeof Campaign>>();
  const startFrame = untrack(() => Math.max(0, Math.min(replay.frames.length - 1, initialFrame)));
  let frame = $state(startFrame);
  let playing = $state(false);
  const speed = $derived(session.playbackRate);
  const current = $derived(replay.frames[frame]!);
  const turnNumber = $derived(replayTurn(current.world) ?? (frame === total ? recordedResult(replay.record, current.world)?.turns : 0) ?? 0);
  const step = $derived(replay.record.steps[current.step - 1]);
  const elapsed = $derived((step?.at ?? replay.record.startedAt) - replay.record.startedAt);
  let epoch = $state(0);

  function seek(next: number, mode: "jump" | "step" | "play" = "jump") {
    next = Math.max(0, Math.min(total, next));
    const focused = document.activeElement;
    const transport = next < frame && focused?.closest(".bge-transport");
    if (transport) void tick().then(() => {
      if (!focused?.isConnected && document.activeElement === document.body) {
        transport.querySelector<HTMLInputElement>("input[type=range]")?.focus({ preventScroll: true });
      }
    });
    if (mode !== "play") guide.closeHandbook();
    if (mode !== "play" || next === total) playing = false;
    const adjacent = mode !== "jump" && next === frame + 1;
    if (!adjacent) epoch++;
    frame = next;
    session.setFrame(replay.frames[next]!, next, adjacent);
    onframe?.(next);
  }

  // The transport sends steps, End and slider input through the same onseek callback.
  let stepping = false;
  function transportClick(event: MouseEvent) {
    stepping = event.target instanceof Element && !!event.target.closest('[data-testid="step-forward"]');
  }

  function transportSeek(next: number) {
    seek(next, stepping ? "step" : "jump");
    stepping = false;
  }

  function toggle() {
    if (frame === total) seek(0);
    playing = !playing;
  }

  function turn(direction: -1 | 1) {
    const turns = replay.markers.filter((marker) => marker.kind === "turn");
    const jump = direction === 1 ? turns.find((m) => m.frame > frame) : turns.findLast((m) => m.frame < frame);
    seek(jump?.frame ?? (direction === 1 ? total : 0));
  }

  function key(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || isTyping(event) || (guide.handbook && event.target === document.body)) return;
    if (event.key === " ") {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isModalOpen()) return;
      event.preventDefault();
      toggle();
      return;
    }
    if (event.target instanceof HTMLElement) {
      if (event.target.closest("input, select, textarea, [data-replay-inspection]")) return;
      const button = event.target.closest("button");
      if (button && !button.closest(".bge-transport")) return;
    }
    switch (event.key) {
      case "ArrowLeft": seek(frame - 1); break;
      case "ArrowRight": seek(frame + 1, "step"); break;
      case "ArrowUp": turn(-1); break;
      case "ArrowDown": turn(1); break;
      case "Home": seek(0); break;
      case "End": seek(total); break;
      default: return;
    }
    event.preventDefault();
  }

  untrack(() => session.setFrame(replay.frames[startFrame]!, startFrame, false));
  $effect(() => {
    const rate = speed;
    untrack(() => soundscape.hushForReplay(rate));
    if (!playing || transferring() || campaign?.replaySettling()) return;
    const moment = current.moment;
    const ms = moment?.kind === "reading" ? Math.max(3200, Math.min(12000, moment.reading.text.length * 45))
      : moment?.kind === "tally" || moment?.kind === "annual" || (!moment && session.view?.phase === "over") ? 5200
      : moment?.kind === "trials" || (moment?.kind === "handling" && moment.step === "delivery") ? 4200 : 1500;
    const timer = setTimeout(() => seek(frame + 1, "play"), ms / rate);
    return () => clearTimeout(timer);
  });
  const unregisterFeedback = registerReplayFeedback(() => ({
    session,
    loaded: replay,
    meta: {
      id: replay.record.id,
      frame,
      total,
      step: current.step,
      playing,
      speed,
      markersCount: replay.markers.length,
    },
  }));
  onDestroy(() => {
    unregisterFeedback();
    session.dispose();
    soundscape.hushForReplay(1);
  });
</script>

{#snippet table()}
  <Campaign bind:this={campaign} {session} {assets} />
{/snippet}

<svelte:document onkeydown={key} />
<div class="playback" {@attach feedback("Replay", () => ({ frame, total, playing }))}>
  {#key epoch}
    <div class="screen" {@attach mountCampaign}></div>
  {/key}
  <div class="controls" data-preview>
    <ReplayTransport {frame} {total} {playing} {speed} markers={replay.markers.filter(marker => marker.frame <= frame)} turn={turnNumber}
      clock={formatReplayClock(elapsed)} onclickcapture={transportClick} onseek={transportSeek} onplay={toggle} onturn={turn}
      onspeed={() => {
        const nextSpeed = REPLAY_SPEEDS[(REPLAY_SPEEDS.findIndex((v) => v === speed) + 1) % REPLAY_SPEEDS.length]!;
        session.playbackRate = nextSpeed;
        if (persist) {
          const prefs = LS.get("replay", { speed: 1, panel: true, bubbles: true });
          LS.set({ replay: { ...prefs, speed: nextSpeed } });
        }
      }} />
    <button type="button" onclick={onexit}>Close replay</button>
  </div>
</div>

<style>
  .playback, .screen { position: absolute; inset: 0; }
  .screen { bottom: var(--space-14); }
  .controls { position: absolute; inset: auto 0 0; height: var(--space-14); background: var(--surface-chrome); }
  .controls :global(.bge-transport) { right: 9rem; }
  .controls > button { position: absolute; inset: 0 0 0 auto; width: 9rem; background: var(--surface-desk); cursor: pointer; }
  .controls > button:hover { color: var(--signal-attention); }
</style>
