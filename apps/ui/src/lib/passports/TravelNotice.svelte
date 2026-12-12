<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { tick } from "svelte";
  import AgentPortrait, { retryDrawings } from "#lib/agents/AgentPortrait.svelte";
  import { loosePiece } from "#lib/agents/builderCatalog.ts";
  import { ImageAssetError, loadImageAsset, preloadAppearanceAssets } from "#lib/agents/identity.svelte.ts";
  import { rememberTrigger } from "#lib/game/tableFocus.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { paintWoodenStampHandle } from "./passportData.ts";
  import book from "./art/book.webp";
  import seal from "./art/seal.webp";
  import type { Arrival } from "./travel/arrivals.svelte.ts";
  import Impression from "./travel/Impression.svelte";
  import Reveal from "./travel/Reveal.svelte";
  import { play, visa } from "./travel/motion.svelte.ts";

  let { visit, palette, featured = false, paused = false, busy = false, reduced = false, onfinish }: {
    visit: Arrival;
    palette: Palette;
    featured?: boolean;
    paused?: boolean;
    busy?: boolean;
    reduced?: boolean;
    onfinish: () => void;
  } = $props();

  const { color, affiliation } = $derived(visit.book);
  const city = $derived(pack.cityById[visit.entry.city]);
  const reward = $derived(visit.regional.length > 0 || visit.outfits.length > 0);
  let status = $state<"loading" | "failed" | "retrying" | "ready">("loading");
  let attempt = $state(0);
  let reveal = $state(false);
  let finished = false;
  let recovery = $state<HTMLDivElement>();
  let origin: HTMLElement | undefined;
  let active = $state<Element | null>(null);
  const writing = $derived(active instanceof HTMLElement &&
    (active.isContentEditable || active.matches("textarea, input:not([type=checkbox], [type=radio], [type=range]), [data-feedback-engine]")));

  rememberTrigger(() => reveal);

  function rememberOrigin(target: EventTarget | null) {
    if (target instanceof HTMLElement && target !== document.body && !recovery?.contains(target)) {
      origin = target;
    }
  }

  // A remote Undo can remove the warning without running either button's handler.
  $effect.pre(() => {
    const panel = recovery;
    if (!panel?.contains(active)) return;
    const scope = panel.parentElement;
    return () => {
      void tick().then(() => {
        if (panel.isConnected || document.activeElement !== document.body) return;
        if (origin?.isConnected && !origin.closest("[inert]")) origin.focus({ preventScroll: true });
        if (document.activeElement !== document.body) return;
        const controls = scope?.querySelectorAll<HTMLButtonElement>("button:enabled");
        const next = Array.from(controls ?? []).find(button =>
          !button.closest("[inert]") && button.checkVisibility({ visibilityProperty: true }));
        next?.focus({ preventScroll: true });
      });
    };
  });

  function finish() {
    if (finished || paused) return;
    finished = true;
    onfinish();
  }

  function retry() {
    if (status !== "failed") return;
    status = "retrying";
    retryDrawings();
    attempt++;
  }

  $effect(() => {
    void attempt;
    let current = true;
    if (!origin) rememberOrigin(document.activeElement);
    const assets = [loadImageAsset(book), loadImageAsset(seal), preloadAppearanceAssets(visit.look)];
    const fittings = [...visit.regional, ...visit.outfits].map((e) =>
      e.loose ? loadImageAsset(loosePiece(e.item).src) : preloadAppearanceAssets(e.look),
    );
    void Promise.all([...assets, ...fittings, document.fonts.ready]).then(() => {
      if (!current || finished) return;
      status = "ready";
    }, error => {
      if (!current || finished) return;
      if (!(error instanceof ImageAssetError)) throw error;
      status = "failed";
    });
    return () => { current = false; };
  });

  const motion = play(visa, () => paused || writing || status !== "ready" || reveal, () => {
    if (reward) reveal = true;
    else finish();
  }, () => busy || reward, () => reduced);
  const frame = $derived(motion.pose);
  const handle = $derived(paintWoodenStampHandle(palette, affiliation, true).toDataURL());
</script>

<svelte:document bind:activeElement={active} />

