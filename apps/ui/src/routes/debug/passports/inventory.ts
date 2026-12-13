import {
  AFFILIATIONS, PASSPORT_COLORS, booklets, booklet, createGameSession, createMilestoneScenario,
  pack, removePlayerDeckCard, resolveOneCoverScratch, scratchOneCoverNow, step, toSave, viewFor,
  type Affiliation, type Command, type EngineState, type EntryStamp, type PassportColor, type PlayerView,
} from "@repo/game";

export const visits = pack.cities.map(({ id }, i): EntryStamp => ({
  city: id, month: Math.floor(i / 4) + 1, attempt: i % 2 ? 1 : 2,
}));

export function inventory() {
  const world = structuredClone(createMilestoneScenario("december-cia", { playerCount: 4, seed: 42 }).state.world);
  const { passports, wardrobe } = world.campaign;
  const assets = [...pack.assets];
  const liabilities = [...pack.liabilities];
  const slots = [0, 1, 2].flatMap(() => booklets);
  for (const [position, { color, affiliation }] of booklets.entries()) {
    const page = passports[color].aliases[affiliation];
    const jobs = pack.occupations.filter((job) => job.affiliation === affiliation);
    if (jobs.length !== PASSPORT_COLORS.length) throw new Error("Missing occupation spread");
    page.occupation = jobs[PASSPORT_COLORS.indexOf(color)]!.id;
    page.specialization = pack.specializations.find((s) => s.affiliation === affiliation)!.id;
    page.stats = { missions: position + 2, neutralized: 3 * position + 5, teamsDriven: position + 1, safehouses: 2 };
    page.coverScratched = 4;
    page.assets = [];
    page.liabilities = liabilities.splice(0, 2).map((item) => ({
      id: item.id, region: item.needsRegion ? "north-america" : null,
    }));
    booklet(wardrobe, { color, affiliation }).stamps = visits.slice(0, 4 * (position + 1));
  }
  for (const [position, { color, affiliation }] of slots.entries()) {
    const index = assets.findIndex((a) => !a.sovietOnly || affiliation === "soviet");
    if (index < 0) continue;
    const item = assets.splice(index, 1)[0]!;
    passports[color].aliases[affiliation].assets.push({
      id: item.id, city: item.sovietOnly ? "moscow" : item.needsCity ? visits[position]!.city : null,
      boxesChecked: item.maxBoxes ? 2 : 0, dead: item.id === "army-doctor",
    });
  }
  if (assets.length || liabilities.length) throw new Error("Missing passport inventory slots");
  return viewFor(world, "p1");
}

export const scenes = [
  "Crowded", "Regional contacts", "Field kit", "Visas", "Used this turn", "Aluminum Salesperson", "First Assistant", "Spent", "Inactive", "Burned", "Awaiting replacement",
  "Replacement", "Temporary", "Mitigation", "Scratch", "Batch", "First issue", "No issue", "Prologue", "All entries", "Read only",
] as const;
export type Scene = (typeof scenes)[number];

export function turnFixture(scene: Scene) {
  if (scene !== "First Assistant" && scene !== "Aluminum Salesperson") return;
  const assistant = scene === "First Assistant";
  const { world } = toSave(createMilestoneScenario("december-cia", { playerCount: 4, seed: 42 }));
  const game = world.game!;
  const affiliation = assistant ? "soviet" : "neutral";
  const occupation = assistant ? "first-assistant" : "aluminum-salesperson";
  const color = assistant ? "green" : "black";
  const page = world.campaign.passports[color].aliases[affiliation];
  if (page.occupation !== occupation) throw new Error("Expected the issued " + occupation + " booklet");
  const { seat, player } = world.table.seats.find(s => game.players[s.seat].passport === color)!;
  game.active = seat;
  game.players[seat].activeAlias = affiliation;
  page.assets = [{ id: "tracking-device", boxesChecked: 0, city: null, dead: false }];
  if (assistant) {
    if (!removePlayerDeckCard(game, "city:moscow")) throw new Error("Missing Moscow");
    game.playerDiscard.push("city:moscow");
  }
  return (state: EngineState = { world, undo: [] }) => {
    const view = viewFor(state.world, player);
    const active = view.game!.players[seat].activeAlias;
    const target = active === affiliation ? "allied" : affiliation;
    const choices = ["tracking-device-peek", "aluminum-take", "first-assistant-draw", "change-alias"].flatMap(kind => {
      const item = view.options.find(({ command }) => command.type === "ACTION" && command.action.a === kind &&
        (command.action.a !== "change-alias" || command.action.affiliation === target));
      return item ? [item] : [];
    });
    function send(command: Command) {
      const result = step(state, command);
      if (!result.ok) throw new Error(result.error);
      return result.state;
    }
    function burn() {
      if (!active) throw new Error("No active alias");
      const copy = toSave(state).world;
      const alias = copy.campaign.passports[color].aliases[active];
      alias.coverScratched = alias.coverTrack.indexOf("burned");
      scratchOneCoverNow(copy, seat, "Surveillance");
      return { world: copy, undo: [] };
    }
    return { player, color, view, choices, send, burn, active, canUndo: !!state.undo.length } as const;
  };
}

