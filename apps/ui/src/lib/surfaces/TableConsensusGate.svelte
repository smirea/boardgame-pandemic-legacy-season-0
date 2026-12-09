<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import { VoteButton } from "@stefan.inc/boardgame-engine/svelte";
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
    enabled = true,
    commitLabel = "Commit Table Action",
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
    enabled?: boolean;
    commitLabel?: string;
    completed?: boolean;
    unanimousVotes?: Record<PassportColor, boolean>;
    choiceVotes?: Record<PassportColor, "A" | "B">;
    optionA?: ConsensusOption;
    optionB?: ConsensusOption;
    committedChoice?: "A" | "B" | null;
    onCommitUnanimous?: () => void;
    onCommitChoice?: (choice: "A" | "B") => void;
  } = $props();

  const agreedCount = $derived(SEATS.filter((s) => unanimousVotes[s]).length);
  const allAgreed = $derived(!enabled || agreedCount === SEATS.length);

  const votesA = $derived(SEATS.filter((s) => choiceVotes[s] === "A").length);
  const votesB = $derived(SEATS.filter((s) => choiceVotes[s] === "B").length);
  const isTied = $derived(enabled && votesA === votesB);
  const majorityChoice = $derived<"A" | "B" | null>(!enabled ? "A" : votesA > votesB ? "A" : votesB > votesA ? "B" : null);

  const unanimousVoters = $derived(
    SEATS.map((seat) => ({
      player: seat,
      name: agentRoster[seat].surname,
      color: palette.seat[seat].color,
      voted: unanimousVotes[seat],
    })),
  );

  const majorityVoters = $derived(
    SEATS.map((seat) => ({
      player: seat,
      name: agentRoster[seat].surname,
      color: palette.seat[seat].color,
      voted: majorityChoice !== null && choiceVotes[seat] === majorityChoice,
    })),
  );

  function toggleUnanimousSeat(seat: PassportColor) {
    if (completed) return;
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
</script>

<div class="consensus-gate">
  {#if mode === "unanimous"}
    {#if enabled}
      <div class="gate-head">
        <span class="gate-kicker">TABLE SIGN-OFF · {agreedCount}/{SEATS.length} SEATS</span>
        <span class="gate-state" data-ready={completed || allAgreed}>
          {completed ? "COMMITTED" : allAgreed ? "UNANIMOUS" : "HOLDING FOR SEAT"}
        </span>
      </div>

      <div class="seat-row" role="group" aria-label="Seat sign-off switches">
        {#each SEATS as seat (seat)}
          <InspectSlip {palette} stamp={`${seat.toUpperCase()} SEAT`} headline={agentRoster[seat].surname}>
            <p class="slip-text">
              {completed
                ? `${agentRoster[seat].surname}'s sign-off is permanently recorded for this completed act.`
                : unanimousVotes[seat]
                  ? `${agentRoster[seat].surname} has signed off on this irreversible table act. Click to withhold.`
                  : `${agentRoster[seat].surname} is holding confirmation. Click to sign off.`}
            </p>
            {#snippet trigger()}
              <button
                type="button"
                class="seat-chip"
                style:--seat-col={`var(--seat-${seat})`}
                aria-pressed={unanimousVotes[seat]}
                disabled={completed}
                onclick={() => toggleUnanimousSeat(seat)}
              >
                <i></i>
                <span>{seat.toUpperCase()}</span>
                <strong>{unanimousVotes[seat] ? "✓" : "…"}</strong>
              </button>
            {/snippet}
          </InspectSlip>
        {/each}
      </div>
    {/if}

    {#if onCommitUnanimous}
      <div class="vote-host" data-locked={!allAgreed || completed}>
        <VoteButton
          label={completed ? "Committed" : allAgreed ? commitLabel : `Waiting on ${SEATS.length - agreedCount} Seat${SEATS.length - agreedCount === 1 ? "" : "s"}`}
          tally="agreed"
          voters={enabled ? unanimousVoters : [unanimousVoters[0]!]}
          on={allAgreed && !completed}
          warn={!allAgreed && !completed}
          disabled={!allAgreed || completed}
          onclick={handleUnanimousClick}
        />
      </div>
    {/if}
  {:else}
    <div class="gate-head">
      <span class="gate-kicker">TABLE CONSENSUS · CLICK SEATS TO VOTE</span>
      <span class="gate-state" data-ready={!isTied}>
        {isTied ? "TIED 2–2" : `${Math.max(votesA, votesB)}/${SEATS.length} MAJORITY`}
      </span>
    </div>

    <div class="seat-grid" role="group" aria-label="Seat moral fork votes">
      {#each SEATS as seat (seat)}
        <InspectSlip {palette} stamp={`${seat.toUpperCase()} SEAT`} headline={agentRoster[seat].surname}>
          <p class="slip-text">Click to switch {agentRoster[seat].surname}'s vote between {optionA.tag} and {optionB.tag}.</p>
          {#snippet trigger()}
            <button
              type="button"
              class="seat-vote-btn"
              style:--seat-col={`var(--seat-${seat})`}
              aria-pressed={choiceVotes[seat] === "A"}
              onclick={() => toggleChoiceSeat(seat)}
            >
              <i></i>
              <span>{seat.toUpperCase()}</span>
              <strong>{choiceVotes[seat] === "A" ? optionA.tag : optionB.tag}</strong>
            </button>
          {/snippet}
        </InspectSlip>
      {/each}
    </div>

    <div class="tally-strips">
      <div class="tally-card" data-leading={majorityChoice === "A"} data-committed={committedChoice === "A"}>
        <span class="tally-tag">{optionA.tag}</span>
        <span class="tally-label">{optionA.label}</span>
        <strong class="tally-count">{votesA}/{SEATS.length}</strong>
      </div>
      <div class="tally-card" data-leading={majorityChoice === "B"} data-committed={committedChoice === "B"}>
        <span class="tally-tag">{optionB.tag}</span>
        <span class="tally-label">{optionB.label}</span>
        <strong class="tally-count">{votesB}/{SEATS.length}</strong>
      </div>
    </div>

    <div class="vote-host" data-locked={isTied}>
      <VoteButton
        label={isTied
          ? "Tied 2–2 · Break Tie to Commit"
          : majorityChoice === "A"
            ? `Commit Majority: ${optionA.tag}`
            : `Commit Majority: ${optionB.tag}`}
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
    gap: 0.42rem;
  }

  .gate-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
  }

  .gate-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .gate-state {
    padding: 0.08rem 0.36rem;
    border: 1.2px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .gate-state[data-ready="true"] {
    border-color: var(--ink-paper);
    color: var(--ink-paper);
    background: color-mix(in srgb, var(--signal-attention) 34%, transparent);
  }

  .seat-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.28rem;
  }

  .seat-row :global(.inspect-anchor),
  .seat-grid :global(.inspect-anchor) {
    width: 100%;
  }

  .seat-chip {
    width: 100%;
    padding: 0.24rem 0.28rem;
    border: 1.2px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 76%, transparent);
    color: var(--ink-paper);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.24rem;
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    cursor: pointer;
  }

  .seat-chip[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: var(--surface-map-margin);
  }

  .seat-chip i,
  .seat-vote-btn i {
    width: 0.48rem;
    height: 0.48rem;
    border-radius: 50%;
    background: var(--seat-col);
    border: 1px solid var(--ink-paper);
    flex-shrink: 0;
  }

  .seat-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.34rem;
  }

  .seat-vote-btn {
    width: 100%;
    padding: 0.3rem 0.44rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: flex;
    align-items: center;
    gap: 0.32rem;
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    cursor: pointer;
  }

  .seat-vote-btn strong {
    margin-left: auto;
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    color: var(--signal-espionage-deep);
  }

  .tally-strips {
    display: grid;
    gap: 0.32rem;
  }

  .tally-card {
    padding: 0.34rem 0.5rem;
    border: 1.4px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 58%, transparent);
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.42rem;
    align-items: center;
    color: var(--ink-paper);
  }

  .tally-card[data-leading="true"] {
    border-color: var(--ink-paper);
    background: color-mix(in srgb, var(--signal-attention) 28%, var(--surface-map-margin));
  }

  .tally-card[data-committed="true"] {
    border-color: var(--signal-espionage-deep);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .tally-tag {
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    opacity: 0.85;
  }

  .tally-label {
    font-family: var(--font-ui);
    font-size: 0.76rem;
    font-weight: 600;
    line-height: 1.2;
  }

  .tally-count {
    font-family: var(--font-display);
    font-size: 0.92rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .vote-host {
    --signal-positive: var(--surface-passport-allied);
  }

  .vote-host :global(button) {
    width: 100%;
    padding: 0.44rem 0.72rem;
    border: 1.6px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.88rem;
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
    font-size: 0.78rem;
    line-height: 1.35;
  }
</style>
