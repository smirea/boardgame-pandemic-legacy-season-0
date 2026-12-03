export function startFeedback(): () => void {
  const started = import("@stefan.inc/boardgame-engine/feedback").then(({ setupTabletopFeedback }) =>
    setupTabletopFeedback({
      app: "Pandemic Legacy S0",
      pinned: ["ProcrastiMate"],
      procrastimate: { projects: ["Feedback"], project: "Feedback", section: "bg-pandemic-0" },
    }),
  );
  return () => void started.then((engine) => engine.destroy());
}
