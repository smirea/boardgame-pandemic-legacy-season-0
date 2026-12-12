import type { PackageTask } from "#lib/game/surfaces.ts";

export type HandlingStep = "inventory" | "lid" | "tray" | "backing" | "bottom" | "pocket" | "delivery" | "filed" | "destroy" | "destroyed";

export function handlingSteps(task: PackageTask): HandlingStep[] {
  switch (task.kind) {
    case "inventory": return ["inventory"];
    case "destroy": return ["destroy", "destroyed"];
    case "door": return ["pocket", "delivery", "filed"];
    case "box": return task.id === "0003"
      ? ["lid", "tray", "backing", "bottom", "delivery", "filed"]
      : ["lid", "tray", "delivery", "filed"];
  }
}

export function settled(step: HandlingStep) {
  return step === "filed" || step === "destroyed";
}
