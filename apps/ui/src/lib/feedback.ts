import type { FeedbackEngine } from "@stefan.inc/boardgame-engine/feedback";

let engine: Promise<FeedbackEngine> | undefined;

export function startFeedback(): () => void {
  const started = import("@stefan.inc/boardgame-engine/feedback").then(
    ({ setupTabletopFeedback }) =>
      setupTabletopFeedback({
        app: "Pandemic Legacy S0",
        pinned: ["ProcrastiMate"],
        procrastimate: { projects: ["Feedback"], project: "Feedback", section: "bg-pandemic-0" },
        metadata: () => ({
          Route: window.location.pathname,
        }),
      }),
  );
  engine = started;
  return () => {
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
