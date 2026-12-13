<script lang="ts">
  import { VoteButton } from "@stefan.inc/boardgame-engine/svelte";
  import type { Proposal } from "#lib/session/agreement.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";

  let { session, type, label, voted, ping, onclick, step = false, story = false, variant = "paper", disabled = false }: {
    session: SessionView;
    type: Proposal["type"];
    label: string;
    voted: string;
    ping?: string;
    onclick?: () => void;
    step?: boolean;
    story?: boolean;
    variant?: "primary" | "secondary" | "deal" | "paper" | "finish" | "choice";
    disabled?: boolean;
  } = $props();

  const on = $derived(session.ballots.some(b => b.player === session.player && b.type === type));
</script>

<VoteButton
  class="table-vote {variant}"
  {ping}
  {on}
  aria-pressed={session.mode === "solo" ? undefined : on}
  voters={[]}
  tally=""
  label={on ? voted : label}
  disabled={!canAdvance(session) || (!on && (disabled || !onclick))}
  onclick={() => on ? session.withdraw() : onclick?.()}
  data-vote
  data-withdraw={on ? "" : undefined}
  data-briefing-step={step ? "" : undefined}
  data-story-advance={story ? "" : undefined}
  title={on ? "Press again to withdraw" : undefined}
/>

<style>
  :global(.bge-vote.table-vote) {
    min-width: 0;
    border: none;
    border-radius: 0;
    box-shadow: none;
    padding: var(--space-3) var(--space-5);
    background: var(--surface-desk);
    color: var(--ink-primary);
    font-weight: 700; font-size: var(--font-size-card-title); line-height: 1.05; font-family: var(--font-display);
    text-transform: uppercase;
  }
  :global(.bge-vote.table-vote.good.on) { color: var(--ink-paper); }
  :global(.bge-vote.table-vote .label) { font: inherit; }
  :global(.bge-vote.table-vote .check) { font-size: inherit; }
  :global(.bge-vote.table-vote.paper) { margin-left: auto; padding-inline: var(--space-6); }
  :global(.bge-vote.table-vote.secondary) { padding: var(--space-2) var(--space-4); font-family: var(--font-ui); font-weight: 400; text-transform: none; }
  :global(.bge-vote.table-vote.primary), :global(.bge-vote.table-vote.deal) { background: var(--surface-saffron); color: var(--ink-paper); }
  :global(.bge-vote.table-vote.primary) { font-size: var(--font-size-overlay-title); font-weight: 800; font-style: italic; padding: var(--space-2) var(--space-10); }
  :global(.bge-vote.table-vote.deal) { min-width: 18rem; font-weight: 700; font-size: var(--font-size-sheet-title); line-height: 1.2; font-family: var(--font-ui); text-transform: none; padding: var(--space-2-5) var(--space-8); box-shadow: var(--shadow-slip); }
  :global(.bge-vote.table-vote.finish) { padding-inline: var(--space-3); }
  :global(.bge-vote.table-vote.choice) { padding: var(--space-1) var(--space-2); font-weight: 600; font-size: var(--font-size-label); line-height: 1.15; font-family: var(--font-ui); text-transform: none; }
  :global(.bge-vote.table-vote:enabled:hover:not(.on)) { background: var(--signal-attention); color: var(--ink-paper); }
</style>
