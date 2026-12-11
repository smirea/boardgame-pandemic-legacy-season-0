<script lang="ts">
  import { pack, type Answer, type PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import RitualBench from "#lib/rituals/RitualBench.svelte";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { choices, type CrisisProps } from "./decision.ts";
  import Inspect from "./Inspect.svelte";
  import Pages from "./Pages.svelte";

  type FileKind = "file-report" | "kill-contact" | "transmission-report" | "deployment-report" | "psych-questions";
  let { view, palette, session, decision, stepAside, visibleSeats }: CrisisProps<FileKind> & {
    visibleSeats: readonly PassportColor[];
  } = $props();

  const contacts = $derived(choices(view, "kill-contact").map((opt) => {
    const { passport, affiliation, assetIndex } = opt.answer;
    const alias = view.campaign.passports[passport].aliases[affiliation];
    const asset = alias.assets[assetIndex]!;
    return { ...opt, alias, asset, name: pack.assetById[asset.id].name };
  }));
  let marked = $state<string>();
  const target = $derived(contacts.length === 1 ? contacts[0] : contacts.find((c) => c.key === marked));

  const reports = $derived(choices(view, "file-report").map((opt) => {
    const number = opt.answer.chosen;
    const text = pack.operationsArchive[number]?.flavor;
    if (!text) throw new Error(`Missing field report ${number}`);
    return { ...opt, number, text };
  }));
  let picked = $state<number>();
  const keep = $derived(reports.find((r) => r.number === picked));
  const destroy = $derived(reports.find((r) => r.number !== picked));

  const methods = { airborne: "Airborne", "animal-contact": "Animal contact", saliva: "Saliva", waterborne: "Waterborne" };
  const connections = { jellyfish: "Jellyfish", "agent-sabik": "Agent Sabik", pollen: "Pollen", unknown: "We don’t know" };
  let answers = $state<Extract<Answer, { t: "psych-questions" }>["answers"]>({});
  const assessment = $derived(choices(view, "psych-questions")[0]);

  function submit() {
    if (assessment) session.send({
      ...assessment.command, answer: { t: "psych-questions", answers: { ...answers } },
    });
  }
</script>

{#if decision.t === "file-report"}
  {#if keep && destroy}
    <RitualBench {palette} ritual="card-tear" syncedWitness={false}
      live={{
        report: { number: destroy.number, text: destroy.text },
        code: "FIELD REPORTS",
        title: `Destroy Report ${destroy.number}`,
        ruleText: `Only Report ${keep.number} goes to Langley. Destroy this copy to file your account.`,
        commitLabel: `Destroy ${destroy.number} & file ${keep.number}`,
        seats: visibleSeats, onstepaside: stepAside,
        oncommit: () => session.send(keep!.command),
      }} />
  {:else}
    <section class="reports develop" aria-label="File Field Report Dilemma" {@attach feedback("FieldReports")}>
      <PaperSheet {palette} stock="margin" seed={751}>
        <div class="row wire">
          <div>
            <span class="stamp">File one report · Destroy the other</span>
            <h2 class="ink">What do we tell Langley?</h2>
          </div>
          <Inspect {stepAside} />
        </div>
      </PaperSheet>
      <div class="pair">
        {#each reports as item, i (item.number)}
          <PaperSheet {palette} stock={i ? "security" : "manila"} seed={754 + i} crease tilt={i ? 1.7 : -1.7}>
            <article class="wire" {@attach feedback("FieldReportOption", () => ({ opsNum: item.number }))}>
              <header class="row">
                <span class="slug">Field report {item.number}</span>
                <strong class="stamp">{view.campaign.monthName}</strong>
              </header>
              <p>{item.text}</p>
              <button type="button" class="go" data-testid={`file-report-pick-${item.number}`}
                onclick={() => {
                  soundscape.playFoley("paper-slide");
                  picked = item.number;
                }}>File report {item.number}</button>
            </article>
          </PaperSheet>
        {/each}
      </div>
    </section>
  {/if}
{:else if decision.t === "kill-contact" && target}
  <RitualBench {palette} ritual="contact-strike" syncedWitness={false}
    live={{
      code: "CONTACT COMPROMISED",
      title: `Cross out ${target.name}`,
      ruleText: `Strike the contact from ${target.alias.name}’s ${target.alias.affiliation} passport. This contact can never be used again.`,
      commitLabel: `Strike out ${target.name}`,
      contactName: target.name,
      contactCity: target.asset.city ? pack.cityById[target.asset.city].name : target.alias.name,
      seats: visibleSeats, onstepaside: stepAside, oncommit: () => session.send(target!.command),
    }} />
{:else}
  <section class="file develop" {@attach feedback("IntelligenceFile", () => ({ kind: decision.t }))}>
    <PaperSheet {palette} stock="margin" tilt={-0.8} crease seed={743} elevated>
      <div class="wire">
        <header class="row">
          <span class="slug">{decision.t === "psych-questions" ? "Personnel" : "Intelligence"} · {view.campaign.monthName}</span>
          <Inspect {stepAside} />
        </header>
        {#if decision.t === "kill-contact"}
          <h2 class="ink">One contact has to go.</h2>
          <p>{decision.source} · Cross one name off the books permanently.</p>
          <Pages items={contacts} size={6}>
            {#snippet children(items, start)}
              <div class="pair">
                {#each items as item, i (item.key)}
                  <button type="button" class="pick contact" onclick={() => (marked = item.key)}
                    data-testid={`kill-contact-pick-${start + i}`} {@attach feedback("KillContactOption", () => ({ key: item.key }))}>
                    <img src={getCardArtUrl("asset", item.asset.id)} alt="" />
                    <span>{item.name}{item.asset.city ? " · " + pack.cityById[item.asset.city].name : ""}
                      <small>{item.alias.name} · {item.alias.affiliation}</small>
                    </span>
                  </button>
                {/each}
              </div>
            {/snippet}
          </Pages>
        {:else if decision.t === "psych-questions"}
          <h2 class="ink">Psychological assessment</h2>
          <div class="questions" {@attach feedback("PsychEvaluationCard", () => ({ questions: decision.questions.length }))}>
            {#each decision.questions as q (q.number)}
              {@const values = q.kind === "agree-disagree" ? ["AGREE", "DISAGREE"] as const : [1, 2, 3, 4, 5] as const}
              <div class="row foot" {@attach feedback("PsychQuestion", () => ({ number: q.number, answer: answers[q.number] }))}>
                <p><strong>{q.number}.</strong> {q.prompt}</p>
                <div class="bubbles" role="group" aria-label={`Question ${q.number}`}>
                  {#each values as value (value)}
                    <button type="button" class:word={typeof value === "string"}
                      aria-pressed={answers[q.number] === value}
                      data-testid={`psych-q${q.number}-${String(value).toLowerCase()}`}
                      onclick={() => {
                        answers[q.number] = value;
                        soundscape.playFoley("typewriter");
                      }}>{value}</button>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
          <footer class="row">
            <span class="stamp">{decision.questions.some((q) => q.kind === "scale-1-5") ? "1 Strongly disagree – 5 Strongly agree" : "Agree as a group"}</span>
            <button type="button" class="go" data-testid="psych-submit" onclick={submit}
              disabled={!assessment || decision.questions.some((q) => answers[q.number] === undefined)}>File evaluation</button>
          </footer>
        {:else}
          <div class="memo">
            <img src={getCardArtUrl("event", "encoded-messages")} alt="" />
            {#if decision.t === "transmission-report"}
              <h2 class="ink">How does MEDUSA spread?</h2>
            {:else}
              <h2 class="ink">What is the deployment of MEDUSA connected to?</h2>
            {/if}
          </div>
          <span class="stamp">Choose one answer to file</span>
          <div class="pair">
            {#each choices(view, decision.t) as opt (opt.key)}
              {@const answer = opt.answer}
              <button type="button" class="pick memo-answer"
                data-testid={answer.t === "transmission-report" ? `transmission-${answer.method}` : `deployment-${answer.answer}`}
                onclick={() => session.send(opt.command)} {@attach feedback("IntelMemoOption", () => ({ key: opt.key }))}>
                {answer.t === "transmission-report" ? methods[answer.method] : connections[answer.answer]}
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </PaperSheet>
  </section>
{/if}

<style>
  .file { width: 47rem; }
  .slug { margin-left: calc(-1 * var(--space-8)); }
  .reports { display: grid; gap: var(--space-6); justify-items: center; }
  .reports .row.wire { gap: var(--space-10); padding-block: var(--space-3); }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
  .reports .pair { width: 62rem; gap: var(--space-5); }
  article.wire { height: 100%; grid-template-rows: auto 1fr auto; justify-items: start; }
  article header { width: 100%; }
  article p {
    white-space: pre-line;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.26;
  }
  .contact, .memo, .bubbles { display: flex; gap: var(--space-3); align-items: center; }
  .contact img { width: 5rem; }
  small { display: block; font-family: var(--font-ui); font-weight: 500; font-size: var(--font-size-body); }
  .questions { display: grid; gap: var(--space-4); }
  .questions .foot { border-width: 1px; }
  .bubbles { gap: var(--space-1-5); }
  .bubbles button {
    width: 2.25rem;
    height: 2.25rem;
    font-family: var(--font-display);
    border: 0.13rem solid;
    border-radius: 50%;
    font-weight: 800;
    cursor: pointer;
  }
  .bubbles .word { width: 5rem; border-radius: 0; font-size: var(--font-size-body); }
  .bubbles button[aria-pressed="false"]:hover { color: var(--surface-lagoon); }
  .bubbles [aria-pressed="true"] { color: var(--surface-map-margin); background: var(--ink-paper) url("../game/art/grain.svg"); }
  .memo { gap: var(--space-5); }
  .memo img { width: 12rem; mix-blend-mode: multiply; }
  .memo-answer { font-size: var(--font-size-sheet-title); padding: var(--space-3); }
</style>
