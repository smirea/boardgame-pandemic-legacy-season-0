import type {
  Affiliation,
  AssetId,
  CityId,
  EventId,
  LiabilityId,
  PassportColor,
  RegionId,
  RestrictionId,
  World,
} from "@repo/game";
import {
  advanceThroughMonth,
  createGameSession,
  PASSPORT_COLORS,
  phaseOf,
  SEAT_IDS,
  violations,
} from "@repo/game";
import type { PlayerSpec } from "./harnesses";

export type PlaytestScenario = {
  id: string;
  title: string;
  description: string;
  /** Concise curiosity guide shown to agents so they actively explore and test target mechanics. */
  missionBrief: string;
  /** Target coverage IDs this scenario is designed to exercise (displayed as live checklist). */
  focusTargets: string[];
  /** Builds an invariant-clean starting World for the given players and seed. */
  build: (seed: number, players: readonly PlayerSpec[]) => World;
};

function createSeatedAtMonth(
  seed: number,
  players: readonly PlayerSpec[],
  targetMonth: number,
  options: { sabikChoice?: "accept" | "decline" } = {},
): World {
  const session = createGameSession({ seed });
  players.forEach((p, idx) => {
    const seat = SEAT_IDS[idx]!;
    const passport = PASSPORT_COLORS[idx]!;
    const r1 = session.dispatch({ type: "JOIN", player: p.id, name: p.name, seat });
    if (!r1.ok) throw new Error(`Scenario JOIN failed: ${r1.error}`);
    const r2 = session.dispatch({ type: "ASSIGN_PASSPORT", player: p.id, seat, passport });
    if (!r2.ok) throw new Error(`Scenario ASSIGN_PASSPORT failed: ${r2.error}`);
  });
  const lead = players[0]!.id;
  if (targetMonth >= 1) {
    const res = session.dispatch({ type: "BEGIN_JANUARY", player: lead });
    if (!res.ok) throw new Error(`Scenario BEGIN_JANUARY failed: ${res.error}`);
  }
  let safety = 0;
  while (
    session.state.world.campaign.month < targetMonth &&
    phaseOf(session.state.world) !== "finished"
  ) {
    if (++safety > 30) throw new Error(`Scenario could not advance to month ${targetMonth}`);
    advanceThroughMonth(session, { sabikChoice: options.sabikChoice ?? "decline" });
  }
  return structuredClone(session.state.world);
}

function attachAssetSafe(
  world: World,
  passport: PassportColor,
  affiliation: Affiliation,
  asset: AssetId,
  city: CityId | null = null,
): void {
  const c = world.campaign;
  const al = c.passports[passport].aliases[affiliation];
  if (!al.created || al.burned || al.assets.length >= 3) return;
  if (al.assets.some((a) => a.id === asset)) return;
  const idx = c.availableAssets.indexOf(asset);
  if (idx !== -1) c.availableAssets.splice(idx, 1);
  al.assets.push({ id: asset, city, dead: false, boxesChecked: 0 });
}

function attachLiabilitySafe(
  world: World,
  passport: PassportColor,
  affiliation: Affiliation,
  liability: LiabilityId,
  region: RegionId | null = null,
): void {
  const c = world.campaign;
  const al = c.passports[passport].aliases[affiliation];
  if (!al.created || al.burned || al.liabilities.length >= 2) return;
  if (al.liabilities.some((l) => l.id === liability)) return;
  const idx = c.availableLiabilities.indexOf(liability);
  if (idx !== -1) c.availableLiabilities.splice(idx, 1);
  al.liabilities.push({ id: liability, region });
}

function assertClean(id: string, world: World): World {
  const errs = violations(world);
  if (errs.length > 0) {
    throw new Error(`Scenario '${id}' produced invariant violations: ${errs.join("; ")}`);
  }
  return world;
}

function unlockEvent(world: World, ev: EventId): void {
  if (!world.campaign.unlockedEvents.includes(ev)) {
    world.campaign.unlockedEvents.push(ev);
  }
}

function addCampaignRestriction(world: World, res: RestrictionId): void {
  if (!world.campaign.restrictions.includes(res)) {
    world.campaign.restrictions.push(res);
  }
}

