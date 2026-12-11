<script lang="ts">
  import { pack, people } from "@repo/game";
  import type { PassportColor, SecuritySymbol } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { Canvas } from "@threlte/core";
  import { onMount } from "svelte";
  import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from "three";
  import { agentRoster, applyQuickDisguise, DISGUISES, type DisguiseId } from "#lib/agents/identity.svelte.ts";
  import type { DeskModels } from "#lib/scene/models.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import PieceTrayScene, { type MatBackdrop, type MorphPreview } from "./PieceTrayScene.svelte";
  import SecurityToken from "./SecurityToken.svelte";

  type Props = {
    palette: Palette;
    models: DeskModels;
  };
  let { palette, models }: Props = $props();

  let backdrop = $state<MatBackdrop>("europe");
  let fanCount = $state<1 | 2 | 3 | 4>(4);
  let morphMode = $state<MorphPreview>("standee");
  let activeSeat = $state<PassportColor>("green");
  let highlighted = $state(false);
  let turntable = $state(false);
  let attended = $state(false);
  let flippedTokens = $state<Record<string, boolean>>({});

  onMount(() => {
    const sync = () => (attended = document.hasFocus() && !document.hidden && !prefersReducedMotion());
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  });

  const createRenderer = (canvas: HTMLCanvasElement) =>
    new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });

  const BACKDROPS: { id: MatBackdrop; label: string }[] = [
    { id: "europe", label: "Europe" },
    { id: "north-america", label: "N. America" },
    { id: "south-america", label: "S. America" },
    { id: "africa", label: "Africa" },
    { id: "asia", label: "Asia" },
    { id: "pacific-rim", label: "Pacific" },
    { id: "ocean", label: "Ocean" },
    { id: "blueprint", label: "Blueprint" },
  ];

  const MORPHS: { id: MorphPreview; label: string }[] = [
    { id: "standee", label: "Passport Standee" },
    { id: "car", label: "Roadster (Land)" },
    { id: "ferry", label: "Spy Launch (Sea)" },
    { id: "plane", label: "Twin-Prop (Air)" },
  ];

  const SEATS: PassportColor[] = ["black", "green", "pink", "white"];

  const SUPPLY_MANIFEST = [
    { symbol: "van-allied" as const, label: "Team Vans", count: "3", note: "1 per affiliation." },
    { symbol: "agent" as const, label: "Enemy Agents", count: "36", note: "4th triggers Incident." },
    { symbol: "surveillance" as const, label: "Surveillance Eyes", count: "48", note: "Crimson discs beneath city tokens." },
    { symbol: "medusa" as const, label: "MEDUSA Cubes", count: "24", note: "4th triggers Outbreak." },
    { symbol: "safehouse" as const, label: "Safehouses", count: "12", note: "Permanent solid · temporary translucent." },
    { symbol: "satellite" as const, label: "Recon Satellites", count: "5", note: "Box 0008 regional sweep." },
  ];

  const SAMPLE_SECURITY_TOKENS: { key: string; box: "0006" | "0003"; symbol: SecuritySymbol }[] = [
    ...pack.box0006Tokens.slice(0, 6).map((symbol, i) => ({ key: `b6-${i}`, box: "0006" as const, symbol })),
    ...pack.box0003Tokens.slice(0, 6).map((symbol, i) => ({ key: `b3-${i}`, box: "0003" as const, symbol })),
  ];

  const STICKERS = [
    {
      id: "surveillance",
      symbol: "surveillance" as const,
      label: "Surveillance Eye",
      tone: "normal" as const,
      copy: "Placed below a city's tokens after an Incident.",
    },
    {
      id: "pursuit",
      symbol: "pursuit" as const,
      label: "Pursuit Alert",
      tone: "refusal" as const,
      copy: "Advances toward the nearest Soviet city.",
    },
    {
      id: "exposed",
      symbol: "cover" as const,
      label: "Exposed Sticker",
      tone: "classified" as const,
      copy: "Permanent cover penalty on an alias.",
    },
    {
      id: "chronic",
      symbol: "medusa" as const,
      label: "Chronic Infection",
      tone: "refusal" as const,
      copy: "Carried on the shared passport case across aliases.",
    },
  ];

  function toggleToken(key: string) {
    flippedTokens = { ...flippedTokens, [key]: !flippedTokens[key] };
  }

  function setActiveDisguise(next: DisguiseId) {
    applyQuickDisguise(activeSeat, next);
  }
</script>

