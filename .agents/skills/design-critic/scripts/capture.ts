#!/usr/bin/env bun
/**
 * Screenshot capture, layout audit, and 3-FAIL verdict circuit breaker for `design-critic`.
 *
 * Uses `scripts/interaction-harness.ts` so capture and live-motion probes share one CDP driver.
 */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  BrowserHarness,
  parseViewportSize,
  resolveAppOrigin,
} from "../../../../scripts/interaction-harness.ts";

const STOP_FOR_USER_EXIT_CODE = 42;
const MAX_CONSECUTIVE_FAILS = 3;

const repoRoot = resolve(dirname(new URL(import.meta.url).pathname), "../../../..");

function resolveVerdictStateFile(explicit?: string): string {
  if (explicit) return resolve(explicit);
  const gitBranch = spawnSync("git", ["branch", "--show-current"], { cwd: repoRoot, encoding: "utf8" });
  const branch = gitBranch.status === 0 ? gitBranch.stdout.trim() || "detached" : "unknown";
  const scopeHash = createHash("sha256").update(`${repoRoot}\0${branch}`).digest("hex").slice(0, 12);
  return join(tmpdir(), `season0-design-critic-verdicts-${scopeHash}.json`);
}

const USAGE = `Capture laptop screenshots + layout audits, or enforce the 3-FAIL review stop rule.

  capture.ts [target ...] [--size 1440x900] [--out <dir>] [--url <origin>] [--full] [--hover CSS] [--click CSS]
  capture.ts --record-verdict PASS|FAIL --target <name>
  capture.ts --reset-verdicts

  target     One or more of:
               table               Live table at /
               debug               /debug workbench index (full page)
               game:<milestone>    Live /debug/game?milestone=<id>&players=2 (e.g. game:prologue-play, game:lobby)
               <slug>              Any /debug/<slug> endpoint (e.g. hud, crisis, campaign-flow, cards)
             Default: game:prologue-play game:lobby cards`;

