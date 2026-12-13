import { prefersReducedMotion } from "svelte/motion";
import { untrack } from "svelte";
import { soundscape } from "#lib/audio/soundscape.svelte.ts";
import { compile, sample, type Channels, type Step } from "#lib/motion/sequence.ts";

function choreography<T extends Channels>(name: string, start: T, steps: Step[]) {
  const timeline = compile({ name, steps }, { frame: start });
  const still = timeline.markers.find((m) => m.name === "hold")!.at;
  const close = timeline.markers.find((m) => m.name === "close")!.at;
  return { timeline, still, close, pose: (ms: number) => sample(timeline, ms).frame as T };
}

export const visa = choreography("Enter a city", {
  page: 0, height: 1, handle: 0, pressure: 0, ink: 0,
}, [
  { move: "frame", to: { page: 1 }, ms: 320, ease: "toss" },
  { move: "frame", to: { handle: 1, height: 0.77 }, ms: 140, ease: "toss" },
  { move: "frame", to: { height: 0 }, ms: 165, ease: "drop" },
  { mark: "impact" },
  { move: "frame", to: { pressure: 1, ink: 0.85 }, ms: 60, ease: "snap" },
  { wait: 65 },
  { move: "frame", to: { pressure: 0, height: 0.4, ink: 1 }, ms: 145, ease: "snap" },
  { move: "frame", to: { height: 1, handle: 0 }, ms: 175, ease: "toss" },
  { mark: "hold" },
  { wait: 1040 },
  { mark: "close" },
  { move: "frame", to: { page: 0 }, ms: 280, ease: "glide" },
]);

export function unveiling(world: boolean) {
  const duration = world ? 6800 : 4450;
  return choreography(world ? "The last visa" : "Unseal the case", {
    open: 0, light: 0, model: 0, type: 0, prints: 0, drift: 0,
  }, [
    { mark: "clasp" },
    { move: "frame", to: { open: 1 }, ms: world ? 560 : 370, ease: "toss" },
    { mark: world ? "score" : "turn" },
    { together: [
      { move: "frame", to: { light: 1 }, ms: world ? 1050 : 560 },
      { move: "frame", to: { model: 1 }, ms: world ? 1940 : 660, ease: "toss" },
      { inOrder: [
        { wait: world ? 710 : 60 },
        { move: "frame", to: { type: 1 }, ms: 430, ease: "toss" },
        { mark: "deal" },
        { move: "frame", to: { prints: 1 }, ms: world ? 780 : 600, ease: "toss" },
      ] },
    ] },
    { mark: "hold" },
    { move: "frame", to: { drift: 1 }, ms: duration, ease: "linear" },
    { mark: "close" },
    { move: "frame", to: { open: 0 }, ms: 380 },
  ]);
}

function sound(mark: string) {
  switch (mark) {
    case "impact": return soundscape.playFoley("stamp-thump", { intensity: 0.65, pan: -0.48 });
    case "clasp": return soundscape.playFoley("briefcase-clasp");
    case "turn": return soundscape.playFoley("card-flip");
    case "score": return soundscape.playStinger("box-reveal");
    case "deal": return soundscape.playFoley("card-deal");
    case "hold":
    case "close": return;
    default: throw new Error(`Unknown travel cue ${mark}`);
  }
}

export function play<T extends Channels>(
  sequence: ReturnType<typeof choreography<T>>,
  paused: () => boolean,
  finish: () => void,
  fast = () => false,
  reduceMotion = () => false,
  hold = () => false,
) {
  const { timeline, still, close, pose } = sequence;
  let time = $state(0);
  let dismissal = $state.raw<ReturnType<typeof compile>>();
  let marker = 0;
  let hidden = $state(document.hidden);
  const reduce = $derived(reduceMotion() || prefersReducedMotion.current);
  $effect(() => {
    const update = () => { hidden = document.hidden; };
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  });
  $effect(() => {
    if (paused() || hidden || hold()) return;
    const run = dismissal ?? timeline;
    if (reduce) {
      if (dismissal) return finish();
      const start = Math.max(still, untrack(() => time));
      if (!marker) sound(timeline === visa.timeline ? "impact" : "deal");
      marker = timeline.markers.length;
      const from = performance.now();
      const timer = setTimeout(finish, Math.max(0, close - start));
      return () => {
        clearTimeout(timer);
        time = start + performance.now() - from;
      };
    }
    let last = performance.now();
    function frame(now: number) {
      const elapsed = Math.min(100, now - last);
      last = now;
      time += elapsed * (fast() ? (time >= still ? 3 : 1.4) : 1);
      while (marker < run.markers.length && run.markers[marker]!.at <= time) {
        sound(run.markers[marker++]!.name);
      }
      if (time >= run.duration) finish();
      else id = requestAnimationFrame(frame);
    }
    let id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  });
  return {
    get dismissing() { return !!dismissal; },
    dismiss(to: Partial<T>) {
      if (dismissal) return;
      if (reduce) return finish();
      dismissal = compile({
        name: "Put away the reward",
        steps: [{ move: "frame", to: to as Channels, ms: 165, ease: "glide" }],
      }, { frame: pose(time) });
      marker = 0;
      time = 0;
    },
    get pose() { return dismissal ? sample(dismissal, time).frame as T : pose(reduce ? still : time); },
    get hidden() { return hidden || paused(); },
  };
}
