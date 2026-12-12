import { MILESTONES, pack, peopleIds, travelAwards } from "@repo/game";
import { allThemeTokenNames } from "#lib/design/tokens.ts";

export type DebugGroupId =
  | "foundations"
  | "tabletop"
  | "agents"
  | "campaign"
  | "gameplay"
  | "tooling";

export type DebugEndpointStatus = "stub" | "in-progress" | "ready";
export type DebugEndpointKind = "subsystem" | "workbench";

export type DebugSlug =
  | "tone"
  | "symbology"
  | "animations"
  | "renderer"
  | "pieces"
  | "cards"
  | "infiltration"
  | "characters"
  | "passports"
  | "character-builder"
  | "wardrobe-2d"
  | "travel-rewards"
  | "characters-3d"
  | "legacy-deck"
  | "packages"
  | "rituals"
  | "story"
  | "audio"
  | "hud"
  | "crisis"
  | "folders"
  | "campaign-flow"
  | "presence"
  | "workbench"
  | "trailer"
  | "game";

export type DebugGroup = {
  id: DebugGroupId;
  code: string;
  label: string;
  description: string;
};

export type DebugEndpoint = {
  slug: DebugSlug;
  href: `/debug/${DebugSlug}`;
  group: DebugGroupId;
  kind: DebugEndpointKind;
  title: string;
  shortTitle: string;
  status: DebugEndpointStatus;
  summary: string;
  metrics: readonly { label: string; value: string }[];
  inventory: readonly string[];
  tuningPlan: readonly string[];
  designRefs: readonly string[];
};

const totalLegacyCards = Object.keys(pack.legacyArchive).length;
const totalDebriefEntries = Object.keys(pack.debriefArchive).length;
const totalOperationsCards = Object.keys(pack.operationsArchive).length;
const totalBoxes = Object.keys(pack.boxArchive).length;
const totalDoors = Object.keys(pack.doorArchive).length;
const totalRules = Object.keys(pack.ruleByLetter).length;
const totalSites = Object.keys(pack.sites).length;
const totalRooms = Object.keys(pack.roomById).length;
const totalSecurityTokens = pack.box0006Tokens.length + pack.box0003Tokens.length;
const totalThemeTokens = allThemeTokenNames().length;

export const DEBUG_GROUPS: readonly DebugGroup[] = [
  {
    id: "foundations",
    code: "01",
    label: "Design System & Motion",
    description:
      "1962 spy-noir tone, semantic tokens, materials, inline symbology, hover grammar, and self-describing 3D motion choreography.",
  },
  {
    id: "tabletop",
    code: "02",
    label: "Board, Pieces & Artifacts",
    description:
      "The 3D back-room desk and printed-layout world map, tabletop pieces, city and deck cards, and blueprint infiltration compounds.",
  },
  {
    id: "agents",
    code: "03",
    label: "Characters & Passports",
    description:
      "Recurring Cold War cast, separate diplomatic passports, travel stamps, and the tactile passport-forging builder.",
  },
  {
    id: "campaign",
    code: "04",
    label: "Legacy, Rituals, Story & Audio",
    description:
      "Legacy Deck briefings, Game Box & dossier openings, destructive rituals, Debrief stories, and 1962 soundscape.",
  },
  {
    id: "gameplay",
    code: "05",
    label: "HUD, Crises & Campaign Flow",
    description:
      "Single-screen laptop table chrome, crisis interrupts, paper folders/archives, lobby, upkeep, and December finale.",
  },
  {
    id: "tooling",
    code: "06",
    label: "Presence & Workbench",
    description:
      "Multiplayer cursors/pings/drawings/consensus plus deterministic scenarios, studio viewports, pose sampling, and replays.",
  },
] as const;