const catalogPath = join(repoRoot, "apps/ui/src/lib/debug/catalog.ts");
const knownSlugs = new Set<string>();
if (existsSync(catalogPath)) {
  const source = readFileSync(catalogPath, "utf8");
  for (const match of source.matchAll(/slug:\s*"([a-z0-9-]+)"/g)) {
    knownSlugs.add(match[1]!);
  }
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: "string", default: "1440x900" },
    out: { type: "string" },
    url: { type: "string" },
    players: { type: "string", default: "2" },
    full: { type: "boolean", default: false },
    hover: { type: "string" },
    click: { type: "string" },
    "no-audit": { type: "boolean", default: false },
    swiftshader: { type: "boolean", default: false },
    "record-verdict": { type: "string" },
    target: { type: "string" },
    "state-file": { type: "string" },
    "reset-verdicts": { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

type VerdictState = Record<string, { consecutiveFails: number; lastVerdict: "PASS" | "FAIL"; updatedAt: string }>;

const verdictStateFile = resolveVerdictStateFile(values["state-file"]);

function loadVerdicts(): VerdictState {
  if (!existsSync(verdictStateFile)) return {};
  return JSON.parse(readFileSync(verdictStateFile, "utf8")) as VerdictState;
}

if (values["reset-verdicts"]) {
  writeFileSync(verdictStateFile, "{}\n", "utf8");
  console.log(`Reset verdict history at ${verdictStateFile}`);
  process.exit(0);
}

if (values["record-verdict"]) {
  const verdict = values["record-verdict"].toUpperCase();
  if (verdict !== "PASS" && verdict !== "FAIL") {
    throw new Error(`--record-verdict must be PASS or FAIL, got "${values["record-verdict"]}"`);
  }
  const targetName = values.target?.trim();
  if (!targetName) {
    throw new Error(`--record-verdict requires --target <name>`);
  }
  const state = loadVerdicts();
  const prev = state[targetName]?.consecutiveFails ?? 0;
  const nextFails = verdict === "PASS" ? 0 : prev + 1;
  state[targetName] = { consecutiveFails: nextFails, lastVerdict: verdict, updatedAt: new Date().toISOString() };
  writeFileSync(verdictStateFile, JSON.stringify(state, null, 2) + "\n", "utf8");

  if (nextFails >= MAX_CONSECUTIVE_FAILS) {
    console.error(
      `STOP_FOR_USER: "${targetName}" reached ${nextFails} consecutive FAIL verdicts. Stop local patching and present the screenshots and findings to the user.`,
    );
    process.exit(STOP_FOR_USER_EXIT_CODE);
  }
  console.log(`Recorded ${verdict} for "${targetName}" (consecutive FAILs: ${nextFails}/${MAX_CONSECUTIVE_FAILS}).`);
  process.exit(0);
}

type ParsedTarget = {
  raw: string;
  fileStem: string;
  path: string;
  fullPage: boolean;
  isLiveGame: boolean;
  milestone?: string;
};

function parsePlayerCount(raw: string): 2 | 3 | 4 {
  if (raw === "2") return 2;
  if (raw === "3") return 3;
  if (raw === "4") return 4;
  throw new Error(`--players must be 2, 3, or 4, got "${raw}"`);
}

const playerCount = parsePlayerCount(values.players);

function parseTarget(raw: string): ParsedTarget {
  if (raw === "debug") return { raw, fileStem: "debug", path: "/debug", fullPage: true, isLiveGame: false };
  if (raw === "table") return { raw, fileStem: "table", path: "/", fullPage: values.full, isLiveGame: false };
  if (raw.startsWith("game:")) {
    const milestone = raw.slice(5).trim();
    if (!milestone) throw new Error(`Expected milestone after "game:", got "${raw}"`);
    return {
      raw,
      fileStem: `game-${milestone}`,
      path: `/debug/game?milestone=${encodeURIComponent(milestone)}&players=${playerCount}`,
      fullPage: values.full,
      isLiveGame: true,
      milestone,
    };
  }
  if (!knownSlugs.has(raw)) {
    throw new Error(`Unknown target "${raw}". Known slugs: ${[...knownSlugs].join(", ")}, table, debug, game:<milestone>`);
  }
  return { raw, fileStem: raw, path: `/debug/${raw}`, fullPage: values.full, isLiveGame: false };
}

const DEFAULT_TARGETS = ["game:prologue-play", "game:lobby", "cards"];
const targets = (positionals.length > 0 ? positionals : DEFAULT_TARGETS).map(parseTarget);
const size = parseViewportSize(values.size);
const origin = await resolveAppOrigin(values.url);
const outDir = resolve(values.out ?? (await mkdtemp(join(tmpdir(), "design-critic-"))));
await mkdir(outDir, { recursive: true });

const harness = await BrowserHarness.launch({ origin, size, swiftshader: values.swiftshader });
try {
  for (const target of targets) {
    harness.clearErrors();
    if (target.isLiveGame && target.milestone) {
      await harness.gotoLiveGame(target.milestone, playerCount);
    } else {
      await harness.goto(target.path, { settleMs: 700 });
    }

    if (values.click) await harness.click({ selector: values.click }, 500);
    if (values.hover) await harness.hover({ selector: values.hover }, 300);

    const outFile = join(outDir, `${target.fileStem}-${size.width}x${size.height}.png`);
    await harness.screenshot(outFile, { fullPage: target.fullPage });

    if (values["no-audit"]) {
      console.log(outFile);
      continue;
    }

    const audit = await harness.auditLayout();
    const scrolls =
      !target.fullPage &&
      (audit.pageScroll.horizontal || ((target.path === "/" || target.isLiveGame) && audit.pageScroll.vertical));
    const scrollFlag = scrolls
      ? `  PAGE SCROLLS (DESIGN.md${audit.pageScroll.horizontal ? ", horizontal" : ""})`
      : "";
    console.log(`${outFile}${scrollFlag}`);

    if (scrolls) process.exitCode = 1;
    for (const o of audit.overflows) {
      console.error(`  AUDIT OVERFLOW: "${o.text}" (${o.scrollW}px > ${o.clientW}px)`);
      process.exitCode = 1;
    }
    for (const issue of audit.topLayerIssues) {
      console.error(`  AUDIT LAYER: ${issue.kind} (${issue.detail})`);
      process.exitCode = 1;
    }
    if (harness.errors.length > 0) {
      console.error(`  PAGE ERRORS (${harness.errors.length}): ${harness.errors[0]}`);
      process.exitCode = 1;
    }
  }
} finally {
  await harness.dispose();
}
