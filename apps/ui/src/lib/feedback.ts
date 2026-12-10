import type { FeedbackEngine } from "@stefan.inc/boardgame-engine/feedback";
import { prepareSceneFeedbackOverlays, teardownSceneFeedbackOverlays } from "#lib/scene/feedback3d.ts";

let engine: Promise<FeedbackEngine> | undefined;

export function startFeedback(): () => void {
  const started = import("@stefan.inc/boardgame-engine/feedback").then(
    ({ setupTabletopFeedback }) => {
      const fb = setupTabletopFeedback({
        app: "Pandemic Legacy S0",
        pinned: ["ProcrastiMate"],
        procrastimate: { projects: ["Feedback"], project: "Feedback", section: "bg-pandemic-0" },
        metadata: () => {
          // `metadata` runs synchronously right after `readScene()` and before `takePicture()`,
          // so temporary 3D hit-boxes are removed before screenshot capture begins.
          teardownSceneFeedbackOverlays();
          return {
            Route: window.location.pathname,
          };
        },
      });
      // `context` providers run synchronously right before `readScene()` walks the DOM.
      fb.context("Tabletop", () => prepareSceneFeedbackOverlays());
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

export async function countdownFeedback(seconds = 3) {
  if (!engine) {
    throw new Error("Feedback is not started: startFeedback() runs from the root layout");
  }
  await (await engine).countdown(seconds);
}
