<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { loosePiece } from "#lib/agents/builderCatalog.ts";
  import { loadImageAsset, preloadAppearanceAssets } from "#lib/agents/identity.svelte.ts";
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
  let ready = $state(false);
  let reveal = $state(false);
  $effect(() => {
    const assets = [loadImageAsset(book), loadImageAsset(seal), preloadAppearanceAssets(visit.look)];
    const fittings = [...visit.regional, ...visit.outfits].map((e) =>
      e.loose ? loadImageAsset(loosePiece(e.item).src) : preloadAppearanceAssets(e.look),
    );
    void Promise.all([...assets, ...fittings, document.fonts.ready]).then(() => { ready = true; });
  });

  const motion = play(visa, () => paused || !ready || reveal, () => {
    if (reward) reveal = true;
    else onfinish();
  }, () => busy || reward, () => reduced);
  const frame = $derived(motion.pose);
  const handle = $derived(paintWoodenStampHandle(palette, affiliation, true).toDataURL());
</script>

{#if reveal}
  <Reveal {visit} {palette} {paused} {reduced} {onfinish} />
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
      <Impression {palette} {visit} />
    </div>
    <img class="handle" src={handle} alt="" style:opacity={frame.handle}
      style:transform={`translate(${frame.height * 20}%, ${frame.height * -72}%) rotate(${frame.height * 16}deg) scale(${1 + frame.height * 0.4}, ${1 + frame.height * 0.4 - frame.pressure * 0.12})`} />
  </aside>
{/if}

<style>
  aside {
    position: absolute;
    pointer-events: none;
    left: var(--space-5);
    bottom: 11.75rem;
    width: min(11.5vw, 18vh);
    aspect-ratio: 1.61;
    border-radius: 5%;
    background: var(--cover) center/100% 100%;
    box-shadow: 0 0.2rem var(--ink-passport-foil), 0 0.45rem var(--cover), var(--shadow-lifted);
    transform-origin: 10% 70%;
    z-index: var(--z-show);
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
  .print { position: absolute; width: 51%; left: 49%; top: 50%; translate: 0 -50%; mix-blend-mode: multiply; }
  .handle { position: absolute; width: 55%; left: 47%; bottom: 42%; transform-origin: 50% 88%; }
</style>
