import { getContext, onMount, setContext, untrack } from "svelte";
import { prefersReducedMotion } from "svelte/motion";
import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
import type { Sequence } from "#lib/motion/sequence.ts";

export type EntranceGrip = { bounds: DOMRect; angle: number };

const rate = Symbol("package-motion");

export function setPackageRate(read: () => number) {
  setContext(rate, read);
}

export function packageRate() {
  const read = getContext<(() => number) | undefined>(rate);
  return () => prefersReducedMotion.current ? 0 : read?.() ?? 1;
}

export function packageStage() {
  const speed = packageRate();
  const stage = new Stage();
  onMount(() => attachStageRaf(stage));

  function retime() {
    const value = speed();
    untrack(() => {
      stage.speed = value || 1;
      if (!value) stage.tick(100_000);
    });
  }
  $effect.pre(retime);

  return {
    stage,
    play(sequence: Sequence) {
      stage.play(sequence, "passing");
      untrack(retime);
    },
  };
}
