<script lang="ts">
  import type { PassportColor } from "@repo/game";
  import {
    encodeStrokes,
    eraseStrokesAt,
    type DrawingLayer,
    type MapPingView,
    type RemoteCursorView,
    type UiPingView,
  } from "@stefan.inc/boardgame-engine";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { pingable, SketchOverlay2D, SvelteSketch, UiPings, VoteButton } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, onMount } from "svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import { SEATS } from "#lib/scene/layout.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";

  let {
    palette,
    mapBase,
  }: {
    palette: Palette;
    mapBase: HTMLImageElement;
  } = $props();

  const MAP_W = 1600;
  const MAP_H = 900;

  let activeSeat = $state<PassportColor>("green");
  let tool = $state<"pen" | "eraser" | "ping">("pen");
  let drawing = $state(false);
  let activeStrokeId = $state("");
  let eraserPos = $state<{ x: number; y: number; radius: number } | null>(null);
  let mapEl = $state<HTMLDivElement | null>(null);
  let peersActive = $state(true);

  let voteSeats = $state<1 | 2 | 3 | 4>(4);
  let votedBySeat = $state<Record<PassportColor, boolean>>({
    black: true,
    green: true,
    pink: true,
    white: false,
  });
  let idleOverride = $state(false);

  const sketch = new SvelteSketch({
    self: "green",
    send: () => {},
  });

  // Seed multi-theater grease-pencil annotations & ping separated across North Atlantic, Africa & Siberia
  onMount(() => {
    sketch.redraw("black", [
      {
        id: "seed-black-atlantic",
        points: [
          { x: 430, y: 248 },
          { x: 525, y: 215 },
          { x: 635, y: 205 },
          { x: 700, y: 222 },
        ],
      },
    ]);
    sketch.redraw("pink", [
      {
        id: "seed-pink-med",
        points: [
          { x: 715, y: 318 },
          { x: 770, y: 392 },
          { x: 830, y: 446 },
        ],
      },
    ]);
    sketch.ping({ x: 1080, y: 685 });
  });

  onDestroy(() => {
    sketch.dispose();
  });

  const mapUrl = $derived(paintMap(palette, mapBase, 1).toDataURL("image/jpeg", 0.9));

  const drawingLayers = $derived.by((): DrawingLayer[] =>
    SEATS.map((seat) => ({
      id: seat,
      color: palette.seat[seat].color,
      strokes: sketch.drawings[seat] ?? [],
    })),
  );

  const encodedBytes = $derived.by(() => {
    let bytes = 0;
    for (const seat of SEATS) {
      const strokes = sketch.drawings[seat] ?? [];
      if (strokes.length === 0) continue;
      bytes += JSON.stringify(encodeStrokes(strokes)).length;
    }
    return bytes;
  });

  const totalStrokes = $derived(
    SEATS.reduce((sum, seat) => sum + (sketch.drawings[seat]?.length ?? 0), 0),
  );

  const mapPings = $derived.by((): MapPingView[] =>
    sketch.pings.map((p) => {
      const seat = (SEATS.includes(p.player as PassportColor) ? p.player : "green") as PassportColor;
      return {
        id: p.id,
        x: p.x,
        y: p.y,
        color: palette.seat[seat].color,
        name: agentRoster[seat].surname,
        createdAt: p.createdAt,
        duration: p.duration,
      };
    }),
  );

  const uiPings = $derived.by((): UiPingView[] =>
    sketch.uiPings.map((p) => {
      const seat = (SEATS.includes(p.player as PassportColor) ? p.player : "green") as PassportColor;
      return {
        id: p.id,
        targets: p.targets,
        color: palette.seat[seat].color,
        name: agentRoster[seat].surname,
        createdAt: p.createdAt,
        duration: p.duration,
      };
    }),
  );

  // Distinct open-water theaters verified clear of all CITY_TILES, REGION_LABELS & medallions
  const remoteCursors = $derived.by((): RemoteCursorView[] => {
    if (!peersActive) return [];
    return [
      { id: "black", x: 525, y: 215, color: palette.seat.black.color, name: agentRoster.black.surname, tool: "pen" },
      { id: "pink", x: 565, y: 590, color: palette.seat.pink.color, name: agentRoster.pink.surname },
      { id: "white", x: 1455, y: 515, color: palette.seat.white.color, name: agentRoster.white.surname },
    ];
  });

  function clientToMap(event: PointerEvent): { x: number; y: number } | null {
    if (!mapEl) return null;
    const r = mapEl.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return {
      x: Math.max(0, Math.min(MAP_W, ((event.clientX - r.left) / r.width) * MAP_W)),
      y: Math.max(0, Math.min(MAP_H, ((event.clientY - r.top) / r.height) * MAP_H)),
    };
  }

  let eraseSeq = 0;
  const nextEraseId = () => `frag-${++eraseSeq}`;

  function onMapDown(event: PointerEvent) {
    const pt = clientToMap(event);
    if (!pt) return;
    if (tool === "ping") {
      sketch.receive({ t: "ping", id: `ping-${Date.now()}`, player: activeSeat, x: pt.x, y: pt.y });
      soundscape.playFoley("radar-ping");
      return;
    }
    drawing = true;
    mapEl?.setPointerCapture(event.pointerId);
    if (tool === "pen") {
      activeStrokeId = `${activeSeat}-${Date.now()}`;
      const existing = [...(sketch.drawings[activeSeat] ?? []), { id: activeStrokeId, points: [pt] }];
      sketch.redraw(activeSeat, existing);
      soundscape.playFoley("paper-slide");
    } else {
      eraserPos = { x: pt.x, y: pt.y, radius: 34 };
      const { strokes } = eraseStrokesAt(sketch.drawings[activeSeat] ?? [], pt, 34, nextEraseId);
      sketch.redraw(activeSeat, strokes);
    }
  }

  function onMapMove(event: PointerEvent) {
    const pt = clientToMap(event);
    if (!pt) return;
    if (tool === "eraser") eraserPos = { x: pt.x, y: pt.y, radius: 34 };
    else eraserPos = null;
    if (!drawing) return;
    if (tool === "pen") {
      const list = sketch.drawings[activeSeat] ?? [];
      const idx = list.findIndex((s) => s.id === activeStrokeId);
      if (idx >= 0) {
        const next = list.map((s, i) => (i === idx ? { ...s, points: [...s.points, pt] } : s));
        sketch.redraw(activeSeat, next);
      }
    } else if (tool === "eraser") {
      const { strokes } = eraseStrokesAt(sketch.drawings[activeSeat] ?? [], pt, 34, nextEraseId);
      sketch.redraw(activeSeat, strokes);
    }
  }

  function onMapUp(event: PointerEvent) {
    if (!drawing) return;
    drawing = false;
    mapEl?.releasePointerCapture(event.pointerId);
  }

  function fireUiPing(target: string) {
    sketch.receive({ t: "ui-ping", id: `ui-${Date.now()}`, player: activeSeat, targets: [target] });
    soundscape.playFoley("radar-ping");
  }

  function clearSeatDrawings() {
    sketch.redraw(activeSeat, []);
    soundscape.playFoley("paper-slide");
  }

  const activeSeatList = $derived(SEATS.slice(0, voteSeats));
  const idleSeat = $derived(voteSeats > 1 ? activeSeatList[activeSeatList.length - 1] : null);
  const consensusVoters = $derived(
    activeSeatList.map((seat) => ({
      player: seat,
      name: agentRoster[seat].surname,
      color: palette.seat[seat].color,
      voted: idleOverride && seat === idleSeat ? false : votedBySeat[seat],
    })),
  );
  const votedCount = $derived(consensusVoters.filter((v) => v.voted).length);
  const voteOn = $derived(!idleOverride && votedBySeat[activeSeat]);
  const voteLabel = $derived.by(() => {
    if (voteSeats === 1) return "Commit Sabik Branch (Solo)";
    if (idleOverride) return `Override Idle Peer (${votedCount}/${voteSeats})`;
    return "Commit Moral Fork Together";
  });

  function seatRim(seat: PassportColor): string {
    if (seat === "black") return "var(--seat-black-rim)";
    if (seat === "white") return "var(--seat-white-rim)";
    return "var(--ink-paper)";
  }
