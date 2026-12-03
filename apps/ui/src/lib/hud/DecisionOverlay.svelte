<script lang="ts">
  import { PASSPORT_COLORS, pack } from "@repo/game";
  import type { Affiliation, OccupationId, OptionItem, PassportColor, PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { playFoley } from "#lib/audio/index.ts";
  import { castPortrait, scenePlate } from "#lib/assets/index.ts";
  import AgentPortrait from "#lib/cards/AgentPortrait.svelte";
  import SymbolIcon from "#lib/cards/SymbolIcon.svelte";
  import type { AgentPortraitId, DisguiseId } from "#lib/contracts.ts";
  import { AFFILIATION_TOKENS, SEAT_TOKENS, cssVar } from "#lib/design/tokens.ts";
  import BriefcaseRitual from "#lib/rituals/BriefcaseRitual.svelte";
  import CardTearRitual from "#lib/rituals/CardTearRitual.svelte";
  import type { TableSession } from "#lib/session/session.svelte";

  type Props = {
    session: TableSession;
    view: PlayerView;
  };

  let { session, view }: Props = $props();
  let peekingBoard = $state(false);
  let pendingTearReport = $state<{ chosen: number; rejected: number } | null>(null);

  const game = $derived(view.game);
  const decision = $derived(game?.pendingTop ?? null);

  const decisionOptions = $derived.by(() => {
    const out: OptionItem[] = [];
    const seen = new Set<string>();
    for (const s of view.table.seats) {
      for (const opt of session.optionsForPlayer(s.player)) {
        if (opt.category === "decision" && !seen.has(opt.key)) {
          seen.add(opt.key);
          out.push(opt);
        }
      }
    }
    return out;
  });

  const lead = $derived(view.table.seats[0]?.player ?? session.viewer);

  // Passport forging form state (`create-aliases`)
  const PORTRAIT_IDS: readonly AgentPortraitId[] = [
    "agent-01",
    "agent-02",
    "agent-03",
    "agent-04",
    "agent-05",
    "agent-06",
    "agent-07",
    "agent-08",
  ];
  const DISGUISE_IDS: readonly (DisguiseId | null)[] = [
    null,
    "glasses",
    "mustache",
    "fedora",
    "beret",
    "scarf",
    "sunglasses",
    "ushanka",
    "headscarf",
  ];

  const DEFAULT_NAMES: Record<Affiliation, Record<PassportColor, string>> = {
    allied: { black: "Claire Mercer", green: "Arthur Sterling", pink: "Evelyn Vance", white: "David Caldwell" },
    neutral: { black: "Nadia Novak", green: "Henrik Lind", pink: "Sofia Alvarez", white: "Marco Conti" },
    soviet: { black: "Aleksei Volkov", green: "Viktor Morozov", pink: "Irina Sokolova", white: "Dmitri Orlov" },
  };

  const defaultAlliedOcc = pack.occupations.filter((o) => o.affiliation === "allied");
  let aliasDraft = $state<Record<PassportColor, { name: string; occupation: OccupationId }>>({
    black: { name: "Claire Mercer", occupation: defaultAlliedOcc[0]!.id },
    green: { name: "Arthur Sterling", occupation: defaultAlliedOcc[1]!.id },
    pink: { name: "Evelyn Vance", occupation: defaultAlliedOcc[2]!.id },
    white: { name: "David Caldwell", occupation: defaultAlliedOcc[3]!.id },
  });

  let psychDraft = $state<Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5>>({});

  $effect(() => {
    if (decision?.t === "create-aliases") {
      const aff = decision.affiliation;
      const occs = pack.occupations.filter((o) => o.affiliation === aff);
      const next = {} as Record<PassportColor, { name: string; occupation: OccupationId }>;
      PASSPORT_COLORS.forEach((color, idx) => {
        next[color] = {
          name: DEFAULT_NAMES[aff][color],
          occupation: occs[idx % occs.length]!.id,
        };
      });
      aliasDraft = next;
    } else if (decision?.t === "psych-questions") {
      const next: Record<number, "AGREE" | "DISAGREE" | 1 | 2 | 3 | 4 | 5> = {};
      for (const q of decision.questions) {
        next[q.number] = q.kind === "agree-disagree" ? "AGREE" : 3;
      }
      psychDraft = next;
    }
  });

  const seatOwnerByPassport = $derived.by(() => {
    const map = new Map<PassportColor, string>();
    for (const ts of view.table.seats) {
      map.set(session.seatColor(ts.seat), ts.name);
    }
    return map;
  });

  function submitAliases(affiliation: Affiliation) {
    session.dispatch({
      type: "DECIDE",
      player: lead,
      answer: { t: "create-aliases", entries: aliasDraft },
    });
    void affiliation;
  }

  function submitPsych() {
    session.dispatch({
      type: "DECIDE",
      player: lead,
      answer: { t: "psych-questions", answers: psychDraft },
    });
  }

  const decisionTitle = $derived.by(() => {
    if (!decision) return "";
    switch (decision.t) {
      case "create-aliases":
        return `Forge ${AFFILIATION_TOKENS[decision.affiliation].label} Passports`;
      case "psych-questions":
        return "CIA Psychological Evaluation";
      case "transmission-report":
        return "MEDUSA Transmission Method Report";
      case "deployment-report":
        return "MEDUSA Deployment Report";
      case "sabik-offer":
        return "Agent Sabik — An Offer (Box 0005)";
      case "file-report":
        return "Field Report — File One, Rip the Other";
      case "door14-briefcase":
        return "Door 14 — The New Zealand Briefcase";
      case "escalation":
        return `ESCALATION — ${decision.step.replace(/-/g, " ").toUpperCase()}`;
      case "hand-limit":
        return `Hand Limit Exceeded (${decision.seat.toUpperCase()})`;
      case "cover-mitigation":
        return `Cover Compromised (${decision.source})`;
      case "choose-liability":
        return `Select Liability Sticker (${decision.seat.toUpperCase()})`;
      case "december-choice":
        return "San Francisco Standoff — Final Decision";
      case "pick-temp-alias":
        return `Assign Temporary Alias (${decision.seat.toUpperCase()})`;
      default:
        return decision.t.replace(/-/g, " ").toUpperCase();
    }
  });
</script>

{#if decision}
  {#if pendingTearReport}
    <CardTearRitual
      title={`Operations Card ${pendingTearReport.rejected}`}
      subtitle="FILE ONE REPORT · RIP THE REJECTED REPORT"
      body={`Operations Card ${pendingTearReport.chosen} has been filed into the Intelligence Folder. Tear Operations Card ${pendingTearReport.rejected} in half to destroy it permanently.`}
      mode="card"
      onSound={playFoley}
      onCancel={() => (pendingTearReport = null)}
      onComplete={() => {
        const chosen = pendingTearReport!.chosen;
        pendingTearReport = null;
        session.dispatch({ type: "DECIDE", player: lead, answer: { t: "file-report", chosen } });
      }}
    />
  {:else if decision.t === "door14-briefcase" && !peekingBoard}
    <BriefcaseRitual
      onSound={playFoley}
      onChoose={(choice) =>
        session.dispatch({ type: "DECIDE", player: lead, answer: { t: "door14-briefcase", choice } })}
    />
  {:else if peekingBoard}
    <button type="button" class="return-pill" onclick={() => (peekingBoard = false)}>
      Return to Decision: {decisionTitle}
    </button>
  {:else}
    <div class="decision-layer">
      <section
        class="decision-panel"
        class:is-crisis={decision.t === "escalation" || decision.t === "cover-mitigation" || decision.t === "sabik-offer" || decision.t === "december-choice"}
        role="dialog"
        aria-modal="true"
        aria-label={decisionTitle}
        {@attach feedback(`Decision: ${decisionTitle}`, () => ({
          decisionType: decision.t,
          optionCount: decisionOptions.length,
        }))}
      >
        <header class="dec-head">
          <div>
            <span class="dec-eyebrow">PENDING TABLE DECISION</span>
            <h2>{decisionTitle}</h2>
          </div>
          <button type="button" class="peek-btn" onclick={() => (peekingBoard = true)}>
            Peek Board
          </button>
        </header>

        <div class="dec-body">
          {#if decision.t === "create-aliases"}
            {@const aff = decision.affiliation}
            {@const affOccs = pack.occupations.filter((o) => o.affiliation === aff)}
            <p class="lead-copy">
              Forge all four {AFFILIATION_TOKENS[aff].label} diplomatic passports (active seats plus reserve booklets). Each passport holds a unique Cover Occupation, portrait, and disguise.
            </p>
            <div class="forge-grid">
              {#each PASSPORT_COLORS as color (color)}
                {@const look = session.cosmetics.passports[color]}
                {@const tok = SEAT_TOKENS[color]}
                {@const owner = seatOwnerByPassport.get(color)}
                <div class="forge-card" style:--cover-tint={cssVar(AFFILIATION_TOKENS[aff].passportCoverToken)}>
                  <div class="forge-card-head">
                    <span class="seat-dot" style:background={cssVar(tok.colorToken)}></span>
                    <strong>{tok.label} Passport</strong>
                    <span class="owner-pill" class:is-reserve={!owner}>
                      {owner ?? "Reserve"}
                    </span>
                    <SymbolIcon kind={aff} size={18} />
                  </div>

                  <div class="forge-card-body">
                    <div class="forge-photo">
                      <AgentPortrait
                        portraitId={look.portraitId}
                        disguise={look.disguises[aff] ?? null}
                        alt={aliasDraft[color].name || `${tok.label} Operative`}
                      />
                    </div>
                    <div class="forge-fields">
                      <label class="field-lbl">
                        <span>Codename</span>
                        <input type="text" bind:value={aliasDraft[color].name} autocomplete="off" />
                      </label>

                      <label class="field-lbl">
                        <span>Cover Occupation</span>
                        <select bind:value={aliasDraft[color].occupation}>
                          {#each affOccs as occ (occ.id)}
                            <option value={occ.id}>{occ.name}</option>
                          {/each}
                        </select>
                      </label>

                      <div class="cosmetic-row">
                        <label class="field-lbl">
                          <span>Portrait</span>
                          <select
                            value={look.portraitId}
                            onchange={(e) =>
                              session.setPassportPortrait(
                                color,
                                (e.currentTarget as HTMLSelectElement).value as AgentPortraitId,
                              )}
                          >
                            {#each PORTRAIT_IDS as pid, idx (pid)}
                              <option value={pid}>Operative #{idx + 1}</option>
                            {/each}
                          </select>
                        </label>
                        <label class="field-lbl">
                          <span>Disguise</span>
                          <select
                            value={look.disguises[aff] ?? ""}
                            onchange={(e) => {
                              const v = (e.currentTarget as HTMLSelectElement).value;
                              session.setPassportDisguise(color, aff, v ? (v as DisguiseId) : null);
                            }}
                          >
                            {#each DISGUISE_IDS as did (did ?? "none")}
                              <option value={did ?? ""}>{did ? did.toUpperCase() : "None"}</option>
                            {/each}
                          </select>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              {/each}
            </div>
            <footer class="dec-foot">
              <button type="button" class="primary-btn" onclick={() => submitAliases(aff)}>
                Stamp & Issue {AFFILIATION_TOKENS[aff].label} Passports
              </button>
            </footer>
          {:else if decision.t === "psych-questions"}
            <p class="lead-copy">
              Answer each CIA Loyalty & Psych Evaluation statement honestly. Results are filed permanently in the Personnel Folder.
            </p>
            <div class="psych-list">
              {#each decision.questions as q (q.number)}
                <div class="psych-row">
                  <p><strong>Q{q.number}.</strong> {q.prompt}</p>
                  <div class="psych-choices">
                    {#if q.kind === "agree-disagree"}
                      {#each ["AGREE", "DISAGREE"] as ans (ans)}
                        <button
                          type="button"
                          class="choice-pill"
                          class:active={psychDraft[q.number] === ans}
                          onclick={() => (psychDraft[q.number] = ans as "AGREE" | "DISAGREE")}
                        >
                          {ans}
                        </button>
                      {/each}
                    {:else}
                      {#each [1, 2, 3, 4, 5] as n (n)}
                        <button
                          type="button"
                          class="choice-pill"
                          class:active={psychDraft[q.number] === n}
                          onclick={() => (psychDraft[q.number] = n as 1 | 2 | 3 | 4 | 5)}
                        >
                          {n}
                        </button>
                      {/each}
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
            <footer class="dec-foot">
              <button type="button" class="primary-btn" onclick={submitPsych}>
                File Psych Evaluation
              </button>
            </footer>
          {:else if decision.t === "sabik-offer"}
            <div class="sabik-schism">
              <div class="schism-hero">
                <img
                  class="schism-backdrop"
                  src={scenePlate("november-offer").src}
                  alt=""
                  aria-hidden="true"
                />
                <img
                  class="schism-portrait"
                  src={castPortrait("sabik-unmasked").src}
                  alt="Charles Sabik unmasked"
                />
                <p class="sabik-note">
                  "Please meet me. I'd like to talk." — Sabik lowers his collar, revealing the translucent skin left behind by Soviet COdA experiments. This table decision permanently splits the rest of 1962.
                </p>
              </div>
              <div class="schism-grid">
                <button
                  type="button"
                  class="schism-card accept-card"
                  onclick={() =>
                    session.dispatch({ type: "DECIDE", player: lead, answer: { t: "sabik-offer", choice: "accept" } })}
                >
                  <span class="schism-tag">JOIN AGENT SABIK</span>
                  <strong>Accept His Offer &amp; Open Box 0005</strong>
                  <p>
                    Break with Langley, rip up the remaining CIA Legacy Deck unread, and infiltrate CIA Headquarters to take COdA before anyone else can weaponize it.
                  </p>
                </button>
                <button
                  type="button"
                  class="schism-card decline-card"
                  onclick={() =>
                    session.dispatch({ type: "DECIDE", player: lead, answer: { t: "sabik-offer", choice: "decline" } })}
                >
                  <span class="schism-tag">STAND WITH LANGLEY</span>
                  <strong>Refuse Sabik &amp; Seal Box 0005</strong>
                  <p>
                    Remain under Dr. Helen Morris's command, end probation, and destroy Safe Deposit Box 0005 unopened at month's end.
                  </p>
                </button>
              </div>
            </div>
          {:else if decision.t === "december-choice"}
            {@const isCia = decision.variant === "cia-sabik"}
            <div class="sabik-schism">
              <div class="schism-hero">
                <img
                  class="schism-backdrop"
                  src={scenePlate("december-standoff").src}
                  alt=""
                  aria-hidden="true"
                />
                <img
                  class="schism-portrait"
                  src={castPortrait(isCia ? "sabik-unmasked" : "cooper").src}
                  alt={isCia ? "Charles Sabik in San Francisco" : "John Cooper in San Francisco"}
                />
                <p class="sabik-note">
                  {#if isCia}
                    San Francisco fog hangs past the window. Sabik raises the steel COdA syringe — one breath separates restraint from a shot in the dark.
                  {:else}
                    John Cooper stands across the dim San Francisco apartment with the COdA vial still warm in his coat pocket. Sabik waits downstairs.
                  {/if}
                </p>
              </div>
              <div class="schism-grid">
                <button
                  type="button"
                  class="schism-card accept-card"
                  onclick={() =>
                    session.dispatch({ type: "DECIDE", player: lead, answer: { t: "december-choice", choice: "a" } })}
                >
                  <span class="schism-tag">{isCia ? "FORCE · DEBRIEF 144" : "HAND OVER · DEBRIEF 138"}</span>
                  <strong>{isCia ? "Forcefully Stop Sabik" : "Turn Cooper In to Sabik"}</strong>
                  <p>
                    {isCia
                      ? "Move in hard and take the syringe by force before Sabik can act."
                      : "Keep faith with Sabik's bargain and bring Cooper down to him."}
                  </p>
                </button>
                <button
                  type="button"
                  class="schism-card decline-card"
                  onclick={() =>
                    session.dispatch({ type: "DECIDE", player: lead, answer: { t: "december-choice", choice: "b" } })}
                >
                  <span class="schism-tag">{isCia ? "MERCY · DEBRIEF 164" : "RELEASE · DEBRIEF 158"}</span>
                  <strong>{isCia ? "Talk Sabik Down" : "Let Cooper Go"}</strong>
                  <p>
                    {isCia
                      ? "Lower your weapon and reach the human being behind the COdA scar."
                      : "Step aside at the door and let your old handler vanish into the fog."}
                  </p>
                </button>
              </div>
            </div>
          {:else if decision.t === "file-report"}
            <p class="lead-copy">{decision.prompt}</p>
            <div class="schism-grid">
              {#each decision.options as opsNum (opsNum)}
                {@const otherNum = decision.options.find((n) => n !== opsNum)!}
                {@const opsArchive = pack.operationsArchive[opsNum]}
                <button
                  type="button"
                  class="schism-card"
                  onclick={() => (pendingTearReport = { chosen: opsNum, rejected: otherNum })}
                >
                  <span class="schism-tag">FILE OPERATIONS {opsNum}</span>
                  <strong>{opsArchive?.text?.split("\n")[0] || `Field Report ${opsNum}`}</strong>
                  <p>{opsArchive?.text?.slice(0, 180) ?? "File into Intelligence Folder and rip the alternate report."}</p>
                </button>
              {/each}
            </div>
          {:else}
            {#if decision.t === "escalation"}
              <p class="lead-copy">
                Escalation step: <strong>{decision.step.toUpperCase()}</strong>
                {#if decision.drawnBottomCity}
                  — Bottom Threat card drawn: <strong>{pack.cityById[decision.drawnBottomCity].name}</strong>
                {/if}
              </p>
            {/if}

            <div class="option-spread">
              {#each decisionOptions as opt (opt.key)}
                <button
                  type="button"
                  class="option-card"
                  onclick={() => session.dispatch(opt.command)}
                >
                  {opt.label}
                </button>
              {/each}
            </div>
          {/if}
        </div>
      </section>
    </div>
  {/if}
{/if}

<style>
  .decision-layer {
    position: fixed;
    inset: 0;
    z-index: var(--z-pick);
    display: grid;
    place-items: center;
    padding: 1.5rem;
    background: color-mix(in srgb, var(--surface-desk) 68%, transparent);
    backdrop-filter: blur(3px);
  }

  .decision-panel {
    width: min(94vw, 56rem);
    max-height: 84dvh;
    display: grid;
    grid-template-rows: auto 1fr;
    background: var(--surface-manila);
    color: var(--ink-paper);
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .decision-panel.is-crisis {
    border-top: 5px solid var(--signal-espionage);
  }

  .dec-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    padding: 0.95rem 1.35rem 0.7rem;
    border-bottom: 1.5px solid var(--border-paper);
    background: var(--surface-manila-deep);
  }

  .dec-eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--signal-espionage-deep);
  }

  h2 {
    margin: 0.12rem 0 0;
    font-family: var(--font-display);
    font-size: 1.65rem;
    line-height: 1;
    text-transform: uppercase;
  }

  .peek-btn {
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    cursor: pointer;
  }

  .dec-body {
    padding: 1rem 1.35rem 1.2rem;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .lead-copy {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    line-height: 1.5;
  }

  .forge-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }

  .forge-card {
    padding: 0.75rem;
    background: var(--surface-security-paper);
    border: 1.5px solid var(--border-paper);
    border-top: 4px solid var(--cover-tint);
    display: grid;
    gap: 0.5rem;
  }

  .forge-card-head {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .forge-card-head strong {
    font-family: var(--font-display);
    font-size: 1.02rem;
    text-transform: uppercase;
    margin-right: auto;
  }

  .seat-dot {
    width: 0.85rem;
    height: 0.85rem;
    border-radius: 50%;
    border: 1.5px solid var(--ink-paper);
  }

  .owner-pill {
    padding: 0.1rem 0.38rem;
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .owner-pill.is-reserve {
    background: transparent;
    color: var(--ink-paper-muted);
    border: 1px dashed var(--border-paper);
  }

  .forge-card-body {
    display: grid;
    grid-template-columns: 5.5rem 1fr;
    gap: 0.65rem;
    align-items: start;
  }

  .forge-photo {
    width: 5.5rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-desk);
    box-shadow: var(--shadow-slip);
  }

  .forge-fields {
    display: grid;
    gap: 0.42rem;
  }

  .sabik-schism {
    display: grid;
    gap: 0.9rem;
  }

  .schism-hero {
    position: relative;
    overflow: hidden;
    display: grid;
    grid-template-columns: 6.4rem 1fr;
    gap: 1rem;
    align-items: center;
    padding: 0.95rem 1.05rem;
    background: var(--surface-desk);
    border: 1.5px solid var(--ink-paper);
  }

  .schism-backdrop {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.36;
    pointer-events: none;
  }

  .schism-portrait {
    position: relative;
    z-index: 1;
    width: 6.4rem;
    aspect-ratio: 3 / 4;
    object-fit: cover;
    border: 2px solid var(--surface-manila);
    box-shadow: var(--shadow-lifted);
  }

  .sabik-note {
    position: relative;
    z-index: 1;
    margin: 0;
    padding: 0.75rem 0.95rem;
    background: color-mix(in srgb, var(--surface-security-paper) 92%, transparent);
    border-left: 4px solid var(--signal-espionage-deep);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.85rem;
    line-height: 1.52;
  }

  .schism-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.85rem;
  }

  .schism-card {
    padding: 1rem 1.1rem;
    border: 2px solid var(--ink-paper);
    background: var(--surface-security-paper);
    color: var(--ink-paper);
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .schism-card:hover {
    transform: translateY(-2px);
    background: var(--ink-paper);
    color: var(--surface-manila);
  }

  .schism-card.accept-card {
    border-top: 5px solid var(--signal-espionage);
  }

  .schism-card.decline-card {
    border-top: 5px solid var(--surface-passport-allied);
  }

  .schism-tag {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--signal-classified-deep);
  }

  .schism-card:hover .schism-tag {
    color: var(--signal-attention);
  }

  .schism-card strong {
    font-family: var(--font-display);
    font-size: 1.25rem;
    text-transform: uppercase;
  }

  .schism-card p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    line-height: 1.45;
    opacity: 0.88;
  }

  .field-lbl {
    display: grid;
    gap: 0.2rem;
  }

  .field-lbl span {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    text-transform: uppercase;
    color: var(--ink-paper-muted);
  }

  .field-lbl input,
  .field-lbl select {
    padding: 0.35rem 0.5rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
  }

  .cosmetic-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.45rem;
  }

  .psych-list {
    display: grid;
    gap: 0.55rem;
  }

  .psych-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 0.55rem 0.75rem;
    background: var(--surface-security-paper);
    border: 1px solid var(--border-paper);
  }

  .psych-row p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
  }

  .psych-choices {
    display: flex;
    gap: 0.3rem;
    flex-shrink: 0;
  }

  .choice-pill {
    padding: 0.28rem 0.6rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    cursor: pointer;
  }

  .choice-pill.active {
    background: var(--ink-paper);
    color: var(--surface-manila);
  }

  .option-spread {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 0.55rem;
  }

  .option-card {
    padding: 0.65rem 0.85rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-security-paper);
    color: var(--ink-paper);
    font-family: var(--font-ui);
    font-size: 0.86rem;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .option-card:hover {
    transform: translateY(-1px);
    background: var(--ink-paper);
    color: var(--surface-manila);
  }

  .dec-foot {
    display: flex;
    justify-content: flex-end;
    padding-top: 0.6rem;
    border-top: 1px dashed var(--border-paper);
  }

  .primary-btn {
    padding: 0.6rem 1.2rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: 1.05rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .primary-btn:hover {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }

  .return-pill {
    position: fixed;
    top: 4.2rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-pick);
    padding: 0.5rem 1.1rem;
    border: 2px solid var(--signal-attention);
    background: var(--surface-panel-solid);
    color: var(--signal-attention);
    font-family: var(--font-display);
    text-transform: uppercase;
    box-shadow: var(--shadow-lifted);
    cursor: pointer;
  }

  @media (max-width: 680px) {
    .decision-layer {
      padding: 0.6rem;
    }

    .forge-grid,
    .schism-grid,
    .schism-hero,
    .forge-card-body {
      grid-template-columns: 1fr;
    }

    .forge-photo,
    .schism-portrait {
      width: 5.5rem;
      margin: 0 auto;
    }

    .psych-row {
      flex-direction: column;
      align-items: flex-start;
    }
  }
</style>
