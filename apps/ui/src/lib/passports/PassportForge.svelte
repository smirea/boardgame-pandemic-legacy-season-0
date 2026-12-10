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
  import {
    leatherTextureUrl,
    passportPageTextureUrl,
    valiseFeltTextureUrl,
  } from "#lib/surfaces/materials.ts";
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
      headerLabel: string;
      specializationId: "transport-crew" | "deep-cover" | null;
    }
  > = {
    "january-allied": {
      affiliation: "allied",
      stampDate: "JAN 1962",
      headerLabel: "ALLIED ALIAS",
      specializationId: null,
    },
    "april-neutral": {
      affiliation: "neutral",
      stampDate: "APR 1962",
      headerLabel: "NEUTRAL ALIAS",
      specializationId: "transport-crew",
    },
    "august-soviet": {
      affiliation: "soviet",
      stampDate: "AUG 1962",
      headerLabel: "SOVIET ALIAS",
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
  let hoveredPreview = $state<{ category: BuilderCategory; id: string } | null>(null);
  let flyingImgSrc = $state<string | null>(null);
  let flightPath = $state<{ startX: number; startY: number; endX: number; endY: number; width: number }>({
    startX: 420,
    startY: 200,
    endX: 180,
    endY: 180,
    width: 112,
  });
  let forgeDeskEl = $state<HTMLElement | null>(null);
  let photoWellEl = $state<HTMLElement | null>(null);
  let sealTargetEl = $state<HTMLElement | null>(null);
  let stampHandleEl = $state<HTMLElement | null>(null);
  let inkPadEl = $state<HTMLElement | null>(null);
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
  const sealedCount = $derived(SEATS.filter((s) => sealedSeats[s]).length);

  // Live hover-to-try-on compositing directly on the hero passport portrait
  const displayAppearance = $derived.by((): AgentAppearance => {
    if (!hoveredPreview) return activeAppearance;
    return { ...activeAppearance, ...buildPatch(hoveredPreview.category, hoveredPreview.id) };
  });

  const stage = new Stage();
  stage.add("forge", { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, stickerFlight: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(() => {
    detachRaf();
    if (pendingTimer) clearTimeout(pendingTimer);
  });

  // Snap authorization stamp cleanly on seat/milestone switch (animated ink-dip + slam runs on toggleSeal)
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

  // Omit the sterile "None" placeholder tile; clicking an already-worn prop peels it back into its felt recess.
  const trayOptions = $derived(
    activeCategory === "base" ? categoryOptions : categoryOptions.filter((o) => o.id !== "none"),
  );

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

  function hasEquipped(cat: BuilderCategory): boolean {
    if (cat === "base") return true;
    return currentCategoryValue(cat) !== "none";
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

  function toggleLayer(option: BuilderOption, sourceEl?: HTMLElement | null) {
    if (!isUnlockedForStage(option.unlockStage, affiliation)) return;
    hoveredPreview = null;
    const prevId = currentCategoryValue(activeCategory);
    const isRemoving = activeCategory !== "base" && prevId === option.id;
    const nextId = isRemoving ? "none" : option.id;
    if (nextId === prevId) return;

    const patch = buildPatch(activeCategory, nextId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    const reduced = typeof window !== "undefined" && prefersReducedMotion();
    const animSrc = option.src;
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
      const wellY = dst.top + dst.height * 0.44 - desk.top;
      flightPath = {
        startX: isRemoving ? wellX : tileX,
        startY: isRemoving ? wellY : tileY,
        endX: isRemoving ? tileX : wellX,
        endY: isRemoving ? tileY : wellY,
        width: Math.round(dst.width * 0.62),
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
        ? `Return ${option.label} to felt valise`
        : `Place ${option.label} onto ${seatSnapshot} portrait`,
      steps: [{ move: "forge", to: { stickerFlight: 0 }, ms: 220, ease: "glide" }],
    });
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      if (!isRemoving) updateSeatAlias(seatSnapshot, affSnapshot, { appearance: patch });
      flyingImgSrc = null;
    }, 205);
  }

  function shuffleDisguise() {
    hoveredPreview = null;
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
      let padDx = -88;
      let padDy = -6;
      let targetDx = -240;
      let targetDy = -220;
      if (stampHandleEl && inkPadEl && sealTargetEl) {
        const handleRect = stampHandleEl.getBoundingClientRect();
        const padRect = inkPadEl.getBoundingClientRect();
        const sealRect = sealTargetEl.getBoundingClientRect();
        const hx = handleRect.left + handleRect.width / 2;
        const hy = handleRect.top + handleRect.height / 2;
        padDx = Math.round(padRect.left + padRect.width / 2 - hx);
        padDy = Math.round(padRect.top + padRect.height / 2 - hy - 14);
        targetDx = Math.round(sealRect.left + sealRect.width / 2 - hx);
        targetDy = Math.round(sealRect.top + sealRect.height / 2 - hy - 14);
      }

      if (stage.poses.forge) stage.poses.forge.stampImpact = 0;
      stage.play({
        name: `Ink and slam ${affiliation} wooden authorization stamp`,
        steps: [
          { move: "forge", to: { stampX: padDx, stampY: padDy, stampRot: -7 }, ms: 95, ease: "snap" },
          { move: "forge", to: { stampX: targetDx, stampY: targetDy - 18, stampRot: -5 }, ms: 135, ease: "toss" },
          { move: "forge", to: { stampX: targetDx, stampY: targetDy, stampRot: -7, stampImpact: 1 }, ms: 70, ease: "drop" },
          { move: "forge", to: { stampX: 0, stampY: 0, stampRot: 0, stampImpact: 1 }, ms: 190, ease: "settle" },
        ],
      });
    } else {
      stage.play({
        name: "Lift authorization seal",
        steps: [{ move: "forge", to: { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0 }, ms: 150, ease: "settle" }],
      });
    }
  }

  const unlockSealLabel = (stageAff: Affiliation) =>
    stageAff === "soviet" ? "AUG 62" : stageAff === "neutral" ? "APR 62" : null;

  const leatherBg = $derived(leatherTextureUrl(palette, affiliation));
  const pageBg = $derived(passportPageTextureUrl(palette, affiliation, milestone.length * 13 + activeSeat.length * 5));
  const feltBg = $derived(valiseFeltTextureUrl(palette));
  const inkPadUrl = $derived(paintDeskInkPad(palette, affiliation).toDataURL("image/png"));
  const stampHandleUrl = $derived(paintWoodenStampHandle(palette, affiliation, isSealed).toDataURL("image/png"));
</script>

<DeskSurface {palette} padded={false}>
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
    <!-- LEFT RAIL: Loose glossy 1962 darkroom contact prints for the 4 seats -->
    <aside
      class="seat-rail"
      aria-label="Operative seat prints"
      {@attach feedback("ForgeSeatRail", () => ({ activeSeat, coordination, sealedCount }))}
    >
      {#each SEATS as seat, idx (seat)}
        {@const alias = agentRoster[seat].aliases[affiliation]}
        {@const seatSealed = sealedSeats[seat]}
        <button
          type="button"
          class="seat-print"
          aria-pressed={seat === activeSeat}
          aria-label={`${seat} seat: ${alias.surname}${seatSealed ? " (sealed)" : ""}`}
          style:--seat-col={`var(--seat-${seat})`}
          style:--print-rot={`${(idx % 2 === 0 ? -1 : 1) * (1.2 + idx * 0.35)}deg`}
          onclick={() => {
            hoveredPreview = null;
            activeSeat = seat;
          }}
        >
          <span class="seat-tape" aria-hidden="true"></span>
          <div class="print-photo">
            <AgentPortrait {palette} {seat} {affiliation} width={64} height={78} />
          </div>
          <span class="print-caption">{alias.surname}</span>
          {#if seatSealed}
            <span class="print-check" aria-hidden="true">✓</span>
          {/if}
        </button>
      {/each}
    </aside>

    <!-- CENTER HERO: Open Grained-Leather Diplomatic Passport Page with Oversized Watermark-Free Portrait -->
    <div
      class="passport-hero"
      {@attach feedback("ForgeIdentityPage", () => ({
        seat: activeSeat,
        affiliation,
        surname: activeAlias.surname,
        sealed: isSealed,
      }))}
    >
      <div class="leather-frame" style:background-image={`url(${leatherBg})`}>
        <div class="page-stack">
          <div class="passport-leaf" style:background-image={`url(${pageBg})`}>
            <!-- Full-bleed Diplomatic Header Band matching 02-renderer-passport-open -->
            <header
              class="diplomatic-band"
              data-affiliation={affiliation}
              {@attach feedback("ForgeHeader", () => ({
                affiliation,
                serial: activeAlias.serial,
                seat: activeSeat,
              }))}
            >
              <span
                class="seat-wedge"
                style:--seat-col={`var(--seat-${activeSeat})`}
                aria-hidden="true"
              ></span>
              <div class="band-title">
                <InlineSymbol id={affiliation} size="1.35rem" />
                <strong>{meta.headerLabel}</strong>
              </div>
              <span class="band-serial">{activeAlias.serial}</span>
            </header>

            <div class="leaf-body">
              <!-- Upper hero: Oversized clean portrait + printed marks & open stamp landing margin -->
              <div class="hero-top">
                <div
                  class="hero-photo-mount"
                  bind:this={photoWellEl}
                  data-previewing={Boolean(hoveredPreview)}
                  {@attach feedback("ForgePhotoWell", () => ({
                    seat: activeSeat,
                    previewing: Boolean(hoveredPreview),
                  }))}
                >
                  <span class="corner tl" aria-hidden="true"></span>
                  <span class="corner tr" aria-hidden="true"></span>
                  <span class="corner bl" aria-hidden="true"></span>
                  <span class="corner br" aria-hidden="true"></span>
                  <div class="hero-portrait-clip">
                    <AgentPortrait
                      {palette}
                      seat={activeSeat}
                      {affiliation}
                      appearance={displayAppearance}
                      width={220}
                      height={276}
                    />
                  </div>
                </div>

                <div class="hero-margin">
                  <div
                    class="printed-marks"
                    {@attach feedback("ForgePrintedMarks", () => ({ seat: activeSeat, affiliation }))}
                  >
                    <InspectSlip
                      {palette}
                      compact
                      stamp={`${activeSeat.toUpperCase()} SEAT`}
                      headline={`${activeSeat[0]!.toUpperCase()}${activeSeat.slice(1)} Operative`}
                    >
                      <p class="slip-copy">Matches the {activeSeat} standee on the board.</p>
                      {#snippet trigger()}
                        <span class="seat-pawn-mark" style:--seat-col={`var(--seat-${activeSeat})`}>
                          <svg viewBox="0 0 36 52" aria-hidden="true">
                            <circle cx="18" cy="11.5" r="7.5" />
                            <path d="M12 20.5 C12 27.5 8.5 34.5 6.5 41.5 L29.5 41.5 C27.5 34.5 24 27.5 24 20.5 Z" />
                            <rect x="4" y="42" width="28" height="6.5" rx="2.5" />
                          </svg>
                        </span>
                      {/snippet}
                    </InspectSlip>

                    <InspectSlip
                      {palette}
                      compact
                      stamp={AFFILIATION_TOKENS[affiliation].label.toUpperCase()}
                      headline={`${AFFILIATION_TOKENS[affiliation].label} Clearance`}
                    >
                      <p class="slip-copy">Matches {AFFILIATION_TOKENS[affiliation].label} cities and symbols.</p>
                      {#snippet trigger()}
                        <span class="aff-medallion">
                          <InlineSymbol id={affiliation} size="2.95rem" />
                        </span>
                      {/snippet}
                    </InspectSlip>
                  </div>

                  <!-- Open guilloché paper space where the authorization ink seal lands cleanly -->
                  <div
                    class="seal-landing"
                    bind:this={sealTargetEl}
                    {@attach feedback("ForgeAuthorizationStamp", () => ({
                      sealed: isSealed,
                      stampDate: meta.stampDate,
                    }))}
                  >
                    {#if pose.stampImpact > 0.02}
                      <div
                        class="auth-ink-seal"
                        data-affiliation={affiliation}
                        style:opacity={pose.stampImpact}
                        style:transform={`rotate(-8deg) scale(${1.32 - pose.stampImpact * 0.32})`}
                      >
                        <strong>AUTHORIZED</strong>
                        <span>{meta.stampDate}</span>
                      </div>
                    {/if}
                  </div>
                </div>
              </div>

              <!-- Direct typewriter surname baseline -->
              <label
                class="surname-line"
                {@attach feedback("ForgeSurname", () => ({ surname: activeAlias.surname }))}
              >
                <input
                  type="text"
                  autocomplete="off"
                  spellcheck="false"
                  value={activeAlias.surname}
                  oninput={(e) => updateSurname((e.currentTarget as HTMLInputElement).value)}
                  aria-label="Passport surname"
                />
                <span class="field-caption">NAME</span>
              </label>

              <!-- Pasted opaque Occupation sticker (rules shown ONCE, cleanly) -->
              <div
                class="pasted-sticker occ-sticker"
                data-affiliation={affiliation}
                {@attach feedback("ForgeOccupationSticker", () => ({
                  occupationId: activeOccupation.id,
                  name: activeOccupation.name,
                }))}
              >
                <div class="sticker-head">
                  <strong>{activeOccupation.name}</strong>
                  <span class="sticker-tag">OCCUPATION</span>
                </div>
                <p class="sticker-rules"><RulesCopy text={activeOccupation.text} /></p>
              </div>

              <!-- Pasted Specialization sticker (Apr & Aug only; omitted cleanly in January) -->
              {#if specialization}
                <div
                  class="pasted-sticker spec-sticker"
                  {@attach feedback("ForgeSpecializationSticker", () => ({
                    specializationId: specialization.id,
                    name: specialization.name,
                  }))}
                >
                  <div class="sticker-head">
                    <strong>{specialization.name}</strong>
                    <span class="sticker-tag">SPECIALIZATION</span>
                  </div>
                  <p class="sticker-rules"><RulesCopy text={specialization.text} /></p>
                </div>
              {/if}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- RIGHT WORKSPACE: Dark Wool-Felt Disguise Valise + Die-Cut Sticker Sheet + Turned-Wood Stamp -->
    <div class="forger-tools">
      <section
        class="disguise-valise"
        style:background-image={`url(${feltBg})`}
        aria-label="Disguise kit valise"
        {@attach feedback("DisguiseCase", () => ({ activeCategory, affiliation }))}
      >
        <div class="valise-header">
          <div
            class="valise-tabs"
            role="tablist"
            aria-label="Disguise categories"
            {@attach feedback("DisguiseCategoryTabs", () => ({ activeCategory }))}
          >
            {#each BUILDER_CATEGORIES as cat (cat.id)}
              {@const equipped = cat.id !== "base" && hasEquipped(cat.id)}
              <button
                type="button"
                role="tab"
                class="valise-tab"
                aria-selected={activeCategory === cat.id}
                onclick={() => {
                  hoveredPreview = null;
                  activeCategory = cat.id;
                }}
              >
                <TracedIcon id={cat.icon} size="0.98rem" />
                <span>{cat.label}</span>
                {#if equipped}
                  <i class="worn-dot" aria-hidden="true"></i>
                {/if}
              </button>
            {/each}
          </div>

          <InspectSlip {palette} compact stamp="COVER" headline="Shuffle Disguise" placement="top" align="right">
            <p class="slip-copy">Randomize unlocked outfit and props.</p>
            {#snippet trigger()}
              <button
                type="button"
                class="shuffle-icon-btn"
                aria-label="Shuffle disguise"
                onclick={shuffleDisguise}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M3 6h3.2l6.6 8H17M14.5 11.5L17 14l-2.5 2.5M3 14h3.2l2.1-2.5M12.8 6H17M14.5 3.5L17 6l-2.5 2.5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>
            {/snippet}
          </InspectSlip>
        </div>

        {#if activeCategory === "base"}
          <!-- 1962 Darkroom Film Contact Sheet -->
          <div
            class="contact-sheet"
            aria-label="Operative contact sheet"
            {@attach feedback("ContactSheet", () => ({ selected: activeAppearance.baseId }))}
          >
            <div class="film-sprockets" aria-hidden="true">
              {#each Array.from({ length: 14 }, (_, i) => i) as idx (idx)}
                <span></span>
              {/each}
            </div>
            <div class="contact-grid">
              {#each BASE_OPERATIVES as option, idx (option.id)}
                {@const unlocked = isUnlockedForStage(option.unlockStage, affiliation)}
                {@const selected = activeAppearance.baseId === option.id}
                {@const seal = unlockSealLabel(option.unlockStage)}
                <button
                  type="button"
                  class="contact-frame"
                  class:locked={!unlocked}
                  aria-pressed={selected}
                  disabled={!unlocked}
                  aria-label={`Operative ${option.label}${unlocked ? "" : ` (${seal})`}`}
                  onpointerenter={() => {
                    if (unlocked && !selected) hoveredPreview = { category: "base", id: option.id };
                  }}
                  onpointerleave={() => {
                    if (hoveredPreview?.id === option.id) hoveredPreview = null;
                  }}
                  onclick={(e) => toggleLayer(option, e.currentTarget as HTMLElement)}
                >
                  <span class="frame-num">{`${String(idx + 1).padStart(2, "0")}A`}</span>
                  <div class="contact-img-wrap">
                    {#if option.src}
                      <img src={option.src} alt="" />
                    {/if}
                    {#if !unlocked && seal}
                      <span class="seal-band">{seal}</span>
                    {/if}
                  </div>
                  {#if selected}
                    <span class="grease-ring" aria-hidden="true"></span>
                  {/if}
                </button>
              {/each}
            </div>
            <div class="film-sprockets" aria-hidden="true">
              {#each Array.from({ length: 14 }, (_, i) => i) as idx (idx)}
                <span></span>
              {/each}
            </div>
          </div>
        {:else}
          <!-- Recessed Dark Wool-Felt Prop Compartments (worn item leaves an indented silhouette imprint!) -->
          <div class="felt-compartments" data-count={trayOptions.length}>
            {#each trayOptions as option, idx (option.id)}
              {@const unlocked = isUnlockedForStage(option.unlockStage, affiliation)}
              {@const worn = currentCategoryValue(activeCategory) === option.id}
              {@const seal = unlockSealLabel(option.unlockStage)}
              <button
                type="button"
                class="felt-well"
                class:worn
                class:locked={!unlocked}
                class:wide-slot={trayOptions.length === 4 || (trayOptions.length === 5 && idx >= 3)}
                aria-pressed={worn}
                disabled={!unlocked}
                aria-label={worn
                  ? `Remove ${option.label}`
                  : unlocked
                    ? `Wear ${option.label}`
                    : `${option.label} (${seal})`}
                onpointerenter={() => {
                  if (unlocked && !worn) hoveredPreview = { category: activeCategory, id: option.id };
                }}
                onpointerleave={() => {
                  if (hoveredPreview?.id === option.id) hoveredPreview = null;
                }}
                onclick={(e) => toggleLayer(option, e.currentTarget as HTMLElement)}
                {@attach feedback("DisguiseCompartment", () => ({
                  category: activeCategory,
                  optionId: option.id,
                  worn,
                  unlocked,
                }))}
              >
                <div class="well-recess">
                  {#if option.src}
                    <img src={option.src} alt="" class:imprint={worn} />
                  {/if}
                  {#if !unlocked && seal}
                    <span class="seal-band">{seal}</span>
                  {/if}
                </div>
                <span class="well-label">{option.label}</span>
              </button>
            {/each}
          </div>
        {/if}
      </section>

      <!-- Bottom Row: Die-Cut Occupation Sticker Sheet + Wooden Authorization Stamp & Ink Pad -->
      <div class="lower-bench">
        <section
          class="sticker-sheet"
          aria-label="Cover occupation stickers"
          {@attach feedback("OccupationStickerSheet", () => ({
            affiliation,
            selectedOccupation: activeOccupation.id,
          }))}
        >
          <div class="sheet-grid">
            {#each tierOccupations as occ, idx (occ.id)}
              {@const applied = activeOccupation.id === occ.id}
              <InspectSlip
                {palette}
                compact
                stamp={applied ? "PASTED" : AFFILIATION_TOKENS[affiliation].label.toUpperCase()}
                headline={occ.name}
                placement="top"
              >
                <p class="slip-copy"><RulesCopy text={occ.text} /></p>
                {#snippet trigger()}
                  <button
                    type="button"
                    class="die-cut-sticker"
                    class:peeled={applied}
                    data-affiliation={affiliation}
                    aria-pressed={applied}
                    style:--cut-rot={`${(idx % 2 === 0 ? -1 : 1) * 0.55}deg`}
                    onclick={() => selectOccupation(occ.id)}
                  >
                    <strong>{occ.name}</strong>
                  </button>
                {/snippet}
              </InspectSlip>
            {/each}
          </div>
        </section>

        <!-- Turned-Wood Rubber Stamp & Stationary Hinged Brass Ink Pad -->
        <div
          class="stamp-station"
          {@attach feedback("DeskStamp", () => ({ affiliation, sealed: isSealed }))}
        >
          <img
            class="ink-pad-prop"
            bind:this={inkPadEl}
            src={inkPadUrl}
            alt="Brass-cased ink pad"
          />
          <InspectSlip
            {palette}
            compact
            stamp={meta.stampDate}
            headline={isSealed ? "Lift Seal" : "Authorize Alias"}
            placement="top"
            align="right"
          >
            <p class="slip-copy">
              {isSealed
                ? `Lift the ${meta.stampDate} seal from ${activeAlias.surname}.`
                : `Ink and press the ${meta.stampDate} authorization seal.`}
            </p>
            {#snippet trigger()}
              <button
                type="button"
                class="stamp-handle"
                bind:this={stampHandleEl}
                aria-pressed={isSealed}
                aria-label={isSealed ? "Lift authorization seal" : "Authorize passport with wooden stamp"}
                style:transform={`translate(${pose.stampX}px, ${pose.stampY}px) rotate(${pose.stampRot}deg)`}
                onclick={toggleSeal}
              >
                <img src={stampHandleUrl} alt="Turned-wood brass rubber stamp" />
              </button>
            {/snippet}
          </InspectSlip>
        </div>
      </div>
    </div>

    {#if flyingImgSrc && pose.stickerFlight > 0.04}
      {@const t = pose.stickerFlight}
      {@const fx = flightPath.endX + t * (flightPath.startX - flightPath.endX)}
      {@const fy = flightPath.endY + t * (flightPath.startY - flightPath.endY) - Math.sin(t * Math.PI) * 26}
      <img
        class="flying-prop"
        src={flyingImgSrc}
        alt=""
        style:width={`${flightPath.width}px`}
        style:transform={`translate(${fx}px, ${fy}px) translate(-50%, -50%) scale(${1 + t * 0.16}) rotate(${t * 9}deg)`}
      />
    {/if}
  </div>
</DeskSurface>

<style>
  .forge-desk {
    position: relative;
    display: grid;
    grid-template-columns: 5.3rem minmax(21.5rem, 25.2rem) minmax(0, 1fr);
    gap: 0.85rem;
    align-items: center;
    max-width: 78rem;
    margin-inline: auto;
    padding: 0.8rem 1.05rem;
  }

  /* ── Left Seat Photographic Contact Prints ──────────────────────────── */

  .seat-rail {
    display: grid;
    gap: 0.44rem;
    justify-items: center;
    align-content: center;
  }

  .seat-print {
    position: relative;
    width: 4.95rem;
    padding: 0.22rem 0.22rem 0.28rem;
    border: 1.5px solid color-mix(in srgb, var(--ink-paper) 38%, transparent);
    background: var(--surface-sticker);
    box-shadow: var(--shadow-slip);
    display: grid;
    gap: 0.16rem;
    justify-items: center;
    cursor: pointer;
    transform: rotate(var(--print-rot));
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .seat-print:hover {
    transform: rotate(0deg) translateX(3px) scale(1.03);
    box-shadow: var(--shadow-lifted);
  }

  .seat-print[aria-pressed="true"] {
    transform: rotate(0deg) translateX(6px) scale(1.06);
    border-color: var(--signal-attention);
    box-shadow: var(--shadow-lifted);
    z-index: 1;
  }

  .seat-tape {
    position: absolute;
    top: -0.26rem;
    left: 50%;
    width: 2.1rem;
    height: 0.42rem;
    transform: translateX(-50%);
    background: var(--seat-col);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 65%, transparent);
  }

  .print-photo {
    width: 100%;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 50%, transparent);
  }

  .print-caption {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .print-check {
    position: absolute;
    right: 0.14rem;
    top: 0.14rem;
    width: 1.08rem;
    height: 1.08rem;
    border-radius: 50%;
    background: var(--surface-sticker);
    border: 1.5px solid var(--signal-positive);
    color: var(--signal-positive);
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 800;
    display: grid;
    place-items: center;
    box-shadow: var(--shadow-slip);
    pointer-events: none;
  }

  /* ── Center Hero: Open Leather-Bound Diplomatic Passport Page ────────── */

  .passport-hero {
    width: 100%;
    transform: rotate(-0.35deg);
  }

  .leather-frame {
    padding: 0.44rem;
    border-radius: 7px;
    background-size: 220px 220px;
    box-shadow: var(--shadow-document);
  }

  /* Stepped archival page-stack thickness along right & bottom edges */
  .page-stack {
    padding: 0 3px 3px 0;
    background: var(--surface-map-margin);
    border-right: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    box-shadow: 2px 2px 0 color-mix(in srgb, var(--surface-manila-deep) 85%, transparent);
  }

  .passport-leaf {
    position: relative;
    background-size: cover;
    color: var(--ink-paper);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 30%, transparent);
    overflow: hidden;
  }

  .diplomatic-band {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.44rem 0.85rem 0.44rem 1.85rem;
    background: var(--surface-passport-allied);
    color: var(--ink-passport-foil);
    border-bottom: 2px solid var(--ink-passport-foil);
  }

  .diplomatic-band[data-affiliation="neutral"] {
    background: var(--surface-passport-neutral);
  }

  .diplomatic-band[data-affiliation="soviet"] {
    background: var(--surface-passport-soviet);
  }

  .seat-wedge {
    position: absolute;
    left: 0;
    top: 0;
    width: 1.75rem;
    height: 1.75rem;
    background: var(--seat-col);
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }

  .band-title {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-family: var(--font-display);
    font-size: 1.04rem;
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .band-serial {
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--surface-map-margin);
  }

  .leaf-body {
    padding: 0.68rem 0.78rem 0.72rem;
    display: grid;
    gap: 0.5rem;
  }

  .hero-top {
    display: grid;
    grid-template-columns: minmax(10.6rem, 12.2rem) minmax(0, 1fr);
    gap: 0.74rem;
    align-items: stretch;
  }

  .hero-photo-mount {
    position: relative;
    padding: 0.34rem;
    background: var(--surface-sticker);
    border: 1.5px solid color-mix(in srgb, var(--ink-paper) 55%, transparent);
    box-shadow: var(--shadow-lifted);
    transform: rotate(-1.1deg);
    transition: box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .hero-photo-mount[data-previewing="true"] {
    box-shadow:
      0 0 0 2px var(--signal-attention),
      var(--shadow-lifted);
  }

  .hero-portrait-clip {
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 45%, transparent);
  }

  /* 4 dark archival photo album corners framing the portrait without touching the face */
  .corner {
    position: absolute;
    width: 0.9rem;
    height: 0.9rem;
    background: var(--ink-paper);
    pointer-events: none;
    z-index: 1;
  }

  .corner.tl {
    top: -1px;
    left: -1px;
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }

  .corner.tr {
    top: -1px;
    right: -1px;
    clip-path: polygon(0 0, 100% 0, 100% 100%);
  }

  .corner.bl {
    bottom: -1px;
    left: -1px;
    clip-path: polygon(0 0, 0 100%, 100% 100%);
  }

  .corner.br {
    bottom: -1px;
    right: -1px;
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }

  .hero-margin {
    display: grid;
    grid-template-rows: auto 1fr;
    align-items: start;
    justify-items: center;
    gap: 0.7rem;
    padding-top: 0.35rem;
  }

  .printed-marks {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.85rem;
  }

  .aff-medallion {
    display: inline-grid;
    place-items: center;
    cursor: help;
  }

  .seat-pawn-mark {
    display: inline-grid;
    place-items: center;
    width: 2.35rem;
    height: 3.35rem;
    cursor: help;
  }

  .seat-pawn-mark svg {
    width: 100%;
    height: 100%;
    fill: var(--seat-col);
    stroke: var(--ink-paper);
    stroke-width: 2.2;
    stroke-linejoin: round;
    filter: drop-shadow(0 1px 1px color-mix(in srgb, var(--ink-paper) 28%, transparent));
  }

  .seal-landing {
    position: relative;
    width: 100%;
    min-height: 6.2rem;
    display: grid;
    place-items: center;
  }

  .auth-ink-seal {
    display: grid;
    justify-items: center;
    gap: 0.08rem;
    padding: 0.34rem 0.72rem;
    border: 3px double var(--ink-stamp-allied);
    color: var(--ink-stamp-allied);
    mix-blend-mode: multiply;
    pointer-events: none;
  }

  .auth-ink-seal[data-affiliation="neutral"] {
    border-color: var(--ink-stamp-neutral);
    color: var(--ink-stamp-neutral);
  }

  .auth-ink-seal[data-affiliation="soviet"] {
    border-color: var(--ink-stamp-soviet);
    color: var(--ink-stamp-soviet);
  }

  .auth-ink-seal strong {
    font-family: var(--font-display);
    font-size: 1.18rem;
    font-weight: 800;
    letter-spacing: 0.14em;
    line-height: 1;
  }

  .auth-ink-seal span {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.1em;
  }

  .surname-line {
    display: grid;
    gap: 0.12rem;
  }

  .surname-line input {
    width: 100%;
    padding: 0.08rem 0.04rem 0.12rem;
    border: 0;
    border-bottom: 1.8px solid var(--ink-paper);
    background: transparent;
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 1.38rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    outline: none;
  }

  .surname-line input:focus {
    border-bottom-color: var(--signal-espionage-deep);
  }

  .field-caption {
    font-family: var(--font-ui);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: var(--ink-paper-muted);
  }

  /* Pasted opaque die-cut stickers over guilloché passport stock */
  .pasted-sticker {
    position: relative;
    padding: 0.42rem 0.64rem 0.44rem 0.76rem;
    background: var(--surface-sticker);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 28%, transparent);
    border-left: 4px solid var(--surface-passport-allied);
    box-shadow: var(--shadow-slip);
    display: grid;
    gap: 0.14rem;
    transform: rotate(-0.35deg);
  }

  .pasted-sticker[data-affiliation="neutral"] {
    border-left-color: var(--surface-passport-neutral);
  }

  .pasted-sticker[data-affiliation="soviet"] {
    border-left-color: var(--surface-passport-soviet);
  }

  .spec-sticker {
    border-left-color: var(--signal-classified-deep);
    transform: rotate(0.3deg);
  }

  .sticker-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
  }

  .sticker-head strong {
    font-family: var(--font-display);
    font-size: 0.98rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .sticker-tag {
    font-family: var(--font-ui);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .sticker-rules {
    margin: 0;
    font-family: var(--font-ui);
    font-size: 0.82rem;
    line-height: 1.28;
    color: var(--ink-paper);
  }

  /* ── Right Workspace: Dark Wool-Felt Valise + Die-Cut Sheet + Stamp ── */

  .forger-tools {
    min-width: 0;
    display: grid;
    gap: 0.68rem;
    align-content: center;
  }

  .disguise-valise {
    min-width: 0;
    padding: 0.5rem 0.56rem 0.58rem;
    border-radius: 6px;
    border: 2px solid var(--ink-paper);
    outline: 1px solid color-mix(in srgb, var(--ink-passport-foil) 45%, transparent);
    outline-offset: -5px;
    background-size: 260px 260px;
    box-shadow: var(--shadow-document);
    display: grid;
    gap: 0.52rem;
  }

  .valise-header {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.36rem;
    padding-bottom: 0.42rem;
    border-bottom: 1px solid color-mix(in srgb, var(--ink-passport-foil) 32%, transparent);
  }

  .valise-tabs {
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.22rem;
  }

  .valise-tab {
    position: relative;
    min-width: 0;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.14rem;
    padding: 0.3rem 0.16rem 0.26rem;
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 24%, transparent);
    border-radius: 3px;
    background: color-mix(in srgb, var(--surface-valise-well) 74%, transparent);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      border-color var(--duration-fast) var(--ease-mechanical);
  }

  .valise-tab:hover {
    border-color: var(--ink-passport-foil);
    color: var(--surface-map-margin);
  }

  .valise-tab[aria-selected="true"] {
    background: var(--ink-passport-foil);
    border-color: var(--ink-passport-foil);
    color: var(--ink-paper);
  }

  .worn-dot {
    position: absolute;
    top: 0.24rem;
    right: 0.26rem;
    width: 0.34rem;
    height: 0.34rem;
    border-radius: 50%;
    background: var(--signal-attention);
  }

  .valise-tab[aria-selected="true"] .worn-dot {
    background: var(--ink-paper);
  }

  .shuffle-icon-btn {
    width: 2.35rem;
    height: 2.55rem;
    padding: 0;
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 45%, transparent);
    border-radius: 3px;
    background: var(--surface-valise-well);
    color: var(--ink-passport-foil);
    display: grid;
    place-items: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  .shuffle-icon-btn:hover {
    border-color: var(--signal-attention);
    color: var(--signal-attention);
  }

  .shuffle-icon-btn svg {
    width: 1.05rem;
    height: 1.05rem;
  }

  /* 1962 Darkroom 35mm Contact Sheet */
  .contact-sheet {
    background: var(--surface-valise-well);
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 28%, transparent);
    border-radius: 3px;
    padding: 0.38rem 0.48rem;
    display: grid;
    gap: 0.34rem;
  }

  .film-sprockets {
    display: flex;
    justify-content: space-between;
    padding-inline: 0.25rem;
  }

  .film-sprockets span {
    width: 0.9rem;
    height: 0.44rem;
    border-radius: 1.5px;
    background: color-mix(in srgb, var(--surface-desk) 88%, var(--surface-manila) 12%);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 75%, transparent);
  }

  .contact-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.48rem;
  }

  .contact-frame {
    position: relative;
    padding: 0.24rem;
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 22%, transparent);
    background: var(--surface-photo-backdrop-edge);
    display: grid;
    gap: 0.14rem;
    cursor: pointer;
  }

  .contact-frame:hover:not(:disabled) {
    border-color: var(--signal-attention);
  }

  .contact-frame.locked {
    cursor: not-allowed;
  }

  .frame-num {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    color: var(--ink-passport-foil);
    text-align: left;
    letter-spacing: 0.06em;
  }

  .contact-img-wrap {
    position: relative;
    height: 6.45rem;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background: var(--surface-photo-backdrop);
    overflow: hidden;
  }

  .contact-img-wrap img {
    display: block;
    width: auto;
    max-width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: center bottom;
  }

  .contact-frame.locked .contact-img-wrap img {
    opacity: 0.32;
    filter: grayscale(0.75);
  }

  .grease-ring {
    position: absolute;
    inset: 0.12rem;
    border: 2.5px solid var(--signal-espionage);
    border-radius: 52% 48% 50% 46% / 46% 52% 48% 54%;
    pointer-events: none;
  }

  /* Recessed Dark Wool-Felt Compartments */
  .felt-compartments {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.56rem;
  }

  .felt-well {
    grid-column: span 2;
    position: relative;
    padding: 0.38rem 0.42rem 0.34rem;
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 24%, transparent);
    border-radius: 4px;
    background: var(--surface-valise-well);
    box-shadow: inset 0 4px 12px color-mix(in srgb, var(--ink-paper) 70%, transparent);
    display: grid;
    gap: 0.28rem;
    justify-items: center;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-mechanical),
      transform var(--duration-fast) var(--ease-mechanical);
  }

  .felt-well.wide-slot {
    grid-column: span 3;
  }

  .felt-well:hover:not(:disabled) {
    border-color: var(--signal-attention);
    transform: translateY(-2px);
  }

  .felt-well.worn {
    border-style: dashed;
    border-color: var(--ink-passport-foil);
    background: color-mix(in srgb, var(--surface-valise-well) 88%, var(--ink-paper) 12%);
  }

  .felt-well.locked {
    cursor: not-allowed;
  }

  .well-recess {
    position: relative;
    width: 100%;
    height: 6.45rem;
    display: grid;
    place-items: center;
    overflow: hidden;
  }

  .well-recess img {
    max-width: 92%;
    max-height: 92%;
    object-fit: contain;
    filter: drop-shadow(0 5px 8px color-mix(in srgb, var(--ink-paper) 65%, transparent));
    transition: opacity var(--duration-fast) var(--ease-mechanical);
  }

  /* Physical object permanence: currently worn item leaves a recessed shadow imprint in its velvet well */
  .well-recess img.imprint {
    opacity: 0.22;
    filter: grayscale(1) brightness(0.45);
  }

  .felt-well.locked .well-recess img {
    opacity: 0.26;
    filter: grayscale(0.85) brightness(0.65);
  }

  .well-label {
    font-family: var(--font-display);
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--surface-manila);
  }

  .felt-well.worn .well-label {
    color: var(--ink-passport-foil);
  }

  .felt-well.locked .well-label {
    color: var(--ink-muted);
  }

  /* Diagonal kraft archival seal strip across locked Apr/Aug compartments */
  .seal-band {
    position: absolute;
    left: -14%;
    right: -14%;
    top: 50%;
    transform: translateY(-50%) rotate(-12deg);
    padding: 0.16rem 0;
    background: var(--surface-manila-deep);
    border-top: 1px solid var(--ink-paper);
    border-bottom: 1px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-align: center;
    box-shadow: var(--shadow-slip);
  }

  /* ── Lower Bench: Die-Cut Occupation Sticker Sheet + Wooden Stamp ──── */

  .lower-bench {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.68rem;
    align-items: center;
  }

  .sticker-sheet {
    min-width: 0;
    padding: 0.44rem 0.5rem;
    border-radius: 4px;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 45%, transparent);
    background: color-mix(in srgb, var(--surface-manila-deep) 82%, var(--surface-desk) 18%);
    box-shadow: var(--shadow-slip);
  }

  .sheet-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.38rem;
  }

  .sheet-grid :global(.inspect-anchor) {
    width: 100%;
    display: block;
  }

  .die-cut-sticker {
    width: 100%;
    min-height: 2.45rem;
    padding: 0.3rem 0.46rem;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-left: 4px solid var(--surface-passport-allied);
    border-radius: 2px;
    background: var(--surface-sticker);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    display: flex;
    align-items: center;
    justify-content: flex-start;
    text-align: left;
    cursor: pointer;
    transform: rotate(var(--cut-rot));
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .die-cut-sticker[data-affiliation="neutral"] {
    border-left-color: var(--surface-passport-neutral);
  }

  .die-cut-sticker[data-affiliation="soviet"] {
    border-left-color: var(--surface-passport-soviet);
  }

  .die-cut-sticker:hover:not(.peeled) {
    transform: rotate(0deg) translateY(-2px);
    box-shadow: var(--shadow-lifted);
  }

  .die-cut-sticker strong {
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  /* Physical object permanence: currently applied occupation leaves a peeled cutout well */
  .die-cut-sticker.peeled {
    border: 1.5px dashed color-mix(in srgb, var(--ink-paper) 42%, transparent);
    border-left-width: 1.5px;
    background: transparent;
    box-shadow: inset 0 2px 5px color-mix(in srgb, var(--ink-paper) 16%, transparent);
    color: color-mix(in srgb, var(--ink-paper) 45%, transparent);
    transform: rotate(0deg);
    cursor: default;
  }

  .stamp-station {
    display: flex;
    align-items: flex-end;
    gap: 0.42rem;
    padding-right: 0.1rem;
  }

  .ink-pad-prop {
    display: block;
    width: 5.2rem;
    height: auto;
    pointer-events: none;
    filter: drop-shadow(0 6px 10px color-mix(in srgb, var(--ink-paper) 62%, transparent));
  }

  .stamp-handle {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    filter: drop-shadow(0 8px 12px color-mix(in srgb, var(--ink-paper) 65%, transparent));
    z-index: var(--z-pick);
  }

  .stamp-handle img {
    display: block;
    width: 6.9rem;
    height: auto;
  }

  .flying-prop {
    position: absolute;
    left: 0;
    top: 0;
    z-index: var(--z-flight);
    pointer-events: none;
    filter: drop-shadow(0 10px 16px color-mix(in srgb, var(--ink-paper) 55%, transparent));
  }

  .slip-copy {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.32;
  }

  /* ── 1280×720 Laptop Compact Scale (Zero Page Scroll) ──────────────── */

  @media (max-height: 780px), (max-width: 1340px) {
    .forge-desk {
      grid-template-columns: 4.8rem minmax(19.6rem, 22.4rem) minmax(0, 1fr);
      gap: 0.65rem;
      padding: 0.48rem 0.78rem;
    }

    .seat-print {
      width: 4.5rem;
      padding: 0.18rem 0.18rem 0.22rem;
    }

    .seat-rail {
      gap: 0.34rem;
    }

    .leaf-body {
      padding: 0.52rem 0.66rem 0.56rem;
      gap: 0.38rem;
    }

    .hero-top {
      grid-template-columns: minmax(8.8rem, 10.2rem) minmax(0, 1fr);
      gap: 0.6rem;
    }

    .surname-line input {
      font-size: 1.14rem;
    }

    .pasted-sticker {
      padding: 0.3rem 0.48rem 0.32rem 0.58rem;
    }

    .sticker-rules {
      font-size: 0.76rem;
      line-height: 1.2;
    }

    .disguise-valise {
      padding: 0.4rem 0.46rem 0.46rem;
      gap: 0.38rem;
    }

    .valise-tab {
      padding: 0.24rem 0.1rem 0.2rem;
      font-size: 0.64rem;
    }

    .well-recess,
    .contact-img-wrap {
      height: 4.7rem;
    }

    .die-cut-sticker strong {
      font-size: 0.78rem;
    }

    .ink-pad-prop {
      width: 4.35rem;
    }

    .stamp-handle img {
      width: 5.8rem;
    }
  }
</style>
