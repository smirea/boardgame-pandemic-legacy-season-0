<script lang="ts">
  import { pack, type Affiliation, type PassportColor } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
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
  } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import {
    PASSPORT_PRESETS,
    UNLOCKED_BY_ERA,
    VISA_STAMPS_PER_PAGE,
    burnPipIndex,
    coverPipSummary,
    getAsset,
    getCoverTrack,
    getLiability,
    getOccupation,
    getSpecialization,
    missingCitiesByRegion,
    paintContactStrike,
    paintCoverPipCanvas,
    paintVisaPage,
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

  $effect(() => {
    if (!unlockedAffiliations.includes(activeAffiliation)) {
      activeAffiliation = unlockedAffiliations[0]!;
    }
  });

  // Two-way reactive sync with shared agentRoster
  const rosterIdentity = $derived(agentRoster[seat]);
  const liveAlias = $derived(rosterIdentity.aliases[activeAffiliation]);
  const dossier = $derived(PASSPORT_PRESETS[seat][activeAffiliation]);
  const occupation = $derived(getOccupation(liveAlias.occupationId));
  const specialization = $derived(era === "january" ? null : getSpecialization(dossier.specializationId));

  // Canonical @repo/game per-seat/affiliation cover track
  const coverTrack = $derived(getCoverTrack(seat, activeAffiliation));
  const burnAt = $derived(burnPipIndex(coverTrack));
  const effectiveScratched = $derived(Math.min(coverScratched, coverTrack.length));
  const isBurned = $derived(effectiveScratched >= burnAt);

  const formattedName = $derived.by(() => {
    const initials = rosterIdentity.given
      .split(" ")
      .filter(Boolean)
      .map((part) => `${part[0]}.`)
      .join(" ");
    return `${initials} ${liveAlias.surname}`;
  });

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

  const stage = new Stage();
  stage.add("booklet", {
    swapTilt: 0,
    burnStamp: 0,
    contactStrike: 0,
    pageCurl: 0,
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
        name: `Open ${aff} diplomatic passport`,
        steps: [
          { move: "booklet", to: { swapTilt: 1 }, ms: 1, ease: "linear" },
          { move: "booklet", to: { swapTilt: 0 }, ms: 260, ease: "settle" },
        ],
      });
    }
    prevAff = aff;
  });

  $effect(() => {
    const target = isBurned ? 1 : 0;
    stage.play({
      name: isBurned ? "Slam ALIAS BURNED stamp" : "Clear burned stamp",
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
    stage.poses.booklet ?? { swapTilt: 0, burnStamp: 0, contactStrike: 0, pageCurl: 0, stampDrop: 1, scratchAnim: 1 },
  );

  function flipRightPage() {
    const next = pageMode === "dossier" ? "visas" : "dossier";
    stage.play({
      name: next === "visas" ? "Turn passport page to Visa Stamps" : "Turn passport page to Operational Dossier",
      steps: [
        { move: "booklet", to: { pageCurl: 1 }, ms: 140, ease: "snap" },
        { mark: "page-swap" },
        { move: "booklet", to: { pageCurl: 0 }, ms: 180, ease: "settle" },
      ],
    });
    scheduleAction(() => {
      pageMode = next;
    }, 140);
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
          { move: "booklet", to: { stampDrop: 1.45 }, ms: 1, ease: "linear" },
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
      name: `Turn passport visa booklet to page ${clamped + 1}`,
      steps: [
        { move: "booklet", to: { pageCurl: 1 }, ms: 110, ease: "snap" },
        { move: "booklet", to: { pageCurl: 0 }, ms: 150, ease: "settle" },
      ],
    });
    scheduleAction(() => {
      visaPageIndex = clamped;
    }, 105);
  }

  // Sequential pointer-coupled metallic silver foil scratch-off on Cover Track pips
  function beginScratch(idx: number, e: PointerEvent) {
    if (idx === effectiveScratched - 1) {
      coverScratched = idx;
      rubProgress = { ...rubProgress, [idx]: 0 };
      return;
    }
    if (idx !== effectiveScratched) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    scratchingPip = idx;
    lastPointer = { x: e.clientX, y: e.clientY };
    dragDistance = 0;
    const startRub = Math.max(rubProgress[idx] ?? 0, 0.14);
    rubProgress = { ...rubProgress, [idx]: startRub };
  }

  function continueScratch(idx: number, e: PointerEvent) {
    if (scratchingPip !== idx || e.buttons === 0 || !lastPointer) return;
    const stepDist = Math.hypot(e.clientX - lastPointer.x, e.clientY - lastPointer.y);
    lastPointer = { x: e.clientX, y: e.clientY };
    dragDistance += stepDist;
    const next = Math.min(1, (rubProgress[idx] ?? 0.14) + stepDist / 38);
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
    if (wasTap && idx === effectiveScratched) {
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
    if (idx === effectiveScratched - 1) {
      coverScratched = idx;
      rubProgress = { ...rubProgress, [idx]: 0 };
      return;
    }
    if (idx !== effectiveScratched) return;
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
    return paintPassportCover(palette, seat, coverIdentity).toDataURL("image/png");
  }

  const coverUrls = $derived(
    Object.fromEntries(unlockedAffiliations.map((aff) => [aff, coverDataUrl(aff)])) as Partial<
      Record<Affiliation, string>
    >,
  );

  $effect(() => {
    void preloadAppearanceAssets(liveAlias.appearance);
  });

  const leatherBg = $derived(leatherTextureUrl(palette, activeAffiliation));
  const sharedCaseLeatherBg = $derived(leatherTextureUrl(palette, "neutral"));
  const pageBg = $derived(passportPageTextureUrl(palette, activeAffiliation, seat.length * 19 + activeAffiliation.length * 7));
  const gutterBg = $derived(bookGutterTextureUrl(palette));
  const liabilityPaperBg = $derived(paperTextureUrl(palette, "liability", { seed: 73 }));
  const visaCanvasUrl = $derived(
    isMissingCitiesPage
      ? ""
      : paintVisaPage(
          palette,
          activeVisaStamps,
          liveAlias.serial,
          clampedVisaPage + 1,
          stampPageCount,
          pose.stampDrop,
          clampedVisaPage === stampPageCount - 1,
        ).toDataURL("image/png"),
  );

  function drawPipCanvas(idx: number) {
    return (node: HTMLCanvasElement) => {
      const pip = coverTrack[idx]!;
      const isScratched = idx < effectiveScratched;
      const amount = isScratched
        ? 1
        : idx === wipingPip
          ? pose.scratchAnim
          : idx === effectiveScratched
            ? (rubProgress[idx] ?? 0)
            : 0;
      const size = 56;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      node.width = size * dpr;
      node.height = size * dpr;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintCoverPipCanvas(ctx, palette, pip, amount, idx + 1 + seat.length * 7, size);
    };
  }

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
    {@attach feedback("PassportBooklet", () => ({
      seat,
      era,
      activeAffiliation,
      coverScratched: effectiveScratched,
      pageMode,
      isBurned,
    }))}
  >
    <!-- Left Rail: Fanned Closed Leather Booklets + Stitched D105 Case Strap + Clipped Temp Alias -->
    <aside class="booklet-rail" aria-label="Agent passport stack">
      <div
        class="booklet-stack"
        {@attach feedback("PassportCoverStack", () => ({
          unlocked: unlockedAffiliations,
          activeAffiliation,
        }))}
      >
        {#each unlockedAffiliations as aff, idx (aff)}
          {@const selected = aff === activeAffiliation}
          <button
            type="button"
            class="leather-booklet"
            aria-pressed={selected}
            aria-label={`Open ${aff} diplomatic passport`}
            style:--stack-tilt={`${(idx - (unlockedAffiliations.length - 1) / 2) * 5.2}deg`}
            style:--stack-x={`${(idx - (unlockedAffiliations.length - 1) / 2) * 16}px`}
            onclick={() => (activeAffiliation = aff)}
          >
            <img src={coverUrls[aff]} alt={`${aff} diplomatic passport cover`} />
          </button>
        {/each}
      </div>

      <!-- Compact Stitched Leather Shared Case Strap (Aug+ only; rules in compact hover slip, zero resting prose!) -->
      {#if era === "august"}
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
                      <InlineSymbol id="medusa" size="0.95rem" />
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
              <PaperSheet {palette} stock="manila" tilt={-1.8} seed={71}>
                <div class="temp-inner">
                  <div class="temp-head">
                    <InlineSymbol id="cover" size="0.86rem" />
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

    <!-- Main 2-Page Open Grained-Leather Diplomatic Passport Spread -->
    <div
      class="spread-frame"
      style:transform={`translateY(${pose.swapTilt * 8}px) rotate(${-0.25 + pose.swapTilt * 1.3}deg)`}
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
            <!-- Full-bleed Diplomatic Header Band across both open pages (matches 02-renderer-passport-open) -->
            <header
              class="spread-header"
              data-affiliation={activeAffiliation}
              {@attach feedback("PassportHeader", () => ({
                affiliation: activeAffiliation,
                seat,
                serial: liveAlias.serial,
                pageMode,
              }))}
            >
              <div class="header-half left-half">
                <span class="seat-wedge" style:--seat-col={`var(--seat-${seat})`} aria-hidden="true"></span>
                <InlineSymbol id={activeAffiliation} size="1.3rem" />
                <strong>{AFFILIATION_TOKENS[activeAffiliation].label.toUpperCase()} PASSPORT</strong>
              </div>
              <div class="header-half right-half">
                <span class="header-section">
                  {pageMode === "visas" ? "BORDER VISAS" : "ASSETS & LIABILITIES"}
                </span>
                <span class="header-serial">{liveAlias.serial}</span>
              </div>
            </header>

            <!-- Canvas-painted open-book gutter shadow & stitched linen spine -->
            <div class="book-gutter" style:background-image={`url(${gutterBg})`} aria-hidden="true"></div>

            <!-- LEFT PAGE: Oversized Watermark-Free Portrait, Printed Pawn & Affiliation, Name, Pasted Stickers, Cover Track -->
            <section
              class="left-page"
              aria-label="Passport identity page"
              {@attach feedback("IdentityPage", () => ({
                seat,
                affiliation: activeAffiliation,
                name: formattedName,
                coverScratched: effectiveScratched,
              }))}
            >
              <div class="identity-top">
                <div
                  class="photo-mount"
                  {@attach feedback("PassportPhoto", () => ({ seat, affiliation: activeAffiliation }))}
                >
                  <span class="corner tl" aria-hidden="true"></span>
                  <span class="corner tr" aria-hidden="true"></span>
                  <span class="corner bl" aria-hidden="true"></span>
                  <span class="corner br" aria-hidden="true"></span>
                  <div class="photo-clip">
                    <AgentPortrait
                      {palette}
                      {seat}
                      affiliation={activeAffiliation}
                      width={182}
                      height={224}
                    />
                  </div>
                </div>

                <div
                  class="emblem-column"
                  {@attach feedback("PrintedMarks", () => ({
                    seat,
                    affiliation: activeAffiliation,
                    serial: liveAlias.serial,
                  }))}
                >
                  <div class="printed-marks">
                    <InspectSlip
                      {palette}
                      compact
                      stamp={`${seat.toUpperCase()} SEAT`}
                      headline={`${seat[0]!.toUpperCase()}${seat.slice(1)} Operative`}
                    >
                      <p class="slip-copy">Matches the {seat} operative standee.</p>
                      {#snippet trigger()}
                        <span class="seat-pawn-mark" style:--seat-col={`var(--seat-${seat})`}>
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
                      stamp="AFFILIATION"
                      headline={`${AFFILIATION_TOKENS[activeAffiliation].label} Clearance`}
                    >
                      <p class="slip-copy">
                        Matches {AFFILIATION_TOKENS[activeAffiliation].label} cities and symbols.
                      </p>
                      {#snippet trigger()}
                        <span class="aff-seal">
                          <InlineSymbol id={activeAffiliation} size="3.15rem" />
                        </span>
                      {/snippet}
                    </InspectSlip>
                  </div>
                  <span class="serial-code">{liveAlias.serial}</span>
                </div>
              </div>

              <div class="name-field" {@attach feedback("PassportName", () => ({ name: formattedName }))}>
                <span class="typed-value">{formattedName}</span>
                <span class="field-caption">NAME</span>
              </div>

              <!-- Pasted Opaque Occupation Sticker -->
              <div
                class="pasted-sticker"
                data-affiliation={activeAffiliation}
                {@attach feedback("OccupationSticker", () => ({
                  id: occupation.id,
                  name: occupation.name,
                }))}
              >
                <div class="slot-header">
                  <strong>{occupation.name}</strong>
                  <span class="slot-label">OCCUPATION</span>
                </div>
                <p class="slot-rules"><RulesCopy text={occupation.text} /></p>
              </div>

              <!-- Pasted Specialization Sticker (or quiet recessed well in Jan) -->
              <div
                class="spec-well"
                class:filled={Boolean(specialization)}
                {@attach feedback("SpecializationSticker", () => ({
                  id: specialization?.id ?? null,
                  name: specialization?.name ?? null,
                }))}
              >
                {#if specialization}
                  <div class="slot-header">
                    <strong>{specialization.name}</strong>
                    <span class="slot-label">SPECIALIZATION</span>
                  </div>
                  <p class="slot-rules"><RulesCopy text={specialization.text} /></p>
                {:else}
                  <span class="blank-well-label">SPECIALIZATION</span>
                {/if}
              </div>

              <!-- Canonical 10-Pip Metallic Scratch-Off Cover Track (Zero Hidden-Burn Spoiler!) -->
              <div
                class="cover-track-block"
                {@attach feedback("CoverTrack", () => ({
                  scratched: effectiveScratched,
                  total: coverTrack.length,
                  isBurned,
                }))}
              >
                <div class="cover-pips" role="group" aria-label="Scratch-off cover track">
                  {#each coverTrack as outcome, idx (idx)}
                    {@const scratched = idx < effectiveScratched}
                    {@const isNext = idx === effectiveScratched}
                    {@const tip = coverPipSummary(outcome, scratched)}
                    <InspectSlip
                      {palette}
                      compact
                      stamp={`PIP ${idx + 1} / ${coverTrack.length}`}
                      headline={tip.title}
                      tone={scratched && outcome === "burned" ? "refusal" : "normal"}
                      placement="top"
                    >
                      <p class="slip-copy">
                        {scratched || isNext
                          ? tip.body
                          : `Scratch pip ${effectiveScratched + 1} first.`}
                      </p>
                      {#snippet trigger()}
                        <button
                          type="button"
                          class="pip-btn"
                          data-next={isNext}
                          data-locked={!scratched && !isNext}
                          aria-label={`Cover pip ${idx + 1}: ${scratched ? outcome : isNext ? "next unscratched" : "locked unscratched"}`}
                          aria-pressed={scratched}
                          onpointerdown={(e) => beginScratch(idx, e)}
                          onpointermove={(e) => continueScratch(idx, e)}
                          onpointerup={() => endScratch(idx)}
                          onpointercancel={() => endScratch(idx)}
                          onkeydown={(e) => scratchByKeyboard(idx, e)}
                        >
                          <canvas {@attach drawPipCanvas(idx)}></canvas>
                        </button>
                      {/snippet}
                    </InspectSlip>
                  {/each}
                </div>
                <div class="cover-foot">
                  <strong>COVER</strong>
                  <span class:burned-text={isBurned}>
                    {isBurned ? "ALIAS BURNED" : `${effectiveScratched} / ${coverTrack.length}`}
                  </span>
                </div>
              </div>

              {#if pose.burnStamp > 0.02}
                <div
                  class="burned-stamp"
                  style:opacity={pose.burnStamp}
                  style:transform={`rotate(-13deg) scale(${1.42 - pose.burnStamp * 0.42})`}
                  aria-label="Alias Burned"
                  {@attach feedback("BurnedStamp", () => ({ isBurned }))}
                >
                  ALIAS BURNED
                </div>
              {/if}
            </section>

            <!-- RIGHT PAGE: Pasted Assets + Dark-Brown Liabilities OR Living 1962 Visa Stamps -->
            <section
              class="right-page"
              style:transform={`perspective(900px) rotateY(${pose.pageCurl * -28}deg)`}
              aria-label={pageMode === "visas" ? "Visa travel stamps page" : "Assets and liabilities page"}
              {@attach feedback("DossierPage", () => ({
                pageMode,
                assetCount: dossier.assets.length,
                liabilityCount: dossier.liabilities.length,
                stampCount: allStamps.length,
              }))}
            >
              {#if pageMode === "dossier"}
                <div class="assets-stack">
                  {#each dossier.assets as slot, idx (slot.assetId)}
                    {@const def = getAsset(slot.assetId)}
                    {@const isContact = def.category === "contact"}
                    {@const isMurdered = isContact && contactCrossedOut}
                    {#if isContact}
                      <button
                        type="button"
                        class="asset-sticker contact-action"
                        data-category={def.category}
                        data-murdered={isMurdered}
                        aria-pressed={isMurdered}
                        style:--sticker-rot={`${(idx % 2 === 0 ? -1 : 1) * 0.35}deg`}
                        onclick={() => (contactCrossedOut = !contactCrossedOut)}
                        {@attach feedback("AssetSticker", () => ({
                          id: slot.assetId,
                          category: def.category,
                          city: slot.city ?? null,
                          murdered: isMurdered,
                        }))}
                      >
                        <div class="slot-header">
                          <strong>
                            {def.name}
                            {#if slot.city}
                              <em class="city-postmark">{slot.city}</em>
                            {/if}
                          </strong>
                          <span class="slot-label">CONTACT</span>
                        </div>
                        <p class="slot-rules"><RulesCopy text={def.text} /></p>
                        {#if pose.contactStrike > 0.02}
                          <canvas class="strike-canvas" {@attach drawStrikeCanvas} aria-hidden="true"></canvas>
                        {/if}
                      </button>
                    {:else}
                      <div
                        class="asset-sticker"
                        data-category={def.category}
                        style:--sticker-rot={`${(idx % 2 === 0 ? -1 : 1) * 0.35}deg`}
                        {@attach feedback("AssetSticker", () => ({
                          id: slot.assetId,
                          category: def.category,
                          city: slot.city ?? null,
                          checkedBoxes: def.maxBoxes ? suitcaseChecked : null,
                        }))}
                      >
                        <div class="slot-header">
                          <strong>
                            {def.name}
                            {#if slot.city}
                              <em class="city-postmark">{slot.city}</em>
                            {/if}
                          </strong>
                          <span class="slot-label">{def.category.toUpperCase()}</span>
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
                                {used ? "✕" : ""}
                              </button>
                            {/each}
                          </div>
                        {/if}
                      </div>
                    {/if}
                  {/each}
                </div>

                <!-- 2 Textured Dark-Brown Liability Bars with Mandatory Patterned Region Swatches -->
                <div class="liabilities-stack">
                  {#each dossier.liabilities as slot (slot.liabilityId)}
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
                            <svg class="region-pattern-swatch" viewBox="0 0 18 14" aria-hidden="true">
                              <rect width="18" height="14" fill={`url(#pass-${REGION_TOKENS[slot.region].patternId})`} />
                            </svg>
                            <span>{pack.regionNames[slot.region]}</span>
                          </span>
                        {:else}
                          <span class="liability-caption">LIABILITY</span>
                        {/if}
                      </div>
                      <p class="liability-rules"><RulesCopy text={def.text} /></p>
                    </div>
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
                        Unvisited ({missingTotal})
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
                              <svg class="region-pattern-swatch" viewBox="0 0 18 14" aria-hidden="true">
                                <rect width="18" height="14" fill={`url(#pass-${REGION_TOKENS[group.region].patternId})`} />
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
                    <img class="visa-canvas" src={visaCanvasUrl} alt="1962 customs and border visa stamps" />
                  {/if}
                </div>
              {/if}

              <!-- Tactile folded paper dog-ear page turn corner (direct click, zero blocking tooltip) -->
              <button
                type="button"
                class="dog-ear-flip"
                aria-label={pageMode === "dossier" ? "Turn to Visa Stamps" : "Turn to Assets and Liabilities"}
                onclick={flipRightPage}
              >
                <span>{pageMode === "dossier" ? `VISAS (${allStamps.length})` : "DOSSIER"}</span>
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
    grid-template-columns: 8.6rem minmax(0, 62rem);
    justify-content: center;
    gap: 1.05rem;
    align-items: center;
    max-width: 76rem;
    margin-inline: auto;
    padding: 0.78rem 1.25rem;
  }

  /* ── Left Rail: Fanned Closed Leather Booklets + D105 Case Strap ───── */

  .booklet-rail {
    display: grid;
    gap: 0.52rem;
    justify-items: center;
    align-content: center;
  }

  .booklet-stack {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.1rem 0.5rem;
  }

  .leather-booklet {
    position: relative;
    width: 6.1rem;
    padding: 0;
    border: 2px solid transparent;
    background: transparent;
    cursor: pointer;
    transform: translateX(var(--stack-x)) rotate(var(--stack-tilt));
    box-shadow: var(--shadow-slip);
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .leather-booklet + .leather-booklet {
    margin-top: -2.8rem;
  }

  .leather-booklet:hover {
    transform: translateX(0) rotate(0deg) translateY(-4px);
    z-index: var(--z-pick);
  }

  .leather-booklet[aria-pressed="true"] {
    border-color: var(--signal-attention);
    transform: translateX(4px) rotate(0deg) scale(1.05);
    box-shadow: var(--shadow-lifted);
    z-index: var(--z-show);
  }

  .leather-booklet img {
    display: block;
    width: 100%;
    height: auto;
  }

  /* Compact Stitched Leather Shared Case Strap (no resting prose wall!) */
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
    font-size: 0.68rem;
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
    cursor: help;
  }

  .temp-inner {
    padding: 0.34rem 0.46rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.1rem;
  }

  .temp-head {
    display: flex;
    align-items: center;
    gap: 0.28rem;
    font-family: var(--font-display);
    font-size: 0.84rem;
    font-weight: 800;
    letter-spacing: 0.05em;
  }

  .temp-sub {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
    white-space: nowrap;
    color: var(--ink-paper-muted);
  }

  /* ── Open Leather-Bound 2-Page Diplomatic Passport Spread ──────────── */

  .spread-frame {
    position: relative;
    width: 100%;
  }

  .leather-binding {
    padding: 0.48rem;
    border-radius: 7px;
    background-size: 220px 220px;
    box-shadow: var(--shadow-document);
  }

  /* Stepped 3px archival paper block outer edges */
  .book-block {
    padding: 0 3px 3px 3px;
    background: var(--surface-map-margin);
    border-inline: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-bottom: 1px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
  }

  .spread-pages {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto minmax(0, 1fr);
    height: clamp(29.8rem, calc(100vh - 10.6rem), 37.8rem);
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
    justify-content: space-between;
    padding-left: 1.35rem;
  }

  .header-section {
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--ink-passport-foil);
  }

  .header-serial {
    font-family: var(--font-typewriter);
    font-size: 0.84rem;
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

  /* Canvas-painted open book fold shadow & stitched linen spine */
  .book-gutter {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 44px;
    transform: translateX(-50%);
    background-size: 100% 100%;
    pointer-events: none;
    z-index: 1;
  }

  .left-page,
  .right-page {
    position: relative;
    padding: 0.62rem 1.05rem 0.6rem;
    display: grid;
    gap: 0.38rem;
    align-content: start;
    transform-origin: left center;
  }

  .left-page {
    padding-right: 1.35rem;
  }

  .right-page {
    padding-left: 1.35rem;
  }

  /* ── Left Identity Page ────────────────────────────────────────────── */

  .identity-top {
    display: grid;
    grid-template-columns: minmax(9.8rem, 11.4rem) minmax(0, 1fr);
    gap: 0.85rem;
    align-items: center;
  }

  .photo-mount {
    position: relative;
    padding: 0.28rem;
    background: var(--surface-sticker);
    border: 1.4px solid color-mix(in srgb, var(--ink-paper) 54%, transparent);
    box-shadow: var(--shadow-lifted);
    transform: rotate(-1.1deg);
  }

  .photo-clip {
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 42%, transparent);
  }

  .corner {
    position: absolute;
    width: 0.78rem;
    height: 0.78rem;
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

  .emblem-column {
    display: grid;
    justify-items: center;
    gap: 0.5rem;
  }

  .printed-marks {
    display: flex;
    align-items: center;
    gap: 0.85rem;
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

  .aff-seal {
    display: inline-grid;
    place-items: center;
    cursor: help;
  }

  .serial-code {
    font-family: var(--font-typewriter);
    font-size: 0.88rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  .name-field {
    border-bottom: 1.8px solid var(--ink-paper);
    padding-bottom: 0.12rem;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.5rem;
  }

  .typed-value {
    font-family: var(--font-typewriter);
    font-size: 1.24rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: var(--ink-paper);
  }

  .field-caption {
    font-family: var(--font-ui);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: var(--ink-paper-muted);
  }

  /* Opaque die-cut pasted stickers with subtle organic tilt & directional shadow */
  .pasted-sticker,
  .asset-sticker {
    position: relative;
    padding: 0.34rem 0.54rem 0.36rem 0.68rem;
    background: var(--surface-sticker);
    border: 1px solid color-mix(in srgb, var(--ink-paper) 28%, transparent);
    border-left: 4px solid var(--surface-passport-allied);
    box-shadow: var(--shadow-slip);
    display: grid;
    gap: 0.1rem;
    text-align: left;
    color: var(--ink-paper);
  }

  .pasted-sticker {
    transform: rotate(-0.3deg);
  }

  .pasted-sticker[data-affiliation="neutral"] {
    border-left-color: var(--surface-passport-neutral);
  }

  .pasted-sticker[data-affiliation="soviet"] {
    border-left-color: var(--surface-passport-soviet);
  }

  .spec-well {
    position: relative;
    padding: 0.32rem 0.54rem;
    border: 1.4px dashed color-mix(in srgb, var(--ink-paper-muted) 68%, transparent);
    border-radius: 3px;
    min-height: 2.8rem;
    display: grid;
    align-content: center;
    gap: 0.08rem;
  }

  .spec-well.filled {
    padding-left: 0.68rem;
    border: 1px solid color-mix(in srgb, var(--ink-paper) 28%, transparent);
    border-left: 4px solid var(--signal-classified-deep);
    border-radius: 0;
    background: var(--surface-sticker);
    box-shadow: var(--shadow-slip);
    transform: rotate(0.28deg);
  }

  .blank-well-label {
    font-family: var(--font-ui);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: var(--ink-paper-muted);
    justify-self: end;
  }

  .slot-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.45rem;
  }

  .slot-header strong {
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--ink-paper);
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
    flex-wrap: wrap;
  }

  .city-postmark {
    font-style: normal;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.04rem 0.34rem;
    border: 1px solid var(--signal-espionage-deep);
    border-radius: 2px;
    color: var(--signal-espionage-deep);
    letter-spacing: 0.04em;
  }

  .slot-label {
    font-family: var(--font-ui);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .slot-rules {
    margin: 0;
    font-family: var(--font-ui);
    font-size: 0.8125rem;
    line-height: 1.24;
    color: var(--ink-paper);
  }

  /* 10-Pip Metallic Scratch-Off Cover Track */
  .cover-track-block {
    display: grid;
    gap: 0.2rem;
    margin-top: auto;
    padding-top: 0.16rem;
  }

  .cover-pips {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: 0.2rem;
  }

  .cover-pips :global(.inspect-anchor) {
    width: 100%;
  }

  .pip-btn {
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: grab;
    border-radius: 50%;
    touch-action: none;
  }

  .pip-btn[data-locked="true"] {
    cursor: not-allowed;
    opacity: 0.9;
  }

  .pip-btn[data-next="true"]:hover {
    transform: scale(1.09);
  }

  .pip-btn:active {
    cursor: grabbing;
  }

  .pip-btn canvas {
    display: block;
    width: 100%;
    height: auto;
  }

  .cover-foot {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-family: var(--font-display);
    font-size: 0.8rem;
    letter-spacing: 0.08em;
  }

  .cover-foot span {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .cover-foot span.burned-text {
    color: var(--signal-espionage);
  }

  .burned-stamp {
    position: absolute;
    right: 1.25rem;
    top: 26%;
    padding: 0.24rem 0.68rem;
    border: 4px double var(--signal-espionage);
    color: var(--signal-espionage);
    background: transparent;
    mix-blend-mode: multiply;
    font-family: var(--font-display);
    font-size: 1.72rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    pointer-events: none;
  }

  /* ── Right Page: Assets + Dark-Brown Liabilities + Visa Pages ─────── */

  .assets-stack {
    display: grid;
    gap: 0.36rem;
  }

  .asset-sticker {
    transform: rotate(var(--sticker-rot, 0deg));
  }

  .asset-sticker[data-category="contact"] {
    border-left-color: var(--signal-espionage);
  }

  .asset-sticker[data-category="visa"] {
    border-left-color: var(--surface-blueprint-deep);
  }

  .asset-sticker[data-category="gear"] {
    border-left-color: var(--ink-passport-foil);
  }

  .contact-action {
    width: 100%;
    cursor: pointer;
    font-family: inherit;
  }

  .contact-action:hover {
    box-shadow: var(--shadow-lifted);
  }

  .asset-sticker[data-murdered="true"] {
    opacity: 0.76;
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
    gap: 0.34rem;
    margin-top: 0.14rem;
  }

  .money-box {
    width: 1.18rem;
    height: 1.18rem;
    padding: 0;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .money-box:hover {
    border-color: var(--signal-espionage-deep);
  }

  .liabilities-stack {
    display: grid;
    gap: 0.34rem;
    margin-top: 0.16rem;
    padding-bottom: 1.75rem;
  }

  .liability-strip {
    padding: 0.34rem 0.56rem;
    border-radius: 4px;
    background-size: cover;
    border: 2px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    color: var(--surface-map-margin);
    display: grid;
    gap: 0.1rem;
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
    gap: 0.28rem;
    padding: 0.08rem 0.42rem 0.08rem 0.16rem;
    border: 1px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
  }

  .region-pattern-swatch {
    width: 1.12rem;
    height: 0.84rem;
    border: 1px solid var(--ink-paper);
    flex-shrink: 0;
  }

  .liability-rules {
    margin: 0;
    font-family: var(--font-ui);
    font-size: 0.8125rem;
    line-height: 1.24;
    color: var(--surface-manila);
  }

  .liability-caption {
    font-family: var(--font-ui);
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--ink-liability);
  }

  /* ── Visa Stamps & Unvisited Cities Index ──────────────────────────── */

  .visa-page-wrap {
    display: grid;
    gap: 0.36rem;
    align-content: start;
    padding-bottom: 1.95rem;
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
    font-size: 0.74rem;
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

  .missing-cities-page {
    display: grid;
    gap: 0.26rem;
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
    font-size: 0.74rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .missing-region-bar span {
    margin-left: auto;
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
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

  .visa-canvas {
    display: block;
    width: 100%;
    max-height: 26rem;
    object-fit: contain;
    mix-blend-mode: multiply;
  }

  /* Folded paper dog-ear corner */
  .dog-ear-flip {
    position: absolute;
    right: 0;
    bottom: 0;
    padding: 0.44rem 0.76rem 0.28rem 1.08rem;
    border: 0;
    border-top: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-left: 1.5px solid color-mix(in srgb, var(--ink-paper) 34%, transparent);
    border-top-left-radius: 10px;
    background: var(--surface-manila-deep);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    cursor: pointer;
    box-shadow: -3px -3px 8px color-mix(in srgb, var(--ink-paper) 20%, transparent);
  }

  .dog-ear-flip:hover {
    background: var(--signal-attention);
  }

  .slip-copy {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.32;
  }

  /* ── 1280×720 Laptop Compact Scale (Zero Page Scroll) ──────────────── */

  @media (max-height: 780px), (max-width: 1340px) {
    .passport-desk {
      grid-template-columns: 7.8rem minmax(0, 58rem);
      gap: 0.82rem;
      padding: 0.5rem 1rem;
    }

    .leather-booklet {
      width: 5.2rem;
    }

    .leather-booklet + .leather-booklet {
      margin-top: -2.5rem;
    }

    .spread-pages {
      height: clamp(27.2rem, calc(100vh - 12.6rem), 32.5rem);
    }

    .left-page,
    .right-page {
      padding: 0.36rem 0.78rem 0.34rem;
      gap: 0.2rem;
    }

    .left-page {
      padding-right: 1.05rem;
    }

    .right-page {
      padding-left: 1.05rem;
    }

    .identity-top {
      grid-template-columns: minmax(7.6rem, 8.6rem) minmax(0, 1fr);
      gap: 0.6rem;
    }

    .typed-value {
      font-size: 1.1rem;
    }

    .pasted-sticker,
    .asset-sticker,
    .spec-well.filled {
      padding: 0.26rem 0.46rem 0.28rem 0.58rem;
    }

    .slot-rules,
    .liability-rules {
      font-size: 0.78rem;
      line-height: 1.2;
    }

    .assets-stack,
    .liabilities-stack {
      gap: 0.26rem;
    }

    .visa-canvas {
      max-height: 22.5rem;
    }
  }
</style>
