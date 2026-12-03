import { pack, toSave } from "@repo/game";
import type { FeedbackEngine } from "@stefan.inc/boardgame-engine/feedback";
import { getTableSession } from "./session/session.svelte.ts";

let engine: Promise<FeedbackEngine> | undefined;

function gameSetup(): Record<string, string> {
  const session = getTableSession();
  const { world, phase, activeSandbox } = session;
  const { campaign, table, game } = world;
  const players = new Set(table.seats.map((entry) => entry.player)).size;
  const monthLabel = pack.monthNames[campaign.month] ?? `month ${campaign.month}`;
  return {
    "Game Setup": [
      activeSandbox ? `sandbox:${activeSandbox}` : "campaign",
      `${players}p`,
      monthLabel,
      campaign.attempt === 2 && "attempt 2",
      campaign.branch !== "cia" && `branch:${campaign.branch}`,
      phase,
      game && phase.startsWith("playing") && `turn ${game.turn}`,
    ]
      .filter(Boolean)
      .join(", "),
  };
}

export function startFeedback(): () => void {
  const started = import("@stefan.inc/boardgame-engine/feedback").then(
    ({ setupTabletopFeedback }) => {
      const fb = setupTabletopFeedback({
        app: "Pandemic Legacy S0",
        pinned: ["ProcrastiMate"],
        procrastimate: { projects: ["Feedback"], project: "Feedback", section: "bg-pandemic-0" },
        metadata: gameSetup,
        files: [{ name: "save.json", data: () => toSave(getTableSession().world) }],
      });
      fb.context("Game", () => {
        const session = getTableSession();
        const { world, phase, activeSandbox } = session;
        const { campaign, game } = world;
        return {
          phase,
          sandbox: activeSandbox,
          month: campaign.month,
          monthName: pack.monthNames[campaign.month] ?? `M${campaign.month}`,
          attempt: campaign.attempt,
          branch: campaign.branch,
          funding: campaign.funding,
          openedBoxes: campaign.openedBoxes,
          viewer: session.viewer,
          turn: game?.turn ?? null,
          activeSeat: game?.active ?? null,
          actionsLeft: game?.actionsLeft ?? null,
          threatLevel: session.view.game?.threatLevel ?? null,
          pending: session.view.game?.pendingTop?.t ?? null,
        };
      });
      return fb;
    },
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
