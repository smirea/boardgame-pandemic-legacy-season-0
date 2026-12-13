<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import type { FieldFilesProps, FileAnswer } from "#lib/game/surfaces.ts";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import FieldReport from "./FieldReport.svelte";
  import { legacy, reports, type FileDecision } from "./documents.ts";

  let { decision, palette, solo, ballot, proposals = [], onanswer }: Pick<FieldFilesProps, "palette" | "ballot" | "proposals" | "onanswer" | "solo"> & { decision: FileDecision } = $props();

  const form = $props.id();
  const binary = ["AGREE", "DISAGREE"] as const;
  const scale = [1, 2, 3, 4, 5] as const;
  let draft = $state.raw<FileAnswer>();
  const editable = $derived(!!onanswer && !ballot);
  const choice = $derived(ballot ?? draft);
  const marks = $derived(choice?.t === "psych-questions" ? choice.answers : {});
  const complete = $derived(decision.t === "psych-questions"
    ? decision.questions.every(q => marks[q.number] !== undefined)
    : !!choice);

  $effect.pre(() => {
    if (ballot) draft = ballot;
  });

  const selected = $derived(choice?.t === "file-report" ? choice.chosen : undefined);
  function reportChoice(answer?: FileAnswer) {
    if (answer?.t === "transmission-report") return answer.method;
    if (answer?.t === "deployment-report") return answer.answer;
  }
  const checked = $derived(reportChoice(choice));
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

