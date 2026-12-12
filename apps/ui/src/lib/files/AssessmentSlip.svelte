<script lang="ts">
  import type { AssessmentScore } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount, untrack } from "svelte";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";

  let { score, palette, speed = 1, animate = true }: {
    score: AssessmentScore;
    palette: Palette;
    speed?: number;
    animate?: boolean;
  } = $props();

  const stage = new Stage();
  const count = $derived(score.rows.length + Number(!!score.bonus));
  const progress = $derived(stage.poses.ink?.p ?? 0);
  const total = $derived(score.rows.reduce((sum, row, i) => sum + (progress >= i + 0.6 ? row.points : 0), 0)
    + (score.bonus && progress >= count - 0.4 ? score.bonus.points : 0));
  $effect(() => { stage.speed = speed; });
  onMount(() => attachStageRaf(stage));
  $effect(() => {
    const end = count + 1;
    const draw = animate;
    untrack(() => {
      stage.reset();
      stage.add("ink", { p: draw ? 0 : end });
      if (draw) stage.play({ name: "Score the assessment", steps: [
        { wait: 240 }, { move: "ink", to: { p: end }, ms: end * 285, ease: "linear" },
      ] }, "passing");
    });
  });
</script>

{#snippet mark(index: number)}
  <svg viewBox="0 0 62 44" aria-hidden="true">
    <path d="M47 5C28 0 2 9 3 24C4 44 51 45 58 22C63 6 36 2 24 8"
      pathLength="1" stroke-dasharray="1" stroke-dashoffset={1 - Math.min(1, Math.max(0, progress - index) * 1.18)} />
  </svg>
{/snippet}

<PaperSheet {palette} seed={score.which + 25} stock="security" tilt={1.4} elevated>
  <section aria-label="Assessment marks" {@attach feedback("AssessmentSlip", () => ({ evaluation: score.which }))}>
    <h2>Personnel <span>Evaluation {score.which}</span></h2>
    <div class="row label"><span>Question</span><span>Answer</span><span>Points</span></div>
    {#each score.rows as row, i (row.question)}
      <div class="row">
        <b>{row.question}</b><span>{row.answer ?? "Unanswered"}</span>
        <strong>{row.points}{@render mark(i)}</strong>
      </div>
    {/each}
    {#if score.bonus}
      <div class="row">
        <b>Report</b><span>Operations {score.bonus.operation}</span>
        <strong>+{score.bonus.points}{@render mark(score.rows.length)}</strong>
      </div>
    {/if}
    <div class="sum">
      <span>Total</span>
      <b aria-label={String(score.total)}><span aria-hidden="true">{total}</span>{@render mark(count)}</b>
    </div>
  </section>
</PaperSheet>

<style>
  section { padding: var(--space-5) var(--space-6); width: min(100%, 29rem); font-family: var(--font-typewriter); font-variant-numeric: tabular-nums; }
  h2, .sum { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); text-transform: uppercase; font-size: var(--font-size-sheet-title); font-family: var(--font-display); font-weight: 700; line-height: 1.1; }
  h2 { border-bottom: 0.24rem double; padding-bottom: var(--space-2); }
  h2 span { color: var(--ink-stamp-soviet); font-size: var(--font-size-card-title); }
  .row { display: grid; grid-template-columns: 6rem 1fr 4.25rem; gap: var(--space-3); min-height: 3rem; align-items: center; border-bottom: 1px solid var(--ink-paper-muted); }
  .label { font-size: var(--font-size-label); min-height: 2.5rem; text-transform: uppercase; }
  .row > :last-child { text-align: center; }
  b, strong { position: relative; }
  strong, .sum b { font-size: var(--font-size-sheet-title); color: var(--ink-stamp-allied); line-height: 1; }
  .sum { padding-top: var(--space-4); }
  .sum b { width: 4.25rem; text-align: center; font-size: var(--font-size-overlay-title); }
  svg { position: absolute; width: 3.35rem; left: 50%; top: 50%; translate: -50% -50%; fill: none; stroke: currentColor; stroke-linecap: round; stroke-width: 2; }
  .sum svg { width: 4.5rem; stroke: var(--ink-stamp-soviet); }
  .row:nth-child(2n) svg { rotate: -11deg; }
</style>