</script>

<UiPings pings={uiPings} />

<DeskSurface {palette}>
  <div
    class="presence-desk"
    {@attach feedback("PresenceSandbox", () => ({
      activeSeat,
      tool,
      totalStrokes,
      encodedBytes,
      peersActive,
      voteSeats,
      idleOverride,
    }))}
  >
    <!-- LEFT: Full-Tabletop Folded World Map + Tactile Grease-Pencil Tray -->
    <div class="map-column">
      <div
        class="map-canvas"
        bind:this={mapEl}
        role="application"
        aria-label="Grease-pencil tactical map with live peer cursors and pings"
        onpointerdown={onMapDown}
        onpointermove={onMapMove}
        onpointerup={onMapUp}
        onpointerleave={() => (eraserPos = null)}
      >
        <img class="map-backdrop" src={mapUrl} alt="1962 folded world map" draggable="false" />
        <div class="sketch-layer">
          <SketchOverlay2D
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            drawings={drawingLayers}
            pings={mapPings}
            cursors={remoteCursors}
            strokeWidth={5}
            outlineWidth={8}
            eraserPreview={eraserPos}
          />
        </div>
      </div>

      <PaperSheet {palette} stock="manila" tilt={-0.18} seed={42}>
        <div class="pencil-tray">
          <div class="tray-group" role="group" aria-label="Active grease-pencil seat color">
            {#each SEATS as seat (seat)}
              <button
                type="button"
                class="seat-btn"
                style:--seat-col={`var(--seat-${seat})`}
                style:--seat-rim={seatRim(seat)}
                aria-pressed={activeSeat === seat}
                onclick={() => (activeSeat = seat)}
              >
                <i></i>{seat.toUpperCase()}
              </button>
            {/each}
          </div>

          <div class="tray-group" role="group" aria-label="Map annotation tool">
            <button type="button" class="tool-btn" aria-pressed={tool === "pen"} onclick={() => (tool = "pen")}>
              Pencil
            </button>
            <InspectSlip {palette} stamp="PER-SEAT ERASER" headline="Split & Erase Own Strokes">
              <p class="slip-text">Drag across your own grease-pencil strokes to split and erase them while leaving allied seats untouched.</p>
              {#snippet trigger()}
                <button type="button" class="tool-btn" aria-pressed={tool === "eraser"} onclick={() => (tool = "eraser")}>
                  Eraser
                </button>
              {/snippet}
            </InspectSlip>
            <button type="button" class="tool-btn" aria-pressed={tool === "ping"} onclick={() => (tool = "ping")}>
              Ping
            </button>
            <button type="button" class="tool-btn" onclick={clearSeatDrawings}>Clear Seat</button>
          </div>
        </div>
      </PaperSheet>
    </div>

    <!-- RIGHT: Authentic Tabletop Consensus Slip & Live Presence Ledger -->
    <div class="side-column">
      <PaperSheet {palette} stock="manila" tilt={0.4} seed={19}>
        <section class="panel-box" aria-label="Table Consensus Control">
          <header class="box-head">
            <span class="micro-label">TABLE CONSENSUS</span>
            <div class="mini-row" role="group" aria-label="Seat count">
              {#each ([1, 2, 3, 4] as const) as count (count)}
                <button
                  type="button"
                  class="mini-btn"
                  aria-pressed={voteSeats === count}
                  onclick={() => {
                    voteSeats = count;
                    idleOverride = false;
                  }}
                >
                  {count === 1 ? "Solo" : `${count}P`}
                </button>
              {/each}
            </div>
          </header>

          <div class="vote-host">
            <VoteButton
              label={voteLabel}
              caption={idleOverride && idleSeat ? `${agentRoster[idleSeat].surname} idle — table may proceed` : undefined}
              tally="agreed"
              voters={consensusVoters}
              on={voteOn}
              warn={idleOverride}
              ping="consensus-gate"
              onclick={() => {
                if (idleOverride) {
                  idleOverride = false;
                } else {
                  votedBySeat = { ...votedBySeat, [activeSeat]: !votedBySeat[activeSeat] };
                }
                soundscape.playFoley("radio-click");
              }}
            />
          </div>

          <div class="mini-row">
            <InspectSlip {palette} stamp="IDLE GUARD" headline="Idle Peer Override">
              <p class="slip-text">
                Simulates an inactive seat so the remaining table can proceed with an amber override instead of deadlocking.
              </p>
              {#snippet trigger()}
                <button
                  type="button"
                  class="mini-btn"
                  disabled={voteSeats === 1}
                  aria-pressed={idleOverride}
                  onclick={() => (idleOverride = !idleOverride)}
                >
                  {idleOverride ? "Clear Idle State" : "Simulate Idle Peer"}
                </button>
              {/snippet}
            </InspectSlip>
            <button type="button" class="mini-btn" onclick={() => fireUiPing("consensus-gate")}>
              Ping Vote
            </button>
          </div>
        </section>
      </PaperSheet>

      <PaperSheet {palette} stock="manila-deep" tilt={-0.45} seed={83}>
        <section class="panel-box" aria-label="Table Presence & Grease-Pencil Ledger">
          <header class="box-head">
            <span class="micro-label">OPERATIVE PRESENCE</span>
            <button
              type="button"
              class="mini-btn"
              aria-pressed={peersActive}
              onclick={() => (peersActive = !peersActive)}
            >
              {peersActive ? "3 Peers Live" : "Peers Offline"}
            </button>
          </header>

          <div class="ledger-rows">
            <div class="ledger-line">
              <span>ACTIVE STROKES</span>
              <strong>{totalStrokes}</strong>
            </div>
            <div class="ledger-line">
              <span>QUANTIZED WIRE SIZE</span>
              <strong>{encodedBytes} B</strong>
            </div>
          </div>

          <div class="beacon-row">
            <span class="beacon-badge" {@attach pingable("dispatch-beacon")}>
              TARGET · {agentRoster[activeSeat].surname}
            </span>
            <button type="button" class="mini-btn" onclick={() => fireUiPing("dispatch-beacon")}>
              Ping Target
            </button>
          </div>
        </section>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .presence-desk {
    display: grid;
    grid-template-columns: 1.72fr 0.78fr;
    gap: 0.9rem;
    align-items: start;
  }

  .map-column,
  .side-column {
    display: grid;
    gap: 0.56rem;
  }

  .map-canvas {
    position: relative;
    aspect-ratio: 16 / 9;
    width: 100%;
    border: 2px solid var(--surface-map-margin);
    box-shadow: var(--shadow-document);
    overflow: hidden;
    cursor: crosshair;
    touch-action: none;
    user-select: none;
  }

  .map-backdrop {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }

  .sketch-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .sketch-layer :global(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }

  /* Tactile manila grease-pencil tray resting beneath the map */
  .pencil-tray {
    padding: 0.36rem 0.56rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
    color: var(--ink-paper);
  }

  .tray-group {
    display: flex;
    align-items: center;
    gap: 0.24rem;
  }

  .seat-btn,
  .tool-btn {
    padding: 0.22rem 0.44rem;
    border: 1.2px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    display: inline-flex;
    align-items: center;
    gap: 0.26rem;
    white-space: nowrap;
    cursor: pointer;
  }

  .seat-btn[aria-pressed="true"],
  .tool-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    border-color: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .seat-btn i {
    width: 0.56rem;
    height: 0.56rem;
    border-radius: 50%;
    background: var(--seat-col);
    border: 1.4px solid var(--seat-rim);
    flex-shrink: 0;
  }

  .panel-box {
    padding: 0.66rem 0.8rem;
    display: grid;
    gap: 0.48rem;
    color: var(--ink-paper);
  }

  .box-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.32rem;
    border-bottom: 1.4px solid var(--border-paper);
    padding-bottom: 0.28rem;
  }

  .micro-label {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .mini-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.26rem;
  }

  .mini-btn {
    padding: 0.2rem 0.46rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.73rem;
    font-weight: 800;
    cursor: pointer;
  }

  .mini-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .mini-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* High-contrast diplomatic forest green for active VoteButton + distinct green seat pip */
  .vote-host {
    display: grid;
    --signal-positive: var(--surface-passport-allied);
  }

  .vote-host :global(button) {
    width: 100%;
    padding: 0.48rem 0.72rem;
  }

  .ledger-rows {
    display: grid;
    gap: 0.22rem;
    border-top: 1px dashed var(--border-paper);
    border-bottom: 1px dashed var(--border-paper);
    padding: 0.32rem 0;
  }

  .ledger-line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--ink-paper-muted);
  }

  .ledger-line strong {
    font-family: var(--font-display);
    font-size: 0.92rem;
    font-weight: 800;
    color: var(--ink-paper);
    font-variant-numeric: tabular-nums;
  }

  .beacon-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
  }

  .beacon-row .mini-btn {
    white-space: nowrap;
    flex-shrink: 0;
  }

  .beacon-badge {
    padding: 0.22rem 0.44rem;
    border: 1.2px solid var(--border-paper);
    background: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    color: var(--ink-paper);
    white-space: nowrap;
  }

  .slip-text {
    margin: 0;
    font-size: 0.78rem;
    line-height: 1.35;
  }
</style>