{#if reveal}
  <Reveal {visit} {palette} {paused} {writing} {reduced} onfinish={finish} />
{:else if !paused && !writing && (status === "failed" || status === "retrying")}
  <div class="recovery" class:featured bind:this={recovery} onfocusin={event => rememberOrigin(event.relatedTarget)}>
    <span role="alert">{city.name} · {reward ? "Reward" : "Passport"} art unavailable</span>
    <button type="button" aria-disabled={status === "retrying"} onclick={retry}>
      {status === "retrying" ? "Retrying…" : "Retry travel art"}
    </button>
    <button type="button" onclick={finish}>Skip animation</button>
  </div>
{:else if !motion.hidden}
  <aside class:featured role="status" aria-label={`${visit.name} · ${affiliation} passport · ${city.name}`}
    {@attach feedback("TravelStamp", () => ({ color, affiliation, city: city.id }))}
    style:background-image={`url(${book})`}
    style:opacity={Math.min(1, frame.page * 2)}
    style:transform={`translateX(${(frame.page - 1) * 32}%) rotate(${12 - frame.page * 16 + frame.pressure * 1.5}deg) scale(${0.42 + frame.page * 0.58 - frame.pressure * 0.035})`}
    style:--cover={palette.affiliation[affiliation].cover}
    style:--seat={palette.seat[color].color}>
    <div class="photo">
      <AgentPortrait {palette} seat={color} {affiliation} appearance={visit.look} fill />
    </div>
    <img class="seal" src={seal} alt="" />
    <strong>{affiliation}</strong>
    <div class="print" style:opacity={frame.ink}>
      <Impression {palette} {visit} compact />
    </div>
    <img class="handle" src={handle} alt="" style:opacity={frame.handle}
      style:transform={`translate(${frame.height * 20}%, ${frame.height * -72}%) rotate(${frame.height * 16}deg) scale(${1 + frame.height * 0.4}, ${1 + frame.height * 0.4 - frame.pressure * 0.12})`} />
  </aside>
{/if}

<style>
  aside, .recovery {
    position: absolute;
    left: var(--space-3);
    bottom: 12.5rem;
    z-index: var(--z-show);
  }
  :global(nav:has([role="log"])) ~ :is(aside, .recovery) {
    /* Leave the incoming book clear of the chat panel and raised hand cards. */
    left: 33rem;
    bottom: 16.5rem;
  }
  .recovery {
    width: 12rem;
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3);
    color: var(--ink-paper);
    background: var(--surface-manila);
    box-shadow: var(--shadow-document);
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    text-align: center;
  }
  .recovery.featured { left: 0; bottom: calc(100% + 2vh); width: 100%; }
  :global(body):has(.recovery) > :global(.portrait-recovery) { display: none; }
  .recovery button {
    background: var(--surface-desk);
    color: var(--ink-primary);
    padding: var(--space-1) var(--space-2);
    cursor: pointer;
  }
  .recovery button:hover { color: var(--signal-attention); }
  aside {
    pointer-events: none;
    width: min(12vw, 18.5vh);
    aspect-ratio: 1.61;
    border-radius: 5%;
    background: var(--cover) center/100% 100%;
    box-shadow: 0 0.2rem var(--ink-passport-foil), 0 0.45rem var(--cover), var(--shadow-lifted);
    transform-origin: 10% 70%;
    color: var(--cover);
  }
  aside.featured {
    left: 0;
    top: auto;
    bottom: calc(100% + 2vh);
    width: min(14.1vw, 25vh);
  }
  .photo {
    position: absolute;
    inset: 12% 60% 25% 12%;
    border: 0.19rem solid var(--surface-map-margin);
    background: var(--seat);
    box-shadow: var(--shadow-slip);
    rotate: -5deg;
    overflow: hidden;
  }
  .seal { position: absolute; top: 49%; left: 31%; width: 16%; mix-blend-mode: multiply; rotate: 17deg; }
  strong {
    position: absolute;
    inset: auto 54% 10% 7%;
    text-align: center;
    border-bottom: 0.18rem solid var(--seat);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }
  .print { position: absolute; width: 54%; left: 46%; top: 50%; translate: 0 -50%; mix-blend-mode: multiply; }
  .handle { position: absolute; width: 55%; left: 47%; bottom: 42%; transform-origin: 50% 88%; }
</style>
