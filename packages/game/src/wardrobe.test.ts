import { expect, test } from "bun:test";
import {
  appearanceFor,
  applyFitting,
  availableGear,
  bareLook,
  booklet,
  booklets,
  createGameSession,
  createRecording,
  createMilestoneScenario,
  createWardrobe,
  doubleAgentProgress,
  earned,
  enterCity,
  fittedLook,
  gearById,
  pack,
  PASSPORT_COLORS,
  parseSave,
  recordGameStep,
  recordingFrames,
  replayRecording,
  starterGear,
  toSave,
  topDecision,
  travelAwards,
  unlockedBy,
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

test("Only the person covering a seat loses New when they inspect or wear gear", () => {
  const world = january();
  for (const city of pack.cities) enterCity(world, "seat-2", city.id, { by: "airlift" });
  const session = createGameSession({ world });
  const viewer = "cover";
  const coat = travelAwards.find(a => a.color === "green" && a.affiliation === "allied" && a.region === "world")!.item;
  const other = unseenGear(world.campaign.wardrobe, viewer).find(id => id !== coat.id)!;
  expect(session.dispatch({ type: "SEEN_GEAR", player: "p1", viewer, items: [other] }).ok).toBe(true);
  expect(session.dispatch({ type: "FIT", player: "p1", viewer, ...black, slot: coat.slot, value: coat.id }).ok).toBe(true);
  const seen = (person: string) => viewFor(session.state.world, "p1", 30, 0, person).campaign.wardrobe.seen;
  expect(seen("p1")).toEqual([]);
  expect(new Set(seen(viewer)[0]?.items)).toEqual(new Set([other, coat.id]));
});

test("Undo keeps a wear receipt when the unlocked outfit returns to another passport", () => {
  const world = january();
  for (const city of pack.cities) {
    enterCity(world, "seat-1", city.id, { by: "airlift" });
    if (city.id !== "atlanta") enterCity(world, "seat-2", city.id, { by: "airlift" });
  }
  enterCity(world, "seat-2", "washington", { by: "airlift" });
  const outfit = (color: string) => travelAwards.find(a => a.color === color && a.affiliation === "allied" && a.region === "world")!.item;
  const prior = outfit("black");
  const session = createGameSession({ world });
  expect(session.dispatch(fit("p2", prior)).ok).toBe(true);
  expect(session.dispatch({ type: "ACTION", player: "p2", action: { a: "drive", to: "atlanta" } }).ok).toBe(true);
  expect(session.dispatch(fit("p2", outfit("green"))).ok).toBe(true);
  expect(session.dispatch({ type: "FIT", player: "p1", viewer: "cover", ...black, slot: prior.slot, value: prior.id }).ok).toBe(true);
  expect(session.dispatch({ type: "UNDO", player: "p2" }).ok).toBe(true);
  const wardrobe = session.state.world.campaign.wardrobe;
  expect(wornBy(wardrobe, prior)).toEqual(green);
  expect(unseenGear(wardrobe, "p1")).toContain(prior.id);
  expect(unseenGear(wardrobe, "cover")).not.toContain(prior.id);
});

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

test("At a four-player table each of the twelve booklets unlocks only its own six pieces and outfit", () => {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 4 })).world;
  const w = world.campaign.wardrobe;
  for (const book of booklets) {
    world.campaign.passports[book.color].aliases[book.affiliation].created = true;
    const { seat } = world.campaign.seating.find((s) => s.passport === book.color)!;
    world.game!.players[seat].activeAlias = book.affiliation;
    const before = unlockedGear(w);
    for (const city of pack.cities) enterCity(world, seat, city.id, { by: "drive" });
    const grants = unlockedGear(w).filter((g) => !before.includes(g));
    expect(grants.filter((g) => g.slot === "wardrobe")).toHaveLength(1);
    expect(grants.filter((g) => g.slot !== "wardrobe")).toHaveLength(6);
  }
  expect(new Set(unseenGear(w, "p1")).size).toBe(84);
});

test("Two operatives completing Allied Asia release the other editions without stamping other booklets", () => {
  const world = january();
  const w = world.campaign.wardrobe;
  const asia = travelAwards.filter((a) => a.region === "asia" && a.affiliation === "allied");
  for (const city of asia[0]!.cities) enterCity(world, "seat-1", city, { by: "drive" });
  expect(unseenGear(w, "p1")).toEqual([asia.find((a) => a.color === "black")!.item.id]);
  for (const city of asia[0]!.cities) enterCity(world, "seat-2", city, { by: "drive" });
  const editions = new Set(asia.map((a) => a.item.id));
  expect(new Set(unseenGear(w, "p1"))).toEqual(editions);
  expect(earned(w, { color: "white", affiliation: "allied", region: "asia" })).toBe(false);
  expect(booklet(w, { color: "pink", affiliation: "allied" }).stamps).toEqual([]);

  const legacy = toSave(world);
  Reflect.deleteProperty(legacy.world.campaign.wardrobe, "sharedSections");
  const resumed = parseSave(legacy);
  resumed.world.campaign.seating[0]!.passport = "white";
  expect(new Set(unseenGear(parseSave(resumed).world.campaign.wardrobe, "p1"))).toEqual(editions);
  booklet(resumed.world.campaign.wardrobe, black).stamps.pop();
  expect(() => parseSave(resumed)).toThrow();
});

