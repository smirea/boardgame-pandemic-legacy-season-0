import { expect, test } from "bun:test";
import { Playback } from "./playback";
import type { Channels, Sequence } from "./sequence";

const hop = (x: number, z: number): Sequence => ({
  name: `to ${x},${z}`,
  steps: [{ move: "pawn", to: { x, z }, ms: 400, ease: "glide", arc: 0.05 }],
});

/** Runs a script of `[at ms, action]` one millisecond at a time and reports the furthest the pawn moved in any one of them. */
function run(poses: Record<string, Channels>, script: [number, (playback: Playback) => void][], until: number) {
  const playback = new Playback(poses);
  let furthest = 0;
  for (let ms = 0; ms < until; ms++) {
    for (const [at, action] of script) if (at === ms) action(playback);
    const before = { ...poses.pawn };
    playback.tick(1);
    const after = poses.pawn!;
    furthest = Math.max(furthest, Math.hypot(after.x! - before.x!, after.y! - before.y!, after.z! - before.z!));
  }
  return furthest;
}

test("a piece never jumps, however moves and undos overlap in mid-flight", () => {
  const poses = { pawn: { x: 0, y: 0, z: 0 } };
  const furthest = run(
    poses,
    [
      [0, (playback) => playback.play(hop(0.3, 0))],
      [150, (playback) => playback.play(hop(0.9, 0.2))],
      [270, (playback) => playback.play(hop(-0.2, 0.4))],
      [470, (playback) => playback.undo()],
      [670, (playback) => playback.undo()],
      [790, (playback) => playback.undo()],
    ],
    3000,
  );
  // The fastest of these moves covers about 4 mm in a millisecond. A jump is centimetres.
  expect(furthest).toBeLessThan(0.006);
  expect(poses.pawn.x).toBeCloseTo(0, 6);
  expect(poses.pawn.y).toBeCloseTo(0, 6);
  expect(poses.pawn.z).toBeCloseTo(0, 6);
});

test("undoing a move that interrupted another lets the interrupted move finish", () => {
  const poses = { pawn: { x: 0, y: 0, z: 0 } };
  run(
    poses,
    [
      [0, (playback) => playback.play(hop(0.3, 0))],
      [150, (playback) => playback.play(hop(-0.2, 0.4))],
      [300, (playback) => playback.undo()],
    ],
    2000,
  );
  expect(poses.pawn.x).toBeCloseTo(0.3, 6);
  expect(poses.pawn.y).toBeCloseTo(0, 6);
  expect(poses.pawn.z).toBeCloseTo(0, 6);
});

test("the final instant step takes effect before a sequence releases its piece", () => {
  const poses = { card: { x: 0 } };
  const playback = new Playback(poses);
  playback.play({
    name: "Deal",
    steps: [
      { move: "card", to: { x: 10 }, ms: 100 },
      { move: "card", to: { x: 0 }, ms: 0 },
    ],
  });
  playback.tick(100);
  expect(poses.card.x).toBe(0);
});

test("a new sequence holds its starting pose without momentum from a finished move", () => {
  const poses = { card: { opacity: 1 } };
  const playback = new Playback(poses);
  playback.play({ name: "Put away", steps: [{ move: "card", to: { opacity: 0 }, ms: 1 }] }, "passing");
  playback.tick(16);
  poses.card.opacity = 1;
  playback.play({
    name: "Next card",
    steps: [
      { wait: 1000, why: "Read the new card" },
      { move: "card", to: { opacity: 0 }, ms: 1 },
    ],
  }, "passing");
  playback.tick(64);
  expect(poses.card.opacity).toBe(1);
});
