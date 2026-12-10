<script lang="ts">
  import { pack } from "@repo/game";
  import type { BoxId, DoorId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import {
    BOX_METADATA,
    DOOR_PRINTED_CUE,
    DOSSIER_FOLIOS,
    paintFalseBottomReveal,
    paintSafeDepositBox,
    TRAY_BOX_IDS,
    type BoxSlotState,
    type DossierFolioId,
  } from "./packageData.ts";

  export type PackageSurface = "box" | "doors";
  export type BoxEraPreset = "prologue" | "september-0003" | "november-0005";

  let {
    palette,
    surface = "box",
    era = "september-0003",
  }: {
    palette: Palette;
    surface?: PackageSurface;
    era?: BoxEraPreset;
  } = $props();

  let lidOpen = $state(true);
  let trayLifted = $state(false);
  let falseBottomTorn = $state(false);
  let tearDrag = $state(0);
  let tearing = $state(false);
  let falseBottomCanvas = $state<HTMLCanvasElement | null>(null);
  let selectedBox = $state<BoxId>("0003");
  let boxStates = $state<Record<BoxId, BoxSlotState>>({
    "0001": "opened",
    "0002": "opened",
    "0003": "sealed",
    "0004": "opened",
    "0005": "sealed",
    "0006": "opened",
    "0007": "opened",
    "0008": "opened",
  });

  let activeFolio = $state<DossierFolioId>("folio-1");
  let selectedDoor = $state<DoorId>("14");
  let peeledDoors = $state<Record<string, boolean>>({ "14": true });

  const stage = new Stage();
  // svelte-ignore state_referenced_locally
  stage.add("vault", { lid: era === "prologue" ? 0 : 1, tear: era === "november-0005" ? 1 : 0, doorPeel: 1 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);

  const pose = $derived(stage.poses.vault ?? { lid: 1, tear: 0, doorPeel: 1 });

  $effect(() => {
    tearing = false;
    if (era === "prologue") {
      lidOpen = false;
      trayLifted = false;
      falseBottomTorn = false;
      tearDrag = 0;
      selectedBox = "0001";
      boxStates = {
        "0001": "sealed",
        "0002": "sealed",
        "0003": "sealed",
        "0004": "sealed",
        "0005": "sealed",
        "0006": "sealed",
        "0007": "sealed",
        "0008": "sealed",
      };
      stage.play({ name: "Close Game Box lid", steps: [{ move: "vault", to: { lid: 0, tear: 0 }, ms: 260, ease: "settle" }] });
    } else if (era === "september-0003") {
      lidOpen = true;
      trayLifted = false;
      falseBottomTorn = false;
      tearDrag = 0;
      selectedBox = "0003";
      boxStates = {
        "0001": "opened",
        "0002": "opened",
        "0003": "sealed",
        "0004": "opened",
        "0005": "sealed",
        "0006": "opened",
        "0007": "opened",
        "0008": "opened",
      };
      stage.play({ name: "Open Game Box tray for September", steps: [{ move: "vault", to: { lid: 1, tear: 0 }, ms: 260, ease: "glide" }] });
    } else {
      lidOpen = true;
      trayLifted = false;
      falseBottomTorn = true;
      tearDrag = 1;
      selectedBox = "0005";
      boxStates = {
        "0001": "opened",
        "0002": "opened",
        "0003": "opened",
        "0004": "opened",
        "0005": "destroyed",
        "0006": "opened",
        "0007": "opened",
        "0008": "opened",
      };
      stage.play({ name: "Stage November crushed Box 0005", steps: [{ move: "vault", to: { lid: 1, tear: 1 }, ms: 260, ease: "glide" }] });
    }
  });

  // Paint the pointer-coupled corrugated cardboard false bottom smoothly
  $effect(() => {
    if (!falseBottomCanvas) return;
    const progress = Math.max(tearDrag, pose.tear);
    const painted = paintFalseBottomReveal(palette, progress);
    falseBottomCanvas.width = painted.width;
    falseBottomCanvas.height = painted.height;
    const ctx = falseBottomCanvas.getContext("2d");
    ctx?.drawImage(painted, 0, 0);
  });

  function toggleLid() {
    lidOpen = !lidOpen;
    if (!lidOpen) trayLifted = false;
    soundscape.playFoley("box-lid");
    stage.play({
      name: lidOpen ? "Lift persistent 1962 Game Box lid" : "Set lid back onto Game Box",
      steps: [{ move: "vault", to: { lid: lidOpen ? 1 : 0 }, ms: 340, ease: "glide" }],
    });
  }

  function toggleTray() {
    if (!lidOpen) lidOpen = true;
    trayLifted = !trayLifted;
    selectedBox = "0003";
    soundscape.playFoley("box-lid");
    stage.play({
      name: trayLifted ? "Lift compartmentalized tray" : "Seat tray back into box",
      steps: [{ move: "vault", to: { lid: 1 }, ms: 240, ease: "glide" }],
    });
  }

  function finishFalseBottomTear() {
    if (falseBottomTorn) return;
    falseBottomTorn = true;
    tearDrag = 1;
    boxStates = { ...boxStates, "0003": "opened" };
    selectedBox = "0003";
    soundscape.playFoley("paper-rip");
    stage.play({
      name: "Pry open Game Box false bottom to reveal PEARL Compound (0003)",
      steps: [{ move: "vault", to: { tear: 1 }, ms: 420, ease: "toss" }],
    });
  }

  function onSeamDown(event: PointerEvent) {
    if (falseBottomTorn || !falseBottomCanvas) return;
    tearing = true;
    falseBottomCanvas.setPointerCapture(event.pointerId);
    sampleSeam(event);
  }

  function onSeamMove(event: PointerEvent) {
    if (!tearing || falseBottomTorn) return;
    sampleSeam(event);
  }

  function onSeamUp(event: PointerEvent) {
    if (!tearing) return;
    tearing = false;
    falseBottomCanvas?.releasePointerCapture(event.pointerId);
  }

  function sampleSeam(event: PointerEvent) {
    if (!falseBottomCanvas) return;
    const r = falseBottomCanvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (event.clientX - r.left) / r.width));
    const spread = Math.abs(nx - 0.5) * 2.1;
    if (spread > tearDrag + 0.04) soundscape.playFoley("paper-slide");
    tearDrag = Math.max(tearDrag, Math.min(1, spread));
    if (tearDrag >= 0.68) finishFalseBottomTear();
  }

  function inspectBox(id: BoxId) {
    selectedBox = id;
    if (boxStates[id] === "sealed") {
      boxStates = { ...boxStates, [id]: "opened" };
      soundscape.playFoley("box-lid");
    } else {
      soundscape.playFoley("paper-slide");
    }
  }

  function peelDoor(id: DoorId) {
    selectedDoor = id;
    peeledDoors = { ...peeledDoors, [id]: true };
    soundscape.playFoley("door-peel");
    if (stage.poses.vault) stage.poses.vault.doorPeel = 0;
    stage.play({
      name: `Peel perforated Dossier Door ${id}`,
      steps: [{ move: "vault", to: { doorPeel: 1 }, ms: 240, ease: "glide" }],
    });
  }

  function completeSentences(raw: string, maxChars: number): string {
    const clean = raw
      .replace(/\n+/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\.\s+[NSEW]$/, ".")
      .trim();
    if (clean.length <= maxChars) return clean;
    const cut = clean.slice(0, maxChars);
    const dot = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("!"), cut.lastIndexOf("?"));
    if (dot >= maxChars * 0.35) return cut.slice(0, dot + 1);
    const sp = cut.lastIndexOf(" ");
    return sp > 24 ? cut.slice(0, sp) : cut;
  }

  const boxImages = $derived(
    Object.fromEntries(TRAY_BOX_IDS.map((id) => [id, paintSafeDepositBox(palette, id, boxStates[id]).toDataURL("image/png")])) as Record<BoxId, string>,
  );

  const activeBoxMeta = $derived(BOX_METADATA[selectedBox]);
  const activeBoxNote = $derived.by(() => {
    const entries = (pack.boxArchive[selectedBox] ?? []).map((e) => e.trim()).filter((e) => e.length > 18);
    return entries[0] ? completeSentences(entries[0], 240) : "";
  });
  const currentFolio = $derived(DOSSIER_FOLIOS.find((f) => f.id === activeFolio) ?? DOSSIER_FOLIOS[0]!);
  const activeDoorItems = $derived(
    (pack.doorArchive[selectedDoor] ?? [])
      .map((entry) => entry.replace(/\n+/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .slice(0, 3)
      .map((entry) => completeSentences(entry, 340)),
  );
</script>

<DeskSurface {palette}>
  <div
    class="packages-desk"
    {@attach feedback("PackageVault", () => ({
      surface,
      era,
      lidOpen,
      trayLifted,
      falseBottomTorn,
      selectedBox,
      selectedDoor,
    }))}
  >
    {#if surface === "box"}
      <!-- LEFT: Persistent 1962 Game Box resting directly on the dark walnut desk -->
      <div class="box-stage">
        <div class="game-box-well">
          {#if trayLifted}
            <div class="false-bottom-well">
              <canvas
                bind:this={falseBottomCanvas}
                class="false-bottom-canvas"
                aria-label="Corrugated cardboard false bottom hiding Box 0003 PEARL Compound — drag outward across seam to tear open"
                onpointerdown={onSeamDown}
                onpointermove={onSeamMove}
                onpointerup={onSeamUp}
                onpointercancel={onSeamUp}
              ></canvas>
              <div class="seam-tabs">
                {#if !falseBottomTorn}
                  <button type="button" class="paper-tab accent" onclick={finishFalseBottomTear}>
                    Pry Cardboard Seam Open
                  </button>
                {/if}
                <button type="button" class="paper-tab" onclick={toggleTray}>Re-seat Tray Insert</button>
              </div>
            </div>
          {:else}
            <div class="tray-interior">
              <div class="vault-hero">
                <img src="/art/packages/safe-box-vault.webp" alt="1962 steel espionage vault case with brass lock" />
                <div class="vault-hero-caption">
                  <span>LANGLEY VAULT · SAFE DEPOSIT TRAY</span>
                  <strong>BOXES 0001 – 0008</strong>
                </div>
              </div>
              <div class="tray-grid">
                {#each TRAY_BOX_IDS as id (id)}
                  <button
                    type="button"
                    class="box-slot"
                    aria-pressed={selectedBox === id}
                    onclick={() => inspectBox(id)}
                  >
                    <img src={boxImages[id]} alt={`Safe Deposit Box ${id} (${boxStates[id]})`} />
                  </button>
                {/each}
                <button
                  type="button"
                  class="missing-slot"
                  aria-pressed={selectedBox === "0003"}
                  onclick={toggleTray}
                >
                  <strong>0003?</strong>
                  <span>Lift Tray →</span>
                </button>
              </div>
              <div class="tray-lip">
                <button type="button" class="lip-tab" onclick={toggleLid}>Replace Box Lid</button>
                <button type="button" class="lip-tab" onclick={toggleTray}>Lift Tray Insert</button>
              </div>
            </div>
          {/if}

          <!-- Direct-Manipulation Liftable 1962 Game Box Lid -->
          {#if pose.lid < 0.98}
            <button
              type="button"
              class="box-lid-overlay"
              aria-label="Lift persistent 1962 Game Box lid"
              onclick={toggleLid}
              style:transform={`translate(${pose.lid * -108}%, ${pose.lid * -8}%) rotate(${pose.lid * -4}deg)`}
              style:opacity={Math.max(0, 1 - pose.lid * 1.15)}
              style:pointer-events={pose.lid > 0.45 ? "none" : "auto"}
            >
              <img src="/art/packages/game-box-lid.webp" alt="Pandemic Legacy Season 0 1962 Game Box Lid" />
              <span class="lid-label">LIFT LID TO OPEN BOX</span>
            </button>
          {/if}
        </div>
      </div>

      <!-- RIGHT: Physical Unboxing Mat showing Emerged Components & Resting Homes -->
      <div class="unbox-column">
        <PaperSheet {palette} stock="manila" tilt={0.4} seed={Number(selectedBox) * 7}>
          <article class="unbox-sheet">
            <header class="unbox-head">
              <div>
                <span class="micro-label">
                  SAFE DEPOSIT BOX {activeBoxMeta.id}{boxStates[selectedBox] === "opened" ? ` · ${activeBoxMeta.month}` : ""}
                </span>
                <h3>
                  {boxStates[selectedBox] === "opened"
                    ? activeBoxMeta.title
                    : boxStates[selectedBox] === "destroyed"
                      ? `BOX ${activeBoxMeta.id} · CRUSHED UNOPENED`
                      : `SAFE DEPOSIT BOX ${activeBoxMeta.id}`}
                </h3>
              </div>
              <span class="slot-pill" data-state={boxStates[selectedBox]}>{boxStates[selectedBox].toUpperCase()}</span>
            </header>

            {#if boxStates[selectedBox] === "opened"}
              <p class="box-summary">{activeBoxMeta.summary}</p>

              <div class="emerge-tray">
                <span class="micro-label">CONTENTS UNSEALED ONTO DESK</span>
                {#each activeBoxMeta.emergeItems as item (item.label)}
                  <div class="emerge-row">
                    <strong>{item.label}</strong>
                    <span>→ {item.destination}</span>
                  </div>
                {/each}
              </div>

              {#if activeBoxNote}
                <div class="archive-note">
                  <p><RulesCopy text={activeBoxNote} /></p>
                </div>
              {/if}
            {:else if boxStates[selectedBox] === "destroyed"}
              <p class="box-summary">
                Safe Deposit Box {activeBoxMeta.id} was crushed without breaking its seal. Its hidden contents remain permanently unknown on this campaign branch.
              </p>
            {:else}
              <p class="box-summary">
                {selectedBox === "0003"
                  ? trayLifted
                    ? "The molded tray is lifted, exposing a corrugated cardboard false bottom sealed along the center seam. Drag outward across the seam — or pry it open below — to inspect what lies underneath."
                    : "Box 0003 is missing from the upper molded tray. Lift the tray insert to inspect the box well underneath."
                  : `Safe Deposit Box ${selectedBox} is still sealed to prevent campaign spoilers. Open the box lid and click Box ${selectedBox} to unseal its contents onto the desk.`}
              </p>
              <button
                type="button"
                class="paper-tab accent"
                onclick={() => {
                  if (selectedBox === "0003") {
                    if (trayLifted) finishFalseBottomTear();
                    else toggleTray();
                  } else {
                    if (!lidOpen) toggleLid();
                    inspectBox(selectedBox);
                  }
                }}
              >
                {selectedBox === "0003"
                  ? trayLifted
                    ? "Pry Cardboard Seam Open"
                    : "Lift Tray Insert"
                  : `Unseal Box ${selectedBox}`}
              </button>
            {/if}
          </article>
        </PaperSheet>
      </div>
    {:else}
      <!-- MODE 2: Authentic 3-Column Perforated Manila Dossier Folios backed by Grok brass-cornered folio art -->
      <div class="folio-stage">
        <div class="folio-board">
          <div class="folio-envelope">
            <div class="folio-tabs" role="tablist" aria-label="Manila Dossier Folios">
              {#each DOSSIER_FOLIOS as folio (folio.id)}
                <button
                  type="button"
                  role="tab"
                  class="folio-tab"
                  aria-selected={activeFolio === folio.id}
                  onclick={() => {
                    activeFolio = folio.id;
                    const firstDoor = folio.doors.find((d): d is DoorId => d !== null);
                    if (firstDoor) selectedDoor = firstDoor;
                    soundscape.playFoley("paper-slide");
                  }}
                >
                  {folio.label}
                </button>
              {/each}
            </div>

            <div class="folio-pockets">
              {#each currentFolio.doors as doorId, idx (doorId ?? `blank-${idx}`)}
                {#if doorId}
                  {@const isPeeled = Boolean(peeledDoors[doorId])}
                  {@const cue = DOOR_PRINTED_CUE[doorId]}
                  <button
                    type="button"
                    class="perf-pocket"
                    class:peeled={isPeeled}
                    aria-pressed={selectedDoor === doorId}
                    onclick={() => peelDoor(doorId)}
                  >
                    <span class="hollow-num">{doorId}</span>
                    {#if cue}
                      <span class="pocket-cue">{cue}</span>
                    {/if}
                  </button>
                {:else}
                  <span class="perf-spacer" aria-hidden="true"></span>
                {/if}
              {/each}
            </div>
          </div>
        </div>
      </div>

      <div class="unbox-column" style:transform={`translateY(${(1 - pose.doorPeel) * 12}px)`}>
        <PaperSheet {palette} stock="manila" tilt={0.45} seed={selectedDoor.charCodeAt(0) * 11}>
          <article class="unbox-sheet">
            <header class="unbox-head">
              <div>
                <span class="micro-label">PERFORATED DOSSIER DOOR · {currentFolio.label.toUpperCase()}</span>
                <h3>DOOR {selectedDoor}</h3>
              </div>
              <span class="slot-pill" data-state={peeledDoors[selectedDoor] ? "opened" : "sealed"}>
                {peeledDoors[selectedDoor] ? "PEELED OPEN" : "SEALED"}
              </span>
            </header>

            {#if peeledDoors[selectedDoor]}
              {#if selectedDoor === "14" || selectedDoor === "19" || selectedDoor === "24"}
                <div class="door-art-strip">
                  <img
                    src={selectedDoor === "19"
                      ? "/art/packages/nz-opals-cash.webp"
                      : selectedDoor === "24"
                        ? "/art/packages/nz-smoldering-bugs.webp"
                        : "/art/packages/nz-briefcase.webp"}
                    alt={`Door ${selectedDoor} New Zealand briefcase illustration`}
                  />
                </div>
              {/if}

              <div class="door-entries">
                {#each activeDoorItems as text, idx (idx)}
                  <div class="door-card">
                    <p><RulesCopy text={text} /></p>
                  </div>
                {/each}
              </div>
            {:else}
              <div class="door-card">
                <p>
                  Perforated pocket sealed to prevent campaign spoilers. Click Door {selectedDoor} on the manila folio to tear along its perforations and inspect its contents.
                </p>
              </div>
              <button type="button" class="paper-tab accent" onclick={() => peelDoor(selectedDoor)}>
                Peel Perforated Door {selectedDoor}
              </button>
            {/if}
          </article>
        </PaperSheet>
      </div>
    {/if}
  </div>
</DeskSurface>

<style>
  .packages-desk {
    max-width: 68rem;
    margin-inline: auto;
    display: grid;
    grid-template-columns: minmax(0, 34rem) minmax(0, 32rem);
    justify-content: center;
    gap: 1.3rem;
    align-items: start;
  }

  .box-stage,
  .folio-stage,
  .unbox-column {
    display: grid;
    gap: 0.55rem;
  }

  .game-box-well {
    position: relative;
    padding: 0.65rem;
    background: color-mix(in srgb, var(--surface-desk-wood) 88%, var(--ink-paper));
    border: 2.5px solid var(--ink-paper);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .vault-hero {
    position: relative;
    aspect-ratio: 16 / 5.4;
    overflow: hidden;
    border: 1.6px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
  }

  .vault-hero img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 46%;
  }

  .vault-hero-caption {
    position: absolute;
    left: 0.55rem;
    bottom: 0.45rem;
    padding: 0.24rem 0.56rem;
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    border: 1.2px solid var(--signal-attention);
    color: var(--surface-map-margin);
    display: flex;
    align-items: baseline;
    gap: 0.55rem;
  }

  .vault-hero-caption span {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--signal-attention);
  }

  .vault-hero-caption strong {
    font-family: var(--font-display);
    font-size: 0.88rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .tray-interior {
    display: grid;
    gap: 0.42rem;
  }

  .tray-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.42rem;
  }

  .box-slot {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .box-slot:hover {
    transform: translateY(-2px);
  }

  .box-slot[aria-pressed="true"] {
    outline: 2.5px solid var(--signal-attention);
  }

  .box-slot img {
    display: block;
    width: 100%;
    height: auto;
  }

  .missing-slot {
    border: 2px dashed var(--signal-attention);
    background: color-mix(in srgb, var(--surface-desk) 82%, transparent);
    color: var(--signal-attention);
    display: grid;
    place-content: center;
    gap: 0.14rem;
    cursor: pointer;
  }

  .missing-slot strong {
    font-family: var(--font-display);
    font-size: 1.28rem;
    font-weight: 800;
  }

  .missing-slot span {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
  }

  .tray-lip,
  .seam-tabs {
    display: flex;
    justify-content: space-between;
    gap: 0.45rem;
  }

  .lip-tab,
  .paper-tab {
    padding: 0.34rem 0.68rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .paper-tab.accent {
    background: var(--signal-attention);
  }

  .false-bottom-well {
    display: grid;
    gap: 0.44rem;
  }

  .false-bottom-canvas {
    display: block;
    width: 100%;
    height: auto;
    cursor: ew-resize;
    touch-action: none;
  }

  .box-lid-overlay {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: var(--surface-desk);
    cursor: pointer;
    box-shadow: var(--shadow-lifted);
  }

  .box-lid-overlay img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .lid-label {
    position: absolute;
    right: 0.7rem;
    bottom: 0.7rem;
    padding: 0.26rem 0.62rem;
    background: var(--surface-manila);
    border: 1.6px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    box-shadow: var(--shadow-slip);
  }

  .unbox-sheet {
    padding: 0.92rem 1.08rem;
    display: grid;
    gap: 0.68rem;
    color: var(--ink-paper);
  }

  .unbox-head {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 0.5rem;
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: 0.4rem;
  }

  .micro-label {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  h3 {
    margin: 0.1rem 0 0;
    font-family: var(--font-display);
    font-size: 1.38rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .slot-pill {
    padding: 0.16rem 0.54rem;
    border: 1.5px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .slot-pill[data-state="destroyed"] {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .slot-pill[data-state="opened"] {
    background: var(--surface-blueprint-deep);
    border-color: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
  }

  .box-summary {
    margin: 0;
    font-size: 0.94rem;
    line-height: 1.46;
  }

  .emerge-tray {
    display: grid;
    gap: 0.36rem;
    padding: 0.56rem 0.68rem;
    border: 1.4px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 65%, transparent);
  }

  .emerge-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.55rem;
    padding-top: 0.28rem;
    border-top: 1px dashed var(--border-paper);
  }

  .emerge-row strong {
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
  }

  .emerge-row span {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    color: var(--ink-paper-muted);
  }

  .archive-note {
    padding-top: 0.42rem;
    border-top: 1px solid var(--border-paper);
  }

  .archive-note p {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.44;
  }

  /* Authentic 3-column perforated Manila Dossier Folio backed by brass-riveted Grok folio art */
  .folio-board {
    background-image: url("/art/packages/dossier-folio.webp");
    background-size: cover;
    background-position: center;
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-document);
    transform: rotate(-0.45deg);
    padding: 0.58rem;
  }

  .folio-envelope {
    padding: 0.66rem 0.76rem;
    background: color-mix(in srgb, var(--surface-manila-deep) 74%, transparent);
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 55%, transparent);
    display: grid;
    gap: 0.58rem;
    color: var(--ink-paper);
  }

  .folio-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .folio-tab {
    padding: 0.28rem 0.56rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    cursor: pointer;
  }

  .folio-tab[aria-selected="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .folio-pockets {
    display: grid;
    grid-template-columns: 1.1fr 1.1fr 0.72fr;
    gap: 0.44rem;
  }

  .perf-pocket {
    padding: 0.52rem 0.54rem;
    border: 1.6px dashed color-mix(in srgb, var(--ink-paper) 70%, transparent);
    background: color-mix(in srgb, var(--surface-manila) 86%, transparent);
    color: var(--ink-paper);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.44rem;
    cursor: pointer;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--surface-map-margin) 48%, transparent);
  }

  .perf-pocket.peeled {
    border-style: solid;
    background: color-mix(in srgb, var(--surface-map-margin) 90%, transparent);
  }

  .perf-pocket[aria-pressed="true"] {
    outline: 2.4px solid var(--signal-espionage-deep);
    background: var(--signal-attention);
  }

  .hollow-num {
    font-family: var(--font-display);
    font-size: 1.44rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1;
  }

  .pocket-cue {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    line-height: 1.18;
    text-align: left;
    max-width: 6.2rem;
  }

  .door-art-strip img {
    display: block;
    width: 100%;
    max-height: 9.2rem;
    object-fit: cover;
    border: 1.5px solid var(--ink-paper);
  }

  .door-entries {
    display: grid;
    gap: 0.42rem;
  }

  .door-card {
    padding: 0.54rem 0.68rem;
    border: 1.2px solid var(--border-paper);
    background: var(--surface-map-margin);
  }

  .door-card p {
    margin: 0;
    font-size: 0.92rem;
    line-height: 1.44;
  }
</style>