test("One booklet can earn Double Agent for three players and undoing its last stamp relocks it", () => {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 3 })).world;
  const seat = world.game!.active;
  for (const city of pack.cities) {
    if (city.id !== "atlanta") enterCity(world, seat, city.id, { by: "airlift" });
  }
  enterCity(world, seat, "washington", { by: "airlift" });
  const session = createGameSession({ world });
  const player = world.table.seats.find(s => s.seat === seat)!.player;
  const progress = () => doubleAgentProgress(viewFor(session.state.world, "p1", 30, 0).campaign);
  expect(progress()).toEqual({ completed: 5, required: 6, unlocked: false });
  expect(session.dispatch({ type: "ACTION", player, action: { a: "drive", to: "atlanta" } }).ok).toBe(true);
  expect(doubleAgentProgress(parseSave(toSave(session)).world.campaign)).toEqual({
    completed: 6, required: 6, unlocked: true,
  });
  expect(session.dispatch({ type: "UNDO", player }).ok).toBe(true);
  expect(progress().unlocked).toBe(false);
});

test("Double Agent counts each complete booklet region once and ignores pooled stamps and shared grants", () => {
  const world = january();
  const asia = pack.cities.filter(city => city.region === "asia");
  const progress = () => doubleAgentProgress(world.campaign);
  for (const [i, city] of asia.entries()) enterCity(world, i % 2 ? "seat-1" : "seat-2", city.id, { by: "drive" });
  expect(progress().completed).toBe(0);
  for (const seat of world.game!.seats) {
    for (const city of asia) enterCity(world, seat, city.id, { by: "drive" });
  }
  expect(progress()).toEqual({ completed: 2, required: 4, unlocked: false });
});

