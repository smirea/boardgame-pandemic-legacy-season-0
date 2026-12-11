<script lang="ts">
  import { createMilestoneScenario, reject } from "@repo/game";
  import type { Command } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "./InlineSymbol.svelte";
  import InspectSlip from "./InspectSlip.svelte";
  import RulesCopy from "./RulesCopy.svelte";
  import ScanPeek from "./ScanPeek.svelte";
  import { SYMBOLS, type SymbolId } from "./symbols.ts";

  let {
    palette,
    selectedScan = $bindable(0),
    pinnedSlip = $bindable<string | null>(null),
  }: {
    palette: Palette;
    selectedScan?: number;
    pinnedSlip?: string | null;
  } = $props();

  const ARCHIVE_SCANS = [
    {
      title: "Player Reference Card",
      code: "REF-01",
      scanPath: "original/cbbe8deb28ff96660d038cbe4468bb590bf4c66a.jpg",
      caption: "Original printed action sheet showing silhouettes for Agents, Safehouses, Vans, and Targets.",
    },
    {
      title: "Legacy Deck Part 1",
      code: "00-01",
      scanPath: "split/ff910e2efc70-24.webp",
      caption: "Opening card of Part 1 — bold condensed display paired with clean mid-century rules copy.",
    },
    {
      title: "Washington City Card",
      code: "PLAYER-WDC",
      scanPath: "split/a8716e1c667f-11.webp",
      caption: "Original Player City card with Allied emblem, keypad digit, and North America region band.",
    },
    {
      title: "Airlift Event Card",
      code: "EVENT-AIRLIFT",
      scanPath: "split/a8716e1c667f-9.webp",
      caption: "Starting Funded Event card — playable any time on your turn.",
    },
  ] as const;

  let peekOpen = $state(false);
  let activeDebrief = $state<string | null>(null);
  let selectedSymbol = $state<SymbolId>("allied");

  // Every action probe derives both its refusal message AND chip state directly from @repo/game's reject().
  const probes = (() => {
    const session = createMilestoneScenario("prologue-play", { playerCount: 3, seed: 7 });
    const world = session.state.world;
    const seat = world.game!.active;
    const player = world.table.seats.find((s) => s.seat === seat)!.player;
    const cases: { id: string; label: string; symbol: SymbolId; cmd: Command }[] = [
      {
        id: "drive-moscow",
        label: "Drive to Moscow",
        symbol: "soviet",
        cmd: { type: "ACTION", player, action: { a: "drive", to: "moscow" } },
      },
      {
        id: "commercial-moscow",
        label: "Fly Commercial → Moscow",
        symbol: "soviet",
        cmd: { type: "ACTION", player, action: { a: "commercial-flight", card: "city:moscow" } },
      },
      {
        id: "assemble-team",
        label: "Assemble Allied Team",
        symbol: "van-allied",
        cmd: { type: "ACTION", player, action: { a: "assemble-team", cards: [] } },
      },
      {
        id: "build-safehouse",
        label: "Build Safehouse",
        symbol: "safehouse",
        cmd: { type: "ACTION", player, action: { a: "build-safehouse", card: "city:paris" } },
      },
      {
        id: "drive-new-york",
        label: "Drive to New York",
        symbol: "allied",
        cmd: { type: "ACTION", player, action: { a: "drive", to: "new-york" } },
      },
    ];
    return cases.map((item) => {
      const refusal = reject(world, item.cmd);
      return { ...item, refusal, legal: refusal === null };
    });
  })();

  const THREAT_MEMORY = [
    { city: "Moscow", region: "Europe", odds: "33%", agents: 3 },
    { city: "Prague", region: "Europe", odds: "33%", agents: 2 },
    { city: "Cairo", region: "Africa", odds: "33%", agents: 2 },
  ] as const;

  const activeScan = $derived(ARCHIVE_SCANS[selectedScan % ARCHIVE_SCANS.length]!);
</script>

