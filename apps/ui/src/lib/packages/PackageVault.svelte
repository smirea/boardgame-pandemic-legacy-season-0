<script lang="ts">
  import { pack } from "@repo/game";
  import type { BoxId, DoorId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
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

  export type LiveVaultProps = {
    openedBoxes: readonly BoxId[];
    openedDoors: readonly DoorId[];
    destroyedBox0005: boolean;
    month: number;
    initialBox?: BoxId;
    allowFalseBottomTear?: boolean;
    onfalsebottomopen?: () => void;
    onclose?: () => void;
  };

  let {
    palette,
    surface = "box",
    era = "september-0003",
    live,
  }: {
    palette: Palette;
    surface?: PackageSurface;
    era?: BoxEraPreset;
    live?: LiveVaultProps;
  } = $props();

  let liveSurface = $state<PackageSurface>("box");
  const activeSurface = $derived(live ? liveSurface : surface);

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

  let lastVaultSyncKey = "";
  $effect(() => {
    const currentEra = era;
    const isLive = Boolean(live);
    const openedBoxes = live?.openedBoxes;
    const openedDoors = live?.openedDoors;
    const destroyed0005 = Boolean(live?.destroyedBox0005);
    const initialBox = live?.initialBox;
    const allowTear = Boolean(live?.allowFalseBottomTear);
    const key = isLive
      ? `live:${(openedBoxes ?? []).join(",")}|${(openedDoors ?? []).join(",")}|${destroyed0005}|${initialBox ?? ""}|${allowTear}`
      : `debug:${currentEra}`;
    if (key === lastVaultSyncKey) return;
    lastVaultSyncKey = key;
    untrack(() => {
      tearing = false;
      if (isLive && openedBoxes && openedDoors) {
        const torn = openedBoxes.includes("0003") && !allowTear;
        lidOpen = true;
        trayLifted = Boolean(allowTear && initialBox === "0003");
        falseBottomTorn = torn;
        tearDrag = torn ? 1 : 0;
        const nextStates: Record<BoxId, BoxSlotState> = {
          "0001": openedBoxes.includes("0001") ? "opened" : "sealed",
          "0002": openedBoxes.includes("0002") ? "opened" : "sealed",
          "0003": torn ? "opened" : "sealed",
          "0004": openedBoxes.includes("0004") ? "opened" : "sealed",
          "0005": destroyed0005 ? "destroyed" : openedBoxes.includes("0005") ? "opened" : "sealed",
          "0006": openedBoxes.includes("0006") ? "opened" : "sealed",
          "0007": openedBoxes.includes("0007") ? "opened" : "sealed",
          "0008": openedBoxes.includes("0008") ? "opened" : "sealed",
        };
        boxStates = nextStates;
        const doorsMap: Record<string, boolean> = {};
        for (const d of openedDoors) doorsMap[d] = true;
        peeledDoors = doorsMap;
        if (initialBox) {
          selectedBox = initialBox;
        } else if (openedBoxes.length > 0) {
          selectedBox = openedBoxes[openedBoxes.length - 1]!;
        } else {
          selectedBox = "0001";
        }
        // Pick the latest opened door that actually lives in one of the 3 Dossier Folios (never PEARL doors like 47).
        const folioDoorSet = new Set(
          DOSSIER_FOLIOS.flatMap((f) => f.doors.filter((d): d is DoorId => d !== null)),
        );
        const lastFolioDoor = [...openedDoors].reverse().find((d) => folioDoorSet.has(d));
        if (lastFolioDoor) {
          selectedDoor = lastFolioDoor;
          const matchingFolio = DOSSIER_FOLIOS.find((f) => f.doors.includes(lastFolioDoor));
          if (matchingFolio) activeFolio = matchingFolio.id;
        } else {
          selectedDoor = "11";
          activeFolio = "folio-1";
        }
        stage.play({
          name: "Open live campaign Game Box",
          steps: [{ move: "vault", to: { lid: 1, tear: torn ? 1 : 0 }, ms: 260, ease: "glide" }],
        });
        return;
      }
      if (currentEra === "prologue") {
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
      } else if (currentEra === "september-0003") {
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
    if (live && !live.allowFalseBottomTear && !live.openedBoxes.includes("0003")) {
      soundscape.playFoley("ui-reject");
      return;
    }
    falseBottomTorn = true;
    tearDrag = 1;
    boxStates = { ...boxStates, "0003": "opened" };
    selectedBox = "0003";
    soundscape.playFoley("paper-rip");
    live?.onfalsebottomopen?.();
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
    if (!live && boxStates[id] === "sealed") {
      boxStates = { ...boxStates, [id]: "opened" };
      soundscape.playFoley("box-lid");
    } else {
      soundscape.playFoley("paper-slide");
    }
  }

  function peelDoor(id: DoorId) {
    selectedDoor = id;
    if (live) {
      soundscape.playFoley("paper-slide");
      return;
    }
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
  const canRevealFalseBottom = $derived(
    !live || Boolean(live.allowFalseBottomTear) || live.openedBoxes.includes("0003"),
  );
  const activeBoxNote = $derived.by(() => {
    const entries = (pack.boxArchive[selectedBox] ?? []).map((e) => e.trim()).filter((e) => e.length > 18);
    return entries[0] ? completeSentences(entries[0], 240) : "";
  });
  const currentFolio = $derived(DOSSIER_FOLIOS.find((f) => f.id === activeFolio) ?? DOSSIER_FOLIOS[0]!);
  const folioCoverUrl = $derived(paperTextureUrl(palette, "manila-deep", { seed: 47, crease: true }));
  const folioStockUrl = $derived(paperTextureUrl(palette, "manila", { seed: 61, crease: true }));
  const activeDoorItems = $derived(
    (pack.doorArchive[selectedDoor] ?? [])
      .map((entry) => entry.replace(/\n+/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .slice(0, 3)
      .map((entry) => completeSentences(entry, 340)),
  );
</script>

<DeskSurface {palette} transparent={Boolean(live)}>
  {#if live}
    <div class="live-vault-bar">
      <div class="live-vault-tabs" role="tablist" aria-label="Campaign package vault">
        <button
          type="button"
          role="tab"
          class="paper-tab"
          aria-selected={activeSurface === "box"}
          onclick={() => {
            liveSurface = "box";
            soundscape.playFoley("box-lid");
          }}
          data-testid="vault-tab-boxes"
        >
          Safe Deposit Boxes
        </button>
        <button
          type="button"
          role="tab"
          class="paper-tab"
          aria-selected={activeSurface === "doors"}
          onclick={() => {
            liveSurface = "doors";
            soundscape.playFoley("paper-slide");
          }}
          data-testid="vault-tab-doors"
        >
          Dossier Doors
        </button>
      </div>
      {#if live.onclose}
        <button type="button" class="paper-tab close-board" onclick={live.onclose} data-testid="vault-close">
          Return to Board
        </button>
      {/if}
    </div>
  {/if}

  <div
    class="packages-desk"
    {@attach feedback("PackageVault", () => ({
      surface: activeSurface,
      era,
      lidOpen,
      trayLifted,
      falseBottomTorn,
      selectedBox,
      selectedDoor,
    }))}
  >
    {#if activeSurface === "box"}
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
                <button type="button" class="paper-tab" onclick={toggleTray}>Re-seat Tray Insert</button>
              </div>
            </div>
          {:else}
            <div class="tray-interior">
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
                {#if canRevealFalseBottom}
                  <button
                    type="button"
                    class="missing-slot"
                    aria-pressed={selectedBox === "0003"}
                    onclick={toggleTray}
                  >
                    <strong>0003?</strong>
                    <span>Lift Tray →</span>
                  </button>
                {:else}
                  <div class="empty-tray-cavity" aria-hidden="true"></div>
                {/if}
              </div>
              <div class="tray-lip">
                <button type="button" class="lip-tab" onclick={toggleLid}>Replace Box Lid</button>
                {#if canRevealFalseBottom}
                  <button type="button" class="lip-tab" onclick={toggleTray}>Lift Tray Insert</button>
                {/if}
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
                  {boxStates[selectedBox] === "opened"
                    ? `SAFE DEPOSIT BOX ${activeBoxMeta.id} · ${activeBoxMeta.month}`
                    : "CIA ARCHIVE VAULT"}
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
                  : live
                    ? "Vault seal intact. Awaiting Langley unseal authorization."
                    : `Open the box lid and click Box ${selectedBox} to inspect its contents.`}
              </p>
              {#if !live || (selectedBox === "0003" && (live.allowFalseBottomTear || live.openedBoxes.includes("0003")))}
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
            {/if}
          </article>
        </PaperSheet>
      </div>
    {:else}
      <!-- MODE 2: Authentic 3-Column Perforated Manila Dossier Folios with top-edge folder ears & full-bleed brass-cornered dossier art -->
      <div class="folio-stage">
        <div class="folio-ears" role="tablist" aria-label="Manila Dossier Folios">
          {#each DOSSIER_FOLIOS as folio, idx (folio.id)}
            <button
              type="button"
              role="tab"
              class="folio-ear"
              aria-selected={activeFolio === folio.id}
              onclick={() => {
                activeFolio = folio.id;
                const firstDoor = folio.doors.find((d): d is DoorId => d !== null);
                if (firstDoor) selectedDoor = firstDoor;
                soundscape.playFoley("paper-slide");
              }}
            >
              {idx === 0 ? "Dossier I · 11–20" : idx === 1 ? "Dossier II · 21–30" : "Dossier III · 35–46"}
            </button>
          {/each}
        </div>

        <div class="folio-board" style:background-image={`url(${folioCoverUrl})`}>
          <div class="folio-pockets" style:background-image={`url(${folioStockUrl})`}>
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
                  {live
                    ? "Perforated flap intact. Awaiting dossier clearance."
                    : `Click Door ${selectedDoor} on the manila folio to tear along its perforations and inspect its contents.`}
                </p>
              </div>
              {#if !live}
                <button type="button" class="paper-tab accent" onclick={() => peelDoor(selectedDoor)}>
                  Peel Perforated Door {selectedDoor}
                </button>
              {/if}
            {/if}
          </article>
        </PaperSheet>
      </div>
    {/if}
  </div>
</DeskSurface>

<style>
  .live-vault-bar {
    max-width: 68rem;
    margin: 0 auto var(--space-3);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2-5);
  }

  .live-vault-tabs {
    display: inline-flex;
    gap: var(--space-2);
  }

  .paper-tab.close-board {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    border-color: var(--ink-paper);
  }

  .packages-desk {
    max-width: 68rem;
    margin-inline: auto;
    display: grid;
    grid-template-columns: minmax(0, 34rem) minmax(0, 32rem);
    justify-content: center;
    gap: var(--space-5);
    align-items: start;
  }

  .box-stage,
  .folio-stage,
  .unbox-column {
    display: grid;
    gap: var(--space-2);
  }

  .game-box-well {
    position: relative;
    padding: var(--space-2-5);
    background: color-mix(in srgb, var(--surface-desk-wood) 88%, var(--ink-paper));
    border: 2.5px solid var(--ink-paper);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .tray-interior {
    display: grid;
    gap: var(--space-1-5);
  }

  .tray-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-1-5);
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
    gap: var(--space-0-5);
    cursor: pointer;
  }

  .missing-slot strong {
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    font-weight: 800;
  }

  .missing-slot span {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .empty-tray-cavity {
    border: 1.5px solid var(--border-subtle);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    box-shadow: inset 0 4px 10px var(--shadow-heavy);
  }

  .tray-lip,
  .seam-tabs {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .lip-tab,
  .paper-tab {
    padding: var(--space-1-5) var(--space-2-5);
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  .paper-tab.accent {
    background: var(--signal-attention);
  }

  .false-bottom-well {
    display: grid;
    gap: var(--space-2);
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
    padding: var(--space-1) var(--space-2-5);
    background: var(--surface-manila);
    border: 1.6px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
    box-shadow: var(--shadow-slip);
  }

  .unbox-sheet {
    padding: var(--space-3-5) var(--space-4);
    display: grid;
    gap: var(--space-2-5);
    color: var(--ink-paper);
  }

  .unbox-head {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: var(--space-2);
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: var(--space-1-5);
  }

  .micro-label {
    display: block;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  h3 {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    text-transform: uppercase;
  }

  .slot-pill {
    padding: var(--space-0-5) var(--space-2);
    border: 1.5px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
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
    font-size: var(--font-size-body);
    line-height: 1.46;
  }

  .emerge-tray {
    display: grid;
    gap: var(--space-1-5);
    padding: var(--space-2) var(--space-2-5);
    border: 1.4px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 65%, transparent);
  }

  .emerge-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-2);
    padding-top: var(--space-1);
    border-top: 1px dashed var(--border-paper);
  }

  .emerge-row strong {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
  }

  .emerge-row span {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-paper-muted);
  }

  .archive-note {
    padding-top: var(--space-1-5);
    border-top: 1px solid var(--border-paper);
  }

  .archive-note p {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.44;
  }

  /* Physical top-edge folder ears + full-bleed weathered brass-cornered dossier folio */
  .folio-stage {
    display: grid;
    gap: 0;
  }

  .folio-ears {
    display: flex;
    flex-wrap: nowrap;
    gap: var(--space-1);
    padding-left: var(--space-5);
    position: relative;
    z-index: 1;
    margin-bottom: calc(-1 * var(--space-0-5));
  }

  .folio-ear {
    padding: var(--space-1) var(--space-3) var(--space-1);
    border: 1.6px solid var(--ink-paper);
    border-bottom: 0;
    border-radius: 5px 5px 0 0;
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    letter-spacing: 0.04em;
    white-space: nowrap;
    cursor: pointer;
  }

  .folio-ear[aria-selected="true"] {
    background: var(--surface-manila);
    padding-bottom: var(--space-1-5);
  }

  .folio-board {
    position: relative;
    background-color: var(--surface-manila-deep);
    background-size: cover;
    background-position: center;
    border: 2px solid var(--ink-paper);
    outline: 1px solid color-mix(in srgb, var(--ink-passport-foil) 55%, transparent);
    outline-offset: -6px;
    box-shadow: var(--shadow-document);
    transform: rotate(-0.35deg);
    padding: var(--space-4) var(--space-4);
  }

  .folio-pockets {
    display: grid;
    grid-template-columns: 1.1fr 1.1fr 0.72fr;
    gap: var(--space-2);
    padding: var(--space-2);
    background-size: cover;
    border: 1.2px solid color-mix(in srgb, var(--ink-paper) 45%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--surface-map-margin) 28%, transparent);
  }

  .perf-pocket {
    padding: var(--space-2) var(--space-2);
    border: 1.8px dashed color-mix(in srgb, var(--ink-paper) 72%, transparent);
    background: color-mix(in srgb, var(--surface-manila) 72%, transparent);
    color: var(--ink-paper);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    cursor: pointer;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--surface-map-margin) 36%, transparent);
  }

  .perf-pocket.peeled {
    border-style: solid;
    background: color-mix(in srgb, var(--surface-map-margin) 84%, transparent);
  }

  .perf-pocket[aria-pressed="true"] {
    outline: 2.4px solid var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--signal-attention) 90%, transparent);
  }

  .hollow-num {
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    letter-spacing: 0.04em;
    line-height: 1;
  }

  .pocket-cue {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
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
    gap: var(--space-1-5);
  }

  .door-card {
    padding: var(--space-2) var(--space-2-5);
    border: 1.2px solid var(--border-paper);
    background: var(--surface-map-margin);
  }

  .door-card p {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.44;
  }
</style>
