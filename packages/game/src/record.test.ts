import { expect, test } from "bun:test";
import { recordStep } from "@stefan.inc/boardgame-engine";
import {
  booklet,
  booklets,
  createGameSession,
  createRecording,
  createSeatedCampaign,
  parseGameRecording,
  recordingFrames,
  recordGameStep,
  replayRecording,
  toSave,
  type Command,
} from "./index";

test.each(["current", "previously upgraded"])(
  "A resumed Forecast recording with a %s wardrobe preserves the known order through the next draw",
  (wardrobe) => {
    const lobby = toSave(createSeatedCampaign(2, 3));
    if (wardrobe === "previously upgraded") {
      const old = lobby.world.campaign.wardrobe;
      Reflect.deleteProperty(old, "version");
      for (const book of booklets) Object.assign(booklet(old, book).look, { hair: 0, accessory: "none" });
    }
    const session = createGameSession({ save: lobby });
    const recording = createRecording(lobby, { startedAt: 0 });
    if (wardrobe === "previously upgraded") recording.meta.wardrobeUpgradeAt = 0;
    const player = "p2";
    let raw = lobby;
    const setup: Command[] = [
      { type: "START_GAME", player },
      ...Array.from({ length: 9 }, () => ({ type: "FLIP_OPENING_THREAT" as const, player })),
      { type: "CONFIRM_EVENTS", player },
      { type: "BEGIN_TURN", player },
      { type: "PLAY", player, play: { e: "forecast" } },
    ];
    for (const command of setup) {
      expect(session.dispatch(command).ok).toBe(true);
      const next = toSave(session);
      const game = next.world.game!;
      Object.assign(game, { peekedThreatCards: [], threatStrataSizes: [game.threatDeck.length] });
      recordStep(recording, raw, next, { command, at: 1 });
      raw = next;
    }

    const resumed = createGameSession({ save: raw });
    const record = parseGameRecording(JSON.stringify(recording));
    const order = raw.world.game!.threatDeck.slice(0, 6).reverse().map(card => card.id);
    const commands: Command[] = [
      { type: "DECIDE", player, answer: { t: "forecast", order } },
      { type: "END_ACTIONS", player },
      { type: "DRAW_PLAYER_CARDS", player },
      { type: "DRAW_THREAT", player },
    ];
    const worlds = [resumed.state.world];
    for (const command of commands) {
      const before = resumed.state.world;
      expect(resumed.dispatch(command).ok).toBe(true);
      recordGameStep(record, before, resumed.state.world, command, { at: 2 });
      worlds.push(resumed.state.world);
    }
    expect(recordingFrames(record).slice(setup.length)).toEqual(worlds);
    expect(replayRecording(record).world).toEqual(resumed.state.world);
  },
);
