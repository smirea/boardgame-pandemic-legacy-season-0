<script module lang="ts">
  import blueprint from "./art/props/blueprint.webp";
  import guide from "./art/props/field-guide.webp";
  import files from "./art/props/field-files.webp";
  import readings from "./art/props/readings.webp";

  // Each print leaves a blank panel for its label. `line` is the middle of that panel.
  const objects = {
    blueprint: { art: blueprint, line: "50%", turn: "-2deg" },
    readings: { art: readings, line: "54%", turn: "1.5deg" },
    guide: { art: guide, line: "39%", turn: "1deg" },
    files: { art: files, line: "50%", turn: "-1.5deg" },
  };
</script>

<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";

  let { kind, label, away = false, element = $bindable(), ...rest }: {
    kind: keyof typeof objects;
    label: string;
    /** Already open on the table, so its place on the desk is empty. */
    away?: boolean;
    element?: HTMLButtonElement;
  } & HTMLButtonAttributes = $props();
  const { art, line, turn } = $derived(objects[kind]);
</script>

<button bind:this={element} type="button" class={{ away }} style:--line={line} style:--turn={turn} {...rest}
  {@attach feedback("DeskObject", () => ({ kind, away }))}>
  <img alt="" src={art} width="480" height="320" draggable="false" />
  <span>{label}</span>
</button>

<style>
  button {
    position: relative; display: block; width: 100%; padding: 0; background: none; cursor: pointer; rotate: var(--turn);
    transition: translate var(--duration-fast) var(--ease-mechanical), rotate var(--duration-fast) var(--ease-mechanical),
      opacity var(--duration-fast);
  }
  img { display: block; width: 100%; height: auto; filter: drop-shadow(0 0.2rem 0.2rem color-mix(in srgb, var(--ink-paper) 55%, transparent)); }
  span {
    position: absolute; inset-inline: 0; top: var(--line); transform: translateY(-50%); text-align: center;
    font-family: var(--font-display); font-weight: 700; font-size: var(--font-size-label); line-height: 1;
    text-transform: uppercase; color: var(--ink-paper);
  }
  .away { opacity: 0.45; }
  @media (hover: hover) {
    button:hover { translate: 0 -0.3rem; rotate: 0deg; }
  }
</style>
