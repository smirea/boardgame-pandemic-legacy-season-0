<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { FieldFilesProps, FileAnswer } from "#lib/game/surfaces.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { legacy, operation, reports, type FileDecision } from "./documents.ts";

  let { decision, palette, solo, onanswer }: Pick<FieldFilesProps, "palette" | "onanswer" | "solo"> & { decision: FileDecision } = $props();

  type Responses = Extract<FileAnswer, { t: "psych-questions" }>["answers"];
  const binary = ["AGREE", "DISAGREE"] as const;
  const scale = [1, 2, 3, 4, 5] as const;
  let marks = $state<Responses>({});
  let choice = $state.raw<Exclude<FileAnswer, { t: "psych-questions" }> | null>(null);
  const answer = $derived<FileAnswer | null>(decision.t === "psych-questions"
    ? decision.questions.every(q => marks[q.number] !== undefined)
      ? { t: decision.t, answers: { ...marks } } : null
    : choice);
  const selected = $derived(choice?.t === "file-report" ? choice.chosen : undefined);
  const checked = $derived(choice?.t === "transmission-report" ? choice.method :
    choice?.t === "deployment-report" ? choice.answer : undefined);
  const report = $derived(decision.t === "transmission-report" || decision.t === "deployment-report" ? decision : null);
  const options = $derived.by(() => {
    if (!report) return [];
    return Object.entries(reports[report.t]).map(([key, label]) => ({
      key, label,
      value: report.t === "transmission-report"
        ? { t: report.t, method: key as keyof typeof reports["transmission-report"] }
        : { t: report.t, answer: key as keyof typeof reports["deployment-report"] },
    }));
  });
</script>

