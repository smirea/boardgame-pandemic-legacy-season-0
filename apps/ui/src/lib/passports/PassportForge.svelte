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
  import { AFFILIATION_TOKENS, pxToRem } from "#lib/design/tokens.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import {
    glassineSheetTextureUrl,
    leatherTextureUrl,
    paintFeltDeboss,
    passportPageTextureUrl,
    stickerPaperTextureUrl,
    valiseFeltTextureUrl,
    valiseLeatherTextureUrl,
  } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
  import PassportIdentityPage from "./PassportIdentityPage.svelte";
  import {
    occupationRoleIcon,
    paintDeskInkPad,
    paintGreaseRingCanvas,
    paintRubberStamp,
    paintWoodenStampHandle,
  } from "./passportData.ts";

  export type ForgeMilestone = "january-allied" | "april-neutral" | "august-soviet";

  export type LiveForgeProps = {
    affiliation: Affiliation;
    seats: readonly PassportColor[];
    oncommit: (entries: Record<PassportColor, { name: string; occupation: OccupationId }>) => void;
    onstepaside?: () => void;
  };

  type Props = {
    palette: Palette;
    milestone?: ForgeMilestone;
    coordination?: "solo" | "four-seat";
    live?: LiveForgeProps;
  };

  let { palette, milestone = "january-allied", coordination = "four-seat", live }: Props = $props();

  const MILESTONE_META: Record<
    ForgeMilestone,
    {
      affiliation: Affiliation;
      stampDate: string;
      specializationId: "transport-crew" | "deep-cover" | null;
    }
  > = {
    "january-allied": {
      affiliation: "allied",
      stampDate: "JAN 1962",
      specializationId: null,
    },
    "april-neutral": {
      affiliation: "neutral",
      stampDate: "APR 1962",
      specializationId: "transport-crew",
    },
    "august-soviet": {
      affiliation: "soviet",
      stampDate: "AUG 1962",
      specializationId: "deep-cover",
    },
  };

  const TAB_LABELS: Record<BuilderCategory, string> = {
    base: "Operative",
    wardrobe: "Wardrobe",
    hat: "Headwear",
    eyewear: "Eyewear",
    facialHair: "Facial",
    accessory: "Props",
  };

  const SEATS: readonly PassportColor[] = ["green", "black", "pink", "white"];
  const visibleForgeSeats = $derived<readonly PassportColor[]>(
    live && live.seats.length > 0 ? live.seats : SEATS,
  );

  const effectiveMilestone = $derived<ForgeMilestone>(
    live
      ? live.affiliation === "soviet"
        ? "august-soviet"
        : live.affiliation === "neutral"
          ? "april-neutral"
          : "january-allied"
      : milestone,
  );
  const meta = $derived(MILESTONE_META[effectiveMilestone]);
  const affiliation = $derived(meta.affiliation);
  const specialization = $derived(meta.specializationId ? pack.specializationById[meta.specializationId] : null);
  const tierOccupations = $derived(pack.occupations.filter((o) => o.affiliation === affiliation));

  let activeSeat = $state<PassportColor>("green");
  let activeCategory = $state<BuilderCategory>("hat");
  let hoveredPreview = $state<{ category: BuilderCategory; id: string } | null>(null);
  let hoveredOccId = $state<OccupationId | null>(null);
  let flyingImgSrc = $state<string | null>(null);
  let flyingOccName = $state<string | null>(null);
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
  let occWellEl = $state<HTMLElement | null>(null);
  let stampHandleEl = $state<HTMLElement | null>(null);
  let inkPadEl = $state<HTMLElement | null>(null);
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
  let sealedSeats = $state<Record<PassportColor, boolean>>({
    green: false,
    black: true,
    pink: true,
    white: false,
  });

  let lastForgeKey = "";
  $effect(() => {
    const ms = effectiveMilestone;
    const isLive = Boolean(live);
    const liveSeatsKey = live ? live.seats.join(",") : "";
    const aff = meta.affiliation;
    const key = `${isLive ? "live" : "debug"}:${ms}:${aff}:${liveSeatsKey}`;
    if (key === lastForgeKey) return;
    lastForgeKey = key;
    const occs = tierOccupations;
    untrack(() => {
      hoveredPreview = null;
      hoveredOccId = null;
      if (live) {
        if (live.seats.length > 0 && !live.seats.includes(activeSeat)) {
          activeSeat = live.seats[0]!;
        }
        // Guarantee 4 distinct valid occupations across all 4 passports for engine validation.
        const used = new Set<OccupationId>();
        for (const s of SEATS) {
          const cur = agentRoster[s].aliases[aff].occupationId;
          if (!occs.some((o) => o.id === cur) || used.has(cur)) {
            const fallback = occs.find((o) => !used.has(o.id)) ?? occs[0]!;
            updateSeatAlias(s, aff, { occupationId: fallback.id });
            used.add(fallback.id);
          } else {
            used.add(cur);
          }
        }
        sealedSeats = { green: false, black: false, pink: false, white: false };
      } else {
        sealedSeats = {
          green: false,
          black: coordination === "four-seat",
          pink: coordination === "four-seat",
          white: false,
        };
      }
    });
  });

  const activeIdentity = $derived(agentRoster[activeSeat]);
  const activeAlias = $derived(activeIdentity.aliases[affiliation]);
  const activeAppearance = $derived(activeAlias.appearance);
  const activeOccupation = $derived(pack.occupationById[activeAlias.occupationId] ?? tierOccupations[0]!);
  const previewOccupation = $derived(
    hoveredOccId && hoveredOccId !== activeOccupation.id ? pack.occupationById[hoveredOccId] ?? null : null,
  );
  const isSealed = $derived(sealedSeats[activeSeat]);
  const sealedCount = $derived(visibleForgeSeats.filter((s) => sealedSeats[s]).length);
  const allActiveSealed = $derived(visibleForgeSeats.every((s) => sealedSeats[s]));

  const activeInitials = $derived(
    activeIdentity.given
      .split(" ")
      .filter(Boolean)
      .map((part) => `${part[0]}.`)
      .join(" "),
  );

  // Live hover-to-try-on compositing straight onto the hero passport portrait
  const displayAppearance = $derived.by((): AgentAppearance => {
    if (!hoveredPreview) return activeAppearance;
    return { ...activeAppearance, ...buildPatch(hoveredPreview.category, hoveredPreview.id) };
  });

  const stage = new Stage();
  stage.add("forge", { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, pagePress: 0, stickerFlight: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(() => {
    detachRaf();
    if (pendingTimer) clearTimeout(pendingTimer);
  });

  $effect(() => {
    void activeSeat;
    void milestone;
    void coordination;
    const sealed = untrack(() => isSealed);
    const forge = stage.poses.forge;
    if (forge) {
      forge.stampImpact = sealed ? 1 : 0;
      forge.stampX = 0;
      forge.stampY = 0;
      forge.stampRot = 0;
      forge.pagePress = 0;
    }
  });

  const pose = $derived(
    stage.poses.forge ?? { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, pagePress: 0, stickerFlight: 0 },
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

  // Spoiler-free: show ONLY items unlocked at this milestone (never leak future months or pad with blank dark grid cells).
  const unlockedOptions = $derived(
    categoryOptions.filter((o) => o.id !== "none" && isUnlockedForStage(o.unlockStage, affiliation)),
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
      flyingOccName = null;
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
    flyingOccName = null;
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

  function applyOccupationWithSwap(seat: PassportColor, aff: Affiliation, nextOcc: OccupationId) {
    const prevOcc = agentRoster[seat].aliases[aff].occupationId;
    if (live) {
      const holder = SEATS.find((s) => s !== seat && agentRoster[s].aliases[aff].occupationId === nextOcc);
      if (holder) {
        updateSeatAlias(holder, aff, { occupationId: prevOcc });
      }
    }
    updateSeatAlias(seat, aff, { occupationId: nextOcc });
  }

  function selectOccupation(id: OccupationId, sourceEl?: HTMLElement | null) {
    if (id === activeOccupation.id) return;
    hoveredOccId = null;
    const occ = pack.occupationById[id];
    const reduced = typeof window !== "undefined" && prefersReducedMotion();
    if (!occ || reduced || !forgeDeskEl || !sourceEl || !occWellEl) {
      applyOccupationWithSwap(activeSeat, affiliation, id);
      return;
    }

    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    const desk = forgeDeskEl.getBoundingClientRect();
    const src = sourceEl.getBoundingClientRect();
    const dst = occWellEl.getBoundingClientRect();
    flightPath = {
      startX: src.left + src.width / 2 - desk.left,
      startY: src.top + src.height / 2 - desk.top,
      endX: dst.left + dst.width / 2 - desk.left,
      endY: dst.top + dst.height / 2 - desk.top,
      width: Math.round(dst.width * 0.72),
    };
    if (stage.poses.forge) stage.poses.forge.stickerFlight = 1;
    flyingImgSrc = null;
    flyingOccName = occ.name;
    const seatSnapshot = activeSeat;
    const affSnapshot = affiliation;
    stage.play({
      name: `Peel and paste ${occ.name} sticker onto ${seatSnapshot} passport`,
      steps: [{ move: "forge", to: { stickerFlight: 0 }, ms: 210, ease: "glide" }],
    });
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      applyOccupationWithSwap(seatSnapshot, affSnapshot, id);
      flyingOccName = null;
    }, 195);
  }

  function commitLiveAliases() {
    if (!live) return;
    const aff = affiliation;
    const used = new Set<OccupationId>();
    const entries = {} as Record<PassportColor, { name: string; occupation: OccupationId }>;
    for (const s of SEATS) {
      const id = agentRoster[s];
      const al = id.aliases[aff];
      let occ = al.occupationId;
      if (!tierOccupations.some((o) => o.id === occ) || used.has(occ)) {
        occ = (tierOccupations.find((o) => !used.has(o.id)) ?? tierOccupations[0]!).id;
      }
      used.add(occ);
      const cleanName = al.surname.trim() || id.surname || `Agent ${s}`;
      entries[s] = { name: cleanName, occupation: occ };
    }
    live.oncommit(entries);
  }

  function toggleSeal() {
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    const next = !sealedSeats[activeSeat];
    sealedSeats = { ...sealedSeats, [activeSeat]: next };
    updateSeatAlias(activeSeat, affiliation, {});

    if (next) {
      let padDx = -96;
      let padDy = -8;
      let targetDx = -260;
      let targetDy = -230;
      if (stampHandleEl && inkPadEl && sealTargetEl) {
        const handleRect = stampHandleEl.getBoundingClientRect();
        const padRect = inkPadEl.getBoundingClientRect();
        const sealRect = sealTargetEl.getBoundingClientRect();
        const hx = handleRect.left + handleRect.width / 2;
        const hy = handleRect.top + handleRect.height / 2;
        padDx = Math.round(padRect.left + padRect.width / 2 - hx);
        padDy = Math.round(padRect.top + padRect.height * 0.62 - hy - 18);
        targetDx = Math.round(sealRect.left + sealRect.width / 2 - hx);
        targetDy = Math.round(sealRect.top + sealRect.height / 2 - hy - 18);
      }

      if (stage.poses.forge) stage.poses.forge.stampImpact = 0;
      // Dip -> arc -> hover -> slam -> hold (page depresses 1.5px, ink saturates) -> lift
      stage.play({
        name: `Ink and slam ${affiliation} diplomatic rubber stamp`,
        steps: [
          { move: "forge", to: { stampX: padDx, stampY: padDy, stampRot: -7 }, ms: 90, ease: "snap" },
          { move: "forge", to: { stampX: targetDx, stampY: targetDy - 20, stampRot: -4 }, ms: 135, ease: "toss" },
          { move: "forge", to: { stampX: targetDx, stampY: targetDy - 14, stampRot: -6 }, ms: 55, ease: "linear" },
          { move: "forge", to: { stampX: targetDx, stampY: targetDy, stampRot: -8, pagePress: 1, stampImpact: 0.72 }, ms: 60, ease: "drop" },
          { move: "forge", to: { stampX: targetDx, stampY: targetDy, stampRot: -8, pagePress: 1, stampImpact: 1 }, ms: 120, ease: "linear" },
          { move: "forge", to: { stampX: 0, stampY: 0, stampRot: 0, pagePress: 0, stampImpact: 1 }, ms: 190, ease: "glide" },
        ],
      });
      if (live) {
        const nextUnsealed = visibleForgeSeats.find((s) => s !== activeSeat && !sealedSeats[s]);
        if (nextUnsealed) {
          pendingTimer = setTimeout(() => {
            pendingTimer = null;
            activeSeat = nextUnsealed;
          }, 620);
        } else {
          pendingTimer = setTimeout(() => {
            pendingTimer = null;
            commitLiveAliases();
          }, 680);
        }
      }
    } else {
      stage.play({
        name: "Lift authorization seal",
        steps: [{ move: "forge", to: { stampImpact: 0, stampX: 0, stampY: 0, stampRot: 0, pagePress: 0 }, ms: 150, ease: "settle" }],
      });
    }
  }

  function drawGreaseRing(node: HTMLCanvasElement) {
    const w = 136;
    const h = 112;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    node.width = w * dpr;
    node.height = h * dpr;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintGreaseRingCanvas(ctx, palette, w, h, activeSeat.length * 13);
  }

  function drawMiniSeal(seat: PassportColor) {
    return (node: HTMLCanvasElement) => {
      const w = 36;
      const h = 36;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      node.width = w * dpr;
      node.height = h * dpr;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintRubberStamp(ctx, palette, {
        width: w,
        height: h,
        color: palette.stampInk[affiliation],
        shape: "round",
        title: "OK",
        seed: seat.length * 29 + affiliation.length * 7,
      });
    };
  }

  function drawFeltDeboss(src: string, seed: number) {
    return (node: HTMLCanvasElement) => {
      const w = 180;
      const h = 140;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      node.width = w * dpr;
      node.height = h * dpr;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      let cancelled = false;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (cancelled) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        paintFeltDeboss(ctx, img, palette, w, h, seed);
      };
      img.src = src;
      return () => {
        cancelled = true;
      };
    };
  }

  const leatherBg = $derived(leatherTextureUrl(palette, affiliation));
  const valiseLeatherBg = $derived(valiseLeatherTextureUrl(palette));
  const pageBg = $derived(passportPageTextureUrl(palette, affiliation, milestone.length * 13 + activeSeat.length * 5));
  const feltBg = $derived(valiseFeltTextureUrl(palette));
  const glassineBg = $derived(glassineSheetTextureUrl(palette, 59));
  const stickerBg = $derived(stickerPaperTextureUrl(palette, 41));
  const inkPadUrl = $derived(paintDeskInkPad(palette, affiliation).toDataURL("image/png"));
  const stampHandleUrl = $derived(paintWoodenStampHandle(palette, affiliation, isSealed).toDataURL("image/png"));
</script>

<DeskSurface {palette} padded={false} transparent={Boolean(live)}>
  {#if live?.onstepaside}
    <div class="live-forge-bar">
      <button type="button" class="forge-bar-btn" onclick={live.onstepaside} data-testid="forge-step-aside">
        Inspect Board
      </button>
    </div>
  {/if}

  <div
    class="forge-desk"
    bind:this={forgeDeskEl}
    {@attach feedback("PassportForge", () => ({
      milestone: effectiveMilestone,
      activeSeat,
      activeCategory,
      appearance: activeAppearance,
      occupation: activeOccupation.id,
      sealed: isSealed,
    }))}
  >
    <!-- LEFT RAIL: Loose 1962 darkroom contact prints for active operative seats -->
    <aside
      class="seat-rail"
      aria-label="Operative seat prints"
      {@attach feedback("ForgeSeatRail", () => ({ activeSeat, coordination, sealedCount }))}
    >
      {#each visibleForgeSeats as seat, idx (seat)}
        {@const alias = agentRoster[seat].aliases[affiliation]}
        {@const seatSealed = sealedSeats[seat]}
        <button
          type="button"
          class="seat-print"
          aria-pressed={seat === activeSeat}
          aria-label={`${seat} seat: ${alias.surname}${seatSealed ? " (sealed)" : ""}`}
          style:--seat-col={`var(--seat-${seat})`}
          style:--print-rot={`${(idx % 2 === 0 ? -1 : 1) * (1.2 + idx * 0.3)}deg`}
          onclick={() => {
            hoveredPreview = null;
            hoveredOccId = null;
            activeSeat = seat;
          }}
          {@attach feedback("ForgeSeatPrint", () => ({
            seat,
            surname: alias.surname,
            active: seat === activeSeat,
            sealed: seatSealed,
          }))}
        >
          <span class="seat-tape" aria-hidden="true"></span>
          <div class="print-photo">
            <AgentPortrait {palette} {seat} {affiliation} size="md" fill />
            {#if seatSealed}
              <canvas class="mini-ok-seal" {@attach drawMiniSeal(seat)} aria-hidden="true"></canvas>
            {/if}
          </div>
          <span class="print-caption">{alias.surname}</span>
        </button>
      {/each}
    </aside>

    <!-- CENTER HERO: Shared Single-Source-of-Truth Diplomatic Passport Page -->
    <div
      class="passport-hero"
      style:transform={`rotate(-0.35deg) translateY(${pose.pagePress * 1.5}px)`}
    >
      <div class="leather-frame" style:background-image={`url(${leatherBg})`}>
        <div class="page-stack">
          <div class="passport-leaf" style:background-image={`url(${pageBg})`}>
            <PassportIdentityPage
              {palette}
              mode="forge"
              showHeader
              seat={activeSeat}
              {affiliation}
              initials={activeInitials}
              surname={activeAlias.surname}
              onSurnameChange={updateSurname}
              appearance={displayAppearance}
              previewingAppearance={Boolean(hoveredPreview)}
              occupation={activeOccupation}
              {previewOccupation}
              {specialization}
              stampDate={meta.stampDate}
              stampImpact={pose.stampImpact}
              {isSealed}
              onSealClick={toggleSeal}
              bind:photoMountEl={photoWellEl}
              bind:sealTargetEl
              bind:occWellEl
            />
          </div>
        </div>
      </div>
    </div>

    <!-- RIGHT WORKSPACE: Leather-Bound Wool-Felt Disguise Valise + Glassine Sticker Sheet + 3/4 Stamp Station -->
    <div class="forger-tools">
      <section
        class="valise-shell"
        style:background-image={`url(${valiseLeatherBg})`}
        aria-label="Disguise kit valise"
        {@attach feedback("DisguiseCase", () => ({ activeCategory, affiliation }))}
      >
        <span class="brass-cap tl" aria-hidden="true"></span>
        <span class="brass-cap tr" aria-hidden="true"></span>
        <span class="brass-cap bl" aria-hidden="true"></span>
        <span class="brass-cap br" aria-hidden="true"></span>

        <!-- Open Valise Lid Edge with Leather/Brass Index Pull-Tabs -->
        <div class="valise-lid">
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
                {@attach feedback("DisguiseCategoryTab", () => ({
                  category: cat.id,
                  active: activeCategory === cat.id,
                  equipped,
                }))}
              >
                <TracedIcon id={cat.icon} size="base" />
                <span>{TAB_LABELS[cat.id]}</span>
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
                <TracedIcon id="shuffle" size="base" />
              </button>
            {/snippet}
          </InspectSlip>
        </div>

        <!-- Woven Dark Wool-Felt Interior Baize -->
        <div class="valise-interior" style:background-image={`url(${feltBg})`}>
          {#if activeCategory === "base"}
            <!-- 1962 Darkroom 35mm Contact Sheet (Spoiler-Free: only unlocked frames exposed!) -->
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
              <div class="contact-grid" data-count={unlockedOptions.length}>
                {#each unlockedOptions as option, idx (option.id)}
                  {@const selected = activeAppearance.baseId === option.id}
                  <button
                    type="button"
                    class="contact-frame"
                    aria-pressed={selected}
                    aria-label={`Operative ${option.label}`}
                    onpointerenter={() => {
                      if (!selected) hoveredPreview = { category: "base", id: option.id };
                    }}
                    onpointerleave={() => {
                      if (hoveredPreview?.id === option.id) hoveredPreview = null;
                    }}
                    onclick={(e) => toggleLayer(option, e.currentTarget as HTMLElement)}
                    {@attach feedback("ContactFrame", () => ({
                      frame: `${String(idx + 1).padStart(2, "0")}A`,
                      id: option.id,
                      selected,
                    }))}
                  >
                    <span class="frame-num">{`${String(idx + 1).padStart(2, "0")}A`}</span>
                    <div class="contact-img-wrap">
                      {#if option.src}
                        <img src={option.src} alt="" />
                      {/if}
                    </div>
                    {#if selected}
                      <canvas class="grease-ring-canvas" {@attach drawGreaseRing} aria-hidden="true"></canvas>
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
            <!-- Open Woven Wool-Felt Disguise Tray sized cleanly to unlocked items (zero empty tile grid, zero prop clipping!) -->
            <div class="felt-compartments" data-count={unlockedOptions.length}>
              {#each unlockedOptions as option (option.id)}
                {@const worn = currentCategoryValue(activeCategory) === option.id}
                <button
                  type="button"
                  class="felt-well"
                  class:worn
                  aria-pressed={worn}
                  aria-label={worn ? `Remove ${option.label}` : `Wear ${option.label}`}
                  onpointerenter={() => {
                    if (!worn) hoveredPreview = { category: activeCategory, id: option.id };
                  }}
                  onpointerleave={() => {
                    if (hoveredPreview?.id === option.id) hoveredPreview = null;
                  }}
                  onclick={(e) => toggleLayer(option, e.currentTarget as HTMLElement)}
                  {@attach feedback("DisguiseCompartment", () => ({
                    category: activeCategory,
                    optionId: option.id,
                    worn,
                  }))}
                >
                  <div class="well-recess" class:worn-recess={worn}>
                    {#if option.src}
                      {#if worn}
                        <canvas
                          class="deboss-canvas"
                          {@attach drawFeltDeboss(option.src, option.id.length * 43 + activeCategory.length * 11)}
                          aria-hidden="true"
                        ></canvas>
                      {:else}
                        <img src={option.src} alt="" />
                      {/if}
                    {/if}
                  </div>
                  <span class="well-label">{option.label}{worn ? " · WORN" : ""}</span>
                </button>
              {/each}
            </div>
          {/if}
        </div>
      </section>

      <!-- Bottom Row: Waxy Glassine Occupation Sticker Sheet + Weighty 3/4 Stamp Station -->
      <div class="lower-bench">
        <section
          class="sticker-sheet"
          style:background-image={`url(${glassineBg})`}
          aria-label="Cover occupation stickers"
          {@attach feedback("OccupationStickerSheet", () => ({
            affiliation,
            selectedOccupation: activeOccupation.id,
          }))}
        >
          <div class="sheet-grid">
            {#each tierOccupations as occ, idx (occ.id)}
              {@const applied = activeOccupation.id === occ.id}
              {#if applied}
                <div
                  class="die-cut-sticker peeled"
                  aria-label={`${occ.name} (pasted on passport)`}
                  {@attach feedback("OccupationDieCut", () => ({
                    id: occ.id,
                    name: occ.name,
                    peeled: true,
                  }))}
                ></div>
              {:else}
                <InspectSlip
                  {palette}
                  compact
                  stamp={AFFILIATION_TOKENS[affiliation].label.toUpperCase()}
                  headline={occ.name}
                  placement="top"
                >
                  <p class="slip-copy"><RulesCopy text={occ.text} /></p>
                  {#snippet trigger()}
                    <button
                      type="button"
                      class="die-cut-sticker"
                      aria-pressed={false}
                      aria-label={`Apply ${occ.name}`}
                      style:background-image={`url(${stickerBg})`}
                      style:--cut-rot={`${(idx % 2 === 0 ? -1 : 1) * 0.9}deg`}
                      onpointerenter={() => {
                        hoveredOccId = occ.id;
                      }}
                      onpointerleave={() => {
                        if (hoveredOccId === occ.id) hoveredOccId = null;
                      }}
                      onclick={(e) => selectOccupation(occ.id, e.currentTarget as HTMLElement)}
                      {@attach feedback("OccupationDieCut", () => ({
                        id: occ.id,
                        name: occ.name,
                        peeled: false,
                      }))}
                    >
                      <InlineSymbol id={occupationRoleIcon(occ.id)} size="base" />
                      <strong>{occ.name}</strong>
                    </button>
                  {/snippet}
                </InspectSlip>
              {/if}
            {/each}
          </div>
        </section>

        <!-- Weighty 3/4-Perspective Open Hinged Brass Ink Pad & Turned-Wood Diplomatic Stamp -->
        <div
          class="stamp-station"
          class:needs-action={!isSealed}
          {@attach feedback("DeskStamp", () => ({ affiliation, sealed: isSealed, sealedCount }))}
        >
          <div class="stamp-props">
            <img
              class="ink-pad-prop"
              bind:this={inkPadEl}
              src={inkPadUrl}
              alt="Open hinged brass ink pad"
            />
            <button
              type="button"
              class="stamp-handle"
              class:awaiting={!isSealed}
              bind:this={stampHandleEl}
              aria-pressed={isSealed}
              aria-label={isSealed ? "Lift authorization seal" : "Authorize passport with wooden stamp"}
              style:transform={`translate(${pose.stampX}px, ${pose.stampY}px) rotate(${pose.stampRot}deg)`}
              onclick={toggleSeal}
              data-testid="forge-stamp-btn"
            >
              <img src={stampHandleUrl} alt="Turned-mahogany brass rubber stamp" />
            </button>
          </div>
          {#if live}
            <button
              type="button"
              class="stamp-commit-link"
              data-testid="forge-commit-btn"
              onclick={commitLiveAliases}
            >
              {allActiveSealed ? "Issue Passports" : "Authorize All"}
            </button>
          {/if}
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
        style:width={pxToRem(flightPath.width)}
        style:transform={`translate(${fx}px, ${fy}px) translate(-50%, -50%) scale(${1 + t * 0.16}) rotate(${t * 9}deg)`}
      />
    {/if}

    {#if flyingOccName && pose.stickerFlight > 0.04}
      {@const t = pose.stickerFlight}
      {@const fx = flightPath.endX + t * (flightPath.startX - flightPath.endX)}
      {@const fy = flightPath.endY + t * (flightPath.startY - flightPath.endY) - Math.sin(t * Math.PI) * 28}
      <div
        class="flying-sticker-card"
        style:width={pxToRem(flightPath.width)}
        style:background-image={`url(${stickerBg})`}
        style:transform={`translate(${fx}px, ${fy}px) translate(-50%, -50%) scale(${1 + t * 0.1}) rotate(${t * -6}deg)`}
        aria-hidden="true"
      >
        <strong>{flyingOccName}</strong>
      </div>
    {/if}
  </div>
</DeskSurface>

<style>
  .live-forge-bar {
    max-width: 82rem;
    margin: 0 auto var(--space-0-5);
    padding: 0 var(--space-4);
    display: flex;
    align-items: center;
    justify-content: flex-end;
  }

  .forge-bar-btn {
    padding: var(--space-1-5) var(--space-3);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .stamp-commit-link {
    margin-top: var(--space-1);
    padding: var(--space-1) var(--space-2-5);
    border: 1.2px solid color-mix(in srgb, var(--ink-passport-foil) 65%, transparent);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .stamp-commit-link:hover {
    background: var(--surface-blueprint-deep);
  }

  .forge-desk {
    position: relative;
    display: grid;
    grid-template-columns: 5.7rem minmax(22.4rem, 26.2rem) minmax(0, 1fr);
    gap: var(--space-3-5);
    align-items: center;
    min-height: clamp(31rem, calc(100vh - 9.8rem), 41rem);
    max-width: 82rem;
    margin-inline: auto;
    padding: var(--space-3) var(--space-4);
  }

  /* ── Left Seat Photographic Contact Prints ────────────────────────── */

  .seat-rail {
    display: grid;
    gap: var(--space-2);
    justify-items: center;
    align-content: center;
  }

  .seat-print {
    position: relative;
    width: 5.55rem;
    padding: var(--space-1) var(--space-1) var(--space-1);
    border: 1.5px solid color-mix(in srgb, var(--ink-paper) 42%, transparent);
    background: var(--surface-sticker);
    box-shadow: var(--shadow-slip);
    display: grid;
    gap: var(--space-0-5);
    justify-items: center;
    cursor: pointer;
    transform: rotate(var(--print-rot));
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .seat-print:hover {
    transform: rotate(0deg) translateX(4px) scale(1.03);
    box-shadow: var(--shadow-lifted);
  }

  /* Selection uses lift + straightening + deeper shadow (no --signal-attention yellow border!) */
  .seat-print[aria-pressed="true"] {
    transform: rotate(0deg) translateX(7px) scale(1.06);
    border-color: var(--ink-paper);
    box-shadow: var(--shadow-document);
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
    position: relative;
    width: 100%;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 50%, transparent);
  }

  .mini-ok-seal {
    position: absolute;
    right: 0.08rem;
    bottom: 0.08rem;
    width: 1.55rem;
    height: 1.55rem;
    background: color-mix(in srgb, var(--surface-sticker) 88%, transparent);
    border-radius: 50%;
    transform: rotate(-12deg);
    pointer-events: none;
  }

  .print-caption {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  /* ── Center Hero: Leather-Bound Diplomatic Passport Page ──────────── */

  .passport-hero {
    width: 100%;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .leather-frame {
    padding: var(--space-2-5);
    border-radius: 8px;
    background-size: 220px 220px;
    box-shadow: var(--shadow-document);
  }

  .page-stack {
    padding: 0 var(--space-1) var(--space-1) 0;
    background: var(--surface-map-margin);
    border-right: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    box-shadow: 2px 2px 0 color-mix(in srgb, var(--surface-manila-deep) 88%, transparent);
  }

  .passport-leaf {
    position: relative;
    background-size: cover;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 30%, transparent);
    overflow: hidden;
  }

  /* ── Right Workspace: Leather-Bound Wool-Felt Valise + Sheet + Stamp ── */

  .forger-tools {
    min-width: 0;
    display: grid;
    gap: var(--space-3);
    align-content: center;
  }

  .valise-shell {
    position: relative;
    min-width: 0;
    padding: var(--space-2-5) var(--space-2-5) var(--space-2-5);
    border-radius: 9px;
    border: 2.5px solid var(--ink-paper);
    outline: 1px dashed color-mix(in srgb, var(--ink-passport-foil) 46%, transparent);
    outline-offset: -6px;
    background-size: 220px 220px;
    box-shadow: var(--shadow-document);
    display: grid;
    gap: 0;
  }

  /* Brass luggage corner brackets framing the leather disguise valise */
  .brass-cap {
    position: absolute;
    width: 0.9rem;
    height: 0.9rem;
    border: 2.5px solid var(--ink-passport-foil);
    pointer-events: none;
  }

  .brass-cap.tl {
    top: var(--space-0-5);
    left: var(--space-0-5);
    border-right: 0;
    border-bottom: 0;
    border-top-left-radius: 5px;
  }

  .brass-cap.tr {
    top: var(--space-0-5);
    right: var(--space-0-5);
    border-left: 0;
    border-bottom: 0;
    border-top-right-radius: 5px;
  }

  .brass-cap.bl {
    bottom: var(--space-0-5);
    left: var(--space-0-5);
    border-right: 0;
    border-top: 0;
    border-bottom-left-radius: 5px;
  }

  .brass-cap.br {
    bottom: var(--space-0-5);
    right: var(--space-0-5);
    border-left: 0;
    border-top: 0;
    border-bottom-right-radius: 5px;
  }

  .valise-lid {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: var(--space-1-5);
    padding: var(--space-1) var(--space-1) 0;
    border-bottom: 2px solid color-mix(in srgb, var(--ink-passport-foil) 55%, var(--ink-paper) 45%);
    background: color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-radius: 5px 5px 0 0;
  }

  .valise-tabs {
    min-width: 0;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-1);
  }

  /* Leather & cloth index pull-tabs rising out of the open attaché case lid (zero dots, zero yellow fill!) */
  .valise-tab {
    position: relative;
    min-width: 0;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: var(--space-0-5);
    padding: var(--space-1-5) var(--space-0-5) var(--space-1);
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 34%, transparent);
    border-bottom: 0;
    border-radius: 5px 5px 0 0;
    background: color-mix(in srgb, var(--surface-liability) 76%, var(--surface-desk) 24%);
    color: var(--surface-manila);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    white-space: nowrap;
    cursor: pointer;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      background var(--duration-fast) var(--ease-mechanical);
  }

  .valise-tab:hover {
    color: var(--surface-map-margin);
    border-color: var(--ink-passport-foil);
  }

  .valise-tab[aria-selected="true"] {
    background: var(--surface-sticker);
    border-color: var(--ink-passport-foil);
    color: var(--ink-paper);
    transform: translateY(-2px);
    box-shadow: 0 -2px 6px color-mix(in srgb, var(--ink-paper) 42%, transparent);
  }

  .shuffle-icon-btn {
    width: 2.3rem;
    height: 2.3rem;
    margin-bottom: var(--space-0-5);
    padding: 0;
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 52%, transparent);
    border-radius: 4px;
    background: color-mix(in srgb, var(--surface-liability) 72%, var(--surface-desk) 28%);
    color: var(--ink-passport-foil);
    display: grid;
    place-items: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  .shuffle-icon-btn:hover {
    background: var(--surface-sticker);
    color: var(--ink-paper);
  }

  /* Continuous woven dark wool-felt baize interior (seamless cover across the entire tray with zero tile seam!) */
  .valise-interior {
    padding: var(--space-3);
    border-radius: 0 0 5px 5px;
    border: 1.5px solid var(--ink-paper);
    border-top: 0;
    background-size: cover;
    background-position: center;
    box-shadow: inset 0 7px 20px color-mix(in srgb, var(--ink-paper) 68%, transparent);
  }

  /* ── 1962 Darkroom 35mm Film Contact Sheet ────────────────────────── */

  .contact-sheet {
    background: color-mix(in srgb, var(--surface-valise-well) 86%, transparent);
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 28%, transparent);
    border-radius: 3px;
    padding: var(--space-1-5) var(--space-2);
    display: grid;
    gap: var(--space-1-5);
  }

  .film-sprockets {
    display: flex;
    justify-content: space-between;
    padding-inline: var(--space-1);
  }

  .film-sprockets span {
    width: 0.88rem;
    height: 0.42rem;
    border-radius: 1.5px;
    background: color-mix(in srgb, var(--surface-desk) 88%, var(--surface-manila) 12%);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 75%, transparent);
  }

  .contact-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .contact-grid[data-count="4"] {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding-inline: var(--space-5);
  }

  .contact-frame {
    position: relative;
    padding: var(--space-1) var(--space-1) var(--space-1);
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 22%, transparent);
    background: var(--surface-photo-backdrop-edge);
    display: grid;
    gap: var(--space-0-5);
    justify-items: center;
    cursor: pointer;
  }

  .contact-frame:hover {
    border-color: var(--ink-passport-foil);
  }

  .frame-num {
    justify-self: start;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-xs);
    font-weight: 700;
    color: var(--ink-passport-foil);
    letter-spacing: 0.06em;
  }

  .contact-img-wrap {
    position: relative;
    width: 5.8rem;
    height: 6.75rem;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background: var(--surface-photo-backdrop);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 65%, transparent);
    overflow: hidden;
  }

  .contact-img-wrap img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 12%;
  }

  .grease-ring-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  /* ── Open Woven Wool-Felt Cradle Compartments (Sized to Unlocked Items, Zero Box Borders, Zero Clipping!) ── */

  .felt-compartments {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: var(--space-3);
    min-height: 15.8rem;
  }

  .felt-well {
    flex: 0 1 calc(33.33% - 0.5rem);
    min-width: 0;
    position: relative;
    padding: var(--space-1-5) var(--space-1-5) var(--space-1);
    border: 0;
    border-radius: 12px;
    background: transparent;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    cursor: pointer;
    transition:
      background var(--duration-fast) var(--ease-mechanical),
      transform var(--duration-fast) var(--ease-mechanical);
  }

  .felt-compartments[data-count="2"] .felt-well {
    flex: 0 1 calc(46% - 0.4rem);
    padding: var(--space-2-5) var(--space-2-5) var(--space-2);
  }

  .felt-compartments[data-count="4"] .felt-well {
    flex: 0 1 calc(44% - 0.4rem);
  }

  .felt-well:hover {
    transform: translateY(-3px);
  }

  .felt-well:hover .well-recess img {
    filter: drop-shadow(0 10px 14px color-mix(in srgb, var(--ink-paper) 82%, transparent)) brightness(1.05);
  }

  .felt-well.worn {
    background: transparent;
  }

  .felt-well.worn:hover {
    transform: translateY(-2px);
  }

  /* Flex centering + explicit height + min-height: 0 guarantees tall props (Leica, Crest Pin, Van Dyke, Ushanka) NEVER clip */
  .well-recess {
    position: relative;
    width: 100%;
    height: 6.4rem;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    overflow: hidden;
  }

  .felt-compartments[data-count="2"] .well-recess {
    height: 11.4rem;
  }

  .well-recess img {
    display: block;
    width: 100%;
    height: 100%;
    max-width: 86%;
    max-height: 86%;
    min-height: 0;
    object-fit: contain;
    filter: drop-shadow(0 6px 10px color-mix(in srgb, var(--ink-paper) 72%, transparent));
    transition: filter var(--duration-fast) var(--ease-mechanical);
  }

  .deboss-canvas {
    display: block;
    width: 100%;
    height: 100%;
    max-width: 92%;
    max-height: 92%;
    min-height: 0;
    object-fit: contain;
  }

  .well-label {
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--surface-manila);
    white-space: nowrap;
  }

  .felt-well.worn .well-label {
    color: var(--ink-passport-foil);
  }

  /* ── Lower Bench: Glassine Sticker Sheet + Weighty 3/4 Stamp Station ── */

  .lower-bench {
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-2-5);
    align-items: end;
  }

  .sticker-sheet {
    min-width: 0;
    padding: var(--space-2) var(--space-2) var(--space-2);
    border-radius: 5px;
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 45%, transparent);
    background-size: cover;
    box-shadow: var(--shadow-slip);
    display: grid;
  }

  .sheet-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .sheet-grid :global(.inspect-anchor) {
    width: 100%;
    display: block;
    min-width: 0;
  }

  /* Rounded die-cut paper-grained occupation sticker (no SaaS left bar!) */
  .die-cut-sticker {
    width: 100%;
    min-width: 0;
    min-height: 2.65rem;
    padding: var(--space-1) var(--space-2);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    outline: 1px solid color-mix(in srgb, var(--ink-paper) 14%, transparent);
    outline-offset: -3px;
    border-radius: 5px;
    background-size: cover;
    color: var(--ink-paper);
    box-shadow: 0 2px 4px color-mix(in srgb, var(--ink-paper) 28%, transparent);
    display: flex;
    align-items: center;
    gap: var(--space-1-5);
    text-align: left;
    cursor: pointer;
    transform: rotate(var(--cut-rot));
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .die-cut-sticker:hover:not(.peeled) {
    transform: rotate(0deg) translateY(-2px);
    box-shadow: var(--shadow-lifted);
  }

  .die-cut-sticker strong {
    min-width: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    line-height: 1.14;
    overflow-wrap: break-word;
  }

  /* True empty glossy release-backing cutout window with zero ghost text */
  .die-cut-sticker.peeled {
    border: 1.4px dashed color-mix(in srgb, var(--ink-paper) 38%, transparent);
    outline: none;
    background: color-mix(in srgb, var(--surface-map-margin) 22%, transparent);
    box-shadow: inset 0 2px 6px color-mix(in srgb, var(--ink-paper) 18%, transparent);
    transform: rotate(0deg);
    cursor: default;
  }

  .stamp-station {
    display: grid;
    justify-items: center;
  }

  .stamp-props {
    display: flex;
    align-items: flex-end;
    gap: var(--space-1-5);
  }

  .ink-pad-prop {
    display: block;
    width: 6.1rem;
    height: auto;
    pointer-events: none;
  }

  .stamp-handle {
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    z-index: var(--z-pick);
    transition: filter var(--duration-fast) var(--ease-mechanical);
  }

  .stamp-handle.awaiting {
    filter: drop-shadow(0 0 8px color-mix(in srgb, var(--signal-attention) 58%, transparent));
  }

  .stamp-handle:hover {
    filter: drop-shadow(0 0 12px color-mix(in srgb, var(--signal-attention) 82%, transparent));
  }

  .stamp-handle img {
    display: block;
    width: 7.8rem;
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

  .flying-sticker-card {
    position: absolute;
    left: 0;
    top: 0;
    z-index: var(--z-flight);
    pointer-events: none;
    padding: var(--space-2) var(--space-2-5);
    border-radius: 5px;
    background-size: cover;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 38%, transparent);
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 800;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .slip-copy {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.32;
  }

  /* ── 1280×720 Laptop Compact Scale (Keep Portrait Big, Rules >= 13px, Labels >= 11.5px!) ── */

  @media (max-height: 780px), (max-width: 1340px) {
    .live-forge-bar {
    max-width: 82rem;
    margin: 0 auto var(--space-0-5);
    padding: 0 var(--space-4);
    display: flex;
    align-items: center;
    justify-content: flex-end;
  }

  .forge-bar-btn {
    padding: var(--space-1-5) var(--space-3);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .stamp-commit-link {
    margin-top: var(--space-1);
    padding: var(--space-1) var(--space-2-5);
    border: 1.2px solid color-mix(in srgb, var(--ink-passport-foil) 65%, transparent);
    background: color-mix(in srgb, var(--surface-desk) 88%, transparent);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .stamp-commit-link:hover {
    background: var(--surface-blueprint-deep);
  }

  .forge-desk {
      grid-template-columns: 4.9rem minmax(20.2rem, 22rem) minmax(0, 1fr);
      gap: var(--space-2-5);
      min-height: clamp(27rem, calc(100vh - 9.2rem), 34.5rem);
      padding: var(--space-2) var(--space-3);
    }

    .seat-rail {
      gap: var(--space-2);
    }

    .seat-print {
      width: 4.75rem;
      padding: var(--space-0-5) var(--space-0-5) var(--space-1);
    }

    .leather-frame {
      padding: var(--space-2);
    }

    .valise-shell {
      padding: var(--space-1-5) var(--space-2) var(--space-2);
    }

    .valise-tab {
      padding: var(--space-1) var(--space-0-5) var(--space-1);
      font-size: var(--font-size-control);
    }

    .valise-interior {
      padding: var(--space-2);
    }

    .felt-compartments {
      min-height: 11.8rem;
      gap: var(--space-2);
    }

    .well-recess {
      height: 4.8rem;
    }

    .felt-compartments[data-count="2"] .well-recess {
      height: 8.6rem;
    }

    .contact-img-wrap {
      width: 4.8rem;
      height: 5.05rem;
    }

    .sticker-sheet {
      padding: var(--space-1-5) var(--space-1-5) var(--space-1-5);
    }

    .die-cut-sticker {
      min-height: 2.35rem;
      padding: var(--space-1) var(--space-1-5);
      gap: var(--space-1);
    }

    .die-cut-sticker strong {
      font-size: var(--font-size-xs);
    }

    .ink-pad-prop {
      width: 4.7rem;
    }

    .stamp-handle img {
      width: 6.2rem;
    }
  }
</style>