export function mitigation(color: PassportColor, affiliation: Affiliation) {
  const { world } = toSave(createMilestoneScenario("december-cia", { playerCount: 4, seed: 42 }));
  const game = world.game!;
  const { seat, player } = world.table.seats.find(s => game.players[s.seat].passport === color)!;
  game.active = seat;
  game.players[seat].activeAlias = affiliation;
  const page = world.campaign.passports[color].aliases[affiliation];
  if (affiliation === "soviet") page.occupation = "collective-manager";
  page.assets = [{ id: "suitcase-full-of-money", city: null, dead: false, boxesChecked: 2 }];
  resolveOneCoverScratch(world, seat, "Surveillance", 0);
  const view = viewFor(world, player);
  const choices = view.options.flatMap(({ key, label, command }) => {
    if (command.type !== "DECIDE" || command.answer.t !== "cover-mitigation") return [];
    return [{
      key, label, choice: command.answer.choice,
      resolve() {
        const session = createGameSession({ world });
        session.dispatch(command);
        return viewFor(session.state.world, player);
      },
    }];
  });
  const scratch = choices.find(o => o.choice === "scratch");
  if (!scratch) throw new Error("Missing cover choice");
  return { view, index: page.coverScratched, scratch, prevent: choices.filter(o => o !== scratch) };
}

export function example(source: PlayerView, scene: Scene, color: PassportColor, affiliation: Affiliation, index: number) {
  if (scene === "Prologue") return viewFor(createMilestoneScenario("prologue-play", { playerCount: 4 }).state.world, "p1");
  const view = structuredClone(source);
  const { passports, wardrobe } = view.campaign;
  const owner = passports[color];
  const player = Object.values(view.game!.players).find((p) => p.passport === color)!;
  const selected = owner.aliases[affiliation];
  if (scene === "Burned") owner.chronicInfections = 2;
  const other = AFFILIATIONS.find(a => a !== affiliation)!;
  if (scene === "Inactive" || scene === "Burned") player.activeAlias = other;
  else if (scene !== "First issue" && scene !== "No issue") player.activeAlias = affiliation;
  for (const id of AFFILIATIONS) {
    const page = owner.aliases[id];
    page.created = scene !== "No issue" && (scene !== "First issue" || id === "allied");
    const track = pack.passportTracks[`${color}-${id}`];
    if (scene === "First issue" || scene === "No issue") {
      page.assets = [];
      page.liabilities = [];
      page.specialization = null;
      page.coverScratched = 0;
      page.stats = { missions: 0, neutralized: 0, teamsDriven: 0, safehouses: 0 };
      booklet(wardrobe, { color, affiliation: id }).stamps = [];
    }
    if (scene === "Temporary" || (id === affiliation && (scene === "Burned" || scene === "Awaiting replacement" || scene === "Replacement"))) {
      page.burned = true;
      page.coverScratched = track.indexOf("burned") + 1;
    }
    if ((scene === "Scratch" || scene === "Batch") && affiliation === id) {
      page.coverScratched = index + 1;
      page.burned = track[index] === "burned";
    }
    page.revealedCoverTrack = track.slice(0, page.coverScratched);
  }
  if (selected.burned && scene !== "Burned") {
    player.passport = null;
    player.activeAlias = null;
    player.tempAlias = scene === "Temporary" || scene === "Replacement" ? "clinic-planner" : null;
    player.needsTempAlias = !player.tempAlias;
    if (player.tempAlias) owner.chronicInfections = 2;
  }
  const book = booklet(wardrobe, { color, affiliation });
  if (scene === "Regional contacts") {
    owner.aliases.allied.assets = [
      { id: "dr-robert", city: "moscow", boxesChecked: 0, dead: false },
      { id: "field-medic", city: "rome", boxesChecked: 0, dead: false },
    ];
    owner.aliases.allied.liabilities = [{ id: "recognized-region", region: "north-america" }];
    owner.aliases.neutral.assets = [
      { id: "cobbler", city: "johannesburg", boxesChecked: 0, dead: false },
      { id: "test-pilot", city: "new-york", boxesChecked: 0, dead: false },
    ];
    owner.aliases.neutral.liabilities = [{ id: "cipher-decoded", region: "europe" }];
    owner.aliases.soviet.assets = [
      { id: "army-doctor", city: "san-francisco", boxesChecked: 0, dead: false },
      { id: "shop-owner", city: "buenos-aires", boxesChecked: 0, dead: false },
    ];
    owner.aliases.soviet.liabilities = [{ id: "tracked", region: "south-america" }];
  }
  if (scene === "Crowded" || scene === "Read only" || scene === "Inactive") {
    selected.assets = [
      { id: "auth-715", city: null, boxesChecked: 0, dead: false },
      { id: "visa-1", city: "san-francisco", boxesChecked: 0, dead: false },
      { id: "shop-owner", city: "buenos-aires", boxesChecked: 0, dead: false },
    ];
  }
  if (scene === "Visas") {
    selected.assets = [
      { id: "visa-1", city: "mexico-city", boxesChecked: 0, dead: false },
      { id: "visa-2", city: "istanbul", boxesChecked: 0, dead: false },
      { id: "visa-7", city: "johannesburg", boxesChecked: 0, dead: false },
    ];
  }
  if (scene === "Used this turn") {
    view.game!.active = player.seat;
    player.usedThisTurn = ["politician", "auth-424"];
    selected.assets = [
      { id: "tracking-device", city: null, boxesChecked: 0, dead: false },
      { id: "politician", city: "johannesburg", boxesChecked: 0, dead: false },
      { id: "auth-424", city: null, boxesChecked: 0, dead: false },
    ];
  }
  if (scene === "All entries") book.stamps = visits;
  if (scene === "Field kit" || scene === "Spent") {
    selected.assets = [
      { id: "shop-owner", city: "paris", boxesChecked: 0, dead: true },
      { id: "visa-2", city: "istanbul", boxesChecked: 0, dead: false },
      { id: "suitcase-full-of-money", city: null, boxesChecked: scene === "Spent" ? pack.assetById["suitcase-full-of-money"].maxBoxes! : 2, dead: false },
    ];
    owner.chronicInfections = 1;
  }
  return view;
}
