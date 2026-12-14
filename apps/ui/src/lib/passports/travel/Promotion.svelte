<script lang="ts">
  import type { CityId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import DeckSettings from "#lib/cards/DeckSettings.svelte";
  import { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { PrintFailures } from "#lib/cards/print.ts";
  import { CAST_ROSTER, characterPoseFor } from "#lib/characters/cast.ts";
  import CastPortrait from "#lib/characters/CastPortrait.svelte";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";

  let { city, palette, paused, reduced, onfinish }: {
    city: CityId; palette: Palette; paused: boolean; reduced: boolean; onfinish: () => void;
  } = $props();

  const coop = CAST_ROSTER.find(actor => actor.id === "coop")!;
  const beat = coop.beats.find(line => line.id === "coop-promotion")!;
  const pose = characterPoseFor(coop, beat.pose, beat.id)!;
  const failures = new PrintFailures();
  const stock = $derived({ palette, failures });
  const stage = new Stage();
  stage.add("dispatch", { enter: 0, dealt: 0, leave: 0 });
  const frame = $derived(stage.poses.dispatch!);
  let dialog: HTMLDialogElement;
  let started = false;
  let closing = false;
  let previous = 0;

  function stopRecording() {
    if (soundscape.auditioningBeatId === beat.id) soundscape.stopVoice();
  }

  function finish() {
    if (closing || paused) return;
    closing = true;
    stopRecording();
    stage.reset();
    stage.play({ name: "File the promotion", steps: [{ move: "dispatch", to: { leave: 1 }, ms: 230 }] });
    if (reduced) stage.tick(1000);
  }

  function key(event: KeyboardEvent) {
    if (paused || !dialog.open || event.defaultPrevented || event.isComposing || event.code !== "Space") return;
    if (event.target !== document.body && !(event.target instanceof Node && dialog.contains(event.target))) return;
    event.preventDefault();
    if (event.repeat) return;
    if (frame.dealt! < 2.6) stage.tick(10000);
    else finish();
  }

  $effect(() => {
    if (paused) return;
    const panel = dialog;
    const detach = attachStageRaf(stage);
    panel.showModal();
    panel.focus({ preventScroll: true });
    untrack(() => {
      if (!started) {
        started = true;
        stage.play({ name: "Coop deals Double Agent", steps: [
          { move: "dispatch", to: { enter: 1 }, ms: 520, ease: "toss" },
          { move: "dispatch", to: { dealt: 2.6 }, ms: 1180, ease: "glide" },
        ] });
        soundscape.playBeatVoice("coop", beat.id);
      } else stage.tick(10000);
    });
    return () => {
      detach();
      stopRecording();
      panel.close();
    };
  });

  $effect(() => {
    if (reduced) stage.tick(10000);
  });
  $effect(() => {
    if (paused) return;
    if (frame.leave === 1) {
      untrack(onfinish);
      return;
    }
    const count = Math.min(4, Math.floor(frame.dealt! / 0.53));
    if (count > previous) {
      previous = count;
      untrack(() => soundscape.playFoley("card-deal", { intensity: 0.52 }));
    }
  });
</script>

<svelte:document onkeydown={key} />
<dialog bind:this={dialog} aria-labelledby="promotion-title"
  onkeydown={event => { if (event.key === "Escape") event.stopPropagation(); }}
  oncancel={event => { event.preventDefault(); finish(); }} {@attach feedback("Promotion")}>
  <div class="dispatch" style:opacity={frame.enter! * (1 - frame.leave!)}
    style:transform={`translateY(${frame.leave! * 9}%)`}>
    <section class="message">
      <div class="portrait" style:transform={`translateX(${(frame.enter! - 1) * 55}%)`}>
        <CastPortrait {pose} name={coop.name} />
      </div>
      <div class="transcript">
        <h3>Coop · Langley desk 4</h3>
        <p>“{beat.line}”</p>
      </div>
    </section>
    <section class="file" style:background-image={`url(${paperTextureUrl(palette, "manila")})`}
      style:transform={`translateX(${(1 - frame.enter!) * 20}%) rotate(${(1 - frame.enter!) * 5}deg)`}>
      <header>
        <span>New card edition</span>
        <h2 id="promotion-title">Double Agent</h2>
        <p>Choose an edition for each deck. Change it any time in Settings.</p>
      </header>
      <DeckSettings samples={{ stock, city, dealt: frame.dealt! }} />
      {@render printNotice(failures)}
      <button type="button" data-ping="promotion:finish" onclick={finish}>Back to the table →</button>
    </section>
  </div>
</dialog>

<style>
  dialog {
    position: fixed; inset: 0; margin: auto; border: 0; padding: 0; width: min(78rem, 91vw);
    color: var(--surface-map-margin); background: transparent; max-height: none; overflow: visible;
  }
  dialog::backdrop { background: color-mix(in srgb, var(--surface-desk) 82%, transparent); }
  .dispatch { display: grid; grid-template-columns: 42% 58%; align-items: stretch; }
  .message { display: grid; grid-template-rows: 1fr auto; }
  .portrait { height: 100%; min-height: 0; overflow: hidden; }
  .transcript {
    position: relative; padding: var(--space-5) var(--space-6); background: var(--surface-desk);
    border-top: 4px solid var(--surface-saffron); box-shadow: var(--shadow-document);
  }
  h3, header span { font-weight: 800; font-size: var(--font-size-card-title); font-family: var(--font-display); text-transform: uppercase; letter-spacing: 0.1em; }
  h3 { color: var(--surface-saffron); margin-bottom: var(--space-2); }
  .transcript p { font-weight: 600; font-size: var(--font-size-overlay-title); font-family: var(--font-print); line-height: 1.18; }
  .file {
    display: grid; gap: var(--space-4); background-size: cover; padding: var(--space-6) var(--space-8);
    color: var(--ink-paper); box-shadow: var(--shadow-document);
  }
  header { text-align: center; }
  header span { color: var(--ink-stamp-soviet); }
  h2 { font-weight: 800; font-size: var(--font-size-hero); font-family: var(--font-display); line-height: 1; text-transform: uppercase; }
  header p { font-size: var(--font-size-control); margin-block: var(--space-2); }
  button {
    cursor: pointer; justify-self: center; font-weight: 700; font-size: var(--font-size-button); font-family: var(--font-display);
    color: var(--surface-manila); background: var(--surface-desk); padding: var(--space-2) var(--space-6);
  }
  button:hover { background: var(--ink-stamp-soviet); }
</style>
