import { expect, test } from "bun:test";
import {
  appearanceFor,
  booklet,
  booklets,
  createGameSession,
  createMilestoneScenario,
  enterCity,
  pack,
  parseSave,
  starterGear,
  toSave,
  unlockedGear,
  unseenGear,
  viewFor,
  wornBy,
  type Command,
  type Gear,
  type World,
} from "./index";

function january(): World {
  return toSave(createMilestoneScenario("january-play", { playerCount: 2 })).world;
}
const black = { color: "black", affiliation: "allied" } as const;
const green = { color: "green", affiliation: "allied" } as const;

test("Arrivals stamp only the traveler's current booklet once per city, even when moved by someone else", () => {
  const world = january();
  const w = world.campaign.wardrobe;
  const passenger = world.game!.players["seat-1"];
  enterCity(world, "seat-1", "atlanta", { by: "airlift" });
  enterCity(world, "seat-1", "washington", { by: "drive" });
  enterCity(world, "seat-1", "atlanta", { by: "drive" });
  passenger.activeAlias = "neutral";
  world.campaign.passports.black.aliases.neutral.created = true;
  enterCity(world, "seat-1", "toronto", { by: "coordinator" });
  passenger.passport = null;
  passenger.activeAlias = null;
  enterCity(world, "seat-1", "new-york", { by: "drive" });
  expect(booklet(w, black).stamps.map((s) => s.city)).toEqual(["atlanta", "washington"]);
  expect(booklet(w, { ...black, affiliation: "neutral" }).stamps.map((s) => s.city)).toEqual([
    "toronto",
  ]);
  expect(booklet(w, green).stamps).toEqual([]);
});

test("All twelve booklets can each earn six distinct pieces and a fitted garment without sharing progress", () => {
  const world = january();
  const w = world.campaign.wardrobe;
  const traveler = world.game!.players["seat-1"];
  for (const book of booklets) {
    world.campaign.passports[book.color].aliases[book.affiliation].created = true;
    traveler.passport = book.color;
    traveler.activeAlias = book.affiliation;
    const before = unlockedGear(w);
    for (const city of pack.cities) enterCity(world, "seat-1", city.id, { by: "drive" });
    const grants = unlockedGear(w).filter((g) => !before.includes(g));
    expect(grants.filter((g) => g.slot === "wardrobe")).toHaveLength(1);
    expect(grants.filter((g) => g.slot !== "wardrobe")).toHaveLength(6);
  }
  expect(new Set(unseenGear(w, "p1")).size).toBe(84);
});

function fit(player: string, item: Gear): Command {
  return {
    type: "FIT",
    player,
    ...(player === "p1" ? black : green),
    slot: item.slot,
    value: item.id,
  };
}

test("Only the seated wearer can swap a fitted item and both frames compete for the same copy", () => {
  const session = createGameSession({ world: january() });
  const coat = starterGear.find((g) => g.design === "flight")!;
  const beard = starterGear.find((g) => g.slot === "facialHair")!;
  expect(session.dispatch(fit("p2", beard)).ok).toBe(false);
  expect(session.dispatch({ ...fit("p1", coat), player: "observer" }).ok).toBe(false);
  expect(session.dispatch({ ...fit("p1", coat), player: "p2" }).ok).toBe(false);
  expect(session.dispatch(fit("p1", coat)).ok).toBe(true);
  expect(session.dispatch(fit("p2", coat)).ok).toBe(false);
  expect(
    session.dispatch(
      fit(
        "p1",
        starterGear.find((g) => g.design === "trench")!,
      ),
    ).ok,
  ).toBe(true);
  expect(session.dispatch(fit("p2", coat)).ok).toBe(true);
  const save = toSave(session);
  expect(wornBy(parseSave(save).world.campaign.wardrobe, coat)).toEqual(green);
  booklet(save.world.campaign.wardrobe, black).look.wardrobe = coat.id;
  expect(() => parseSave(save)).toThrow();
});

test("A travel grant is shared, seen per viewer, and revoked by undo without rolling back unrelated fittings", () => {
  const world = january();
  for (const c of pack.cities) {
    if (c.region === "north-america" && c.id !== "atlanta")
      enterCity(world, "seat-2", c.id, { by: "drive" });
  }
  const session = createGameSession({ world });
  const wardrobe = () => session.state.world.campaign.wardrobe;
  expect(
    session.dispatch({ type: "ACTION", player: "p2", action: { a: "drive", to: "atlanta" } }).ok,
  ).toBe(true);
  const [id] = unseenGear(wardrobe(), "p1");
  const hat = unlockedGear(wardrobe()).find((g) => g.id === id)!;
  expect(session.dispatch(fit("p1", hat)).ok).toBe(true);
  expect(session.dispatch({ type: "SEEN_GEAR", player: "p1", items: [hat.id] }).ok).toBe(true);
  const restored = parseSave(toSave(session)).world.campaign.wardrobe;
  expect(unseenGear(restored, "p1")).toEqual([]);
  expect(unseenGear(restored, "p2")).toEqual([hat.id]);
  expect(viewFor(session.state.world, "p2").campaign.wardrobe.seen).toEqual([]);
  const coat = starterGear.find((g) => g.design === "flight")!;
  expect(session.dispatch(fit("p1", coat)).ok).toBe(true);
  expect(session.dispatch({ type: "UNDO", player: "p2" }).ok).toBe(true);
  expect(appearanceFor(wardrobe(), black).wardrobe).toBe(coat.id);
  expect(appearanceFor(wardrobe(), black).hat).toBe("none");
  expect(session.dispatch(fit("p1", hat)).ok).toBe(false);
});

