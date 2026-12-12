<script lang="ts">
  import { formatReplayClock, REPLAY_SPEEDS } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { ReplayTransport } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Campaign from "#lib/game/Campaign.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import type { LoadedReplay } from "#lib/session/replay.ts";
  import { recordedResult } from "#lib/session/replays.ts";
  import { ReplaySessionView } from "#lib/session/replay.svelte.ts";
  import { getGuide, provideSessionGuide } from "#lib/tutorial/guide.svelte.ts";

  let { replay, assets, onexit }: {
    replay: LoadedReplay;
    assets: DeskAssetBundle;
    onexit: () => void;
  } = $props();

  const session = new ReplaySessionView();
  const preferences = getGuide();
  const guide = provideSessionGuide(() => session, { review: true });
  guide.enabled = preferences?.enabled ?? true;
  const total = $derived(replay.frames.length - 1);
  let frame = $state(0);
  let playing = $state(false);
  const speed = $derived(session.playbackRate);
  const current = $derived(replay.frames[frame]!);
  const step = $derived(replay.record.steps[current.step - 1]);
  const elapsed = $derived((step?.at ?? replay.record.startedAt) - replay.record.startedAt);
  let epoch = $state(0);

  function seek(next: number, live = false) {
    next = Math.max(0, Math.min(total, next));
    if (!live || next === total) playing = false;
    const adjacent = next === frame + 1;
    if (!adjacent) epoch++;
    frame = next;
    session.setFrame(replay.frames[next]!, next, adjacent);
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
    if (event.defaultPrevented || (event.target instanceof HTMLElement && event.target.closest("button, input, select, textarea"))) return;
    switch (event.key) {
      case " ": toggle(); break;
      case "ArrowLeft": seek(frame - 1); break;
      case "ArrowRight": seek(frame + 1); break;
      case "ArrowUp": turn(-1); break;
      case "ArrowDown": turn(1); break;
      case "Home": seek(0); break;
      case "End": seek(total); break;
      default: return;
    }
    event.preventDefault();
  }

  untrack(() => session.setFrame(replay.frames[0]!, 0, false));
  $effect(() => {
    const rate = speed;
    untrack(() => soundscape.hushForReplay(rate));
    if (!playing) return;
    const moment = current.moment;
    const ms = moment?.kind === "reading" ? Math.max(3200, Math.min(12000, moment.reading.text.length * 45))
      : moment?.kind === "tally" || moment?.kind === "annual" ? 5200
      : moment?.kind === "handling" && moment.step === "delivery" ? 4200 : 1500;
    const timer = setTimeout(() => seek(frame + 1, true), ms / rate);
    return () => clearTimeout(timer);
  });
  onDestroy(() => { session.dispose(); soundscape.hushForReplay(1); });
</script>

<svelte:window onkeydown={key} />
<div class="playback" {@attach feedback("Replay", () => ({ frame, total, playing }))}>
  <div class="screen">
    {#key epoch}
      <Campaign {session} {assets} onmenu={onexit} />
    {/key}
  </div>
  <div class="controls">
    <ReplayTransport {frame} {total} {playing} {speed} markers={replay.markers.filter(marker => marker.frame <= frame)} turn={current.world.game?.turn ?? (frame === total ? recordedResult(replay.record, current.world)?.turns : 0) ?? 0}
      clock={formatReplayClock(elapsed)} onseek={seek} onplay={toggle} onturn={turn}
      onspeed={() => session.playbackRate = REPLAY_SPEEDS[(REPLAY_SPEEDS.findIndex((v) => v === speed) + 1) % REPLAY_SPEEDS.length]!} />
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
