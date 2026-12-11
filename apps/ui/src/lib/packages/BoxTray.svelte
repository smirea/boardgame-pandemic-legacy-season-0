<script lang="ts">
  import type { BoxId } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import {
    BOX_METADATA,
    contentsOf,
    DESTINATIONS,
    paintCompoundPlan,
    TRAY_BOX_IDS,
    type PackagePiece,
  } from "./packageData.ts";
  import ParcelPiece from "./ParcelPiece.svelte";

  export type LoosePiece = { piece: PackagePiece; x: number; y: number };
  let {
    palette,
    opened,
    destroyed,
    initial,
    present,
    demo,
    closed,
    canLift,
    onplace,
  }: {
    palette: Palette;
    opened: readonly BoxId[];
    destroyed: boolean;
    initial: BoxId;
    present?: BoxId;
    demo: boolean;
    closed: boolean;
    canLift: boolean;
    onplace?: (pieces: LoosePiece[]) => void;
  } = $props();

  let selected = $state<BoxId>(untrack(() => present ?? initial));
  let lid = $state(untrack(() => closed));
  let lifted = $state(false);
  let unsealed = $state<BoxId[]>([]);
  let drag = $state(0);
  let seam: { pointer: number; x: number; width: number } | undefined;
  let moved = false;
  let cavity: HTMLDivElement;
  let rack = $state<HTMLDivElement>();
  const torn = $derived(unsealed.includes("0003") || (opened.includes("0003") && present !== "0003"));
  const crushed = $derived(selected === "0005" && destroyed);
  const loose = $derived(isOpen(selected));
  const pieces = $derived(loose ? contentsOf(selected) : []);
  const plan = $derived(lifted ? paintCompoundPlan(palette).toDataURL() : "");
  const canRelease = $derived(!crushed && (demo || selected === present));

  $effect(() => {
    if (!rack || prefersReducedMotion()) return;
    const source = cavity.querySelector(lifted ? ".under" : '.parcel[aria-pressed="true"]');
    if (!source) throw new Error("Missing source compartment for " + selected);
    const box = source.getBoundingClientRect();
    const animations = Array.from(rack.querySelectorAll("[data-piece]"), (piece, i) => {
      const rect = piece.getBoundingClientRect();
      const dx = box.x + box.width / 2 - rect.x - rect.width / 2;
      const dy = box.y + box.height * 0.58 - rect.y - rect.height / 2;
      return piece.animate(
        [
          { transform: "translate(" + dx + "px," + dy + "px) scale(.48) rotate(-18deg)", opacity: 0 },
          { opacity: 1, offset: 0.12 },
          { transform: "translate(" + dx * 0.52 + "px," + (dy * 0.5 - 75) + "px) rotate(9deg) scale(1.16)", offset: 0.46 },
          { transform: "translateY(3px) rotate(-2deg) scale(.98)", offset: 0.88 },
          { transform: "none" },
        ],
        { duration: 540, delay: 145 + i * 78, fill: "backwards", easing: "ease-in-out" },
      );
    });
    return () => animations.forEach((a) => a.cancel());
  });

  function isOpen(id: BoxId) {
    if (id === "0005" && destroyed) return false;
    if (id === "0003") return torn;
    return unsealed.includes(id) || (id !== present && opened.includes(id));
  }

  function select(id: BoxId) {
    selected = id;
    if (!isOpen(id) && (demo || present === id) && !(id === "0005" && destroyed)) {
      unsealed = [...unsealed, id];
      soundscape.playFoley(id === "0003" ? "paper-rip" : "box-lid");
      soundscape.playStinger(id === "0003" ? "false-bottom" : "box-reveal");
    } else {
      soundscape.playFoley("paper-slide");
    }
  }
  function lift() {
    lifted = !lifted;
    selected = lifted ? "0003" : (present ?? initial);
    soundscape.playFoley("box-lid");
  }
  function pull(event: PointerEvent) {
    if (!seam || seam.pointer !== event.pointerId || torn) return;
    const dx = seam.x - event.clientX;
    if (Math.abs(dx) > 5) moved = true;
    drag = Math.min(1, Math.max(0, dx / (seam.width * 0.68)));
    if (drag > 0.62) {
      seam = undefined;
      select("0003");
    }
  }
  function release(event: PointerEvent) {
    if (seam?.pointer !== event.pointerId) return;
    seam = undefined;
    drag = 0;
  }
  function place() {
    if (present && selected !== present) throw new Error("The wrong box is being delivered");
    if (!rack || !onplace) throw new Error("Package delivery is missing its tray");
    const origins = rack.querySelectorAll("[data-piece]");
    onplace(
      pieces.map((piece, i) => {
        const rect = origins[i]!.getBoundingClientRect();
        return { piece, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      }),
    );
  }
</script>

<svelte:window onpointermove={pull} onpointerup={release} onpointercancel={release} />

<div class="case" {@attach feedback("BoxTray", () => ({ selected, lifted, lid, loose }))}>
  <div class="box">
    <div class="cavity" bind:this={cavity}>
      {#if lifted}
        <div class="under" class:torn style:--pull={torn ? 1 : drag}>
          <img src={plan} alt={torn ? "PEARL Compound at Lake Baikal" : ""} />
          <div class="fiber"></div>
          <div class="floor"></div>
          {#if !torn}
            <button
              class="tab"
              type="button"
              aria-label="Pull the loose corner"
              onpointerdown={(event) => {
                event.preventDefault();
                moved = false;
                seam = {
                  pointer: event.pointerId,
                  x: event.clientX,
                  width: event.currentTarget.parentElement!.clientWidth,
                };
              }}
              onclick={(event) => {
                if (!moved || event.detail === 0) select("0003");
              }}
            >
              Pull
            </button>
          {/if}
        </div>
      {/if}
      <div class="tray" class:lifted inert={lifted || lid}>
        {#each TRAY_BOX_IDS as id (id)}
          {@const ruined = destroyed && id === "0005"}
          <button
            type="button"
            class="parcel"
            class:unwrapped={isOpen(id)}
            class:ruined
            aria-pressed={selected === id}
            aria-label={`Box ${id} · ${ruined ? "destroyed" : isOpen(id) ? "opened" : "sealed"}`}
            disabled={!!present && present !== id}
            onclick={() => select(id)}
          >
            <span class="cover"><b>{id}</b><i></i></span>
          </button>
        {/each}
        <div class="empty">
          {#if canLift && (!present || present === "0003")}
            <button class="tag" type="button" onclick={lift}>Lift tray</button>
          {/if}
        </div>
      </div>
    </div>
    <button
      class="lid"
      class:off={!lid}
      type="button"
      disabled={!lid}
      onclick={() => {
        lid = false;
        soundscape.playFoley("box-lid");
      }}
    >
      <span>Project<br />Medusa</span>
      <small>Lift lid</small>
    </button>
  </div>

  <div class="paper" aria-live="polite">
    {#if lid}
      <small>1962</small>
      <h2>Project Medusa</h2>
      <button
        class="tag"
        type="button"
        onclick={() => {
          lid = false;
          soundscape.playFoley("box-lid");
        }}
      >
        Lift lid
      </button>
    {:else if selected === "0003" && (!lifted || !torn)}
      <small>September</small>
      {#if lifted}
        <h2>That corner is loose.</h2>
        <button class="tag" type="button" onclick={() => select("0003")}>Peel back the lining</button>
      {:else}
        <h2>{torn ? "Under the tray" : "Where’s 0003?"}</h2>
        <button class="tag" type="button" onclick={lift}>Lift the tray</button>
      {/if}
    {:else}
      <small>Safe deposit &nbsp; / &nbsp; {selected}</small>
      {#if crushed}
        <h2>Destroyed unopened</h2>
      {:else if loose}
        <h2>{BOX_METADATA[selected].title}</h2>
        {#key selected}
          <div class="inventory" bind:this={rack}>
            {#each pieces as piece, i (piece.label)}
              <div class="item" style:--i={i}>
                <div data-piece><ParcelPiece {piece} /></div>
                <strong>{piece.label}</strong>
                <small>{DESTINATIONS[piece.to]}</small>
              </div>
            {/each}
          </div>
        {/key}
        {#if onplace}
          <button type="button" class="tag" onclick={place}>Lay out contents</button>
        {/if}
      {:else if canRelease}
        <h2>Break the seal</h2>
        <button type="button" class="tag" onclick={() => select(selected)}>Open {selected}</button>
      {:else}
        <h2>Still sealed</h2>
        <p>Open when instructed during the campaign.</p>
      {/if}
    {/if}
    {#if !lid && !present}
      <button
        class="return"
        type="button"
        onclick={() => {
          if (lifted) lift();
          else {
            lid = true;
            soundscape.playFoley("box-lid");
          }
        }}
      >
        {lifted ? "Set tray back" : "Replace lid"}
      </button>
    {/if}
  </div>
</div>

<style>
  .case {
    grid-column: 1/-1;
    display: grid;
    align-items: center;
    grid-template-columns: minmax(0, 1.64fr) minmax(0, 1fr);
    gap: var(--space-7);
    width: min(68rem, 86vw);
    max-width: 100%;
    padding: var(--space-6) var(--space-2) var(--space-8);
    font-family: var(--font-display);
    color: var(--ink-paper);
    perspective: 85rem;
  }
  button {
    cursor: pointer;
    border: 0;
    padding: 0;
    font: inherit;
    color: inherit;
  }
  button:disabled {
    cursor: default;
  }
  .box {
    transform: rotateY(4deg) rotateX(10deg) rotateZ(-4deg);
    transform-style: preserve-3d;
    background: var(--surface-passport-neutral) url("../game/art/linen.webp") center / cover;
    background-blend-mode: luminosity;
    box-shadow:
      inset 0.08rem 0.1rem var(--surface-manila-deep),
      0 0.34rem var(--surface-valise-felt),
      0 1.2rem var(--surface-desk),
      0.5rem 2rem 1.6rem var(--surface-valise-well);
    position: relative;
    padding: var(--space-3);
    aspect-ratio: 1.61;
    border-radius: 0.25rem;
  }
  .cavity {
    isolation: isolate;
    position: relative;
    height: 100%;
    background: var(--surface-valise-well);
    box-shadow: inset 0.5rem 0.9rem 1.2rem var(--surface-desk);
  }
  .tray {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    grid-template-rows: 1fr 1fr;
    gap: var(--space-3);
    padding: var(--space-5) var(--space-4);
    background: var(--surface-valise-felt) url("../game/art/chipboard.webp") 50% / cover;
    background-blend-mode: multiply;
    box-shadow: inset 0 0 0.95rem var(--surface-desk);
    transition:
      transform 850ms var(--ease-mechanical),
      opacity 560ms ease;
  }
  .tray.lifted {
    transform: translateZ(9rem) rotateX(28deg) rotate(-12deg) translate(-12%, -98%);
    opacity: 0;
  }
  .parcel,
  .empty {
    border-radius: 0.25rem;
    background: var(--surface-desk);
    box-shadow:
      inset 0.1rem 0.2rem 0.3rem var(--surface-valise-well),
      0 0.08rem var(--ink-paper-muted);
    display: grid;
    place-items: center;
  }
  .parcel[aria-pressed="true"]:not(.ruined, .unwrapped) .cover,
  .parcel:not(.ruined, [aria-pressed="true"]):hover:enabled .cover {
    transform: translateY(-0.65rem) rotate(-3deg);
    box-shadow: 0 0.55rem 0.75rem var(--surface-desk);
  }
  .parcel.unwrapped[aria-pressed="true"] {
    z-index: 1;
    border: 0.22rem solid var(--surface-manila-deep);
    background: url("../game/art/chipboard.webp") center / cover;
    box-shadow:
      inset 0.65rem 1.2rem 1.4rem var(--surface-valise-well),
      0 0.52rem 0.7rem var(--surface-desk);
  }
  .parcel.unwrapped[aria-pressed="true"] .cover {
    transform: translate(-9%, -47%) rotate(-9deg) perspective(22rem) rotateX(49deg);
    box-shadow: 0.42rem 1.05rem 1rem var(--surface-valise-well);
  }
  .cover {
    pointer-events: none;
    transition: transform 440ms var(--ease-mechanical);
    position: relative;
    display: grid;
    width: 97%;
    height: 95%;
    place-items: center;
    color: var(--surface-manila);
    background: var(--surface-passport-neutral) url("../game/art/linen.webp") center/cover;
    background-blend-mode: luminosity;
    border: 1px solid var(--ink-paper-muted);
    border-bottom: 0.52rem solid var(--surface-desk);
    outline: 1px solid var(--surface-manila-deep);
    outline-offset: -0.55rem;
    box-shadow:
      inset 0.08rem 0.08rem var(--ink-muted),
      inset -0.2rem -0.2rem 0.3rem var(--surface-valise-well),
      0 0.12rem var(--surface-valise-well);
  }
  .cover b {
    font-size: var(--font-size-display);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-shadow: 0 0.1rem var(--surface-desk);
  }
  .cover i {
    position: absolute;
    top: -1%;
    left: 41%;
    width: 18%;
    height: 28%;
    background: var(--surface-vermilion) url("../game/art/grain.svg");
    box-shadow: 0 0.09rem 0.18rem var(--surface-desk);
    border-bottom: 0.18rem solid var(--surface-manila);
  }
  .cover::after {
    content: "";
    position: absolute;
    bottom: 6%;
    left: 42%;
    width: 16%;
    height: 6%;
    background: var(--surface-valise-well);
    border-radius: 1rem 1rem 0 0;
  }
  .unwrapped .cover {
    background-color: var(--ink-paper-muted);
    transform: translateY(-4%) rotate(-3deg);
  }
  .unwrapped .cover i {
    height: 10%;
    clip-path: polygon(0 0, 100% 0, 100% 84%, 70% 61%, 40% 100%, 0 83%);
  }
  .ruined .cover {
    transform: skew(5deg);
    filter: brightness(0.42);
    clip-path: polygon(10% 0, 80% 7%, 100% 30%, 90% 53%, 99% 100%, 10% 86%, 0 56%);
  }
  .tag,
  .lid small,
  .tab {
    background: var(--surface-vermilion) url("../game/art/grain.svg");
    color: var(--surface-map-margin);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    font-style: italic;
    padding: var(--space-2) var(--space-4);
    box-shadow: var(--shadow-slip);
    text-transform: uppercase;
    transform: rotate(-1deg);
    transition: transform 180ms;
  }
  .tag:hover,
  .tab:hover {
    transform: rotate(2deg) scale(1.06);
  }
  .empty .tag {
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-button);
  }
  .lid {
    position: absolute;
    inset: -1.5%;
    text-align: left;
    padding: var(--space-7);
    background: var(--surface-desk) url("../game/art/riviera.webp") center / cover;
    color: var(--surface-map-margin);
    border: 0.25rem solid var(--surface-desk);
    border-radius: 0.28rem;
    box-shadow:
      0 0.65rem var(--surface-valise-well),
      0.35rem 0.9rem 1.2rem var(--surface-desk);
    transition:
      transform 680ms var(--ease-mechanical),
      opacity 460ms ease;
  }
  .lid.off {
    transform: translateZ(6rem) rotate(-12deg) translate(-77%, -40%);
    opacity: 0;
    pointer-events: none;
  }
  .lid span {
    display: block;
    transform: skewY(-5deg);
    font-size: var(--font-size-hero);
    font-weight: 800;
    font-style: italic;
    text-transform: uppercase;
    line-height: 0.94;
  }
  .lid small {
    display: inline-block;
    margin-top: var(--space-5);
  }
  .under {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  .under img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .floor,
  .fiber {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .floor {
    background: url("../game/art/chipboard.webp") center / cover;
    box-shadow: inset 0.75rem 1rem 1.5rem color-mix(in srgb, var(--ink-paper) 72%, transparent);
    clip-path: polygon(
      0 0,
      94% 0,
      93% 5%,
      96% 8%,
      94% 9%,
      95% 14%,
      93% 21%,
      96% 30%,
      94% 34%,
      98% 39%,
      95% 48%,
      97% 51%,
      96% 60%,
      100% 67%,
      98% 72%,
      100% 80%,
      98% 84%,
      99% 97%,
      98% 100%,
      0 100%
    );
    transform: translateX(calc(var(--pull) * -106%)) skewY(calc(var(--pull) * -4deg));
  }
  .fiber {
    background: var(--surface-manila) url("../game/art/chipboard.webp");
    background-blend-mode: soft-light;
    transform: translateX(calc(var(--pull) * -106%));
    clip-path: polygon(
      0 0,
      95% 0,
      96% 6%,
      95% 11%,
      96% 23%,
      98% 30%,
      95% 34%,
      99% 38%,
      96% 47%,
      98% 56%,
      100% 64%,
      100% 100%,
      0 100%
    );
  }
  .torn .floor,
  .torn .fiber {
    transition: transform 620ms var(--ease-mechanical);
  }
  .tab {
    position: absolute;
    user-select: none;
    right: 3%;
    top: 13%;
    touch-action: none;
    cursor: grab;
    transform: rotate(-6deg) translateX(calc(-25rem * var(--pull)));
  }
  .paper {
    background: var(--surface-manila) url("../game/art/grain.svg");
    padding: var(--space-5);
    box-shadow:
      0 0.18rem var(--surface-manila-deep),
      var(--shadow-lifted);
    transform: rotate(1.5deg);
  }
  .paper small {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    text-transform: uppercase;
  }
  h2 {
    font-size: var(--font-size-display);
    margin: var(--space-1) 0 var(--space-3);
    line-height: 1;
    font-weight: 800;
    font-style: italic;
    text-transform: uppercase;
  }
  p {
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
  }
  .return {
    display: block;
    background: transparent;
    border-bottom: 1px solid currentColor;
    margin-top: var(--space-4);
    font-weight: 700;
  }
  .inventory {
    display: flex;
    flex-wrap: wrap;
    margin-bottom: var(--space-3);
    gap: var(--space-3) 0;
  }
  .item {
    width: 50%;
    display: grid;
    justify-items: center;
    align-content: start;
    text-align: center;
    line-height: 1.2;
  }
  .item strong,
  .item small {
    animation: label 220ms ease calc(380ms + var(--i) * 78ms) backwards;
  }
  [data-piece] {
    pointer-events: none;
    height: 6.4rem;
    display: grid;
    place-items: center;
  }
  .item small {
    color: var(--ink-paper-muted);
    margin-top: var(--space-1);
  }
  @keyframes label {
    from {
      opacity: 0;
      transform: translateY(0.5rem);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .item strong,
    .item small {
      animation: none;
    }
    .cover,
    .tray,
    .lid,
    .floor,
    .fiber {
      transition: none;
    }
  }
</style>