test("An operative signs only their own passport and the signed face stays fixed across aliases", () => {
  const session = createMilestoneScenario("january-forge", { playerCount: 2 });
  const sign = {
    type: "SIGN_PASSPORT",
    player: "p1",
    ...black,
    occupation: "clinic-planner",
    name: "Taylor",
  } as const;
  const face = { type: "FIT", player: "p1", ...black, slot: "baseId", value: "otto" } as const;
  expect(session.dispatch({ ...sign, player: "p2" }).ok).toBe(false);
  expect(session.dispatch(face).ok).toBe(true);
  expect(session.dispatch(sign).ok).toBe(true);
  const resumed = createGameSession({ save: toSave(session) });
  expect(resumed.dispatch({ ...face, value: "ken" }).ok).toBe(false);
  expect(resumed.dispatch({ ...sign, player: "p2", ...green }).ok).toBe(false);
  expect(
    resumed.dispatch({ ...sign, player: "p2", ...green, occupation: "hospital-administrator" }).ok,
  ).toBe(true);
  const c = resumed.state.world.campaign;
  expect(c.passports.black.aliases.allied.name).toBe("Taylor");
  expect(appearanceFor(c.wardrobe, { ...black, affiliation: "neutral" }).baseId).toBe("otto");
});

test("A returning player can try gear before choosing their permanent face on an upgraded passport", () => {
  const save = toSave(createMilestoneScenario("january-play", { playerCount: 2 }));
  Reflect.deleteProperty(save.world.campaign, "wardrobe");
  const session = createGameSession({ save });
  const face = { type: "FIT", player: "p1", ...black, slot: "baseId", value: "otto" } as const;
  expect(session.dispatch(fit("p1", starterGear.find((g) => g.design === "flight")!)).ok).toBe(true);
  expect(session.dispatch(face).ok).toBe(true);
  expect(session.dispatch({ ...face, value: "ken" }).ok).toBe(false);
});

test("An operative first chosen in a later forge can change faces until signing", () => {
  const session = createMilestoneScenario("april-passport2", { playerCount: 2 });
  const book = { player: "p1", color: "black", affiliation: "neutral" } as const;
  const face = { type: "FIT", ...book, slot: "baseId", value: "otto" } as const;
  expect(session.dispatch({ ...face, slot: "hair", value: "1" }).ok).toBe(true);
  expect(session.dispatch(face).ok).toBe(true);
  expect(session.dispatch({ ...face, value: "ken" }).ok).toBe(true);
  expect(
    session.dispatch({ type: "SIGN_PASSPORT", ...book, name: "Nico", occupation: "cargo-pilot" }).ok,
  ).toBe(true);
  expect(session.dispatch({ ...face, affiliation: "allied" }).ok).toBe(false);
  expect(appearanceFor(session.state.world.campaign.wardrobe, black).baseId).toBe("ken");
});

test("A garment stays with its booklet across alias and player changes until its new wearer returns it", () => {
  const session = createGameSession({ world: january() });
  const jacket = starterGear.find((g) => g.design === "flight")!;
  expect(session.dispatch(fit("p1", jacket)).ok).toBe(true);
  const save = toSave(session);
  const world = save.world;
  world.campaign.passports.black.aliases.neutral.created = true;
  world.game!.players["seat-1"].activeAlias = "neutral";
  world.table.seats.find((s) => s.seat === "seat-1")!.player = "new-owner";
  const resumed = createGameSession({ save });
  const take = {
    type: "FIT",
    player: "new-owner",
    ...black,
    slot: jacket.slot,
    value: jacket.id,
  } as const;
  expect(resumed.dispatch({ ...take, affiliation: "neutral" }).ok).toBe(false);
  expect(resumed.dispatch({ ...take, player: "p1", value: "none" }).ok).toBe(false);
  expect(resumed.dispatch({ ...take, value: "none" }).ok).toBe(true);
  expect(resumed.dispatch({ ...take, affiliation: "neutral" }).ok).toBe(true);
  expect(wornBy(resumed.state.world.campaign.wardrobe, jacket)).toEqual({
    ...black,
    affiliation: "neutral",
  });
});
