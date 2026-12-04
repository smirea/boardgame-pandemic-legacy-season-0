export type CatalogEntry = {
  /** URL segment: the page lives at /debug/<id>. */
  id: string;
  title: string;
  summary: string;
  /** The pieces, variants and states the page has to hold once it is built. */
  scope: readonly string[];
  /** Where the truth for this page lives: a design section, the printed records, an engine module. */
  sources: readonly string[];
};

export type CatalogGroup = {
  id: string;
  title: string;
  summary: string;
  entries: readonly CatalogEntry[];
};

export type CatalogPage = {
  entry: CatalogEntry;
  group: CatalogGroup;
  previous: CatalogEntry | null;
  next: CatalogEntry | null;
};

export const CATALOG: readonly CatalogGroup[] = [
  {
    id: "language",
    title: "Design language",
    summary: "The vocabulary every other page is built from.",
    entries: [
      {
        id: "tone",
        title: "Tone & film grammar",
        summary: "A 1960s spy movie: vibrant, noir-lit, wry without becoming a parody.",
        scope: [
          "A reference board of the films, posters and title sequences the look is taken from",
          "Saturated color under noir light, beside the printed game's muted originals",
          "The title sequence, and a title card for each month",
          "Film devices as transitions: iris, split screen, freeze-frame",
          "Where the camp lives, and the beats where it stops",
        ],
        sources: [
          "DESIGN.md §5 (written before this direction)",
          "DESIGN.md §4",
          "docs/CHARACTERS.md §1",
          "docs/game/media/original/",
        ],
      },
      {
        id: "tokens",
        title: "Theme tokens",
        summary: "Every semantic color, shadow and layer, shown doing the job it is named for.",
        scope: [
          "Surface, ink, border and signal swatches, each on the surface it is meant to sit on",
          "Elevation shadows (slip, document, lifted) under real paper shapes",
          "The z-index stack drawn as labelled layers, and the heights above the desk that replace it in one 3D space",
          "Contrast of each ink on each surface it is paired with",
          "Tokens declared in theme.css that tokens.ts does not know, and the reverse",
        ],
        sources: ["DESIGN.md §5", "apps/ui/src/routes/theme.css", "apps/ui/src/lib/design/tokens.ts"],
      },
      {
        id: "typography",
        title: "Typography",
        summary: "The three voices: UI and rules, display headlines, typewriter and telemetry.",
        scope: [
          "Type scale per voice, down to the smallest size still readable at 1280×720",
          "Headline alerts: ESCALATION, STOP, ALIAS BURNED",
          "Rules copy with inline symbols",
          "Typewriter briefings, stamped classifications, card index codes, tabular odds",
          "A handwriting voice for Sabik's notes, which has no token yet",
        ],
        sources: ["DESIGN.md §5 Typography Roles", "apps/ui/src/routes/layout.css", "docs/CAMPAIGN-BEATS.md §3"],
      },
      {
        id: "materials",
        title: "Materials & surfaces",
        summary: "Desk, folded map paper, manila, security paper, passport leather, foil and blueprint stock.",
        scope: [
          "The Situation Room desk at rest, with its vignette",
          "Folded map paper with crease seams",
          "Manila and security paper as a dossier, a briefing card, a Debrief page and the calendar",
          "Passport leather per affiliation, with foil emboss",
          "Scratch-off cover foil, fresh and worn",
          "Blueprint stock",
          "Dressing and wear: coffee rings, paper clips, creases, torn fibers, ink stamps",
        ],
        sources: ["DESIGN.md §2", "DESIGN.md §5 Materials & Surfaces", "docs/game/media/original/"],
      },
      {
        id: "identities",
        title: "Regions, affiliations & seats",
        summary: "The three identity axes, each carried by pattern or shape as well as color.",
        scope: [
          "Six regions with their pattern, on a city tile, a card band and an objective band",
          "Three affiliation medallions with their emblem",
          "Four seat colors with rims, on a pawn, a passport slip, a cursor and a vote",
          "Every pairing in grayscale, to prove none relies on color alone",
        ],
        sources: [
          "DESIGN.md §5 Orthogonal Semantic Identities",
          "apps/ui/src/lib/design/tokens.ts (REGION_TOKENS, AFFILIATION_TOKENS, SEAT_TOKENS)",
          "docs/game/board.md",
        ],
      },
      {
        id: "symbols",
        title: "Inline symbols",
        summary: "One symbol per recurring game concept, for use inside rules and status text.",
        scope: [
          "Agent, team, safehouse, surveillance eye, target, cover pip, disease cube, Debrief reference",
          "One icon per action in the field manual",
          "Asset, liability and security-token symbols (keypad, region, affiliation)",
          "Each symbol inline at rules size and alone at piece size",
          "Rules text rendered with its concept words swapped for symbols",
        ],
        sources: [
          "DESIGN.md §6 Universal inline symbology",
          "docs/game/rules/rulebook.md",
          "packages/game/src/ids.ts (SecuritySymbol)",
        ],
      },
      {
        id: "motion",
        title: "Motion & animation",
        summary: "Every move as a path through the desk's 3D space, and the four pacing tiers.",
        scope: [
          "Duration and easing tokens played side by side",
          "A move in full: lift, arc, turn, land and settle, with the shadow following",
          "Flight between two real places, for a card, a paper and a piece",
          "Flip, slide, fan, stack and shuffle",
          "Stamp impact, paper tear, perforated peel, foil scratch, sticker press",
          "Pacing tiers: routine, beat, setpiece, showstopper",
          "One routine move repeated twenty times, and a second move started before the first lands",
          "Sequences as plain data that describe themselves in words, for the log, the debugger and a reviewer who cannot watch",
          "Routine input is snappy and physical; setpieces take the time they need",
          "Undo plays the move backwards; a reload may simply restore",
          "What replaces a skip on replay seek and reduced motion",
        ],
        sources: [
          "DESIGN.md §8",
          "docs/CAMPAIGN-BEATS.md §1 Pacing Tiers",
          "apps/ui/src/routes/theme.css (--duration-*, --ease-mechanical)",
          "apps/ui/src/lib/motion/ (sequence, playback, stage)",
          "@stefan.inc/boardgame-engine/browser (flight, motion)",
        ],
      },
      {
        id: "highlights",
        title: "Attention & hover",
        summary: "The one act-here signal and the one hover-inspection surface.",
        scope: [
          "The physical form of the act-here signal, over every region color, the map, paper and blueprint",
          "Legal targets, the chosen target, and a locked action with the engine's reason",
          "The physical form of hover inspection, which may not pop in: plain, rich, and with nested detail",
          "Cross-links: hover a card and its city lights up",
          "An icon-only control with its hover label",
        ],
        sources: [
          "DESIGN.md §5 (--signal-attention)",
          "DESIGN.md §7",
          "@stefan.inc/boardgame-engine/svelte (hover-tip, Beacon)",
        ],
      },
      {
        id: "spreads",
        title: "Tabletop spreads",
        summary: "Any group of items laid out as if scattered across a desk.",
        scope: [
          "1 to 20 items scaled to fit the viewport with no scroll",
          "Organic angle and elevation, seeded so a spread stays put",
          "As a card pick, the contents of a box, an archive and a component picker",
          "Pick one, pick several, inspect one, and step aside to see the board",
        ],
        sources: [
          "DESIGN.md §2 Natural tabletop spreads",
          "DESIGN.md §6",
          "@stefan.inc/boardgame-engine/svelte (CardSpread)",
        ],
      },
      {
        id: "ambient",
        title: "Ambient life & tension",
        summary: "How the desk tightens as the situation turns dire.",
        scope: [
          "Desk lighting and vignette at each Threat Level, and December's late-night footing",
          "Tension halo and throb on a city one step from an incident or an outbreak",
          "Radar sweep, satellite footprint, pursuit dashes",
          "Cover almost blown, on the passport slip",
          "Every loop paused when the tab is hidden or unfocused",
        ],
        sources: [
          "DESIGN.md §3 Make dire moments felt",
          "DESIGN.md §8",
          "docs/CAMPAIGN-BEATS.md §2",
          "apps/ui/src/routes/layout.css (data-ambient-animation)",
        ],
      },
    ],
  },
  {
    id: "table",
    title: "The table",
    summary: "The desk, the folded map and everything that rests on them.",
    entries: [
      {
        id: "set",
        title: "Desk & set",
        summary: "The one physical space: the desk, what sits on it, and where.",
        scope: [
          "The desk surface and its edges from the seated view",
          "The home of every object: map, decks, Game Box, folders, passports along the near edge, supply trays",
          "A physical home for each control with no printed counterpart: end turn, undo, sound, the log",
          "The standing question for each: could it be part of the desk without costing usability? Where it cannot, a layer or a dropdown is allowed",
          "The dressing: coffee cup with steam, ashtray with a half-lit cigar, the grease pencil that marked the map",
          "What lives off the desk: in a drawer, in hand, out of frame",
          "The desk filling up across the campaign",
        ],
        sources: ["DESIGN.md §2", "DESIGN.md §3 Give players the physical ritual", "DESIGN.md §7 Direct manipulation"],
      },
      {
        id: "camera",
        title: "Camera & staging",
        summary: "Where the player sits, and how the view moves without ever cutting.",
        scope: [
          "The seated view of the whole desk",
          "Leaning in over a region of the map or an open passport, and back out",
          "The in-hand plane: anything read is lifted to face the camera",
          "How far the map is turned on the desk, and what that costs at 1280×720",
          "Picking and hovering objects that are tilted or far away",
        ],
        sources: ["DESIGN.md §1", "DESIGN.md §6", "DESIGN.md §7 Always let players see the board"],
      },
      {
        id: "lighting",
        title: "Light & shadow",
        summary: "One light source, and the shadow every object casts by its height.",
        scope: [
          "The key light: a desk lamp's pool, and blinds across the desk",
          "Cast shadows at rest, lifted and in flight",
          "The same object under each lighting state of the campaign",
          "Readability of paper and pieces in shadow",
        ],
        sources: ["DESIGN.md §3 Make dire moments felt", "docs/CAMPAIGN-BEATS.md §2", "apps/ui/src/routes/theme.css (--shadow-*)"],
      },
      {
        id: "table",
        title: "Table layout",
        summary: "The whole resting table on one laptop screen.",
        scope: [
          "Map, objectives, seats, hand, decks and tracks at 1440×900 and 1280×720, with no page scroll",
          "Two, three and four seats",
          "How the layout grows across the campaign as boxes add objects",
          "A new object arriving in its resting place, with its emphasis pause",
          "Putting down whatever is held to see the whole table",
        ],
        sources: ["DESIGN.md §1", "DESIGN.md §3 Reveal new mechanics and new UI chrome", "DESIGN.md §6", "DESIGN.md §7"],
      },
      {
        id: "map",
        title: "Folded map",
        summary: "The world map as a folded sheet lying slanted on the desk: 48 cities, six regions and their routes.",
        scope: [
          "The sheet: sea, land and margin, drawn by code and laid out from the printed board as measured in `lib/board/board-layout.json`",
          "The panels at their printed places: tracks, card spaces, reminders, legend and Protocol plates",
          "The folds: where they fall, how high they stand, and the cities and routes that cross one",
          "48 city spaces with their region pattern and affiliation",
          "Drive and ferry routes, and flight arcs",
          "The Protocol words printed on the board",
          "What the planners left on it: grease-pencil marks, a coffee ring",
          "City names at a comfortable size from the seat at both laptop sizes, and leaning in to a region",
          "A standing pawn hides the city behind it: how names stay readable",
          "Side by side with the printed board",
        ],
        sources: [
          "docs/game/board.md",
          "docs/game/records/board.json",
          "docs/game/media/original/42ce80cb4888fe575b0abb59db92936e6bbb296f.jpg",
          "docs/game/rules/rulebook.md (The board)",
        ],
      },
      {
        id: "cities",
        title: "City states",
        summary: "Every state one city can be in, and several at once.",
        scope: [
          "Agents from 0 to 3, and the incident that follows",
          "Disease cubes from 0 to 3, and the outbreak that follows",
          "Safehouse and permanent safehouse",
          "Surveillance level and counter-surveillance",
          "Exposed with its intensity, contaminated, Soviet control center, bugged",
          "Pursuit token, a checkpoint on a route, a satellite over the region",
          "Pawns and teams sharing a city",
          "A target city, hidden and revealed",
        ],
        sources: [
          "packages/game/src/state.ts (CampaignCity, GameCity)",
          "docs/game/rules/rulebook.md (stickers F to K)",
          "packages/game/src/timeline.ts (the *-changed cues)",
        ],
      },
      {
        id: "pieces",
        title: "Pieces & tokens",
        summary: "Every physical piece that sits on the map or in a supply.",
        scope: [
          "4 pawns sized so all four stand inside one city tile, 36 agents, 9 teams (3 per affiliation), 8 safehouses",
          "Incident and outbreak tokens, disease cubes",
          "Objective, tracking, action, pursuit and checkpoint tokens, satellites",
          "The Threat Level marker",
          "Security tokens, face down and revealed",
          "Each one at rest, lifted, travelling and in a stack",
        ],
        sources: [
          "docs/game/rules/rulebook.md (Starting components)",
          "docs/game/records/token/",
          "docs/game/records/pawn/",
          "docs/game/records/team/",
          "docs/game/records/pearl/",
        ],
      },
      {
        id: "tracks",
        title: "Tracks & supplies",
        summary: "Threat Level, objectives, supply trays, funding and the Game End area.",
        scope: [
          "The Threat Level track and its marker",
          "Supply trays for agents, incident and outbreak tokens, cubes, safehouses, action tokens, pursuit, checkpoints and satellites",
          "A tray running out (sticker AA)",
          "The objectives area with its completed and failed tokens",
          "The Game End area",
          "Funding",
        ],
        sources: [
          "packages/game/src/state.ts (Game.supplies, threatLevelIndex, gameEndArea, Campaign.funding)",
          "docs/game/rules/rulebook.md (Game end)",
        ],
      },
      {
        id: "stickers",
        title: "Board stickers",
        summary: "The permanent marks the campaign leaves on the map.",
        scope: [
          "Exposed City by intensity, Contamination, permanent safehouse, counter-surveillance",
          "Soviet control center, bugs, PEARL tunnels, the door 41 overlay",
          "Pressing a sticker on, and its permanence",
          "A late-campaign map carrying all of them",
        ],
        sources: [
          "packages/game/src/state.ts (CampaignCity)",
          "docs/game/rules/rulebook.md (stickers F, G, J, BB)",
          "docs/game/records/sticker/",
          "docs/game/records/tile/",
        ],
      },
      {
        id: "seats",
        title: "Seats & presence",
        summary: "Corner seats, whose turn it is, and the other players' cursors.",
        scope: [
          "A corner seat at rest: passport slip, pawn color, hand count, cover left",
          "Active, waiting and idle seats",
          "The local player in the home corner, with two, three and four seats, and solo multi-hand",
          "Live peer cursors",
        ],
        sources: [
          "DESIGN.md §7 Shared table presence",
          "packages/game/src/state.ts (PlayerState, Table)",
          "@stefan.inc/boardgame-engine/browser (cursors)",
        ],
      },
      {
        id: "map-tools",
        title: "Drawing & pings",
        summary: "Notes drawn on the map and pings that point at it.",
        scope: [
          "Draw and erase on the map in a seat's color",
          "Erasing removes only your own marks",
          "Temporary pings on the map and on the interface",
          "The stroke encoding as it is saved",
        ],
        sources: [
          "DESIGN.md §9",
          "@stefan.inc/boardgame-engine/svelte (map-tools, sketch, SketchOverlay2D, UiPings, pingable)",
        ],
      },
    ],
  },
  {
    id: "cards",
    title: "Cards & decks",
    summary: "Every printed card, and the piles they move between.",
    entries: [
      {
        id: "cards",
        title: "Player & Threat cards",
        summary: "City, event, escalation, satellite, symptom, threat and infection cards.",
        scope: [
          "City cards across the six regions: the map cut round the city, full bleed, with a territory theme",
          "What a card carries in play: your pin, shown, clipped into a set, ruled out, the target, a city report, locked",
          "Event cards: the five starting ones and those unlocked later",
          "Escalation, Satellite, Symptom and Relapse cards",
          "Threat cards, and Infection cards with a starting intensity",
          "Each face up, face down, in hand, hovered, playable and locked",
          "Side by side with the printed scan",
        ],
        sources: [
          "docs/game/records/player/",
          "docs/game/records/threat/",
          "docs/game/records/event/",
          "packages/game/src/state.ts (PlayerCard, ThreatCard, InfectionCardDef)",
        ],
      },
      {
        id: "objectives",
        title: "Objectives",
        summary: "The month's objectives and the targets they hide.",
        scope: [
          "The seven objective kinds",
          "Active, completed and failed, with the token",
          "An unknown target: hidden, narrowed by Identify, revealed",
          "Two and three objectives in one month",
        ],
        sources: [
          "packages/game/src/state.ts (ObjectiveKind, ActiveObjective)",
          "docs/game/rules/rulebook.md (Objectives, Acquire targets)",
        ],
      },
      {
        id: "operations",
        title: "Operations cards",
        summary: "The 42 numbered cards that land in the Operations area.",
        scope: [
          "Field reports, restrictions, standing rules and notes",
          "Cards with check boxes: Discretionary Budget, Help from Sabik",
          "Blueprint cards that open an infiltration site",
          "The Operations area, and how many cards it holds before it needs a spread",
          "A card arriving, and a card destroyed",
        ],
        sources: [
          "docs/game/records/operations/",
          "docs/game/rules/rulebook.md (Operations cards)",
          "packages/game/src/ids.ts (RestrictionId)",
          "packages/game/src/state.ts (Campaign.restrictions, destroyedOpsCards)",
        ],
      },
      {
        id: "legacy-deck",
        title: "Legacy deck",
        summary: "Read the deck from any card, as the table would.",
        scope: [
          "Reading from any card to the next STOP or PAUSE",
          "STOP, PAUSE and continue markers",
          "Part 1, part 2, and the sealed deck from box 0005",
          "What each card does: opens, destroys, adds, places, reads",
          "The draw order beside the deck as it is stacked",
        ],
        sources: [
          "docs/game/records/legacy/",
          "docs/game/deck-order.json",
          "packages/game/src/legacy.ts",
          "docs/game/rules/rulebook.md (Legacy deck)",
        ],
      },
      {
        id: "decks",
        title: "Decks, piles & hand",
        summary: "Cards moving between real piles, and what a pile can tell you.",
        scope: [
          "A deck and a discard pile holding 0, 1, a few and many cards",
          "Draw, discard and play as flights between piles",
          "A visible shuffle",
          "The hand from empty to over the limit, and the discard at the limit",
          "Player-deck odds and Threat-deck memory on hover",
        ],
        sources: [
          "DESIGN.md §1 Faithful to the box",
          "DESIGN.md §2 Object permanence",
          "@stefan.inc/boardgame-engine/svelte (DeckPile, HandFan)",
          "packages/game/src/state.ts (playerDeck, playerDiscard, threatDeck, threatDiscard)",
        ],
      },
      {
        id: "rules",
        title: "Field manual & reference",
        summary: "The rulebook with its sticker slots, and the four reference cards.",
        scope: [
          "Field manual N4245.3 with its 27 sticker slots, A to BB, empty and filled",
          "A rule sticker arriving in its slot",
          "The four reference cards",
          "Only the rules the campaign has unlocked",
          "Errata and rulings beside the printed text",
        ],
        sources: [
          "docs/game/rules/rulebook.md",
          "docs/game/records/reference/",
          "packages/game/src/ids.ts (RuleId)",
          "packages/archive/src/clarifications.ts",
        ],
      },
      {
        id: "scans",
        title: "Original scans",
        summary: "The printed original of any component, one peek away.",
        scope: [
          "The in-place peek at a component's printed scan",
          "A production component beside its scan at the same scale",
          "Components with no scan, or a shared back",
          "An index of every record and its image",
        ],
        sources: ["DESIGN.md §1", "DESIGN.md §9", "docs/game/index.json", "docs/game/media/url-map.json"],
      },
    ],
  },
  {
    id: "agents",
    title: "Agents & passports",
    summary: "Who the players are, and the cover they travel under.",
    entries: [
      {
        id: "passports",
        title: "Passports",
        summary: "One booklet per identity: cover, identity spread and visa pages.",
        scope: [
          "A cover per affiliation with the bearer's name embossed and a band in the owner's colour: closed, opening, open",
          "The identity spread: portrait, codename, occupation, specialization",
          "The cover track with its pips, assets and liabilities",
          "A stack of one, two and three passports, and swapping the active one",
          "The corner passport slip",
          "A burned alias, a dead contact, Chronic Infection on the case",
          "The temporary aliases of the prologue",
        ],
        sources: [
          "DESIGN.md §3 Don't copy physical compromises",
          "docs/CAMPAIGN-BEATS.md §3",
          "docs/game/records/passport/",
          "docs/game/records/alias/",
          "packages/game/src/state.ts (Passport, AliasPage)",
        ],
      },
      {
        id: "character-builder",
        title: "Alias forge",
        summary: "The character builder: forging an identity by hand.",
        scope: [
          "Stick the photo, type the codename, choose an occupation and a specialization",
          "Place disguises",
          "Stamp the first departure visa",
          "Allied in January, Neutral from box 0007, Soviet from box 0002, carrying the portrait over",
          "Every seat forging at once",
        ],
        sources: [
          "docs/CAMPAIGN-BEATS.md §4 (January, April, August)",
          "docs/game/rules/rulebook.md (Creating aliases)",
          "packages/game/src/state.ts (Decision create-aliases)",
          "packages/game/src/ids.ts (OccupationId, SpecializationId)",
        ],
      },
      {
        id: "portraits",
        title: "Portraits & disguises",
        summary: "The agents' faces, and what they wear over them.",
        scope: [
          "The 24 portrait stickers",
          "Disguise pieces layered on a portrait",
          "A portrait at passport, seat-slip and briefing size",
          "One agent across three passports",
        ],
        sources: [
          "docs/game/records/sticker/ (portrait-*)",
          "docs/game/records/sticker-sheet/portraits.json",
          "docs/CHARACTERS.md §2 (Player Field Agents)",
        ],
      },
      {
        id: "assets-liabilities",
        title: "Assets & liabilities",
        summary: "What an alias carries: contacts, visas, gear, and the marks against it.",
        scope: [
          "Contacts, visas and gear, with their check boxes",
          "Liabilities by affiliation and by region",
          "Attaching one to a passport",
          "A contact killed and struck through",
          "Buying an asset during upkeep",
        ],
        sources: [
          "packages/game/src/ids.ts (AssetId, LiabilityId)",
          "docs/game/records/sticker-sheet/",
          "docs/game/rules/rulebook.md (Gaining assets, Liabilities and getting burned)",
        ],
      },
      {
        id: "cover",
        title: "Cover & burn",
        summary: "Scratching cover away, and the stamp that ends an alias.",
        scope: [
          "Scratching a pip to clean paper, a liability or the last pip",
          "The slowed scratch on the last two pips",
          "The ALIAS BURNED stamp",
          "The surveillance check that causes it",
          "Cover mitigation choices",
        ],
        sources: [
          "docs/CAMPAIGN-BEATS.md §1 Cover Scratch-Off",
          "docs/game/records/passport/ (11 cover-scratch faces each)",
          "docs/game/rules/rulebook.md (Losing cover, Surveillance)",
          "packages/game/src/timeline.ts (cover-scratch, alias-burned)",
        ],
      },
      {
        id: "travel-stamps",
        title: "Travel stamps",
        summary: "Border stamps collected in the passport as agents fly.",
        scope: [
          "The border stamp firing on the map when an agent flies in",
          "The city stamp recorded on the passport's visa pages",
          "A stamp design for each of the 48 cities",
          "Region and continent achievements",
          "Stamps kept outside the undoable rules state",
        ],
        sources: ["DESIGN.md §3", "DESIGN.md §9", "docs/CAMPAIGN-BEATS.md §1 Passport Travel Stamps"],
      },
    ],
  },
  {
    id: "story",
    title: "Story & campaign",
    summary: "The cast, what they say, and the year the table plays through.",
    entries: [
      {
        id: "cast",
        title: "Cast",
        summary: "Cooper, Morris, Sabik and the narrator: portrait, stationery and entrance.",
        scope: [
          "Portrait and stationery for each character",
          "Each character's entrance",
          "Sabik unseen, and unmasked",
          "The roster side by side, against the distinctness matrix",
        ],
        sources: ["docs/CHARACTERS.md", "docs/CAMPAIGN-BEATS.md §3", "DESIGN.md §4"],
      },
      {
        id: "briefings",
        title: "Briefings & readings",
        summary: "How any printed text is read at the table.",
        scope: [
          "A legacy card, a Debrief entry, a box or door note, an operations card, a room and a new rule",
          "Stationery by speaker",
          "A voiced line in step with its text",
          "Every seat reading in sync, and stepping aside to see the board",
          "Where each sheet goes once it is read",
        ],
        sources: [
          "DESIGN.md §4",
          "DESIGN.md §7 Always let players see the board",
          "packages/game/src/state.ts (ReadingKind, ReadingEntry)",
          "packages/game/src/timeline.ts (reading-modal)",
        ],
      },
      {
        id: "debrief-book",
        title: "Debrief Book",
        summary: "Book N4245.4, entries 100 to 252, and the archive of what was read.",
        scope: [
          "Any entry as a page of the book",
          "The index sheet",
          "An archive that shows only the entries the table has read",
          "Entries staged apart from the rest, such as the memo (D123) and the clinical log (D182)",
        ],
        sources: ["docs/game/records/debrief/", "docs/game/rules/rulebook.md (Debrief book)", "docs/CAMPAIGN-BEATS.md §4"],
      },
      {
        id: "story",
        title: "Story beats",
        summary: "Every campaign beat from the Prologue to December, on both branches.",
        scope: [
          "Play any beat, by month",
          "Story mode: read the whole Legacy deck without playing the board, choosing each branch",
          "The storyboard for each unlock: keep, drop or translate; order; resting home; new chrome",
          "The pacing tier of each beat",
        ],
        sources: [
          "docs/CAMPAIGN-BEATS.md §1 Storyboard Checklist",
          "docs/CAMPAIGN-BEATS.md §4",
          "packages/game/src/legacy.ts",
          "packages/game/src/scenarios.ts",
        ],
      },
      {
        id: "forks",
        title: "Group decisions",
        summary: "The moral forks the table decides together.",
        scope: [
          "A field report: file one and tear the other, three times in the year",
          "The New Zealand briefcase: open it, blow it up, or ignore it",
          "Sabik's offer",
          "December's standoff",
          "Room choices inside an infiltration site",
        ],
        sources: [
          "docs/CAMPAIGN-BEATS.md §1 Synced Group Witness",
          "packages/game/src/state.ts (Decision file-report, door14-briefcase, sabik-offer, december-choice, room-choice)",
        ],
      },
      {
        id: "reports",
        title: "Psych tests & reports",
        summary: "The forms agents fill in, and what filing them costs.",
        scope: [
          "Psych evaluation questions: agree or disagree, and a 1 to 5 scale",
          "The tally, and a Restriction imposed",
          "The Transmission Method report and the MEDUSA Deployment report",
          "Filing a completed sheet in the Personnel Folder",
        ],
        sources: [
          "packages/game/src/state.ts (PsychQuestionSpec, TransmissionMethod, DeploymentAnswer)",
          "packages/game/src/legacy.ts",
          "docs/CAMPAIGN-BEATS.md §4",
        ],
      },
      {
        id: "calendar",
        title: "Calendar & funding",
        summary: "Twelve months, two attempts each, and the budget they earn.",
        scope: [
          "Twelve months with two attempts each, and December's single slot",
          "Funding rising and falling with results",
          "Each game's result stamped with its evaluation",
          "The player calendar",
        ],
        sources: [
          "docs/game/records/overlay/game-calendar.json",
          "docs/game/rules/rulebook.md (Game calendar and funding)",
          "packages/game/src/state.ts (Campaign.month, attempt, funding, results)",
        ],
      },
      {
        id: "finale",
        title: "Finale & epilogue",
        summary: "December's one chance, the epilogue and the Annual Review.",
        scope: [
          "December's single attempt",
          "The branching epilogue (D243 to D252)",
          "The Annual Review: final score and evaluation (D236 to D240)",
          "A retrospective of the year, with a time-lapse of the map",
        ],
        sources: [
          "docs/CAMPAIGN-BEATS.md §4 (December)",
          "docs/game/rules/rulebook.md (End of the campaign and scoring)",
          "packages/game/src/state.ts (Campaign.finalScore, endingDebriefs)",
        ],
      },
    ],
  },
  {
    id: "unlocks",
    title: "Boxes, doors & rituals",
    summary: "What the campaign opens, files and destroys.",
    entries: [
      {
        id: "game-box",
        title: "Game Box",
        summary: "The box at the edge of the desk, from the first session to its false bottom.",
        scope: [
          "The closed box resting at the desk edge",
          "Lid off: the tray of safe deposit boxes, with the opened ones gone",
          "Pulling out the box the game calls for",
          "The empty slot where 0003 should be",
          "The false bottom",
        ],
        sources: ["DESIGN.md §3 Give players the physical ritual", "docs/CAMPAIGN-BEATS.md §1", "docs/CAMPAIGN-BEATS.md §4 (September)"],
      },
      {
        id: "boxes",
        title: "Safe deposit boxes",
        summary: "Opening each of the eight packages.",
        scope: [
          "One storyboard per box, 0001 to 0008",
          "The seal popping, and the contents emerging one beat at a time",
          "Each item travelling to its resting home",
          "The new chrome each box adds",
          "Box 0005 destroyed unopened",
        ],
        sources: [
          "docs/game/records/box/",
          "docs/CAMPAIGN-BEATS.md §4",
          "packages/game/src/ids.ts (BoxId)",
          "packages/game/src/timeline.ts (box-opened)",
        ],
      },
      {
        id: "doors",
        title: "Dossier doors",
        summary: "The three dossier folios and the sealed doors on them.",
        scope: [
          "The three folios with their doors, sealed and opened",
          "Peeling a door along its perforation",
          "The contents dropping onto the desk",
          "A door that offers further doors (14, then 19 or 24)",
        ],
        sources: [
          "docs/game/records/dossier/",
          "docs/game/records/door/",
          "packages/game/src/ids.ts (DoorId)",
          "packages/game/src/timeline.ts (door-opened)",
        ],
      },
      {
        id: "folders",
        title: "Intelligence & Personnel folders",
        summary: "Where every report and note ends up.",
        scope: [
          "A folder closed, open, and thumbed through",
          "A sheet sliding in",
          "What each folder holds, month by month",
        ],
        sources: [
          "docs/game/records/file/",
          "docs/game/rules/rulebook.md (Personnel and intelligence files)",
          "packages/game/src/state.ts (Campaign.intelFile, personnelFile)",
        ],
      },
      {
        id: "destruction",
        title: "Tearing & destruction",
        summary: "Irreversible acts, done by hand.",
        scope: [
          "Tearing one card along ragged fibers",
          "Ripping a whole deck",
          "Crushing a sealed box",
          "The scraps lingering, then swept off the desk",
          "The whole table watching in sync",
        ],
        sources: ["DESIGN.md §3 Make irreversible acts chunky", "docs/CAMPAIGN-BEATS.md §1 Card Tearing & Box Destruction"],
      },
    ],
  },
  {
    id: "play",
    title: "Play",
    summary: "A game from the lobby to upkeep.",
    entries: [
      {
        id: "lobby",
        title: "Lobby & setup",
        summary: "Taking a seat, and the steps before the first turn.",
        scope: [
          "Claiming a seat and a passport color",
          "The setup steps the engine walks: Legacy cards, the Threat board, event picks, aliases",
          "Picking a temporary alias in the prologue",
          "The month and the attempt, on the calendar",
        ],
        sources: ["packages/game/src/state.ts (Phase, Table)", "docs/game/rules/rulebook.md (Setup)"],
      },
      {
        id: "turn",
        title: "Turn & actions",
        summary: "The steps of a turn, and every action a seat can take in it.",
        scope: [
          "The steps of a turn: surveillance, actions, mop up, draw 2, threats",
          "Every action in the field manual, including those the stickers add",
          "Legal targets on the map from optionsFor(), and refusals from reject()",
          "Action tokens",
          "The hand-off between seats",
          "Hotkeys and their help sheet",
        ],
        sources: [
          "docs/game/rules/rulebook.md (Player turns)",
          "packages/game/src/options.ts (optionsFor)",
          "packages/game/src/engine.ts (reject)",
          "@stefan.inc/boardgame-engine/svelte (TurnInterlude, hotkeys, HotkeysModal)",
        ],
      },
      {
        id: "decisions",
        title: "Decision prompts",
        summary: "One surface for each choice the engine can ask for.",
        scope: [
          "Every Decision kind in the engine, each opened from a real state",
          "Which ones are a spread, which act on the map, and which are a ritual",
          "One seat deciding while the others watch",
        ],
        sources: ["packages/game/src/state.ts (Decision)", "packages/game/src/helpers.ts (topDecision)", "DESIGN.md §7 Direct manipulation"],
      },
      {
        id: "crises",
        title: "Escalation, incidents & outbreaks",
        summary: "The sequences that turn a game.",
        scope: [
          "An Escalation, step by step",
          "An incident in a city holding three agents",
          "An outbreak, and a chain reaction hopping from city to city",
          "Pursuit spreading toward a border",
          "A satellite launched, disabled and destroyed",
          "The game lost",
        ],
        sources: [
          "docs/game/rules/rulebook.md (Escalation cards, Incidents, stickers W to AA)",
          "packages/game/src/flow.ts",
          "packages/game/src/timeline.ts (escalation, incident, outbreak, satellite, pursuit-changed)",
        ],
      },
      {
        id: "infiltration",
        title: "Infiltration",
        summary: "Leaving the world map for a blueprint.",
        scope: [
          "From the world map to the blueprint and back",
          "The four sites: Sabik's Safehouse, Sabik's HQ, Langley and PEARL",
          "Rooms, doors and security tokens, face down and revealed",
          "Paying symbols to move, and several symbols at once",
          "PEARL: 17 rooms behind 14 doors, with hatchways and tunnels",
          "Reading a room",
        ],
        sources: [
          "packages/game/src/ids.ts (InfiltrationSiteId, RoomId, SecuritySymbol)",
          "packages/game/src/state.ts (ActiveInfiltrationSite)",
          "docs/game/records/pearl/",
          "docs/game/rules/rulebook.md (stickers P to V)",
        ],
      },
      {
        id: "upkeep",
        title: "Game end & upkeep",
        summary: "How a game ends, and what the table does before the next one.",
        scope: [
          "A win, a loss and the evaluation",
          "Checking objectives, cities and the Legacy deck",
          "Spending the budget on assets, permanent safehouses and counter-surveillance",
          "Each seat marking itself done",
        ],
        sources: ["docs/game/rules/rulebook.md (After the game)", "packages/game/src/state.ts (UpkeepState, Purchase, GameResult)"],
      },
      {
        id: "consensus",
        title: "Consensus & undo",
        summary: "The one control for anything the whole table has to agree on.",
        scope: [
          "The seat-colored consensus control",
          "Solo play, where it collapses to nothing",
          "An idle seat that never deadlocks the table",
          "Undo, and the undo that needs the table's agreement because it hides something already revealed",
        ],
        sources: [
          "DESIGN.md §1 Faithful to the box",
          "DESIGN.md §7 Shared table presence",
          "@stefan.inc/boardgame-engine/svelte (VoteButton)",
        ],
      },
      {
        id: "log",
        title: "Log & history",
        summary: "What happened, in the table's own symbols.",
        scope: [
          "Every LogEntry kind as one line, with inline symbols",
          "Hovering a line lights what it refers to on the map",
          "The archive of everything read so far",
        ],
        sources: ["packages/game/src/state.ts (LogEntry, ReadingEntry)", "packages/game/src/view.ts"],
      },
    ],
  },
  {
    id: "sound",
    title: "Sound",
    summary: "The score, the foley and the voices.",
    entries: [
      {
        id: "score",
        title: "Adaptive score",
        summary: "1962 cool jazz that tightens with the Threat Level.",
        scope: [
          "The bed at each Threat Level",
          "MEDUSA drones once disease is on the board",
          "Stingers for an escalation, an incident, an outbreak and a burn",
          "The drop to near-silence before a confrontation",
          "December",
          "A simulator that drives the score from the state, by hand",
        ],
        sources: ["DESIGN.md §8 Period soundscape", "docs/CAMPAIGN-BEATS.md §2"],
      },
      {
        id: "foley",
        title: "Foley",
        summary: "A soundboard of every analog sound on the desk.",
        scope: [
          "Paper slide, paper rip, folder tuck, box lid, typewriter, foil scratch, stamp, radio click, a knock at the door",
          "Each sound in step with its motion",
          "Which cue fires which sound",
        ],
        sources: ["DESIGN.md §8 Period soundscape", "packages/game/src/timeline.ts (AnimationCue)"],
      },
      {
        id: "voice",
        title: "Voices",
        summary: "Every voiced line, checked against the speaker's profile.",
        scope: [
          "Each cast voice against its profile",
          "A briefing voiced in step with its text",
          "Short agent barks",
          "A pacing audit: nobody drones",
          "Every line, and whether it has audio",
        ],
        sources: ["docs/CHARACTERS.md", "DESIGN.md §4 Tactful voice pacing"],
      },
      {
        id: "mix",
        title: "Mix & mute",
        summary: "Volume, balance, and when sound steps back.",
        scope: [
          "Mute and volume, kept across reloads",
          "The balance of score, foley and voice, and ducking under a voice",
          "Paused when the tab hides, hushed during a fast-forward replay",
        ],
        sources: ["DESIGN.md §1 One crafted default", "DESIGN.md §8 Period soundscape"],
      },
    ],
  },
  {
    id: "workbench",
    title: "Workbench",
    summary: "Tools that drive the real game into any state and watch it.",
    entries: [
      {
        id: "studio",
        title: "Studio",
        summary: "The real table in a frame of a chosen size.",
        scope: [
          "A frame at 1440×900 and at 1280×720",
          "Setting the state exactly, then playing on from it",
          "Capturing a picture together with the state that draws it again",
          "A window handle an agent can drive",
          "A Feedback capture of the frame",
        ],
        sources: [
          "DESIGN.md §9 Built-in /debug workbench",
          "boardgame-pandemic-legacy-season-2: apps/ui/src/routes/debug/studio/",
          "@stefan.inc/feedback-engine",
        ],
      },
      {
        id: "milestones",
        title: "Milestones",
        summary: "Sixteen saved moments of the campaign, each opened on the table.",
        scope: [
          "The scenario states from the Prologue to both Decembers",
          "Opening any of them on the table",
          "The launcher the design critic's capture.ts drives: it looks for button.milestone-card",
        ],
        sources: ["packages/game/src/scenarios.ts (MILESTONES)", ".agents/skills/design-critic/scripts/capture.ts"],
      },
      {
        id: "inspector",
        title: "State inspector",
        summary: "The world as the engine sees it, and as each seat does.",
        scope: [
          "World, campaign and game state as a tree, and the diff between two steps",
          "The effect stack and the current phase",
          "Legal options and reject() reasons for each seat",
          "The PlayerView of each seat",
          "Editing the state, and loading and exporting a save",
        ],
        sources: [
          "packages/game/src/engine.ts (createGameDebugController, stackSummary, toSave, parseSave)",
          "packages/game/src/view.ts (viewFor)",
          "packages/game/src/options.ts (optionsFor)",
        ],
      },
      {
        id: "cues",
        title: "Cue timeline",
        summary: "The animation cues of any step, played one at a time.",
        scope: [
          "The AnimationCue stream of any step",
          "Playing one cue alone, and scrubbing a sequence",
          "Each cue kind with the motion, sound and voice it drives",
          "Cues that name no origin or no destination, which a move through real space needs",
          "State changes that emit no cue at all: a discard, a shuffle, a purchase in upkeep",
        ],
        sources: [
          "DESIGN.md §8 Cue-driven choreography",
          "packages/game/src/timeline.ts",
          "@stefan.inc/boardgame-engine/svelte (cue-sequencer)",
        ],
      },
      {
        id: "pop-ins",
        title: "Pop-in detector",
        summary: "Flags anything that appears, vanishes or jumps without travelling.",
        scope: [
          "Elements added or removed with no path in or out",
          "Positions that jump between two frames",
          "A filmstrip of any interaction, frame by frame",
          "A report the design critic can read, since a screenshot cannot show motion",
        ],
        sources: [
          "DESIGN.md §2 Object permanence",
          ".agents/skills/design-critic/critic.md (step 5)",
          ".agents/skills/design-critic/scripts/capture.ts",
        ],
      },
      {
        id: "renderer",
        title: "Renderer trial",
        summary: "The 3D desk, small and whole: the proving ground for the look, the motion engine and what it all costs.",
        scope: [
          "The scene: the folded map slanted on a lamp-lit desk, coffee steam, cigar smoke, four pawns, passports, a deck",
          "A pawn hopped city to city, a passport thrown open, a card lifted to be read and discarded",
          "A second move started before the first lands, and undo played backwards, with nothing jumping",
          "Every sequence describing itself in words as it starts",
          "Text sharpness on a tilted surface, in pixels, at both laptop sizes",
          "Frame rate while moving, and what runs when nothing moves",
          "What Feedback and the design lint can still see of a WebGL scene",
        ],
        sources: [
          "DESIGN.md §8 Performant, focus-gated ambient animations",
          "apps/ui/src/lib/scene/ and apps/ui/src/lib/motion/",
          "@stefan.inc/boardgame-engine/threlte",
          "boardgame-pandemic-legacy-season-2: apps/ui/src/lib/board/Scene.svelte",
          "scripts/lint-design.ts",
        ],
      },
      {
        id: "replays",
        title: "Replays & playtest runs",
        summary: "Recorded games, stepped through on the real table.",
        scope: [
          "The library of games this browser has hosted",
          "The playtest lab's recorded runs",
          "Transport: step, scrub and speed",
        ],
        sources: [
          "packages/game/src/record.ts",
          "apps/playtest/",
          "@stefan.inc/boardgame-engine/browser (replay-library)",
          "@stefan.inc/boardgame-engine/svelte (ReplayTransport, replay-session)",
        ],
      },
      {
        id: "asset-library",
        title: "Asset library",
        summary: "Every generated image and audio file, and what is missing.",
        scope: [
          "Every generated image: portraits, disguises, props and scenes, each with the brief it was made from",
          "Every voice and sound file",
          "Missing, orphaned and oversized files",
          "Preloading",
        ],
        sources: ["docs/CHARACTERS.md (generation contract)", "@stefan.inc/boardgame-engine/browser (assets)"],
      },
      {
        id: "session",
        title: "Online table",
        summary: "Host and guests on one machine, before the table goes online.",
        scope: [
          "Hosting and joining in two tabs",
          "The view each seat receives",
          "Cursors and pings on the lossy lane",
          "Dropping a guest and reconnecting",
        ],
        sources: [
          "AGENTS.md (Networking)",
          "@stefan.inc/game-networking",
          "boardgame-pandemic-legacy-season-2: apps/ui/src/lib/session/",
        ],
      },
    ],
  },
];

const PAGES = new Map<string, CatalogPage>();
const ordered = CATALOG.flatMap((group) => group.entries.map((entry) => ({ entry, group })));

for (const [index, { entry, group }] of ordered.entries()) {
  if (!/^[a-z][a-z0-9-]*$/.test(entry.id)) throw new Error(`Debug page id "${entry.id}" must be lowercase kebab-case.`);
  if (PAGES.has(entry.id)) throw new Error(`Two debug pages share the id "${entry.id}".`);
  PAGES.set(entry.id, {
    entry,
    group,
    previous: ordered[index - 1]?.entry ?? null,
    next: ordered[index + 1]?.entry ?? null,
  });
}

export const PAGE_COUNT = PAGES.size;

export function findPage(id: string): CatalogPage | undefined {
  return PAGES.get(id);
}
