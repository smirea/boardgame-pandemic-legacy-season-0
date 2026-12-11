<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { pingable } from "@stefan.inc/boardgame-engine/svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  export type ConsensusOption = {
    tag: string;
    label: string;
  };

  let {
    palette,
    mode = "unanimous",
    seats = SEATS,
    enabled = true,
    commitLabel = "Commit Table Action",
    caption,
    ping,
    idleSeat = null as PassportColor | null,
    allowedSeat = null as PassportColor | null,
    completed = false,
    unanimousVotes = $bindable<Record<PassportColor, boolean>>({
      green: true,
      black: true,
      pink: true,
      white: true,
    }),
    choiceVotes = $bindable<Partial<Record<PassportColor, "A" | "B">>>({
      green: "A",
      black: "A",
      pink: "B",
      white: "A",
    }),
    optionA = { tag: "OPTION A", label: "Option A" } as ConsensusOption,
    optionB = { tag: "OPTION B", label: "Option B" } as ConsensusOption,
    committedChoice = null as "A" | "B" | null,
    onToggleUnanimous,
    onToggleChoice,
    onCommitUnanimous,
    onCommitChoice,
  }: {
    palette: Palette;
    mode?: "unanimous" | "choice";
    seats?: readonly PassportColor[];
    enabled?: boolean;
    commitLabel?: string;
    caption?: string;
    ping?: string;
    idleSeat?: PassportColor | null;
    allowedSeat?: PassportColor | null;
    completed?: boolean;
    unanimousVotes?: Record<PassportColor, boolean>;
    choiceVotes?: Partial<Record<PassportColor, "A" | "B">>;
    optionA?: ConsensusOption;
    optionB?: ConsensusOption;
    committedChoice?: "A" | "B" | null;
    onToggleUnanimous?: (seat: PassportColor, next: boolean) => void;
    onToggleChoice?: (seat: PassportColor, next: "A" | "B") => void;
    onCommitUnanimous?: () => void;
    onCommitChoice?: (choice: "A" | "B") => void;
  } = $props();

  const effectiveVoted = (seat: PassportColor) => !(idleSeat && seat === idleSeat) && unanimousVotes[seat];
  const agreedCount = $derived(seats.filter((s) => effectiveVoted(s)).length);
  const allAgreed = $derived(!enabled || agreedCount === seats.length || Boolean(idleSeat && agreedCount >= seats.length - 1));

  const votesA = $derived(seats.filter((s) => choiceVotes[s] === "A").length);
  const votesB = $derived(seats.filter((s) => choiceVotes[s] === "B").length);
  const votesCast = $derived(votesA + votesB);
  const missingChoiceVotes = $derived(enabled && votesCast < seats.length);
  const isTied = $derived(enabled && !missingChoiceVotes && votesA === votesB);
  const majorityChoice = $derived<"A" | "B" | null>(
    !enabled ? "A" : missingChoiceVotes ? null : votesA > votesB ? "A" : votesB > votesA ? "B" : null,
  );

  function toggleUnanimousSeat(seat: PassportColor) {
    if (completed || seat === idleSeat) return;
    if (allowedSeat && seat !== allowedSeat) return;
    const next = !unanimousVotes[seat];
    if (onToggleUnanimous) {
      onToggleUnanimous(seat, next);
    } else {
      unanimousVotes = { ...unanimousVotes, [seat]: next };
    }
    soundscape.playFoley("radio-click");
  }

  function toggleChoiceSeat(seat: PassportColor) {
    if (allowedSeat && seat !== allowedSeat) return;
    const cur = choiceVotes[seat];
    const next: "A" | "B" = cur === "A" ? "B" : "A";
    if (onToggleChoice) {
      onToggleChoice(seat, next);
    } else {
      choiceVotes = { ...choiceVotes, [seat]: next };
    }
    soundscape.playFoley("radio-click");
  }

  function handleUnanimousClick() {
    if (!allAgreed || completed) return;
    onCommitUnanimous?.();
  }

  function handleChoiceClick() {
    if (!majorityChoice) return;
    onCommitChoice?.(majorityChoice);
  }

  function seatRim(seat: PassportColor): string {
    if (seat === "black") return "var(--seat-black-rim)";
    if (seat === "white") return "var(--seat-white-rim)";
    return `var(--seat-${seat})`;
  }

  function seatInk(seat: PassportColor): string {
    return seat === "white" ? "var(--ink-paper)" : "var(--surface-map-margin)";
  }
