import { getContext, onMount, setContext, untrack } from "svelte";
import { prefersReducedMotion } from "svelte/motion";
import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
import type { Sequence } from "#lib/motion/sequence.ts";

export type EntranceGrip = { bounds: DOMRect; angle: number };

const rate = Symbol("package-motion");
const transfers = Symbol("package-transfers");

export function watchPackageTransfers() {
  let pending = $state(0);
  setContext(transfers, () => {
    pending++;
    return () => { pending--; };
  });
  return () => pending > 0;
}

export function holdPackageTransfer() {
  const hold = getContext<(() => () => void) | undefined>(transfers);
  if (hold) onMount(hold);
}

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
