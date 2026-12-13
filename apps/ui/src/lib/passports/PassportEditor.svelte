<script lang="ts">
  import { onMount, type ComponentProps } from "svelte";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import PassportBook from "./PassportBook.svelte";

  let { origin, ...props }: ComponentProps<typeof PassportBook> & { origin?: string } = $props();
  let spread: HTMLElement;

  onMount(() => {
    if (document.activeElement === document.body || document.activeElement?.closest("[inert]")) {
      spread.querySelector<HTMLElement>('textarea, [data-passport-action]:enabled, [aria-current="page"]')?.focus({ preventScroll: true });
    }
  });
</script>

<div class="desk">
  <div class="spread" bind:this={spread} data-motion={actor("panel", "editor")}
    data-origin={origin ?? actor("slot", props.color + "-" + props.alias.affiliation)} data-return={actor("slot", "seat/" + props.color)}>
    <PassportBook {...props} />
  </div>
</div>

<style>
  .desk {
    display: grid;
    place-items: center;
    container-type: size;
    width: 100%;
    height: 100%;
    background: var(--surface-coffee) url("./art/desk.webp") center / cover;
  }
  .spread { width: min(96cqw, 144cqh); height: min(65cqw, 98cqh); }
</style>
