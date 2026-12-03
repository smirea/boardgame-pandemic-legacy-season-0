<script lang="ts">
  import { pack } from "@repo/game";
  import type { BoxId, PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CloseButton, Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import { propArt } from "#lib/assets/index.ts";
  import type { FoleyId, StingerId } from "#lib/contracts.ts";

  type Props = {
    view: PlayerView;
    highlightBox?: BoxId | null;
    onSound?: (id: FoleyId, intensity?: number) => void;
    onStinger?: (id: StingerId) => void;
    onInspectPearl?: () => void;
    onResolveDoor14?: (choice: "open" | "blow-up") => void;
    onclose: () => void;
  };

  let {
    view,
    highlightBox = null,
    onSound,
    onStinger,
    onInspectPearl,
    onResolveDoor14,
    onclose,
  }: Props = $props();

  let lidOpen = $state(false);
  let inspectedBox = $state<BoxId | null>(null);
  let trayLifted = $state(false);
  let falseBottomPried = $state(false);

  const c = $derived(view.campaign);
  const TRAY_BOXES: readonly BoxId[] = ["0001", "0002", "0004", "0005", "0006", "0007", "0008"];
  const pearlUnlocked = $derived(c.openedBoxes.includes("0003") || highlightBox === "0003");
  const canInspectFalseBottom = $derived(pearlUnlocked || c.month >= 9);

  $effect(() => {
    if (highlightBox) {
      lidOpen = false;
      inspectedBox = null;
      trayLifted = false;
      falseBottomPried = c.openedBoxes.includes("0003") && highlightBox !== "0003";
    }
  });

  function openLid() {
    lidOpen = true;
    onSound?.("box-lid", 1);
  }

  function selectBox(boxId: BoxId) {
    inspectedBox = boxId;
    onSound?.("card-flip", 0.9);
    if (highlightBox === boxId) {
      onStinger?.("box-open");
    }
  }

  function liftTray() {
    trayLifted = true;
    onSound?.("box-lid", 0.85);
  }

  function pryFalseBottom() {
    falseBottomPried = true;
    onSound?.("paper-tear", 1);
    onStinger?.("false-bottom");
  }

  const BOX_STORY: Record<BoxId, { title: string; summary: string }> = {
    "0001": { title: "Safe Deposit Box 0001", summary: "Biological MEDUSA Disease Cubes, Treat action, Contamination, and Outbreaks." },
    "0002": { title: "Safe Deposit Box 0002", summary: "Embossed Soviet Diplomatic Passports for deep cover behind the Iron Curtain." },
    "0003": { title: "Hidden False Bottom — PEARL", summary: "Colossal 14-door, 17-room Siberian PEARL Compound architectural blueprint." },
    "0004": { title: "Safe Deposit Box 0004", summary: "Pursuit tokens, Roadblock Checkpoints, and heightened security response." },
    "0005": { title: "Safe Deposit Box 0005", summary: "Sealed alternate Legacy Deck. Open only if you accept Sabik's November offer." },
    "0006": { title: "Safe Deposit Box 0006", summary: "Infiltration blueprints and keypad Security tokens for covert compound raids." },
    "0007": { title: "Safe Deposit Box 0007", summary: "Brand-new Neutral Diplomatic Passports, Change Alias, and Action tokens." },
    "0008": { title: "Safe Deposit Box 0008", summary: "Soviet Orbital Reconnaissance Satellites and region-wide Surveillance sweeps." },
  };
</script>

<Scrim label="Persistent Game Box" kind="cover" onclose={onclose} clickaway>
  <section
    class="box-modal"
    role="dialog"
    aria-label="1962 Field Kit Game Box"
    {@attach feedback("Game Box", () => ({
      lidOpen,
      trayLifted,
      falseBottomPried,
      openedBoxes: c.openedBoxes,
      highlightBox,
    }))}
  >
    <header class="box-head">
      <div>
        <span class="eyebrow">DEPARTMENT OF SABOTAGE · FIELD KIT</span>
        <h2>{lidOpen ? "SAFE DEPOSIT TRAY" : "PANDEMIC LEGACY: SEASON 0 BOX"}</h2>
      </div>
      <CloseButton label="Close game box" onclick={onclose} />
    </header>

    {#if !lidOpen}
      <button type="button" class="box-lid-hero" onclick={openLid}>
        <img
          src={propArt("game-box-lid").src}
          alt="Game Box Lid"
          class="lid-art"
        />
        <div class="lid-overlay">
          <span class="lid-code">N4245.3 // 1962</span>
          <strong>LIFT BOX LID</strong>
          <small>
            {#if highlightBox}
              Directive: Open Safe Deposit Box {highlightBox}
            {:else}
              {c.openedBoxes.length} / 8 Safe Deposit Boxes opened
            {/if}
          </small>
        </div>
      </button>
    {:else if trayLifted}
      <div class="false-bottom-stage">
        {#if !falseBottomPried}
          <div class="cardboard-seam">
            <span class="seam-eyebrow">WAIT — BOX 0003 IS MISSING FROM THE TRAY</span>
            <h3>LOOSE CARDBOARD SEAM DETECTED</h3>
            <p>
              Beneath the plastic tray sits a double-thick false bottom taped flush against the base of the box.
            </p>
            <button type="button" class="pry-btn" onclick={pryFalseBottom}>
              Pry &amp; Tear Open the False Bottom
            </button>
          </div>
        {:else}
          <div class="pearl-reveal">
            <img
              class="pearl-prop-art"
              src={propArt("pearl-dossier").src}
              alt=""
              aria-hidden="true"
            />
            <div class="pearl-reveal-inner">
              <span class="bp-eyebrow">HIDDEN DOSSIER UNCOVERED · BOX 0003</span>
              <h3>PEARL COMPOUND — SIBERIA</h3>
              <p>
                A massive 14-door, 17-room architectural blueprint unfolds across the Situation Room desk.
              </p>
              <div class="reveal-actions">
                {#if onInspectPearl}
                  <button
                    type="button"
                    class="blueprint-btn"
                    onclick={() => {
                      onclose();
                      onInspectPearl();
                    }}
                  >
                    Unfold PEARL Blueprint Across Desk
                  </button>
                {/if}
                <button type="button" class="ghost-btn" onclick={() => (trayLifted = false)}>
                  Return to Tray
                </button>
              </div>
            </div>
          </div>
        {/if}
      </div>
    {:else}
      <div class="tray-layout">
        <div class="tray-grid">
          {#each TRAY_BOXES as boxId (boxId)}
            {@const isOpen = c.openedBoxes.includes(boxId)}
            {@const isDestroyed = boxId === "0005" && c.destroyedBox0005}
            {@const isCalled = highlightBox === boxId}
            <button
              type="button"
              class="deposit-box"
              class:opened={isOpen}
              class:destroyed={isDestroyed}
              class:called={isCalled}
              onclick={() => selectBox(boxId)}
            >
              <span class="db-num">{boxId}</span>
              <span class="db-status">
                {isDestroyed ? "DESTROYED" : isOpen ? "OPENED" : isCalled ? "PULL NOW" : "SEALED"}
              </span>
            </button>
          {/each}

          <!-- Slot 0003: conspicuously absent until September false-bottom reveal! -->
          <button
            type="button"
            class="deposit-box missing-slot"
            class:called={highlightBox === "0003"}
            class:opened={c.openedBoxes.includes("0003")}
            onclick={() => {
              if (canInspectFalseBottom) liftTray();
            }}
          >
            <span class="db-num">{c.openedBoxes.includes("0003") ? "0003" : "—"}</span>
            <span class="db-status">
              {c.openedBoxes.includes("0003")
                ? "FALSE BOTTOM"
                : canInspectFalseBottom
                  ? "LIFT TRAY"
                  : "EMPTY SLOT"}
            </span>
          </button>
        </div>

        <aside class="inspector-pane">
          {#if inspectedBox}
            {@const info = BOX_STORY[inspectedBox]}
            {@const isOpen = c.openedBoxes.includes(inspectedBox)}
            {@const archiveItems = pack.boxArchive[inspectedBox] ?? []}
            <img
              class="box-prop-thumb"
              src={propArt("safe-deposit-box").src}
              alt={`Safe Deposit Box ${inspectedBox}`}
            />
            <span class="eyebrow">{isOpen ? "UNBOXED CONTENTS" : "SEALED COMPARTMENT"}</span>
            <h3>{info.title}</h3>
            {#if isOpen || highlightBox === inspectedBox}
              <p>{info.summary}</p>
              {#if archiveItems.length > 0}
                <p class="contents-count">{archiveItems.length} archived physical records indexed.</p>
              {/if}
            {:else}
              <p>Sealed until instructed by the Legacy Deck. Do not pry open early.</p>
            {/if}
          {:else}
            <span class="eyebrow">TRAY INSPECTION</span>
            <h3>Select a Safe Deposit Box</h3>
            <p>
              Keep track of opened boxes across 1962. Notice the empty compartment beside 0002 and 0004.
            </p>
            {#if canInspectFalseBottom}
              <button type="button" class="pry-btn" onclick={liftTray}>
                Lift Tray — Inspect Missing 0003
              </button>
            {/if}
          {/if}

          {#if c.door14State === "ignored" && onResolveDoor14}
            <div class="door14-box">
              <strong>Door 14 Briefcase (Deferred)</strong>
              <div>
                <button type="button" onclick={() => onResolveDoor14("open")}>Open Briefcase</button>
                <button type="button" onclick={() => onResolveDoor14("blow-up")}>Blow Up</button>
              </div>
            </div>
          {/if}
        </aside>
      </div>
    {/if}
  </section>
</Scrim>

<style>
  .box-modal {
    width: min(94vw, 56rem);
    background: var(--surface-panel-solid);
    color: var(--ink-primary);
    border: 2px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    display: grid;
    grid-template-rows: auto 1fr;
    overflow: hidden;
  }

  .box-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.9rem 1.25rem;
    background: var(--surface-chrome);
    border-bottom: 1.5px solid var(--border-strong);
  }

  .eyebrow {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    letter-spacing: 0.1em;
    color: var(--ink-muted);
  }

  h2,
  h3 {
    margin: 0.15rem 0 0;
    font-family: var(--font-display);
    text-transform: uppercase;
  }

  .box-lid-hero {
    position: relative;
    height: 24rem;
    border: 0;
    padding: 0;
    background:
      radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--signal-classified) 22%, transparent), transparent 68%),
      var(--surface-desk);
    color: var(--ink-primary);
    cursor: pointer;
    overflow: hidden;
    display: grid;
    place-items: center;
  }

  .lid-art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.78;
  }

  .lid-overlay {
    position: relative;
    z-index: 1;
    padding: 1.5rem 2.4rem;
    border: 2px solid var(--signal-attention);
    background: color-mix(in srgb, var(--surface-panel-solid) 86%, transparent);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.45rem;
    box-shadow: var(--shadow-lifted);
  }

  .lid-code {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    letter-spacing: 0.14em;
    color: var(--ink-muted);
  }

  .lid-overlay strong {
    font-family: var(--font-display);
    font-size: 2rem;
    letter-spacing: 0.08em;
    color: var(--signal-attention);
  }

  .lid-overlay small {
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
  }

  .tray-layout {
    display: grid;
    grid-template-columns: 1.35fr 1fr;
    gap: 1.2rem;
    padding: 1.25rem;
  }

  .tray-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.65rem;
  }

  .deposit-box {
    height: 7rem;
    padding: 0.65rem;
    border: 1.5px solid var(--border-strong);
    background: var(--surface-reference-card);
    color: var(--ink-primary);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .deposit-box:hover {
    transform: translateY(-2px);
    border-color: var(--signal-attention);
  }

  .deposit-box.called {
    border: 2px solid var(--signal-attention);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--signal-attention) 35%, transparent);
  }

  .deposit-box.opened {
    border-color: var(--signal-positive);
    background: color-mix(in srgb, var(--signal-positive) 14%, var(--surface-chrome));
  }

  .deposit-box.destroyed {
    border-color: var(--signal-espionage);
    opacity: 0.48;
    text-decoration: line-through;
  }

  .deposit-box.missing-slot {
    border-style: dashed;
    background: var(--surface-desk);
  }

  .db-num {
    font-family: var(--font-display);
    font-size: 1.7rem;
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .db-status {
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    color: var(--ink-muted);
    letter-spacing: 0.08em;
  }

  .inspector-pane {
    padding: 1rem;
    background: var(--surface-chrome);
    border: 1px solid var(--border-subtle);
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .box-prop-thumb {
    width: 100%;
    height: 6.5rem;
    object-fit: cover;
    border: 1px solid var(--border-strong);
    display: block;
  }

  .inspector-pane p {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    line-height: 1.5;
    color: var(--ink-muted);
  }

  .contents-count {
    color: var(--signal-positive) !important;
  }

  .false-bottom-stage {
    padding: 2rem;
    display: grid;
    place-items: center;
    min-height: 22rem;
  }

  .cardboard-seam {
    max-width: 34rem;
    padding: 1.5rem;
    border: 2px dashed var(--signal-classified);
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    text-align: center;
    display: grid;
    gap: 0.8rem;
  }

  .seam-eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .pearl-reveal {
    position: relative;
    overflow: hidden;
    max-width: 38rem;
    padding: 1.75rem;
    background: var(--surface-blueprint);
    color: var(--ink-blueprint);
    border: 2px solid var(--ink-blueprint);
    text-align: center;
    box-shadow: var(--shadow-document);
  }

  .pearl-prop-art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.24;
    pointer-events: none;
  }

  .pearl-reveal-inner {
    position: relative;
    z-index: 1;
    display: grid;
    gap: 0.85rem;
  }

  .bp-eyebrow {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    letter-spacing: 0.12em;
  }

  .reveal-actions {
    display: flex;
    justify-content: center;
    gap: 0.65rem;
  }

  .pry-btn,
  .blueprint-btn {
    padding: 0.6rem 1.15rem;
    border: 2px solid var(--signal-attention);
    background: var(--signal-attention);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .ghost-btn {
    padding: 0.55rem 0.9rem;
    border: 1px solid var(--ink-blueprint);
    background: transparent;
    color: var(--ink-blueprint);
    font-family: var(--font-typewriter);
    cursor: pointer;
  }

  .door14-box {
    margin-top: auto;
    padding-top: 0.7rem;
    border-top: 1px dashed var(--border-subtle);
    display: grid;
    gap: 0.4rem;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
  }

  .door14-box div {
    display: flex;
    gap: 0.45rem;
  }

  .door14-box button {
    padding: 0.3rem 0.6rem;
    border: 1px solid var(--signal-attention);
    background: transparent;
    color: var(--signal-attention);
    cursor: pointer;
  }

  @media (max-width: 680px) {
    .box-modal {
      max-height: 90dvh;
      overflow-y: auto;
    }

    .tray-layout {
      grid-template-columns: 1fr;
    }

    .tray-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }
</style>
