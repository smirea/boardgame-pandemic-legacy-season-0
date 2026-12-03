<script lang="ts">
  import { pack } from "@repo/game";
  import type { PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CloseButton, Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { scanForRef } from "#lib/scans.generated.ts";

  type Props = {
    view: PlayerView;
    initialTab?: "intel" | "personnel" | "rules" | "readings";
    onclose: () => void;
    onpeek?: (refId: string, label: string) => void;
  };

  let { view, initialTab = "intel", onclose, onpeek }: Props = $props();
  let tab = $state<"intel" | "personnel" | "rules" | "readings">("intel");
  let query = $state("");

  $effect(() => {
    tab = initialTab;
  });

  const c = $derived(view.campaign);
  const filteredReadings = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = [...c.readings].reverse();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.ref.toLowerCase().includes(q) ||
        r.text.toLowerCase().includes(q),
    );
  });
</script>

<Scrim label="Campaign Folders and Archives" kind="cover" onclose={onclose} clickaway>
  <section
    class="folder-modal"
    role="dialog"
    aria-label="Campaign Folders and Archives"
    {@attach feedback("Campaign Folders", () => ({
      tab,
      intelCount: c.intelFile.length,
      personnelCount: c.personnelFile.length,
      rulesCount: c.rules.length,
      readingsCount: c.readings.length,
    }))}
  >
    <header class="folder-tabs">
      <button type="button" class:active={tab === "intel"} onclick={() => (tab = "intel")}>
        Intelligence Folder ({c.intelFile.length})
      </button>
      <button type="button" class:active={tab === "personnel"} onclick={() => (tab = "personnel")}>
        Personnel Folder ({c.personnelFile.length})
      </button>
      <button type="button" class:active={tab === "rules"} onclick={() => (tab = "rules")}>
        Unlocked Rules ({c.rules.length})
      </button>
      <button type="button" class:active={tab === "readings"} onclick={() => (tab = "readings")}>
        Debrief & Legacy Archive ({c.readings.length})
      </button>
      <span class="spacer"></span>
      <CloseButton label="Close folders" onclick={onclose} />
    </header>

    <div class="folder-body">
      {#if tab === "intel"}
        {#if c.intelFile.length === 0}
          <p class="empty">Intelligence Folder is empty. Field reports and Coop's notes will be filed here.</p>
        {:else}
          <div class="doc-spread">
            {#each c.intelFile as doc (doc.id)}
              <article class="paper-doc">
                <header>
                  <strong>{doc.title}</strong>
                  {#if onpeek && scanForRef(doc.id)}
                    <button type="button" class="scan-chip" onclick={() => onpeek(doc.id, doc.title)}>SCAN</button>
                  {/if}
                </header>
                <p>{doc.text}</p>
              </article>
            {/each}
          </div>
        {/if}
      {:else if tab === "personnel"}
        {#if c.personnelFile.length === 0 && c.restrictions.length === 0}
          <p class="empty">Personnel Folder is clean. Psych Evaluations and active Restrictions appear here.</p>
        {:else}
          <div class="doc-spread">
            {#if c.restrictions.length > 0}
              <article class="paper-doc restriction-doc">
                <header><strong>Active Restrictions</strong></header>
                <ul>
                  {#each c.restrictions as rid (rid)}
                    {@const def = pack.restrictionById[rid]}
                    <li><strong>{def?.name ?? rid}:</strong> {def?.text ?? ""}</li>
                  {/each}
                </ul>
              </article>
            {/if}
            {#each c.personnelFile as doc (doc.id)}
              <article class="paper-doc">
                <header><strong>{doc.title}</strong></header>
                <p>{doc.text}</p>
              </article>
            {/each}
          </div>
        {/if}
      {:else if tab === "rules"}
        {#if c.rules.length === 0}
          <p class="empty">No legacy rule stickers unlocked yet.</p>
        {:else}
          <div class="doc-spread">
            {#each c.rules as ruleId (ruleId)}
              {@const ruleText = pack.ruleByLetter[ruleId]?.text ?? "Unlocked campaign rule."}
              <article class="paper-doc">
                <header><strong>Rule Sticker {ruleId}</strong></header>
                <p>{ruleText}</p>
              </article>
            {/each}
          </div>
        {/if}
      {:else}
        <div class="search-bar">
          <input type="search" bind:value={query} placeholder="Filter unlocked briefings, debriefs, boxes..." />
        </div>
        <div class="doc-spread">
          {#each filteredReadings as r (r.id)}
            <article class="paper-doc">
              <header>
                <div>
                  <span class="ref-code">{r.kind.toUpperCase()} · {r.ref}</span>
                  <strong>{r.title}</strong>
                </div>
                {#if onpeek && scanForRef(r.ref)}
                  <button type="button" class="scan-chip" onclick={() => onpeek(r.ref, r.title)}>SCAN</button>
                {/if}
              </header>
              <p>{r.text}</p>
            </article>
          {/each}
        </div>
      {/if}
    </div>
  </section>
</Scrim>

<style>
  .folder-modal {
    position: relative;
    z-index: 1;
    width: min(94vw, 62rem);
    height: min(84dvh, 46rem);
    display: grid;
    grid-template-rows: auto 1fr;
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    border: 1.5px solid var(--border-paper);
    box-shadow: var(--shadow-document);
  }

  .folder-tabs {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.65rem 0.9rem 0;
    background: var(--surface-chrome);
    border-bottom: 2px solid var(--ink-paper);
  }

  .folder-tabs button {
    padding: 0.5rem 0.85rem;
    border: 1px solid var(--border-subtle);
    border-bottom: 0;
    background: var(--surface-panel-solid);
    color: var(--ink-muted);
    font-family: var(--font-display);
    font-size: 0.92rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .folder-tabs button.active {
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    font-weight: 800;
  }

  .spacer {
    flex: 1;
  }

  .folder-body {
    padding: 1rem 1.2rem;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .search-bar input {
    width: 100%;
    padding: 0.45rem 0.7rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-security-paper);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
  }

  .doc-spread {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
    gap: 0.85rem;
  }

  .paper-doc {
    padding: 0.8rem 0.9rem;
    background: var(--surface-manila);
    border: 1px solid var(--border-paper);
    box-shadow: var(--shadow-slip);
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .restriction-doc {
    border-left: 4px solid var(--signal-espionage);
  }

  .paper-doc header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.5rem;
    border-bottom: 1px dashed var(--border-paper);
    padding-bottom: 0.35rem;
  }

  .ref-code {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--signal-classified-deep);
  }

  .paper-doc strong {
    font-family: var(--font-display);
    font-size: 1rem;
    text-transform: uppercase;
  }

  .paper-doc p,
  .paper-doc ul {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    line-height: 1.45;
    white-space: pre-line;
  }

  .paper-doc ul {
    padding-left: 1rem;
  }

  .scan-chip {
    padding: 0.14rem 0.38rem;
    border: 1px solid var(--border-paper);
    background: var(--surface-manila-deep);
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    cursor: pointer;
  }

  .empty {
    margin: 2rem auto;
    font-family: var(--font-typewriter);
    color: var(--ink-paper-muted);
  }
</style>
