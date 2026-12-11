#!/usr/bin/env bun
/**
 * Live-gameplay motion & interaction probe for Pandemic Legacy: Season 0.
 *
 * Replaces `/debug/renderer` demo checks by driving real `@repo/game` actions and UI controls
 * on `/debug/game`, asserting:
 *   1. Real `Stage` sequences are logged for live gameplay transitions (no silent snaps)
 *   2. Actor poses interpolate across mid-transition animation frames (no 1-frame teleports)
 *   3. Interactive DOM controls, zero-scroll laptop layouts (`1440x900` & `1280x720`),
 *      and zero console/runtime errors hold across core live game phases.
 *
 * Usage:
 *   ./scripts/motion-probe.ts [--url http://127.0.0.1:14240] [--swiftshader]
 */
import { parseArgs } from "node:util";
import {
  resolveAppOrigin,
  runInteractionSuite,
  type InteractionCase,
} from "./interaction-harness.ts";

const { values } = parseArgs({
  options: {
    url: { type: "string" },
    swiftshader: { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help) {
  console.log(`Live-gameplay motion & interaction probe on /debug/game.

  ./scripts/motion-probe.ts [--url http://127.0.0.1:14240] [--swiftshader]`);
  process.exit(0);
}

const cases: readonly InteractionCase[] = [
  {
    name: "Live pawn drive/ferry animates via pawnHop with mid-flight frames",
    run: async (h) => {
      await h.gotoLiveGame("prologue-play", 2);
      const prep = await h.evaluate<{ actor: string; dest: string }>(`(() => {
        const view = window.DEBUG.getView();
        const active = view.game.active;
        const color = view.campaign.seating.find((s) => s.seat === active)?.passport;
        if (!color) throw new Error("Missing active passport color");
        const driveOpt = window.DEBUG.legalOptions().find(
          (o) => o.command.type === "ACTION" && o.command.action.a === "drive"
        );
        if (!driveOpt) throw new Error("No legal drive option in prologue-play");
        return { actor: "pawn-" + color, dest: driveOpt.command.action.to };
      })()`);

      const m = await h.measureMotion(
        `const opt = window.DEBUG.legalOptions().find((o) => o.command.type === "ACTION" && o.command.action.a === "drive");
         const err = window.DEBUG.send(opt.command);
         if (err) return { error: err };`,
        { actor: prep.actor, channels: ["x", "y", "z"], minDelta: 0.01, maxAllowedStep: 0.25, sampleMs: 900 },
      );
      return `${prep.actor} -> ${prep.dest} (${m.frames}f, delta=${m.totalDelta}, mid=${m.midSampleProgress}, seq=[${m.newDeskSequences.join(", ")}])`;
    },
  },

  {
    name: "Live enemy agent neutralize pulses target city ring via Stage",
    run: async (h) => {
      await h.gotoLiveGame("april-play", 2);
      const city = await h.evaluate<string>(`(() => {
        const opts = window.DEBUG.legalOptions();
        const neut = opts.find((o) => o.command.type === "ACTION" && o.command.action.a === "neutralize-agent");
        if (!neut) throw new Error("Expected legal neutralize-agent in april-play (Washington starts with 2 agents)");
        return window.DEBUG.getView().game.players[window.DEBUG.getView().game.active].location;
      })()`);

      const m = await h.measureMotion(
        `const opt = window.DEBUG.legalOptions().find((o) => o.command.type === "ACTION" && o.command.action.a === "neutralize-agent");
         if (!opt) return { error: "Missing legal neutralize-agent option" };
         const err = window.DEBUG.send(opt.command);
         if (err) return { error: err };`,
        { actor: "ring", channels: ["drawn"], minDelta: 0.2, sampleMs: 600 },
      );
      return `neutralized in ${city} (${m.frames}f, ring delta=${m.totalDelta}, seq=[${m.newDeskSequences.join(", ")}])`;
    },
  },

  {
    name: "Live MEDUSA cube treat pulses target city ring via Stage",
    run: async (h) => {
      await h.gotoLiveGame("october-play", 2);
      const cityWithCube = await h.evaluate<string>(`(() => {
        const api = window.DEBUG;
        // October starts in Washington; Toronto (1 hop) has 3 MEDUSA cubes.
        const driveToronto = api.legalOptions().find(
          (o) => o.command.type === "ACTION" && o.command.action.a === "drive" && o.command.action.to === "toronto"
        );
        if (!driveToronto) throw new Error("Expected legal drive from Washington to Toronto in october-play");
        const err = api.send(driveToronto.command);
        if (err) throw new Error(err);
        const treat = api.legalOptions().find((o) => o.command.type === "ACTION" && o.command.action.a === "treat");
        if (!treat) throw new Error("Expected legal treat in Toronto after driving there");
        return "toronto";
      })()`);
      await h.settle(700);

      const m = await h.measureMotion(
        `const opt = window.DEBUG.legalOptions().find((o) => o.command.type === "ACTION" && o.command.action.a === "treat");
         if (!opt) return { error: "Missing legal treat option" };
         const err = window.DEBUG.send(opt.command);
         if (err) return { error: err };`,
        { actor: "ring", channels: ["drawn"], minDelta: 0.2, sampleMs: 600 },
      );
      return `treated in ${cityWithCube} (${m.frames}f, ring delta=${m.totalDelta}, seq=[${m.newDeskSequences.join(", ")}])`;
    },
  },

  {
    name: "Live player card draw deals face-down cards off 3D deck via cardsDealtToHand",
    run: async (h) => {
      await h.gotoLiveGame("prologue-play", 2);
      const cardActor = await h.evaluate<string>(`(() => {
        for (let step = 0; step < 10; step++) {
          const view = window.DEBUG.getView();
          if (view.phase === "playing.draw") {
            const top = window.__desk.deck.at(-1);
            if (top === undefined) throw new Error("3D deck has no top card");
            return "card-" + top;
          }
          const opts = window.DEBUG.legalOptions();
          const pick =
            opts.find((o) => o.command.type === "PASS_ACTIONS") ??
            opts.find((o) => o.command.type === "ACTION" && o.command.action.a === "drive") ??
            opts[0];
          if (!pick) throw new Error("No legal option to reach playing.draw");
          const err = window.DEBUG.send(pick.command);
          if (err) throw new Error(err);
        }
        throw new Error("Could not reach playing.draw in prologue-play");
      })()`);
      await h.settle(500);

      const m = await h.measureMotion(
        `const opt = window.DEBUG.legalOptions().find((o) => o.command.type === "DRAW_PLAYER_CARDS");
         if (!opt) return { error: "Missing legal DRAW_PLAYER_CARDS option" };
         const err = window.DEBUG.send(opt.command);
         if (err) return { error: err };`,
        { actor: cardActor, channels: ["x", "y", "z"], minDelta: 0.02, sampleMs: 850 },
      );
      const heldAfterDraw = await h.evaluate<number | null>(`window.__desk.held`);
      if (heldAfterDraw !== null) {
        throw new Error(`Live card draw left demo card ${heldAfterDraw} hovering in front of camera (held !== null)`);
      }
      return `${cardActor} dealt face-down (${m.frames}f, delta=${m.totalDelta}, mid=${m.midSampleProgress}, seq=[${m.newDeskSequences.join(", ")}])`;
    },
  },

  {
    name: "Live Threat Level escalation glides 3D threat-marker via threatMoved sequence",
    run: async (h) => {
      await h.gotoLiveGame("prologue-play", 2);
      const beforeSlot = await h.evaluate<number>(`window.DEBUG.getView().game.threatLevelIndex`);
      // Advance via real legal commands, checkpointing right before each step, to locate the exact
      // Escalation resolution command that emits threat-level-changed.
      const triggerCmd = await h.evaluate<string | null>(`(async () => {
        const api = window.DEBUG;
        const startSlot = api.getWorld().game.threatLevelIndex;
        for (let i = 0; i < 60; i++) {
          const w = api.getWorld();
          if (!w?.game) break;
          const opts = api.legalOptions().filter((o) => o.command.type !== "UNDO");
          const pick =
            opts.find((o) => o.command.type === "DRAW_PLAYER_CARDS") ??
            opts.find((o) => o.command.type === "DRAW_THREAT") ??
            opts.find((o) => o.command.type === "PASS_ACTIONS") ??
            opts.find((o) => o.category === "decision") ??
            opts[0];
          if (!pick) break;
          api.checkpoint("pre-esc");
          const prevSeq = w.game.nextSeq;
          const prevStack = JSON.stringify(w.stack);
          const err = api.send(pick.command);
          if (err) throw new Error(err);
          // Wait for host transport to apply the dispatched command before checking the next state.
          for (let wait = 0; wait < 20; wait++) {
            const cur = api.getWorld();
            if (cur?.game && (cur.game.nextSeq !== prevSeq || JSON.stringify(cur.stack) !== prevStack)) break;
            await new Promise((r) => setTimeout(r, 10));
          }
          if (api.getWorld().game.threatLevelIndex > startSlot) {
            api.restore("pre-esc");
            await new Promise((r) => setTimeout(r, 40));
            return JSON.stringify(pick.command);
          }
        }
        return null;
      })()`);

      if (!triggerCmd) {
        throw new Error(`No Escalation triggered within 60 steps of prologue-play (start threatSlot=${beforeSlot})`);
      }
      await h.settle(600);

      const m = await h.measureMotion(
        `const err = window.DEBUG.send(${triggerCmd});
         if (err) return { error: err };`,
        { actor: "threat-marker", channels: ["x", "y", "z"], minDelta: 0.005, sampleMs: 750 },
      );
      return `threat-marker glided from slot ${beforeSlot} (${m.frames}f, delta=${m.totalDelta}, mid=${m.midSampleProgress}, seq=[${m.newDeskSequences.join(", ")}])`;
    },
  },

  {
    name: "Live 3D passport throw open & close interpolates smoothly on live table",
    run: async (h) => {
      await h.gotoLiveGame("prologue-play", 2);
      const color = await h.evaluate<string>(`(() => {
        const view = window.DEBUG.getView();
        const found = view.campaign.seating.find((s) => s.seat === view.game.active)?.passport;
        if (!found) throw new Error("Missing active seat passport color in prologue-play");
        return found;
      })()`);

      const openM = await h.measureMotion(
        `window.__desk.togglePassport(${JSON.stringify(color)});`,
        { actor: `passport-${color}`, channels: ["open", "x", "y", "z"], minDelta: 0.1, sampleMs: 850 },
      );
      const closeM = await h.measureMotion(
        `window.__desk.closePassport();`,
        { actor: `passport-${color}`, channels: ["open", "x", "y", "z"], minDelta: 0.1, sampleMs: 750 },
      );
      return `passport-${color} open(${openM.frames}f, mid=${openM.midSampleProgress}) + close(${closeM.frames}f, mid=${closeM.midSampleProgress})`;
    },
  },

  {
    name: "Live DOM interactions & zero-scroll layout hold at 1440x900 and 1280x720",
    run: async (h) => {
      const checks: string[] = [];
      for (const [w, ht] of [
        [1440, 900],
        [1280, 720],
      ] as const) {
        await h.resize(w, ht);

        await h.gotoLiveGame("lobby", 3);
        const lobbyAudit = await h.auditLayout();
        if (lobbyAudit.pageScroll.vertical || lobbyAudit.pageScroll.horizontal) {
          throw new Error(`lobby scrolls at ${w}x${ht}: ${JSON.stringify(lobbyAudit.pageScroll)}`);
        }
        await h.click({ testid: "assign-passport-seat-1-white" }, 200);
        const lobbyText = await h.evaluate<string>(`document.body.innerText`);
        if (/\bCIA\s*·\s*1962\b/i.test(lobbyText) || /\bPandemic Legacy\b/i.test(lobbyText)) {
          throw new Error(`Slop copy rendered in live lobby at ${w}x${ht}`);
        }

        await h.gotoLiveGame("prologue-play", 2);
        const playAudit = await h.auditLayout();
        if (playAudit.pageScroll.vertical || playAudit.pageScroll.horizontal) {
          throw new Error(`prologue-play scrolls at ${w}x${ht}: ${JSON.stringify(playAudit.pageScroll)}`);
        }
        if (playAudit.topLayerIssues.length > 0) {
          throw new Error(`Top-layer issues at ${w}x${ht}: ${JSON.stringify(playAudit.topLayerIssues)}`);
        }
        const playText = await h.evaluate<string>(`document.body.innerText`);
        if (/\bRestore HUD\b/i.test(playText)) {
          throw new Error(`Restore HUD control leaked into live table at ${w}x${ht}`);
        }

        await h.gotoLiveGame("january-upkeep", 2);
        const upkeepAudit = await h.auditLayout();
        if (upkeepAudit.pageScroll.vertical || upkeepAudit.pageScroll.horizontal) {
          throw new Error(`january-upkeep scrolls at ${w}x${ht}: ${JSON.stringify(upkeepAudit.pageScroll)}`);
        }

        h.assertNoErrors(`layout-${w}x${ht}`);
        checks.push(`${w}x${ht} ok`);
      }
      return checks.join(", ");
    },
  },
];

const origin = await resolveAppOrigin(values.url);
console.log(`Running live-gameplay motion & interaction probe against ${origin}...\n`);
const { passed, failed } = await runInteractionSuite(cases, {
  origin,
  size: { width: 1440, height: 900 },
  swiftshader: values.swiftshader,
});
console.log(`\nMotion & interaction probe: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
