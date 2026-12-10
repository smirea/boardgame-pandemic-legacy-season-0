<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { VoteButton } from "@stefan.inc/boardgame-engine/svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";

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
    completed = false,
    unanimousVotes = $bindable<Record<PassportColor, boolean>>({
      green: true,
      black: true,
      pink: true,
      white: true,
    }),
    choiceVotes = $bindable<Record<PassportColor, "A" | "B">>({
      green: "A",
      black: "A",
      pink: "B",
      white: "A",
    }),
    optionA = { tag: "OPTION A", label: "Option A" } as ConsensusOption,
    optionB = { tag: "OPTION B", label: "Option B" } as ConsensusOption,
    committedChoice = null as "A" | "B" | null,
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
    completed?: boolean;
    unanimousVotes?: Record<PassportColor, boolean>;
    choiceVotes?: Record<PassportColor, "A" | "B">;
    optionA?: ConsensusOption;
    optionB?: ConsensusOption;
    committedChoice?: "A" | "B" | null;
    onCommitUnanimous?: () => void;
    onCommitChoice?: (choice: "A" | "B") => void;
  } = $props();

  const effectiveVoted = (seat: PassportColor) => !(idleSeat && seat === idleSeat) && unanimousVotes[seat];
  const agreedCount = $derived(seats.filter((s) => effectiveVoted(s)).length);
  const allAgreed = $derived(!enabled || agreedCount === seats.length || Boolean(idleSeat && agreedCount >= seats.length - 1));

  const votesA = $derived(seats.filter((s) => choiceVotes[s] === "A").length);
  const votesB = $derived(seats.filter((s) => choiceVotes[s] === "B").length);
  const isTied = $derived(enabled && votesA === votesB);
  const majorityChoice = $derived<"A" | "B" | null>(!enabled ? "A" : votesA > votesB ? "A" : votesB > votesA ? "B" : null);

  const unanimousVoters = $derived(
    seats.map((seat) => ({
      player: seat,
      name: agentRoster[seat].surname,
      color: palette.seat[seat].color,
      voted: effectiveVoted(seat),
    })),
  );

  const majorityVoters = $derived(
    seats.map((seat) => ({
      player: seat,
      name: agentRoster[seat].surname,
      color: palette.seat[seat].color,
      voted: majorityChoice !== null && choiceVotes[seat] === majorityChoice,
    })),
  );

  function toggleUnanimousSeat(seat: PassportColor) {
    if (completed || seat === idleSeat) return;
    unanimousVotes = { ...unanimousVotes, [seat]: !unanimousVotes[seat] };
    soundscape.playFoley("radio-click");
  }

  function toggleChoiceSeat(seat: PassportColor) {
    choiceVotes = { ...choiceVotes, [seat]: choiceVotes[seat] === "A" ? "B" : "A" };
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

<div class="consensus-gate">
  {#if mode === "unanimous"}
    {#if enabled}
      <div class="gate-head">
        <span class="gate-kicker">TABLE SIGN-OFF · {agreedCount}/{seats.length} OPERATIVES</span>
        <span class="gate-state" data-ready={completed || allAgreed} data-warn={Boolean(idleSeat)}>
          {completed ? "COMMITTED" : idleSeat ? "IDLE OVERRIDE" : allAgreed ? "UNANIMOUS" : "AWAITING VOTE"}
        </span>
      </div>

      <!-- Elevated Operative Portrait Medallions: voted agents lift & expand cleanly above the bar; missing seats hollow into dashed silhouettes -->
      <div
        class="portrait-vote-bar"
        style:--seat-count={seats.length}
        role="group"
        aria-label="Operative sign-off votes"
      >
        {#each seats as seat (seat)}
          {@const voted = effectiveVoted(seat)}
          {@const isIdle = idleSeat === seat}
          <InspectSlip {palette} stamp={`${seat.toUpperCase()} SEAT`} headline={agentRoster[seat].surname}>
            <p class="slip-text">
              {completed
                ? `${agentRoster[seat].surname}'s sign-off is permanently recorded for this completed act.`
                : isIdle
                  ? `${agentRoster[seat].surname} is currently idle. Remaining operatives can override.`
                  : voted
                    ? `${agentRoster[seat].surname} has signed off. Click to withhold vote.`
                    : `${agentRoster[seat].surname} has not voted yet. Click to sign off.`}
            </p>
            {#snippet trigger()}
              <button
                type="button"
                class="voter-medallion"
                class:voted
                class:missing={!voted}
                class:idle={isIdle}
                style:--seat-col={`var(--seat-${seat})`}
                style:--seat-rim={seatRim(seat)}
                style:--seat-ink={seatInk(seat)}
                aria-pressed={voted}
                disabled={completed || isIdle}
                onclick={() => toggleUnanimousSeat(seat)}
              >
                <span class="portrait-frame">
                  <AgentPortrait {palette} {seat} width={76} height={92} transparent />
                  {#if voted}
                    <span class="vote-stamp" aria-hidden="true">✓</span>
                  {:else}
                    <span class="missing-mark" aria-hidden="true">{isIdle ? "IDLE" : "?"}</span>
                  {/if}
                </span>
                <span class="voter-name">{agentRoster[seat].surname}</span>
              </button>
            {/snippet}
          </InspectSlip>
        {/each}
      </div>
    {/if}

    {#if onCommitUnanimous}
      <div class="vote-host" data-locked={!allAgreed || completed}>
        <VoteButton
          label={completed
            ? "Committed"
            : allAgreed
              ? commitLabel
              : `Waiting on ${seats.length - agreedCount} Operative${seats.length - agreedCount === 1 ? "" : "s"}`}
          {caption}
          {ping}
          tally="agreed"
          voters={enabled ? unanimousVoters : [unanimousVoters[0]!]}
          on={allAgreed && !completed && !idleSeat}
          warn={(!allAgreed || Boolean(idleSeat)) && !completed}
          disabled={!allAgreed || completed}
          onclick={handleUnanimousClick}
        />
      </div>
    {/if}
  {:else}
    <div class="gate-head">
      <span class="gate-kicker">TABLE CONSENSUS · CLICK PORTRAITS TO VOTE</span>
      <span class="gate-state" data-ready={!isTied}>
        {isTied ? "TIED 2–2" : `${Math.max(votesA, votesB)}/${seats.length} MAJORITY`}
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
        {@const leading = majorityChoice === choice}
        <InspectSlip {palette} stamp={`${seat.toUpperCase()} SEAT`} headline={agentRoster[seat].surname}>
          <p class="slip-text">Click to switch {agentRoster[seat].surname}'s vote between {optionA.tag} and {optionB.tag}.</p>
          {#snippet trigger()}
            <button
              type="button"
              class="voter-medallion choice-medallion"
              class:voted={leading}
              class:missing={!leading}
              style:--seat-col={`var(--seat-${seat})`}
              style:--seat-rim={seatRim(seat)}
              aria-pressed={choice === "A"}
              onclick={() => toggleChoiceSeat(seat)}
            >
              <span class="portrait-frame">
                <AgentPortrait {palette} {seat} width={76} height={92} transparent />
                <span class="choice-pill" data-side={choice}>{choice === "A" ? optionA.tag : optionB.tag}</span>
              </span>
              <span class="voter-name">{agentRoster[seat].surname}</span>
            </button>
          {/snippet}
        </InspectSlip>
      {/each}
    </div>

    <div class="tally-strips">
      <div class="tally-card" data-leading={majorityChoice === "A"} data-committed={committedChoice === "A"}>
        <span class="tally-tag">{optionA.tag}</span>
        <span class="tally-label">{optionA.label}</span>
        <strong class="tally-count">{votesA}/{seats.length}</strong>
      </div>
      <div class="tally-card" data-leading={majorityChoice === "B"} data-committed={committedChoice === "B"}>
        <span class="tally-tag">{optionB.tag}</span>
        <span class="tally-label">{optionB.label}</span>
        <strong class="tally-count">{votesB}/{seats.length}</strong>
      </div>
    </div>

    <div class="vote-host" data-locked={isTied}>
      <VoteButton
        label={isTied
          ? "Tied 2–2 · Break Tie to Commit"
          : majorityChoice === "A"
            ? `Commit Majority: ${optionA.tag}`
            : `Commit Majority: ${optionB.tag}`}
        {ping}
        tally="agreed"
        voters={majorityVoters}
        on={!isTied}
        warn={isTied}
        disabled={isTied}
        onclick={handleChoiceClick}
      />
    </div>
  {/if}
</div>

<style>
  .consensus-gate {
    display: grid;
    gap: 0.56rem;
    overflow: visible;
  }

  .gate-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.45rem;
  }

  .gate-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-paper-muted);
  }

  .gate-state {
    padding: 0.14rem 0.48rem;
    border: 1.4px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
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

  /* Bar intentionally allows voted character cutouts to lift & expand cleanly above its top rim */
  .portrait-vote-bar {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--seat-count, 4), minmax(0, 1fr));
    gap: 0.45rem;
    padding: 0.72rem 0.42rem 0.38rem;
    margin-top: 0.25rem;
    border-top: 1.5px solid var(--border-paper);
    border-bottom: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 48%, transparent);
    overflow: visible;
  }

  .portrait-vote-bar :global(.inspect-anchor) {
    width: 100%;
    overflow: visible;
  }

  .voter-medallion {
    position: relative;
    width: 100%;
    padding: 0.26rem 0.22rem 0.34rem;
    border: 0;
    background: transparent;
    color: var(--ink-paper);
    display: grid;
    justify-items: center;
    gap: 0.44rem;
    cursor: pointer;
    overflow: visible;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      opacity var(--duration-fast) var(--ease-mechanical);
  }

  .voter-medallion:disabled {
    cursor: default;
  }

  .voter-medallion.voted {
    transform: translateY(-10px) scale(1.06);
  }

  .voter-medallion.voted:hover:not(:disabled) {
    transform: translateY(-14px) scale(1.09);
  }

  .voter-medallion.missing:hover:not(:disabled) {
    transform: translateY(-4px) scale(1.02);
  }

  .portrait-frame {
    position: relative;
    width: 3.7rem;
    height: 4.55rem;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    border-radius: 0.45rem;
    overflow: visible;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .voter-medallion.voted .portrait-frame {
    background: color-mix(in srgb, var(--seat-col) 22%, var(--surface-map-margin));
    border: 2.2px solid var(--seat-rim);
    box-shadow:
      0 6px 12px color-mix(in srgb, var(--ink-paper) 28%, transparent),
      inset 0 0 0 1.5px var(--surface-map-margin);
  }

  .voter-medallion.voted .portrait-frame :global(.agent-portrait) {
    width: 3.85rem;
    height: auto;
    margin-bottom: 1px;
    transform: translateY(-2px);
    filter: drop-shadow(0 3px 4px color-mix(in srgb, var(--ink-paper) 36%, transparent));
  }

  /* Hollowed dashed-outline silhouette for unvoted / missing seats */
  .voter-medallion.missing .portrait-frame {
    background: color-mix(in srgb, var(--surface-manila-deep) 24%, transparent);
    border: 2px dashed var(--seat-rim);
  }

  .voter-medallion.missing .portrait-frame :global(.agent-portrait) {
    width: 3.45rem;
    height: auto;
    opacity: 0.34;
    filter: grayscale(0.88) contrast(1.15);
  }

  .voter-medallion.choice-medallion.missing .portrait-frame :global(.agent-portrait) {
    opacity: 0.72;
    filter: saturate(0.65);
  }

  .vote-stamp {
    position: absolute;
    top: -0.34rem;
    right: -0.34rem;
    width: 1.24rem;
    height: 1.24rem;
    border-radius: 50%;
    background: var(--seat-col);
    color: var(--seat-ink);
    border: 2px solid var(--seat-rim);
    box-shadow: var(--shadow-slip);
    display: grid;
    place-items: center;
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    line-height: 1;
  }

  .missing-mark {
    position: absolute;
    top: -0.32rem;
    right: -0.32rem;
    padding: 0.08rem 0.32rem;
    background: var(--surface-map-margin);
    border: 1.5px dashed var(--seat-col);
    color: var(--ink-paper-muted);
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    line-height: 1.1;
  }

  .choice-pill {
    position: absolute;
    bottom: -0.45rem;
    left: 50%;
    transform: translateX(-50%);
    padding: 0.08rem 0.34rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.66rem;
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
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
    padding-top: 0.14rem;
    border-bottom: 2.5px solid var(--seat-rim);
    line-height: 1.1;
  }

  .voter-medallion.missing .voter-name {
    color: var(--ink-paper-muted);
    border-bottom-style: dashed;
  }

  .choice-bar .voter-name {
    margin-top: 0.56rem;
  }

  .tally-strips {
    display: grid;
    gap: 0.36rem;
  }

  .tally-card {
    padding: 0.44rem 0.58rem;
    border: 1.5px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 62%, transparent);
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.5rem;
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
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.05em;
  }

  .tally-label {
    font-family: var(--font-ui);
    font-size: 0.86rem;
    font-weight: 600;
    line-height: 1.26;
  }

  .tally-count {
    font-family: var(--font-display);
    font-size: 1.05rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .vote-host {
    --signal-positive: var(--surface-passport-allied);
  }

  .vote-host :global(button) {
    width: 100%;
    padding: 0.52rem 0.82rem;
    border: 1.6px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.94rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .vote-host[data-locked="true"] :global(button) {
    opacity: 0.92;
    cursor: not-allowed;
  }

  .slip-text {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.38;
  }
</style>
