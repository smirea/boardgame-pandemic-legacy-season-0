import {
  AFFILIATIONS, PASSPORT_COLORS, booklets, booklet, createMilestoneScenario, pack, viewFor,
  type Affiliation, type EntryStamp, type PassportColor, type PlayerView,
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

export const scenes = ["Field kit", "First issue", "No issue", "Prologue", "All entries", "Temporary", "Scratch", "Batch", "Used this turn", "Read only"] as const;
export type Scene = (typeof scenes)[number];

export function example(source: PlayerView, scene: Scene, color: PassportColor, affiliation: Affiliation, index: number) {
  if (scene === "Prologue") return viewFor(createMilestoneScenario("prologue-play", { playerCount: 4 }).state.world, "p1");
  const view = structuredClone(source);
  const { passports, wardrobe } = view.campaign;
  const owner = passports[color];
  const player = Object.values(view.game!.players).find((p) => p.passport === color)!;
  for (const id of AFFILIATIONS) {
    const page = owner.aliases[id];
    page.created = scene !== "No issue" && (scene !== "First issue" || id === "allied");
    const track = pack.passportTracks[`${color}-${id}`];
    if (scene === "First issue" || scene === "No issue") {
      page.assets = [];
      page.liabilities = [];
      page.specialization = null;
      page.coverScratched = 0;
      booklet(wardrobe, { color, affiliation: id }).stamps = [];
    }
    if (scene === "Temporary") {
      player.passport = null;
      player.activeAlias = null;
      player.tempAlias = "clinic-planner";
      owner.chronicInfections = 2;
      page.burned = true;
      page.coverScratched = track.indexOf("burned") + 1;
    }
    if ((scene === "Scratch" || scene === "Batch") && affiliation === id) {
      page.coverScratched = index + 1;
      page.burned = track[index] === "burned";
      player.activeAlias = page.burned ? null : affiliation;
      if (page.burned) {
        player.passport = null;
        player.needsTempAlias = true;
      }
    }
    page.revealedCoverTrack = track.slice(0, page.coverScratched);
  }
  const book = booklet(wardrobe, { color, affiliation });
  if (scene === "Used this turn") {
    view.game!.active = player.seat;
    player.activeAlias = affiliation;
    player.usedThisTurn = ["tracking-device"];
    owner.aliases[affiliation].assets = [{ id: "tracking-device", city: null, boxesChecked: 0, dead: false }];
  }
  if (scene === "All entries") book.stamps = visits;
  if (scene === "Field kit") {
    const page = owner.aliases[affiliation];
    page.assets = [
      { id: "shop-owner", city: "paris", boxesChecked: 0, dead: true },
      { id: "visa-2", city: "istanbul", boxesChecked: 0, dead: false },
      { id: "suitcase-full-of-money", city: null, boxesChecked: 2, dead: false },
    ];
    owner.chronicInfections = 1;
  }
  return view;
}
