<script lang="ts">
  import { pack, type Affiliation, type OccupationId, type PassportColor } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import {
    DISGUISES,
    agentRoster,
    paintDisguiseOverlay,
    updateSeatAlias,
    type DisguiseId,
  } from "#lib/agents/identity.svelte.ts";
  import { makeCanvas } from "#lib/board/paint.ts";
  import { AFFILIATION_TOKENS } from "#lib/design/tokens.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import { leatherTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { paintDeskInkPad, paintWoodenStampHandle } from "./passportData.ts";

  export type ForgeMilestone = "january-allied" | "april-neutral" | "august-soviet";

  type Props = {
    palette: Palette;
    milestone?: ForgeMilestone;
    coordination?: "solo" | "four-seat";
  };

  let { palette, milestone = "january-allied", coordination = "four-seat" }: Props = $props();

  const MILESTONE_META: Record<
    ForgeMilestone,
    {
      affiliation: Affiliation;
      stampDate: string;
      boxLabel: string;
      specializationId: "transport-crew" | "deep-cover" | null;
    }
  > = {
    "january-allied": {
      affiliation: "allied",
      stampDate: "JAN 1962",
      boxLabel: "01-01 · ALLIED PASSPORT FORGE",
      // 01-01.md: "Leave the Specialization empty for now." (Avoids spoiling March's Box 0001 plague reveal!)
      specializationId: null,
    },
    "april-neutral": {
      affiliation: "neutral",
      stampDate: "APR 1962",
      boxLabel: "BOX 0007 · NEUTRAL PASSPORT FORGE",
      specializationId: "transport-crew",
    },
    "august-soviet": {
      affiliation: "soviet",
      stampDate: "AUG 1962",
      boxLabel: "BOX 0002 · SOVIET PASSPORT FORGE",
      specializationId: "deep-cover",
    },
  };

  const SEATS: readonly PassportColor[] = ["green", "black", "pink", "white"];

  const meta = $derived(MILESTONE_META[milestone]);
  const affiliation = $derived(meta.affiliation);
  const specialization = $derived(meta.specializationId ? pack.specializationById[meta.specializationId] : null);
  const tierOccupations = $derived(pack.occupations.filter((o) => o.affiliation === affiliation));

  let activeSeat = $state<PassportColor>("green");
  let flyingDisguise = $state<DisguiseId | null>(null);
  let flightPath = $state<{ startX: number; startY: number; endX: number; endY: number; width: number }>({
    startX: 360,
    startY: 220,
    endX: 110,
    endY: 180,
    width: 82,
  });
  let forgeDeskEl = $state<HTMLElement | null>(null);
  let photoWellEl = $state<HTMLElement | null>(null);
  let pendingDisguiseTimer: ReturnType<typeof setTimeout> | null = null;
  let sealedSeats = $state<Record<PassportColor, boolean>>({
    green: false,
    black: true,
    pink: true,
    white: false,
  });

  $effect(() => {
    void milestone;
    sealedSeats = {
      green: false,
      black: coordination === "four-seat",
      pink: coordination === "four-seat",
      white: false,
    };
  });

  // Read & mutate per-affiliation alias directly inside reactive agentRoster (full two-way sync across routes!)
  const activeIdentity = $derived(agentRoster[activeSeat]);
  const activeAlias = $derived(activeIdentity.aliases[affiliation]);
  const activeOccupation = $derived(pack.occupationById[activeAlias.occupationId] ?? tierOccupations[0]!);
  const isSealed = $derived(sealedSeats[activeSeat]);

  // Auditable Stage ("action" logs!) for wooden rubber stamp arc/slam (independent of stationary ink pad!) & disguise flight
  const stage = new Stage();
  stage.add("forge", { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, stickerFlight: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(() => {
    detachRaf();
    if (pendingDisguiseTimer) clearTimeout(pendingDisguiseTimer);
  });

  $effect(() => {
    const target = isSealed ? 1 : 0;
    if (isSealed) {
      stage.play({
        name: `Ink and slam ${affiliation} wooden authorization stamp`,
        steps: [
          { move: "forge", to: { stampX: -52, stampY: -10, stampRot: -8 }, ms: 90, ease: "snap" },
          { move: "forge", to: { stampX: 42, stampY: -86, stampRot: -5 }, ms: 130, ease: "toss" },
          { move: "forge", to: { stampX: 42, stampY: -72, stampRot: -7, stampImpact: 1 }, ms: 70, ease: "drop" },
          { move: "forge", to: { stampX: 0, stampY: 0, stampRot: 0, stampImpact: 1 }, ms: 180, ease: "settle" },
        ],
      });
    } else {
      stage.play({
        name: "Lift authorization seal",
        steps: [{ move: "forge", to: { stampImpact: target, stampX: 0, stampY: 0, stampRot: 0 }, ms: 150, ease: "settle" }],
      });
    }
  });

  const pose = $derived(
    stage.poses.forge ?? { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, stickerFlight: 0 },
  );

  function applyDisguise(id: DisguiseId, sourceEl?: HTMLElement | null) {
    if (pendingDisguiseTimer) {
      clearTimeout(pendingDisguiseTimer);
      pendingDisguiseTimer = null;
    }
    if (typeof window !== "undefined" && prefersReducedMotion()) {
      flyingDisguise = null;
      updateSeatAlias(activeSeat, affiliation, { disguise: id });
      return;
    }
    // Measure exact peel origin and landing well relative to `.forge-desk` so `.flying-sticker` floats above both columns.
    if (forgeDeskEl && sourceEl && photoWellEl) {
      const desk = forgeDeskEl.getBoundingClientRect();
      const src = sourceEl.getBoundingClientRect();
      const dst = photoWellEl.getBoundingClientRect();
      flightPath = {
        startX: src.left + src.width / 2 - desk.left,
        startY: src.top + src.height / 2 - desk.top,
        endX: dst.left + dst.width / 2 - desk.left,
        endY: dst.top + dst.height * 0.44 - desk.top,
        width: Math.round(dst.width * 0.68),
      };
    }
    if (stage.poses.forge) stage.poses.forge.stickerFlight = 1;
    flyingDisguise = id;
    const seatSnapshot = activeSeat;
    const affSnapshot = affiliation;
    stage.play({
      name: `Peel and press ${id} disguise onto ${seatSnapshot} portrait`,
      steps: [{ move: "forge", to: { stickerFlight: 0 }, ms: 260, ease: "glide" }],
    });
    pendingDisguiseTimer = setTimeout(() => {
      pendingDisguiseTimer = null;
      updateSeatAlias(seatSnapshot, affSnapshot, { disguise: id });
      flyingDisguise = null;
    }, 240);
  }

  function updateSurname(value: string) {
    updateSeatAlias(activeSeat, affiliation, { surname: value });
  }

  function selectOccupation(id: OccupationId) {
    updateSeatAlias(activeSeat, affiliation, { occupationId: id });
  }

  function toggleSeal() {
    const next = !sealedSeats[activeSeat];
    sealedSeats = { ...sealedSeats, [activeSeat]: next };
    updateSeatAlias(activeSeat, affiliation, {});
  }

  function disguiseStickerUrl(id: DisguiseId): string {
    const w = 88;
    const h = 62;
    const { canvas, context: paint } = makeCanvas(w, h, 2);
    paint.fillStyle = palette.margin;
    paint.fillRect(0, 0, w, h);
    if (id === "none") {
      paint.strokeStyle = palette.inkMuted;
      paint.lineWidth = 1.6;
      paint.beginPath();
      paint.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
      paint.stroke();
      paint.beginPath();
      paint.moveTo(w / 2 - 11, h / 2 + 11);
      paint.lineTo(w / 2 + 11, h / 2 - 11);
      paint.stroke();
    } else {
      paintDisguiseOverlay(paint, palette, id, w, h, {
        eyeY: h * 0.52,
        lipY: h * 0.55,
        crownY: h * 0.38,
        faceW: w * 0.66,
      });
    }
    return canvas.toDataURL("image/png");
  }

  const disguiseUrls = $derived(
    Object.fromEntries(DISGUISES.map((d) => [d.id, disguiseStickerUrl(d.id)])) as Record<DisguiseId, string>,
  );
  const leatherBg = $derived(leatherTextureUrl(palette, affiliation));
  const inkPadUrl = $derived(paintDeskInkPad(palette, affiliation).toDataURL("image/png"));
  const stampHandleUrl = $derived(paintWoodenStampHandle(palette, affiliation, isSealed).toDataURL("image/png"));
  const sealedCount = $derived(SEATS.filter((s) => sealedSeats[s]).length);
</script>

<DeskSurface {palette}>
  <div
    class="forge-desk"
    bind:this={forgeDeskEl}
    {@attach feedback("PassportForge", () => ({
      milestone,
      activeSeat,
      disguise: activeAlias.disguise,
      occupation: activeOccupation.id,
      sealed: isSealed,
    }))}
  >
    <!-- LEFT: Open Grained-Leather Security-Paper Passport + Physical Wooden Rubber Stamp Prop on the Desk Below -->
    <div class="forge-left-column">
      <div class="leather-frame" style:background-image={`url(${leatherBg})`}>
        <PaperSheet {palette} stock="security" tilt={-0.35} seed={milestone.length * 13}>
          <div class="forge-page">
            <header class="forge-banner" data-affiliation={affiliation}>
              <div class="banner-left">
                <InspectSlip
                  {palette}
                  stamp="AFFILIATION"
                  headline={`${AFFILIATION_TOKENS[affiliation].label} Forgery`}
                >
                  <p class="slip-copy">
                    Forging {AFFILIATION_TOKENS[affiliation].label} cover credentials for {meta.stampDate}.
                  </p>
                {#snippet trigger()}
                    <span class="aff-trigger">
                      <InlineSymbol id={affiliation} size="1.25rem" />
                    </span>
                {/snippet}
                </InspectSlip>
                <span>{meta.boxLabel}</span>
              </div>
              <span class="seat-chip" style:--seat-col={`var(--seat-${activeSeat})`}>
                <i></i>{activeSeat}
              </span>
            </header>

            <div class="identity-top">
              <div class="photo-col">
                <div class="photo-well" bind:this={photoWellEl}>
                  <AgentPortrait
                    {palette}
                    seat={activeSeat}
                    {affiliation}
                    width={150}
                    height={186}
                    eyelets
                    drySeal
                  />
                </div>
                <span class="bureau-line">LANGLEY PASSPORT OFFICE · {meta.stampDate}</span>
              </div>

              <div class="particulars">
                <label class="typewriter-line">
                  <span class="micro-label">CODENAME / SURNAME</span>
                  <input
                    type="text"
                    autocomplete="off"
                    spellcheck="false"
                    value={activeAlias.surname}
                    oninput={(e) => updateSurname((e.currentTarget as HTMLInputElement).value)}
                    aria-label="Passport codename"
                  />
                </label>

                <div class="assigned-box">
                  <span class="micro-label">COVER OCCUPATION</span>
                  <strong>{activeOccupation.name}</strong>
                  <p><RulesCopy text={activeOccupation.text} /></p>
                </div>

                <div class="spec-row" data-blank={!specialization}>
                  <span class="micro-label">SPECIALIZATION</span>
                  {#if specialization}
                    <strong>{specialization.name}</strong>
                  {/if}
                </div>

                <!-- Dedicated unobstructed Authorization Seal bay inside the passport page -->
                <div class="stamp-bay">
                  <span class="micro-label">OFFICIAL AUTHORIZATION SEAL</span>
                  {#if pose.stampImpact > 0.02}
                    <div
                      class="auth-stamp"
                      data-affiliation={affiliation}
                      style:opacity={pose.stampImpact}
                      style:transform={`rotate(-7deg) scale(${1.42 - pose.stampImpact * 0.42})`}
                    >
                      <strong>AUTHORIZED</strong>
                      <span>{affiliation.toUpperCase()} · {meta.stampDate}</span>
                    </div>
                  {:else}
                    <span class="bay-hint">Unstamped</span>
                  {/if}
                </div>
              </div>
            </div>
          </div>
        </PaperSheet>
      </div>

      <!-- Stationary Brass Ink Pad + Independently Animated Turned-Wood Rubber Stamp on the Walnut Desk -->
      <div class="desk-stamp-prop">
        <img class="ink-pad-prop" src={inkPadUrl} alt="Stationary 1962 brass-cased ink pad" />
        <InspectSlip
          {palette}
          stock="manila"
          stamp="WOODEN STAMP"
          headline={isSealed ? "Lift Authorization Seal" : "Press Authorization Stamp"}
          placement="top"
        >
          <p class="slip-copy">
            Dip into the brass ink pad and slam the {meta.stampDate} authorization seal onto {activeAlias.surname}'s open spread.
          </p>
        {#snippet trigger()}
            <button
              type="button"
              class="stamp-handle"
              aria-pressed={isSealed}
              aria-label={isSealed ? "Lift authorization seal" : "Press wooden authorization stamp"}
              style:transform={`translate(${pose.stampX}px, ${pose.stampY}px) rotate(${pose.stampRot}deg)`}
              onclick={toggleSeal}
            >
              <img src={stampHandleUrl} alt="1962 turned-wood brass rubber stamp" />
            </button>
        {/snippet}
        </InspectSlip>
      </div>
    </div>

    <!-- RIGHT: Loose Physical Artifacts (Fanned Polaroids, Peelable Disguise Sheet, Tilted Cut-Paper Occupation Slips) -->
    <div class="artifacts-spread">
      <section class="polaroid-tray" aria-label="Agent seat polaroids">
        <span class="tray-kicker">
          {coordination === "solo" ? "SOLO MULTI-HAND · SELECT SEAT" : `4-SEAT TABLE · ${sealedCount}/4 SEALED`}
        </span>
        <div class="polaroid-fan">
          {#each SEATS as seat, idx (seat)}
            {@const alias = agentRoster[seat].aliases[affiliation]}
            <button
              type="button"
              class="polaroid"
              aria-pressed={seat === activeSeat}
              style:--seat-col={`var(--seat-${seat})`}
              style:--fan-rot={`${(idx - 1.5) * 2.1}deg`}
              onclick={() => (activeSeat = seat)}
            >
              <AgentPortrait {palette} {seat} {affiliation} width={92} height={106} />
              <span class="polaroid-name">{alias.surname}</span>
              {#if sealedSeats[seat]}
                <span class="mini-sealed">SEALED</span>
              {/if}
            </button>
          {/each}
        </div>
      </section>

      <!-- Peelable 1962 Disguise Sticker Sheet with InspectSlip era notes -->
      <PaperSheet {palette} stock="manila" tilt={0.7} seed={83}>
        <section class="sticker-sheet" aria-label="Peelable disguise sticker sheet">
          <div class="sheet-head">
            <span class="micro-label">DISGUISE STICKER SHEET · STANDARD ISSUE 1962</span>
          </div>
          <div class="disguise-grid">
            {#each DISGUISES as item (item.id)}
              <InspectSlip {palette} stock="manila" stamp="DISGUISE STICKER" headline={item.label} placement="top">
                <p class="slip-copy">{item.eraNote}</p>
              {#snippet trigger()}
                  <button
                    type="button"
                    class="disguise-sticker"
                    aria-pressed={activeAlias.disguise === item.id}
                    onclick={(e) => applyDisguise(item.id, e.currentTarget as HTMLElement)}
                  >
                    <img src={disguiseUrls[item.id]} alt="" />
                    <span>{item.label}</span>
                  </button>
              {/snippet}
              </InspectSlip>
            {/each}
          </div>
        </section>
      </PaperSheet>

      <!-- Loose slightly angled Cut-Paper Cover Occupation Slips on the desk -->
      <div class="occupation-pile" aria-label="Cover occupation slips">
        {#each tierOccupations as occ, idx (occ.id)}
          {@const selected = activeOccupation.id === occ.id}
          <button
            type="button"
            class="occ-loose-slip"
            aria-pressed={selected}
            style:--slip-rot={`${(idx % 2 === 0 ? -1 : 1) * (0.45 + idx * 0.2)}deg`}
            onclick={() => selectOccupation(occ.id)}
          >
            <PaperSheet {palette} stock={selected ? "security" : "manila-deep"} tilt={0} seed={120 + idx * 17}>
              <div class="occ-inner">
                <strong>{occ.name}</strong>
                <span><RulesCopy text={occ.text} /></span>
              </div>
            </PaperSheet>
          </button>
        {/each}
      </div>
    </div>

    {#if flyingDisguise && pose.stickerFlight > 0.04}
      {@const t = pose.stickerFlight}
      {@const fx = flightPath.endX + t * (flightPath.startX - flightPath.endX)}
      {@const fy = flightPath.endY + t * (flightPath.startY - flightPath.endY) - Math.sin(t * Math.PI) * 24}
      <img
        class="flying-sticker"
        src={disguiseUrls[flyingDisguise]}
        alt=""
        style:width={`${flightPath.width}px`}
        style:opacity={0.96}
        style:transform={`translate(${fx}px, ${fy}px) translate(-50%, -50%) scale(${1 + t * 0.18}) rotate(${t * 12}deg)`}
      />
    {/if}
  </div>
</DeskSurface>

<style>
  .forge-desk {
    position: relative;
    display: grid;
    grid-template-columns: 0.98fr 1.18fr;
    gap: 1.05rem;
    align-items: start;
  }

  .forge-left-column {
    display: grid;
    gap: 0.55rem;
    justify-items: center;
  }

  .leather-frame {
    width: 100%;
    padding: 0.42rem;
    border-radius: 6px;
    background-size: 200px 200px;
    box-shadow: var(--shadow-document);
  }

  .forge-page {
    position: relative;
    padding: 0.62rem 0.78rem 0.72rem;
    display: grid;
    gap: 0.55rem;
    color: var(--ink-paper);
  }

  .forge-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    padding: 0.34rem 0.58rem;
    background: var(--surface-passport-allied);
    color: var(--ink-passport-foil);
    border-bottom: 2px solid var(--ink-passport-foil);
    font-family: var(--font-display);
    font-size: 0.88rem;
    font-weight: 800;
    letter-spacing: 0.08em;
  }

  .forge-banner[data-affiliation="neutral"] {
    background: var(--surface-passport-neutral);
  }

  .forge-banner[data-affiliation="soviet"] {
    background: var(--surface-passport-soviet);
  }

  .banner-left {
    display: flex;
    align-items: center;
    gap: 0.42rem;
  }

  .aff-trigger {
    display: inline-grid;
    place-items: center;
    cursor: help;
  }

  .seat-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    padding: 0.08rem 0.42rem;
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
  }

  .seat-chip i {
    width: 0.58rem;
    height: 0.58rem;
    border-radius: 50%;
    background: var(--seat-col);
    border: 1px solid var(--ink-paper);
  }

  .identity-top {
    display: grid;
    grid-template-columns: 7.8rem minmax(0, 1fr);
    gap: 0.78rem;
    align-items: start;
  }

  .photo-col {
    display: grid;
    gap: 0.32rem;
  }

  .photo-well {
    position: relative;
    padding: 0.22rem;
    background: var(--surface-map-margin);
    border: 1.6px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    transform: rotate(-1.1deg);
  }

  .flying-sticker {
    position: absolute;
    left: 0;
    top: 0;
    z-index: var(--z-flight);
    pointer-events: none;
    box-shadow: var(--shadow-lifted);
  }

  .bureau-line {
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: 0.05em;
    color: var(--ink-paper-muted);
    text-align: center;
  }

  .particulars {
    display: grid;
    gap: 0.44rem;
  }

  .micro-label {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .typewriter-line {
    display: grid;
    gap: 0.1rem;
    border-bottom: 1.6px solid var(--ink-paper);
    padding-bottom: 0.1rem;
  }

  .typewriter-line input {
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 1.18rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    outline: none;
  }

  .typewriter-line:focus-within {
    border-bottom-color: var(--signal-espionage-deep);
  }

  .assigned-box {
    padding: 0.36rem 0.52rem;
    border: 1.4px dashed var(--ink-paper-muted);
    border-radius: 4px;
    background: color-mix(in srgb, var(--surface-map-margin) 48%, transparent);
    display: grid;
    gap: 0.12rem;
  }

  .assigned-box strong {
    font-family: var(--font-display);
    font-size: 0.92rem;
    font-weight: 800;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .assigned-box p {
    margin: 0;
    font-size: 0.74rem;
    line-height: 1.28;
    color: var(--ink-paper);
  }

  .spec-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    min-height: 1.85rem;
    padding: 0.26rem 0.5rem;
    border: 1.4px dashed var(--ink-paper-muted);
    border-radius: 4px;
  }

  .spec-row strong {
    font-family: var(--font-display);
    font-size: 0.88rem;
    text-transform: uppercase;
  }

  .stamp-bay {
    position: relative;
    height: 4.7rem;
    padding: 0.28rem 0.52rem;
    border: 1.4px dotted var(--border-paper);
    border-radius: 4px;
    display: grid;
    align-content: space-between;
    justify-items: start;
  }

  .bay-hint {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-style: italic;
    color: var(--ink-paper-muted);
  }

  .auth-stamp {
    justify-self: center;
    padding: 0.18rem 0.62rem;
    border: 3px solid var(--signal-espionage);
    color: var(--signal-espionage);
    background: transparent;
    mix-blend-mode: multiply;
    text-align: center;
    pointer-events: none;
    display: grid;
    gap: 0.03rem;
  }

  .auth-stamp[data-affiliation="allied"] {
    border-color: var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
  }

  .auth-stamp strong {
    font-family: var(--font-display);
    font-size: 1.18rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    line-height: 1;
  }

  .auth-stamp span {
    font-family: var(--font-typewriter);
    font-size: 0.6rem;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  /* Stationary brass ink pad beside the independently animated turned-wood rubber stamp */
  .desk-stamp-prop {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 1.15rem;
  }

  .ink-pad-prop {
    display: block;
    width: 6.4rem;
    height: auto;
    filter: drop-shadow(0 5px 10px color-mix(in srgb, var(--ink-paper) 65%, transparent));
  }

  .stamp-handle {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    z-index: var(--z-pick);
    filter: drop-shadow(0 6px 12px color-mix(in srgb, var(--ink-paper) 68%, transparent));
  }

  .stamp-handle:hover {
    filter: drop-shadow(0 8px 16px color-mix(in srgb, var(--signal-attention) 48%, var(--ink-paper)));
  }

  .stamp-handle img {
    display: block;
    width: 8.6rem;
    height: auto;
  }

  .artifacts-spread {
    display: grid;
    gap: 0.5rem;
  }

  .polaroid-tray {
    display: grid;
    gap: 0.22rem;
  }

  .tray-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--surface-manila);
  }

  .polaroid-fan {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.45rem;
  }

  .polaroid {
    position: relative;
    padding: 0.18rem 0.18rem 0.26rem;
    border: 2px solid var(--ink-paper);
    border-bottom: 4px solid var(--seat-col);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    gap: 0.12rem;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transform: rotate(var(--fan-rot));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .polaroid:hover {
    transform: rotate(0deg) translateY(-2px);
  }

  .polaroid[aria-pressed="true"] {
    transform: rotate(0deg) translateY(-3px);
    outline: 2.5px solid var(--signal-attention);
    box-shadow: var(--shadow-lifted);
  }

  .polaroid-name {
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-align: center;
  }

  .mini-sealed {
    position: absolute;
    right: 0.2rem;
    top: 0.2rem;
    padding: 0.05rem 0.24rem;
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.54rem;
    font-weight: 700;
    transform: rotate(-8deg);
  }

  .sticker-sheet {
    padding: 0.45rem 0.65rem;
    display: grid;
    gap: 0.3rem;
    color: var(--ink-paper);
  }

  .sheet-head {
    border-bottom: 1px dashed var(--border-paper);
    padding-bottom: 0.2rem;
  }

  .disguise-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 0.28rem;
  }

  .disguise-grid :global(.inspect-anchor) {
    width: 100%;
  }

  .disguise-sticker {
    width: 100%;
    padding: 0.16rem;
    border: 1.4px dashed var(--ink-paper-muted);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    gap: 0.12rem;
    justify-items: center;
    cursor: pointer;
  }

  .disguise-sticker:hover {
    border-style: solid;
    border-color: var(--ink-paper);
  }

  .disguise-sticker[aria-pressed="true"] {
    border-style: solid;
    border-color: var(--signal-espionage-deep);
    background: var(--signal-attention);
  }

  .disguise-sticker img {
    display: block;
    width: 100%;
    height: auto;
  }

  .disguise-sticker span {
    font-family: var(--font-display);
    font-size: 0.68rem;
    font-weight: 800;
    text-align: center;
    line-height: 1.02;
  }

  /* Loose cut-paper Cover Occupation slips resting organically on the walnut desk */
  .occupation-pile {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.42rem 0.55rem;
  }

  .occ-loose-slip {
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
    transform: rotate(var(--slip-rot));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .occ-loose-slip:hover {
    transform: rotate(0deg) translateY(-2px);
  }

  .occ-loose-slip[aria-pressed="true"] {
    transform: rotate(0deg);
    outline: 2px solid var(--signal-attention);
  }

  .occ-inner {
    padding: 0.36rem 0.5rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.12rem;
  }

  .occ-inner strong {
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .occ-inner span {
    font-size: 0.69rem;
    line-height: 1.24;
    color: var(--ink-paper-muted);
  }

  .slip-copy {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.35;
  }
</style>