export const DEBUG_ENDPOINTS: readonly DebugEndpoint[] = [
  {
    slug: "tone",
    href: "/debug/tone",
    group: "foundations",
    kind: "workbench",
    title: "Tone, Theme & Materials",
    shortTitle: "Tone & Theme",
    status: "in-progress",
    summary:
      "1960s wry-competence spy-noir tone board: 12 animated month title cards, saturated tokens compared flat and under desk lamp light, typography readability floor, copy register, and character & film references.",
    metrics: [
      { label: "Theme Tokens", value: String(totalThemeTokens) },
      { label: "Regions + Patterns", value: String(pack.regions.length) },
      { label: "Month Cards", value: "12" },
    ],
    inventory: [
      "12 animated 1960s film-title month cards (iris, blinds, split, rings across six saturated fields)",
      "Situation Room back-room desk surfaces (--surface-desk, --surface-desk-wood, --surface-chrome, lamp/window/ember light tokens)",
      "Physical paper & print stocks: folded map ocean/land/margin/creases, manila, deep manila, security paper, liability brown, blueprint cyan",
      "Diplomatic passport leathers (--surface-passport-allied / neutral / soviet), gold foil ink, and scratch-off silver cover foil",
      "Three typographic voices: Jost (--font-ui), Saira Condensed (--font-display), Courier Prime (--font-typewriter + tabular-nums), plus proposed 16 px / 14 px readability floors",
      "Six regions pairing muted archival hues + tints with distinct 1962 geometric patterns (stripes, chevrons, diamonds, crosses, scallops, waves)",
      "Three affiliation medallions (compass-star, globe, hammer-sickle) and four passport seat colors with rim contrast",
      "Wry-competence copy register (flat vs wry vs parody), camp boundaries, character casting direction, and film references",
    ],
    tuningPlan: [
      "Click each month title card to verify its film-device transition and saturated field framing",
      "Compare every semantic swatch flat vs lit under the desk lamp on dark walnut",
      "Audit contrast and material wear (coffee rings, paper clips, creases, torn fibers, ink stamps) across all stocks",
      "Add a handwriting voice token for Sabik's dead-drop notes and finalize readable size floors on the 3D map",
    ],
    designRefs: [
      "DESIGN.md §5 (Period Aesthetic & Single Token Source of Truth)",
      "apps/ui/src/routes/theme.css",
      "apps/ui/src/lib/design/tokens.ts",
      "apps/ui/src/routes/debug/tone/+page.svelte",
    ],
  },
  {
    slug: "symbology",
    href: "/debug/symbology",
    group: "foundations",
    kind: "workbench",
    title: "Symbology, Tooltips & Scan Peek",
    shortTitle: "Symbology & Inspection",
    status: "in-progress",
    summary:
      "Standardize universal inline game symbols, custom game-native hover inspection surfaces, engine-derived refusal explanations, and the unobtrusive in-place peek at original printed component scans.",
    metrics: [
      { label: "Affiliations", value: String(pack.affiliations.length) },
      { label: "Rule Stickers", value: String(totalRules) },
      { label: "Clarifications", value: String(pack.rulebookClarifications.length) },
    ],
    inventory: [
      "Universal inline symbol glyphs for prose & status copy (affiliation medallions, agent silhouette, team van, safehouse, surveillance eye, target bullseye, cover pip, MEDUSA cube, Incident/Outbreak, Debrief ref)",
      "Rich text / rules-copy token parser rendering inline icons consistently everywhere",
      "Game-native custom hover inspection surfaces (replacing all native HTML title tooltips)",
      "Hoverable inspection cards for deeper breakdowns (deck odds, intensified Threat memory, alias abilities, locked-action reject() reasons)",
      "Hold-key / button original printed scan peek overlay backed by /api/scans/* and docs/game/media/",
    ],
    tuningPlan: [
      "Inline symbology legibility test inside UI sans, display condensed, and typewriter paragraphs",
      "Hover timing, viewport collision clamping, and interactive hover-into-tooltip feel",
      "Action refusal tooltip showcase fed directly from @repo/game reject() explanations",
      "Original scan peek framing, upright orientation verification, and toggle ergonomics",
    ],
    designRefs: [
      "DESIGN.md §6 (Universal inline symbology)",
      "DESIGN.md §7 (Hover to inspect, click to act; single legality oracle)",
      "@stefan.inc/boardgame-engine/svelte (HoverTip, TopTip)",
    ],
  },
  {
    slug: "animations",
    href: "/debug/animations",
    group: "foundations",
    kind: "workbench",
    title: "Animations, Interactions & Tension",
    shortTitle: "Animations & Tension",
    status: "in-progress",
    summary:
      "Choreograph physical 3D desk motion through the self-describing Sequence/Stage engine and AnimationCue[] stream, guaranteeing zero pop-in or teleportation, reverse-play Undo, and focus-gated ambient dread.",
    metrics: [
      { label: "Cue Types", value: "28" },
      { label: "Pacing Tiers", value: "4" },
      { label: "Tension Channels", value: "6" },
    ],
    inventory: [
      "Self-describing Sequence & Stage engine (apps/ui/src/lib/motion/) driving 3D transforms with mid-air takeover, reverse-play Undo, and plain-text motion descriptions",
      "CueSequencer integration translating packages/game/src/timeline.ts AnimationCue[] into continuous desk choreography without blocking input",
      "Object permanence transitions: pawn route hops, dashed flight arcs, card deals/discards/shuffles, papers slipping into folders/briefcases",
      "Natural tabletop spread layout math (organic angle, elevation, dynamic scaling to fit with zero scrollbars)",
      "Four pacing tiers: Routine (snappy physical 160–240ms), Beat (1–2s), Setpiece (2–5s), and player-paced Showstoppers",
      "Focus-gated ambient animations (steam, cigar smoke, tension halos via data-ambient-animation + html[data-window-inactive] pause + prefers-reduced-motion)",
      "Living dread atmosphere states: Threat 3→4 vignette deepening, primed 3-agent/3-cube halos, MEDUSA cold shift, low cover, Satellites overhead, December midnight tone",
    ],
    tuningPlan: [
      "Individual AnimationCue trigger buttons with playback speed scrubber (0.25×, 0.5×, 1×, 2×) and reverse-play Undo",
      "Pose-sampling pop-in & teleportation detector checking every channel delta frame-by-frame",
      "Simulated tab-inactive toggle verifying all ambient loops halt immediately",
      "Interactive dread slider combining Threat Level, primed cities, MEDUSA presence, cover remaining, and December mode",
    ],
    designRefs: [
      "DESIGN.md",
      "apps/ui/src/lib/motion/ (sequence, playback, stage)",
      "packages/game/src/timeline.ts & @stefan.inc/boardgame-engine/svelte (CueSequencer)",
    ],
  },
  {
    slug: "renderer",
    href: "/debug/renderer",
    group: "tabletop",
    kind: "subsystem",
    title: "3D Tabletop & World Map",
    shortTitle: "Renderer & Map",
    status: "in-progress",
    summary:
      "Live Threlte 3D back-room desk: full-frame 16:9 Gemini-illustrated 1962 cartographic world map stripped of printed rules/tracks/deck clutter (48 cities, scan-verified routes), live 3D 12-month (JAN–DEC) and Threat Level tracks hugging the folded paper, strategic prop placement (ashtray over South Pacific ocean, coffee tucked in top-right corner, unmarked deck on bottom-right ocean), embossed 3D passports thrown open, self-describing motion log, and reverse-play Undo.",
    metrics: [
      { label: "Cities", value: String(pack.cities.length) },
      { label: "Regions", value: String(pack.regions.length) },
      { label: "Tracks", value: "Month + Threat" },
    ],
    inventory: [
      "16:9 Gemini-illustrated 1962 cartographic base map (world-map-base.jpg) filling nearly the whole viewport with token-driven 48 city tiles, region borders, and 15 scan-verified route corrections—free of printed instructions, legend, protocols, tracks, and deck boxes",
      "Physical 3D rendered game tracks hugging the folded paper: 12 clickable campaign month chits (JAN–DEC only, grease-pencil cross-off on click) and 6 escalating Threat Level medallions (2–4) with an animated 3D bezel marker",
      "Back-room desk props placed over open ocean and corners so gameplay stays unobstructed: 1962 mid-century cigar ashtray with ember & smoke over the lower-left South Pacific, china coffee cup with steam tucked into the top-right corner, subtle coffee ring, Venetian-blind window light, and warm overhead lamp",
      "Tile-sized 3D seat pawns (four fit cleanly inside one city), embossed 3D leather passports peeking at the near edge that throw open under a leaning camera, and unmarked Player Deck/Discard stacks straddling the bottom-right edge of the board",
      "Self-describing motion log & reverse-play Undo (Z key), zero-FPS-at-rest rendering, city-name pixel readout, and window.__desk pose hook",
      "Next to layer on the map: dynamic city stickers (Safehouse, Surveillance, Exposed, Contaminated, Control Center, Bugged), Checkpoints, Pursuit trails, Satellites, and live Track markers",
    ],
    tuningPlan: [
      "Verify full board framing, city-name legibility, and real click interactions (move pawn, throw passport open, draw/discard card, reverse-play Undo) at 1440×900 and 1280×720",
      "Add interactive city-state toggles (agents 0–3, cubes 0–3, safehouse, surveillance, exposed, contaminated, control center, bugged, pursuit)",
      "Worst-case density stress test (4 pawns + 3 teams + 3 agents + 3 cubes + safehouse + incident in one cluster like Europe)",
      "Tune home camera vs lean-in framing so map reminder panels and city names stay comfortably readable",
    ],
    designRefs: [
      "DESIGN.md §1, §2, §5 (Folded Map & Orthogonal Semantic Identities)",
      "apps/ui/src/lib/scene/ & apps/ui/src/lib/board/board-layout.json",
      "apps/ui/src/routes/debug/renderer/+page.svelte",
      "docs/game/board.md & packages/game/src/content/pack.ts",
    ],
  },
  {
    slug: "pieces",
    href: "/debug/pieces",
    group: "tabletop",
    kind: "workbench",
    title: "Pieces, Standees, Vehicles & Tokens",
    shortTitle: "Pieces & Vehicles",
    status: "in-progress",
    summary:
      "3D tabletop specimen studio for live Passport-Disguise Standees (with 1–4 multi-agent fan-out), Grok + Blender 3D Travel Vehicle Morphs (roadster, spy launch, twin-prop airliner carrying the live disguised pilot face), Team Vans, Enemy Agents, MEDUSA cubes, Safehouses, Recon Satellite, tokens & stickers.",
    metrics: [
      { label: "Agents / Cubes", value: `${pack.supplies.agents} / 28` },
      { label: "Security Tokens", value: String(totalSecurityTokens) },
      { label: "Team Vans", value: String(pack.supplies.teamsPerAffiliation * 3) },
    ],
    inventory: [
      "4 tile-sized 3D Passport Seat Pawns (Black, Green, Pink, White — sized so four stand inside one city with crisp rim contrast)",
      "9 Team Vans across Allied, Neutral, and Soviet affiliations (active vs in-supply states, Transport Crew carry pairing)",
      "36 Enemy Agents, 28 MEDUSA Disease Cubes (green biohazard silhouette), and 8 Safehouses (printed/permanent vs temporary)",
      "14 Incident/Outbreak tokens, 12 Pursuit tokens, 12 Roadblock Checkpoints, 5 Reconnaissance Satellites, 12 Action tokens, 3 Objective tokens, Threat marker",
      "Infiltration Security Tokens: Box 0006 (9 keypad tokens) & Box 0003 (21 region/affiliation tokens) in facedown & revealed states",
      "Sticker Sheets: Permanent Safehouse (5), Counter-Surveillance (10+), Contamination (12), PEARL Tunnel (5), Chronic Infection, Alias Burned stamp",
      "Physical tabletop supply trays showing remaining counts accurately as pieces leave and return",
    ],
    tuningPlan: [
      "Exact-scale piece gallery rendered over all 6 region background tints plus ocean and blueprint stock",
      "Stacking & grouping rules for 1–3 Agents, 1–3 Disease cubes, multiple vans, and 4 pawns on one city",
      "Selectable / highlighted (--signal-attention) and hovered states for every interactive piece",
      "Original scan comparisons from docs/game/records/token/, pawn/, team/, sticker/, and pearl/",
    ],
    designRefs: [
      "DESIGN.md §2, §5 (Orthogonal Semantic Identities)",
      "apps/ui/src/lib/scene/parts/Pawn.svelte",
      "docs/game/CATALOG.md & packages/game/src/content/pack.ts (STARTING_SUPPLIES)",
    ],
  },
  {
    slug: "cards",
    href: "/debug/cards",
    group: "tabletop",
    kind: "subsystem",
    title: "Cards & Decks",
    shortTitle: "Cards & Decks",
    status: "in-progress",
    summary:
      "Production gallery for Season 0 cards: all 48 Player City cards cut full-bleed from the printed map with affiliation themes, medallions, and interactive desk play marks—expanding to Threat, Event, Symptom, Operations, and deck piles.",
    metrics: [
      { label: "City / Threat", value: `${pack.cities.length} / ${pack.cities.length}` },
      { label: "Events / Symptoms", value: `${pack.events.length} / ${pack.symptomNames.length}` },
      { label: "Operations", value: String(totalOperationsCards) },
    ],
    inventory: [
      "Built: 48 Player City cards cut full-bleed from the desk map centered on each city, with region spine, keypad key, colored affiliation medallion beside the region bar, and subtle territory tint",
      "Built: Interactive desk play-marks bench (your seat pin, shown at gate stamp, clipped set counter, ruled out cross, circled target, stapled quiet/hot city report, dimmed locked state) — noting Season 0 puts no stickers or searches on Player cards",
      "Event cards (17 total: 5 starting + 12 legacy-unlocked, distinguishing Play Any Time vs Actions Only)",
      "Escalation cards (bold condensed ESCALATION alert styling), 5 Regional Satellite cards, and Relapse (09-11)",
      "12 Symptom cards (Mild Paralysis, Difficulty Breathing, Memory Loss, etc. — distressed medical styling & locked un-discardable indicator)",
      "Threat Deck City cards (48 cities with bottom-card Incident effect text) + Exposed Infection cards (starting intensity 0–3)",
      `Operations Deck cards (${totalOperationsCards} numbered cards 50–89: Mission Objectives with hidden/trial card tuck slots, 10 Psych Restrictions ops 50–59, Field Reports, Intel, Discretionary Budget, Help from Sabik)`,
      "4 Temporary Alias cards, 4 Player Reference cards, physical deck stacks, discard fans, Game End exile pile, and live deck-odds / Threat-memory hover inspection",
    ],
    tuningPlan: [
      "Toggle combinations of play marks on the featured bench and pick any of the 48 city cards to inspect layout clearance",
      "Build Threat, Event, Escalation, Symptom, Operations, Alias, and Reference card painters using the same print grammar",
      "Side-by-side comparison with original printed scans from docs/game/records/player/, threat/, event/, operations/, and alias/",
      "Tabletop spread stress test for 7–8 card hands (Prescription Pills) and 6-card Forecast reordering",
    ],
    designRefs: [
      "DESIGN.md §2 (Natural tabletop spreads), §5, §6 (Live deck probabilities & Threat memory), §7",
      "apps/ui/src/lib/cards/cityCard.ts & apps/ui/src/routes/debug/cards/+page.svelte",
      "packages/game/src/content/pack.ts & @stefan.inc/boardgame-engine/svelte (HandFan, CardSpread, DeckPile)",
    ],
  },
  {
    slug: "infiltration",
    href: "/debug/infiltration",
    group: "tabletop",
    kind: "subsystem",
    title: "Infiltration Blueprints",
    shortTitle: "Infiltration",
    status: "in-progress",
    summary:
      "Tune the World Map → Blueprint Cyan architectural transition and interactive indoor compound layouts across all four infiltration sites, culminating in the 14-door / 17-room PEARL Compound.",
    metrics: [
      { label: "Sites", value: String(totalSites) },
      { label: "Total Rooms", value: String(totalRooms) },
      { label: "PEARL Doors / Hatchways", value: `${Object.keys(pack.pearlDoors).length} / 5` },
    ],
    inventory: [
      "World Map → Blueprint Cyan (--surface-blueprint / --surface-blueprint-deep / --ink-blueprint) floor-plan transition",
      "Sabik's Safehouse in Mexico City (Ops 70–71, 3 rooms, Neutral alias required)",
      "Sabik's HQ in Leningrad (Ops 72–73, 4 rooms, Soviet alias required)",
      "CIA Headquarters at Langley in Washington (Ops 74–75, 4 rooms, Allied alias required, Sabik branch)",
      "PEARL Compound in Novosibirsk (Box 0003 false bottom, 14 numbered dossier doors unfolding 17 rooms + 16 security corridors + 5 hatchways)",
      "Facedown & revealed Security token slots on corridor walls, live card-matching indicators (Rule R + Portable Computing Device ±1)",
      "PEARL Tunnel sticker placement on hatchways (keypad sum ≥ 10), Door 41 Records Room overlay slam, and room entry/Mop-Up effects",
    ],
    tuningPlan: [
      "Site switcher across all 4 compounds with toggles for opened PEARL doors (1–14), placed Tunnels, and Door 41 overlay",
      "Interactive Security token flip & hand-card satisfaction preview along corridor edges",
      "Pawn placement inside rooms, Mop-Up cover-scratch room warnings, and instant Step-Aside-to-World-Map toggle",
      "PEARL blueprint fit check at 1440×900 and 1280×720 with zero scrollbars as all 14 doors unfold",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/content/pack.ts (INFILTRATION_SITES)",
    ],
  },
  {
    slug: "characters",
    href: "/debug/characters",
    group: "agents",
    kind: "workbench",
    title: "Characters, Cast & Voices",
    shortTitle: "Characters & Cast",
    status: "in-progress",
    summary: "Recurring cast busts, multi-pose dialogue scenes, and voice playback.",
    metrics: [
      { label: "Named Cast", value: "3 + Narrator" },
      { label: "Agent Seats", value: "4" },
      { label: "Briefing Styles", value: "4" },
    ],
    inventory: [
      "John Cooper ('Coop'): warm sepia paper-clipped portrait, coffee-ringed manila briefing card, conversational-brisk warm baritone",
      "Dr. Helen Morris: crisp red-bordered portrait, immaculate manila UPDATE with --signal-espionage-deep hairline rule, clipped brisk cool alto",
      "Agent Charles Sabik: early obscured coat/collar silhouette + creased handwritten black-ink dead-drop notes → November translucent-skin COdA unmasking, urgent raspy tenor-baritone",
      "Station / Debrief Narrator: unseen archive/radio presence paired with Debrief Book N4245.4 typewriter print, crisp brisk neutrality",
      "Player Field Agents (4 seats): painted 1962 spy-poster portraits + period disguise overlay alignment + optional short punchy barks",
      "Character entrance choreography (warm mentor intro, May Morris tonal snap, August betrayal memo, November bare-desk note)",
    ],
    tuningPlan: [
      "Roster Distinctness Matrix visual & vocal comparison side-by-side (verifying silhouette, signature prop, and zero look/voice twins)",
      "Portrait + stationery frame pairing preview across Coop, Morris, Sabik (hidden vs unmasked), and Narrator",
      "Voice line & cadence auditioner verifying anti-drawl conversational-to-brisk pacing",
      "Arc-beat entrance preview (Prologue Coop, May 05-01 Morris takeover, Nov 11-01 Sabik note & Ops 76 reveal)",
    ],
    designRefs: [
      "DESIGN.md",
      "apps/ui/src/lib/characters/cast.ts (CAST_ROSTER & CharacterPoseMap)",
      "apps/ui/src/lib/story/storyManifest.generated.ts",
    ],
  },
  {
    slug: "passports",
    href: "/debug/passports",
    group: "agents",
    kind: "subsystem",
    title: "Passports, Cover & Travel Stamps",
    shortTitle: "Passports",
    status: "in-progress",
    summary: "Allied, Neutral, and Soviet passports, scratch-off cover tracks, assets, liabilities, and visa stamp pages.",
    metrics: [
      { label: "Affiliations", value: String(pack.affiliations.length) },
      { label: "Assets / Liabilities", value: `${pack.assets.length} / ${pack.liabilities.length}` },
      { label: "Occupations / Specs", value: `${pack.occupations.length} / ${pack.specializations.length}` },
    ],
    inventory: [
      "Separate physical embossed leather passport booklets per unlocked affiliation (--surface-passport-allied / neutral / soviet with --ink-passport-foil, embossed cover name, and seat-colored band — prototyped in 3D on /debug/renderer)",
      "Two-page security-paper identity spread: portrait + disguise layers, typed codename, Cover Occupation, Specialization, Assets, Liabilities, and Cover Track",
      "Scratch-off metallic cover track (--surface-cover-foil): unscratched pips, clean security paper, revealed Liability symbols, final burn pip, and slammed ALIAS BURNED stamp",
      "Attached Assets (Contacts with city + murdered strike-through line, Visas with city stamp, Gear + Suitcase Full of Money checkboxes) & Liabilities with region markers",
      "Shared agent passport case / cover badge carrying permanent Chronic Infection stickers (Debrief 105) visibly across all affiliation booklets",
      "Living visa/travel-stamp back pages recording period 1962 city entry stamps on arrival with regional and world travel awards",
      "Growing multi-passport stack & Safehouse Change Alias swap animation, plus Temporary Alias slip state",
    ],
    tuningPlan: [
      "Passport stack mode toggle: 1 booklet (Jan) → 2 booklets (Apr Box 0007) → 3 booklets (Aug Box 0002)",
      "Interactive page flip between embossed cover, 2-page identity spread, and filled travel-stamp visa pages",
      "Live state toggles: cover scratched (0–10), burned stamp, dead contact strike-through, Chronic Infection count, full asset/liability load",
      "Original scan comparison against docs/game/records/passport/ and sticker-sheet/",
    ],
    designRefs: [
      "DESIGN.md",
      "apps/ui/src/lib/scene/art.ts & apps/ui/src/lib/scene/parts/Passport.svelte",
      "packages/game/src/state.ts (Passport, AliasPage) & pack.ts (OCCUPATIONS, ASSETS, LIABILITIES)",
    ],
  },
  {
    slug: "character-builder",
    href: "/debug/character-builder",
    group: "agents",
    kind: "subsystem",
    title: "Character Builder & Passport Forge",
    shortTitle: "Character Builder",
    status: "in-progress",
    summary: "Passport forging bench for January Allied, April Neutral (Box 0007), and August Soviet (Box 0002) aliases.",
    metrics: [
      { label: "Forge Milestones", value: "3 (Jan/Apr/Aug)" },
      { label: "Occupations / Tier", value: "4 per affiliation" },
      { label: "Seat Colors", value: "4" },
    ],
    inventory: [
      "Illustrated fitting room with an open passport, signed photograph and occupation slip",
      "Portrait selector (base agent portrait selected in January and automatically carried forward into April Neutral & August Soviet reveals)",
      "Shared outfits, hats, eyewear, facial hair and lapel pins with instant preview",
      "Mechanical typewriter codename entry directly onto the security paper line (zero sterile form inputs or browser autofill)",
      "Cover Occupation spread (4 Allied, 4 Neutral, or 4 Soviet occupations with inline symbology & ability preview) + Specialization badge",
      "Sign each alias to seal its name and cover occupation",
      "Multi-seat tabletop coordination showing which seats have finished forging and which are still working",
    ],
    tuningPlan: [
      "Affiliation reveal switcher: January Allied (first-ever passport), April Neutral (Box 0007 showstopper), August Soviet (Box 0002 showstopper)",
      "Disguise sticker alignment & layering sandbox across every base portrait",
      "Full 1440×900 and 1280×720 single-screen fit verification (zero scrolling, zero form-card chrome)",
      "Solo multi-hand vs 4-seat simultaneous forging state preview",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/scenarios.ts (january-forge, april-passport2, august-soviet)",
    ],
  },
  {
    slug: "wardrobe-2d",
    href: "/debug/wardrobe-2d",
    group: "agents",
    kind: "workbench",
    title: "2D Wardrobe & Identity",
    shortTitle: "2D Wardrobe",
    status: "ready",
    summary: "Fit the entire travel collection to illustrated operatives across all twelve booklets.",
    metrics: [
      { label: "Operatives", value: String(peopleIds.length) },
      { label: "Travel pieces", value: String(travelAwards.length) },
      { label: "Aliases per operative", value: "3" },
    ],
    inventory: [
      "Fitted hair, headwear, eyewear and tailoring on a travel poster and matching passport photograph",
      "Session-only cover names, signatures and scratch tracks",
    ],
    tuningPlan: ["Compare silhouette, facial fit and document legibility across covers."],
    designRefs: ["apps/ui/src/routes/debug/wardrobe-2d/+page.svelte"],
  },
  {
    slug: "travel-rewards",
    href: "/debug/travel-rewards",
    group: "agents",
    kind: "subsystem",
    title: "Travel rewards",
    shortTitle: "Travel rewards",
    status: "ready",
    summary: "Replay a visa, regional collection or full passport without touching a campaign.",
    metrics: [{ label: "Travel pieces", value: String(travelAwards.length) }],
    inventory: ["Passport impression", "Regional editions", "Tailored outfit"],
    tuningPlan: ["Compare individual and shared releases on every booklet."],
    designRefs: ["docs/design/directives/003-travel.md"],
  },
  {
    slug: "characters-3d",
    href: "/debug/characters-3d",
    group: "agents",
    kind: "workbench",
    title: "3D Characters & Wardrobe Arena",
    shortTitle: "3D Characters",
    status: "ready",
    summary:
      "Experimental 3D character builder comparison arena: evaluate rigged male & female operative models with swappable 3D hairstyles, hats, jewelry, and scarves across AI model delegates and open-source character kits.",
    metrics: [
      { label: "AI Builders", value: "4 models" },
      { label: "OSS Kits", value: "2 kits" },
      { label: "Wardrobe Slots", value: "Hair / Hat / Jewelry / Scarf" },
    ],
    inventory: [
      "Unified 3D inspection turntable stage with OrbitControls, camera presets, skeleton/joint overlay, wireframe toggle, and live geometry telemetry",
      "4 competing AI-authored full-body rigged character builders (Codex GPT-6.2 Sol, Grok 4.7 xhigh fast, Claude Opus 5.5 high, Gemini 4 Neon xhigh)",
      "Open-source 3D modular character kit examples integrated into the same builder interface",
      "Per-builder male & female bodies, 2 hairstyles per gender, 2 hats, 2 jewelry pieces, 1 scarf, rigged poses, and build-time / polygon / bone stats",
    ],
    tuningPlan: [
      "Switch across all AI and open-source builders while keeping wardrobe and camera inspection effortless",
      "Toggle Rig Bones and rigged poses to inspect skinning, joint hierarchy, and wardrobe socket attachment tracking",
      "Compare build duration, triangle counts, bone counts, visual craft, and extensibility for full Season 0 wardrobe support",
    ],
    designRefs: [
      "apps/ui/src/lib/characters3d/types.ts",
      "apps/ui/src/lib/characters3d/Character3DStudio.svelte",
      "apps/ui/src/routes/debug/characters-3d/+page.svelte",
    ],
  },
  {
    slug: "legacy-deck",
    href: "/debug/legacy-deck",
    group: "campaign",
    kind: "subsystem",
    title: "Legacy Deck & Briefings",
    shortTitle: "Legacy Deck",
    status: "in-progress",
    summary:
      "Browse, step through, and tune the complete Legacy Deck reading experience—Part 1, Part 2, and the Box 0005 Sealed Alternate Deck—including STOP/PAUSE gates, monthly briefings, Psych Evaluations, and campaign reports.",
    metrics: [
      { label: "Total Cards", value: String(totalLegacyCards) },
      { label: "Main Order", value: String(pack.legacyDrawOrder.length) },
      { label: "Sealed (0005)", value: String(pack.sealedLegacyOrder.length) },
    ],
    inventory: [
      "Physical Legacy Deck stack (Part 1 Prologue–Jun, Part 2 Jul–Dec, Sealed Box 0005 Nov–Dec) with thick STOP & PAUSE divider cards",
      "Card-flip reveal choreography advancing from card to card until the next STOP or PAUSE gate",
      "Monthly briefings & updates styled per speaker (Coop's coffee-ringed manila, Morris's red-ruled UPDATE, Sabik's bare-desk folded note)",
      "Interactive Psych Evaluation cards (01-05, 03-06, 07-05 — agree/disagree & 1–5 scales, tally animation, Restriction slamming into Operations)",
      "Interactive campaign reports: Transmission Method Report (04-01) and MEDUSA Deployment Report (08-10)",
      "Unlock instruction beats triggered directly by cards (OPEN BOX, OPEN DOOR, ADD RULE STICKER, DESTROY CARD, FILE IN FOLDER)",
    ],
    tuningPlan: [
      "Jump directly to any Legacy card from 00-01 through 12-08 plus sealed-11-01 through sealed-12-08",
      "Toggle CIA vs Sabik branch and preview full reading sequences between STOP/PAUSE boundaries",
      "Side-by-side comparison with original printed Legacy card scans from docs/game/records/legacy/",
      "Step-aside-to-board toggle verification during active briefings and Psych tests",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/content/archive.generated.ts (LEGACY_ARCHIVE, LEGACY_DRAW_ORDER, SEALED_LEGACY_ORDER)",
    ],
  },
  {
    slug: "packages",
    href: "/debug/packages",
    group: "campaign",
    kind: "subsystem",
    title: "Package Opening, Game Box & Doors",
    shortTitle: "Packages & Box",
    status: "in-progress",
    summary:
      `Build and storyboard the campaign's signature physical discovery rituals: the persistent Game Box at the desk edge, all ${totalBoxes} Safe Deposit Boxes, the September Box 0003 False Bottom reveal, and ${totalDoors} perforated Dossier Doors.`,
    metrics: [
      { label: "Safe Deposit Boxes", value: String(totalBoxes) },
      { label: "Dossier Doors", value: String(totalDoors) },
      { label: "Dossier Folios", value: "3" },
    ],
    inventory: [
      "Persistent Game Box resting at the Situation Room desk edge from Prologue onward (interactive lid lift + compartmentalized tray)",
      "Safe Deposit Boxes 0001, 0002, 0004, 0005, 0006, 0007, 0008 (pull from tray, pop seal, audit Keep/Drop/Translate contents)",
      "September Showstopper — Box 0003 False Bottom: inspect missing slot, lift tray, discover loose cardboard seam, pry & tear false bottom to unfold PEARL Compound",
      `Three Manila Dossier Folios containing ${totalDoors} perforated numbered/lettered doors (11–47, A–U) with dotted tear-line peel animation`,
      "Storyboarded unlock choreography: emerge from box/door → display clearly → travel continuously to permanent resting home (supply pool, city, deck + visible shuffle, or folder)",
      "New persistent UI chrome reveal beats with deliberate emphasis pause when a box introduces a new action, tray, passport stack, or compound view",
    ],
    tuningPlan: [
      "Trigger any Box (0001–0008) or Dossier Door (11–47, A–U) opening sequence in isolation",
      "Interactive Game Box tray inspector showing sealed, opened, missing (0003), and destroyed (0005) slots across months",
      "Beat-by-beat storyboard stepper (pause/replay each beat: emerge → register → land → chrome emphasis)",
      "Keep / Drop / Translate audit checklist view comparing physical archive box contents to digital unlock beats",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/content/archive.generated.ts (BOX_ARCHIVE, DOOR_ARCHIVE)",
    ],
  },
  {
    slug: "rituals",
    href: "/debug/rituals",
    group: "campaign",
    kind: "subsystem",
    title: "Destruction, Scratch-Off & Rituals",
    shortTitle: "Rituals & Destruction",
    status: "in-progress",
    summary:
      "Tune every chunky, irreversible, hands-on tactile ritual so legacy losses and permanent alterations feel physically weighty rather than sterile confirm dialogs.",
    metrics: [
      { label: "Core Rituals", value: "7" },
      { label: "Cover Track States", value: "11 / alias" },
      { label: "Synced Forks", value: "6" },
    ],
    inventory: [
      "Drag-to-tear / hold-to-rip card destruction along ragged paper fibers with drifting scraps (rejected Field Reports, Coop's Discretionary Budget, unused Infection cards, Restrictions)",
      "Heavy multi-rip / deck destruction (ripping the entire remaining CIA Legacy Deck unread on Sabik branch) & crushing unopened Safe Deposit Box 0005 (CIA branch)",
      "Metallic scratch-off foil rubbing (--surface-cover-foil flaking silver dust to expose clean paper, Liability symbol, or final burn pip)",
      "ALIAS BURNED crimson ink stamp impact slamming onto a compromised passport spread",
      "Heavy permanent pen strike-through across a murdered Contact (November CIA branch D139)",
      "Permanent sticker press ritual (Chronic Infection onto passport cover, Exposed/Contaminated/Safehouse onto cities, Tunnels onto PEARL)",
      "The New Zealand Briefcase (Door 14): knocking foley, black briefcase sliding onto desk, Open clasps (Door 19 cash/opals) vs Detonate (Door 24 smoldering bugs)",
    ],
    tuningPlan: [
      "Interactive sandbox for every ritual with instant Reset button to tune drag resistance, tear jaggedness, foil scratch radius, and stamp recoil",
      "Last-2-pips cover-scratch tension pacing preview (slowing scratch reveal before Liability or ALIAS BURNED)",
      "Synchronized group-witness simulation showing how peers watch an irreversible act together",
      "Foley trigger synchronization markers for tear, metallic scrape, stamp thump, briefcase clasp, and detonation",
    ],
    designRefs: [
      "DESIGN.md",
      "apps/ui/src/lib/rituals/RitualBench.svelte",
    ],
  },
  {
    slug: "story",
    href: "/debug/story",
    group: "campaign",
    kind: "subsystem",
    title: "Story Scenes, Debrief Book & Moral Forks",
    shortTitle: "Story & Debriefs",
    status: "in-progress",
    summary:
      `Stage and tune the full 12-month espionage narrative—all ${totalDebriefEntries} Debrief Book N4245.4 entries, character-styled scenes, synced moral forks, and a Story Mode walkthrough across both CIA and Sabik branches.`,
    metrics: [
      { label: "Debrief Entries", value: String(totalDebriefEntries) },
      { label: "Campaign Acts", value: "3 (Prologue–Dec)" },
      { label: "Major Branches", value: "2 (CIA / Sabik)" },
    ],
    inventory: [
      "Debrief Book N4245.4 presentation (typewriter print, classification stamps, inline symbology, unlocked history without spoilers)",
      "Key campaign setpieces & twists: Bunker warning (D210), May Morris takeover (05-01), Coop's 1961 betrayal memo (D123), PEARL clinical log (D182), 'No cure for anyone' (D180)",
      "Three Field Report dilemmas (Ops 60/61, 62/63, 64/65): lay both reports side-by-side, file one into the Intelligence Folder, rip the other",
      "November Great Schism (11-01 bare-desk folded note → Ops 76 'AN OFFER' unmasking → synced table vote CIA vs Sabik)",
      "December Syringe Standoff (D181 / D184): Cooper alive in San Francisco, high-tension three-way moral vote",
      "Story Mode interactive campaign timeline stepper (jump to any month/beat, flip branch choices, replay scenes without playing full board turns)",
    ],
    tuningPlan: [
      "Jump to any Debrief entry (D100–D252) with spoiler-tag toggle and original printed scan peek",
      "Preview every major moral fork with synced multi-seat consensus voting simulation",
      "Act I / Act II / Act III Story Mode progression rail to review narrative flow end-to-end",
      "Step-aside-to-board transition test from every story overlay",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/content/archive.generated.ts (DEBRIEF_ARCHIVE)",
    ],
  },
  {
    slug: "audio",
    href: "/debug/audio",
    group: "campaign",
    kind: "workbench",
    title: "Music, Foley & Soundscape",
    shortTitle: "Music & Audio",
    status: "in-progress",
    summary:
      "Design and tune the adaptive 1962 cool-jazz & Cold War espionage music engine, crisp analog tabletop foley soundboard, character voice playback, and focus/replay audio ducking.",
    metrics: [
      { label: "Music Layers", value: "Espionage + MEDUSA" },
      { label: "Foley Families", value: "Paper / Metal / Radio" },
      { label: "Voice Cast", value: "4 + Agent Barks" },
    ],
    inventory: [
      "Adaptive 1962 cool-jazz / upright-bass & brushed-percussion tension score reacting smoothly to Threat Level (2 → 3 → 4)",
      "MEDUSA era harmonic dread layer threading eerily into the spy score from March onward as exposed cities accumulate",
      "December midnight crisis & near-silence drop before pivotal confrontations (Morris takeover, D182 log, Ops 76 unmasking, D181/D184 standoff)",
      "Analog foley suite: paper slide, jagged paper rip, folder tuck, Game Box lid lift, dossier door peel, typewriter clack, metallic foil scratch, rubber stamp thump, radar ping, radio click, briefcase clasps & blast",
      "Voiced briefing & debrief audio playback bus with priority ducking, interrupt handling, and crisp anti-drawl pacing",
      "Single persisted mute/volume control, automatic pause on tab blur/hide, and hush/compression during fast-forward replays",
    ],
    tuningPlan: [
      "Live adaptive score simulator sliders (Threat Level, primed cities, MEDUSA intensity, infiltration mode, December crisis)",
      "One-click foley soundboard for every tabletop action and ritual",
      "Character voice queue & ducking tester (verifying music ducks cleanly under spoken lines and pauses when window loses focus)",
      "Offline synthesis / asset verification panel ensuring zero broken audio buffers",
    ],
    designRefs: [
      "DESIGN.md",
      "apps/ui/src/lib/audio/contract.ts & apps/ui/src/lib/characters/cast.ts",
    ],
  },
  {
    slug: "hud",
    href: "/debug/hud",
    group: "gameplay",
    kind: "subsystem",
    title: "Tabletop HUD, Hand & Turn Controls",
    shortTitle: "HUD & Hand",
    status: "in-progress",
    summary:
      "Compose the single-screen laptop tabletop controls at 1440×900 and 1280×720—giving non-printed controls (end turn, undo, sound, log, deck odds, refusal reasons) believable homes inside the 3D desk without dashboard boxes.",
    metrics: [
      { label: "Reference View", value: "1440×900" },
      { label: "Min Laptop View", value: "1280×720" },
      { label: "Actions / Rules", value: "35+ actions" },
    ],
    inventory: [
      "Boxless, full-bleed Situation Room desk framing the 3D world map with minimal peripheral chrome",
      "Four corner seat passport booklets peeking from the desk edge (local player in fixed home edge; thrown open smoothly on click)",
      "Active player hand fan (up to 7–8 cards) with direct card-drag / click-to-act manipulation and legal-use highlights",
      "Physical homes for controls with no printed counterpart: end turn, reverse-play undo, sound mute/volume, log, deck odds, and engine refusal reasons",
      "Active Operations/Objectives rail (1–3 objectives, hidden target card indicator, faceup trial cards) & active Restrictions strip",
      "Top-level live tracks: Month/Attempt calendar badge, Funding, Threat Level, Incidents/Outbreaks, Player/Threat deck counters with hover odds",
      "Step-aside-to-board control for every overlay + instant Undo control (escalating to playful table consensus when undoing revealed info)",
    ],
    tuningPlan: [
      "Interactive viewport frame switching between 1440×900 and 1280×720 with overflow/scroll detector",
      "Seat count toggle (2p / 3p / 4p) and era complexity toggle (Prologue minimal → April dual-passport + symptoms → September PEARL + satellites + restrictions)",
      "Resting state clutter audit ensuring zero helper prose, legends, or duplicate readouts",
      "Direct-manipulation vs anchored multi-step action flow (e.g., Assemble Team 5-card selection, Share Intel, Identify Target City)",
    ],
    designRefs: [
      "DESIGN.md §1 (One laptop screen, zero page scrolling), §2 (Boxless table), §6 (Information Density), §7 (Standing Interaction Rules)",
      "packages/game/src/actions.ts & packages/game/src/options.ts",
    ],
  },
  {
    slug: "crisis",
    href: "/debug/crisis",
    group: "gameplay",
    kind: "subsystem",
    title: "Crises, Escalations & Turn Events",
    shortTitle: "Crises & Turns",
    status: "in-progress",
    summary:
      "Choreograph high-stakes gameplay interrupts and turn-phase transitions—Escalation 4-step beats, multi-city Incident waves, chain MEDUSA Outbreaks, Satellite scans, Symptoms, Relapse, and Cover Mitigation.",
    metrics: [
      { label: "Turn Phases", value: "4 (Surv/Act/Draw/Threat)" },
      { label: "Decision Types", value: "27" },
      { label: "Satellites", value: String(pack.satellites.length) },
    ],
    inventory: [
      "Start-of-turn Surveillance check & Cover Mitigation prompt (Collective Manager discard, Suitcase Full of Money checkbox, or scratch cover)",
      "Escalation 4-step dramatic sequence: Increase Threat → Add Agents (bottom card) → Intensify (explicit pause window for Counter-Intelligence event!) → Pursuit spread",
      "Multi-city Incident waves (shared single bottom Threat card, Incident effects: Sleeper Cells, Safehouse Compromised, Recognized, Teams Compromised)",
      "Chain-reaction MEDUSA Outbreaks stepping city-by-city with suspense pauses and green biohazard wave feedback",
      "Reconnaissance Satellite orbital sweep illuminating +1 Surveillance across every city in the target region",
      "Symptom card draw lock-in, Relapse (09-11) trigger, Hand Limit discard, Forecast 6-card Threat reordering, and Border Security multi-seat placement",
      "Turn interlude handoff banner & temporary alias picker after burning an alias",
    ],
    tuningPlan: [
      "One-click trigger for every crisis sequence (single Incident, 3-city chain Outbreak, Escalation with Counter-Intelligence window, Satellite launch, Relapse)",
      "Decision prompt gallery for all gameplay interrupts (cover-mitigation, choose-liability, remove-safehouse, forecast, room-choice, border-security)",
      "Pacing & dramatic pause tuning so routine turns stay brisk while crises register clearly",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/state.ts (Decision, EffectFrame) & packages/game/src/flow.ts",
    ],
  },
  {
    slug: "folders",
    href: "/debug/folders",
    group: "gameplay",
    kind: "subsystem",
    title: "Folders, Field Manual & Archives",
    shortTitle: "Folders & Manual",
    status: "in-progress",
    summary:
      "Build the physical paper-trail containers resting on the desk—the Intelligence Folder, Personnel Folder, spoiler-safe Field Manual N4245.3 with unlocked rule stickers, Game Calendar, and Debrief archive.",
    metrics: [
      { label: "Folders", value: "2 (Intel & Personnel)" },
      { label: "Rule Stickers", value: String(totalRules) },
      { label: "Months Tracked", value: "13 (Prologue–Dec)" },
    ],
    inventory: [
      "Intelligence Folder: manila folio holding Coop's Notes (00-05), filed Field Reports (Ops 60–65), freight bills (Ops 79), hotel intel (Ops 77), and active special cards (Discretionary Budget, Help from Sabik)",
      "Personnel Folder: manila dossier holding completed Psych Evaluations, loyalty tallies, active Restriction records, and the final Annual Review",
      "Spoiler-safe Field Manual N4245.3: base rules plus dynamically applied Rule Stickers (A–BB) visibly pasted into their rulebook slots as unlocked",
      "Game Calendar & Mission Chronicle: 12-month grid (attempt 1 & 2 per month, December marked 'One Chance Only'), evaluation stamps, and funding history",
      "Searchable spoiler-safe Debrief Book N4245.4 archive showing only entries revealed in the active campaign",
      "Physical folder-tuck & leafing animations so clippings visibly enter and live inside their folder",
    ],
    tuningPlan: [
      "Toggle campaign progress (Prologue → June → December) to inspect folders filling up organically without scrollbars or truncation",
      "Interactive Rule Sticker paste-in preview showing locked blank rule slots vs unlocked stickers A–BB",
      "Calendar specimen showing full 12-month history including failed Attempt 1, retried Attempt 2, and December single-slot warning",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/content/archive.generated.ts (RULE_STICKER_ARCHIVE)",
    ],
  },
  {
    slug: "campaign-flow",
    href: "/debug/campaign-flow",
    group: "gameplay",
    kind: "subsystem",
    title: "Lobby, Setup, Upkeep & Finale",
    shortTitle: "Lobby, Upkeep & Finale",
    status: "in-progress",
    summary:
      "Design every bookend flow around active missions: Table Lobby, 4-stage Month Setup, Post-Game Evaluation, Spend Budget Upkeep tabletop spread, and the December Grand Finale & Annual Review.",
    metrics: [
      { label: "Evaluations", value: "3 Tiers" },
      { label: "Ending Debriefs", value: "D243–D252" },
      { label: "Score Brackets", value: "D236–D240" },
    ],
    inventory: [
      "Table Lobby: 2–4 player seat claiming, passport color assignment, solo multi-hand toggle, campaign save/load, and launch briefing",
      "Pre-Game Month Setup rail: Legacy reading → Opening 9 Threat flips → Funded Event draft spread → Starting Alias selection",
      "Post-Game Evaluation screen: SUCCEEDING / ADEQUATE / FAILING stamp, objective debrief resolutions, funding adjustment, and Attempt 2 retry routing",
      "Spend Budget Upkeep spread: natural tabletop spread of available Assets (Contacts/Visas/Gear), Permanent Safehouse city picks, and Counter-Surveillance placements (plus Door 19 +6 bonus)",
      "December Grand Finale Showstopper: branching Epilogue sequences (CIA CDC/Lockup vs Sabik ZODIAC rise), animated Annual Review score tally (D236–D240), Personnel Folder filing, and 12-month world-map retrospective",
    ],
    tuningPlan: [
      "Instant preview switcher across Lobby, Setup sub-phases, Post-Game (all 3 evaluation tiers), Upkeep (early vs late-game budget & unlocks), and Finale",
      "Finale score bracket & branch simulator testing every ending debrief combination (D243–D252 × D236–D240)",
      "Step-aside-to-board check from Setup, Post-Game, and Upkeep overlays",
    ],
    designRefs: [
      "DESIGN.md",
      "packages/game/src/state.ts (UpkeepState, GameResult, Evaluation)",
    ],
  },
  {
    slug: "presence",
    href: "/debug/presence",
    group: "tooling",
    kind: "workbench",
    title: "Multiplayer, Cursors, Drawings & Consensus",
    shortTitle: "Presence & Tools",
    status: "in-progress",
    summary:
      "Tune shared virtual table presence built on @stefan.inc/boardgame-engine and @stefan.inc/game-networking: live seat-colored cursors, map & UI pings, persisted map drawings, and unified table consensus controls.",
    metrics: [
      { label: "Seats", value: "2–4 + Solo" },
      { label: "Shared Primitives", value: "boardgame-engine" },
      { label: "Transport", value: "game-networking" },
    ],
    inventory: [
      "Live peer cursors tinted by seat color with crisp visibility over bright paper map and dark desk",
      "Temporary map pings and UI element pings (pingable() / Beacon / UiPings with automatic Feedback Engine mapping)",
      "Persisted player map drawings & per-seat erasing using compact quantized/delta polylines stored in save state without polluting rules undo",
      "One unified seat-colored table consensus control (VoteButton) for moral forks, ready gates, and hidden-info undo—collapsing cleanly in solo play and never deadlocking on idle peers",
      "Host / Join session controls built strictly on @stefan.inc/game-networking (createHost / joinHost / viewFor / lossy lane)",
    ],
    tuningPlan: [
      "Simulated multi-peer harness spawning fake peer cursors, pings, and map annotations across all 4 seat colors",
      "Map drawing & per-seat erase sandbox showing encoded payload byte size",
      "Consensus button state tester: Solo (1-click collapse), 2p/3p/4p partial votes, unanimous lock-in, and idle-peer override",
    ],
    designRefs: [
      "DESIGN.md §7 (Shared table presence & one consensus grammar), §9 (Persisted map drawings & ephemeral presence)",
      "AGENTS.md (Shared infrastructure first & Networking)",
      "@stefan.inc/boardgame-engine/svelte (MapTools, SvelteSketch, SketchOverlay2D, UiPings, Beacon, VoteButton)",
    ],
  },
  {
    slug: "workbench",
    href: "/debug/workbench",
    group: "tooling",
    kind: "workbench",
    title: "Scenarios, Studio & Replays",
    shortTitle: "Scenarios & Studio",
    status: "in-progress",
    summary:
      "Core debugging & QA infrastructure: deterministic launcher for all 16 campaign milestones, 1440×900 & 1280×720 Studio capture frame, local all-seats sandbox, dual-mode Replay viewer, pose-jump checks, and raw scan archive browser.",
    metrics: [
      { label: "Milestones", value: String(MILESTONES.length) },
      { label: "Target Viewports", value: "1440×900 / 1280×720" },
      { label: "Design Critic", value: "needs calibration" },
    ],
    inventory: [
      "Deterministic Milestone Scenario Launcher for all 16 MILESTONES in packages/game/src/scenarios.ts (lobby, prologue-play, january-forge … december-cia, december-sabik)",
      "Studio viewport stage hosting the live table at exact 1440×900 and 1280×720 frames with window.STUDIO / window.__desk state & pose inspection",
      "Visual reference comparison against docs/design/reference/ captures and 3D desk motion pose logs",
      "Dual-mode Replay viewer (ReplaySession + ReplayTransport + ReplayCaption) and Playtest Lab recorded-run browser",
      "Feedback Engine diagnostic trigger (Alt+Meta+click, programmatic capture preview, and tap-target audit helper)",
      "Raw archive scan & metadata browser for docs/game/media/ and docs/game/CATALOG.md",
    ],
    tuningPlan: [
      "One-click launch into any of the 16 milestones with selectable player count (2p / 3p / 4p) and RNG seed",
      "Live World / PlayerView JSON inspector, AnimationCue stream log, and save import/export",
      "Replay scrubber & playback speed verification (ensuring audio hushes cleanly on fast-forward)",
      "Verify built /debug surfaces at 1440×900 and 1280×720 with zero page scroll",
    ],
    designRefs: [
      "DESIGN.md",
      "docs/design/reference/",
      "packages/game/src/scenarios.ts & packages/game/src/record.ts",
    ],
  },
  {
    slug: "trailer",
    href: "/debug/trailer",
    group: "tooling",
    kind: "workbench",
    title: "Launch Trailer Director & Export",
    shortTitle: "Launch Trailer",
    status: "ready",
    summary:
      "28-second blockbuster launch trailer director built on the live 3D Situation Room desk, real @repo/game milestones, 3D vehicle morphs, pyrotechnic incident/MEDUSA bursts, passports, cast dossiers, cards, PEARL blueprint, and synchronized 1962 espionage score.",
    metrics: [
      { label: "Runtime", value: "28.0 s (30 fps)" },
      { label: "Shots", value: "10 (5 Acts)" },
      { label: "Audio", value: "48 kHz Stereo" },
    ],
    inventory: [
      "10-shot director's storyboard (apps/ui/src/lib/trailer/storyboard.ts) driven deterministically at any millisecond",
      "Real 3D Desk with live GLB miniatures (Team Vans, Enemy Agents, MEDUSA cubes, Safehouses, Recon Satellites) and 3D pyrotechnic ExplosionBurst shockwaves",
      "Live 3D vehicle morphs (Spy Roadster, Coastal Launch, Twin-Prop Airliner), embossed 3D passport throw, PassportBooklet alias/burn showcase, CAST_ROSTER handler montage, DeckCard ESCALATION slam, and 17-room PEARL InfiltrationBlueprint breach",
      "Unified 48 kHz procedural 1962 Cold War espionage soundtrack + frame-locked analog foley running identically in Web Audio and CLI WAV export",
      "Clean full-bleed ?capture=1 cinema mode wired to ./scripts/export-trailer.ts for deterministic 1920×1080 MP4 export",
    ],
    tuningPlan: [
      "Play end-to-end with live Web Audio score or scrub frame-by-frame across all 10 shots",
      "Jump directly to any shot card to audit framing, motion continuity, explosions, and @repo/game telemetry",
      "Run ./scripts/export-trailer.ts (bun run trailer:export) to render docs/media/trailer.mp4 and poster",
    ],
    designRefs: [
      "apps/ui/src/lib/trailer/ (storyboard, audioScore, director, TrailerStage)",
      "scripts/export-trailer.ts",
    ],
  },
  {
    slug: "game",
    href: "/debug/game",
    group: "tooling",
    kind: "subsystem",
    title: "Solo Debug Tabletop",
    shortTitle: "Solo Debug",
    status: "ready",
    summary:
      "Full-bleed solo multi-hand tabletop with floating debug drawer: jump straight to any of the 21 campaign milestones across 2–4 seats, step bot commands, save/restore checkpoints, and inspect window.DEBUG.",
    metrics: [
      { label: "Milestones", value: String(MILESTONES.length) },
      { label: "Seats", value: "2–4 Solo" },
      { label: "API", value: "window.DEBUG" },
    ],
    inventory: [
      "Mounts the real production <Game> screen full-bleed with an ephemeral solo GameSession",
      "URL deep-linking via ?milestone=<id>&players=<2|3|4>",
      "Collapsible GameDebug drawer for milestone jumps, seat switching, bot stepping (+1/+10), checkpoints, and save JSON import/export",
    ],
    tuningPlan: [
      "Jump directly to any month or branch to test mechanics, rituals, and edge cases in isolation",
    ],
    designRefs: [
      "apps/ui/src/routes/debug/game/+page.svelte",
      "apps/ui/src/lib/game/GameDebug.svelte",
      "apps/ui/src/lib/game/Game.svelte",
    ],
  },
] as const;

