import type { PackageTask } from "#lib/game/surfaces.ts";

export type HandlingStep = "inventory" | "lid" | "tray" | "backing" | "bottom" | "pocket" | "delivery" | "press" | "filed" | "destroy" | "destroyed";

export function handlingSteps(task: PackageTask): HandlingStep[] {
  switch (task.kind) {
    case "inventory": return ["inventory"];
    case "expose": return ["press", "filed"];
    case "destroy":
      if (task.item === "blanks" && (!Number.isInteger(task.count) || task.count < 1 || task.count > 4)) {
        throw new Error(`Invalid blank Infection stack size: ${task.count}`);
      }
      return ["destroy", "destroyed"];
    case "door": return ["pocket", "delivery", "filed"];
    case "box": return task.id === "0003"
      ? ["lid", "tray", "backing", "bottom", "delivery", "filed"]
      : ["lid", "tray", "delivery", "filed"];
  }
}

export function settled(step: HandlingStep) {
  return step === "filed" || step === "destroyed";
}