</script>

<div
  class="consensus-gate"
  {@attach feedback("TableConsensusGate", () => ({
    mode,
    enabled,
    seats,
    agreedCount,
    completed,
    majorityChoice,
  }))}
>
  {#if mode === "unanimous"}
    {#if enabled}
      <div class="gate-head">
        <span class="gate-kicker">TABLE SIGN-OFF · {agreedCount}/{seats.length} OPERATIVES</span>
        <span class="gate-state" data-ready={completed || allAgreed} data-warn={Boolean(idleSeat)}>
          {completed ? "COMMITTED" : idleSeat ? "IDLE OVERRIDE" : allAgreed ? "UNANIMOUS" : "AWAITING VOTE"}
        </span>
      </div>

      <!-- Unboxed transparent operative cutouts literally standing above the voting bar rim -->
      <div
        class="portrait-vote-bar"
        style:--seat-count={seats.length}
        role="group"
        aria-label="Operative sign-off votes"
      >
        {#each seats as seat (seat)}
          {@const voted = effectiveVoted(seat)}
          {@const isIdle = idleSeat === seat}
          <button
            type="button"
            class="voter-cutout"
            class:voted
            class:missing={!voted}
            class:idle={isIdle}
            style:--seat-col={`var(--seat-${seat})`}
            style:--seat-rim={seatRim(seat)}
            style:--seat-ink={seatInk(seat)}
            aria-pressed={voted}
            disabled={completed || isIdle || Boolean(allowedSeat && seat !== allowedSeat)}
            onclick={() => toggleUnanimousSeat(seat)}
            {@attach feedback("ConsensusVote", () => ({
              seat,
              surname: agentRoster[seat].surname,
              voted,
              idle: isIdle,
            }))}
          >
            <span class="cutout-stage">
              <AgentPortrait {palette} {seat} size="md" fill transparent />
              {#if voted}
                <span class="vote-stamp" aria-hidden="true">✓</span>
              {:else}
                <span class="missing-mark" aria-hidden="true">{isIdle ? "IDLE" : "?"}</span>
              {/if}
            </span>
            <span class="voter-name">{agentRoster[seat].surname}</span>
          </button>
        {/each}
      </div>
    {/if}

    {#if onCommitUnanimous}
      <button
        type="button"
        class="commit-action-btn"
        class:ready={allAgreed && !completed && !idleSeat}
        class:warn={(!allAgreed || Boolean(idleSeat)) && !completed}
        class:done={completed}
        disabled={!allAgreed || completed}
        onclick={handleUnanimousClick}
        {@attach ping ? pingable(ping) : () => {}}
      >
        <span class="btn-label">
          {completed
            ? "Committed ✓"
            : allAgreed
              ? commitLabel
              : `Waiting on ${seats.length - agreedCount} Operative${seats.length - agreedCount === 1 ? "" : "s"}`}
        </span>
        {#if caption && !completed}
          <span class="btn-caption">{caption}</span>
        {/if}
      </button>
    {/if}
  {:else}
    <div class="gate-head">
      <span class="gate-kicker">TABLE CONSENSUS</span>
      <span class="gate-state" data-ready={!isTied && !missingChoiceVotes}>
        {missingChoiceVotes
          ? `${votesCast}/${seats.length} VOTED`
          : isTied
            ? "TIED"
            : `${Math.max(votesA, votesB)}/${seats.length} MAJORITY`}
      </span>
    </div>

    <div
      class="portrait-vote-bar choice-bar"
      style:--seat-count={seats.length}
      role="group"
      aria-label="Operative moral fork votes"
    >
      {#each seats as seat (seat)}
        {@const choice = choiceVotes[seat]}
        {@const leading = Boolean(choice && majorityChoice === choice)}
        <button
          type="button"
          class="voter-cutout choice-cutout"
          class:voted={leading}
          class:minority={Boolean(choice) && !leading}
          class:missing={!choice}
          style:--seat-col={`var(--seat-${seat})`}
          style:--seat-rim={seatRim(seat)}
          style:--seat-ink={seatInk(seat)}
          aria-pressed={choice === "A"}
          disabled={Boolean(allowedSeat && seat !== allowedSeat)}
          onclick={() => toggleChoiceSeat(seat)}
          {@attach feedback("ConsensusVote", () => ({
            seat,
            surname: agentRoster[seat].surname,
            choice: choice ?? null,
            leading,
          }))}
        >
          <span class="cutout-stage">
            <AgentPortrait {palette} {seat} size="md" fill transparent />
            {#if choice}
              <span class="choice-pill" data-side={choice}>{choice === "A" ? optionA.tag : optionB.tag}</span>
            {:else}
              <span class="missing-mark" aria-hidden="true">?</span>
            {/if}
          </span>
          <span class="voter-name">{agentRoster[seat].surname}</span>
        </button>
      {/each}
    </div>

    <div class="tally-strips">
      <div
        class="tally-card"
        data-leading={majorityChoice === "A"}
        data-committed={committedChoice === "A"}
        {@attach feedback("ConsensusOption", () => ({ side: "A", tag: optionA.tag, votes: votesA }))}
      >
        <span class="tally-tag">{optionA.tag}</span>
        <span class="tally-label">{optionA.label}</span>
        <strong class="tally-count">{votesA}/{seats.length}</strong>
      </div>
      <div
        class="tally-card"
        data-leading={majorityChoice === "B"}
        data-committed={committedChoice === "B"}
        {@attach feedback("ConsensusOption", () => ({ side: "B", tag: optionB.tag, votes: votesB }))}
      >
        <span class="tally-tag">{optionB.tag}</span>
        <span class="tally-label">{optionB.label}</span>
        <strong class="tally-count">{votesB}/{seats.length}</strong>
      </div>
    </div>

    <button
      type="button"
      class="commit-action-btn"
      class:ready={!isTied && !missingChoiceVotes}
      class:warn={isTied || missingChoiceVotes}
      disabled={isTied || missingChoiceVotes}
      onclick={handleChoiceClick}
      {@attach ping ? pingable(ping) : () => {}}
    >
      <span class="btn-label">
        {missingChoiceVotes
          ? `Awaiting ${seats.length - votesCast} Operative${seats.length - votesCast === 1 ? "" : "s"}`
          : isTied
            ? "Tied · Break Tie to Commit"
            : majorityChoice === "A"
              ? `Commit Majority: ${optionA.tag}`
              : `Commit Majority: ${optionB.tag}`}
      </span>
    </button>
  {/if}
</div>

<style>
  .consensus-gate {
    display: grid;
    gap: var(--space-2);
    overflow: visible;
  }

  .gate-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
  }

  .gate-kicker {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-paper-muted);
  }

  .gate-state {
    padding: var(--space-0-5) var(--space-2);
    border: 1.4px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    letter-spacing: 0.06em;
    white-space: nowrap;
  }

  .gate-state[data-ready="true"] {
    border-color: var(--ink-paper);
    color: var(--ink-paper);
    background: color-mix(in srgb, var(--signal-attention) 36%, transparent);
  }

  .gate-state[data-warn="true"] {
    border-color: var(--signal-attention);
    color: var(--ink-paper);
    background: var(--signal-attention);
  }

  /* Unboxed cutouts stand directly on the bar and lift cleanly past the top hairline without colliding with .gate-head or neighbors */
  .portrait-vote-bar {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--seat-count, 4), minmax(0, 1fr));
    gap: var(--space-1-5);
    padding: var(--space-1-5) var(--space-0-5) var(--space-1-5);
    margin-top: var(--space-7);
    border-top: 1.5px solid var(--border-paper);
    border-bottom: 1.5px solid var(--border-paper);
    overflow: visible;
  }

  .voter-cutout {
    position: relative;
    width: 100%;
    padding: 0 var(--space-0-5) var(--space-0-5);
    border: 0;
    background: transparent;
    color: var(--ink-paper);
    display: grid;
    justify-items: center;
    gap: var(--space-1-5);
    cursor: pointer;
    overflow: visible;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      opacity var(--duration-fast) var(--ease-mechanical);
  }

  .voter-cutout:disabled {
    cursor: default;
  }

  .voter-cutout.voted {
    transform: translateY(-14px) scale(1.03);
  }

  .voter-cutout.voted:hover:not(:disabled) {
    transform: translateY(-18px) scale(1.06);
  }

  .voter-cutout.minority {
    transform: translateY(-4px);
  }

  .voter-cutout.minority:hover:not(:disabled) {
    transform: translateY(-10px) scale(1.03);
  }

  .voter-cutout.missing:hover:not(:disabled) {
    transform: translateY(-6px) scale(1.02);
  }

  .cutout-stage {
    position: relative;
    width: 100%;
    max-width: 4.05rem;
    height: 4.45rem;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: visible;
  }

  .voter-cutout.voted .cutout-stage :global(.agent-portrait) {
    width: min(100%, 3.95rem);
    height: auto;
    filter: drop-shadow(0 0 2px var(--seat-rim)) drop-shadow(0 6px 8px color-mix(in srgb, var(--ink-paper) 34%, transparent));
  }

  /* Minority choice voters remain 100% solid and colorful — NEVER ghosted as unvoted */
  .voter-cutout.minority .cutout-stage :global(.agent-portrait) {
    width: min(94%, 3.7rem);
    height: auto;
    filter: drop-shadow(0 4px 6px color-mix(in srgb, var(--ink-paper) 28%, transparent));
  }

  /* Hollowed dashed silhouette ONLY for genuinely unvoted / idle seats */
  .voter-cutout.missing .cutout-stage {
    border: 2px dashed var(--seat-rim);
    border-radius: 50% 50% 0.2rem 0.2rem;
    background: color-mix(in srgb, var(--surface-manila-deep) 20%, transparent);
  }

  .voter-cutout.missing .cutout-stage :global(.agent-portrait) {
    width: min(86%, 3.35rem);
    height: auto;
    opacity: 0.28;
    filter: grayscale(0.92) contrast(1.15);
  }

  .vote-stamp {
    position: absolute;
    top: -0.06rem;
    right: 0;
    width: 1.18rem;
    height: 1.18rem;
    border-radius: 50%;
    background: var(--seat-col);
    color: var(--seat-ink);
    border: 2px solid var(--seat-rim);
    box-shadow: var(--shadow-slip);
    display: grid;
    place-items: center;
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    line-height: 1;
  }

  .missing-mark {
    position: absolute;
    top: -0.34rem;
    right: -0.34rem;
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--surface-map-margin);
    border: 1.5px dashed var(--seat-rim);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    line-height: 1.1;
  }

  .choice-pill {
    position: absolute;
    bottom: -0.45rem;
    left: 50%;
    transform: translateX(-50%);
    padding: var(--space-0-5) var(--space-1-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.04em;
    white-space: nowrap;
    box-shadow: var(--shadow-slip);
  }

  .choice-pill[data-side="A"] {
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .choice-pill[data-side="B"] {
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
  }

  .voter-name {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
    padding-bottom: var(--space-0-5);
    border-bottom: 2.5px solid var(--seat-rim);
    line-height: 1.1;
  }

  .voter-cutout.missing .voter-name {
    color: var(--ink-paper-muted);
    border-bottom-style: dashed;
  }

  .choice-bar .voter-name {
    margin-top: var(--space-2);
  }

  .tally-strips {
    display: grid;
    gap: var(--space-1-5);
  }

  .tally-card {
    padding: var(--space-2) var(--space-2-5);
    border: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 62%, transparent);
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-2);
    align-items: center;
    color: var(--ink-paper);
  }

  .tally-card[data-leading="true"] {
    border-color: var(--ink-paper);
    background: color-mix(in srgb, var(--signal-attention) 30%, var(--surface-map-margin));
  }

  .tally-card[data-committed="true"] {
    border-color: var(--signal-espionage-deep);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .tally-tag {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    letter-spacing: 0.05em;
  }

  .tally-label {
    font-family: var(--font-ui);
    font-size: var(--font-size-label);
    font-weight: 600;
    line-height: 1.26;
  }

  .tally-count {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .commit-action-btn {
    width: 100%;
    padding: var(--space-2) var(--space-3-5);
    border: 1.8px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-0-5);
    justify-items: center;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .commit-action-btn.ready {
    background: var(--surface-passport-allied);
    color: var(--surface-map-margin);
  }

  .commit-action-btn.warn {
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .commit-action-btn.done {
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
  }

  .commit-action-btn:disabled {
    opacity: 0.9;
    cursor: not-allowed;
  }

  .commit-action-btn:hover:not(:disabled) {
    transform: translateY(-1px);
  }

  .btn-label {
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .btn-caption {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    opacity: 0.9;
  }
</style>
