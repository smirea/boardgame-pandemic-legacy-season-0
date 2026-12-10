<script lang="ts">
  import { pack, type Affiliation, type PassportColor } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { agentRoster, preloadAppearanceAssets } from "#lib/agents/identity.svelte.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { AFFILIATION_TOKENS, REGION_TOKENS, inkOn } from "#lib/design/tokens.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintPassportCover, type CoverIdentity } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import {
    bookGutterTextureUrl,
    leatherTextureUrl,
    paperTextureUrl,
    passportPageTextureUrl,
    stickerPaperTextureUrl,
  } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
  import PassportIdentityPage from "./PassportIdentityPage.svelte";
  import {
    PASSPORT_PRESETS,
    UNLOCKED_BY_ERA,
    VISA_STAMPS_PER_PAGE,
    burnPipIndex,
    getAsset,
    getCoverTrack,
    getLiability,
    getOccupation,
    getSpecialization,
    missingCitiesByRegion,
    paintContactStrike,
    paintPenCrossCanvas,
    paintSingleVisaStamp,
    visaStampPlacement,
    type PassportEra,
    type TravelStamp,
  } from "./passportData.ts";

  type Props = {
    palette: Palette;
    seat?: PassportColor;
    era?: PassportEra;
    activeAffiliation?: Affiliation;
    coverScratched?: number;
    contactCrossedOut?: boolean;
    chronicInfections?: number;
    showTempAlias?: boolean;
    pageMode?: "dossier" | "visas";
    extraStamps?: readonly TravelStamp[];
  };

  let {
    palette,
    seat = "green",
    era = "august",
    activeAffiliation = $bindable("allied"),
    coverScratched = $bindable(2),
    contactCrossedOut = $bindable(false),
    chronicInfections = 1,
    showTempAlias = $bindable(false),
    pageMode = $bindable("dossier"),
    extraStamps = [],
  }: Props = $props();

  const unlockedAffiliations = $derived(UNLOCKED_BY_ERA[era]);
  // Object permanence: the currently open booklet leaves the closed stack on the left.
  const closedAffiliations = $derived(unlockedAffiliations.filter((aff) => aff !== activeAffiliation));
  const hasLeftRail = $derived(closedAffiliations.length > 0 || chronicInfections > 0 || showTempAlias);

  $effect(() => {
    if (!unlockedAffiliations.includes(activeAffiliation)) {
      activeAffiliation = unlockedAffiliations[0]!;
    }
  });

  const rosterIdentity = $derived(agentRoster[seat]);
  const liveAlias = $derived(rosterIdentity.aliases[activeAffiliation]);
  const dossier = $derived(PASSPORT_PRESETS[seat][activeAffiliation]);
  const occupation = $derived(getOccupation(liveAlias.occupationId));
  const specialization = $derived(era === "january" ? null : getSpecialization(dossier.specializationId));

  const coverTrack = $derived(getCoverTrack(seat, activeAffiliation));
  const burnAt = $derived(burnPipIndex(coverTrack));
  const effectiveScratched = $derived(Math.min(coverScratched, coverTrack.length));
  const isBurned = $derived(effectiveScratched >= burnAt);

  // Track which affiliations have been burned for this seat so closed covers carry their crimson BURNED stamp.
  let burnedAffiliations = $state<Partial<Record<Affiliation, boolean>>>({});
  $effect(() => {
    void seat;
    burnedAffiliations = {};
  });
  $effect(() => {
    if (isBurned && !burnedAffiliations[activeAffiliation]) {
      burnedAffiliations = { ...burnedAffiliations, [activeAffiliation]: true };
    } else if (!isBurned && burnedAffiliations[activeAffiliation]) {
      burnedAffiliations = { ...burnedAffiliations, [activeAffiliation]: false };
    }
  });

  const initials = $derived(
    rosterIdentity.given
      .split(" ")
      .filter(Boolean)
      .map((part) => `${part[0]}.`)
      .join(" "),
  );

  let suitcaseChecked = $state(1);
  let visaPageIndex = $state(0);
  let scratchingPip = $state<number | null>(null);
  let wipingPip = $state<number | null>(null);
  let rubProgress = $state<Record<number, number>>({});
  let lastPointer = $state<{ x: number; y: number } | null>(null);
  let dragDistance = $state(0);
  let activeTimerIds: ReturnType<typeof setTimeout>[] = [];

  function scheduleAction(fn: () => void, ms: number) {
    if (typeof window !== "undefined" && prefersReducedMotion()) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      activeTimerIds = activeTimerIds.filter((t) => t !== id);
      fn();
    }, ms);
    activeTimerIds.push(id);
  }

  onDestroy(() => {
    for (const id of activeTimerIds) clearTimeout(id);
    activeTimerIds = [];
  });

  $effect(() => {
    void seat;
    void activeAffiliation;
    const suitcase = dossier.assets.find((a) => a.assetId === "suitcase-full-of-money");
    suitcaseChecked = suitcase?.checkedBoxes ?? 0;
    visaPageIndex = 0;
    rubProgress = {};
    wipingPip = null;
  });

  let prevScratched = -1;
  $effect(() => {
    const threshold = effectiveScratched;
    if (prevScratched === threshold) return;
    prevScratched = threshold;
    let dirty = false;
    const cleaned: Record<number, number> = {};
    for (const [key, val] of Object.entries(rubProgress)) {
      const idx = Number(key);
      if (idx < threshold) {
        cleaned[idx] = val;
      } else {
        dirty = true;
      }
    }
    if (dirty) rubProgress = cleaned;
    if (wipingPip !== null && wipingPip < threshold) {
      wipingPip = null;
    }
  });

  const allStamps = $derived([...dossier.stamps, ...extraStamps]);
  const totalBoardCities = pack.cities.length;
  const stampPageCount = $derived(Math.max(1, Math.ceil(allStamps.length / VISA_STAMPS_PER_PAGE)));
  const stampPages = $derived(Array.from({ length: stampPageCount }, (_, i) => i));
  const totalVisaPages = $derived(stampPageCount + 1);
  const clampedVisaPage = $derived(Math.min(visaPageIndex, totalVisaPages - 1));
  const isMissingCitiesPage = $derived(clampedVisaPage === stampPageCount);
  const activeVisaStamps = $derived(
    allStamps.slice(clampedVisaPage * VISA_STAMPS_PER_PAGE, (clampedVisaPage + 1) * VISA_STAMPS_PER_PAGE),
  );
  const missingByRegion = $derived(missingCitiesByRegion(allStamps));
  const missingTotal = $derived(missingByRegion.reduce((sum, r) => sum + r.missing.length, 0));

  // Pad printed wells cleanly to 3 asset slots + 2 liability slots matching the physical passport
  const assetWells = $derived([dossier.assets[0] ?? null, dossier.assets[1] ?? null, dossier.assets[2] ?? null]);
  const liabilityWells = $derived([dossier.liabilities[0] ?? null, dossier.liabilities[1] ?? null]);

  const stage = new Stage();
  stage.add("booklet", {
    swapSlide: 0,
    burnStamp: 0,
    contactStrike: 0,
    pagePeel: 0,
    stampDrop: 1,
    scratchAnim: 1,
  });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);

  let prevAff: Affiliation | null = null;
  $effect(() => {
    const aff = activeAffiliation;
    if (prevAff && prevAff !== aff) {
      stage.play({
        name: `Close ${prevAff} and throw open ${aff} diplomatic passport`,
        steps: [
          { move: "booklet", to: { swapSlide: 1 }, ms: 1, ease: "linear" },
          { move: "booklet", to: { swapSlide: 0 }, ms: 290, ease: "settle" },
        ],
      });
    }
    prevAff = aff;
  });

  $effect(() => {
    const target = isBurned ? 1 : 0;
    stage.play({
      name: isBurned ? "Slam ALIAS BURNED rubber stamp" : "Clear burned stamp",
      steps: [{ move: "booklet", to: { burnStamp: target }, ms: isBurned ? 220 : 140, ease: "drop" }],
    });
    if (isBurned) showTempAlias = true;
  });

  $effect(() => {
    const target = contactCrossedOut ? 1 : 0;
    stage.play({
      name: contactCrossedOut ? "Strike out murdered contact (D139)" : "Restore contact slot",
      steps: [{ move: "booklet", to: { contactStrike: target }, ms: contactCrossedOut ? 320 : 140, ease: "glide" }],
    });
  });

  const pose = $derived(
    stage.poses.booklet ?? { swapSlide: 0, burnStamp: 0, contactStrike: 0, pagePeel: 0, stampDrop: 1, scratchAnim: 1 },
  );

  function flipRightPage() {
    const next = pageMode === "dossier" ? "visas" : "dossier";
    stage.play({
      name: next === "visas" ? "Peel and turn passport page to Visa Stamps" : "Turn passport page to Assets",
      steps: [
        { move: "booklet", to: { pagePeel: 1 }, ms: 150, ease: "snap" },
        { mark: "page-swap" },
        { move: "booklet", to: { pagePeel: 0 }, ms: 190, ease: "settle" },
      ],
    });
    scheduleAction(() => {
      pageMode = next;
    }, 150);
  }

  let prevExtraCount = 0;
  $effect(() => {
    const count = extraStamps.length;
    if (count > prevExtraCount) {
      const latest = extraStamps[count - 1];
      const targetStampPage = Math.max(0, Math.ceil((dossier.stamps.length + count) / VISA_STAMPS_PER_PAGE) - 1);
      if (!isMissingCitiesPage) visaPageIndex = targetStampPage;
      stage.play({
        name: `Stamp ${latest?.city ?? "border"} entry visa`,
        steps: [
          { move: "booklet", to: { stampDrop: 1.4 }, ms: 1, ease: "linear" },
          { move: "booklet", to: { stampDrop: 1 }, ms: 220, ease: "drop" },
        ],
      });
    }
    prevExtraCount = count;
  });

  function turnVisaPage(nextIdx: number) {
    const clamped = Math.max(0, Math.min(totalVisaPages - 1, nextIdx));
    if (clamped === clampedVisaPage) return;
    stage.play({
      name: `Turn passport visa leaf to page ${clamped + 1}`,
      steps: [
        { move: "booklet", to: { pagePeel: 1 }, ms: 120, ease: "snap" },
        { move: "booklet", to: { pagePeel: 0 }, ms: 160, ease: "settle" },
      ],
    });
    scheduleAction(() => {
      visaPageIndex = clamped;
    }, 115);
  }

  // Forward-only sequential coin-rub scratch (never rewinds an open pip or scratches past a burned alias!)
  function beginScratch(idx: number, e: PointerEvent) {
    if (isBurned || idx !== effectiveScratched) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    scratchingPip = idx;
    lastPointer = { x: e.clientX, y: e.clientY };
    dragDistance = 0;
    const startRub = Math.max(rubProgress[idx] ?? 0, 0.14);
    rubProgress = { ...rubProgress, [idx]: startRub };
  }

  function continueScratch(idx: number, e: PointerEvent) {
    if (isBurned || scratchingPip !== idx || e.buttons === 0 || !lastPointer) return;
    const stepDist = Math.hypot(e.clientX - lastPointer.x, e.clientY - lastPointer.y);
    lastPointer = { x: e.clientX, y: e.clientY };
    dragDistance += stepDist;
    // Requires ~2-3 coin strokes (~78px) to rub off metallic foil
    const next = Math.min(1, (rubProgress[idx] ?? 0.14) + stepDist / 78);
    rubProgress = { ...rubProgress, [idx]: next };
    if (next >= 0.92 && idx === effectiveScratched) {
      scratchingPip = null;
      lastPointer = null;
      coverScratched = idx + 1;
      stage.play({
        name: `Scratch metallic cover foil pip ${idx + 1}`,
        steps: [{ move: "booklet", to: { scratchAnim: 1 }, ms: 140, ease: "settle" }],
      });
    }
  }

  function endScratch(idx: number) {
    if (scratchingPip !== idx) return;
    const wasTap = dragDistance < 8;
    scratchingPip = null;
    lastPointer = null;
    if (wasTap && !isBurned && idx === effectiveScratched) {
      const startFrom = rubProgress[idx] ?? 0.14;
      if (stage.poses.booklet) stage.poses.booklet.scratchAnim = startFrom;
      wipingPip = idx;
      stage.play({
        name: `Scratch metallic cover foil pip ${idx + 1}`,
        steps: [{ move: "booklet", to: { scratchAnim: 1 }, ms: 260, ease: "glide" }],
      });
      scheduleAction(() => {
        if (wipingPip === idx) wipingPip = null;
        if (effectiveScratched === idx) coverScratched = idx + 1;
      }, 260);
    }
  }

  function scratchByKeyboard(idx: number, e: KeyboardEvent) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (isBurned || idx !== effectiveScratched) return;
    const startFrom = rubProgress[idx] ?? 0.14;
    if (stage.poses.booklet) stage.poses.booklet.scratchAnim = startFrom;
    wipingPip = idx;
    stage.play({
      name: `Scratch metallic cover foil pip ${idx + 1}`,
      steps: [{ move: "booklet", to: { scratchAnim: 1 }, ms: 260, ease: "glide" }],
    });
    scheduleAction(() => {
      if (wipingPip === idx) wipingPip = null;
      if (effectiveScratched === idx) coverScratched = idx + 1;
    }, 260);
  }

  function coverDataUrl(aff: Affiliation): string {
    const alias = rosterIdentity.aliases[aff];
    const preset = PASSPORT_PRESETS[seat][aff];
    const coverIdentity: CoverIdentity = {
      surname: alias.surname,
      given: rosterIdentity.given,
      trade: getOccupation(alias.occupationId).name,
      born: rosterIdentity.born,
      marks: rosterIdentity.marks,
      affiliation: aff,
      serial: alias.serial,
      visas: preset.stamps.slice(0, 2).map((s) => [s.city, s.date] as [string, string]),
    };
    return paintPassportCover(palette, seat, coverIdentity, {
      burned: Boolean(burnedAffiliations[aff]),
    }).toDataURL("image/png");
  }

  const coverUrls = $derived(
    Object.fromEntries(closedAffiliations.map((aff) => [aff, coverDataUrl(aff)])) as Partial<
      Record<Affiliation, string>
    >,
  );

  $effect(() => {
    void preloadAppearanceAssets(liveAlias.appearance);
  });

  const leatherBg = $derived(leatherTextureUrl(palette, activeAffiliation));
  const sharedCaseLeatherBg = $derived(leatherTextureUrl(palette, "neutral"));
  const pageBg = $derived(
    passportPageTextureUrl(palette, activeAffiliation, seat.length * 19 + activeAffiliation.length * 7),
  );
  const gutterBg = $derived(bookGutterTextureUrl(palette));
  const stickerBg = $derived(stickerPaperTextureUrl(palette, 37));
  const liabilityPaperBg = $derived(paperTextureUrl(palette, "liability", { seed: 73 }));

  function drawStrikeCanvas(node: HTMLCanvasElement) {
    const width = Math.max(240, node.clientWidth || 320);
    const height = Math.max(58, node.clientHeight || 72);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    node.width = width * dpr;
    node.height = height * dpr;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintContactStrike(ctx, palette, width, height, pose.contactStrike);
  }

  function drawPenCross(boxIdx: number) {
    return (node: HTMLCanvasElement) => {
      const size = 24;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      node.width = size * dpr;
      node.height = size * dpr;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintPenCrossCanvas(ctx, palette, size, boxIdx * 13 + 7);
    };
  }

  function drawVisaStamp(stamp: TravelStamp, idx: number) {
    return (node: HTMLCanvasElement) => {
      const w = 168;
      const h = 104;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      node.width = w * dpr;
      node.height = h * dpr;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintSingleVisaStamp(ctx, palette, stamp, clampedVisaPage * 17 + idx + seat.length * 5, w, h);
    };
  }
