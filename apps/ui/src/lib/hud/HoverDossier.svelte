<script lang="ts">
  import { hoverTip } from "#lib/session/hover.svelte";

  const tip = $derived(hoverTip.current);
  const pos = $derived.by(() => {
    if (!tip || typeof window === "undefined") return { left: 0, top: 0 };
    const width = 290;
    const height = 180;
    const pad = 14;
    const left =
      tip.x + pad + width > window.innerWidth ? Math.max(8, tip.x - width - pad) : tip.x + pad;
    const top =
      tip.y + pad + height > window.innerHeight ? Math.max(8, tip.y - height - pad) : tip.y + pad;
    return { left, top };
  });
</script>

{#if tip}
  <aside
    class="hover-dossier"
    style:left={`${pos.left}px`}
    style:top={`${pos.top}px`}
    role="tooltip"
  >
    <header>
      <strong>{tip.title}</strong>
      {#if tip.subtitle}
        <span class="sub">{tip.subtitle}</span>
      {/if}
    </header>
    {#if tip.body}
      <p class="body">{tip.body}</p>
    {/if}
    {#if tip.meta && tip.meta.length > 0}
      <dl class="meta">
        {#each tip.meta as row (row.label)}
          <div>
            <dt>{row.label}</dt>
            <dd class={`tone-${row.tone ?? "neutral"}`}>{row.value}</dd>
          </div>
        {/each}
      </dl>
    {/if}
  </aside>
{/if}

<style>
  .hover-dossier {
    position: fixed;
    z-index: var(--z-tooltip);
    width: 18rem;
    pointer-events: none;
    padding: 0.65rem 0.8rem;
    background: var(--surface-panel);
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    border-left: 3px solid var(--signal-attention);
    box-shadow: var(--shadow-lifted);
    backdrop-filter: blur(8px);
  }

  header {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
  }

  strong {
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .sub {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-muted);
    letter-spacing: 0.05em;
  }

  .body {
    margin: 0.4rem 0 0;
    font-size: 0.78rem;
    line-height: 1.38;
    color: var(--ink-primary);
  }

  .meta {
    margin: 0.5rem 0 0;
    padding-top: 0.45rem;
    border-top: 1px dashed var(--border-subtle);
    display: grid;
    gap: 0.25rem;
  }

  .meta div {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
  }

  dt {
    color: var(--ink-muted);
    text-transform: uppercase;
  }

  dd {
    margin: 0;
    text-align: right;
    font-weight: 700;
  }

  .tone-espionage {
    color: var(--signal-espionage);
  }

  .tone-medusa {
    color: var(--signal-medusa);
  }

  .tone-attention {
    color: var(--signal-attention);
  }

  .tone-positive {
    color: var(--signal-positive);
  }
</style>