<DeskSurface {palette}>
  <div class="spread" {@attach feedback("SymbologySpread", () => ({ selectedSymbol, selectedScan, activeDebrief }))}>
    <div class="left-col">
      <PaperSheet {palette} stock="manila" coffeeRing seed={17} tilt={-0.35}>
        <section class="plate" {@attach feedback("SymbolIndexPlate")}>
          <header class="plate-head">
            <span class="file-tag">FIELD MANUAL N4245.3 · PLATE II</span>
            <h2>Universal Inline Symbology</h2>
          </header>

          <div class="glyph-grid">
            {#each SYMBOLS as spec (spec.id)}
              <InspectSlip
                {palette}
                stamp={spec.group}
                headline={spec.label}
                stock="security"
                pinned={pinnedSlip === spec.id}
                ondismiss={() => {
                  if (pinnedSlip === spec.id) pinnedSlip = null;
                }}
              >
                {#snippet trigger()}
                  <button
                    type="button"
                    class="glyph-cell"
                    class:selected={selectedSymbol === spec.id}
                    aria-pressed={selectedSymbol === spec.id}
                    onclick={() => (selectedSymbol = spec.id)}
                  >
                    <InlineSymbol id={spec.id} size="xl" />
                    <span class="glyph-name">{spec.label}</span>
                  </button>
                {/snippet}
                <p class="tip-copy">{spec.meaning}</p>
                <p class="tip-token">Token: <code>{spec.tokenHint}</code></p>
              </InspectSlip>
            {/each}
          </div>
        </section>
      </PaperSheet>

      <PaperSheet {palette} stock="security" crease seed={29} tilt={0.3}>
        <section class="plate" {@attach feedback("RulesCopySpecimen")}>
          <header class="plate-head">
            <span class="file-tag">INLINE TYPE TEST · THREE VOICES</span>
            <h2>Symbology Inside Live Copy</h2>
          </header>

          <div class="copy-rows">
            <p class="voice-display">
              <RulesCopy
                text={"ASSEMBLE {van-allied} OR {van-soviet} AT A {safehouse} — ACQUIRE {target} BEFORE {incident}"}
              />
            </p>
            <p class="voice-ui">
              <RulesCopy
                text={"Move a {van-neutral} team into any city with {surveillance} or {medusa}. Starting your turn under {surveillance} forces a {cover} scratch; a fourth {agent} triggers an {incident}, while a fourth {medusa} triggers an {outbreak}."}
              />
            </p>
            <p class="voice-typewriter">
              <RulesCopy
                text={"LANGLEY CABLE // Confirm {soviet} {satellite} sweep over Europe, track {pursuit} toward Moscow, then open {debrief:D123} or {debrief:D182} immediately."}
                ondebrief={(code) => (activeDebrief = code)}
              />
            </p>
            {#if activeDebrief}
              <p class="debrief-ack">Opened Debrief Book reference <strong>{activeDebrief}</strong>.</p>
            {/if}
          </div>
        </section>
      </PaperSheet>
    </div>

    <div class="right-col">
      <PaperSheet {palette} stock="manila-deep" seed={43} tilt={0.45}>
        <section class="plate" {@attach feedback("RefusalOraclePlate")}>
          <header class="plate-head">
            <span class="file-tag">SINGLE LEGALITY ORACLE · @REPO/GAME REJECT()</span>
            <h2>Engine Refusals & Hover Inspection</h2>
          </header>

          <div class="oracle-row">
            {#each probes as item (item.id)}
              <InspectSlip
                {palette}
                stamp={item.legal ? "LEGAL" : "BLOCKED"}
                headline={item.label}
                tone={item.legal ? "legal" : "refusal"}
                stock="manila"
                align="right"
                pinned={pinnedSlip === item.id}
                ondismiss={() => {
                  if (pinnedSlip === item.id) pinnedSlip = null;
                }}
              >
                {#snippet trigger()}
                  <button
                    type="button"
                    class={item.legal ? "legal-chip" : "blocked-chip"}
                    onclick={() => (pinnedSlip = pinnedSlip === item.id ? null : item.id)}
                  >
                    <InlineSymbol id={item.symbol} size="lg" />
                    <span>{item.label}</span>
                  </button>
                {/snippet}
                {#if item.refusal}
                  <p class="refusal-reason">{item.refusal}</p>
                {:else}
                  <p class="legal-reason">Permitted right now from Washington (reject() returned null).</p>
                {/if}
              </InspectSlip>
            {/each}
          </div>

          <div class="hover-deep">
            <InspectSlip
              {palette}
              stamp="THREAT MEMORY"
              headline="Intensified Top Stack (3 cards)"
              tone="classified"
              stock="security"
              align="right"
              pinned={pinnedSlip === "threat-odds"}
              ondismiss={() => {
                if (pinnedSlip === "threat-odds") pinnedSlip = null;
              }}
            >
              {#snippet trigger()}
                <button
                  type="button"
                  class="odds-trigger"
                  onclick={() => (pinnedSlip = pinnedSlip === "threat-odds" ? null : "threat-odds")}
                >
                  <InlineSymbol id="surveillance" size="lg" />
                  <span>Threat Deck · 3 intensified</span>
                </button>
              {/snippet}
              <ul class="odds-list">
                {#each THREAT_MEMORY as row (row.city)}
                  <li>
                    <span class="odds-city">{row.city}</span>
                    <span class="odds-meta">{row.agents} <InlineSymbol id="agent" size="inline" /></span>
                    <strong class="odds-pct">{row.odds}</strong>
                  </li>
                {/each}
              </ul>
            </InspectSlip>
          </div>
        </section>
      </PaperSheet>

      <PaperSheet {palette} stock="manila-deep" seed={61} tilt={-0.45}>
        <section class="plate scan-plate" {@attach feedback("ScanPeekBench")}>
          <header class="plate-head">
            <span class="file-tag">ORIGINAL ARCHIVE PROOF · /API/SCANS/*</span>
            <h2>Printed Scan Peek</h2>
          </header>

          <div class="scan-tabs" role="group" aria-label="Choose printed archive scan">
            {#each ARCHIVE_SCANS as item, index (item.code)}
              <button
                type="button"
                class="scan-tab"
                aria-pressed={selectedScan === index}
                onclick={() => (selectedScan = index)}
              >
                {item.code}
              </button>
            {/each}
          </div>

          <p class="scan-summary">
            <strong>{activeScan.title}</strong> — {activeScan.caption}
          </p>

          <ScanPeek
            {palette}
            title={activeScan.title}
            code={activeScan.code}
            scanPath={activeScan.scanPath}
            caption={activeScan.caption}
            bind:open={peekOpen}
          />
        </section>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .spread {
    display: grid;
    grid-template-columns: minmax(0, 1.32fr) minmax(0, 0.88fr);
    gap: var(--space-6);
    align-items: start;
  }

  .left-col,
  .right-col {
    display: grid;
    gap: var(--space-5);
    align-content: start;
  }

  .plate {
    display: grid;
    gap: var(--space-3-5);
    padding: var(--space-4) var(--space-5) var(--space-5);
  }

  .plate-head {
    display: grid;
    gap: var(--space-0-5);
    padding-bottom: var(--space-2);
    border-bottom: 1.5px solid var(--border-paper);
  }

  .file-tag {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-paper-muted);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .glyph-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(6.15rem, 1fr));
    gap: var(--space-2);
    align-items: stretch;
  }

  .glyph-grid :global(.inspect-anchor) {
    display: flex;
    width: 100%;
    height: 100%;
  }

  .glyph-cell {
    width: 100%;
    height: 100%;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-1-5);
    border: 1px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 55%, transparent);
    color: var(--ink-paper);
    cursor: pointer;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .glyph-cell:hover,
  .glyph-cell.selected {
    transform: translateY(-2px);
    border-color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  .glyph-name {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    text-align: center;
    line-height: 1.08;
  }

  .tip-copy {
    margin: 0;
  }

  .tip-token {
    margin: var(--space-1-5) 0 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
  }

  .copy-rows {
    display: grid;
    gap: var(--space-3);
  }

  .copy-rows p {
    margin: 0;
  }

  .voice-display {
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1.3;
    color: var(--ink-paper);
  }

  .voice-ui {
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    line-height: 1.5;
    color: var(--ink-paper);
  }

  .voice-typewriter {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    line-height: 1.5;
    color: var(--ink-paper);
  }

  .debrief-ack {
    padding: var(--space-1-5) var(--space-2-5);
    border-left: 3px solid var(--signal-classified-deep);
    background: color-mix(in srgb, var(--signal-classified) 14%, transparent);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    color: var(--ink-paper);
  }

  .oracle-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .blocked-chip,
  .legal-chip,
  .odds-trigger {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border: 1.5px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 70%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .blocked-chip {
    border-style: dashed;
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .legal-chip {
    border-color: var(--surface-passport-allied);
    color: var(--surface-passport-allied);
  }

  .blocked-chip:hover,
  .legal-chip:hover,
  .odds-trigger:hover {
    background: var(--surface-map-margin);
  }

  .refusal-reason {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .legal-reason {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    color: var(--surface-passport-allied);
  }

  .hover-deep {
    padding-top: var(--space-2);
    border-top: 1px dashed var(--border-paper);
  }

  .odds-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: var(--space-1-5);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-variant-numeric: tabular-nums;
  }

  .odds-list li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: var(--space-2-5);
    align-items: center;
    padding-bottom: var(--space-1);
    border-bottom: 1px dotted var(--border-paper);
  }

  .odds-city {
    font-weight: 700;
  }

  .odds-meta {
    color: var(--ink-paper-muted);
  }

  .odds-pct {
    color: var(--signal-espionage-deep);
  }

  .scan-plate {
    gap: var(--space-3);
  }

  .scan-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .scan-tab {
    padding: var(--space-1) var(--space-2-5);
    border: 1px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 65%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    cursor: pointer;
  }

  .scan-tab[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-manila);
  }

  .scan-summary {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-body);
    line-height: 1.42;
    color: var(--ink-paper);
  }
</style>