export const DEBUG_ENDPOINT_BY_SLUG: Record<DebugSlug, DebugEndpoint> = Object.fromEntries(
  DEBUG_ENDPOINTS.map((endpoint) => [endpoint.slug, endpoint]),
) as Record<DebugSlug, DebugEndpoint>;

export const DEBUG_GROUP_BY_ID: Record<DebugGroupId, DebugGroup> = Object.fromEntries(
  DEBUG_GROUPS.map((group) => [group.id, group]),
) as Record<DebugGroupId, DebugGroup>;

export function isDebugSlug(value: string): value is DebugSlug {
  return value in DEBUG_ENDPOINT_BY_SLUG;
}

export function endpointsInGroup(groupId: DebugGroupId): readonly DebugEndpoint[] {
  return DEBUG_ENDPOINTS.filter((endpoint) => endpoint.group === groupId);
}

export function adjacentEndpoints(slug: DebugSlug): {
  prev: DebugEndpoint | null;
  next: DebugEndpoint | null;
} {
  const index = DEBUG_ENDPOINTS.findIndex((endpoint) => endpoint.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? (DEBUG_ENDPOINTS[index - 1] ?? null) : null,
    next: index < DEBUG_ENDPOINTS.length - 1 ? (DEBUG_ENDPOINTS[index + 1] ?? null) : null,
  };
}
