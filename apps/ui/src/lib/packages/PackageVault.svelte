<script lang="ts">
  import { pack } from "@repo/game";
  import type { BoxId, DoorId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import { paperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { DOOR_PRINTED_CUE, DOSSIER_FOLIOS, type DossierFolioId } from "./packageData.ts";

  import BoxTray, { type LoosePiece } from "./BoxTray.svelte";

  export type PackageSurface = "box" | "doors";
  export type BoxEraPreset = "prologue" | "september-0003" | "november-0005";

  export type LiveVaultProps = {
    openedBoxes: readonly BoxId[];
    openedDoors: readonly DoorId[];
    destroyedBox0005: boolean;
    month: number;
    initialBox?: BoxId;
    present?: BoxId;
    onplace?: (pieces: LoosePiece[]) => void;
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

  const opened = $derived<readonly BoxId[]>(
    live?.openedBoxes ??
      (era === "prologue"
        ? []
        : era === "september-0003"
          ? ["0001", "0002", "0004", "0006", "0007", "0008"]
          : ["0001", "0002", "0003", "0004", "0006", "0007", "0008"]),
  );
  const initial = $derived<BoxId>(
    live
      ? (live.initialBox ?? opened.at(-1) ?? "0001")
      : era === "september-0003"
        ? "0003"
        : era === "november-0005"
          ? "0005"
          : "0001",
  );
  let activeFolio = $state<DossierFolioId>("folio-1");
  let selectedDoor = $state<DoorId>("14");
  let peeledDoors = $state<Record<string, boolean>>({ "14": true });

  const stage = new Stage();
  stage.add("vault", { doorPeel: 1 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.vault!);
  $effect(() => {
    if (!live) return;
    const doors = live.openedDoors;
    peeledDoors = Object.fromEntries(doors.map((d) => [d, true]));
    const recent = [...doors].reverse().find((d) => DOSSIER_FOLIOS.some((f) => f.doors.includes(d)));
    selectedDoor = recent ?? "11";
    activeFolio = DOSSIER_FOLIOS.find((f) => f.doors.includes(recent ?? "11"))!.id;
  });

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
  {#if live && !live.present}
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
      initial,
      selectedDoor,
    }))}
  >
    {#if activeSurface === "box"}
      {#key [era,initial,live?.present].join(":")}
        <BoxTray {palette} {opened} {initial}
          present={live?.present}
          demo={!live}
          closed={!live && era==="prologue"}
          destroyed={live?.destroyedBox0005 ?? era==="november-0005"}
          canLift={live ? opened.includes("0003") : era!=="prologue"}
          onplace={live?.onplace}
        />
      {/key}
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

  .folio-stage,
  .unbox-column {
    display: grid;
    gap: var(--space-2);
  }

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