export const SCENARIOS: Record<string, PlaytestScenario> = {
  "prologue-sandbox": {
    id: "prologue-sandbox",
    title: "Prologue — Training Mission & Rollback",
    description: "Month 0 Prologue with temporary aliases, 2 objectives, and non-permanent campaign rollback.",
    missionBrief:
      "CURIOSITY MISSION (Prologue): Play Month 0 cleanly! Try core actions (drive, fly, unrecorded flight, neutralize, share intel, build safehouse, identify target city, assemble team, drive team, acquire targets), test UNDO once during Do Actions, play your Event cards (including Counter-Intelligence during Escalation if held), and finish the Prologue to verify Coop's Notes and clean rollback.",
    focusTargets: [
      "drive",
      "commercial-flight",
      "unrecorded-flight",
      "neutralize-agent",
      "share-intel",
      "build-safehouse",
      "identify-target-city",
      "assemble-team",
      "drive-team",
      "acquire-targets",
      "campaign:undo",
    ],
    build: (seed, players) => assertClean("prologue-sandbox", createSeatedAtMonth(seed, players, 0)),
  },

  "january-core": {
    id: "january-core",
    title: "January — Core Mechanics, Allied Occupations, Starting Events & Upkeep",
    description: "Full Month 1 campaign start: create Allied aliases, Psych Q1-3, core actions, starting/Jan events, incidents, undo, upkeep & refund.",
    missionBrief:
      "CURIOSITY MISSION (January): Be curious and exercise EVERY core mechanic while playing to win!\n" +
      "- Create Allied aliases covering Medical Conference Coordinator, Hospital Administrator, Clinic Planner, and Research Assistant — USE each active player's occupation ability at least once (Coordinator 3-hop move, Hospital Admin 4-card team, Clinic Planner free safehouse + clinic-fly, Research Assistant give non-matching card)!\n" +
      "- Pick and PLAY the 5 starting Events (Airlift, A Holdover from the War, Counter-Intelligence right before Escalation Intensify, Cover of Darkness + drive to remove agents, Forecast).\n" +
      "- Test UNDO once during Do Actions (before a revealing action).\n" +
      "- During Upkeep (Spend Budget), buy a Permanent Safehouse, Counter-Surveillance, and an Asset, test REFUND once, then finalize your real upgrades!",
    focusTargets: [
      "medical-conference-coordinator",
      "hospital-administrator",
      "clinic-planner",
      "research-assistant",
      "airlift",
      "a-holdover-from-the-war",
      "counter-intelligence",
      "cover-of-darkness",
      "forecast",
      "campaign:undo",
      "campaign:refund",
      "campaign:upkeep-perm-safehouse",
      "campaign:upkeep-counter-surv",
      "campaign:upkeep-asset",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 1);
      // Unlock January events too so players can explore them right away alongside the starting 5 if funding allows
      w.campaign.funding = 6;
      return assertClean("january-core", w);
    },
  },

  "april-neutral-disease": {
    id: "april-neutral-disease",
    title: "April — Neutral Aliases, Transport Crew, Disease/Symptoms, Restrictions & Door 14",
    description: "Month 4 with Box 0001+0007, Disease/Outbreaks/Symptoms, Neutral Occupations, Transport Crew carry (actions + events), Discretionary Budget, Restrictions, and Door 14 ready.",
    missionBrief:
      "CURIOSITY MISSION (April — Neutral, Disease & Restrictions):\n" +
      "- In setup.events, spend 1 Discretionary Budget box (`pick-events ... disc=1`) and include `one-quiet-night`, `diversion`, `airlift`, `weekend-rendezvous`, `bureaucratic-entanglements`, `encoded-messages`, `scramble-teams`, `extended-time`, `undocumented-actions`!\n" +
      "- Choose Neutral aliases (Aluminum Salesperson, Cargo Pilot, Electrician, Plastics Technician) and switch aliases (`change-alias`) to Allied to test `treat` + `spend-action-token`!\n" +
      "- Exercise Neutral abilities: Aluminum Salesperson (`aluminum-take`), Cargo Pilot (`cargo-pilot-flight`), Electrician (`identify-target-city` keeps region cards!), Plastics Technician (+1 Action token at start of turn), AND Transport Crew carrying teams on Drive, Commercial Flight, Visa, Airlift (`play:airlift-carry:...`), and Weekend Rendezvous (`play:weekend-rendezvous-carry:...`)!\n" +
      "- Exercise Disease/Symptoms: enter a city with Disease cubes to gain a Symptom, `treat`, `get-treatment`, and `disrupt-trial`!\n" +
      "- Exercise Restrictions (`oversight-required`, `erratic`, `too-cautious`, `passive`, `evasive`): observe/test them, ignore 2 restrictions in ONE turn using `help-from-sabik:...`, and remove one with `undocumented-actions`!\n" +
      "- Note: Funding is 10 — if Door 14 opens, decide as a team (open/blow-up/ignore)!",
    focusTargets: [
      "aluminum-salesperson",
      "cargo-pilot",
      "electrician",
      "plastics-technician",
      "treat",
      "transport-crew",
      "change-alias",
      "spend-action-token",
      "disrupt-trial",
      "get-treatment",
      "use-help-from-sabik",
      "campaign:discretionary-budget",
      "campaign:help-from-sabik-multi",
      "one-quiet-night",
      "diversion",
      "bureaucratic-entanglements",
      "encoded-messages",
      "weekend-rendezvous",
      "scramble-teams",
      "undocumented-actions",
      "extended-time",
      "event:airlift-carry",
      "event:weekend-rendezvous-carry",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 4);
      const c = w.campaign;
      c.funding = 9;
      c.discretionaryBudgetBoxesLeft = 3;
      c.helpFromSabikBoxesLeft = 3;
      for (const ev of [
        "bureaucratic-entanglements",
        "encoded-messages",
        "weekend-rendezvous",
        "scramble-teams",
        "diversion",
        "one-quiet-night",
        "undocumented-actions",
        "extended-time",
      ] as EventId[]) {
        unlockEvent(w, ev);
      }
      addCampaignRestriction(w, "oversight-required");
      addCampaignRestriction(w, "erratic");
      addCampaignRestriction(w, "too-cautious");
      addCampaignRestriction(w, "passive");
      addCampaignRestriction(w, "evasive");
      // Make sure each seated passport's Allied alias has helpful starting gear (Visa + Code Book + Shortwave Radio)
      attachAssetSafe(w, "black", "allied", "visa-1", "sao-paulo");
      attachAssetSafe(w, "green", "allied", "code-book", null);
      attachAssetSafe(w, "pink", "allied", "shortwave-radio", null);
      // Seed 1 exposed city outside South America with intensity 2 so Disease cubes, Symptoms, and Outbreaks appear naturally!
      if (!Object.values(c.cities).some((ct) => ct.exposedIntensity !== null && ct.exposedIntensity >= 2)) {
        c.cities.lagos.exposedIntensity = 2;
        c.infectionCards.push({ id: "inf-lagos-scenario", city: "lagos", startingIntensity: 2 });
      }
      c.cities.cairo.contaminated = true;
      return assertClean("april-neutral-disease", w);
    },
  },

  "june-pursuit-satellites": {
    id: "june-pursuit-satellites",
    title: "July — Pursuit, Checkpoints, Satellites, Sabik's Safehouse & Gear/Contacts",
    description: "Month 7 with Pursuit, Checkpoints, Satellites, Restrictions batch 2, and 18+ Contacts/Gear equipped across aliases.",
    missionBrief:
      "CURIOSITY MISSION (July — Pursuit, Satellites, Contacts, Gear & Restrictions Batch 2):\n" +
      "- Pick `border-security`, `trial-vaccine`, `spectrum-interference`, `counter-intelligence`, `airlift`, `forecast`, `diversion`, `undocumented-actions` in setup.events!\n" +
      "- Exercise EVERY equipped Contact & Gear across your Allied and Neutral aliases (use `change-alias` to switch between your two equipped aliases!):\n" +
      "  * Black: Allied=[shop-owner@washington, crime-boss@london, politician@paris], Neutral=[spy-camera, auth-424, tracking-device]\n" +
      "  * Green: Allied=[auth-715, auth-405, gunbrella], Neutral=[black-book, forged-papers, experimental-medicine]\n" +
      "  * Pink: Allied=[field-medic@madrid, cobbler@cairo, test-pilot@washington], Neutral=[dr-robert@moscow, army-doctor@east-berlin, visa-2@tokyo]\n" +
      "- Exercise Pursuit & Checkpoints: `create-checkpoint` (and relocate if needed), play `border-security`, block Pursuit spread with a Checkpoint AND an active Team, remove Pursuit tokens with an active Team!\n" +
      "- Exercise Satellites: when Satellites launch, test `disable-satellite`, `spectrum-interference`, and `test-pilot` (`test-pilot-remove-satellite`)!\n" +
      "- Exercise Restrictions batch 2 (`arrogant`, `hesitant`, `unpredictable`, `soft`, `callous`) — pay extra costs / probe blocks / remove with `undocumented-actions`!",
    focusTargets: [
      "create-checkpoint",
      "disable-satellite",
      "border-security",
      "trial-vaccine",
      "spectrum-interference",
      "shop-owner-swap",
      "crime-boss-remove",
      "politician-give",
      "spy-camera-draw",
      "auth-424-remove",
      "tracking-device-peek",
      "auth-715-clear",
      "auth-405-move-team",
      "gunbrella",
      "black-book-safehouse",
      "forged-papers",
      "experimental-medicine-treat",
      "field-medic-treat",
      "cobbler-convert",
      "test-pilot-remove-satellite",
      "dr-robert",
      "army-doctor",
      "visa-move",
      "arrogant",
      "hesitant",
      "unpredictable",
      "soft",
      "callous",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 7);
      const c = w.campaign;
      c.funding = 8;
      for (const ev of ["border-security", "trial-vaccine", "spectrum-interference"] as EventId[]) {
        unlockEvent(w, ev);
      }
      // Clear default restrictions and install batch 2 so agents exercise all 5
      c.restrictions = ["arrogant", "hesitant", "unpredictable", "soft", "callous"];
      c.helpFromSabikBoxesLeft = 3;
      // Ensure permanent safehouses in key cities + control center in Berlin for disable-satellite
      c.cities.london.permanentSafehouse = true;
      c.cities.paris.permanentSafehouse = true;
      c.cities["east-berlin"].controlCenter = true;
      c.cities.cairo.permanentSafehouse = true;
      c.cities.moscow.permanentSafehouse = true;
      // Clear existing random assets on seated passports and equip full distinct test kit (3 per alias!)
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.allied.assets = [];
        c.passports[color].aliases.neutral.assets = [];
      }
      attachAssetSafe(w, "black", "allied", "shop-owner", "washington");
      attachAssetSafe(w, "black", "allied", "crime-boss", "london");
      attachAssetSafe(w, "black", "allied", "politician", "paris");
      attachAssetSafe(w, "black", "neutral", "spy-camera", null);
      attachAssetSafe(w, "black", "neutral", "auth-424", null);
      attachAssetSafe(w, "black", "neutral", "tracking-device", null);

      attachAssetSafe(w, "green", "allied", "auth-715", null);
      attachAssetSafe(w, "green", "allied", "auth-405", null);
      attachAssetSafe(w, "green", "allied", "gunbrella", null);
      attachAssetSafe(w, "green", "neutral", "black-book", null);
      attachAssetSafe(w, "green", "neutral", "forged-papers", null);
      attachAssetSafe(w, "green", "neutral", "experimental-medicine", null);

      attachAssetSafe(w, "pink", "allied", "field-medic", "madrid");
      attachAssetSafe(w, "pink", "allied", "cobbler", "cairo");
      attachAssetSafe(w, "pink", "allied", "test-pilot", "washington");
      attachAssetSafe(w, "pink", "neutral", "dr-robert", "moscow");
      attachAssetSafe(w, "pink", "neutral", "army-doctor", "east-berlin");
      attachAssetSafe(w, "pink", "neutral", "visa-2", "tokyo");

      // Ensure at least 2 exposed cities exist so disease cubes & Trial Vaccine / Field Medic / Experimental Medicine can trigger!
      if (c.cities.madrid.exposedIntensity === null) {
        c.cities.madrid.exposedIntensity = 2;
        c.infectionCards.push({ id: "inf-madrid-scen", city: "madrid", startingIntensity: 2 });
      }
      if (c.cities.london.exposedIntensity === null) {
        c.cities.london.exposedIntensity = 2;
        c.infectionCards.push({ id: "inf-london-scen", city: "london", startingIntensity: 2 });
      }
      return assertClean("june-pursuit-satellites", w);
    },
  },

  "august-soviet-liabilities": {
    id: "august-soviet-liabilities",
    title: "August — Soviet Aliases, Sabik's HQ, Cover/Burn/Temp Alias & Liabilities Batch 1",
    description: "Month 8 with Box 0002 Soviet occupations, Deep Cover, Sabik's HQ, Cover Mitigation (Suitcase + Collective Manager), Burned/Temp Alias, Deployment Report, Psych Eval 3, and Liabilities batch 1.",
    missionBrief:
      "CURIOSITY MISSION (August — Soviet Aliases, Sabik's HQ, Cover/Burn & Liabilities Batch 1):\n" +
      "- Create Soviet aliases (Red Army Doctor, First Assistant, Street Cleaner, Collective Manager) and USE ALL 4 abilities:\n" +
      "  * Red Army Doctor: enter a Soviet city while holding a Symptom card to cure it!\n" +
      "  * First Assistant: draw a Soviet City card from Player discard (`first-assistant:...`)!\n" +
      "  * Street Cleaner: enter a Soviet city with agents to wipe them!\n" +
      "  * Collective Manager: mitigate cover loss (`cover:cm:...`) when scratching cover!\n" +
      "  * Deep Cover specialization: `neutralize` in a city with 2+ agents to clear all!\n" +
      "- Infiltrate Sabik's HQ in Leningrad (visit Entrance, Office, Security [cover scratch!], and Secret Annex)!\n" +
      "- Test Suitcase Full of Money (`cover:suitcase`), let one alias scratch through `empty`, `discard`, `liability` (choose a new Liability!), AND `burned` -> evacuate to Washington -> pick a Temporary Alias (`pick-temp-alias`)!\n" +
      "- Test Liabilities on your aliases: end turns in Soviet cities for `followed-soviet` / `hassled-soviet`, trigger `monitored-soviet` / `recognized-region` / `incautious`, and probe blocking liabilities (`authorities-watching`, `cipher-decoded`, `tracked`, `airports-alerted-soviet`, `symptomatic`, `suspected-identify`, `watch-list`)!",
    focusTargets: [
      "red-army-doctor",
      "first-assistant",
      "street-cleaner",
      "collective-manager",
      "deep-cover",
      "suitcase-full-of-money",
      "sabik-hq",
      "hq-entrance",
      "hq-office",
      "hq-security",
      "hq-secret-annex",
      "cover:burned",
      "cover:temp-alias-picked",
      "deployment-report",
      "campaign:psych-3",
      "followed-soviet",
      "hassled-soviet",
      "monitored-soviet",
      "incautious",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 8);
      const c = w.campaign;
      c.funding = 7;
      c.cities.leningrad.surveillance = 2;
      c.cities.moscow.surveillance = 2;
      c.cities.washington.surveillance = 1;
      // Put Suitcase on green/allied & green/neutral so players can test Suitcase mitigation
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.allied.assets = [];
        c.passports[color].aliases.allied.liabilities = [];
        c.passports[color].aliases.neutral.assets = [];
        c.passports[color].aliases.neutral.liabilities = [];
      }
      attachAssetSafe(w, "green", "allied", "suitcase-full-of-money", null);
      attachAssetSafe(w, "green", "neutral", "suitcase-full-of-money", null);
      // Set black/allied cover track so 4 scratches hit empty -> discard -> liability -> burned!
      const bAllied = c.passports.black.aliases.allied;
      bAllied.coverTrack = ["empty", "discard", "liability", "burned", "empty", "empty", "empty", "empty", "empty", "empty"];
      bAllied.coverScratched = 0;
      bAllied.burned = false;
      // Attach Liabilities batch 1 onto allied & neutral aliases
      attachLiabilitySafe(w, "black", "allied", "followed-allied", null);
      attachLiabilitySafe(w, "black", "allied", "hassled-allied", null);
      attachLiabilitySafe(w, "black", "neutral", "authorities-watching", null);
      attachLiabilitySafe(w, "black", "neutral", "cipher-decoded", "europe");

      attachLiabilitySafe(w, "green", "allied", "watch-list", null);
      attachLiabilitySafe(w, "green", "allied", "tracked", "europe");
      attachLiabilitySafe(w, "green", "neutral", "followed-neutral", null);
      attachLiabilitySafe(w, "green", "neutral", "hassled-neutral", null);

      attachLiabilitySafe(w, "pink", "allied", "incautious", null);
      attachLiabilitySafe(w, "pink", "allied", "recognized-region", "europe");
      attachLiabilitySafe(w, "pink", "neutral", "suspected-identify", null);
      attachLiabilitySafe(w, "pink", "neutral", "airports-alerted-neutral", null);
      return assertClean("august-soviet-liabilities", w);
    },
  },

  "september-pearl-relapse": {
    id: "september-pearl-relapse",
    title: "September — PEARL Compound Full Exploration, Chronic/Relapse & Liabilities Batch 2",
    description: "Month 9 with Box 0003 PEARL Compound, Decryption Book, Portable Computing Device, Infrared Goggles, Unapproved Supplements, Relapse, and Liabilities batch 2.",
    missionBrief:
      "CURIOSITY MISSION (September — PEARL Compound, Rule R, Relapse & Liabilities Batch 2):\n" +
      "- Pick `decryption-book`, `extended-time`, `airlift`, `one-quiet-night`, `forecast`, `trial-vaccine`, `spectrum-interference`, `weekend-rendezvous`!\n" +
      "- Infiltrate PEARL Compound (Novosibirsk) using Soviet aliases! Open as many PEARL Doors (1–14) & Rooms as possible:\n" +
      "  * Loading Dock (take a trial card -> Debrief 105 + Chronic Infection!)\n" +
      "  * Control Room (discard matching region card to destroy a Satellite permanently!)\n" +
      "  * Courtyard (scratch 1 cover -> +2 Action tokens), Monitoring Room (reveal 2 tokens), Records Room (complete Obj 2!), Archives (draw 1 City card from discard), Holding Cells (remove 2 agents anywhere), Medical Ward (return all Symptoms!), Director's Office (scratch 1 cover -> draw 2 City cards from discard), Access Panel (swap 2 faceup tokens!), Greenhouse (Mop-Up 2 cover + Get Out!).\n" +
      "- Use `decryption-book`, `portable-computing-device` (±1 keypad on infiltrate!), Rule R multi-symbol single-card matching, `infrared-goggles` (enter/exit +2 Action tokens!), and `unapproved-supplements` (remove cube from adjacent city)!\n" +
      "- Note: `relapse-09-11` is armed with Chronic Infection so observe Relapse when drawn!",
    focusTargets: [
      "pearl",
      "decryption-book",
      "portable-computing-device",
      "infrared-goggles",
      "unapproved-supplements-treat",
      "infiltration:rule-r-multi-symbol",
      "infiltration:loading-dock-105",
      "infiltration:mop-up-exit",
      "infiltration:get-out",
      "infiltration:cover-before-reward",
      "disease:chronic-infection",
      "disease:relapse",
      "satellite:destroyed",
      "pearl-loading-dock",
      "pearl-control-room",
      "pearl-courtyard",
      "pearl-monitoring-room",
      "pearl-records-room",
      "pearl-archives",
      "pearl-holding-cells",
      "pearl-medical-ward",
      "pearl-directors-office",
      "pearl-access-panel",
      "pearl-greenhouse",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 9);
      const c = w.campaign;
      c.funding = 8;
      unlockEvent(w, "decryption-book");
      c.cities.novosibirsk.permanentSafehouse = true;
      c.cities.novosibirsk.surveillance = 0;
      c.cities.moscow.exposedIntensity = 2;
      if (!c.infectionCards.some((x) => x.city === "moscow")) {
        c.infectionCards.push({ id: "inf-moscow-scen9", city: "moscow", startingIntensity: 2 });
      }
      // Equip Soviet aliases with PEARL & late-game gear
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.soviet.assets = [];
        c.passports[color].aliases.soviet.liabilities = [];
        c.passports[color].aliases.soviet.burned = false;
        c.passports[color].aliases.soviet.coverScratched = 0;
      }
      attachAssetSafe(w, "black", "soviet", "portable-computing-device", null);
      attachAssetSafe(w, "black", "soviet", "infrared-goggles", null);
      attachAssetSafe(w, "black", "soviet", "suitcase-full-of-money", null);

      attachAssetSafe(w, "green", "soviet", "unapproved-supplements", null);
      attachAssetSafe(w, "green", "soviet", "visa-3", "novosibirsk");
      attachAssetSafe(w, "green", "soviet", "prescription-pills", null);

      attachAssetSafe(w, "pink", "soviet", "portable-computing-device", null);
      attachAssetSafe(w, "pink", "soviet", "visa-4", "novosibirsk");

      // Attach Liabilities batch 2 across Soviet & Allied aliases (keeping PEARL exploration playable!)
      attachLiabilitySafe(w, "black", "soviet", "followed-soviet", null);
      attachLiabilitySafe(w, "black", "soviet", "monitored-soviet", null);
      attachLiabilitySafe(w, "green", "soviet", "hassled-soviet", null);
      attachLiabilitySafe(w, "green", "soviet", "bad-cover-story", null);
      attachLiabilitySafe(w, "pink", "soviet", "marginalized", null);
      attachLiabilitySafe(w, "pink", "soviet", "careless", null);

      attachLiabilitySafe(w, "black", "allied", "airports-alerted-allied", null);
      attachLiabilitySafe(w, "black", "allied", "monitored-allied", null);
      attachLiabilitySafe(w, "green", "allied", "symptomatic", null);
      attachLiabilitySafe(w, "green", "allied", "suspected-allied-team", null);
      attachLiabilitySafe(w, "pink", "allied", "airports-alerted-soviet", null);
      attachLiabilitySafe(w, "pink", "allied", "monitored-neutral", null);

      return assertClean("september-pearl-relapse", w);
    },
  },

  "november-sabik-langley": {
    id: "november-sabik-langley",
    title: "November (Sabik Branch) — Accept Sabik's Offer, Box 0005, Langley + PEARL Hatchways/Tunnels",
    description: "Month 11 starting at Sabik's Offer -> Accept (Box 0005) -> BOTH PEARL & Langley in play simultaneously, Rule U/S Hatchways & Tunnels, Langley Briefing/Armory/Cold Storage, Prescription Pills, Door 14 ignored->resolve.",
    missionBrief:
      "CURIOSITY MISSION (November Sabik Branch — Box 0005, Langley & PEARL Tunnels):\n" +
      "- IMPORTANT: When prompted for Sabik's Offer (`sabik-offer`), CHOOSE `sabik-offer:accept` to open Safe Deposit Box 0005 and switch to the sealed Sabik Legacy deck!\n" +
      "- Note: Door 14 briefcase is waiting in 'ignored' state in the lobby — resolve it (`resolve-door14:open` or `resolve-door14:blow-up`) before starting or in upkeep!\n" +
      "- Resolve Sabik's November setup bonuses (reveal 4 PEARL tokens + place 1 free Checkpoint)!\n" +
      "- Infiltrate BOTH sites:\n" +
      "  * LANGLEY (Washington, Allied alias): visit Entrance, Briefing Room (scratch 2 cover -> take reserve Event!), Armory (free Asset to Allied alias!), Cold Storage (complete Recover COdA Sample!).\n" +
      "  * PEARL COMPOUND (Novosibirsk, Soviet alias): UNLOCK HATCHWAYS (`unlock-hatchway:...`, keypad sum >= 10), infiltrate THROUGH A TUNNEL (Rule S, 1 City card!), visit Manufacturing Facility & Clinical Trial Room!\n" +
      "- Also test Prescription Pills (hold 8 cards on an alias with `prescription-pills`, then `change-alias` to trigger hand-limit discard down to 7!).",
    focusTargets: [
      "sabik-offer",
      "campaign:branch-sabik",
      "campaign:door14-ignore-resolve",
      "reveal-pearl-tokens",
      "place-free-checkpoint",
      "langley",
      "lg-entrance",
      "lg-briefing-room",
      "lg-armory",
      "lg-cold-storage",
      "unlock-hatchway",
      "pearl-manufacturing-facility",
      "pearl-clinical-trial-room",
      "prescription-pills",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 11);
      const c = w.campaign;
      c.funding = 8;
      // Arm Relapse from prior September Chronic Infection so November can draw & resolve Relapse!
      c.relapseInDeck = true;
      c.passports.black.chronicInfections = 1;
      // Stage Door 14 in 'ignored' state so players can test RESOLVE_DOOR_14!
      c.door14State = "ignored";
      if (!c.openedDoors.includes("14")) c.openedDoors.push("14");
      // Ensure Rule U + Tunnels are ready (Door 42) so players can unlock hatchways in PEARL!
      if (!c.rules.includes("U")) c.rules.push("U");
      if (!c.rules.includes("S")) c.rules.push("S");
      if (!c.openedDoors.includes("42")) c.openedDoors.push("42");
      c.availableTunnels = Math.max(c.availableTunnels, 5);
      // Put Prescription Pills on black/allied and Infrared Goggles on green/soviet
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.allied.burned = false;
        c.passports[color].aliases.allied.coverScratched = 0;
        c.passports[color].aliases.soviet.burned = false;
        c.passports[color].aliases.soviet.coverScratched = 0;
      }
      c.passports.black.aliases.allied.assets = [];
      attachAssetSafe(w, "black", "allied", "prescription-pills", null);
      attachAssetSafe(w, "black", "allied", "infrared-goggles", null);
      c.passports.green.aliases.soviet.assets = [];
      attachAssetSafe(w, "green", "soviet", "portable-computing-device", null);
      attachAssetSafe(w, "green", "soviet", "visa-5", "novosibirsk");
      return assertClean("november-sabik-langley", w);
    },
  },

  "december-cia-endgame": {
    id: "december-cia-endgame",
    title: "December (CIA Branch) — Door 41 Override, PEARL Lab, December Choice & Annual Review",
    description: "Month 12 on the CIA branch with Door 41 Records Room override, PEARL Laboratory Steal Genome, Stop LION'S TOOTH, Track Down Sabik -> December Choice (a/b), CIA Ending & Annual Review.",
    missionBrief:
      "CURIOSITY MISSION (December CIA Endgame):\n" +
      "- Play the December finale on the CIA branch!\n" +
      "- Enter PEARL Compound (Novosibirsk) with a Soviet alias: visit Records Room to trigger DOOR 41 OVERRIDE (revealing Stop Operation LION'S TOOTH target!), unlock hatchways/tunnels to reach PEARL Laboratory (`pearl-laboratory`), and steal the MEDUSA Genome!\n" +
      "- Track Down Sabik and complete December's objectives -> resolve the December Choice (`december-choice:a` or `b`), read the CIA Ending debriefs, and verify the itemized Annual Review Final Score!",
    focusTargets: [
      "pearl-laboratory",
      "infiltration:door41-override",
      "december-choice",
      "campaign:branch-cia",
      "campaign:annual-review",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 12, { sabikChoice: "decline" });
      const c = w.campaign;
      c.funding = 8;
      c.cities.novosibirsk.permanentSafehouse = true;
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.soviet.burned = false;
        c.passports[color].aliases.soviet.coverScratched = 0;
      }
      return assertClean("december-cia-endgame", w);
    },
  },

  "december-sabik-endgame": {
    id: "december-sabik-endgame",
    title: "December (Sabik Branch) — Confront Cooper, Sabik Ending & Annual Review",
    description: "Month 12 on the Sabik branch: Steal MEDUSA Genome, Stop LION'S TOOTH, Confront Cooper -> December Choice (a/b), Sabik Ending & Annual Review.",
    missionBrief:
      "CURIOSITY MISSION (December Sabik Endgame):\n" +
      "- Play the December finale on the SABIK branch!\n" +
      "- Complete Steal MEDUSA Genome (PEARL Laboratory), Stop Operation LION'S TOOTH, and Confront Cooper -> resolve the Sabik December Choice (`december-choice:a` or `b`), read the Sabik Ending debriefs, and verify the itemized Annual Review Final Score!",
    focusTargets: [
      "pearl-laboratory",
      "december-choice",
      "campaign:branch-sabik",
      "campaign:annual-review",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 12, { sabikChoice: "accept" });
      const c = w.campaign;
      c.funding = 8;
      c.cities.novosibirsk.permanentSafehouse = true;
      for (const color of ["black", "green", "pink"] as PassportColor[]) {
        c.passports[color].aliases.soviet.burned = false;
        c.passports[color].aliases.soviet.coverScratched = 0;
      }
      return assertClean("december-sabik-endgame", w);
    },
  },

  "june-sabik-safehouse": {
    id: "june-sabik-safehouse",
    title: "June — Sabik's Safehouse, Psych Eval 2, Quarantine Exposed & Bug Control Center",
    description: "Month 6 with Box 0006 Sabik's Safehouse (all 3 rooms), Psych Q8-9 & Psych Eval 2, Disrupt Trial (Debrief 206 return-symptom), and replacement objectives.",
    missionBrief:
      "CURIOSITY MISSION (June — Sabik's Safehouse & Psych Eval 2):\n" +
      "- Answer Psych Q8-9 to trigger Psych Eval 2!\n" +
      "- Infiltrate Sabik's Safehouse in Mexico City (visit Entrance, Front Room [Mop Up cover scratch!], and Basement -> complete Obj 2 -> Debrief 104 + Ops 79)!\n" +
      "- Disrupt the June trial to trigger Debrief 206 (`choose-return-symptom` — test returning a Symptom card or skipping!) and verify Exposed city creation (intensity 1)!\n" +
      "- Also test Door 14 blow-up (`door14:blow-up` -> Door 24 `place-counter-surveillance`) if Funding hits >10!",
    focusTargets: [
      "sabik-safehouse",
      "ss-entrance",
      "ss-front-room",
      "ss-basement",
      "campaign:psych-2",
      "choose-return-symptom",
      "infiltration:mop-up-exit",
      "infiltration:get-out",
    ],
    build: (seed, players) => {
      const w = createSeatedAtMonth(seed, players, 6);
      const c = w.campaign;
      c.funding = 7;
      c.cities["mexico-city"].permanentSafehouse = true;
      return assertClean("june-sabik-safehouse", w);
    },
  },
};

export function listScenarios(): PlaytestScenario[] {
  return Object.values(SCENARIOS);
}

export function getScenario(id: string): PlaytestScenario {
  const scen = SCENARIOS[id];
  if (!scen) {
    throw new Error(
      `Unknown scenario '${id}'. Available: ${Object.keys(SCENARIOS).join(", ")}`,
    );
  }
  return scen;
}