<DeskSurface {palette}>
  <div
    class="studio"
    {@attach feedback("PieceStudio", () => ({
      backdrop,
      fanCount,
      morphMode,
      activeSeat,
      activeDisguise: agentRoster[activeSeat].disguise,
      highlighted,
    }))}
  >
    <!-- Live 3D Walnut-Desk Specimen Stage -->
    <section class="stage-shell" aria-label="3D tabletop pieces and travel vehicle morph stage">
      <div class="stage-canvas" {@attach feedback("PieceStage", () => ({ backdrop, fanCount, morphMode, activeSeat }))}>
        <Canvas toneMapping={NeutralToneMapping} shadows={PCFShadowMap} {createRenderer}>
          <div hidden>
            <PieceTrayScene
              {palette}
              {models}
              {backdrop}
              {fanCount}
              {morphMode}
              {highlighted}
              {turntable}
              ambient={attended}
              {activeSeat}
              onselectseat={(seat) => (activeSeat = seat)}
            />
          </div>
        </Canvas>
      </div>

      <div class="stage-labels" aria-hidden="true">
        <span>Cutout Standees on Shared Multicolor Stand &amp; Vehicle Morph (Hover any operative)</span>
        <span>Vans · Agents · MEDUSA · Safehouses · Satellite · 3D Surveillance Eye &amp; Tokens</span>
      </div>
    </section>

    <!-- Tactile Controls Bar -->
    <div class="control-deck" {@attach feedback("PieceControls", () => ({ fanCount, morphMode, backdrop, activeSeat }))}>
      <div class="ctrl-group">
        <span class="ctrl-label">City Fan-Out</span>
        <div class="btn-row" role="group" aria-label="Number of standees sharing city tile">
          {#each [1, 2, 3, 4] as count (count)}
            <button
              type="button"
              class="chip"
              aria-pressed={fanCount === count}
              onclick={() => {
                fanCount = count as 1 | 2 | 3 | 4;
                morphMode = "standee";
              }}
            >
              {count}
            </button>
          {/each}
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">Travel Morph</span>
        <div class="btn-row" role="group" aria-label="Preview 3D travel vehicle morph">
          {#each MORPHS as m (m.id)}
            <button
              type="button"
              class="chip"
              aria-pressed={morphMode === m.id}
              onclick={() => (morphMode = m.id)}
            >
              {m.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">Seat</span>
        <div class="btn-row" role="group" aria-label="Active seat">
          {#each SEATS as seat (seat)}
            <button
              type="button"
              class="chip seat-chip"
              style:--seat-dot={`var(--seat-${seat})`}
              aria-pressed={activeSeat === seat}
              onclick={() => (activeSeat = seat)}
            >
              <span class="dot" aria-hidden="true"></span>
              {agentRoster[seat].surname}
            </button>
          {/each}
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">Live Disguise ({agentRoster[activeSeat].surname})</span>
        <div class="btn-row" role="group" aria-label="Live disguise synced with passports and standees">
          {#each DISGUISES as d (d.id)}
            <button
              type="button"
              class="chip"
              disabled={d.id === "mustache" && people[agentRoster[activeSeat].appearance.baseId].frame !== "male"}
              aria-pressed={agentRoster[activeSeat].disguise === d.id}
              onclick={() => setActiveDisguise(d.id)}
            >
              {d.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">Contrast Mat</span>
        <div class="btn-row" role="group" aria-label="Surface contrast mat">
          {#each BACKDROPS as b (b.id)}
            <button type="button" class="chip" aria-pressed={backdrop === b.id} onclick={() => (backdrop = b.id)}>
              {b.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">Inspection</span>
        <div class="btn-row">
          <button type="button" class="chip" aria-pressed={highlighted} onclick={() => (highlighted = !highlighted)}>
            Highlight
          </button>
          <button type="button" class="chip" aria-pressed={turntable} onclick={() => (turntable = !turntable)}>
            Turntable
          </button>
        </div>
      </div>
    </div>

    <!-- Archival Specimen Sheets: Supply Tray Manifest + Flip-able Security Tokens & Stickers -->
    <div class="sheets-grid">
      <PaperSheet {palette} stock="manila" tilt={-0.35} coffeeRing={true} seed={41}>
        <div class="sheet-body" {@attach feedback("SupplyManifest", () => ({ items: SUPPLY_MANIFEST.length }))}>
          <header class="sheet-head">
            <span class="kicker">QUARTERMASTER LEDGER · 1962</span>
            <h2>Component Scale &amp; Supply Counts</h2>
          </header>
          <ul class="manifest-list">
            {#each SUPPLY_MANIFEST as item (item.label)}
              <li>
                <span class="sym-box"><InlineSymbol id={item.symbol} size="lg" /></span>
                <div class="item-copy">
                  <strong>{item.label}</strong>
                  <span>{item.note}</span>
                </div>
                <span class="qty">{item.count}×</span>
              </li>
            {/each}
          </ul>
        </div>
      </PaperSheet>

      <PaperSheet {palette} stock="security" tilt={0.35} seed={83}>
        <div class="sheet-body" {@attach feedback("SecurityTokensAndStickers", () => ({ flipped: Object.values(flippedTokens).filter(Boolean).length }))}>
          <header class="sheet-head">
            <span class="kicker">BOX 0006 &amp; BOX 0003 · PEELABLE ARCHIVE</span>
            <h2>Security Tokens &amp; Adhesive Stickers</h2>
          </header>

          <div class="token-grid" role="group" aria-label="Flip-able Box 0006 and Box 0003 security tokens">
            {#each SAMPLE_SECURITY_TOKENS as tok (tok.key)}
              <div class="token-cell">
                <SecurityToken
                  {palette}
                  symbol={tok.symbol}
                  box={tok.box}
                  flipped={Boolean(flippedTokens[tok.key])}
                  matched={highlighted && Boolean(flippedTokens[tok.key])}
                  size="lg"
                  onclick={() => toggleToken(tok.key)}
                />
                <span class="disc-box">{tok.box}</span>
              </div>
            {/each}
          </div>

          <div class="sticker-row">
            {#each STICKERS as st (st.id)}
              <InspectSlip {palette} stamp="ADHESIVE STICKER" headline={st.label} tone={st.tone} stock="manila">
                {#snippet trigger()}
                  <button type="button" class="sticker-peel">
                    <InlineSymbol id={st.symbol} size="base" />
                    <span>{st.label}</span>
                  </button>
                {/snippet}
                <p class="slip-text">{st.copy}</p>
              </InspectSlip>
            {/each}
          </div>
        </div>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .studio {
    display: grid;
    gap: var(--space-4);
  }

  .stage-shell {
    position: relative;
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .stage-canvas {
    position: relative;
    width: 100%;
    height: clamp(18rem, 43vh, 26rem);
    background: var(--surface-desk-wood-grain);
  }

  .stage-labels {
    display: flex;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-1-5) var(--space-3-5);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border-top: 1px solid var(--border-strong);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    letter-spacing: 0.04em;
    color: var(--ink-primary);
  }

  .control-deck {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2-5) var(--space-5);
    padding: var(--space-3) var(--space-3-5);
    background: color-mix(in srgb, var(--surface-desk) 82%, transparent);
    border: 1px solid var(--border-strong);
  }

  .ctrl-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1-5);
  }

  .ctrl-label {
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .btn-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-2);
    border: 1.5px solid var(--border-strong);
    background: var(--surface-chrome);
    color: var(--ink-primary);
    font-family: var(--font-ui);
    font-size: var(--font-size-control);
    font-weight: 600;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .chip:hover {
    border-color: var(--signal-attention);
  }

  .chip[aria-pressed="true"] {
    border-color: var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
  }

  .dot {
    width: 0.62rem;
    height: 0.62rem;
    border-radius: 50%;
    background: var(--seat-dot);
    border: 1px solid var(--ink-paper);
  }

  .sheets-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-5);
    align-items: start;
  }

  .sheet-body {
    padding: var(--space-5) var(--space-5);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-3);
  }

  .sheet-head {
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: var(--space-2);
  }

  .kicker {
    display: block;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  h2 {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .manifest-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: var(--space-2);
  }

  .manifest-list li {
    display: grid;
    grid-template-columns: 1.8rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
    padding-bottom: var(--space-1-5);
    border-bottom: 1px dashed var(--border-paper);
  }

  .manifest-list li:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  .sym-box {
    display: grid;
    place-items: center;
  }

  .item-copy {
    display: grid;
    gap: var(--space-0-5);
  }

  .item-copy strong {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .item-copy span {
    font-size: var(--font-size-body);
    color: var(--ink-paper-muted);
    line-height: 1.35;
  }

  .qty {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    font-weight: 700;
    padding: var(--space-0-5) var(--space-2);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
  }

  .token-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-2-5) var(--space-2);
    justify-items: center;
  }

  .token-cell {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
  }

  .disc-box {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .sticker-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding-top: var(--space-1-5);
    border-top: 1px solid var(--border-paper);
  }

  .sticker-peel {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-2-5);
    border: 1.5px solid var(--ink-paper);
    border-radius: 3px;
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .sticker-peel:hover {
    border-color: var(--signal-attention);
  }

  .slip-text {
    margin: 0;
  }
</style>
