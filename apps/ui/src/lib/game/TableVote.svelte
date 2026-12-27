<script lang="ts">
  import { VoteButton } from "@stefan.inc/boardgame-engine/svelte";
  import type { Proposal } from "#lib/session/agreement.ts";
  import { canAdvance, type SessionView } from "#lib/session/session.svelte.ts";

  let {
    session,
    type,
    label,
    voted = label,
    ping,
    onclick,
    step = false,
    story = false,
    variant = "paper",
    tone = "good",
    disabled = false,
    busy = false,
    file = false,
  }: {
    session?: SessionView;
    type?: Proposal["type"];
    label: string;
    voted?: string;
    ping?: string;
    onclick?: () => void;
    step?: boolean;
    story?: boolean;
    variant?: "primary" | "secondary" | "deal" | "paper" | "finish" | "choice" | "ready" | "send" | "seal" | "authorize";
    tone?: "good" | "danger";
    disabled?: boolean;
    busy?: boolean;
    file?: boolean;
  } = $props();

  const bound = $derived(!!session && !!type);
  const on = $derived(bound ? session!.ballots.some(b => b.player === session!.player && b.type === type) : false);
  const isDisabled = $derived(bound ? !canAdvance(session!) || (!on && (disabled || !onclick)) : disabled || !onclick);
</script>

<span class={[['table-vote ', variant].join(''), { danger: tone === "danger", busy }]}>
  <VoteButton
    {ping}
    {on}
    {tone}
    aria-pressed={bound && session!.mode !== "solo" ? on : undefined}
    aria-disabled={busy ? "true" : undefined}
    voters={[]}
    tally=""
    label={on ? voted : label}
    disabled={isDisabled}
    onclick={() => bound && on ? session!.withdraw() : onclick?.()}
    data-vote
    data-file={file ? "" : undefined}
    data-withdraw={on ? "" : undefined}
    data-briefing-step={step ? "" : undefined}
    data-story-advance={story ? "" : undefined}
  />
</span>

<style>
  .table-vote {
    display: inline-flex;
    --bge-vote-min-width: 0;
    --bge-vote-border: none;
    --bge-vote-radius: 0;
    --bge-vote-shadow: none;
    --bge-vote-padding: var(--space-3) var(--space-5);
    --bge-vote-bg: var(--surface-desk);
    --bge-vote-color: var(--ink-primary);
    --bge-vote-hover-bg: var(--signal-attention);
    --bge-vote-hover-color: var(--ink-paper);
    --bge-vote-hover-filter: none;
    --bge-vote-on-color: var(--ink-paper);
    --bge-vote-font-family: var(--font-display);
    --bge-vote-font-size: var(--font-size-card-title);
    --bge-vote-font-weight: 700;
    --bge-vote-line-height: 1.05;
    --bge-vote-text-transform: uppercase;
    --bge-vote-check-size: 1em;
  }
  .paper {
    margin-left: auto;
    --bge-vote-padding: var(--space-3) var(--space-6);
  }
  .secondary {
    --bge-vote-padding: var(--space-2) var(--space-4);
    --bge-vote-font-family: var(--font-ui);
    --bge-vote-font-weight: 400;
    --bge-vote-text-transform: none;
  }
  .primary, .deal, .send {
    --bge-vote-bg: var(--surface-saffron);
    --bge-vote-color: var(--ink-paper);
  }
  .primary {
    --bge-vote-font-size: var(--font-size-overlay-title);
    --bge-vote-font-weight: 800;
    --bge-vote-font-style: italic;
    --bge-vote-padding: var(--space-2) var(--space-10);
  }
  .deal {
    --bge-vote-min-width: 18rem;
    --bge-vote-font-family: var(--font-ui);
    --bge-vote-font-size: var(--font-size-sheet-title);
    --bge-vote-line-height: 1.2;
    --bge-vote-text-transform: none;
    --bge-vote-padding: var(--space-2-5) var(--space-8);
    --bge-vote-shadow: var(--shadow-slip);
  }
  .finish {
    --bge-vote-padding: var(--space-3) var(--space-3);
  }
  .choice {
    --bge-vote-padding: var(--space-1) var(--space-2);
    --bge-vote-font-family: var(--font-ui);
    --bge-vote-font-size: var(--font-size-label);
    --bge-vote-font-weight: 600;
    --bge-vote-line-height: 1.15;
    --bge-vote-text-transform: none;
  }
  .ready {
    --bge-vote-padding: var(--space-3) var(--space-8);
    --bge-vote-font-family: var(--font-ui);
    --bge-vote-font-size: var(--font-size-body);
    --bge-vote-font-weight: 600;
    --bge-vote-line-height: 1.25;
    --bge-vote-text-transform: none;
    --bge-vote-hover-bg: var(--surface-desk);
    --bge-vote-hover-color: var(--signal-attention);
  }
  .send {
    --bge-vote-padding: var(--space-2) var(--space-4);
    --bge-vote-font-family: var(--font-ui);
    --bge-vote-font-size: var(--font-size-body);
    --bge-vote-font-weight: 600;
    --bge-vote-line-height: 1.25;
    --bge-vote-text-transform: none;
  }
  .seal {
    display: grid;
    width: 100%;
    margin-top: var(--space-3);
    --bge-vote-padding: var(--space-3);
    --bge-vote-font-size: var(--font-size-sheet-title);
    --bge-vote-font-weight: 800;
    --bge-vote-line-height: 1;
    --bge-vote-hover-bg: var(--surface-desk);
    --bge-vote-hover-color: var(--ink-primary);
  }
  .seal.danger {
    --bge-vote-bg: var(--ink-stamp-soviet);
    --bge-vote-hover-bg: var(--ink-stamp-soviet);
  }
  .seal.busy {
    --bge-vote-bg: var(--surface-desk);
    --bge-vote-hover-bg: var(--surface-desk);
    cursor: wait;
  }
  .seal:hover {
    --bge-vote-shadow: var(--shadow-slip);
  }
  .seal:active {
    transform: translateY(0.125rem);
  }
  .authorize {
    --bge-vote-padding: var(--space-3) var(--space-5);
    --bge-vote-bg: var(--ink-stamp-soviet);
    --bge-vote-color: var(--surface-sticker);
    --bge-vote-hover-bg: var(--surface-coffee);
    --bge-vote-hover-color: var(--surface-sticker);
    --bge-vote-radius: 0.16rem;
    --bge-vote-shadow: var(--shadow-document);
    --bge-vote-font-family: var(--font-print);
    --bge-vote-font-size: var(--font-size-sheet-title);
    --bge-vote-font-weight: 600;
    --bge-vote-line-height: 1.1;
    --bge-vote-text-transform: none;
  }
</style>