<section class="decision" {@attach feedback("Field questionnaire", () => ({ form: decision.t }))}>
  {#if decision.t === "file-report"}
    <h2>Which report goes to the CIA?</h2>
    <div class="copies">
      {#each decision.options as number, index (number)}
        {@const item = operation(number)}
        <PaperSheet {palette} stock={index === 0 ? "margin" : "security"} seed={number} crease elevated tilt={index === 0 ? -1.25 : 1.25}>
          <button type="button" class="copy" disabled={!onanswer} aria-pressed={number === selected}
            onclick={() => choice = { t: "file-report", chosen: number }}>
            <span class="caption">Operations {number}</span>
            <strong>Field report</strong>
            <span class="copytext">{item.text.slice(item.text.indexOf("\n") + 1)}</span>
            {#if selected}
              <span class="stamp" class:discard={number !== selected}>{number === selected ? "File" : "Destroy"}</span>
            {:else if onanswer}
              <span class="pick">Select {number}</span>
            {/if}
          </button>
        </PaperSheet>
      {/each}
    </div>
  {:else}
    <PaperSheet {palette} stock="margin" seed={7} elevated>
      <div class="pad">
        <div class="perforation" aria-hidden="true">
          {#each Array(15) as _, i (i)}<i></i>{/each}
        </div>
        <span class="caption">Legacy {legacy(decision.cardId).code}</span>
        {#if decision.t === "psych-questions"}
          <h2>Personnel assessment</h2>
          <p>Decide as a group. Mark one answer per question.</p>
          {#each decision.questions as q (q.number)}
            <fieldset disabled={!onanswer}>
              <legend><b>{q.number}.</b> {q.prompt}</legend>
              <div class="row">
                {#if q.kind === "scale-1-5"}<span>Strongly disagree</span>{/if}
                {#each q.kind === "agree-disagree" ? binary : scale as value (value)}
                  <label>
                    <input type="radio" name={"question-" + q.number} {value} bind:group={marks[q.number]} />
                    {value}
                  </label>
                {/each}
                {#if q.kind === "scale-1-5"}<span>Strongly agree</span>{/if}
              </div>
            </fieldset>
          {/each}
        {:else if report}
          <h2>{report.t === "transmission-report" ? "Transmission method" : "MEDUSA deployment"}</h2>
          <p class="quote">{legacy(report.cardId).backFlavor}</p>
          <fieldset disabled={!onanswer}>
            <legend>{report.t === "transmission-report" ? "Transmission method" : "MEDUSA deployment is connected to"}</legend>
            {#each options as option (option.label)}
              <label class="box"><input type="radio" name="report" value={option.label} checked={checked === option.key}
                onchange={() => choice = option.value} /> {option.label}</label>
            {/each}
          </fieldset>
        {/if}
      </div>
    </PaperSheet>
  {/if}
  <footer>
    {#if onanswer}
      <span>{decision.t === "file-report" ? "Keep one copy and destroy the other." :
        decision.t === "psych-questions" ? "Personnel file" : "Intelligence file"}</span>
      <button type="button" class="send" disabled={!answer} onclick={() => answer && onanswer?.(answer)}>{solo ? (decision.t === "file-report" ? "File report" : "Submit answers") : "Propose to group"}</button>
    {:else}
      <span>Read only</span>
    {/if}
  </footer>
</section>

<style>
  .decision { width: 100%; display: grid; justify-items: center; align-content: center; gap: var(--space-5); }
  .decision > :global(.paper-sheet) { width: min(100%, 40rem); }
  .pad { padding: var(--space-4) var(--space-8) var(--space-7); border-left: 1px solid var(--signal-danger-deep); margin-left: var(--space-6); }
  .perforation { display: flex; justify-content: space-between; margin-bottom: var(--space-5); }
  i { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--ink-paper); box-shadow: 0 0.1rem var(--surface-sticker); }
  .caption, .copytext, p, legend { font-family: var(--font-typewriter); }
  .caption { font-size: var(--font-size-label); color: var(--ink-paper-muted); text-transform: uppercase; letter-spacing: 0.12em; }
  h2, strong { font-family: var(--font-display); text-transform: uppercase; font-size: var(--font-size-display); font-weight: 700; line-height: 1.15; }
  .pad h2, strong { border-bottom: 0.2rem double; padding-bottom: var(--space-2); margin-bottom: var(--space-3); }
  p, legend { line-height: 1.3; }
  .quote { white-space: pre-line; }
  fieldset { min-width: 0; margin-top: var(--space-5); border-bottom: 1px solid var(--border-paper); padding-bottom: var(--space-3); }
  b { color: var(--ink-stamp-soviet); }
  .row, label, footer { display: flex; align-items: center; gap: var(--space-3); }
  .row { margin-top: var(--space-2); justify-content: space-evenly; font-size: var(--font-size-label); }
  label { font-weight: 600; cursor: pointer; gap: var(--space-1-5); }
  label:has(:disabled) { cursor: default; }
  .box { margin-top: var(--space-3); font-size: var(--font-size-card-title); }
  input { appearance: none; border: 1px solid; border-radius: 50%; width: 1.35rem; height: 1.35rem; cursor: inherit; position: relative; }
  .box input { border-radius: 0; }
  input:checked::before, input:checked::after {
    content: ""; position: absolute; left: 40%; bottom: -20%; width: 0.2rem; height: 148%;
    background: var(--ink-stamp-allied); transform: rotate(38deg); animation: mark var(--duration-fast) var(--ease-mechanical);
  }
  input:checked::after { transform: rotate(-52deg); height: 107%; bottom: -10%; }
  label:has(:checked), label:hover { color: var(--ink-stamp-allied); }
  .copies { display: grid; width: min(100%, 55rem); grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
  .copy { display: flex; flex-direction: column; align-items: stretch; width: 100%; height: 100%; padding: var(--space-6); text-align: left; }
  .copytext { white-space: pre-line; line-height: 1.25; margin-bottom: var(--space-3); }
  .copy:not(:disabled):hover, .copy[aria-pressed=true] { outline: 0.2rem solid var(--signal-attention); }
  .stamp, .pick { margin-top: auto; align-self: end; font-weight: 700; padding: var(--space-1) var(--space-4); }
  .stamp { text-transform: uppercase; color: var(--ink-stamp-neutral); font-family: var(--font-typewriter); transform: rotate(-5deg); border: 0.2rem double; letter-spacing: 0.12em; animation: mark var(--duration-fast) var(--ease-mechanical); }
  .discard { color: var(--ink-stamp-soviet); transform: rotate(4deg); }
  footer { background: var(--surface-desk); padding: var(--space-2) var(--space-3); box-shadow: var(--shadow-slip); }
  .send, .pick { background: var(--surface-saffron); color: var(--ink-paper); }
  .send { padding: var(--space-2) var(--space-4); font-weight: 600; }
  .send:disabled { opacity: 0.55; }
  button:not(:disabled) { cursor: pointer; }
  .send:hover:not(:disabled) { background: var(--signal-attention); }
  input:focus-visible { outline-color: var(--ink-stamp-soviet); }
  @keyframes mark { from { scale: 1.3; opacity: 0; } }
</style>