</script>

<!-- Hidden shared SVG defs for mandatory region geometric patterns on Liability region badges -->
<svg class="pattern-defs" width="0" height="0" aria-hidden="true">
  <defs>
    <RegionPatternDefs prefix="pass" />
  </defs>
</svg>

<DeskSurface {palette} padded={false}>
  <div
    class="passport-desk"
    class:single-booklet={!hasLeftRail}
    {@attach feedback("PassportBooklet", () => ({
      seat,
      era,
      activeAffiliation,
      coverScratched: effectiveScratched,
      pageMode,
      isBurned,
    }))}
  >
    <!-- Left Rail: Unburied Closed Other Booklets + D105 Case Strap (only when >0) + Clipped Temp Alias -->
    {#if hasLeftRail}
      <aside class="booklet-rail" aria-label="Closed agent passports and case">
        {#if closedAffiliations.length > 0}
          <div
            class="booklet-stack"
            {@attach feedback("PassportCoverStack", () => ({
              closed: closedAffiliations,
              activeAffiliation,
            }))}
          >
            {#each closedAffiliations as aff, idx (aff)}
              <button
                type="button"
                class="leather-booklet"
                aria-label={`Switch to ${aff} diplomatic passport`}
                style:--stack-tilt={`${(idx === 0 ? -1 : 1) * 4.5}deg`}
                style:--stack-x={`${(idx === 0 ? -1 : 1) * 8}px`}
                onclick={() => (activeAffiliation = aff)}
                {@attach feedback("PassportCover", () => ({ affiliation: aff, seat }))}
              >
                <img src={coverUrls[aff]} alt={`${aff} diplomatic passport cover`} />
              </button>
            {/each}
          </div>
        {/if}

        <!-- Spoiler-free D105 Shared Case Strap (only visible once at least 1 Chronic Infection is attached!) -->
        {#if era === "august" && chronicInfections > 0}
          <div
            class="shared-case"
            style:background-image={`url(${sharedCaseLeatherBg})`}
            {@attach feedback("SharedCase", () => ({ chronicInfections }))}
          >
            <span class="case-stamp">D105</span>
            <div class="infection-pips" aria-label={`${chronicInfections} chronic infection stickers`}>
              {#each [0, 1, 2] as idx (idx)}
                {@const active = idx < chronicInfections}
                <InspectSlip
                  {palette}
                  compact
                  stamp="DEBRIEF 105"
                  headline={active ? "Chronic Infection" : "Clear Case Slot"}
                  tone={active ? "refusal" : "normal"}
                  placement="top"
                >
                  <p class="slip-copy">
                    {active
                      ? `On Relapse: draw ${chronicInfections * 2} Symptom cards across all passports.`
                      : "Uninfected leather case slot."}
                  </p>
                  {#snippet trigger()}
                    <span class="infection-slot" data-active={active}>
                      {#if active}
                        <InlineSymbol id="medusa" size="0.96rem" />
                      {/if}
                    </span>
                  {/snippet}
                </InspectSlip>
              {/each}
            </div>
          </div>
        {/if}

        <!-- Compact Paper-Clipped Temporary Alias Fallback Card -->
        {#if showTempAlias}
          <InspectSlip {palette} compact stamp="FALLBACK" headline="Temporary Alias" placement="top">
            <p class="slip-copy">Zero cover pips: lose cover → discard 1 card instead.</p>
            {#snippet trigger()}
              <div class="temp-alias-bay" {@attach feedback("TemporaryAliasSlip", () => ({ seat }))}>
                <PaperSheet {palette} stock="manila" tilt={-1.6} seed={71}>
                  <div class="temp-inner">
                    <div class="temp-head">
                      <InlineSymbol id="cover" size="0.9rem" />
                      <strong>TEMP ALIAS</strong>
                    </div>
                    <span class="temp-sub">0 cover · −1 card</span>
                  </div>
                </PaperSheet>
              </div>
            {/snippet}
          </InspectSlip>
        {/if}
      </aside>
    {/if}

    <!-- Main 2-Page Open Grained-Leather Diplomatic Passport Spread -->
    <div
      class="spread-frame"
      style:transform={`translateX(${pose.swapSlide * -18}px) translateY(${pose.swapSlide * 6}px) rotate(${-0.25 + pose.swapSlide * 1.8}deg)`}
      {@attach feedback("PassportSpread", () => ({
        seat,
        affiliation: activeAffiliation,
        pageMode,
        isBurned,
      }))}
    >
      <div class="leather-binding" style:background-image={`url(${leatherBg})`}>
        <div class="book-block">
          <div class="spread-pages" style:background-image={`url(${pageBg})`}>
            <!-- Unified Full-Bleed Diplomatic Header Band (ONE serial right-aligned, no redundant page titles!) -->
            <header
              class="spread-header"
              data-affiliation={activeAffiliation}
              {@attach feedback("PassportHeader", () => ({
                affiliation: activeAffiliation,
                seat,
                serial: liveAlias.serial,
              }))}
            >
              <div class="header-half left-half">
                <span class="seat-wedge" style:--seat-col={`var(--seat-${seat})`} aria-hidden="true"></span>
                <InlineSymbol id={activeAffiliation} size="1.3rem" />
                <strong>{AFFILIATION_TOKENS[activeAffiliation].label.toUpperCase()} PASSPORT</strong>
              </div>
              <div class="header-half right-half">
                <span class="header-serial">{liveAlias.serial}</span>
              </div>
            </header>

            <!-- Canvas-painted open-book gutter shadow, page bowing & 4 stitched linen threads -->
            <div class="book-gutter" style:background-image={`url(${gutterBg})`} aria-hidden="true"></div>

            <!-- LEFT PAGE: Shared Single-Source-of-Truth Identity Page -->
            <PassportIdentityPage
              {palette}
              mode="booklet"
              {seat}
              affiliation={activeAffiliation}
              {initials}
              surname={liveAlias.surname}
              serial={liveAlias.serial}
              {occupation}
              {specialization}
              {coverTrack}
              {effectiveScratched}
              {isBurned}
              burnStamp={pose.burnStamp}
              {wipingPip}
              scratchAnim={pose.scratchAnim}
              {rubProgress}
              onPipPointerDown={beginScratch}
              onPipPointerMove={continueScratch}
              onPipPointerUp={endScratch}
              onPipKeyDown={scratchByKeyboard}
            />

            <!-- RIGHT PAGE: Full-Height 3 Asset Wells + 2 Liability Bars OR Scattered Organic Visa Stamps -->
            <section
              class="right-page"
              class:visas-mode={pageMode === "visas"}
              aria-label={pageMode === "visas" ? "Visa travel stamps page" : "Assets and liabilities page"}
              {@attach feedback("DossierPage", () => ({
                pageMode,
                assetCount: dossier.assets.length,
                liabilityCount: dossier.liabilities.length,
                stampCount: allStamps.length,
              }))}
            >
              {#if pageMode === "dossier"}
                <div class="dossier-wells">
                  <!-- 3 Printed Dashed Rounded Asset Wells spanning the upper ~58% -->
                  {#each assetWells as slot, idx (slot?.assetId ?? `empty-asset-${idx}`)}
                    <div class="printed-asset-well">
                      {#if slot}
                        {@const def = getAsset(slot.assetId)}
                        {@const isContact = def.category === "contact"}
                        {@const isMurdered = isContact && contactCrossedOut}
                        {#if isContact}
                          <button
                            type="button"
                            class="glued-asset contact-action"
                            data-murdered={isMurdered}
                            aria-pressed={isMurdered}
                            style:background-image={`url(${stickerBg})`}
                            style:--sticker-rot={`${(idx % 2 === 0 ? -1 : 1) * 0.42}deg`}
                            onclick={() => (contactCrossedOut = !contactCrossedOut)}
                            {@attach feedback("AssetSticker", () => ({
                              id: slot.assetId,
                              category: def.category,
                              city: slot.city ?? null,
                              murdered: isMurdered,
                            }))}
                          >
                            <div class="slot-header">
                              <span class="asset-title">
                                <InlineSymbol id="agent" size="1rem" />
                                <strong>{def.name}</strong>
                                {#if slot.city}
                                  <em class="city-postmark">{slot.city}</em>
                                {/if}
                              </span>
                            </div>
                            <p class="slot-rules"><RulesCopy text={def.text} /></p>
                            {#if pose.contactStrike > 0.02}
                              <canvas class="strike-canvas" {@attach drawStrikeCanvas} aria-hidden="true"></canvas>
                            {/if}
                          </button>
                        {:else}
                          <div
                            class="glued-asset"
                            style:background-image={`url(${stickerBg})`}
                            style:--sticker-rot={`${(idx % 2 === 0 ? -1 : 1) * 0.42}deg`}
                            {@attach feedback("AssetSticker", () => ({
                              id: slot.assetId,
                              category: def.category,
                              city: slot.city ?? null,
                              checkedBoxes: def.maxBoxes ? suitcaseChecked : null,
                            }))}
                          >
                            <div class="slot-header">
                              <span class="asset-title">
                                {#if def.category === "visa"}
                                  <TracedIcon id="visa" size="1.04rem" />
                                {:else}
                                  <InlineSymbol id="cover" size="0.98rem" />
                                {/if}
                                <strong>{def.name}</strong>
                                {#if slot.city}
                                  <em class="city-postmark">{slot.city}</em>
                                {/if}
                              </span>
                            </div>
                            <p class="slot-rules"><RulesCopy text={def.text} /></p>
                            {#if def.maxBoxes}
                              <div
                                class="suitcase-row"
                                role="group"
                                aria-label="Suitcase Full of Money charges"
                                {@attach feedback("SuitcaseCharges", () => ({
                                  used: suitcaseChecked,
                                  remaining: 3 - suitcaseChecked,
                                }))}
                              >
                                {#each [0, 1, 2] as boxIdx (boxIdx)}
                                  {@const used = boxIdx < suitcaseChecked}
                                  <button
                                    type="button"
                                    class="money-box"
                                    aria-label={`Suitcase charge ${boxIdx + 1} of 3 (${used ? "checked" : "unchecked"})`}
                                    aria-pressed={used}
                                    onclick={() =>
                                      (suitcaseChecked = boxIdx + 1 === suitcaseChecked ? boxIdx : boxIdx + 1)}
                                  >
                                    {#if used}
                                      <canvas class="pen-cross" {@attach drawPenCross(boxIdx)} aria-hidden="true"></canvas>
                                    {/if}
                                  </button>
                                {/each}
                              </div>
                            {/if}
                          </div>
                        {/if}
                      {/if}
                      <span class="well-caption">ASSET</span>
                    </div>
                  {/each}

                  <!-- 2 Rich Dark-Brown Liability Bars spanning the lower ~42% -->
                  {#each liabilityWells as slot, idx (slot?.liabilityId ?? `empty-liab-${idx}`)}
                    {#if slot}
                      {@const def = getLiability(slot.liabilityId)}
                      <div
                        class="liability-strip"
                        style:background-image={`url(${liabilityPaperBg})`}
                        {@attach feedback("LiabilityStrip", () => ({
                          id: slot.liabilityId,
                          region: slot.region ?? null,
                        }))}
                      >
                        <div class="liability-head">
                          <strong>{def.name}</strong>
                          {#if slot.region}
                            {@const regColor = palette.region[slot.region].color}
                            <span
                              class="region-badge"
                              style:background-color={regColor}
                              style:color={inkOn(regColor)}
                            >
                              <svg class="region-pattern-swatch" viewBox="0 0 48 28" aria-hidden="true">
                                <rect
                                  width="48"
                                  height="28"
                                  fill={`url(#pass-${REGION_TOKENS[slot.region].patternId})`}
                                />
                              </svg>
                              <span>{pack.regionNames[slot.region]}</span>
                            </span>
                          {/if}
                        </div>
                        <p class="liability-rules"><RulesCopy text={def.text} /></p>
                        <span class="liability-caption">LIABILITY</span>
                      </div>
                    {:else}
                      <div class="printed-asset-well">
                        <span class="well-caption">LIABILITY</span>
                      </div>
                    {/if}
                  {/each}
                </div>
              {:else}
                <div
                  class="visa-page-wrap"
                  {@attach feedback("VisaSheet", () => ({
                    stamped: allStamps.length,
                    total: totalBoardCities,
                    page: isMissingCitiesPage ? "unvisited" : clampedVisaPage + 1,
                  }))}
                >
                  <!-- Single clean uppercase visa bar (no redundant canvas title or duplicate serial!) -->
                  <div class="visa-counter-bar">
                    <span class="visa-count-pill">
                      <strong>{allStamps.length} / {totalBoardCities}</strong> STAMPED
                    </span>
                    <div class="visa-pager" role="group" aria-label="Visa booklet pages">
                      {#each stampPages as pageIdx (pageIdx)}
                        <button
                          type="button"
                          class="pager-tab"
                          aria-pressed={clampedVisaPage === pageIdx}
                          onclick={() => turnVisaPage(pageIdx)}
                        >
                          P. {pageIdx + 1}
                        </button>
                      {/each}
                      <button
                        type="button"
                        class="pager-tab"
                        aria-pressed={isMissingCitiesPage}
                        onclick={() => turnVisaPage(stampPageCount)}
                      >
                        UNVISITED ({missingTotal})
                      </button>
                    </div>
                  </div>

                  {#if isMissingCitiesPage}
                    <div
                      class="missing-cities-page"
                      aria-label="Unstamped cities grouped by region"
                      {@attach feedback("UnvisitedCitiesIndex", () => ({ missingTotal }))}
                    >
                      <div class="missing-region-grid">
                        {#each missingByRegion as group (group.region)}
                          {@const regColor = palette.region[group.region].color}
                          <div
                            class="missing-region-card"
                            {@attach feedback("MissingRegionCard", () => ({
                              region: group.region,
                              remaining: group.missing.length,
                            }))}
                          >
                            <div
                              class="missing-region-bar"
                              style:background-color={regColor}
                              style:color={inkOn(regColor)}
                            >
                              <svg class="region-pattern-swatch" viewBox="0 0 48 28" aria-hidden="true">
                                <rect
                                  width="48"
                                  height="28"
                                  fill={`url(#pass-${REGION_TOKENS[group.region].patternId})`}
                                />
                              </svg>
                              <strong>{group.label}</strong>
                              <span>{group.missing.length}/{group.total}</span>
                            </div>
                            <p class="missing-city-list">
                              {group.missing.length > 0 ? group.missing.join(" · ") : "All stamped ✓"}
                            </p>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {:else}
                    <!-- Scattered Individual Distressed Rubber-Ink Visa Stamps (each hoverable & Feedback-tagged!) -->
                    <div class="visa-stamp-field">
                      {#each activeVisaStamps as stamp, idx (`${stamp.city}-${stamp.date}`)}
                        {@const pos = visaStampPlacement(idx, clampedVisaPage * 19 + seat.length * 7)}
                        {@const isNewest =
                          clampedVisaPage === stampPageCount - 1 && idx === activeVisaStamps.length - 1}
                        {@const dropScale = isNewest ? pose.stampDrop : 1}
                        <div
                          class="visa-stamp-slot"
                          style:left={`${pos.leftPct}%`}
                          style:top={`${pos.topPct}%`}
                          style:transform={`translate(-50%, -50%) rotate(${pos.rotateDeg}deg) scale(${pos.scale * dropScale})`}
                        >
                          <InspectSlip
                            {palette}
                            compact
                            stamp={pack.regionNames[stamp.region].toUpperCase()}
                            headline={stamp.city}
                            placement="top"
                          >
                            <p class="slip-copy">Border entry recorded {stamp.date}.</p>
                            {#snippet trigger()}
                              <canvas
                                class="visa-stamp-canvas"
                                {@attach drawVisaStamp(stamp, idx)}
                                {@attach feedback("VisaStamp", () => ({
                                  city: stamp.city,
                                  date: stamp.date,
                                  region: stamp.region,
                                }))}
                                aria-label={`${stamp.city} visa stamp (${stamp.date})`}
                              ></canvas>
                            {/snippet}
                          </InspectSlip>
                        </div>
                      {/each}
                      <span class="visa-page-folio">PAGE {clampedVisaPage + 1}</span>
                    </div>
                  {/if}
                </div>
              {/if}

              <!-- Page peel shadow sweeping cleanly across the right leaf during turn -->
              {#if pose.pagePeel > 0.02}
                <div
                  class="page-peel-sweep"
                  style:opacity={pose.pagePeel * 0.45}
                  style:transform={`scaleX(${0.15 + pose.pagePeel * 0.85})`}
                  aria-hidden="true"
                ></div>
              {/if}

              <!-- Genuine Folded Triangular Dog-Ear Paper Corner -->
              <button
                type="button"
                class="dog-ear-corner"
                aria-label={pageMode === "dossier" ? "Turn to Visa Stamps" : "Turn to Assets and Liabilities"}
                onclick={flipRightPage}
              >
                <span class="dog-ear-under" aria-hidden="true"></span>
                <span class="dog-ear-flap" aria-hidden="true"></span>
                <span class="dog-ear-label">{pageMode === "dossier" ? `VISAS (${allStamps.length})` : "DOSSIER"}</span>
              </button>
            </section>
          </div>
        </div>
      </div>
    </div>
  </div>
</DeskSurface>

<style>
  .pattern-defs {
    position: absolute;
    width: 0;
    height: 0;
    pointer-events: none;
  }

  .passport-desk {
    display: grid;
    grid-template-columns: 8.4rem minmax(0, 62rem);
    justify-content: center;
    gap: 1.1rem;
    align-items: center;
    max-width: 76rem;
    margin-inline: auto;
    padding: 0.72rem 1.25rem;
  }

  .passport-desk.single-booklet {
    grid-template-columns: minmax(0, 62rem);
  }

  /* ── Left Rail: Unburied Closed Booklets + D105 Case Strap ────────── */

  .booklet-rail {
    display: grid;
    gap: 0.62rem;
    justify-items: center;
    align-content: center;
    width: 100%;
    min-width: 0;
  }

  .booklet-stack {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.28rem;
  }

  .leather-booklet {
    position: relative;
    width: 6.4rem;
    padding: 0;
    border: 1.5px solid color-mix(in srgb, var(--ink-paper) 55%, transparent);
    background: transparent;
    cursor: pointer;
    transform: translateX(var(--stack-x)) rotate(var(--stack-tilt));
    box-shadow: var(--shadow-lifted);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  /* Show >= 68% of every closed cover (full gold surname, emblem & affiliation leather!) */
  .leather-booklet + .leather-booklet {
    margin-top: -1.1rem;
  }

  .leather-booklet:hover {
    transform: translateX(6px) rotate(0deg) translateY(-4px) scale(1.04);
    box-shadow: var(--shadow-document);
    z-index: var(--z-pick);
  }

  .leather-booklet img {
    display: block;
    width: 100%;
    height: auto;
  }

  .shared-case {
    width: 100%;
    padding: 0.36rem 0.44rem;
    border-radius: 5px;
    border: 1.5px solid var(--ink-paper);
    outline: 1px dashed color-mix(in srgb, var(--ink-passport-foil) 75%, transparent);
    outline-offset: -4px;
    background-size: 160px 160px;
    box-shadow: var(--shadow-slip);
    display: grid;
    gap: 0.24rem;
    justify-items: center;
  }

  .case-stamp {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--ink-passport-foil);
  }

  .infection-pips {
    display: flex;
    gap: 0.34rem;
  }

  .infection-slot {
    width: 1.58rem;
    height: 1.58rem;
    border: 1.5px dashed color-mix(in srgb, var(--ink-passport-foil) 70%, transparent);
    border-radius: 3px;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 70%, transparent);
    cursor: help;
  }

  .infection-slot[data-active="true"] {
    border-style: solid;
    border-color: var(--signal-medusa);
    background: color-mix(in srgb, var(--signal-medusa) 26%, var(--surface-desk));
  }

  .temp-alias-bay {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    cursor: help;
  }

  .temp-inner {
    padding: 0.34rem 0.42rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.12rem;
    min-width: 0;
  }

  .temp-head {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.05em;
  }

  .temp-sub {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.24;
    color: var(--ink-paper-muted);
  }

  /* ── Open Leather-Bound 2-Page Diplomatic Passport Spread ─────────── */

  .spread-frame {
    position: relative;
    width: 100%;
  }

  /* Rich bookbinder leather rim with visible physical board thickness */
  .leather-binding {
    padding: 0.68rem;
    border-radius: 8px;
    background-size: 220px 220px;
    box-shadow: var(--shadow-document);
  }

  /* Stepped 4px archival paper-block outer edges */
  .book-block {
    padding: 0 4px 4px 4px;
    background: var(--surface-map-margin);
    border-inline: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    box-shadow: 0 2px 0 color-mix(in srgb, var(--surface-manila-deep) 86%, transparent);
  }

  .spread-pages {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto minmax(0, 1fr);
    height: clamp(32rem, calc(100vh - 10rem), 39.2rem);
    background-size: cover;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 28%, transparent);
    overflow: hidden;
    color: var(--ink-paper);
  }

  .spread-header {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    background: var(--surface-passport-allied);
    color: var(--ink-passport-foil);
    border-bottom: 2px solid var(--ink-passport-foil);
    z-index: 1;
  }

  .spread-header[data-affiliation="neutral"] {
    background: var(--surface-passport-neutral);
  }

  .spread-header[data-affiliation="soviet"] {
    background: var(--surface-passport-soviet);
  }

  .header-half {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.46rem;
    padding: 0.38rem 0.9rem;
  }

  .left-half {
    padding-left: 1.85rem;
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 800;
    letter-spacing: 0.1em;
  }

  .right-half {
    justify-content: flex-end;
    padding-left: 1.35rem;
  }

  .header-serial {
    font-family: var(--font-typewriter);
    font-size: 0.86rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--surface-map-margin);
  }

  .seat-wedge {
    position: absolute;
    left: 0;
    top: 0;
    width: 1.7rem;
    height: 1.7rem;
    background: var(--seat-col);
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }

  .book-gutter {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 56px;
    transform: translateX(-50%);
    background-size: 100% 100%;
    pointer-events: none;
    z-index: 1;
  }

  /* ── Right Page: Full-Height 3 Asset Wells + 2 Liability Bars ─────── */

  .right-page {
    position: relative;
    padding: 0.5rem 0.94rem 2.75rem 1.35rem;
    display: grid;
    min-height: 0;
    overflow: hidden;
  }

  .dossier-wells {
    display: grid;
    grid-template-rows: repeat(3, minmax(0, 1fr)) repeat(2, minmax(0, 0.86fr));
    gap: 0.34rem;
    height: 100%;
    min-height: 0;
  }

  .printed-asset-well {
    position: relative;
    padding: 0.2rem 0.26rem 0.14rem;
    border: 1.4px dashed color-mix(in srgb, var(--ink-paper-muted) 70%, transparent);
    border-radius: 7px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 0.26rem;
    min-height: 0;
  }

  .well-caption {
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.11em;
    color: var(--ink-paper-muted);
    line-height: 1.05;
  }

  /* Glued rounded paper-grained die-cut Asset sticker (no SaaS left stripe!) */
  .glued-asset {
    position: relative;
    flex: 1;
    padding: 0.26rem 0.48rem 0.26rem;
    border-radius: 5px;
    background-size: cover;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    outline: 1px solid color-mix(in srgb, var(--ink-paper) 14%, transparent);
    outline-offset: -3px;
    box-shadow: 0 1px 1.5px color-mix(in srgb, var(--ink-paper) 24%, transparent);
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.08rem;
    text-align: left;
    color: var(--ink-paper);
    transform: rotate(var(--sticker-rot, 0deg));
  }

  .contact-action {
    width: 100%;
    cursor: pointer;
    font-family: inherit;
  }

  .contact-action:hover {
    box-shadow: var(--shadow-slip);
  }

  .glued-asset[data-murdered="true"] {
    opacity: 0.74;
  }

  .slot-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
  }

  .asset-title {
    display: inline-flex;
    align-items: center;
    gap: 0.34rem;
    flex-wrap: wrap;
  }

  .asset-title strong {
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .city-postmark {
    font-style: normal;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    padding: 0.04rem 0.36rem;
    border: 1.2px solid var(--signal-espionage-deep);
    border-radius: 2px;
    color: var(--signal-espionage-deep);
    letter-spacing: 0.04em;
  }

  .slot-rules {
    margin: 0;
    font-family: var(--font-ui);
    font-size: 0.82rem;
    line-height: 1.24;
    color: var(--ink-paper);
  }

  .strike-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .suitcase-row {
    display: inline-flex;
    align-items: center;
    gap: 0.36rem;
    margin-top: 0.12rem;
  }

  .money-box {
    width: 1.24rem;
    height: 1.24rem;
    padding: 0;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .money-box:hover {
    border-color: var(--signal-espionage-deep);
  }

  .pen-cross {
    display: block;
    width: 100%;
    height: 100%;
  }

  .liability-strip {
    padding: 0.36rem 0.56rem 0.3rem;
    border-radius: 6px;
    background-size: cover;
    border: 2px solid var(--ink-paper);
    box-shadow: 0 1px 2px color-mix(in srgb, var(--ink-paper) 34%, transparent);
    color: var(--surface-map-margin);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 0.12rem;
  }

  .liability-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.45rem;
  }

  .liability-head strong {
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-liability);
  }

  .region-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.08rem 0.42rem 0.08rem 0.16rem;
    border: 1px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
  }

  .region-pattern-swatch {
    width: 1.75rem;
    height: 1.02rem;
    border: 1px solid var(--ink-paper);
    flex-shrink: 0;
  }

  .liability-rules {
    margin: 0;
    font-family: var(--font-ui);
    font-size: 0.82rem;
    line-height: 1.24;
    color: var(--surface-manila);
  }

  .liability-caption {
    font-family: var(--font-display);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.11em;
    color: var(--ink-liability);
  }

  /* ── Organic Scattered Individual Visa Stamps & Unvisited Index ───── */

  .visa-page-wrap {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.34rem;
    height: 100%;
    min-height: 0;
  }

  .visa-counter-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
    padding-bottom: 0.28rem;
    border-bottom: 1.5px solid color-mix(in srgb, var(--ink-paper) 28%, transparent);
  }

  .visa-count-pill {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    white-space: nowrap;
    color: var(--ink-paper);
  }

  .visa-count-pill strong {
    color: var(--signal-espionage-deep);
  }

  .visa-pager {
    display: inline-flex;
    align-items: center;
    gap: 0.24rem;
  }

  .pager-tab {
    padding: 0.16rem 0.44rem;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--ink-paper-muted);
    font-family: var(--font-typewriter);
    font-size: 0.75rem;
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
  }

  .pager-tab:hover {
    color: var(--ink-paper);
    border-bottom-color: var(--border-paper);
  }

  .pager-tab[aria-pressed="true"] {
    color: var(--ink-paper);
    border-bottom-color: var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--surface-sticker) 78%, transparent);
  }

  .visa-stamp-field {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 20rem;
    overflow: hidden;
  }

  .visa-stamp-slot {
    position: absolute;
  }

  .visa-stamp-canvas {
    display: block;
    width: 10.6rem;
    height: auto;
    mix-blend-mode: multiply;
    cursor: help;
  }

  .visa-page-folio {
    position: absolute;
    left: 0.1rem;
    bottom: 0.08rem;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  .missing-cities-page {
    display: grid;
    align-content: start;
    gap: 0.24rem;
  }

  .missing-region-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.28rem;
  }

  .missing-region-card {
    border: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    background: color-mix(in srgb, var(--surface-sticker) 84%, transparent);
    display: grid;
    align-content: start;
  }

  .missing-region-bar {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    padding: 0.12rem 0.3rem;
    border-bottom: 1px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.76rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .missing-region-bar span {
    margin-left: auto;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
  }

  .missing-city-list {
    margin: 0;
    padding: 0.16rem 0.3rem 0.2rem;
    font-family: var(--font-ui);
    font-size: 0.8125rem;
    line-height: 1.22;
    color: var(--ink-paper);
  }

  /* ── Sheet Peel Sweep + Real Triangular Folded Paper Dog-Ear Corner ── */

  .page-peel-sweep {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--ink-paper) 42%, transparent);
    transform-origin: right bottom;
    pointer-events: none;
  }

  .dog-ear-corner {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 5.6rem;
    height: 2.3rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    overflow: hidden;
  }

  .dog-ear-under {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--ink-paper) 22%, var(--surface-manila-deep) 78%);
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }

  .dog-ear-flap {
    position: absolute;
    inset: 0;
    background: var(--surface-sticker);
    clip-path: polygon(100% 0, 26% 100%, 0 100%, 74% 0);
    filter: drop-shadow(-3px -2px 4px color-mix(in srgb, var(--ink-paper) 34%, transparent));
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .dog-ear-corner:hover .dog-ear-flap {
    transform: translate(-3px, -2px);
    background: var(--surface-manila);
  }

  .dog-ear-label {
    position: absolute;
    right: 0.44rem;
    bottom: 0.3rem;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: var(--ink-paper);
    pointer-events: none;
  }

  .slip-copy {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.32;
  }

  /* ── 1280×720 Laptop Compact Scale (Zero Scroll, Rules >= 13px, Labels >= 11.5px!) ── */

  @media (max-height: 780px), (max-width: 1340px) {
    .passport-desk {
      grid-template-columns: 7.8rem minmax(0, 57.5rem);
      gap: 0.9rem;
      padding: 0.36rem 0.86rem;
    }

    .booklet-rail {
      gap: 0.48rem;
    }

    .shared-case {
      padding: 0.3rem 0.34rem;
    }

    .infection-slot {
      width: 1.44rem;
      height: 1.44rem;
    }

    .temp-inner {
      padding: 0.26rem 0.32rem;
    }

    .temp-head {
      font-size: 0.78rem;
      letter-spacing: 0.03em;
    }

    .leather-booklet {
      width: 5.4rem;
    }

    .leather-booklet + .leather-booklet {
      margin-top: -0.85rem;
    }

    .leather-binding {
      padding: 0.44rem;
    }

    .spread-pages {
      height: clamp(30.2rem, calc(100vh - 11.7rem), 34.2rem);
    }

    .right-page {
      padding: 0.28rem 0.68rem 2.25rem 1rem;
    }

    .dossier-wells {
      grid-template-rows: auto auto auto auto auto;
      align-content: space-between;
      gap: 0.16rem;
    }

    .printed-asset-well {
      padding: 0.1rem 0.16rem 0.08rem;
      gap: 0.2rem;
    }

    .glued-asset {
      padding: 0.15rem 0.34rem 0.15rem;
      gap: 0.03rem;
    }

    .asset-title strong,
    .liability-head strong {
      font-size: 0.86rem;
    }

    .liability-strip {
      padding: 0.16rem 0.38rem 0.14rem;
      gap: 0.03rem;
    }

    .slot-rules,
    .liability-rules {
      font-size: 0.8125rem;
      line-height: 1.13;
    }

    .suitcase-row {
      margin-top: 0.04rem;
    }

    .money-box {
      width: 1.02rem;
      height: 1.02rem;
    }

    .dog-ear-corner {
      width: 5.2rem;
      height: 1.98rem;
    }

    .visa-stamp-canvas {
      width: 9rem;
    }
  }
</style>
