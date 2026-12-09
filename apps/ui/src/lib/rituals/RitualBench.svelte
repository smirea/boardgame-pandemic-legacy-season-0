<script lang="ts">
  import { pack, type PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { makeCanvas, paperGrain, pencilLine, roundedRect, spaced } from "#lib/board/paint.ts";
  import { attachStageRaf, Stage } from "#lib/motion/stage.svelte.ts";
  import { paintSafeDepositBox } from "#lib/packages/packageData.ts";
  import { paintContactStrike, paintCoverPipCanvas, type CoverPip } from "#lib/passports/passportData.ts";
  import { paintPassportCover, TRIAL_IDENTITIES } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TableConsensusGate from "#lib/surfaces/TableConsensusGate.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";

  export type RitualKind =
    | "card-tear"
    | "foil-burn"
    | "contact-strike"
    | "sticker-press"
    | "nz-briefcase"
    | "heavy-destroy";

  let {
    palette,
    ritual = "card-tear",
    syncedWitness = true,
  }: {
    palette: Palette;
    ritual?: RitualKind;
    syncedWitness?: boolean;
  } = $props();

  const CANONICAL_CONTACT = pack.assetById["shop-owner"]!;
  const CONTACT_CITY = "Leningrad";

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let coopPortrait = $state<HTMLImageElement | null>(null);
  let dragging = $state(false);
  let progress = $state(0);
  let completed = $state(false);
  let briefcaseOutcome = $state<"closed" | "opened" | "detonated">("closed");
  let witnessVotes = $state<Record<PassportColor, boolean>>({
    green: true,
    black: true,
    pink: true,
    white: true,
  });

  const JAG_OFFSETS = Array.from({ length: 21 }, (_, i) => Math.sin(i * 2.13 + 0.6) * 7.5 + Math.cos(i * 4.1) * 3.5);
  let dustFlakes = $state<{ x: number; y: number; r: number }[]>([]);

  const stage = new Stage();
  stage.add("ritual", { split: 0, stamp: 0, flash: 0, press: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);

  const pose = $derived(stage.poses.ritual ?? { split: 0, stamp: 0, flash: 0, press: 0 });
  const allWitnessesReady = $derived(!syncedWitness || Object.values(witnessVotes).every(Boolean));

  onMount(() => {
    const img = new Image();
    img.src = "/art/characters/coop.webp";
    img.onload = () => {
      coopPortrait = img;
    };
  });

  export function resetRitual() {
    dragging = false;
    progress = 0;
    completed = false;
    briefcaseOutcome = "closed";
    dustFlakes = [];
    if (stage.poses.ritual) {
      stage.poses.ritual.split = 0;
      stage.poses.ritual.stamp = 0;
      stage.poses.ritual.flash = 0;
      stage.poses.ritual.press = 0;
    }
    stage.play({
      name: `Reset ${ritual} material`,
      steps: [{ move: "ritual", to: { split: 0, stamp: 0, flash: 0, press: 0 }, ms: 160, ease: "settle" }],
    });
  }

  $effect(() => {
    void ritual;
    resetRitual();
  });

  const RITUAL_INFO: Record<
    RitualKind,
    { code: string; title: string; instruction: string; ruleText: string; commitLabel: string }
  > = {
    "card-tear": {
      code: "MARCH · 03-07 / MAY · 05-01",
      title: "Tear Discretionary Budget",
      instruction: "Drag horizontally across Coop's 03-07b Discretionary Budget card to tear it cleanly along the paper fibers.",
      ruleText: "Keep this card in the reserve. Destroy it once all 3 boxes are checked — or immediately when Morris's 05-01 directive orders its destruction.",
      commitLabel: "Tear Card in Half",
    },
    "foil-burn": {
      code: "COVER TRACK · FINAL 3 PIPS",
      title: "Scratch Cover Foil & Burn Alias",
      instruction: "Rub across the last three metallic silver pips on the security paper track until the flame exposes and ALIAS BURNED slams down.",
      ruleText: "When your final cover pip reveals the flame, discard your hand, return to Washington, and take a Temporary Alias next turn.",
      commitLabel: "Scratch Final Foil & Burn",
    },
    "contact-strike": {
      code: "NOVEMBER · DEBRIEF 139",
      title: "Cross Out Murdered Contact",
      instruction: `Drag your pen across ${CANONICAL_CONTACT.name} (${CONTACT_CITY}) to strike the murdered operative permanently off your alias.`,
      ruleText: "Choose one contact on any alias and cross it out. That contact is dead and can no longer be used.",
      commitLabel: "Cross Out Contact",
    },
    "sticker-press": {
      code: "SEPTEMBER · DEBRIEF 105 · DOOR 43",
      title: "Press Chronic Infection Sticker",
      instruction: "Drag or press the Door 43 Chronic Infection sticker flat onto the leather passport cover until it seals permanently.",
      ruleText: "Place a Chronic Infection sticker onto your shared passport case. Relapse forces extra Symptom cards.",
      commitLabel: "Seal Sticker onto Leather",
    },
    "nz-briefcase": {
      code: "ANYTIME · DOOR 14",
      title: "The New Zealand Briefcase",
      instruction: "A knock at the safe house door leaves a black leather briefcase marked with a New Zealand flag. Agree as a table to Open or Detonate.",
      ruleText: "Open the briefcase: Open Door 19 (+6 budget). Blow it up: Open Door 24 (Counter-Surveillance stickers).",
      commitLabel: "Confirm Briefcase Order",
    },
    "heavy-destroy": {
      code: "NOVEMBER · SAFE DEPOSIT BOX 0005",
      title: "Crush Unopened Box 0005",
      instruction: "Drag diagonally across sealed Safe Deposit Box 0005 to crush it unopened without looking inside.",
      ruleText: "On the CIA branch at the end of November, destroy Safe Deposit Box 0005 without opening it.",
      commitLabel: "Crush Box 0005 Unopened",
    },
  };

  function completeInteractiveRitual() {
    if (completed || !allWitnessesReady) return;
    completed = true;
    progress = 1;
    if (ritual === "card-tear") {
      soundscape.playFoley("paper-rip");
      stage.play({
        name: "Shear torn Discretionary Budget halves across desk",
        steps: [{ move: "ritual", to: { split: 1 }, ms: 380, ease: "toss" }],
      });
    } else if (ritual === "foil-burn") {
      soundscape.playFoley("stamp-thump");
      stage.play({
        name: "Slam ALIAS BURNED stamp onto compromised cover track",
        steps: [{ move: "ritual", to: { stamp: 1 }, ms: 220, ease: "drop" }],
      });
    } else if (ritual === "contact-strike") {
      soundscape.playFoley("paper-slide");
      stage.play({
        name: "Strike through murdered Contact in fountain-pen ink",
        steps: [{ move: "ritual", to: { stamp: 1 }, ms: 180, ease: "snap" }],
      });
    } else if (ritual === "sticker-press") {
      soundscape.playFoley("stamp-thump");
      stage.play({
        name: "Press Chronic Infection sticker permanently onto leather cover",
        steps: [{ move: "ritual", to: { press: 1 }, ms: 240, ease: "drop" }],
      });
    } else if (ritual === "heavy-destroy") {
      soundscape.playFoley("paper-rip");
      stage.play({
        name: "Crush unopened Safe Deposit Box 0005",
        steps: [{ move: "ritual", to: { split: 1, stamp: 1 }, ms: 340, ease: "drop" }],
      });
    }
  }

  function onPointerDown(event: PointerEvent) {
    if (completed || ritual === "nz-briefcase" || !allWitnessesReady) return;
    const el = canvasEl;
    if (!el) return;
    dragging = true;
    el.setPointerCapture(event.pointerId);
    handlePointerSample(event);
  }

  function onPointerMove(event: PointerEvent) {
    if (!dragging || completed) return;
    handlePointerSample(event);
  }

  function onPointerUp(event: PointerEvent) {
    if (!dragging) return;
    dragging = false;
    canvasEl?.releasePointerCapture(event.pointerId);
  }

  function handlePointerSample(event: PointerEvent) {
    const el = canvasEl;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));

    if (ritual === "card-tear") {
      const next = Math.max(progress, Math.min(1, (nx - 0.14) / 0.72));
      if (next > progress + 0.05) soundscape.playFoley("paper-slide");
      progress = next;
      if (progress >= 0.74) completeInteractiveRitual();
    } else if (ritual === "foil-burn") {
      const gain = progress > 0.45 ? 0.036 : 0.058;
      progress = Math.min(1, progress + gain);
      dustFlakes = [
        ...dustFlakes.slice(-26),
        { x: nx * 520 + (Math.random() - 0.5) * 18, y: ny * 356 + (Math.random() - 0.5) * 14, r: 1.4 + Math.random() * 2.2 },
      ];
      if (Math.random() < 0.35) soundscape.playFoley("foil-scratch");
      if (progress >= 0.94) completeInteractiveRitual();
    } else if (ritual === "contact-strike") {
      progress = Math.min(1, Math.max(progress, (nx - 0.14) / 0.72));
      if (progress >= 0.78) completeInteractiveRitual();
    } else if (ritual === "sticker-press") {
      progress = Math.min(1, progress + 0.08);
      if (progress >= 0.84) completeInteractiveRitual();
    } else if (ritual === "heavy-destroy") {
      progress = Math.min(1, progress + 0.065);
      if (progress >= 0.84) completeInteractiveRitual();
    }
  }

  function resolveBriefcase(choice: "opened" | "detonated") {
    if (!allWitnessesReady) return;
    briefcaseOutcome = choice;
    completed = true;
    progress = 1;
    soundscape.playFoley(choice === "opened" ? "briefcase-clasp" : "briefcase-blast");
    if (stage.poses.ritual) stage.poses.ritual.flash = choice === "detonated" ? 1 : 0;
    stage.play({
      name: choice === "opened" ? "Open New Zealand briefcase clasps (Door 19)" : "Detonate New Zealand briefcase (Door 24)",
      steps: [{ move: "ritual", to: { flash: 0, stamp: 1 }, ms: 320, ease: "settle" }],
    });
  }

  function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) current = candidate;
      else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawBiohazardSymbol(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.24;
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.56, a + 0.42, a + Math.PI * 2 - 0.42);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.lineWidth = r * 0.14;
    ctx.stroke();
    ctx.restore();
  }

  // Paint physical artifacts directly onto a transparent canvas laid over DeskSurface walnut
  $effect(() => {
    const el = canvasEl;
    if (!el || ritual === "nz-briefcase") return;
    const dpr = 2;
    const w = 520;
    const h = 356;
    el.width = w * dpr;
    el.height = h * dpr;
    const paint = el.getContext("2d");
    if (!paint) return;
    paint.save();
    paint.scale(dpr, dpr);
    paint.clearRect(0, 0, w, h);

    if (ritual === "card-tear") {
      // Canonical 03-07b DISCRETIONARY BUDGET card (y: 44..312, seam y: 186, sep <= 22px -> always inside 0..356)
      const cx0 = 56;
      const cy0 = 40;
      const cw = 408;
      const ch = 276;
      const seamY = 194;
      const sep = pose.split * 20;
      const rot = pose.split * 0.05;
      const tearX = cx0 + 20 + progress * (cw - 40);

      const drawCardHalf = (side: "top" | "bottom") => {
        paint.save();
        paint.translate(w / 2, seamY + (side === "top" ? -sep : sep));
        paint.rotate(side === "top" ? -rot : rot);
        paint.translate(-w / 2, -seamY);

        // Soft cast shadow on real DeskSurface walnut beneath this paper half
        paint.save();
        paint.shadowColor = palette.ink;
        paint.shadowBlur = 16;
        paint.shadowOffsetY = 7;
        paint.beginPath();
        if (side === "top") {
          paint.moveTo(cx0, cy0);
          paint.lineTo(cx0 + cw, cy0);
          paint.lineTo(cx0 + cw, seamY);
          for (let i = JAG_OFFSETS.length - 1; i >= 0; i--) {
            const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
            const jag = px <= tearX ? JAG_OFFSETS[i]! : 0;
            paint.lineTo(px, seamY + jag);
          }
        } else {
          paint.moveTo(cx0, cy0 + ch);
          paint.lineTo(cx0 + cw, cy0 + ch);
          paint.lineTo(cx0 + cw, seamY);
          for (let i = JAG_OFFSETS.length - 1; i >= 0; i--) {
            const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
            const jag = px <= tearX ? JAG_OFFSETS[i]! : 0;
            paint.lineTo(px, seamY + jag);
          }
        }
        paint.closePath();
        paint.fillStyle = palette.securityPaper;
        paint.fill();
        paint.restore();

        // Clip to paper silhouette (including jagged torn fibers)
        paint.beginPath();
        if (side === "top") {
          paint.moveTo(cx0, cy0);
          paint.lineTo(cx0 + cw, cy0);
          paint.lineTo(cx0 + cw, seamY);
          for (let i = JAG_OFFSETS.length - 1; i >= 0; i--) {
            const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
            const jag = px <= tearX ? JAG_OFFSETS[i]! : 0;
            paint.lineTo(px, seamY + jag);
          }
        } else {
          paint.moveTo(cx0, cy0 + ch);
          paint.lineTo(cx0 + cw, cy0 + ch);
          paint.lineTo(cx0 + cw, seamY);
          for (let i = JAG_OFFSETS.length - 1; i >= 0; i--) {
            const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
            const jag = px <= tearX ? JAG_OFFSETS[i]! : 0;
            paint.lineTo(px, seamY + jag);
          }
        }
        paint.closePath();
        paint.clip();

        // Pale security-sage paper card matching scan 03-07b
        paint.fillStyle = palette.securityPaper;
        paint.fillRect(cx0, cy0, cw, ch);
        paperGrain(paint, w, h, 307, 0.14);

        paint.strokeStyle = palette.ink;
        paint.lineWidth = 2;
        paint.strokeRect(cx0 + 5, cy0 + 5, cw - 10, ch - 10);

        // Dark charcoal banner header + 03-07b printed corner code
        paint.fillStyle = palette.referenceCard;
        paint.fillRect(cx0 + 11, cy0 + 11, cw - 22, 34);
        paint.fillStyle = palette.margin;
        paint.font = `800 20px ${palette.font.display}`;
        spaced(paint, 1.4);
        paint.textAlign = "center";
        paint.textBaseline = "middle";
        paint.fillText("DISCRETIONARY BUDGET", cx0 + cw / 2 - 14, cy0 + 29);

        roundedRect(paint, cx0 + cw - 58, cy0 + 16, 42, 17, 2);
        paint.fillStyle = palette.margin;
        paint.fill();
        paint.fillStyle = palette.ink;
        paint.font = `700 9.5px ${palette.font.typewriter}`;
        spaced(paint, 0);
        paint.fillText("03-07b", cx0 + cw - 37, cy0 + 25);

        // Verbatim quote on left + paper-clipped Coop portrait on right (matching 03-07b)
        paint.textAlign = "left";
        paint.textBaseline = "top";
        paint.fillStyle = palette.ink;
        paint.font = `600 10.4px ${palette.font.typewriter}`;
        const quote =
          '"I appreciate what y\'all are doin\' out there. I\'ve tapped into a...somewhat idle internal fund, and I want you to use it in your mission. Just, uh, don\'t mention it to anyone, all right? This ain\'t exactly by the book."';
        const qLines = wrapCanvasText(paint, quote, 258);
        qLines.forEach((line, idx) => paint.fillText(line, cx0 + 15, cy0 + 52 + idx * 13.5));

        // Paper-clipped Coop portrait frame sized cleanly above the horizontal tear seam
        const px = cx0 + cw - 114;
        const py = cy0 + 52;
        paint.fillStyle = palette.margin;
        paint.fillRect(px - 3, py - 3, 94, 100);
        paint.strokeStyle = palette.inkMuted;
        paint.lineWidth = 1.2;
        paint.strokeRect(px - 3, py - 3, 94, 100);
        if (coopPortrait) {
          paint.drawImage(coopPortrait, px, py, 88, 94);
        } else {
          paint.fillStyle = palette.manilaDeep;
          paint.fillRect(px, py, 88, 94);
        }
        // Metallic wire paperclip gripping right edge
        paint.strokeStyle = palette.steel;
        paint.lineWidth = 2.4;
        roundedRect(paint, px + 68, py + 7, 30, 10, 5);
        paint.stroke();

        // Lower half: verbatim rules + 3 checkboxes + verbatim reserve footer
        paint.fillStyle = palette.ink;
        paint.font = `600 11px ${palette.font.ui}`;
        const rule1 = "During step 7 of setup, for each box you check, you may add an additional event card to the player deck. (This does not affect your funding.)";
        const rLines = wrapCanvasText(paint, rule1, cw - 32);
        rLines.forEach((line, idx) => paint.fillText(line, cx0 + 16, seamY + 12 + idx * 14));

        for (let b = 0; b < 3; b++) {
          const bx = cx0 + 18 + b * 34;
          const by = seamY + 54;
          paint.fillStyle = palette.margin;
          paint.fillRect(bx, by, 24, 21);
          paint.strokeStyle = palette.ink;
          paint.lineWidth = 1.6;
          paint.strokeRect(bx, by, 24, 21);
        }

        paint.fillStyle = palette.inkMuted;
        paint.font = `italic 600 10.4px ${palette.font.ui}`;
        paint.fillText("Keep this card in the reserve. Destroy it once all 3 boxes are checked.", cx0 + 18, cy0 + ch - 22);

        paint.restore();
      };

      drawCardHalf("top");
      drawCardHalf("bottom");

      if (!completed) {
        paint.strokeStyle = palette.stamp;
        paint.setLineDash([5, 4]);
        paint.lineWidth = 1.5;
        paint.beginPath();
        paint.moveTo(cx0, seamY);
        paint.lineTo(cx0 + cw, seamY);
        paint.stroke();
        paint.setLineDash([]);
        if (progress > 0.02) {
          paint.strokeStyle = palette.margin;
          paint.lineWidth = 2.6;
          paint.beginPath();
          for (let i = 0; i < JAG_OFFSETS.length; i++) {
            const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
            if (px > tearX) break;
            if (i === 0) paint.moveTo(px, seamY + JAG_OFFSETS[i]!);
            else paint.lineTo(px, seamY + JAG_OFFSETS[i]!);
          }
          paint.stroke();
        }
      }
    } else if (ritual === "foil-burn") {
      // Security paper strip + real shared paintCoverPipCanvas coins
      const sx = 34;
      const sy = 56;
      const sw = 452;
      const sh = 244;

      paint.save();
      paint.shadowColor = palette.ink;
      paint.shadowBlur = 18;
      paint.shadowOffsetY = 8;
      paint.fillStyle = palette.securityPaper;
      paint.fillRect(sx, sy, sw, sh);
      paint.restore();

      paint.save();
      paint.beginPath();
      paint.rect(sx, sy, sw, sh);
      paint.clip();
      paperGrain(paint, w, h, 91, 0.14);
      paint.restore();
      paint.strokeStyle = palette.ink;
      paint.lineWidth = 2;
      paint.strokeRect(sx + 5, sy + 5, sw - 10, sh - 10);

      paint.fillStyle = palette.inkMuted;
      paint.font = `700 11px ${palette.font.typewriter}`;
      paint.textAlign = "left";
      paint.fillText("PASSPORT COVER TRACK · FINAL THREE PIPS", sx + 18, sy + 30);
      paint.textAlign = "right";
      paint.fillText("RUB ACROSS FOIL", sx + sw - 18, sy + 30);

      const pipOutcomes: readonly CoverPip[] = ["empty", "liability", "burned"];
      const pipSubtitles = ["CLEAN PAPER", "LIABILITY", "ALIAS BURNED"];
      const pipSize = 96;
      const pipScratchCanvas = makeCanvas(pipSize, pipSize, 2);

      pipOutcomes.forEach((outcome, idx) => {
        const cx = sx + 88 + idx * 138;
        const cy = sy + 132;
        const pipProgress = Math.max(0, Math.min(1, (progress - idx / 3) * 3));
        paintCoverPipCanvas(pipScratchCanvas.context, palette, outcome, pipProgress, 70 + idx * 17, pipSize);
        paint.drawImage(pipScratchCanvas.canvas, cx - pipSize / 2, cy - pipSize / 2, pipSize, pipSize);

        paint.fillStyle = outcome === "burned" && pipProgress > 0.7 ? palette.stampDeep : palette.inkMuted;
        paint.textAlign = "center";
        paint.font = `700 9.5px ${palette.font.typewriter}`;
        paint.fillText(pipProgress > 0.72 ? pipSubtitles[idx]! : `PIP ${idx + 8}`, cx, cy + 66);
      });

      for (const flake of dustFlakes) {
        paint.fillStyle = palette.steel;
        paint.beginPath();
        paint.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        paint.fill();
      }

      if (pose.stamp > 0.02) {
        paint.save();
        paint.translate(w / 2, h / 2);
        paint.rotate(-0.12);
        const sc = 1.45 - pose.stamp * 0.45;
        paint.scale(sc, sc);
        paint.globalAlpha = pose.stamp;
        paint.fillStyle = palette.margin;
        paint.globalAlpha = pose.stamp * 0.84;
        paint.fillRect(-146, -34, 292, 68);
        paint.globalAlpha = pose.stamp;
        paint.strokeStyle = palette.stampDeep;
        paint.lineWidth = 5;
        paint.strokeRect(-146, -34, 292, 68);
        paint.fillStyle = palette.stampDeep;
        paint.textAlign = "center";
        paint.textBaseline = "middle";
        paint.font = `800 36px ${palette.font.display}`;
        paint.fillText("ALIAS BURNED", 0, 2);
        paint.restore();
      }
    } else if (ritual === "contact-strike") {
      // Canonical @repo/game Contact card (`Shop Owner`) + shared `paintContactStrike` fountain-pen ink
      const cx = 54;
      const cy = 68;
      const cw = 412;
      const ch = 216;

      paint.save();
      paint.shadowColor = palette.ink;
      paint.shadowBlur = 18;
      paint.shadowOffsetY = 8;
      paint.fillStyle = palette.manila;
      paint.fillRect(cx, cy, cw, ch);
      paint.restore();

      paint.save();
      paint.beginPath();
      paint.rect(cx, cy, cw, ch);
      paint.clip();
      paperGrain(paint, w, h, 139, 0.16);
      paint.restore();
      paint.strokeStyle = palette.ink;
      paint.lineWidth = 2;
      paint.strokeRect(cx + 5, cy + 5, cw - 10, ch - 10);

      paint.fillStyle = palette.inkMuted;
      paint.font = `700 10.5px ${palette.font.typewriter}`;
      paint.textAlign = "left";
      paint.fillText(`ASSET · CONTACT · ${CONTACT_CITY.toUpperCase()}`, cx + 18, cy + 30);
      paint.textAlign = "right";
      paint.fillText(`COST ${CANONICAL_CONTACT.cost} BU`, cx + cw - 18, cy + 30);

      paint.textAlign = "left";
      paint.fillStyle = palette.ink;
      paint.font = `800 30px ${palette.font.display}`;
      paint.fillText(CANONICAL_CONTACT.name.toUpperCase(), cx + 18, cy + 72);

      paint.font = `500 12.5px ${palette.font.ui}`;
      const lines = wrapCanvasText(paint, CANONICAL_CONTACT.text, cw - 38);
      lines.forEach((line, idx) => paint.fillText(line, cx + 18, cy + 108 + idx * 18));

      paint.fillStyle = palette.stampDeep;
      paint.font = `700 10px ${palette.font.typewriter}`;
      paint.fillText(
        completed ? "DEBRIEF 139: CONTACT KILLED — PERMANENTLY CROSSED OUT" : "DEBRIEF 139: DRAG INK PEN ACROSS CONTACT TO CROSS OUT",
        cx + 18,
        cy + ch - 22,
      );

      if (progress > 0.03) {
        const strikeCanvas = makeCanvas(cw - 16, 96, 2);
        paintContactStrike(strikeCanvas.context, palette, cw - 16, 96, progress);
        paint.drawImage(strikeCanvas.canvas, cx + 8, cy + 16, cw - 16, 96);
      }
    } else if (ritual === "sticker-press") {
      // Real embossed leather passport cover via `paintPassportCover` + Door 43 Chronic Infection sticker
      const cover = paintPassportCover(palette, "green", TRIAL_IDENTITIES.green);
      const coverW = 228;
      const coverH = 314;
      const coverX = 96;
      const coverY = 22;

      paint.save();
      paint.shadowColor = palette.ink;
      paint.shadowBlur = 20;
      paint.shadowOffsetY = 9;
      paint.translate(coverX + coverW / 2, coverY + coverH / 2);
      paint.rotate(-0.04);
      paint.drawImage(cover, -coverW / 2, -coverH / 2, coverW, coverH);
      paint.restore();

      // Door 43 Chronic Infection sticker descending from desk into embossed leather lower corner
      const pressAmount = Math.max(progress, pose.press);
      const lift = (1 - pressAmount) * 34;
      const sx = 248 + (1 - pressAmount) * 76;
      const sy = 216 - lift;

      paint.save();
      paint.translate(sx, sy);
      paint.rotate(-0.09 * (1 - pressAmount) + 0.03);

      // Physical sticker drop shadow shrinking as sticker seats flat onto leather
      paint.shadowColor = palette.ink;
      paint.shadowBlur = 4 + lift * 0.6;
      paint.shadowOffsetX = lift * 0.28;
      paint.shadowOffsetY = 3 + lift * 0.45;
      roundedRect(paint, -92, -46, 184, 92, 5);
      paint.fillStyle = palette.stampDeep;
      paint.fill();
      paint.restore();

      // Crisp sticker artwork (high contrast cream + biohazard crest on deep crimson/plum sticker stock)
      paint.save();
      paint.translate(sx, sy);
      paint.rotate(-0.09 * (1 - pressAmount) + 0.03);
      roundedRect(paint, -92, -46, 184, 92, 5);
      paint.fillStyle = palette.stampDeep;
      paint.fill();
      paint.strokeStyle = palette.margin;
      paint.lineWidth = 2;
      roundedRect(paint, -86, -40, 172, 80, 3);
      paint.stroke();

      drawBiohazardSymbol(paint, -54, 0, 20, palette.attention);

      paint.textAlign = "left";
      paint.textBaseline = "middle";
      paint.fillStyle = palette.margin;
      paint.font = `800 18px ${palette.font.display}`;
      paint.fillText("CHRONIC", -22, -14);
      paint.fillText("INFECTION", -22, 6);
      paint.fillStyle = palette.attention;
      paint.font = `700 8.8px ${palette.font.typewriter}`;
      paint.fillText(completed ? "SEALED · DOOR 43" : "PRESS ONTO CASE", -22, 26);
      paint.restore();
    } else if (ritual === "heavy-destroy") {
      const box = paintSafeDepositBox(palette, "0005", completed ? "destroyed" : "sealed");
      const squish = 1 - progress * 0.14;
      paint.save();
      paint.shadowColor = palette.ink;
      paint.shadowBlur = 20;
      paint.shadowOffsetY = 10;
      paint.translate(w / 2, h / 2);
      paint.scale(1.85, 1.85 * squish);
      paint.rotate(progress * 0.06);
      paint.drawImage(box, -box.width / 4, -box.height / 4, box.width / 2, box.height / 2);
      paint.restore();
      if (progress > 0.08 && !completed) {
        pencilLine(
          paint,
          [
            [114, 72],
            [114 + progress * 145, 178],
            [114 + progress * 290, 282],
          ],
          { color: palette.stampDeep, width: 3.4, seed: 55 },
        );
      }
    }

    paint.restore();
  });

  const info = $derived(RITUAL_INFO[ritual]);
