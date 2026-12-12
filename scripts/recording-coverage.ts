#!/usr/bin/env bun
import { recordingCoverage } from "../apps/playtest/src/recording-coverage.ts";

function printIds(label: string, ids: string[]) {
  let line = label;
  for (const id of ids) {
    if (line.length + id.length > 108) {
      console.log(line);
      line = "     ";
    }
    line += " " + id;
  }
  console.log(line);
}

const args = Bun.argv.slice(2);
const files = args.filter(arg => arg !== "--json");
if (!files.length || args.includes("--help") || files.some(file => file.startsWith("-"))) {
  console.log("Lead only · spoilers. Usage: ./scripts/recording-coverage.ts [--json] <recording|save|audit.json> ...");
  process.exit(args.includes("--help") ? 0 : 2);
}
const report = recordingCoverage(files);
if (args.includes("--json")) {
  console.log(JSON.stringify(report));
} else {
  console.log("Lead only · spoilers · offline recording coverage");
  for (const run of report.recordings) {
    const { month, attempt, phase } = run.start;
    const results = run.results.map(r => r.evaluation).join(", ");
    console.log(`${run.file} · ${run.id} · ${month}/${attempt} ${phase} → ${run.finish.phase} · ${run.verified}/${run.steps} verified` +
      (results ? " · " + results : "") + (run.comparedSaves.length ? "" : " · end save unavailable"));
    if (run.finish.pending) console.log("  Pending", run.finish.pending);
    const answers = new Set(run.moves.flatMap(m => m.command.type === "DECIDE" ?
      [m.chosen ?? JSON.stringify(m.command.answer)] : []));
    if (answers.size) console.log("  Choices", [...answers].join(", "));
    for (const move of run.moves) {
      if (move.undoneBy !== undefined) console.log(`  Step ${move.index} ${move.id} undone by step ${move.undoneBy}`);
    }
  }
  for (const copy of report.duplicates) console.log(`${copy.file} · ${copy.steps} steps already in ${copy.countedIn}`);
  for (const save of report.checkpoints) {
    const matching = save.history.filter(r => r.status === "matched").length;
    const reason = "reason" in save ? " · " + save.reason : "";
    console.log(`${save.file} · ${save.snapshotOnly ? "snapshot only" : "embedded recording"} · ${save.status}${reason} · ${matching}/${save.history.length} results matched`);
  }
  const accepted = Object.entries(report.accepted).map(([id, n]) => id + "×" + n);
  console.log(`Accepted (including ${report.undone} undone): ${accepted.join(", ") || "none"}`);
  const t = report.transitions;
  console.log(`Verified transitions · ${t.multiCueSteps.length} multi-cue steps · engine output only`);
  for (const [label, group] of [
    ["Accepted commands", t.commands], ["Phase visits", t.phases],
    ["Active objectives", t.objectivesInPlay], ["Completed", t.objectivesCompleted],
    ["Failed", t.objectivesFailed], ["Generated cues", t.cues],
  ] as const) {
    const observed = Object.entries(group.counts).map(([id, n]) => id + "×" + n);
    printIds(`  ${label} ${group.covered}/${group.total} ·`, observed.length ? observed : ["none"]);
    if (group.missing.length) printIds("    Missing", group.missing);
  }
  console.log("Offered but unused (engine options):", report.offeredUnused.join(", ") || "none observed");
  console.log("Documented refusals:", report.refusals?.length ?? "unavailable");
  for (const row of report.refusals ?? []) console.log(`  ${row.player} · ${row.expr} · ${row.reason}`);
  if (report.refusalRules) {
    const rules = Object.entries(report.refusalRules).map(([id, n]) => id + "×" + n);
    console.log("Rules named in refusals (excluded):", rules.join(", ") || "none");
  }
  console.log(`Registry excluding undone moves · ${report.registry.coveredTotal}/${report.registry.grandTotal}`);
  for (const category of report.registry.categories) {
    const observed = Object.keys(report.coverage[category.key]);
    console.log(`  ${category.key} ${category.covered}/${category.total} · observed ${observed.join(", ") || "none"} · missing ${category.missing.join(", ") || "none"}`);
    if (category.refusalOnly.length) console.log("    Observable only in refusals:", category.refusalOnly.join(", "));
  }
  for (const warning of report.warnings) console.log("Warning:", warning);
  for (const error of report.errors) console.log("Error:", error);
}
if (report.errors.length) process.exitCode = 1;
