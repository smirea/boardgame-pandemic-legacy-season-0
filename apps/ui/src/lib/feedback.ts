import type { FeedbackEngine } from "@stefan.inc/boardgame-engine/feedback";
import {
  buildConnectionContext,
  buildFeedbackBundle,
  buildGameContext,
  buildGameSetupLine,
  type FeedbackBundle,
  type FeedbackGameSource,
  type ReplayFeedbackMeta,
} from "#lib/feedbackState.ts";
import { entryText } from "#lib/game/history.ts";
import { prepareSceneFeedbackOverlays, teardownSceneFeedbackOverlays } from "#lib/scene/feedback3d.ts";
import type { LoadedReplay } from "#lib/session/replay.ts";
import type { GameSession, PeerFeedbackSnapshot, SessionView } from "#lib/session/session.svelte.ts";

export type { FeedbackBundle, FeedbackGameSource, ReplayFeedbackMeta };

let engine: Promise<FeedbackEngine> | undefined;
const sources: FeedbackGameSource[] = [];
let inflightCapture: Promise<FeedbackBundle> | undefined;

function activeSource(): FeedbackGameSource | null {
  return sources.at(-1) ?? null;
}

export function registerFeedbackSource(source: FeedbackGameSource): () => void {
  sources.push(source);
  return () => {
    const index = sources.lastIndexOf(source);
    if (index >= 0) sources.splice(index, 1);
  };
}

export function registerSessionFeedback(
  kind: string,
  getSession: () => GameSession | null | undefined,
  options: {
    label?: () => string | null | undefined;
    extra?: () => Record<string, unknown> | null | undefined;
  } = {},
): () => void {
  return registerFeedbackSource({
    kind,
    label: options.label,
    extra: options.extra,
    session: getSession,
    gameSession: getSession,
    save: () => getSession()?.exportSave() ?? null,
    recording: () => getSession()?.exportRecord() ?? null,
    undo: () => getSession()?.exportUndo() ?? [],
    requestMark: () => {
      const session = getSession();
      return session ? session.requestFeedbackMark() : Promise.resolve(null);
    },
  });
}

export function registerReplayFeedback(
  getReplay: () => { session: SessionView; loaded: LoadedReplay; meta: ReplayFeedbackMeta } | null | undefined,
): () => void {
  return registerFeedbackSource({
    kind: "replay",
    label: () => getReplay()?.meta.id ?? null,
    session: () => getReplay()?.session ?? null,
    replay: () => {
      const entry = getReplay();
      return entry ? { loaded: entry.loaded, meta: entry.meta } : null;
    },
  });
}

function peerSnapshotSource(snapshot: PeerFeedbackSnapshot, session: GameSession): FeedbackGameSource {
  return {
    kind: "campaign",
    session: () => session,
    gameSession: () => session,
    peerSnapshot: () => snapshot,
  };
}

/** Builds a self-contained host-side reproduction bundle for a peer-marked snapshot. */
export function buildPeerSnapshotBundle(
  snapshot: PeerFeedbackSnapshot,
  session: GameSession,
): Promise<FeedbackBundle> {
  const route =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}${window.location.hash}`
      : "/";
  return buildFeedbackBundle(peerSnapshotSource(snapshot, session), route, {
    formatEntry: (view, entry) => entryText(view, entry, true),
  });
}

function captureBundle(): Promise<FeedbackBundle> {
  if (inflightCapture) return inflightCapture;
  const route = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const created = buildFeedbackBundle(activeSource(), route, {
    formatEntry: (view, entry) => entryText(view, entry, true),
  });
  inflightCapture = created;
  queueMicrotask(() => {
    if (inflightCapture === created) inflightCapture = undefined;
  });
  return created;
}

function buildMetadata(): Record<string, string> {
  const source = activeSource();
  const setup = source ? buildGameSetupLine(source) : null;
  return {
    ...(setup ? { "Game Setup": setup } : {}),
    Route: window.location.pathname,
  };
}

export function startFeedback(): () => void {
  const started = import("@stefan.inc/boardgame-engine/feedback").then(
    ({ setupTabletopFeedback }) => {
      const fb = setupTabletopFeedback({
        app: "Pandemic Legacy S0",
        pinned: ["ProcrastiMate"],
        procrastimate: { projects: ["Feedback"], project: "Feedback", section: "bg-pandemic-0" },
        metadata: () => {
          try {
            return buildMetadata();
          } finally {
            // `metadata` runs synchronously right after `readScene()` and before `takePicture()`,
            // so temporary 3D hit-boxes are removed before screenshot capture begins.
            teardownSceneFeedbackOverlays();
          }
        },
        files: [
          { name: "save.json", data: () => captureBundle().then((bundle) => bundle.save) },
          { name: "recording.json", data: () => captureBundle().then((bundle) => bundle.recording) },
          { name: "history.json", data: () => captureBundle().then((bundle) => bundle.history) },
          { name: "undo.json", data: () => captureBundle().then((bundle) => bundle.undo) },
        ],
      });
      // `context` providers run synchronously right before `readScene()` walks the DOM.
      fb.context("Tabletop", () => prepareSceneFeedbackOverlays());
      fb.context("Connection", () => {
        const source = activeSource();
        return source ? buildConnectionContext(source) : null;
      });
      fb.context("Game", () => {
        const source = activeSource();
        return source ? buildGameContext(source) : null;
      });
      return fb;
    },
  );
  engine = started;
  return () => {
    teardownSceneFeedbackOverlays();
    if (engine === started) engine = undefined;
    void started.then((fb) => fb.destroy());
  };
}

export async function presentFeedback() {
  if (!engine) {
    throw new Error("Feedback is not started: startFeedback() runs from the root layout");
  }
  await (await engine).present();
}

/** Opens the Feedback editor on the host with a specific frozen peer-requested snapshot attached. */
export async function presentFeedbackForPeerSnapshot(
  snapshot: PeerFeedbackSnapshot,
  session: GameSession,
) {
  if (!engine) {
    throw new Error("Feedback is not started: startFeedback() runs from the root layout");
  }
  const unregister = registerFeedbackSource(peerSnapshotSource(snapshot, session));
  try {
    await (await engine).present();
  } finally {
    unregister();
  }
}

export async function countdownFeedback(seconds = 3) {
  if (!engine) {
    throw new Error("Feedback is not started: startFeedback() runs from the root layout");
  }
  await (await engine).countdown(seconds);
}
