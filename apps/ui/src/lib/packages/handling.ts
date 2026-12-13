import { pack, type RestrictionId } from "@repo/game";
import type { PackageTask } from "#lib/game/surfaces.ts";

export type HandlingStep = "inventory" | "lid" | "tray" | "backing" | "bottom" | "pocket" | "delivery" | "peel" | "press" | "filed" | "destroy" | "destroyed";

export function restrictionLoss(ids: readonly RestrictionId[]) {
  const cards = ids.map(id => pack.restrictionById[id].opsNumber);
  if (!cards.length || new Set(cards).size !== cards.length) throw new Error("Expected distinct issued restrictions");
  const label = cards.length === 1 ? "1 restriction" : `${cards.length} restrictions`;
  return { kind: "destroy", item: "restrictions", cards, label } satisfies PackageTask;
}

export function objectiveLoss(cards: string[]) {
  if (!cards.length || new Set(cards).size !== cards.length) throw new Error("Expected distinct issued objectives");
  const label = cards.length === 1 ? "1 objective" : `${cards.length} objectives`;
  return { kind: "destroy", item: "objectives", cards, label } satisfies PackageTask;
}

export function handlingSteps(task: PackageTask): HandlingStep[] {
  switch (task.kind) {
    case "inventory": return ["inventory"];
    case "quarantine": return ["peel", "filed"];
    case "mark": case "expose": return ["press", "filed"];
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
