import {
  applyDecide, createMilestoneScenario, evaluatePsych1, evaluatePsych2, newCampaign,
  pack, popFrame, readDebrief, readLegacyPause, reject, resolveMayReports, topDecision, topFrame, viewFor, withFrameScope,
  type MilestoneId, type World,
} from "@repo/game";
import type { FileAnswer } from "#lib/game/surfaces.ts";
import { legacy, operation } from "#lib/files/documents.ts";

export function milestone(id: MilestoneId) {
  return structuredClone(viewFor(createMilestoneScenario(id, { seed: 42 }).state.world, "p1"));
}

export const steps = [
  "00-05", "01-05", 210, 191, "03-04", "03-06", "03-07", "04-01", 224, "05-01", "05-06", "05-07", 223,
  "06-01", "06-06", "06-07", 104, "07-05", 113, 123, 151, "08-09", "08-10", "09-09", "10-05", "12-01",
] as const;
export type Step = (typeof steps)[number];
export type History = {
  choices: Partial<Record<Step, FileAnswer>>;
  omit: Step[];
  alternate: boolean;
  sabik: boolean;
};

export function fresh(): History {
  return { choices: {}, omit: [], alternate: false, sabik: false };
}

const template = createMilestoneScenario("prologue-play", { seed: 42 }).state.world;
export function submit(world: World, answer: FileAnswer) {
  const problem = reject(world, { type: "DECIDE", player: "p1", answer });
  if (problem) throw new Error(problem);
  applyDecide(world, answer);
}

function read(world: World, step: Step, history: History) {
  const c = world.campaign;
  if (typeof step === "number") {
    readDebrief(world, step === 113 && history.alternate ? 198 : step);
    return;
  }
  const id = step === "12-01" && history.sabik ? "legacy/sealed-12-01" : "legacy/" + step;
  c.month = Number(step.slice(0, 2));
  if (step === "12-01" && history.sabik) c.branch = "sabik";
  c.legacyOrder = [id];
  c.legacyIndex = 0;
  readLegacyPause(world, id);
  if (step === "03-06") evaluatePsych1(world);
  if (step === "06-07") evaluatePsych2(world);
}

export function stage(history: History, through: Step, pending = false) {
  const world = structuredClone(template);
  world.campaign = newCampaign(42);
  for (const step of steps) {
    world.stack = structuredClone(template.stack);
    if (!history.omit.includes(step) || (step === through && pending)) {
      withFrameScope(world.stack, () => read(world, step, history));
      const frame = topFrame(world);
      if (frame?.t === "may-reports") {
        // This desk has no Action tokens. Finish the grant before offering either report.
        popFrame(world.stack);
        withFrameScope(world.stack, () => resolveMayReports(world, !!frame.afterGrant, false));
      }
      const d = topDecision(world);
      if (pending && step === through) break;
      const chosen = history.choices[step];
      if (chosen) submit(world, chosen);
      else if (d?.t === "psych-questions") submit(world, { t: d.t,
        answers: Object.fromEntries(d.questions.map(q => [q.number, q.kind === "agree-disagree" ? "AGREE" : 3])),
      });
      else if (d?.t === "file-report") submit(world, { t: d.t, chosen: d.options[0] });
      else if (d?.t === "deployment-report") submit(world, { t: d.t, answer: "unknown" });
      else if (d?.t === "transmission-report") submit(world, { t: d.t, method: "airborne" });
    }
    if (step === through) break;
  }
  return world;
}

export const timeline = steps.map(step => {
  const world = stage(fresh(), step, true);
  const d = topDecision(world);
  const source = typeof step === "number" ? pack.debriefArchive[step]!.fullText :
    [legacy("legacy/" + step).front, legacy("legacy/" + step).back].join("\n");
  const supplements = typeof step === "number" ? pack.debriefArchive[step]!.edges.flatMap(e => {
    const card = Object.values(pack.operationsArchive).find(item => item.id === e.targetId);
    return card ? [operation(card.number)] : [];
  }) : [];
  const label = d?.t === "psych-questions" ? "Questions " + d.questions.map(q => q.number).join(", ") :
    d?.t === "file-report" ? "File " + d.options.join(" or ") :
    d?.t === "transmission-report" ? "Transmission" : d?.t === "deployment-report" ? "Deployment" :
    typeof step === "number" ? "Evidence " + supplements.map(item => item.number).join(", ") :
    step === "03-07" ? "Receive Discretionary Budget" : step === "05-01" ? "Destroy Discretionary Budget" :
    step === "00-05" ? "Coop’s notes" : step === "05-06" || step === "06-01" || step === "12-01" ? "Follow-up" : "Evaluation";
  return { step, source, label, supplements, decision: !!d };
});
