<script lang="ts">
  import { pack } from "@repo/game";
  import type { ObjectiveView } from "@repo/game";
  import { pingable } from "@stefan.inc/boardgame-engine/svelte";
  import { AFFILIATION_TOKENS, REGION_TOKENS } from "#lib/design/tokens.ts";
  import { originals, scanForObjective } from "#lib/scans.svelte.ts";
  import { hoverTip } from "#lib/session/hover.svelte";
  import SymbolIcon from "./SymbolIcon.svelte";

  type Props = {
    objective: ObjectiveView;
    compact?: boolean;
    onclick?: () => void;
    onpeek?: (refId: string, label: string) => void;
  };

  let { objective, compact = false, onclick, onpeek }: Props = $props();

  const originalScan = $derived(scanForObjective(objective.cardCode));
  const showingOriginal = $derived(originals.held && Boolean(originalScan));

  const targetSummary = $derived.by(() => {
    if (objective.kind === "known-cities" && objective.targetCities) {
      return objective.targetCities.map((c) => pack.cityById[c].name).join(", ");
    }
    if (objective.kind === "unknown-city") {
      if (objective.targetRevealed && objective.revealedTargetCity) {
        return `Target: ${pack.cityById[objective.revealedTargetCity].name}`;
      }
      const parts: string[] = [];
      if (objective.unknownRegion) parts.push(REGION_TOKENS[objective.unknownRegion].label);
      if (objective.unknownAffiliation) parts.push(AFFILIATION_TOKENS[objective.unknownAffiliation].label);
      if (objective.unknownControlCentersOnly) parts.push("Control Center");
      return `Unknown (${parts.join(" · ") || "Global"})`;
    }
    if (objective.kind === "disrupt-trial") {
      return objective.trialCities.length > 0
        ? `Trials: ${objective.trialCities.map((c) => pack.cityById[c].name).join(", ")}`
        : "No trial cities left";
    }
    if (objective.kind === "infiltration" && objective.infiltrationSite) {
      const site = pack.sites[objective.infiltrationSite];
      return `${site.name} (${pack.cityById[site.city].name})`;
    }
    if (objective.region) {
      return REGION_TOKENS[objective.region].label;
    }
    return objective.kind.replace(/-/g, " ");
  });

  function onEnter(event: PointerEvent) {
    const meta: { label: string; value: string; tone?: "neutral" | "espionage" | "medusa" | "attention" | "positive" }[] = [
      {
        label: "Status",
        value: objective.status.toUpperCase(),
        tone:
          objective.status === "completed"
            ? "positive"
            : objective.status === "failed"
              ? "espionage"
              : "attention",
      },
      { label: "Target", value: targetSummary },
    ];
    if (objective.eliminatedCities.length > 0) {
      meta.push({
        label: "Ruled Out",
        value: objective.eliminatedCities.map((c) => pack.cityById[c].name).join(", "),
      });
    }
    if (objective.hint) {
      meta.push({ label: "Intel Hint", value: objective.hint, tone: "attention" });
    }
    hoverTip.show(
      {
        title: `${objective.cardCode} — ${objective.title}`,
        subtitle: "Operation Objective",
        body: objective.description,
        meta,
      },
      event,
    );
  }
</script>

<button
  type="button"
  class="objective-tab"
  class:compact
  class:showing-original={showingOriginal}
  class:completed={objective.status === "completed"}
  class:failed={objective.status === "failed"}
  data-original-active={showingOriginal ? "true" : undefined}
  {@attach pingable(`objective:${objective.id}`, `Objective: ${objective.title}`, () => ({
    id: objective.id,
    cardCode: objective.cardCode,
    title: objective.title,
    status: objective.status,
    target: targetSummary,
  }))}
  onclick={onclick}
  onpointerenter={onEnter}
  onpointermove={(e) => hoverTip.move(e)}
  onpointerleave={() => hoverTip.hide()}
>
  {#if showingOriginal && originalScan}
    <img
      src={originalScan.front}
      alt={`Original objective scan: ${objective.title}`}
      class="original-scan-face"
      draggable="false"
    />
  {:else}
    <span class="status-icon">
      {#if objective.kind === "infiltration"}
        <SymbolIcon kind="infiltration" size={16} />
      {:else}
        <SymbolIcon kind="target" size={16} />
      {/if}
    </span>
    <span class="obj-copy">
      <span class="obj-title">{objective.title}</span>
      <span class="obj-target">{targetSummary}</span>
    </span>
    {#if objective.status !== "active"}
      <span class="stamp" class:is-fail={objective.status === "failed"}>
        {objective.status === "completed" ? "DONE" : "FAIL"}
      </span>
    {/if}
    {#if !compact && onpeek && originalScan}
      <span
        class="scan-btn"
        role="button"
        tabindex="0"
        onclick={(e) => {
          e.stopPropagation();
          onpeek(originalScan.id, objective.title);
        }}
        onkeydown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.stopPropagation();
            onpeek(originalScan.id, objective.title);
          }
        }}
      >
        SCAN
      </span>
    {/if}
  {/if}
</button>

<style>
  .objective-tab {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    max-width: 17rem;
    padding: 0.3rem 0.6rem;
    border: 1px solid var(--border-paper);
    border-radius: 3px;
    background: var(--surface-manila);
    color: var(--ink-paper);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .objective-tab:hover {
    transform: translateY(-1px);
    border-color: var(--signal-attention);
  }

  .objective-tab.completed {
    background: color-mix(in srgb, var(--signal-positive) 22%, var(--surface-manila));
    border-color: var(--signal-positive);
  }

  .objective-tab.failed {
    background: color-mix(in srgb, var(--signal-espionage) 18%, var(--surface-manila));
    border-color: var(--signal-espionage);
  }

  .obj-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .obj-title {
    font-family: var(--font-display);
    font-size: 0.85rem;
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .obj-target {
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .stamp {
    padding: 0.08rem 0.3rem;
    border: 1.5px solid var(--signal-positive);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    transform: rotate(-4deg);
  }

  .stamp.is-fail {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .scan-btn {
    padding: 0.08rem 0.25rem;
    border: 1px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    color: var(--ink-paper-muted);
  }

  .objective-tab.showing-original {
    padding: 0;
    width: 14.5rem;
    max-width: 14.5rem;
    aspect-ratio: 7 / 5;
    background: var(--surface-desk);
    overflow: hidden;
  }

  .original-scan-face {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    pointer-events: none;
  }
</style>