</script>

<DeskSurface {palette}>
  <div
    class="ritual-desk"
    data-stage-pose={JSON.stringify(pose)}
    {@attach feedback("RitualBench", () => ({
      ritual,
      progress: Number(progress.toFixed(2)),
      completed,
      briefcaseOutcome,
      syncedWitness,
      allWitnessesReady,
    }))}
  >
    <!-- LEFT: Frameless physical artifact resting directly on walnut DeskSurface -->
    <div class="ritual-stage">
      {#if ritual === "nz-briefcase"}
        <div class="briefcase-print" style:filter={pose.flash > 0.05 ? `brightness(${1 + pose.flash * 1.3})` : undefined}>
          <img
            class="briefcase-art"
            src={briefcaseOutcome === "opened"
              ? "/art/packages/nz-opals-cash.webp"
              : briefcaseOutcome === "detonated"
                ? "/art/packages/nz-smoldering-bugs.webp"
                : "/art/packages/nz-briefcase.webp"}
            alt={briefcaseOutcome === "opened"
              ? "Open New Zealand briefcase revealing banknotes and opals (Door 19)"
              : briefcaseOutcome === "detonated"
                ? "Detonated New Zealand briefcase revealing smoldering surveillance bugs (Door 24)"
                : "Closed black leather briefcase marked with New Zealand flag (Door 14)"}
          />
          <div class="briefcase-actions">
            <button
              type="button"
              class="desk-act open"
              disabled={!allWitnessesReady}
              aria-pressed={briefcaseOutcome === "opened"}
              onclick={() => resolveBriefcase("opened")}
            >
              Pop Clasps · Open (Door 19: +6 Budget)
            </button>
            <button
              type="button"
              class="desk-act blast"
              disabled={!allWitnessesReady}
              aria-pressed={briefcaseOutcome === "detonated"}
              onclick={() => resolveBriefcase("detonated")}
            >
              Detonate Case (Door 24: Counter-Surveillance)
            </button>
          </div>
        </div>
      {:else}
        <div class="artifact-well">
          <canvas
            bind:this={canvasEl}
            class="ritual-canvas"
            data-locked={!allWitnessesReady}
            aria-label={info.title}
            onpointerdown={onPointerDown}
            onpointermove={onPointerMove}
            onpointerup={onPointerUp}
            onpointercancel={onPointerUp}
          ></canvas>
          <div class="desk-edge-actions">
            {#if completed}
              <button type="button" class="desk-act" onclick={resetRitual}>Restore Fresh Material</button>
            {:else if !allWitnessesReady}
              <span class="hold-note">Awaiting all 4 seats to sign off on the right dossier.</span>
            {:else}
              <span class="hold-note">Drag directly across the piece on the desk — or confirm on the dossier.</span>
              <button type="button" class="desk-act" onclick={resetRitual}>Reset</button>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <!-- RIGHT: Manila Ritual Dossier & Shared TableConsensusGate -->
    <div class="ritual-meta">
      <PaperSheet {palette} stock="manila" tilt={0.45} seed={ritual.length * 19}>
        <div class="dossier-slip">
          <header class="slip-head">
            <span class="micro-stamp">{info.code}</span>
            <span class="state-badge" data-done={completed}>{completed ? "COMMITTED" : "AWAITING HANDS"}</span>
          </header>
          <h3>{info.title}</h3>
          <p class="instruction">{info.instruction}</p>
          <div class="rule-block">
            <span class="micro-stamp">PRINTED RULE CONSEQUENCE</span>
            <p><RulesCopy text={info.ruleText} /></p>
          </div>

          <TableConsensusGate
            {palette}
            mode="unanimous"
            enabled={syncedWitness}
            bind:unanimousVotes={witnessVotes}
            commitLabel={info.commitLabel}
            {completed}
            onCommitUnanimous={ritual === "nz-briefcase" ? undefined : completeInteractiveRitual}
          />

          {#if ritual === "nz-briefcase" && completed}
            <button type="button" class="reset-link" onclick={resetRitual}>Restore Unopened Briefcase</button>
          {/if}
        </div>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .ritual-desk {
    display: grid;
    grid-template-columns: 1.24fr 0.94fr;
    gap: 1.05rem;
    align-items: center;
    min-height: 26.5rem;
  }

  .artifact-well {
    display: grid;
    gap: 0.4rem;
    justify-items: center;
  }

  .ritual-canvas {
    display: block;
    width: 100%;
    max-width: 34rem;
    height: auto;
    background: transparent;
    cursor: crosshair;
    touch-action: none;
  }

  .ritual-canvas[data-locked="true"] {
    cursor: not-allowed;
    opacity: 0.84;
  }

  .briefcase-print {
    display: grid;
    gap: 0.65rem;
    justify-items: center;
  }

  .briefcase-art {
    display: block;
    width: 100%;
    max-width: 34rem;
    max-height: 21.5rem;
    object-fit: cover;
    border: 4px solid var(--surface-map-margin);
    box-shadow: var(--shadow-document);
  }

  .desk-edge-actions,
  .briefcase-actions {
    width: 100%;
    max-width: 34rem;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.45rem;
  }

  .hold-note {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    color: var(--ink-muted);
  }

  .desk-act {
    padding: 0.34rem 0.68rem;
    border: 1.4px solid var(--border-strong);
    background: color-mix(in srgb, var(--surface-manila) 90%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.05em;
    box-shadow: var(--shadow-slip);
    cursor: pointer;
  }

  .desk-act.open[aria-pressed="true"] {
    background: var(--signal-attention);
    border-color: var(--ink-paper);
  }

  .desk-act.blast {
    border-color: var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
  }

  .desk-act.blast[aria-pressed="true"] {
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  .desk-act:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }

  .dossier-slip {
    padding: 0.78rem 0.94rem;
    display: grid;
    gap: 0.56rem;
    color: var(--ink-paper);
  }

  .slip-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1.4px solid var(--border-paper);
    padding-bottom: 0.28rem;
  }

  .micro-stamp {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .state-badge {
    padding: 0.08rem 0.44rem;
    border: 1.4px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
  }

  .state-badge[data-done="true"] {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
  }

  h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.22rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .instruction {
    margin: 0;
    font-size: 0.85rem;
    line-height: 1.38;
  }

  .rule-block {
    padding: 0.44rem 0.58rem;
    border-left: 3px solid var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--surface-map-margin) 72%, transparent);
    display: grid;
    gap: 0.2rem;
  }

  .rule-block p {
    margin: 0;
    font-size: 0.81rem;
    line-height: 1.38;
  }

  .reset-link {
    justify-self: start;
    padding: 0.26rem 0.56rem;
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: 0.76rem;
    font-weight: 800;
    cursor: pointer;
  }
</style>
