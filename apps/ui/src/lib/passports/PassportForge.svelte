<script lang="ts">
  import { pack, type Affiliation, type OccupationId, type PassportColor } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import {
    ACCESSORY_OPTIONS,
    BASE_OPERATIVES,
    BUILDER_CATEGORIES,
    EYEWEAR_OPTIONS,
    FACIAL_HAIR_OPTIONS,
    HAT_OPTIONS,
    WARDROBE_OPTIONS,
    isUnlockedForStage,
    type AccessoryId,
    type AgentAppearance,
    type BaseOperativeId,
    type BuilderCategory,
    type BuilderOption,
    type EyewearId,
    type FacialHairId,
    type HatId,
    type WardrobeId,
  } from "#lib/agents/builderCatalog.ts";
  import { agentRoster, updateSeatAlias } from "#lib/agents/identity.svelte.ts";
  import { AFFILIATION_TOKENS } from "#lib/design/tokens.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import { leatherTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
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
      boxLabel: "ALLIED PASSPORT FORGE",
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
  let activeCategory = $state<BuilderCategory>("hat");
  let flyingImgSrc = $state<string | null>(null);
  let flightPath = $state<{ startX: number; startY: number; endX: number; endY: number; width: number }>({
    startX: 360,
    startY: 220,
    endX: 110,
    endY: 180,
    width: 82,
  });
  let forgeDeskEl = $state<HTMLElement | null>(null);
  let photoWellEl = $state<HTMLElement | null>(null);
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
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

  const activeIdentity = $derived(agentRoster[activeSeat]);
  const activeAlias = $derived(activeIdentity.aliases[affiliation]);
  const activeAppearance = $derived(activeAlias.appearance);
  const activeOccupation = $derived(pack.occupationById[activeAlias.occupationId] ?? tierOccupations[0]!);
  const isSealed = $derived(sealedSeats[activeSeat]);

  const stage = new Stage();
  stage.add("forge", { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, stickerFlight: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(() => {
    detachRaf();
    if (pendingTimer) clearTimeout(pendingTimer);
  });

  // Snap authorization stamp impression cleanly when switching seats or milestones (animated slam fires only on toggleSeal).
  $effect(() => {
    void activeSeat;
    void milestone;
    const sealed = untrack(() => isSealed);
    const forge = stage.poses.forge;
    if (forge) {
      forge.stampImpact = sealed ? 1 : 0;
      forge.stampX = 0;
      forge.stampY = 0;
      forge.stampRot = 0;
    }
  });

  const pose = $derived(
    stage.poses.forge ?? { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, stickerFlight: 0 },
  );

  const categoryOptions = $derived.by((): readonly BuilderOption[] => {
    switch (activeCategory) {
      case "base":
        return BASE_OPERATIVES;
      case "wardrobe":
        return WARDROBE_OPTIONS;
      case "hat":
        return HAT_OPTIONS;
      case "eyewear":
        return EYEWEAR_OPTIONS;
      case "facialHair":
        return FACIAL_HAIR_OPTIONS;
      case "accessory":
        return ACCESSORY_OPTIONS;
    }
  });

  function currentCategoryValue(cat: BuilderCategory): string {
    switch (cat) {
      case "base":
        return activeAppearance.baseId;
      case "wardrobe":
        return activeAppearance.wardrobe;
      case "hat":
        return activeAppearance.hat;
      case "eyewear":
        return activeAppearance.eyewear;
      case "facialHair":
        return activeAppearance.facialHair;
      case "accessory":
        return activeAppearance.accessory;
    }
  }

  function buildPatch(cat: BuilderCategory, id: string): Partial<AgentAppearance> {
    switch (cat) {
      case "base":
        return { baseId: id as BaseOperativeId };
      case "wardrobe":
        return { wardrobe: id as WardrobeId };
      case "hat":
        return { hat: id as HatId };
      case "eyewear":
        return { eyewear: id as EyewearId };
      case "facialHair":
        return { facialHair: id as FacialHairId };
      case "accessory":
        return { accessory: id as AccessoryId };
    }
  }

  function applyLayer(option: BuilderOption, sourceEl?: HTMLElement | null) {
    if (!isUnlockedForStage(option.unlockStage, affiliation)) return;
    const prevId = currentCategoryValue(activeCategory);
    const prevOption = categoryOptions.find((o) => o.id === prevId);
    const patch = buildPatch(activeCategory, option.id);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    const reduced = typeof window !== "undefined" && prefersReducedMotion();
    const isRemoving = !option.src && Boolean(prevOption?.src);
    const animSrc = option.src ?? (isRemoving ? prevOption?.src : undefined);
    if (!animSrc || reduced) {
      flyingImgSrc = null;
      updateSeatAlias(activeSeat, affiliation, { appearance: patch });
      return;
    }
    if (forgeDeskEl && sourceEl && photoWellEl) {
      const desk = forgeDeskEl.getBoundingClientRect();
      const src = sourceEl.getBoundingClientRect();
      const dst = photoWellEl.getBoundingClientRect();
      const tileX = src.left + src.width / 2 - desk.left;
      const tileY = src.top + src.height / 2 - desk.top;
      const wellX = dst.left + dst.width / 2 - desk.left;
      const wellY = dst.top + dst.height * 0.45 - desk.top;
      flightPath = {
        startX: isRemoving ? wellX : tileX,
        startY: isRemoving ? wellY : tileY,
        endX: isRemoving ? tileX : wellX,
        endY: isRemoving ? tileY : wellY,
        width: Math.round(dst.width * 0.65),
      };
    }
    if (stage.poses.forge) stage.poses.forge.stickerFlight = 1;
    flyingImgSrc = animSrc;
    const seatSnapshot = activeSeat;
    const affSnapshot = affiliation;
    if (isRemoving) {
      updateSeatAlias(seatSnapshot, affSnapshot, { appearance: patch });
    }
    stage.play({
      name: isRemoving
        ? `Peel ${prevOption?.label ?? "layer"} off ${seatSnapshot} passport portrait`
        : `Apply ${option.label} onto ${seatSnapshot} passport portrait`,
      steps: [{ move: "forge", to: { stickerFlight: 0 }, ms: 230, ease: "glide" }],
    });
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      if (!isRemoving) updateSeatAlias(seatSnapshot, affSnapshot, { appearance: patch });
      flyingImgSrc = null;
    }, 215);
  }

  function shuffleDisguise() {
    const pick = <T extends BuilderOption>(list: readonly T[]): T["id"] => {
      const pool = list.filter((o) => isUnlockedForStage(o.unlockStage, affiliation));
      return pool[Math.floor(Math.random() * pool.length)]!.id;
    };
    updateSeatAlias(activeSeat, affiliation, {
      appearance: {
        baseId: pick(BASE_OPERATIVES) as BaseOperativeId,
        wardrobe: pick(WARDROBE_OPTIONS.filter((w) => w.id !== "none")) as WardrobeId,
        hat: pick(HAT_OPTIONS) as HatId,
        eyewear: pick(EYEWEAR_OPTIONS) as EyewearId,
        facialHair: pick(FACIAL_HAIR_OPTIONS) as FacialHairId,
        accessory: pick(ACCESSORY_OPTIONS) as AccessoryId,
      },
    });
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
    if (next) {
      if (stage.poses.forge) stage.poses.forge.stampImpact = 0;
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
        steps: [{ move: "forge", to: { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0 }, ms: 150, ease: "settle" }],
      });
    }
  }

  const stageTag = (s: Affiliation) => (s === "soviet" ? "AUG" : s === "neutral" ? "APR" : null);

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
      activeCategory,
      appearance: activeAppearance,
      occupation: activeOccupation.id,
      sealed: isSealed,
    }))}
  >
    <!-- LEFT: Fixed-proportion Open Grained-Leather Security-Paper Passport + Wooden Rubber Stamp -->
    <div class="forge-left-column">
      <div class="leather-frame" style:background-image={`url(${leatherBg})`}>
        <PaperSheet {palette} stock="security" tilt={-0.3} seed={milestone.length * 13}>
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
                      <InlineSymbol id={affiliation} size="1.3rem" />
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
                    width={136}
                    height={172}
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
                  {:else}
                    <span class="blank-hint">Empty in Jan</span>
                  {/if}
                </div>

                <div class="stamp-bay">
                  <span class="micro-label">OFFICIAL AUTHORIZATION SEAL</span>
                  {#if pose.stampImpact > 0.02}
                    <div
                      class="auth-stamp"
                      data-affiliation={affiliation}
                      style:opacity={pose.stampImpact}
                      style:transform={`rotate(-5deg) scale(${1.35 - pose.stampImpact * 0.35})`}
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
            {#if isSealed}
              Lift the authorization seal to revise {activeAlias.surname}'s disguise or cover occupation before locking in.
            {:else}
              Dip into the brass ink pad and slam the {meta.stampDate} authorization seal onto {activeAlias.surname}'s open spread.
            {/if}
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

    <!-- RIGHT: Operative Polaroid Strip + 6-Category Modular Wardrobe/Disguise Kit + Occupation Slips -->
    <div class="artifacts-spread">
      <section class="polaroid-tray" aria-label="Agent seat polaroids">
        <div class="tray-head">
          <span class="tray-kicker">
            {coordination === "solo" ? "SOLO MULTI-HAND · SELECT SEAT" : `4-SEAT TABLE · ${sealedCount}/4 SEALED`}
          </span>
          <button type="button" class="shuffle-btn" onclick={shuffleDisguise}>Shuffle Cover</button>
        </div>
        <div class="polaroid-fan">
          {#each SEATS as seat, idx (seat)}
            {@const alias = agentRoster[seat].aliases[affiliation]}
            <button
              type="button"
              class="polaroid"
              aria-pressed={seat === activeSeat}
              style:--seat-col={`var(--seat-${seat})`}
              style:--fan-rot={`${(idx - 1.5) * 1.8}deg`}
              onclick={() => (activeSeat = seat)}
            >
              <AgentPortrait {palette} {seat} {affiliation} width={36} height={44} />
              <div class="polaroid-meta">
                <span class="polaroid-name">{alias.surname}</span>
                {#if sealedSeats[seat]}
                  <span class="mini-sealed">SEALED</span>
                {/if}
              </div>
            </button>
          {/each}
        </div>
      </section>

      <!-- Modular 1962 Gouache Wardrobe & Disguise Dossier Kit -->
      <PaperSheet {palette} stock="manila" tilt={0.45} seed={83}>
        <section class="wardrobe-kit" aria-label="Modular character disguise kit">
          <div class="category-bar" role="tablist" aria-label="Disguise categories">
            {#each BUILDER_CATEGORIES as cat (cat.id)}
              <button
                type="button"
                role="tab"
                class="cat-tab"
                aria-selected={activeCategory === cat.id}
                onclick={() => (activeCategory = cat.id)}
              >
                <TracedIcon id={cat.icon} size="1.05rem" />
                <span>{cat.label}</span>
              </button>
            {/each}
          </div>

          <div class="option-grid">
            {#each categoryOptions as option (option.id)}
              {@const unlocked = isUnlockedForStage(option.unlockStage, affiliation)}
              {@const selected = currentCategoryValue(activeCategory) === option.id}
              {@const eraTag = stageTag(option.unlockStage)}
              <InspectSlip
                {palette}
                stock="manila"
                stamp={unlocked ? option.unlockStage.toUpperCase() : `UNLOCKS ${eraTag ?? ""}`}
                headline={option.label}
                placement="top"
              >
                <p class="slip-copy">
                  {unlocked
                    ? option.eraNote
                    : `Unlocks in ${option.unlockStage === "soviet" ? "August (Box 0002)" : "April (Box 0007)"}: ${option.eraNote}`}
                </p>
                {#snippet trigger()}
                  <button
                    type="button"
                    class="layer-tile"
                    class:locked={!unlocked}
                    aria-pressed={selected}
                    disabled={!unlocked}
                    onclick={(e) => applyLayer(option, e.currentTarget as HTMLElement)}
                  >
                    <div class="tile-art">
                      {#if option.src}
                        <img src={option.src} alt="" class:base-thumb={activeCategory === "base"} />
                      {:else}
                        <span class="none-mark" aria-hidden="true">∅</span>
                      {/if}
                      {#if eraTag}
                        <span class="era-pill" class:locked-pill={!unlocked}>{eraTag}</span>
                      {/if}
                    </div>
                    <span class="tile-label">{option.label}</span>
                  </button>
                {/snippet}
              </InspectSlip>
            {/each}
          </div>
        </section>
      </PaperSheet>

      <!-- Cover Occupation Cut-Paper Slips -->
      <div class="occupation-pile" aria-label="Cover occupation slips">
        {#each tierOccupations as occ, idx (occ.id)}
          {@const selected = activeOccupation.id === occ.id}
          <button
            type="button"
            class="occ-loose-slip"
            aria-pressed={selected}
            style:--slip-rot={`${(idx % 2 === 0 ? -1 : 1) * (0.4 + idx * 0.15)}deg`}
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

    {#if flyingImgSrc && pose.stickerFlight > 0.04}
      {@const t = pose.stickerFlight}
      {@const fx = flightPath.endX + t * (flightPath.startX - flightPath.endX)}
      {@const fy = flightPath.endY + t * (flightPath.startY - flightPath.endY) - Math.sin(t * Math.PI) * 24}
      <img
        class="flying-sticker"
        src={flyingImgSrc}
        alt=""
        style:width={`${flightPath.width}px`}
        style:opacity={0.96}
        style:transform={`translate(${fx}px, ${fy}px) translate(-50%, -50%) scale(${1 + t * 0.18}) rotate(${t * 10}deg)`}
      />
    {/if}
  </div>
</DeskSurface>

<style>
  .forge-desk {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 28.5rem) minmax(0, 1fr);
    gap: 0.9rem;
    align-items: start;
    max-width: 72rem;
    margin-inline: auto;
  }

  .forge-left-column {
    display: grid;
    gap: 0.42rem;
    justify-items: center;
    width: 100%;
    max-width: 28.5rem;
  }

  .leather-frame {
    width: 100%;
    padding: 0.34rem;
    border-radius: 6px;
    background-size: 200px 200px;
    box-shadow: var(--shadow-document);
  }

  .forge-page {
    position: relative;
    padding: 0.5rem 0.68rem 0.58rem;
    display: grid;
    gap: 0.44rem;
    color: var(--ink-paper);
  }

  .forge-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0.65rem;
    background: var(--surface-passport-allied);
    color: var(--ink-passport-foil);
    border-bottom: 2px solid var(--ink-passport-foil);
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
    letter-spacing: 0.07em;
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
    gap: 0.45rem;
  }

  .aff-trigger {
    display: inline-grid;
    place-items: center;
    cursor: help;
  }

  .seat-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.14rem 0.5rem;
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    text-transform: uppercase;
  }

  .seat-chip i {
    width: 0.62rem;
    height: 0.62rem;
    border-radius: 50%;
    background: var(--seat-col);
    border: 1px solid var(--ink-paper);
  }

  .identity-top {
    display: grid;
    grid-template-columns: 8.6rem minmax(0, 1fr);
    gap: 0.68rem;
    align-items: start;
  }

  .photo-col {
    display: grid;
    gap: 0.34rem;
  }

  .photo-well {
    position: relative;
    padding: 0.24rem;
    background: var(--surface-map-margin);
    border: 1.6px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    transform: rotate(-1deg);
  }

  .flying-sticker {
    position: absolute;
    left: 0;
    top: 0;
    z-index: var(--z-flight);
    pointer-events: none;
    filter: drop-shadow(0 8px 14px color-mix(in srgb, var(--ink-paper) 45%, transparent));
  }

  .bureau-line {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: 0.04em;
    color: var(--ink-paper-muted);
    text-align: center;
  }

  .particulars {
    display: grid;
    gap: 0.36rem;
  }

  .micro-label {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.07em;
    color: var(--ink-paper-muted);
  }

  .typewriter-line {
    display: grid;
    gap: 0.14rem;
    border-bottom: 1.6px solid var(--ink-paper);
    padding-bottom: 0.14rem;
  }

  .typewriter-line input {
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 1.28rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    outline: none;
  }

  .typewriter-line:focus-within {
    border-bottom-color: var(--signal-espionage-deep);
  }

  .assigned-box {
    padding: 0.3rem 0.48rem;
    border: 1.4px dashed var(--ink-paper-muted);
    border-radius: 4px;
    background: color-mix(in srgb, var(--surface-map-margin) 52%, transparent);
    display: grid;
    gap: 0.1rem;
  }

  .assigned-box strong {
    font-family: var(--font-display);
    font-size: 0.94rem;
    font-weight: 800;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .assigned-box p {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.24;
    color: var(--ink-paper);
  }

  .spec-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    min-height: 1.7rem;
    padding: 0.2rem 0.46rem;
    border: 1.4px dashed var(--ink-paper-muted);
    border-radius: 4px;
  }

  .spec-row strong {
    font-family: var(--font-display);
    font-size: 0.9rem;
    text-transform: uppercase;
  }

  .blank-hint {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-style: italic;
    color: var(--ink-paper-muted);
  }

  .stamp-bay {
    position: relative;
    height: 4.3rem;
    padding: 0.2rem 0.44rem;
    border: 1.4px dotted var(--border-paper);
    border-radius: 4px;
    display: grid;
    grid-template-rows: auto 1fr;
    align-items: center;
    justify-items: start;
  }

  .bay-hint {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-style: italic;
    color: var(--ink-paper-muted);
  }

  .auth-stamp {
    justify-self: center;
    padding: 0.14rem 0.52rem;
    border: 2.5px solid var(--signal-espionage);
    color: var(--signal-espionage);
    background: transparent;
    mix-blend-mode: multiply;
    text-align: center;
    pointer-events: none;
    display: grid;
    gap: 0.02rem;
  }

  .auth-stamp[data-affiliation="allied"] {
    border-color: var(--surface-blueprint-deep);
    color: var(--surface-blueprint-deep);
  }

  .auth-stamp strong {
    font-family: var(--font-display);
    font-size: 1.02rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    line-height: 1;
  }

  .auth-stamp span {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    line-height: 1.1;
  }

  .desk-stamp-prop {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 0.9rem;
  }

  .ink-pad-prop {
    display: block;
    width: 5.5rem;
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
    width: 8.8rem;
    height: auto;
  }

  .artifacts-spread {
    display: grid;
    gap: 0.34rem;
    min-width: 0;
  }

  .polaroid-tray {
    display: grid;
    gap: 0.16rem;
  }

  .tray-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .tray-kicker {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.07em;
    color: var(--surface-manila);
  }

  .shuffle-btn {
    padding: 0.16rem 0.56rem;
    border: 1.5px solid var(--ink-paper);
    border-bottom: 3px solid var(--ink-passport-foil);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
  }

  .shuffle-btn:hover {
    background: var(--signal-attention);
  }

  .polaroid-fan {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.34rem;
  }

  .polaroid {
    position: relative;
    padding: 0.14rem 0.18rem 0.16rem 0.14rem;
    border: 2px solid var(--ink-paper);
    border-bottom: 4px solid var(--seat-col);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    grid-template-columns: 2.25rem minmax(0, 1fr);
    align-items: center;
    gap: 0.24rem;
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transform: rotate(var(--fan-rot));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .polaroid-meta {
    display: grid;
    justify-items: start;
    gap: 0.16rem;
    min-width: 0;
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
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.01em;
    line-height: 1.05;
  }

  .mini-sealed {
    display: inline-block;
    padding: 0.06rem 0.28rem;
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: 0.05em;
  }

  /* 6-Category Modular Wardrobe & Disguise Kit */
  .wardrobe-kit {
    padding: 0.32rem 0.48rem 0.36rem;
    display: grid;
    gap: 0.28rem;
    color: var(--ink-paper);
  }

  .category-bar {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.24rem;
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: 0.24rem;
  }

  .cat-tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.08rem;
    min-width: 0;
    padding: 0.18rem 0.12rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    line-height: 1.04;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .cat-tab:hover {
    border-color: var(--ink-paper);
  }

  .cat-tab[aria-selected="true"] {
    background: var(--ink-paper);
    border-color: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .option-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.32rem;
  }

  .option-grid :global(.inspect-anchor) {
    width: 100%;
    min-width: 0;
  }

  .layer-tile {
    width: 100%;
    min-width: 0;
    padding: 0.2rem 0.14rem 0.24rem;
    border: 1.6px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    display: grid;
    justify-items: center;
    gap: 0.16rem;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .layer-tile:hover:not(:disabled) {
    transform: translateY(-2px);
    border-color: var(--ink-paper);
  }

  .layer-tile[aria-pressed="true"] {
    border-color: var(--signal-espionage-deep);
    outline: 2px solid var(--signal-attention);
    background: var(--surface-security-paper);
  }

  .layer-tile.locked {
    opacity: 0.5;
    cursor: not-allowed;
    filter: grayscale(0.75);
  }

  .tile-art {
    position: relative;
    width: 100%;
    height: 3.35rem;
    padding: 0.24rem 0.24rem 0.14rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--surface-manila) 45%, transparent);
    border: 1px dashed color-mix(in srgb, var(--border-paper) 65%, transparent);
    overflow: hidden;
  }

  .tile-art img {
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    object-fit: contain;
    display: block;
  }

  .tile-art img.base-thumb {
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    object-fit: contain;
  }

  .none-mark {
    font-family: var(--font-display);
    font-size: 1.3rem;
    color: var(--ink-paper-muted);
  }

  .era-pill {
    position: absolute;
    top: 2px;
    right: 2px;
    padding: 0.06rem 0.26rem;
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.05;
  }

  .era-pill.locked-pill {
    background: var(--ink-paper);
  }

  .tile-label {
    font-family: var(--font-display);
    font-size: 0.74rem;
    font-weight: 800;
    line-height: 1.06;
    text-align: center;
    letter-spacing: 0.01em;
    text-transform: uppercase;
    max-width: 100%;
    overflow-wrap: break-word;
  }

  /* Cover Occupation Slips */
  .occupation-pile {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.28rem;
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

  .occ-loose-slip:hover,
  .occ-loose-slip[aria-pressed="true"] {
    transform: rotate(0deg) translateY(-2px);
  }

  .occ-loose-slip[aria-pressed="true"] :global(.paper-sheet) {
    outline: 2.5px solid var(--signal-attention);
  }

  .occ-inner {
    padding: 0.24rem 0.42rem;
    display: grid;
    gap: 0.04rem;
    color: var(--ink-paper);
  }

  .occ-inner strong {
    font-family: var(--font-display);
    font-size: 0.82rem;
    font-weight: 800;
    line-height: 1.08;
    letter-spacing: 0.03em;
    text-transform: uppercase;
  }

  .occ-inner span {
    font-size: 0.8125rem;
    line-height: 1.22;
    color: var(--ink-paper-muted);
  }

  .slip-copy {
    margin: 0;
  }
</style>