{#snippet people(peers: typeof proposals, id: string)}
  {#if peers.length}
    <span id={id} hidden>Proposed by {peers.map(p => p.name).join(", ")}</span>
    <span class="proposers" aria-hidden="true">
      {#each peers as person (person.color)}
        <span data-response style:--color={palette.seat[person.color].color}>
          <AgentPortrait {palette} seat={person.color} label={person.name} headOnly transparent />
        </span>
      {/each}
    </span>
  {/if}
{/snippet}

<section class="decision" tabindex="-1" data-vote-return aria-label={decision.t === "psych-questions" ? "Personnel assessment" : "Choose a report"} {@attach feedback("Field questionnaire", () => ({ form: decision.t }))}>
  {#if decision.t === "file-report"}
    <h2>Which report goes to the CIA?</h2>
    <div class="copies">
      {#each decision.options as number (number)}
        {@const peers = proposals.filter(p => p.answer.t === "file-report" && p.answer.chosen === number)}
        {@const id = form + "-" + number}
        <button type="button" class="copy" data-briefing-step disabled={!editable} aria-pressed={number === selected}
          aria-describedby={peers.length ? id : undefined}
          onclick={() => draft = { t: "file-report", chosen: number }}>
          <FieldReport {palette} {number} stamp={selected ? number === selected ? "File" : "Destroy" : editable ? "Select" : undefined} />
          {#if peers.length}
            <span class="endorsement">
              <span class="proposed" aria-hidden="true">Proposed</span>
              {@render people(peers, id)}
            </span>
          {/if}
        </button>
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
          <h2><RuleTerm topic="assessment" text="Personnel assessment" /></h2>
          <p>Decide as a group. Mark one answer per question.</p>
          {#each decision.questions as q (q.number)}
            <fieldset disabled={!editable}>
              <legend><b>{q.number}.</b> {q.prompt}</legend>
              <div class="row" class:shared={!solo}>
                {#if q.kind === "scale-1-5"}<span>Strongly disagree</span>{/if}
                {#each q.kind === "agree-disagree" ? binary : scale as value (value)}
                  {@const peers = proposals.filter(p => p.answer.t === "psych-questions" && p.answer.answers[q.number] === value)}
                  {@const proposalId = form + "-" + q.number + "-" + value}
                  <label>
                    <input type="radio" data-vote data-briefing-step aria-describedby={peers.length ? proposalId : undefined}
                      name={"question-" + q.number} {value} checked={marks[q.number] === value}
                      onchange={() => draft = { t: "psych-questions", answers: { ...marks, [q.number]: value } }} />
                    {value}
                    {@render people(peers, proposalId)}
                  </label>
                {/each}
                {#if q.kind === "scale-1-5"}<span>Strongly agree</span>{/if}
              </div>
            </fieldset>
          {/each}
        {:else if report}
          <h2>{report.t === "transmission-report" ? "Transmission method" : "MEDUSA deployment"}</h2>
          <p class="quote">{legacy(report.cardId).backFlavor}</p>
          <fieldset disabled={!editable}>
            <legend>{report.t === "transmission-report" ? "Transmission method" : "MEDUSA deployment is connected to"}</legend>
            {#each options as option (option.label)}
              {@const peers = proposals.filter(p => reportChoice(p.answer) === option.key)}
              {@const id = form + "-" + option.key}
              <label class="box">
                <input type="radio" data-vote data-briefing-step name="report" value={option.label} checked={checked === option.key}
                  aria-describedby={peers.length ? id : undefined} onchange={() => draft = option.value} />
                {option.label}
                {#if peers.length}<span class="proposed" aria-hidden="true">Proposed</span>{/if}
                {@render people(peers, id)}
              </label>
            {/each}
          </fieldset>
        {/if}
      </div>
    </PaperSheet>
  {/if}
  <footer>
    {#if ballot}
      <span role="status">Vote submitted · Waiting for agreement{onanswer ? " · Withdraw to edit" : ""}</span>
    {:else if onanswer}
      <span>{decision.t === "file-report" ? "Keep one copy and destroy the other." :
        decision.t === "psych-questions" ? "Personnel file" : "Intelligence file"}</span>
      <button type="button" class="send" data-vote disabled={!complete} onclick={() => draft && onanswer?.(draft)}>{solo ? (decision.t === "file-report" ? "File report" : "Submit answers") : "Propose to group"}</button>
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
  .caption, p, legend { font-family: var(--font-typewriter); }
  .caption { font-size: var(--font-size-label); color: var(--ink-paper-muted); text-transform: uppercase; letter-spacing: 0.12em; }
  h2 { font-family: var(--font-display); text-transform: uppercase; font-size: var(--font-size-display); font-weight: 700; line-height: 1.15; }
  .pad h2 { border-bottom: 0.2rem double; padding-bottom: var(--space-2); margin-bottom: var(--space-3); }
  p, legend { line-height: 1.3; }
  .quote { white-space: pre-line; }
  fieldset { min-width: 0; margin-top: var(--space-5); border-bottom: 1px solid var(--border-paper); padding-bottom: var(--space-3); }
  b { color: var(--ink-stamp-soviet); }
  .row, label, footer { display: flex; align-items: center; gap: var(--space-3); }
  .row { margin-top: var(--space-2); justify-content: space-evenly; font-size: var(--font-size-label); }
  .row.shared { padding-bottom: var(--space-8); }
  .row label { position: relative; }
  .proposers { position: absolute; display: flex; top: calc(100% + var(--space-1)); left: 50%; transform: translateX(-50%); }
  .proposers span { width: 1.5rem; background: var(--surface-sticker); border-radius: 50%; border-bottom: 0.2rem solid var(--color); }
  .proposers span + span { margin-left: calc(-1 * var(--space-2)); }
  label { font-weight: 600; cursor: pointer; gap: var(--space-1-5); }
  label:has(:disabled) { cursor: default; }
  .box { margin-top: var(--space-3); font-size: var(--font-size-card-title); }
  input { appearance: none; border: 1px solid; border-radius: 50%; width: 1.35rem; height: 1.35rem; cursor: inherit; position: relative; }
  .box .proposers, .endorsement .proposers { position: static; transform: none; }
  .proposed { margin-left: auto; font-family: var(--font-typewriter); font-size: var(--font-size-label); font-weight: 400; }
  .box input { border-radius: 0; }
  input:checked::before, input:checked::after {
    content: ""; position: absolute; left: 40%; bottom: -20%; width: 0.2rem; height: 148%;
    background: var(--ink-stamp-allied); transform: rotate(38deg); animation: mark var(--duration-fast) var(--ease-mechanical);
  }
  input:checked::after { transform: rotate(-52deg); height: 107%; bottom: -10%; }
  label:has(:checked), label:hover { color: var(--ink-stamp-allied); }
  .copies { display: grid; width: min(100%, 55rem); grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
  .copy { position: relative; display: grid; transform: rotate(-1.25deg); }
  .endorsement {
    position: absolute; left: var(--space-6); bottom: var(--space-6); display: flex;
    align-items: center; gap: var(--space-2); color: var(--ink-paper);
  }
  .copy + .copy { transform: rotate(1.25deg); }
  .copy:not(:disabled):hover, .copy[aria-pressed=true] { outline: 0.2rem solid var(--signal-attention); }
  footer { background: var(--surface-desk); padding: var(--space-2) var(--space-3); box-shadow: var(--shadow-slip); }
  .send { background: var(--surface-saffron); color: var(--ink-paper); padding: var(--space-2) var(--space-4); font-weight: 600; }
  .send:disabled { opacity: 0.55; }
  button:not(:disabled) { cursor: pointer; }
  .send:hover:not(:disabled) { background: var(--signal-attention); }
  input:focus-visible { outline-color: var(--ink-stamp-soviet); }
  @keyframes mark { from { scale: 1.3; opacity: 0; } }
</style>
