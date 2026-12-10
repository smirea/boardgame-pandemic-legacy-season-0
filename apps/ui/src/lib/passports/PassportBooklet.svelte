<script lang="ts">
  import { pack, type Affiliation, type PassportColor } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import RegionPatternDefs from "#lib/design/RegionPatternDefs.svelte";
  import { AFFILIATION_TOKENS, REGION_TOKENS, inkOn } from "#lib/design/tokens.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintPassportCover, type CoverIdentity } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import { leatherTextureUrl, paperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import {
    BONUS_STAMP_CITIES,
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
  }: Props = $props();

  const unlockedAffiliations = $derived(UNLOCKED_BY_ERA[era]);

  $effect(() => {
    if (!unlockedAffiliations.includes(activeAffiliation)) {
      activeAffiliation = unlockedAffiliations[0]!;
    }
  });

  // Two-way reactive sync with shared agentRoster (including per-affiliation forged alias overrides!)
  const rosterIdentity = $derived(agentRoster[seat]);
  const liveAlias = $derived(rosterIdentity.aliases[activeAffiliation]);
  const dossier = $derived(PASSPORT_PRESETS[seat][activeAffiliation]);
  const occupation = $derived(getOccupation(liveAlias.occupationId));
  const specialization = $derived(era === "january" ? null : getSpecialization(dossier.specializationId));

  // Canonical @repo/game per-seat/affiliation cover track (e.g. green-neutral & soviet burn on pip 8, not 10!)
  const coverTrack = $derived(getCoverTrack(seat, activeAffiliation));
  const burnAt = $derived(burnPipIndex(coverTrack));
  const effectiveScratched = $derived(Math.min(coverScratched, coverTrack.length));
  const isBurned = $derived(effectiveScratched >= burnAt);

  // Format initials + live forged surname exactly as passport office stamps it
  const formattedName = $derived.by(() => {
    const initials = rosterIdentity.given
      .split(" ")
      .filter(Boolean)
      .map((part) => `${part[0]}.`)
      .join(" ");
    return `${initials} ${liveAlias.surname}`;
  });

  let suitcaseChecked = $state(1);
  let bonusStamps = $state<TravelStamp[]>([]);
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
    bonusStamps = [];
    visaPageIndex = 0;
    rubProgress = {};
    wipingPip = null;
  });

  // Clear stale rubProgress ONLY when effectiveScratched itself changes (never when merely lifting the pointer mid-rub!).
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

  const allStamps = $derived([...dossier.stamps, ...bonusStamps]);
  const totalBoardCities = pack.cities.length;
  const stampPageCount = $derived(Math.max(1, Math.ceil(allStamps.length / VISA_STAMPS_PER_PAGE)));
  // Multi-page Visa section: N stamp pages followed ALWAYS by the Missing Cities Index grouped by region.
  const totalVisaPages = $derived(stampPageCount + 1);
  const clampedVisaPage = $derived(Math.min(visaPageIndex, totalVisaPages - 1));
  const isMissingCitiesPage = $derived(clampedVisaPage === stampPageCount);
  const activeVisaStamps = $derived(
    allStamps.slice(clampedVisaPage * VISA_STAMPS_PER_PAGE, (clampedVisaPage + 1) * VISA_STAMPS_PER_PAGE),
  );
  const missingByRegion = $derived(missingCitiesByRegion(allStamps));
  const missingTotal = $derived(missingByRegion.reduce((sum, r) => sum + r.missing.length, 0));

  // Auditable Stage ("action" logs!) driving booklet swap, cover scratch reveal, ALIAS BURNED stamp, contact pen strike, page flip, and visa stamp drop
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
    // Commit DOM page swap right at the 140ms curl apex instead of jumping at t=0.
    scheduleAction(() => {
      pageMode = next;
    }, 140);
  }

  function stampBonusCity(stamp: TravelStamp) {
    if (allStamps.some((s) => s.city === stamp.city)) return;
    bonusStamps = [...bonusStamps, stamp];
    // Jump cleanly onto the stamp page receiving the new border ink stamp if viewing a stamp page.
    const nextStampCount = dossier.stamps.length + bonusStamps.length;
    const targetStampPage = Math.max(0, Math.ceil(nextStampCount / VISA_STAMPS_PER_PAGE) - 1);
    if (!isMissingCitiesPage) visaPageIndex = targetStampPage;
    stage.play({
      name: `Stamp ${stamp.city} border entry visa`,
      steps: [
        { move: "booklet", to: { stampDrop: 1.45 }, ms: 1, ease: "linear" },
        { move: "booklet", to: { stampDrop: 1 }, ms: 220, ease: "drop" },
      ],
    });
  }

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

  // True sequential pointer-coupled metallic silver foil scratch-off on Cover Track pips
  function beginScratch(idx: number, e: PointerEvent) {
    // Only allow rubbing the next sequential unscratched pip, or tapping the last scratched pip to restore it.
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
      // Synchronously seed scratchAnim before setting wipingPip so frame 0 starts at startFrom with zero full-reveal flash.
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

  // Paint real embossed leather covers from shared scene/art.ts using live forged alias names!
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

  const leatherBg = $derived(leatherTextureUrl(palette, activeAffiliation));
  // Fixed persistent case leather across all three booklets so Chronic Infection clearly belongs to the agent's shared outer case.
  const sharedCaseLeatherBg = $derived(leatherTextureUrl(palette, "neutral"));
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

  // Svelte attachments painting each Cover Track pip canvas & hand-drawn Contact strike-through canvas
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

<DeskSurface {palette}>
  <div
    class="passport-desk"
    {@attach feedback("PassportBooklet", () => ({
      seat,
      era,
      activeAffiliation,
      coverScratched: effectiveScratched,
      burnAt,
      pageMode,
      isBurned,
    }))}
  >
    <!-- Left column: Staggered separate embossed leather booklets + stitched leather D105 case rim (Aug+ only) + unobstructed Temp Alias bay -->
    <aside class="booklet-rail" aria-label="Unlocked affiliation passports">
      <div class="booklet-stack">
        {#each unlockedAffiliations as aff, idx (aff)}
          {@const selected = aff === activeAffiliation}
          <button
            type="button"
            class="leather-booklet"
            aria-pressed={selected}
            aria-label={`Open ${aff} diplomatic passport`}
            style:--stack-tilt={`${(idx - (unlockedAffiliations.length - 1) / 2) * 3}deg`}
            style:--stack-x={`${(idx - (unlockedAffiliations.length - 1) / 2) * 14}px`}
            onclick={() => (activeAffiliation = aff)}
          >
            <img src={coverUrls[aff]} alt={`${aff} diplomatic passport cover`} />
          </button>
        {/each}
      </div>

      <!-- Shared outer leather passport case rim holding permanent Chronic Infection stickers (hidden pre-August to prevent spoilers!) -->
      {#if era === "august"}
        <div
          class="leather-case-rim"
          style:background-image={`url(${sharedCaseLeatherBg})`}
          {@attach feedback("ChronicInfectionBadge", () => ({ chronicInfections }))}
        >
          <span class="case-stitch">SHARED CASE · D105</span>
          <div class="infection-pips" aria-label={`${chronicInfections} chronic infection stickers`}>
            {#each [0, 1, 2] as idx (idx)}
              {@const active = idx < chronicInfections}
              <InspectSlip
                {palette}
                stamp="DEBRIEF 105"
                headline={active ? "Chronic Infection Sticker" : "Empty Case Slot"}
                tone={active ? "refusal" : "normal"}
                placement="top"
              >
                <p class="slip-copy">
                  {active
                    ? "Permanent biohazard sticker pressed onto the agent's shared case. On Relapse: draw 2 Symptom cards per Chronic Infection sticker."
                    : "Uninfected passport case rim slot."}
                </p>
              {#snippet trigger()}
                  <span class="infection-slot" data-active={active}>
                    {#if active}
                      <InlineSymbol id="medusa" size="0.88rem" />
                    {/if}
                  </span>
              {/snippet}
              </InspectSlip>
            {/each}
          </div>
          <span class="case-rule">
            {chronicInfections === 0
              ? "No Chronic Infection"
              : `Relapse: draw ${chronicInfections * 2} Symptom cards`}
          </span>
        </div>
      {/if}

      <!-- Unobstructed Temporary Alias slip docked cleanly in the lower-left desk bay when burned/active -->
      {#if showTempAlias}
        <InspectSlip {palette} stamp="TEMPORARY ALIAS" headline="Fallback Cover Card" placement="top">
          <p class="slip-copy">
            Issued after an alias burns. Zero cover pips: whenever you would lose cover, discard 1 card (if you have any) instead.
          </p>
        {#snippet trigger()}
            <div class="temp-alias-bay" {@attach feedback("TemporaryAliasSlip", () => ({ seat }))}>
              <PaperSheet {palette} stock="manila" tilt={-1.8} seed={71}>
                <div class="temp-inner">
                  <div class="temp-head">
                    <InlineSymbol id="cover" size="0.88rem" />
                    <strong>TEMPORARY ALIAS</strong>
                  </div>
                  <p class="temp-occ">
                    Zero cover pips; lose cover → discard 1 card instead.
                  </p>
                </div>
              </PaperSheet>
            </div>
        {/snippet}
        </InspectSlip>
      {/if}
    </aside>

    <!-- Main 2-page physical open passport spread framed in grained pebbled leather -->
    <div
      class="spread-frame"
      style:transform={`translateY(${pose.swapTilt * 8}px) rotate(${-0.25 + pose.swapTilt * 1.4}deg)`}
    >
      <div class="leather-binding" style:background-image={`url(${leatherBg})`}>
        <PaperSheet {palette} stock="security" tilt={0} seed={seat.length * 19 + activeAffiliation.length * 7}>
          <div class="spread-pages">
            <div class="sewn-spine" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
            </div>

            <!-- LEFT PAGE: Identity, Portrait, Printed Pawn Silhouette, Affiliation Seal, Occupation, Specialization, Pointer-Scratch Cover Track -->
            <section class="left-page" aria-label="Passport identity page">
              <div class="top-band">
                <div class="photo-frame">
                  <AgentPortrait
                    {palette}
                    {seat}
                    affiliation={activeAffiliation}
                    width={142}
                    height={172}
                    eyelets
                    drySeal
                  />
                </div>

                <div class="emblem-column">
                  <div class="printed-marks">
                    <!-- Live seat-colored operative silhouette emblem matching board standee -->
                    <InspectSlip {palette} stamp="SEAT OPERATIVE" headline={`${seat.toUpperCase()} Operative`}>
                      <p class="slip-copy">Binds this passport booklet to the {seat} seat operative and their board standee.</p>
                      {#snippet trigger()}
                        <span class="seat-standee-badge" style:--seat-col={`var(--seat-${seat})`}>
                          <AgentPortrait
                            {palette}
                            {seat}
                            affiliation={activeAffiliation}
                            width={52}
                            height={64}
                            transparent
                          />
                        </span>
                      {/snippet}
                    </InspectSlip>

                    <InspectSlip
                      {palette}
                      stamp="AFFILIATION"
                      headline={`${AFFILIATION_TOKENS[activeAffiliation].label} Passport`}
                    >
                      <p class="slip-copy">
                        Grants safe clearance in {AFFILIATION_TOKENS[activeAffiliation].label} cities and matches {AFFILIATION_TOKENS[activeAffiliation].label} security symbols.
                      </p>
                    {#snippet trigger()}
                        <span class="aff-seal">
                          <InlineSymbol id={activeAffiliation} size="2.9rem" />
                        </span>
                    {/snippet}
                    </InspectSlip>
                  </div>
                  <span class="serial-code">{liveAlias.serial}</span>
                </div>
              </div>

              <div class="name-field">
                <span class="typed-value">{formattedName}</span>
                <span class="field-caption">NAME</span>
              </div>

              <div class="dashed-slot">
                <div class="slot-header">
                  <strong>{occupation.name}</strong>
                  <span class="slot-label">COVER OCCUPATION</span>
                </div>
                <p class="slot-rules">
                  <RulesCopy text={occupation.text} />
                </p>
              </div>

              <div class="dashed-slot spec-slot" data-blank={!specialization}>
                {#if specialization}
                  <div class="slot-header">
                    <strong>{specialization.name}</strong>
                    <span class="slot-label">SPECIALIZATION</span>
                  </div>
                  <p class="slot-rules">
                    <RulesCopy text={specialization.text} />
                  </p>
                {:else}
                  <div class="blank-spec">
                    <span class="slot-label">SPECIALIZATION</span>
                  </div>
                {/if}
              </div>

              <!-- Canonical @repo/game Cover Track with pointer-drag metallic foil scratch-off & InspectSlip -->
              <div class="cover-track-block">
                <div class="cover-pips" role="group" aria-label="Scratch-off cover track">
                  {#each coverTrack as outcome, idx (idx)}
                    {@const scratched = idx < effectiveScratched}
                    {@const isNext = idx === effectiveScratched}
                    {@const tip = coverPipSummary(outcome, scratched)}
                    <InspectSlip
                      {palette}
                      stamp={`PIP ${idx + 1} / ${coverTrack.length}`}
                      headline={tip.title}
                      tone={scratched && outcome === "burned" ? "refusal" : "normal"}
                      placement="top"
                    >
                      <p class="slip-copy">
                        {scratched || isNext
                          ? tip.body
                          : `Scratch pip ${effectiveScratched + 1} first — cover foil rubs off left to right.`}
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
                  <span>{Math.max(0, burnAt - effectiveScratched)} until burn ({effectiveScratched}/{coverTrack.length})</span>
                </div>
              </div>

              {#if pose.burnStamp > 0.02}
                <div
                  class="burned-stamp"
                  style:opacity={pose.burnStamp}
                  style:transform={`rotate(-14deg) scale(${1.45 - pose.burnStamp * 0.45})`}
                  aria-label="Alias Burned"
                >
                  ALIAS BURNED
                </div>
              {/if}
            </section>

            <!-- RIGHT PAGE: Operational Dossier OR Living 1962 Visa Stamps with Stage page-turn curl -->
            <section
              class="right-page"
              style:transform={`perspective(900px) rotateY(${pose.pageCurl * -28}deg)`}
              aria-label={pageMode === "visas" ? "Visa travel stamps page" : "Assets and liabilities page"}
            >
              {#if pageMode === "dossier"}
                <div class="assets-stack">
                  {#each dossier.assets as slot (slot.assetId)}
                    {@const def = getAsset(slot.assetId)}
                    {@const isContact = def.category === "contact"}
                    {@const isMurdered = isContact && contactCrossedOut}
                    {#if isContact}
                      <button
                        type="button"
                        class="dashed-slot asset-slot contact-action"
                        data-murdered={isMurdered}
                        aria-pressed={isMurdered}
                        onclick={() => (contactCrossedOut = !contactCrossedOut)}
                      >
                        <div class="slot-header">
                          <strong>
                            {def.name}
                            {#if slot.city}
                              <em>· {slot.city}</em>
                            {/if}
                          </strong>
                          <span class="slot-label">ASSET · CONTACT</span>
                        </div>
                        <p class="slot-rules">
                          <RulesCopy text={def.text} />
                        </p>
                        {#if pose.contactStrike > 0.02}
                          <canvas class="strike-canvas" {@attach drawStrikeCanvas} aria-hidden="true"></canvas>
                        {/if}
                      </button>
                    {:else}
                      <div class="dashed-slot asset-slot">
                        <div class="slot-header">
                          <strong>
                            {def.name}
                            {#if slot.city}
                              <em>· {slot.city}</em>
                            {/if}
                          </strong>
                          <span class="slot-label">ASSET · {def.category.toUpperCase()}</span>
                        </div>
                        <p class="slot-rules">
                          <RulesCopy text={def.text} />
                        </p>

                        {#if def.maxBoxes}
                          <InspectSlip
                            {palette}
                            stamp="GEAR · DOOR 23"
                            headline="Suitcase Full of Money"
                            placement="top"
                          >
                            <p class="slip-copy">
                              Check one box instead of scratching a Cover pip. {3 - suitcaseChecked} of 3 charges remaining.
                            </p>
                          {#snippet trigger()}
                              <div class="suitcase-row" role="group" aria-label="Suitcase Full of Money charges">
                                {#each [0, 1, 2] as boxIdx (boxIdx)}
                                  {@const used = boxIdx < suitcaseChecked}
                                  <button
                                    type="button"
                                    class="money-box"
                                    aria-label={`Suitcase Full of Money charge ${boxIdx + 1} of 3 (${used ? "checked" : "unchecked"})`}
                                    aria-pressed={used}
                                    onclick={() =>
                                      (suitcaseChecked = boxIdx + 1 === suitcaseChecked ? boxIdx : boxIdx + 1)}
                                  >
                                    {used ? "✕" : ""}
                                  </button>
                                {/each}
                                <span class="box-note">Check instead of scratching cover</span>
                              </div>
                          {/snippet}
                          </InspectSlip>
                        {/if}
                      </div>
                    {/if}
                  {/each}
                </div>

                <!-- 2 Textured dark-brown Liability strips with mandatory patterned Region swatches -->
                <div class="liabilities-stack">
                  {#each dossier.liabilities as slot (slot.liabilityId)}
                    {@const def = getLiability(slot.liabilityId)}
                    <div class="liability-strip" style:background-image={`url(${liabilityPaperBg})`}>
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
                        {/if}
                      </div>
                      <p class="liability-rules">
                        <RulesCopy text={def.text} />
                      </p>
                      <span class="liability-caption">LIABILITY</span>
                    </div>
                  {/each}
                </div>
              {:else}
                <div class="visa-page-wrap">
                  <!-- Stamped City Counter & Multi-Page Booklet Navigator -->
                  <div class="visa-counter-bar">
                    <span class="visa-count-pill">
                      <strong>{allStamps.length} / {totalBoardCities}</strong> CITIES STAMPED
                    </span>
                    <div class="visa-pager" role="group" aria-label="Visa booklet pages">
                      <button
                        type="button"
                        class="pager-btn"
                        disabled={clampedVisaPage === 0}
                        onclick={() => turnVisaPage(clampedVisaPage - 1)}
                      >
                        ← Prev
                      </button>
                      <span class="pager-pos">
                        {isMissingCitiesPage ? `Missing (${missingTotal})` : `Pg ${clampedVisaPage + 1}/${totalVisaPages}`}
                      </span>
                      <button
                        type="button"
                        class="pager-btn"
                        disabled={clampedVisaPage >= totalVisaPages - 1}
                        onclick={() => turnVisaPage(clampedVisaPage + 1)}
                      >
                        Next →
                      </button>
                    </div>
                  </div>

                  {#if isMissingCitiesPage}
                    <div class="missing-cities-page" aria-label="Unstamped cities grouped by region">
                      <div class="missing-head">
                        <strong>UNVISITED CITIES INDEX</strong>
                        <span>{missingTotal} REMAINING</span>
                      </div>
                      <div class="missing-region-grid">
                        {#each missingByRegion as group (group.region)}
                          {@const regColor = palette.region[group.region].color}
                          <div class="missing-region-card">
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
                              {group.missing.length > 0 ? group.missing.join(" · ") : "All cities stamped ✓"}
                            </p>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {:else}
                    <img class="visa-canvas" src={visaCanvasUrl} alt="1962 customs and border visa stamps" />
                  {/if}

                  <div class="visa-ribbon">
                    <div class="stamp-adds">
                      {#each BONUS_STAMP_CITIES as bonus (bonus.city)}
                        {@const stamped = allStamps.some((s) => s.city === bonus.city)}
                        <button
                          type="button"
                          class="stamp-add-btn"
                          disabled={stamped}
                          onclick={() => stampBonusCity(bonus)}
                        >
                          {stamped ? `✓ ${bonus.city}` : `+ ${bonus.city}`}
                        </button>
                      {/each}
                      {#if !isMissingCitiesPage}
                        <button
                          type="button"
                          class="stamp-add-btn missing-jump-btn"
                          onclick={() => turnVisaPage(totalVisaPages - 1)}
                        >
                          Missing ({missingTotal}) →
                        </button>
                      {/if}
                    </div>
                  </div>
                </div>
              {/if}

              <!-- Tactile dog-ear page turn corner (replaces boxy gray button) -->
              <InspectSlip
                {palette}
                stamp="PAGE TURN"
                headline={pageMode === "dossier" ? "Turn to Visa Stamps" : "Return to Dossier"}
                align="right"
                placement="top"
              >
                <p class="slip-copy">
                  {pageMode === "dossier"
                    ? `Flip past operational assets to inspect ${allStamps.length} recorded 1962 border-control city stamps.`
                    : "Flip back to this alias's operational Assets and Liabilities."}
                </p>
              {#snippet trigger()}
                  <button
                    type="button"
                    class="dog-ear-flip"
                    aria-label={pageMode === "dossier" ? "Flip to Visa Stamps" : "Back to Operational Dossier"}
                    onclick={flipRightPage}
                  >
                    <span class="dog-ear-label">{pageMode === "dossier" ? `VISAS (${allStamps.length})` : "DOSSIER"}</span>
                  </button>
              {/snippet}
              </InspectSlip>
            </section>
          </div>
        </PaperSheet>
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
    grid-template-columns: 10.6rem minmax(0, 56rem);
    justify-content: center;
    gap: 1.25rem;
    align-items: start;
    max-width: 68.5rem;
    margin-inline: auto;
  }

  .booklet-rail {
    display: grid;
    gap: 0.42rem;
    justify-items: center;
  }

  .booklet-stack {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.05rem 0.65rem;
  }

  .leather-booklet {
    position: relative;
    width: 5.8rem;
    padding: 0;
    border: 2px solid transparent;
    background: transparent;
    cursor: pointer;
    transform: translateX(var(--stack-x)) rotate(var(--stack-tilt));
    box-shadow: var(--shadow-slip);
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .leather-booklet + .leather-booklet {
    margin-top: -3.2rem;
  }

  .leather-booklet:hover {
    transform: translateX(0) rotate(0deg) translateY(-4px);
    z-index: var(--z-pick);
  }

  .leather-booklet[aria-pressed="true"] {
    border-color: var(--signal-attention);
    transform: translateX(0) rotate(0deg) scale(1.04);
    box-shadow: var(--shadow-lifted);
    z-index: var(--z-show);
  }

  .leather-booklet img {
    display: block;
    width: 100%;
    height: auto;
  }

  /* Stitched leather outer passport case rim carrying permanent Chronic Infection biohazard stickers */
  .leather-case-rim {
    width: 100%;
    padding: 0.34rem 0.48rem;
    border-radius: 5px;
    border: 1.5px solid var(--ink-paper);
    outline: 1px dashed var(--ink-passport-foil);
    outline-offset: -4px;
    background-size: 160px 160px;
    box-shadow: var(--shadow-slip);
    display: grid;
    gap: 0.22rem;
    color: var(--surface-map-margin);
  }

  .case-stitch {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-passport-foil);
  }

  .infection-pips {
    display: flex;
    gap: 0.34rem;
  }

  .infection-slot {
    width: 1.45rem;
    height: 1.45rem;
    border: 1.5px dashed var(--ink-passport-foil);
    border-radius: 3px;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--surface-desk) 65%, transparent);
    cursor: help;
  }

  .infection-slot[data-active="true"] {
    border-style: solid;
    border-color: var(--signal-medusa);
    background: color-mix(in srgb, var(--signal-medusa) 26%, var(--surface-desk));
  }

  .case-rule {
    font-size: 0.78rem;
    line-height: 1.28;
    color: var(--surface-manila);
  }

  .temp-alias-bay {
    width: 100%;
    cursor: help;
  }

  .temp-inner {
    padding: 0.36rem 0.5rem;
    color: var(--ink-paper);
    display: grid;
    gap: 0.14rem;
  }

  .temp-head {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.05em;
  }

  .temp-occ {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    line-height: 1.28;
    color: var(--ink-paper-muted);
  }

  .spread-frame {
    position: relative;
    width: 100%;
    max-width: 56rem;
  }

  .leather-binding {
    padding: 0.45rem;
    border-radius: 6px;
    background-size: 220px 220px;
    box-shadow: var(--shadow-document);
  }

  .spread-pages {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    color: var(--ink-paper);
  }

  .sewn-spine {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 6px;
    transform: translateX(-50%);
    background: color-mix(in srgb, var(--ink-paper) 16%, transparent);
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    align-items: center;
    pointer-events: none;
  }

  .sewn-spine span {
    width: 2px;
    height: 16px;
    background: var(--surface-map-margin);
    border-top: 2px solid var(--ink-paper-muted);
    border-bottom: 2px solid var(--ink-paper-muted);
  }

  .left-page,
  .right-page {
    position: relative;
    padding: 0.48rem 0.88rem;
    display: grid;
    gap: 0.3rem;
    align-content: start;
    transform-origin: left center;
  }

  .top-band {
    display: grid;
    grid-template-columns: 6.2rem minmax(0, 1fr);
    gap: 0.7rem;
    align-items: center;
  }

  .photo-frame {
    border: 1.6px solid var(--ink-paper);
    background: var(--surface-map-margin);
    padding: 0.18rem;
    box-shadow: var(--shadow-slip);
  }

  .emblem-column {
    display: grid;
    justify-items: center;
    gap: 0.25rem;
  }

  .printed-marks {
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }

  .seat-standee-badge {
    width: 3rem;
    height: 3.5rem;
    padding: 0.12rem;
    border-radius: 6px;
    border: 2px solid var(--seat-col);
    border-bottom-width: 5px;
    background: color-mix(in srgb, var(--seat-col) 16%, var(--surface-map-margin));
    display: grid;
    place-items: end center;
    cursor: help;
    box-shadow: var(--shadow-slip);
  }

  .aff-seal {
    display: inline-grid;
    place-items: center;
    cursor: help;
  }

  .serial-code {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .name-field {
    border-bottom: 1.6px solid var(--ink-paper);
    padding-bottom: 0.1rem;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.45rem;
  }

  .typed-value {
    font-family: var(--font-typewriter);
    font-size: 1.14rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: var(--ink-paper);
  }

  .field-caption {
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .dashed-slot {
    position: relative;
    padding: 0.32rem 0.52rem;
    border: 1.4px dashed var(--ink-paper-muted);
    border-radius: 5px;
    display: grid;
    gap: 0.12rem;
    background: color-mix(in srgb, var(--surface-map-margin) 46%, transparent);
    text-align: left;
    color: var(--ink-paper);
  }

  .contact-action {
    width: 100%;
    cursor: pointer;
    font-family: inherit;
  }

  .contact-action:hover {
    border-color: var(--signal-espionage-deep);
  }

  .spec-slot[data-blank="true"] {
    min-height: 3.1rem;
    align-content: end;
  }

  .blank-spec {
    display: flex;
    justify-content: flex-end;
  }

  .slot-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.4rem;
  }

  .slot-header strong {
    font-family: var(--font-display);
    font-size: 0.96rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .slot-header em {
    font-style: normal;
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    color: var(--signal-espionage-deep);
  }

  .slot-label {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: var(--ink-paper-muted);
    white-space: nowrap;
  }

  .slot-rules {
    margin: 0;
    font-size: 0.84rem;
    line-height: 1.32;
    color: var(--ink-paper);
  }

  .cover-track-block {
    display: grid;
    gap: 0.2rem;
    margin-top: 0.08rem;
  }

  .cover-pips {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: 0.16rem;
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
    transform: scale(1.08);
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
    letter-spacing: 0.06em;
  }

  .cover-foot span {
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    color: var(--ink-paper-muted);
  }

  .burned-stamp {
    position: absolute;
    left: 1rem;
    top: 42%;
    padding: 0.24rem 0.75rem;
    border: 4px solid var(--signal-espionage);
    color: var(--signal-espionage);
    background: transparent;
    mix-blend-mode: multiply;
    font-family: var(--font-display);
    font-size: 1.85rem;
    font-weight: 800;
    letter-spacing: 0.12em;
    pointer-events: none;
  }

  .assets-stack {
    display: grid;
    gap: 0.3rem;
  }

  .asset-slot[data-murdered="true"] {
    opacity: 0.72;
  }

  .strike-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .suitcase-row {
    display: flex;
    align-items: center;
    gap: 0.32rem;
    margin-top: 0.1rem;
  }

  .money-box {
    width: 1.1rem;
    height: 1.1rem;
    padding: 0;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .box-note {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    color: var(--ink-paper-muted);
  }

  .liabilities-stack {
    display: grid;
    gap: 0.25rem;
    margin-top: 0.04rem;
    padding-bottom: 1.15rem;
  }

  .liability-strip {
    padding: 0.34rem 0.52rem;
    border-radius: 5px;
    background-size: cover;
    border: 2px solid var(--ink-paper);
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
    font-size: 0.94rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-liability);
  }

  .region-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    padding: 0.08rem 0.4rem 0.08rem 0.16rem;
    border: 1px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
  }

  .region-pattern-swatch {
    width: 1.1rem;
    height: 0.84rem;
    border: 1px solid var(--ink-paper);
    flex-shrink: 0;
  }

  .liability-rules {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.3;
    color: var(--surface-manila);
  }

  .liability-caption {
    font-family: var(--font-typewriter);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.07em;
    color: var(--ink-liability);
  }

  .visa-page-wrap {
    display: grid;
    gap: 0.42rem;
    padding-bottom: 1.65rem;
  }

  .visa-counter-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
    padding-bottom: 0.3rem;
    border-bottom: 1.5px solid var(--border-paper);
  }

  .visa-count-pill {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: var(--ink-paper);
  }

  .visa-count-pill strong {
    color: var(--signal-espionage-deep);
  }

  .visa-pager {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
  }

  .pager-btn {
    padding: 0.16rem 0.44rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    cursor: pointer;
  }

  .pager-btn:disabled {
    opacity: 0.42;
    cursor: default;
  }

  .pager-pos {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
    padding-inline: 0.16rem;
  }

  .missing-cities-page {
    display: grid;
    gap: 0.36rem;
  }

  .missing-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-family: var(--font-display);
    font-size: 0.92rem;
    letter-spacing: 0.05em;
  }

  .missing-head span {
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .missing-region-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.36rem;
  }

  .missing-region-card {
    border: 1.2px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 62%, transparent);
    display: grid;
    align-content: start;
  }

  .missing-region-bar {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.14rem 0.34rem;
    border-bottom: 1px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.78rem;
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
    padding: 0.24rem 0.38rem 0.3rem;
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    line-height: 1.34;
    color: var(--ink-paper);
  }

  .visa-canvas {
    display: block;
    width: 100%;
    max-height: 18.2rem;
    object-fit: contain;
    mix-blend-mode: multiply;
  }

  .visa-ribbon {
    display: grid;
    gap: 0.28rem;
    padding-top: 0.3rem;
    border-top: 1px dashed var(--border-paper);
  }

  .stamp-adds {
    display: flex;
    flex-wrap: wrap;
    gap: 0.28rem;
  }

  .stamp-add-btn {
    padding: 0.18rem 0.48rem;
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.74rem;
    font-weight: 700;
    cursor: pointer;
  }

  .stamp-add-btn:disabled {
    opacity: 0.55;
    cursor: default;
  }

  .missing-jump-btn {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    margin-left: auto;
  }

  /* Folded paper dog-ear page turn corner */
  .right-page > :global(.inspect-anchor) {
    position: absolute;
    right: 0;
    bottom: 0;
  }

  .dog-ear-flip {
    position: relative;
    padding: 0.44rem 0.74rem 0.28rem 1.05rem;
    border: 0;
    border-top: 1.5px solid var(--border-paper);
    border-left: 1.5px solid var(--border-paper);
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

  .dog-ear-label {
    pointer-events: none;
  }

  .slip-copy {
    margin: 0;
    font-size: 0.82rem;
    line-height: 1.35;
  }
</style>
