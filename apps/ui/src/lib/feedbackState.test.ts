import {
  createMilestoneScenario,
  createRecording,
  createSeatedCampaign,
  optionsFor,
  parseGameRecording,
  recordGameStep,
  replayRecording,
  toSave,
  viewFor,
  type UndoEntry,
  type World,
} from "@repo/game";
import { describe, expect, test } from "bun:test";
import {
  buildFeedbackBundle,
  buildGameContext,
  buildGameSetupLine,
  replaySaveForFrame,
  type FeedbackGameSource,
  type FeedbackSessionLike,
} from "#lib/feedbackState.ts";
import { parseCampaignSave } from "#lib/session/backup.ts";
import { presentTransition, resumePresentation, saveCampaign } from "#lib/session/presentation.ts";
import { parseMsg, type PeerFeedbackSnapshot } from "#lib/session/protocol.ts";
import { loadReplay } from "#lib/session/replay.ts";

function fakeSessionView(
  world: World,
  overrides: Partial<FeedbackSessionLike> = {},
): FeedbackSessionLike {
  const viewer = world.table.seats[0]?.player ?? "p1";
  const view = viewFor(world, viewer, 60, 0);
  return {
    view,
    status: "connected",
    mode: "solo",
    room: null,
    roomTitle: "Operation Medusa",
    locked: false,
    player: viewer,
    playerName: "Agent 1",
    localPlayers: [viewer],
    activeLocalPlayer: viewer,
    peers: [],
    attendance: null,
    ballots: [],
    revision: "rev-1",
    moment: null,
    lastCues: [],
    cueEpoch: 1,
    ...overrides,
  };
}

function advanceSteps(engine: ReturnType<typeof createMilestoneScenario>, count: number) {
  const recording = createRecording(toSave(engine), { id: "rec-test" });
  const undoHistory: UndoEntry[] = [];
  for (let i = 0; i < count; i++) {
    const before = structuredClone(engine.state.world);
    const opts = before.table.seats
      .flatMap((seat) => optionsFor(before, seat.player, engine.state.undo.length))
      .filter((opt) => opt.command.type !== "UNDO");
    const pick = opts.find((opt) => opt.category === "decision") ?? opts[0];
    if (!pick) break;
    const res = engine.dispatch(pick.command);
    if (!res.ok) break;
    recordGameStep(recording, before, engine.state.world, pick.command);
    if (undoHistory.length < 2) {
      undoHistory.push({
        world: before,
        seat: before.game?.active ?? "seat-1",
        subject: { kind: "action", action: "drive" },
        reveals: false,
      });
    }
  }
  return { recording, undoHistory };
}

