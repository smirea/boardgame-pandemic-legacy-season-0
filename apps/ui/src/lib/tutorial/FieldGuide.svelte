<script lang="ts">
  import { untrack } from "svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getGuide, type FieldGuideSection } from "./guide.svelte.ts";
  import RuleCard from "./RuleCard.svelte";
  import type { Topic } from "./topics.ts";

  type SectionDef = {
    id: FieldGuideSection;
    label: string;
    rows: readonly (readonly Topic[])[];
  };

  const sections: readonly SectionDef[] = [
    {
      id: "concepts",
      label: "Key concepts",
      rows: [
        ["overview", "map"],
        ["agents", "incident"],
      ],
    },
    {
      id: "teams",
      label: "Objectives & teams",
      rows: [
        ["objectives", "identify"],
        ["teams", "teamMove"],
      ],
    },
    {
      id: "turns",
      label: "Turns & travel",
      rows: [
        ["turn", "safehouse"],
        ["flights", "events"],
      ],
    },
    {
      id: "characters",
      label: "Characters & cover",
      rows: [
        ["alias", "temporary", "assets"],
        ["surveillance", "cover"],
      ],
    },
  ];

  let { palette, initial = "concepts", onclose }: {
    palette: Palette;
    initial?: FieldGuideSection;
    onclose?: () => void;
  } = $props();

  const guide = getGuide();
  let section = $state<FieldGuideSection>(untrack(() => initial));
  $effect.pre(() => { section = initial; });
  const active = $derived(sections.find(s => s.id === section) ?? sections[0]!);
  const activeIndex = $derived(sections.indexOf(active));
</script>

<section class="guide" aria-label="Field guide" {@attach feedback("FieldGuide", () => ({ section: active.id }))}>
  <header>
    <nav aria-label="Field guide sections">
      {#each sections as item (item.id)}
        <button type="button" data-ping={`guide-tab:${item.id}`} aria-pressed={item.id === active.id} onclick={() => section = item.id}>{item.label}</button>
      {/each}
    </nav>
    <div class="actions">
      {#if guide}
        <button type="button" aria-pressed={guide.enabled} onclick={() => guide.toggle()}>
          Guided tips: {guide.enabled ? "on" : "off"}
        </button>
      {/if}
      {#if onclose}
        <button type="button" onclick={onclose}>Close ×</button>
      {/if}
    </div>
  </header>
  {#key active.id}
    <div class="spread">
      {#each active.rows as row, r (active.id + "-" + r)}
        <div class="row" class:three={row.length === 3} data-ping-fallback={`guide-tab:${active.id}`} data-ping-no-feedback>
          {#each row as topic (topic)}
            <RuleCard {topic} {palette} />
          {/each}
        </div>
      {/each}
    </div>
  {/key}
  <footer>
    <button type="button" disabled={activeIndex === 0} onclick={() => section = sections[activeIndex - 1]!.id}>
      ← {activeIndex > 0 ? sections[activeIndex - 1]!.label : "Previous"}
    </button>
    <span>{activeIndex + 1} / {sections.length} · {active.label}</span>
    <button type="button" disabled={activeIndex === sections.length - 1} onclick={() => section = sections[activeIndex + 1]!.id}>
      {activeIndex + 1 < sections.length ? sections[activeIndex + 1]!.label : "Next"} →
    </button>
  </footer>
</section>

<style>
  .guide {
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-6) var(--space-4);
    color: var(--ink-primary);
    font-size: var(--font-size-body);
    font-variant-numeric: tabular-nums;
  }
  header, footer, nav, .actions { display: flex; align-items: center; gap: var(--space-2); }
  header, footer { justify-content: space-between; }
  button {
    background: var(--surface-chrome);
    color: var(--ink-primary);
    box-shadow: var(--shadow-slip);
    padding: var(--space-1-5) var(--space-3);
    cursor: pointer;
    font-weight: 600;
  }
  button:disabled { opacity: 0.45; cursor: default; }
  button:enabled:hover { color: var(--signal-attention); }
  nav button[aria-pressed="true"] { background: var(--surface-manila); color: var(--ink-paper); }
  .actions button[aria-pressed="true"] { color: var(--surface-saffron); }
  .spread { display: grid; gap: var(--space-3); align-content: center; }
  .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); align-items: stretch; }
  .row.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .row > :global(aside) { display: flex; }
  .row > :global(aside > .paper-sheet) { flex: 1; display: grid; }
  footer span { font-size: var(--font-size-label); color: var(--surface-manila); }
  @container campaign (width < 84rem) or (height < 49rem) {
    .guide { padding: var(--space-1); gap: var(--space-2); background: var(--surface-desk); }
    .spread {
      align-content: start; grid-template-columns: repeat(2, minmax(0, 1fr));
      overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain;
    }
    button { font-size: var(--font-size-label); padding: var(--space-1) var(--space-2); min-height: var(--touch-target, 0rem); }
    header, nav, .actions { gap: var(--space-1); }
    .row, .row.three { display: contents; }
  }
</style>
