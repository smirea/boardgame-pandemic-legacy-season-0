<script lang="ts">
  import { pack, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { paintMap } from "#lib/board/mapTexture.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import ScanPeek from "#lib/symbols/ScanPeek.svelte";

  export type FolderTab = "intelligence" | "personnel" | "manual" | "calendar";
  export type ArchiveEra = "prologue" | "june" | "december";

  export type LiveFoldersProps = {
    campaign: PlayerView["campaign"];
    initialTab?: FolderTab;
    onclose?: () => void;
  };

  let {
    palette,
    mapBase,
    tab = "intelligence",
    era = "june",
    live,
  }: {
    palette: Palette;
    mapBase?: HTMLImageElement;
    tab?: FolderTab;
    era?: ArchiveEra;
    live?: LiveFoldersProps;
  } = $props();

  let liveTab = $state<FolderTab>("intelligence");
  let clippingPage = $state(0);
  const CLIPS_PER_PAGE = 6;
  let lastInitialTab: FolderTab | undefined = undefined;
  $effect(() => {
    const nextInit = live?.initialTab;
    if (nextInit && nextInit !== lastInitialTab) {
      lastInitialTab = nextInit;
      liveTab = nextInit;
    }
  });
  const activeTab = $derived(live ? liveTab : tab);

  function cleanArchiveCode(rawId: string): string {
    const clean = rawId.replace(/^legacy\/?/i, "").replace(/^operations\/?/i, "OPS ");
    const lower = clean.toLowerCase();
    if (lower.startsWith("00-05")) return "DESK 4";
    if (lower.startsWith("01-")) return "JAN EVAL";
    if (lower.startsWith("02-")) return "FEB EVAL";
    if (lower.startsWith("03-")) return "MAR EVAL";
    if (lower.startsWith("04-01")) return "APR MEMO";
    if (lower.startsWith("04-")) return "APR EVAL";
    if (lower.startsWith("05-")) return "MAY EVAL";
    if (lower.startsWith("06-")) return "JUN EVAL";
    if (lower.startsWith("07-")) return "JUL EVAL";
    if (lower.startsWith("08-10")) return "AUG MEMO";
    if (lower.startsWith("08-")) return "AUG EVAL";
    if (lower.startsWith("09-")) return "SEP EVAL";
    if (lower.startsWith("10-")) return "OCT EVAL";
    if (lower.startsWith("11-")) return "NOV EVAL";
    if (lower.startsWith("12-")) return "DEC EVAL";
    if (/^\d{2}-\d{2}/.test(clean)) return "FIELD MEMO";
    return clean.toUpperCase();
  }

  function cleanArchiveTitle(rawTitle: string): string {
    return rawTitle
      .replace(/\s*\(legacy\/[^)]+\)/gi, "")
      .replace(/\s*\(operations\/[^)]+\)/gi, "")
      .replace(/\blegacy\/\d{2}-\d{2}\b/gi, "")
      .trim();
  }

  function cleanArchiveBody(rawBody: string): string {
    return rawBody
      .replace(/Place this card in your (Intelligence|Personnel) file\.?/gi, "")
      .replace(/Keep this card in your (Intelligence|Personnel) file\.?/gi, "")
      .replace(/\s*->\s*/g, " — ")
      .replace(/\n{2,}/g, "\n\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\s+(?=Q\d+:)/g, "\n")
      .replace(/\s+(?=AGENT SABIK\b)/g, "\n\n")
      .trim();
  }

  type Clipping = {
    id: string;
    code: string;
    title: string;
    era: ArchiveEra;
    body: string;
  };

  const INTEL_CLIPPINGS: readonly Clipping[] = [
    {
      id: "coop-notes",
      code: "00-05",
      title: "Coop's Notes · Field Memo",
      era: "prologue",
      body: "Keep your teams working near Soviet borders and remember Allied flights stay easy. First whispers of Project MEDUSA in Europe and missing Agent Sabik near Novosibirsk.",
    },
    {
      id: "ops-61",
      code: "OPS 61",
      title: "January Field Report (Unedited)",
      era: "june",
      body: "Encountered Sabik in an unheated bunker. Told us the CIA had used him and would use us as well. Said not to trust anyone, especially not Langley.",
    },
    {
      id: "ops-79",
      code: "OPS 79",
      title: "Freight Bill · Ragweed Spores",
      era: "june",
      body: "Maritime shipping manifest seized inside Sabik's Safehouse (Mexico City): bulk agricultural ragweed pollen routed from British exporters toward Siberia.",
    },
    {
      id: "ops-81",
      code: "OPS 81",
      title: "Help from Sabik (Dead-Drop)",
      era: "june",
      body: "Handwritten note left unobtrusively on your desk: once per turn you may ignore an active Restriction while performing a covert action.",
    },
    {
      id: "d123-memo",
      code: "D123",
      title: "June 18, 1961 Cancellation Order",
      era: "december",
      body: "Top Secret from John Cooper: Cancel retrieval of Agent Sabik from captivity in Siberia. Risk deemed acceptable, given the time of great need.",
    },
  ];

  const PERSONNEL_CLIPPINGS: readonly Clipping[] = [
    {
      id: "psych-01",
      code: "01-05",
      title: "January Psych Evaluation",
      era: "prologue",
      body: "Baseline mental state logged by Langley Desk 4. Questions 1–3 filed into Personnel record prior to February MEDUSA trials.",
    },
    {
      id: "psych-03",
      code: "03-06",
      title: "March Evaluation & Oversight",
      era: "june",
      body: "First loyalty tally scored after Project MEDUSA outbreaks. Any deviation triggers permanent Restriction cards in the Operations area.",
    },
    {
      id: "restriction-1",
      code: "OPS 54",
      title: pack.restrictions[0]?.name ?? "Evaluation: Oversight Required",
      era: "june",
      body: pack.restrictions[0]?.text ?? "You may not perform covert actions without additional verification.",
    },
    {
      id: "psych-07",
      code: "07-05",
      title: "July Psych Test · [REDACTED]",
      era: "december",
      body: "Question 11: 'We believe that [REDACTED] is in our best interest.' Dr. Morris logs heightened scrutiny ahead of PEARL.",
    },
    {
      id: "annual-rev",
      code: "12-08",
      title: "1962 Annual Review · D236",
      era: "december",
      body: "CIA Evaluation (Dec. 1962): Exemplary. Final campaign score stamped and permanently sealed inside the Personnel Folder.",
    },
  ];

  // Canonical campaign unlock month for every Field Manual N4245.3 sticker (prevents July/Sep/Nov leaks in June!)
  const RULE_UNLOCK_MONTH: Record<string, number> = {
    L: 2,
    A: 3,
    B: 3,
    C: 3,
    F: 3,
    G: 3,
    Y: 3,
    Z: 3,
    AA: 3,
    BB: 3,
    E: 4,
    H: 4,
    J: 4,
    M: 4,
    K: 5,
    N: 5,
    X: 5,
    O: 6,
    P: 6,
    Q: 6,
    V: 6,
    D: 7,
    T: 7,
    W: 7,
    R: 9,
    S: 11,
    U: 11,
  };

  const RULE_LETTERS = Object.keys(pack.ruleByLetter);
  const ERA_MONTH_LIMIT: Record<ArchiveEra, number> = {
    prologue: 0,
    june: 6,
    december: 12,
  };

  type EvalLabel = "SUCCEEDING" | "ADEQUATE" | "FAILING" | "ACTIVE" | "—";
  type CalendarRow = {
    month: string;
    fundingEarly: number;
    early: EvalLabel;
    fundingLate?: number;
    late: EvalLabel | "ONE CHANCE ONLY";
    isPrologue?: boolean;
    isDec?: boolean;
  };

  // Canonical Debrief Book back-cover chronicle (Prologue starts at 5, Jan Early starts at 5; deltas: -1 / +1 / +2)
  const CALENDAR_DATA: readonly CalendarRow[] = [
    { month: "PROLOGUE", fundingEarly: 5, early: "SUCCEEDING", late: "—", isPrologue: true },
    { month: "JANUARY", fundingEarly: 5, early: "SUCCEEDING", late: "—" },
    { month: "FEBRUARY", fundingEarly: 4, early: "ADEQUATE", late: "—" },
    { month: "MARCH", fundingEarly: 5, early: "FAILING", fundingLate: 7, late: "SUCCEEDING" },
    { month: "APRIL", fundingEarly: 6, early: "ADEQUATE", late: "—" },
    { month: "MAY", fundingEarly: 7, early: "SUCCEEDING", late: "—" },
    { month: "JUNE", fundingEarly: 6, early: "ADEQUATE", late: "—" },
    { month: "JULY", fundingEarly: 7, early: "FAILING", fundingLate: 9, late: "ADEQUATE" },
    { month: "AUGUST", fundingEarly: 10, early: "SUCCEEDING", late: "—" },
    { month: "SEPTEMBER", fundingEarly: 9, early: "ADEQUATE", late: "—" },
    { month: "OCTOBER", fundingEarly: 10, early: "SUCCEEDING", late: "—" },
    { month: "NOVEMBER", fundingEarly: 9, early: "ADEQUATE", late: "—" },
    { month: "DECEMBER", fundingEarly: 10, early: "ACTIVE", late: "ONE CHANCE ONLY", isDec: true },
  ];

  let selectedClippingId = $state("coop-notes");
  let selectedRuleLetter = $state("A");
  let manualPage = $state(0);
  let glancingAtMap = $state(false);
  let calendarScanOpen = $state(false);

  const stage = new Stage();
  stage.add("folder", { slide: 1, glance: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);
  const pose = $derived(stage.poses.folder ?? { slide: 1, glance: 0 });

  const eraOrder: Record<ArchiveEra, number> = { prologue: 0, june: 1, december: 2 };
  const liveIntelClippings = $derived.by<readonly Clipping[]>(() => {
    if (!live) return [];
    const c = live.campaign;
    const out: Clipping[] = c.intelFile.map((item) => ({
      id: item.id,
      code: cleanArchiveCode(item.id),
      title: cleanArchiveTitle(item.title),
      era: "prologue",
      body: cleanArchiveBody(item.text),
    }));
    if (c.transmissionMethod && !c.intelFile.some((f) => f.id === "legacy/04-01")) {
      out.push({
        id: "live-transmission",
        code: "APR MEMO",
        title: "MEDUSA Transmission Filing",
        era: "june",
        body: `Reported transmission vector: ${c.transmissionMethod.replace(/-/g, " ")}.`,
      });
    }
    if (c.deploymentReport && !c.intelFile.some((f) => f.id === "legacy/08-10")) {
      out.push({
        id: "live-deployment",
        code: "AUG MEMO",
        title: "MEDUSA Deployment Filing",
        era: "december",
        body: `Reported deployment vector: ${c.deploymentReport.replace(/-/g, " ")}.`,
      });
    }
    if (out.length === 0) {
      out.push({
        id: "intel-empty",
        code: "DESK 4",
        title: "Intelligence Pocket Open",
        era: "prologue",
        body: "No permanent intelligence memos filed yet. Complete field briefings and reports to file documents here.",
      });
    }
    return out;
  });

  const livePersonnelClippings = $derived.by<readonly Clipping[]>(() => {
    if (!live) return [];
    const c = live.campaign;
    const out: Clipping[] = c.personnelFile.map((item) => ({
      id: item.id,
      code: cleanArchiveCode(item.id),
      title: cleanArchiveTitle(item.title),
      era: "prologue",
      body: cleanArchiveBody(item.text),
    }));
    for (const rid of c.restrictions) {
      const def = pack.restrictions.find((r) => r.id === rid);
      out.push({
        id: `restriction-${rid}`,
        code: "OVERSIGHT",
        title: def?.name ?? rid,
        era: "june",
        body: def?.text ?? "Active campaign oversight restriction.",
      });
    }
    if (out.length === 0) {
      out.push({
        id: "personnel-empty",
        code: "LANGLEY",
        title: "Personnel Jacket Open",
        era: "prologue",
        body: "No psychological evaluations or oversight directives filed yet.",
      });
    }
    return out;
  });

  const activeClippings = $derived(
    live
      ? activeTab === "personnel"
        ? livePersonnelClippings
        : liveIntelClippings
      : (activeTab === "personnel" ? PERSONNEL_CLIPPINGS : INTEL_CLIPPINGS).filter(
          (c) => eraOrder[c.era] <= eraOrder[era],
        ),
  );
  const totalClipPages = $derived(Math.max(1, Math.ceil(activeClippings.length / CLIPS_PER_PAGE)));
  const clampedClipPage = $derived(Math.min(clippingPage, totalClipPages - 1));
  const pagedClippings = $derived(
    activeClippings.slice(clampedClipPage * CLIPS_PER_PAGE, (clampedClipPage + 1) * CLIPS_PER_PAGE),
  );
  const selectedClipping = $derived(
    pagedClippings.find((c) => c.id === selectedClippingId) ?? pagedClippings[0] ?? activeClippings[0]!,
  );

  const unlockedLetterSet = $derived(
    live
      ? new Set(live.campaign.rules as readonly string[])
      : new Set(RULE_LETTERS.filter((letter) => (RULE_UNLOCK_MONTH[letter] ?? 12) <= ERA_MONTH_LIMIT[era])),
  );
  const visibleRuleLetters = $derived(RULE_LETTERS.slice(manualPage * 14, manualPage * 14 + 14));
  const selectedRule = $derived(pack.ruleByLetter[selectedRuleLetter] ?? pack.ruleByLetter.A!);

  const effectiveCalendarRows = $derived.by<readonly CalendarRow[]>(() => {
    if (!live) return CALENDAR_DATA;
    const c = live.campaign;
    return pack.monthNames.map((name, monthIdx) => {
      const earlyRes = c.results.find((r) => r.month === monthIdx && r.attempt === 1);
      const lateRes = c.results.find((r) => r.month === monthIdx && r.attempt === 2);
      const isCurrent = c.month === monthIdx;
      return {
        month: name.toUpperCase(),
        fundingEarly: earlyRes?.fundingBefore ?? (isCurrent ? c.funding : 0),
        early: earlyRes?.evaluation ?? (isCurrent && c.attempt === 1 ? "ACTIVE" : "—"),
        fundingLate: lateRes?.fundingBefore ?? (isCurrent && c.attempt === 2 ? c.funding : undefined),
        late:
          monthIdx === 12
            ? "ONE CHANCE ONLY"
            : lateRes?.evaluation ?? (isCurrent && c.attempt === 2 ? "ACTIVE" : "—"),
        isPrologue: monthIdx === 0,
        isDec: monthIdx === 12,
      };
    });
  });

  const visibleCalendarRows = $derived(
    live ? live.campaign.month + 1 : era === "prologue" ? 1 : era === "june" ? 7 : 13,
  );
  const mapUrl = $derived(!live && mapBase ? paintMap(palette, mapBase, 1).toDataURL("image/jpeg", 0.88) : null);
  const effectiveEraLabel = $derived(
    live ? `${live.campaign.monthName.toUpperCase()} 1962` : `${era.toUpperCase()} 1962`,
  );

  function pickClipping(id: string) {
    selectedClippingId = id;
    soundscape.playFoley("folder-tuck");
    if (stage.poses.folder) stage.poses.folder.slide = 0;
    stage.play({
      name: `Slide ${id} clipping out from manila folder pocket`,
      steps: [{ move: "folder", to: { slide: 1 }, ms: 260, ease: "glide" }],
    });
  }

  function pickRule(letter: string) {
    selectedRuleLetter = letter;
    soundscape.playFoley("paper-slide");
  }

  function toggleGlance() {
    glancingAtMap = !glancingAtMap;
    soundscape.playFoley("paper-slide");
    stage.play({
      name: glancingAtMap ? "Slide archive aside to inspect map" : "Return archive onto desk",
      steps: [{ move: "folder", to: { glance: glancingAtMap ? 1 : 0 }, ms: 280, ease: "glide" }],
    });
  }

  function formatRuleParagraphs(text: string): string[] {
    return text
      .split(/\n+/)
      .map((line) => line.replace(/^#+\s*/, "").trim())
      .filter(Boolean);
  }
</script>

<DeskSurface {palette} transparent={Boolean(live)}>
  {#if live}
    <div class="live-folders-bar">
      <div class="live-folders-tabs" role="tablist" aria-label="Campaign dossiers">
        {#each [
          { id: "intelligence", label: "Intelligence" },
          { id: "personnel", label: "Personnel" },
          { id: "manual", label: "Field Manual" },
          { id: "calendar", label: "1962 Calendar" },
        ] as item (item.id)}
          <button
            type="button"
            role="tab"
            class="live-tab-btn"
            aria-selected={activeTab === item.id}
            onclick={() => {
              liveTab = item.id as FolderTab;
              clippingPage = 0;
              soundscape.playFoley("paper-slide");
            }}
            data-testid={`folders-tab-${item.id}`}
          >
            {item.label}
          </button>
        {/each}
      </div>
      {#if live.onclose}
        <button type="button" class="live-tab-btn close" onclick={live.onclose} data-testid="folders-close">
          Return to Board
        </button>
      {/if}
    </div>
  {/if}

  <div
    class="folders-stage"
    data-stage-pose={JSON.stringify(pose)}
    {@attach feedback("FoldersArchive", () => ({
      tab: activeTab,
      era,
      glancingAtMap,
      selectedClippingId: selectedClipping?.id,
      selectedRuleLetter,
      unlockedRuleCount: unlockedLetterSet.size,
    }))}
  >
    {#if mapUrl}
      <div class="map-underlay-wrap" class:revealed={glancingAtMap} aria-hidden={!glancingAtMap}>
        <img class="map-underlay" src={mapUrl} alt="1962 world map resting beneath archive" draggable="false" />
      </div>
    {/if}

    <div
      class="folders-overlay"
      class:aside={glancingAtMap}
      style:transform={pose.glance > 0.01 ? `translateX(${pose.glance * 116}%)` : undefined}
      style:opacity={Math.max(0, 1 - pose.glance * 1.15)}
    >
      {#if activeTab === "intelligence" || activeTab === "personnel"}
        <!-- Open Manila Folder Left (clean stamped cover + protruding loose paper tabs) + Pulled Document Right -->
        <div class="folder-spread">
          <div class="folder-assembly">
            <PaperSheet {palette} stock={activeTab === "personnel" ? "manila-deep" : "manila"} tilt={-0.6} seed={activeTab === "personnel" ? 88 : 44}>
              <div class="folder-cover" data-kind={activeTab}>
                <div class="folder-tab-ear">{activeTab === "intelligence" ? "INTELLIGENCE FILE" : "PERSONNEL FILE"}</div>
                <div class="cover-frame">
                  <div class="cover-heading">
                    <h2>{activeTab === "intelligence" ? "INTELLIGENCE" : "PERSONNEL"}</h2>
                    <div class="cover-rule"></div>
                    {#if activeTab === "personnel"}
                      <div class="cover-rule secondary"></div>
                    {/if}
                  </div>
                  <div class="cover-spacer">
                    <span class="file-serial">EYES ONLY · {effectiveEraLabel}</span>
                  </div>
                  <div class="top-secret-stamp">TOP SECRET</div>
                </div>
              </div>
            </PaperSheet>

            <!-- Protruding loose manila paper tabs peeking out the right pocket lip (paged cleanly for 720px height) -->
            <div class="protruding-tabs" role="list" aria-label={`${activeTab} folder loose clippings`}>
              {#each pagedClippings as clip, idx (clip.id)}
                <button
                  type="button"
                  class="protruding-slip"
                  style:--tilt={`${(idx % 2 === 0 ? -1 : 1) * 0.7}deg`}
                  aria-pressed={selectedClipping?.id === clip.id}
                  onclick={() => pickClipping(clip.id)}
                >
                  <span class="clip-code">{clip.code}</span>
                  <strong>{clip.title}</strong>
                </button>
              {/each}
              {#if totalClipPages > 1}
                <div class="folder-leaf-nav">
                  <button
                    type="button"
                    class="leaf-btn"
                    disabled={clampedClipPage === 0}
                    onclick={() => (clippingPage = Math.max(0, clampedClipPage - 1))}
                  >
                    ‹ Prev Leaf
                  </button>
                  <button
                    type="button"
                    class="leaf-btn"
                    disabled={clampedClipPage >= totalClipPages - 1}
                    onclick={() => (clippingPage = Math.min(totalClipPages - 1, clampedClipPage + 1))}
                  >
                    Next Leaf ›
                  </button>
                </div>
              {/if}
            </div>
          </div>

          <div
            class="pulled-doc"
            style:transform={`translateX(${(1 - pose.slide) * -76}px) rotate(${(1 - pose.slide) * -1.4}deg)`}
          >
            <PaperSheet {palette} stock="security" tilt={0.5} seed={selectedClipping ? selectedClipping.code.length * 17 : 9}>
              <article class="doc-sheet">
                <header class="doc-head">
                  <span class="micro-stamp">{activeTab === "intelligence" ? "INTELLIGENCE FILE" : "PERSONNEL FILE"} · {effectiveEraLabel}</span>
                  <span class="code-pill">{selectedClipping?.code}</span>
                </header>
                <h3>{selectedClipping?.title}</h3>
                <p class="doc-body"><RulesCopy text={selectedClipping?.body ?? ""} /></p>
              </article>
            </PaperSheet>
          </div>
        </div>
      {:else if activeTab === "manual"}
        <!-- Two-Page Spoiler-Safe Field Manual N4245.3 Spread (Real Campaign Month Gating · Zero Truncation) -->
        <div class="manual-spread">
          <PaperSheet {palette} stock="manila" tilt={-0.25} seed={245}>
            <section class="manual-slots" aria-label="Field Manual N4245.3 rule sticker slots">
              <header class="manual-head">
                <div>
                  <span class="micro-stamp">DEPARTMENT OF SABOTAGE · FIELD MANUAL NO. N4245.3</span>
                  <h3>RULE STICKER SLOTS (A – BB)</h3>
                </div>
                <div class="page-switch">
                  <button type="button" class="pg-btn" aria-pressed={manualPage === 0} onclick={() => (manualPage = 0)}>Slots A–O</button>
                  <button type="button" class="pg-btn" aria-pressed={manualPage === 1} onclick={() => (manualPage = 1)}>Slots P–BB</button>
                </div>
              </header>

              <div class="slot-grid">
                {#each visibleRuleLetters as letter (letter)}
                  {@const unlocked = unlockedLetterSet.has(letter)}
                  {@const rule = pack.ruleByLetter[letter]!}
                  <button
                    type="button"
                    class="rule-slot"
                    class:unlocked
                    aria-pressed={selectedRuleLetter === letter}
                    onclick={() => pickRule(letter)}
                  >
                    <span class="slot-letter">RULE {letter}</span>
                    <span class="slot-state">{unlocked ? `p.${rule.page} · PASTED` : "BLANK SLOT"}</span>
                  </button>
                {/each}
              </div>
            </section>
          </PaperSheet>

          <PaperSheet {palette} stock="manila-deep" tilt={0.3} seed={selectedRuleLetter.charCodeAt(0) * 13}>
            <article class="rule-detail">
              <header class="doc-head">
                <span class="micro-stamp">MANUAL PAGE {selectedRule.page} · SLOT {selectedRule.letter}</span>
                <span class="code-pill" data-unlocked={unlockedLetterSet.has(selectedRule.letter)}>
                  {unlockedLetterSet.has(selectedRule.letter) ? "PASTED STICKER" : "SEALED"}
                </span>
              </header>

              {#if unlockedLetterSet.has(selectedRule.letter)}
                <h3>{selectedRule.title}</h3>
                <div class="rule-paragraphs">
                  {#each formatRuleParagraphs(selectedRule.text) as para, idx (idx)}
                    <p class="rule-para"><RulesCopy text={para} /></p>
                  {/each}
                </div>
              {:else}
                <h3>BLANK RULEBOOK SLOT {selectedRule.letter}</h3>
                <p class="doc-body">
                  Blank numbered space in Field Manual No. N4245.3. Paste the matching rule sticker here when unsealed from a Dossier Door or Safe Deposit Box during a later month.
                </p>
              {/if}
            </article>
          </PaperSheet>
        </div>
      {:else}
        <!-- Full-Width Debrief Book Back Cover: GAME CALENDAR – 1962 (Prologue + Jan–Dec Early/Late · Funding 5) -->
        <PaperSheet {palette} stock="manila" tilt={-0.18} seed={1962}>
          <section class="calendar-sheet" aria-label="1962 Mission Calendar and Chronicle">
            <header class="cal-head">
              <div>
                <span class="micro-stamp cal-delta-line">FUNDING DELTA · SUCCEEDING −1 · ADEQUATE +1 · FAILING +2</span>
                <h3>GAME CALENDAR – 1962 ({effectiveEraLabel})</h3>
              </div>
              <div class="cal-head-right">
                <span class="dec-warning">DEC · ONE CHANCE ONLY</span>
                {#if !live}
                  <ScanPeek
                    {palette}
                    title="Game Calendar – 1962"
                    code="CAL-62"
                    scanPath="media/original/b5e3f04c9b8167f5bde1ceb24bb49d0e9695b308.jpg"
                    caption="Original printed Z-Man Games Game Calendar – 1962 (Prologue starts at Funding 5; Funding deltas −1 / +1 / +2; Door 14 triggers above 10)."
                    bind:open={calendarScanOpen}
                  />
                {/if}
              </div>
            </header>

            <div class="cal-grid">
              {#each effectiveCalendarRows as row, idx (row.month)}
                {@const reached = idx < visibleCalendarRows}
                <div class="cal-cell" class:reached class:december={row.isDec} class:prologue={row.isPrologue}>
                  <div class="cal-top">
                    <strong>{row.month}</strong>
                    <span>
                      FUNDING {reached
                        ? row.fundingLate !== undefined
                          ? `${row.fundingEarly} → ${row.fundingLate}`
                          : row.fundingEarly
                        : "—"}
                    </span>
                  </div>
                  <div class="attempt-stack">
                    {#if row.isDec}
                      <div class="att-line dec-single">
                        <span class="att-slot">FINAL</span>
                        <span class="att-badge dec-only">ONE CHANCE ONLY</span>
                      </div>
                    {:else}
                      <div class="att-line">
                        <span class="att-slot">{row.isPrologue ? "ALL" : "EARLY"}</span>
                        <span class="att-badge" data-eval={reached ? row.early : "LOCKED"}>
                          {reached ? row.early : "—"}
                        </span>
                      </div>
                      {#if !row.isPrologue}
                        <div class="att-line">
                          <span class="att-slot">LATE</span>
                          <span class="att-badge" data-eval={reached ? row.late : "LOCKED"}>
                            {reached ? row.late : "—"}
                          </span>
                        </div>
                      {/if}
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          </section>
        </PaperSheet>
      {/if}
    </div>

    {#if mapUrl}
      <button type="button" class="glance-btn" aria-pressed={glancingAtMap} onclick={toggleGlance}>
        {glancingAtMap ? "Return Archive to Desk" : "Slide Aside — Glance at Map"}
      </button>
    {/if}
  </div>
</DeskSurface>

<style>
  .live-folders-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-2-5);
  }

  .live-folders-tabs {
    display: inline-flex;
    flex-wrap: wrap;
    gap: var(--space-1-5);
  }

  .live-tab-btn {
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

  .live-tab-btn[aria-selected="true"],
  .live-tab-btn.close {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .folder-leaf-nav {
    display: flex;
    gap: var(--space-1-5);
    margin-top: var(--space-1);
  }

  .leaf-btn {
    flex: 1;
    padding: var(--space-1) var(--space-2);
    border: 1.2px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    cursor: pointer;
  }

  .leaf-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .folders-stage {
    position: relative;
    min-height: 29.5rem;
    display: grid;
    align-items: center;
    overflow: hidden;
  }

  .map-underlay-wrap {
    position: absolute;
    inset: 0.45rem;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0.22;
    transition: opacity var(--duration-standard) var(--ease-mechanical);
    pointer-events: none;
  }

  .map-underlay-wrap.revealed {
    opacity: 1;
  }

  .map-underlay {
    display: block;
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    box-shadow: var(--shadow-document);
  }

  .folders-overlay {
    position: relative;
    z-index: var(--z-hud);
    display: grid;
    gap: var(--space-3);
    padding-bottom: var(--space-9);
  }

  .folders-overlay.aside {
    pointer-events: none;
  }

  .glance-btn {
    position: absolute;
    left: 0.55rem;
    bottom: 0.35rem;
    z-index: var(--z-bar);
    padding: var(--space-1) var(--space-2-5);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-manila);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.05em;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .glance-btn[aria-pressed="true"] {
    top: 0.6rem;
    bottom: auto;
    background: var(--signal-attention);
  }

  .cal-delta-line {
    font-size: var(--font-size-label);
    letter-spacing: 0.04em;
    white-space: nowrap;
  }

  .att-line.dec-single {
    padding: var(--space-1) 0;
  }

  .folder-spread {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-4);
    align-items: start;
    max-width: 66rem;
    margin-inline: auto;
  }

  .manual-spread {
    display: grid;
    grid-template-columns: 1.04fr 1fr;
    gap: var(--space-4);
    align-items: start;
  }

  .folder-assembly {
    display: grid;
    grid-template-columns: 14.8rem 14.5rem;
    gap: var(--space-2);
    align-items: start;
  }

  /* Authentic compact manila folder spine + stamped cover (no giant blank paper void) */
  .folder-cover {
    padding: var(--space-2) var(--space-2-5) var(--space-2-5);
    color: var(--ink-paper);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-1-5);
    min-height: 15.5rem;
  }

  .folder-tab-ear {
    justify-self: start;
    padding: var(--space-0-5) var(--space-2-5);
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-control);
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .cover-frame {
    padding: var(--space-3-5) var(--space-3-5);
    border: 2.5px solid var(--ink-paper);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--space-2-5);
  }

  .folder-cover[data-kind="personnel"] .cover-frame {
    border-style: double;
    border-width: 4px;
  }

  .cover-heading {
    display: grid;
    gap: var(--space-1);
    text-align: center;
  }

  .folder-cover[data-kind="personnel"] .cover-heading {
    text-align: left;
  }

  .cover-heading h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    letter-spacing: 0.15em;
  }

  .cover-rule {
    height: var(--space-0-5);
    background: var(--ink-paper);
  }

  .cover-rule.secondary {
    width: 72%;
    opacity: 0.55;
  }

  .cover-spacer {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-2-5) 0;
  }

  .file-serial,
  .file-count {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    white-space: nowrap;
    color: var(--ink-paper-muted);
  }

  .top-secret-stamp {
    align-self: flex-end;
    padding: var(--space-0-5) var(--space-2-5);
    border: 2.5px solid var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    letter-spacing: 0.12em;
    transform: rotate(-3deg);
    opacity: 0.86;
  }

  /* Protruding loose manila paper slips peeking out from folder pocket */
  .protruding-tabs {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--space-1-5);
    padding: var(--space-2) 0;
  }

  .protruding-slip {
    padding: var(--space-2) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    border-left: 4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    display: grid;
    gap: var(--space-0-5);
    text-align: left;
    transform: rotate(var(--tilt));
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }

  .protruding-slip:hover {
    transform: translateX(4px) rotate(0deg);
  }

  .protruding-slip[aria-pressed="true"] {
    background: var(--signal-attention);
    border-left-color: var(--signal-espionage-deep);
    transform: translateX(8px) rotate(0deg);
  }

  .clip-code {
    justify-self: start;
    padding: var(--space-0-5) var(--space-1-5);
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
  }

  .protruding-slip strong {
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
    line-height: 1.15;
  }

  .pulled-doc {
    display: grid;
    align-self: start;
    max-width: 34rem;
  }

  .doc-sheet,
  .rule-detail,
  .manual-slots,
  .calendar-sheet {
    padding: var(--space-3-5) var(--space-4);
    display: grid;
    gap: var(--space-2);
    color: var(--ink-paper);
  }

  .doc-head,
  .manual-head,
  .cal-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: var(--space-1);
  }

  .cal-head-right {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
  }

  .micro-stamp {
    display: block;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-paper-muted);
  }

  h3 {
    margin: var(--space-0-5) 0 0;
    font-family: var(--font-display);
    font-size: var(--font-size-card-title);
    font-weight: 800;
    text-transform: uppercase;
  }

  .code-pill {
    padding: var(--space-0-5) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    white-space: nowrap;
  }

  .code-pill[data-unlocked="true"] {
    background: var(--surface-blueprint-deep);
    border-color: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
  }

  .doc-body {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.48;
    white-space: pre-line;
  }

  .rule-paragraphs {
    display: grid;
    gap: var(--space-1-5);
  }

  .rule-para {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.4;
  }

  .doc-foot,
  .unlock-note {
    padding-top: var(--space-1-5);
    border-top: 1px dashed var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-body);
    line-height: 1.34;
    color: var(--ink-paper-muted);
  }

  .page-switch {
    display: flex;
    gap: var(--space-1);
    flex-shrink: 0;
  }

  .pg-btn {
    padding: var(--space-1) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    white-space: nowrap;
    cursor: pointer;
  }

  .pg-btn[aria-pressed="true"] {
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .slot-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .rule-slot {
    padding: var(--space-1-5) var(--space-1-5);
    border: 1.5px dashed var(--ink-paper-muted);
    background: color-mix(in srgb, var(--surface-map-margin) 48%, transparent);
    color: var(--ink-paper);
    display: grid;
    gap: var(--space-0-5);
    text-align: left;
    cursor: pointer;
  }

  .rule-slot.unlocked {
    border-style: solid;
    border-color: var(--ink-paper);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-slip);
  }

  .rule-slot[aria-pressed="true"] {
    outline: 2.2px solid var(--signal-espionage-deep);
    background: var(--signal-attention);
  }

  .slot-letter {
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
  }

  .slot-state {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-telemetry);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .dec-warning {
    padding: var(--space-0-5) var(--space-2);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
    font-weight: 800;
    letter-spacing: 0.08em;
    white-space: nowrap;
  }

  .cal-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-1-5);
  }

  .cal-cell {
    width: 100%;
    padding: var(--space-1-5) var(--space-2);
    border: 1.4px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 56%, transparent);
    display: grid;
    gap: var(--space-1);
    box-sizing: border-box;
  }

  .cal-cell.reached {
    border-color: var(--ink-paper);
    background: var(--surface-map-margin);
  }

  .cal-cell.prologue {
    border-color: var(--surface-blueprint-deep);
  }

  .cal-cell.december {
    border: 2px solid var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--signal-espionage) 14%, var(--surface-map-margin));
  }

  .cal-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-1);
    font-family: var(--font-display);
    font-size: var(--font-size-body);
    font-weight: 800;
  }

  .cal-top span {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .attempt-stack {
    display: grid;
    gap: var(--space-0-5);
  }

  .att-line {
    display: grid;
    grid-template-columns: 2.85rem minmax(0, 1fr);
    gap: var(--space-1);
    align-items: center;
  }

  .att-slot {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    color: var(--ink-paper-muted);
  }

  .att-badge {
    padding: var(--space-0-5) var(--space-1);
    border: 1px solid var(--border-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    text-align: center;
    white-space: nowrap;
  }

  .att-badge[data-eval="SUCCEEDING"] {
    background: color-mix(in srgb, var(--surface-passport-allied) 18%, var(--surface-map-margin));
    border-color: var(--surface-passport-allied);
    color: var(--surface-passport-allied);
  }

  .att-badge[data-eval="ADEQUATE"] {
    background: color-mix(in srgb, var(--signal-attention) 32%, var(--surface-map-margin));
    border-color: var(--ink-paper);
  }

  .att-badge[data-eval="FAILING"] {
    background: color-mix(in srgb, var(--signal-espionage) 22%, var(--surface-map-margin));
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .att-badge.dec-only {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }
</style>