describe("feedbackState", () => {
  test("local authoritative capture exports reproducible save, full recording, untruncated game log, and undo stack", async () => {
    const engine = createMilestoneScenario("october-play", { playerCount: 4, seed: 42 });
    const { recording, undoHistory } = advanceSteps(engine, 45);
    const world = engine.state.world;
    expect(world.game!.log.length).toBeGreaterThan(60);

    const save = saveCampaign(world, null, recording);
    const session = fakeSessionView(world, { mode: "host", room: "ABCD" });
    const source: FeedbackGameSource = {
      kind: "campaign",
      session: () => session,
      save: () => save,
      recording: () => recording,
      undo: () => undoHistory,
    };

    const bundle = await buildFeedbackBundle(source, "/", {
      capturedAt: "2026-12-13T20:00:00Z",
      formatEntry: (_view, entry) => `${entry.seq}:${entry.t}`,
    });

    expect(bundle.save).not.toBeNull();
    const parsedSave = parseCampaignSave(bundle.save);
    expect(parsedSave.world.game?.log.length).toBe(world.game!.log.length);

    expect(bundle.recording).not.toBeNull();
    const parsedRec = parseGameRecording(bundle.recording);
    expect(replayRecording(parsedRec).world).toEqual(world);

    expect(bundle.undo).toHaveLength(undoHistory.length);
    expect(bundle.history).not.toBeNull();
    expect(bundle.history!.gameLog.complete).toBe(true);
    expect(bundle.history!.gameLog.disclosedOnly).toBe(false);
    expect(bundle.history!.gameLog.entries.length).toBe(world.game!.log.length);
    expect(bundle.history!.gameLog.entries.length).toBeGreaterThan(session.view!.game!.recentLog.length);
    expect(bundle.history!.gameLog.entries.some((entry) => typeof entry.text === "string" && entry.text.length > 0)).toBe(true);
    expect(bundle.history!.commandHistory?.stepCount).toBe(recording.steps.length);
    expect(bundle.history!.commandHistory?.steps[0]?.command).toEqual(recording.steps[0]!.command);
    expect(bundle.history!.viewerView).toBeUndefined();

    expect(buildGameSetupLine(source)).toContain("campaign, hosting");
    expect(buildGameContext(source)?.totalLogCount).toBe(world.game!.log.length);
  });

  test("joined peer capture never includes raw save, recording, or undo, and attaches disclosed log + host correlation", async () => {
    const engine = createMilestoneScenario("october-play", { playerCount: 3, seed: 42 });
    advanceSteps(engine, 40);
    const world = engine.state.world;
    const peerId = world.table.seats[1]!.player;
    const disclosedLog = viewFor(world, peerId, world.game!.log.length, 0).game!.recentLog;
    const peerSession = fakeSessionView(world, {
      mode: "join",
      room: "WXYZ",
      player: peerId,
      view: viewFor(world, peerId, 60, 0),
    });

    const source: FeedbackGameSource = {
      kind: "campaign",
      session: () => peerSession,
      save: () => saveCampaign(world, null),
      undo: () => [{ world, seat: world.game?.active ?? "seat-1", subject: { kind: "action", action: "drive" }, reveals: false }],
      requestMark: async () => ({
        id: "mark-1",
        snapshotId: "snap-1",
        hostRevision: "host-rev-9",
        peerRevision: "rev-1",
        at: 1_700_000_000_500,
        log: disclosedLog,
      }),
    };

    const bundle = await buildFeedbackBundle(source, "/?room=WXYZ", {
      capturedAt: "2026-12-13T20:00:00Z",
    });

    expect(bundle.save).toBeNull();
    expect(bundle.recording).toBeNull();
    expect(bundle.undo).toBeNull();
    expect(bundle.history).not.toBeNull();
    expect(bundle.history!.gameLog.complete).toBe(true);
    expect(bundle.history!.gameLog.disclosedOnly).toBe(true);
    expect(bundle.history!.gameLog.entries.length).toBe(disclosedLog.length);
    expect(bundle.history!.commandHistory).toBeNull();
    expect(bundle.history!.hostSnapshot).toEqual({
      id: "snap-1",
      hostRevision: "host-rev-9",
      peerRevision: "rev-1",
      at: 1_700_000_000_500,
      availableOnHost: true,
    });
    expect(bundle.history!.viewerView?.viewerSeat).toBe("seat-2");
  });

  test("disconnected joined peer gracefully falls back to local recentLog and reports host snapshot unavailable", async () => {
    const engine = createMilestoneScenario("january-play", { playerCount: 2, seed: 7 });
    const world = engine.state.world;
    const peerId = world.table.seats[1]!.player;
    const peerSession = fakeSessionView(world, {
      mode: "join",
      status: "reconnecting",
      room: "WXYZ",
      player: peerId,
      view: viewFor(world, peerId, 60, 0),
    });

    const bundle = await buildFeedbackBundle(
      {
        kind: "campaign",
        session: () => peerSession,
        requestMark: async () => null,
      },
      "/?room=WXYZ",
    );

    expect(bundle.save).toBeNull();
    expect(bundle.recording).toBeNull();
    expect(bundle.undo).toBeNull();
    expect(bundle.history!.gameLog.complete).toBe(false);
    expect(bundle.history!.gameLog.disclosedOnly).toBe(true);
    expect(bundle.history!.hostSnapshot).toEqual({
      availableOnHost: false,
      reason: "Not connected to host (reconnecting)",
    });
  });

  test("host-side peer snapshot attachment reproduces the frozen snapshot even after live state advances", async () => {
    const engine = createMilestoneScenario("january-play", { playerCount: 2, seed: 42 });
    const { recording, undoHistory } = advanceSteps(engine, 5);
    const frozenWorld = structuredClone(engine.state.world);
    const frozenSave = saveCampaign(frozenWorld, null, recording);
    const frozenSnapshot: PeerFeedbackSnapshot = {
      id: "snap-peer-42",
      at: 1_700_000_010_000,
      requestedBy: { id: "p2", name: "Guest", seat: "seat-2" },
      revision: "rev-frozen",
      peerRevision: "rev-frozen",
      save: frozenSave,
      recording,
      undo: undoHistory,
    };

    // Advance the live engine further after the snapshot was frozen.
    advanceSteps(engine, 6);
    expect(engine.state.world.game!.log.length).toBeGreaterThan(frozenWorld.game!.log.length);

    const liveSession = fakeSessionView(engine.state.world, { mode: "host", room: "ABCD" });
    const bundle = await buildFeedbackBundle(
      {
        kind: "campaign",
        session: () => liveSession,
        peerSnapshot: () => frozenSnapshot,
      },
      "/",
    );

    expect(bundle.save).toEqual(frozenSave);
    expect(bundle.recording).toEqual(recording);
    expect(bundle.undo).toEqual(undoHistory);
    expect(bundle.history!.gameLog.entries.length).toBe(frozenWorld.game!.log.length);
    expect(bundle.history!.peerSnapshot).toEqual({
      id: "snap-peer-42",
      at: 1_700_000_010_000,
      requestedBy: { id: "p2", name: "Guest", seat: "seat-2" },
      hostRevision: "rev-frozen",
      peerRevision: "rev-frozen",
    });
  });

  test("replaySaveForFrame reconstructs exact presentation moments and Replay capture attaches full recording", async () => {
    const engine = createSeatedCampaign(2, 42);
    const before = structuredClone(engine.state.world);
    const recording = createRecording(toSave(before), { id: "prologue-rec" });
    const res = engine.dispatch({ type: "START_GAME", player: before.table.seats[0]!.player });
    expect(res.ok).toBe(true);
    recordGameStep(recording, before, engine.state.world, {
      type: "START_GAME",
      player: before.table.seats[0]!.player,
    });

    const loaded = loadReplay(recording);
    const momentFrameIndex = loaded.frames.findIndex((frame) => frame.moment !== null);
    expect(momentFrameIndex).toBeGreaterThan(0);
    const momentFrame = loaded.frames[momentFrameIndex]!;

    const reconstructed = replaySaveForFrame(loaded, momentFrameIndex);
    const parsed = parseCampaignSave(reconstructed);
    const resumed = resumePresentation(parsed);
    expect(resumed).not.toBeNull();
    expect(resumed!.moments[resumed!.index]).toEqual(momentFrame.moment!);

    // Verify normal non-moment frames also produce valid CampaignSave.
    const finalIndex = loaded.frames.length - 1;
    const finalSave = parseCampaignSave(replaySaveForFrame(loaded, finalIndex));
    expect(finalSave.presentation).toBeUndefined();
    expect(finalSave.world).toEqual(loaded.frames[finalIndex]!.world);

    // Verify full Replay bundle includes both reconstructed frame save and complete recording.
    const replaySession = fakeSessionView(momentFrame.world, {
      moment: momentFrame.moment,
    });
    const bundle = await buildFeedbackBundle(
      {
        kind: "replay",
        label: () => loaded.record.id,
        session: () => replaySession,
        replay: () => ({
          loaded,
          meta: {
            id: loaded.record.id,
            frame: momentFrameIndex,
            total: loaded.frames.length - 1,
            step: momentFrame.step,
            playing: false,
            speed: 1,
            markersCount: loaded.markers.length,
          },
        }),
      },
      "/",
    );

    expect(bundle.save).toEqual(reconstructed);
    expect(bundle.recording).toEqual(loaded.record);
    expect(bundle.undo).toBeNull();
    expect(bundle.history!.replay?.frame).toBe(momentFrameIndex);
    expect(bundle.history!.commandHistory?.currentStep).toBe(momentFrame.step);
  });

  test("idle or empty source emits no files", async () => {
    const bundle = await buildFeedbackBundle(null, "/");
    expect(bundle).toEqual({ save: null, recording: null, history: null, undo: null });

    const empty = await buildFeedbackBundle(
      { kind: "debug-renderer", session: () => null, world: () => null },
      "/debug/renderer",
    );
    expect(empty).toEqual({ save: null, recording: null, history: null, undo: null });
  });

  test("protocol accepts spoiler-safe feedback-mark/feedback-marked and rejects raw state queries", () => {
    expect(parseMsg({ t: "feedback-mark", id: "abc", revision: "rev-1" })).toEqual({
      t: "feedback-mark",
      id: "abc",
      revision: "rev-1",
    });
    expect(
      parseMsg({
        t: "feedback-marked",
        id: "abc",
        snapshotId: "snap-1",
        revision: "rev-2",
        at: 12345,
        log: [],
      }),
    ).toEqual({
      t: "feedback-marked",
      id: "abc",
      snapshotId: "snap-1",
      revision: "rev-2",
      at: 12345,
      log: [],
    });
    expect(() => parseMsg({ t: "feedback-mark", id: "", revision: "rev-1" })).toThrow();
    expect(() => parseMsg({ t: "feedback-ask" })).toThrow();
    expect(() => parseMsg({ t: "feedback-state", save: null, undo: [] })).toThrow();
  });

  test("presentation helper matches replay reconstruction sanity check", () => {
    const engine = createSeatedCampaign(2, 9);
    const before = structuredClone(engine.state.world);
    const res = engine.dispatch({ type: "START_GAME", player: before.table.seats[0]!.player });
    expect(res.ok).toBe(true);
    expect(presentTransition(before, engine.state.world)).not.toBeNull();
  });
});