test("At three seats the last traveler's 48th stamp releases all Allied outfits and undo withdraws the extra copy", () => {
  const world = toSave(createMilestoneScenario("january-play", { playerCount: 3 })).world;
  for (const seat of world.game!.seats) {
    for (const city of pack.cities) {
      if (city.id !== "atlanta" || seat !== world.game!.active)
        enterCity(world, seat, city.id, { by: "airlift" });
    }
    enterCity(world, seat, "washington", { by: "airlift" });
  }
  const session = createGameSession({ world });
  const wardrobe = () => session.state.world.campaign.wardrobe;
  const allied = travelAwards.filter((a) => a.affiliation === "allied");
  const extra = allied.find((a) => a.color === "white" && a.region === "world")!.item;
  const player = world.table.seats.find((s) => s.seat === world.game!.active)!.player;
  expect(session.dispatch(fit("p1", extra)).ok).toBe(false);
  expect(session.dispatch({ type: "ACTION", player, action: { a: "drive", to: "atlanta" } }).ok).toBe(true);
  expect(new Set(unseenGear(wardrobe(), "p1"))).toEqual(new Set(allied.map((a) => a.item.id)));
  expect(session.dispatch(fit("p1", extra)).ok).toBe(true);
  expect(session.dispatch({ type: "SEEN_GEAR", player: "p1", items: [extra.id] }).ok).toBe(true);
  expect(unseenGear(parseSave(toSave(session)).world.campaign.wardrobe, "p1")).not.toContain(extra.id);
  expect(unseenGear(wardrobe(), "p2")).toContain(extra.id);
  expect(session.dispatch({ type: "UNDO", player }).ok).toBe(true);
  expect(wornBy(wardrobe(), extra)).toBeUndefined();
  expect(session.dispatch(fit("p1", extra)).ok).toBe(false);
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

test("A resumed recording keeps each new pin when the old wardrobe allowed only one", () => {
  const save = toSave(january());
  const wardrobe = save.world.campaign.wardrobe;
  Reflect.deleteProperty(wardrobe, "version");
  for (const book of booklets) {
    Object.assign(booklet(wardrobe, book).look, { hair: 0, accessory: "none" });
  }
  const session = createGameSession({ save });
  const record = createRecording(save, { startedAt: 0 });
  const pins = ["accessory-rose-0", "accessory-plane-0"];
  for (const id of pins) {
    const before = toSave(session).world;
    const command = fit("p1", gearById(id));
    expect(session.dispatch(command).ok).toBe(true);
    recordGameStep(record, before, session.state.world, command, { at: 1 });
  }
  const frames = recordingFrames(record);
  expect(frames.map((frame) => appearanceFor(frame.campaign.wardrobe, black).accessory))
    .toEqual([[], [pins[0]], pins]);
  expect(appearanceFor(replayRecording(record).world.campaign.wardrobe, black).accessory).toEqual(pins);
});

test("Returning one pin after a reload leaves the other pins reserved for their wearer", () => {
  const session = createGameSession({ world: january() });
  const first = gearById("accessory-rose-0");
  const second = gearById("accessory-plane-0");
  for (const pin of [first, second]) expect(session.dispatch(fit("p1", pin)).ok).toBe(true);
  const resumed = createGameSession({ save: toSave(session) });
  expect(resumed.dispatch(fit("p2", first)).ok).toBe(false);
  expect(resumed.dispatch({
    type: "FIT", player: "p1", ...black, slot: "accessory", value: first.id, remove: true,
  }).ok).toBe(true);
  expect(resumed.dispatch(fit("p2", first)).ok).toBe(true);
  expect(resumed.dispatch(fit("p2", second)).ok).toBe(false);
  expect(appearanceFor(resumed.state.world.campaign.wardrobe, black).accessory).toEqual([second.id]);
});

test("Changing the operative returns incompatible gear while keeping the rest of the disguise", () => {
  const session = createMilestoneScenario("january-forge", { playerCount: 2 });
  for (const id of ["hair-crew-0", "hat-fedora-0", "facialHair-pencil-0", "mouth-gum-0"]) {
    expect(session.dispatch(fit("p1", gearById(id))).ok).toBe(true);
  }
  expect(session.dispatch({
    type: "FIT", player: "p1", ...black, slot: "baseId", value: "simone",
  }).ok).toBe(true);
  const w = parseSave(toSave(session)).world.campaign.wardrobe;
  expect(booklet(w, black).look).toEqual({ ...bareLook("simone"), mouth: "mouth-gum-0" });
  expect(wornBy(w, gearById("hat-fedora-0"))).toBeUndefined();
  expect(availableGear(w, black)).not.toContain(gearById("hat-fedora-0"));
  expect(availableGear(w, green)).not.toContain(gearById("mouth-gum-0"));
});

test("A preview can borrow gear but cannot put it on an incompatible operative", () => {
  const w = createWardrobe();
  for (const [book, ids] of [
    [black, ["hair-twist-0", "hat-beret-0", "earrings-hoop-0"]],
    [green, ["hair-crew-0", "hat-fedora-0", "facialHair-pencil-0"]],
  ] as const) {
    const before = appearanceFor(w, book);
    for (const value of ids) {
      const change = { ...book, slot: gearById(value).slot, value };
      expect(() => fittedLook(before, change)).toThrow();
      expect(() => applyFitting(w, change, "preview")).toThrow();
    }
    expect(appearanceFor(w, book)).toEqual(before);
  }
  applyFitting(w, { ...black, slot: "hat", value: "hat-mariner-1" }, "preview");
  expect(appearanceFor(w, black).hat).toBe("hat-mariner-1");
});

test("Changing the preview model refits every booklet and preserves shared accessories", () => {
  const w = createWardrobe();
  const books = booklets.filter((b) => b.color === black.color);
  for (const book of books) {
    for (const value of ["hair-crew-0", "hat-fedora-0", "facialHair-pencil-0", "accessory-rose-0"])
      applyFitting(w, { ...book, slot: gearById(value).slot, value }, "preview");
  }
  applyFitting(w, { ...black, slot: "baseId", value: "helen" }, "preview");
  for (const book of books)
    expect(booklet(w, book).look).toEqual({ ...bareLook("helen"), accessory: ["accessory-rose-0"] });
});

test("A spare passport filling its own section later keeps the original group and date on the award", () => {
  const world = january();
  const award = travelAwards.find((a) => a.affiliation === "allied" && a.color === "pink" && a.region === "europe")!;
  for (const seat of ["seat-1", "seat-2"] as const) {
    for (const city of award.cities) enterCity(world, seat, city, { by: "drive" });
  }
  world.campaign.month = 4;
  world.game!.players["seat-1"].passport = "pink";
  for (const city of award.cities) enterCity(world, "seat-1", city, { by: "drive" });
  const w = parseSave(toSave(world)).world.campaign.wardrobe;
  expect(earned(w, award)).toBe(true);
  expect(unlockedBy(w, award)).toEqual({ books: [black, green], date: { month: 1, attempt: 1 } });
});

test("An old receipt follows its passport and region when the original pin is retired", () => {
  const save = toSave(january());
  const w = save.world.campaign.wardrobe;
  for (const city of pack.cities) {
    if (city.region === "south-america") enterCity(save.world, "seat-1", city.id, { by: "drive" });
  }
  Reflect.deleteProperty(w, "version");
  for (const book of booklets) {
    Reflect.set(booklet(w, book), "look", {
      hair: 0, hat: "none", wardrobe: "none", eyewear: "none", facialHair: "none", accessory: "none",
    });
  }
  Reflect.set(booklet(w, black).look, "accessory", "accessory-compass-1");
  w.seen.push({ viewer: "p1", items: ["accessory-compass-1"] });
  const restored = parseSave(save).world.campaign.wardrobe;
  expect(booklet(restored, black).look.accessory).toEqual([]);
  expect(unseenGear(restored, "p1")).toEqual([]);
  expect(unseenGear(restored, "p2")).toEqual(["mouth-cigar-0"]);
});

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

test("A seated player can take a spare's starting portrait without taking another player's face", () => {
  const session = createMilestoneScenario("january-forge", { playerCount: 2 });
  const { black: mine, green: theirs, pink: spare } = session.state.world.campaign.wardrobe.operatives;
  const choose = { type: "FIT", player: "p1", ...black, slot: "baseId" } as const;
  expect(session.dispatch({ ...choose, value: theirs.person }).ok).toBe(false);
  expect(session.dispatch({ ...choose, value: spare.person }).ok).toBe(true);
  const resumed = createGameSession({ save: toSave(session) });
  const { wardrobe } = resumed.state.world.campaign;
  expect(appearanceFor(wardrobe, black).baseId).toBe(spare.person);
  expect(appearanceFor(wardrobe, { color: "pink", affiliation: "soviet" }).baseId).toBe(mine.person);
  expect(appearanceFor(wardrobe, green).baseId).toBe(theirs.person);
});

test("The last seated signature files all four passports and leaves each spare a default page with an unchosen portrait", () => {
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
  expect(session.dispatch({ ...sign, color: "pink", name: "Rae", occupation: "research-assistant" }).ok).toBe(false);
  expect(session.dispatch(face).ok).toBe(true);
  expect(session.dispatch(sign).ok).toBe(true);
  const resumed = createGameSession({ save: toSave(session) });
  expect(resumed.dispatch({ ...face, value: "ken" }).ok).toBe(false);
  expect(resumed.dispatch({ ...sign, player: "p2", ...green }).ok).toBe(false);
  expect(resumed.state.world.campaign.passports.black.aliases.allied.created).toBe(false);
  expect(
    resumed.dispatch({ ...sign, player: "p2", ...green, occupation: "hospital-administrator" }).ok,
  ).toBe(true);
  const c = resumed.state.world.campaign;
  expect(topDecision(resumed.state.world)?.t).not.toBe("create-aliases");
  expect(c.passports.black.aliases.allied.name).toBe("Taylor");
  const pages = PASSPORT_COLORS.map(color => c.passports[color].aliases.allied);
  expect(pages.every(page => page.created && page.name)).toBe(true);
  expect(new Set(pages.map(page => page.occupation)).size).toBe(4);
  expect(c.wardrobe.operatives.pink.fixed).toBe(false);
  expect(c.wardrobe.operatives.white.fixed).toBe(false);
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

test("A late outfit change or seat claim cannot alter a completed campaign", () => {
  const session = createGameSession({ world: toSave(createMilestoneScenario("finished-cia", { playerCount: 2 })).world });
  expect(session.dispatch({ type: "FIT", player: "p1", ...black, slot: "baseId", value: "otto" }).ok).toBe(false);
  expect(session.dispatch({ type: "TAKE_SEAT", player: "new-owner", seat: "seat-1", name: "Jo" }).ok).toBe(false);
});

test("The lobby keeps shared travel receipts and their original award date when upgrading an older campaign", () => {
  const saved = toSave(january());
  const { campaign } = saved.world;
  const reward = travelAwards.find(a => a.region === "asia" && a.affiliation === "allied" && a.color === "white")!;
  for (const city of reward.cities) {
    enterCity(saved.world, "seat-1", city, { by: "drive" });
    enterCity(saved.world, "seat-2", city, { by: "drive" });
  }
  const released = unlockedBy(campaign.wardrobe, reward)!;
  campaign.wardrobe.seen.push({ viewer: "p1", items: [reward.item.id] });
  Reflect.deleteProperty(campaign.wardrobe, "sharedSections");
  campaign.month++;
  saved.world.game = null;
  saved.world.stack = [{ t: "lobby" }];

  const { wardrobe } = parseSave(saved).world.campaign;
  expect(unlockedBy(wardrobe, reward)).toEqual(released);
  expect(unseenGear(wardrobe, "p1")).not.toContain(reward.item.id);
  expect(unseenGear(wardrobe, "p2")).toContain(reward.item.id);
});
