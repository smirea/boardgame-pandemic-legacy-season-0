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
  import TracedIcon from "#lib/symbols/TracedIcon.svelte";
  import type { TracedIconId } from "#lib/symbols/tracedIcons.generated.ts";

  export type RitualKind =
    | "card-tear"
    | "foil-burn"
    | "contact-strike"
    | "sticker-press"
    | "nz-briefcase"
    | "heavy-destroy";

  export type DestructionWeapon = "hands" | "scissors" | "shredder" | "match" | "acid";

  const WEAPONS: readonly { id: DestructionWeapon; icon: TracedIconId; label: string; verb: string }[] = [
    { id: "hands", icon: "weapon-hands", label: "Bare Hands", verb: "Rip Apart" },
    { id: "scissors", icon: "weapon-scissors", label: "Shears", verb: "Slice Clean" },
    { id: "shredder", icon: "weapon-shredder", label: "Shredder", verb: "Shred Strips" },
    { id: "match", icon: "weapon-match", label: "Match", verb: "Incinerate" },
    { id: "acid", icon: "weapon-acid", label: "Acid Flask", verb: "Dissolve" },
  ];

  export type LiveRitualProps = {
    code?: string;
    title?: string;
    ruleText?: string;
    commitLabel?: string;
    contactName?: string;
    contactCity?: string;
    report?: { number: number; text: string };
    seats?: readonly PassportColor[];
    allowedSeat?: PassportColor | null;
    syncedVotes?: Record<PassportColor, boolean>;
    onToggleVote?: (seat: PassportColor, next: boolean) => void;
    oncommit: (outcome?: "open" | "blow-up" | "ignore") => void;
    onignore?: () => void;
    onstepaside?: () => void;
  };

  let {
    palette,
    ritual = "card-tear",
    syncedWitness = true,
    live,
  }: {
    palette: Palette;
    ritual?: RitualKind;
    syncedWitness?: boolean;
    live?: LiveRitualProps;
  } = $props();

  const CANONICAL_CONTACT = pack.assetById["shop-owner"]!;
  const CONTACT_CITY = "Leningrad";

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let coopPortrait = $state<HTMLImageElement | null>(null);
  let dragging = $state(false);
  let progress = $state(0);
  let completed = $state(false);
  let weapon = $state<DestructionWeapon>("scissors");
  let burnHits = $state<{ x: number; y: number; r: number; seed: number }[]>([]);
  let cutY = $state(194);
  let briefcaseOutcome = $state<"closed" | "opened" | "detonated">("closed");
  let witnessVotes = $state<Record<PassportColor, boolean>>({
    green: true,
    black: true,
    pink: true,
    white: true,
  });

  const isDestructionRitual = $derived(ritual === "card-tear" || ritual === "heavy-destroy");
  const activeWeaponMeta = $derived(WEAPONS.find((w) => w.id === weapon) ?? WEAPONS[0]!);

  const JAG_OFFSETS = Array.from({ length: 21 }, (_, i) => Math.sin(i * 2.13 + 0.6) * 7.5 + Math.cos(i * 4.1) * 3.5);
  let dustFlakes = $state<{ x: number; y: number; r: number }[]>([]);

  const stage = new Stage();
  stage.add("ritual", { split: 0, stamp: 0, flash: 0, press: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(detachRaf);

  const pose = $derived(stage.poses.ritual ?? { split: 0, stamp: 0, flash: 0, press: 0 });
  const effectiveWitnessVotes = $derived(live?.syncedVotes ?? witnessVotes);
  const allWitnessesReady = $derived.by(() => {
    if (!syncedWitness) return true;
    const seatList = live?.seats ?? (["green", "black", "pink", "white"] as const);
    return seatList.every((s) => effectiveWitnessVotes[s]);
  });

  onMount(() => {
    const img = new Image();
    img.src = "/art/characters/coop.webp";
    img.onload = () => {
      coopPortrait = img;
    };
    if (live && ritual === "nz-briefcase") {
      soundscape.playFoley("briefcase-knock");
    }
  });

  export function resetRitual() {
    dragging = false;
    progress = 0;
    completed = false;
    briefcaseOutcome = "closed";
    dustFlakes = [];
    burnHits = [];
    cutY = 194;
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
    { code: string; title: string; ruleText: string; commitLabel: string }
  > = {
    "card-tear": {
      code: "MAY · CHANGE OF COMMAND",
      title: "Destroy Discretionary Budget",
      ruleText: "Keep this card in the reserve. Destroy it once all 3 boxes are checked — or immediately when Dr. Morris's May directive orders its destruction.",
      commitLabel: "Destroy Card",
    },
    "foil-burn": {
      code: "COVER TRACK · FINAL 3 PIPS",
      title: "Cover Foil & Burned Alias",
      ruleText: "When your final cover pip reveals the flame, discard your hand, return to Washington, and take a Temporary Alias next turn.",
      commitLabel: "Burn Compromised Alias",
    },
    "contact-strike": {
      code: "NOVEMBER · DEBRIEF 139",
      title: "Cross Out Murdered Contact",
      ruleText: "Choose one contact on any alias and cross it out. That contact is dead and can no longer be used.",
      commitLabel: "Cross Out Contact",
    },
    "sticker-press": {
      code: "SEPTEMBER · DEBRIEF 105 · DOOR 43",
      title: "Chronic Infection Sticker",
      ruleText: "Place a Chronic Infection sticker onto your shared passport case. Relapse forces extra Symptom cards.",
      commitLabel: "Seal Sticker onto Leather",
    },
    "nz-briefcase": {
      code: "ANYTIME · DOOR 14",
      title: "The New Zealand Briefcase",
      ruleText: "A knock at the door. Nobody there. Just a black briefcase marked with the New Zealand flag. Leave it in reserve or decide its fate now.",
      commitLabel: "Confirm Briefcase Order",
    },
    "heavy-destroy": {
      code: "NOVEMBER · SAFE DEPOSIT BOX 0005",
      title: "Destroy Unopened Box 0005",
      ruleText: "On the CIA branch at the end of November, destroy Safe Deposit Box 0005 without opening it.",
      commitLabel: "Destroy Box 0005 Unopened",
    },
  };

  function weaponFoley(): "paper-rip" | "weapon-shears" | "weapon-shredder" | "weapon-match" | "weapon-acid" {
    if (weapon === "match") return "weapon-match";
    if (weapon === "acid") return "weapon-acid";
    if (weapon === "shredder") return "weapon-shredder";
    if (weapon === "scissors") return "weapon-shears";
    return "paper-rip";
  }

  let liveCommitTimer: ReturnType<typeof setTimeout> | null = null;
  onDestroy(() => {
    if (liveCommitTimer) clearTimeout(liveCommitTimer);
  });

  function scheduleLiveCommit(outcome?: "open" | "blow-up" | "ignore", delayMs = 460) {
    if (!live) return;
    if (liveCommitTimer) clearTimeout(liveCommitTimer);
    liveCommitTimer = setTimeout(() => {
      liveCommitTimer = null;
      live.oncommit(outcome);
    }, delayMs);
  }

  function completeInteractiveRitual() {
    if (completed || !allWitnessesReady) return;
    completed = true;
    progress = 1;
    if (ritual === "card-tear") {
      if (!live?.report || weapon !== "hands") soundscape.playFoley(weaponFoley());
      stage.play({
        name: `${activeWeaponMeta.verb} card across desk`,
        steps: [{ move: "ritual", to: { split: 1, stamp: 1 }, ms: 380, ease: "toss" }],
      });
      scheduleLiveCommit(undefined, 480);
    } else if (ritual === "foil-burn") {
      soundscape.playFoley("stamp-thump");
      stage.play({
        name: "Slam ALIAS BURNED stamp onto compromised cover track",
        steps: [{ move: "ritual", to: { stamp: 1 }, ms: 220, ease: "drop" }],
      });
      scheduleLiveCommit(undefined, 420);
    } else if (ritual === "contact-strike") {
      if (!live) soundscape.playFoley("contact-strike");
      stage.play({
        name: "Strike through murdered Contact in fountain-pen ink",
        steps: [{ move: "ritual", to: { stamp: 1 }, ms: 180, ease: "snap" }],
      });
      scheduleLiveCommit(undefined, 440);
    } else if (ritual === "sticker-press") {
      soundscape.playFoley("sticker-press");
      stage.play({
        name: "Press Chronic Infection sticker permanently onto leather cover",
        steps: [{ move: "ritual", to: { press: 1 }, ms: 240, ease: "drop" }],
      });
      scheduleLiveCommit(undefined, 440);
    } else if (ritual === "heavy-destroy") {
      soundscape.playFoley(weaponFoley());
      stage.play({
        name: `${activeWeaponMeta.verb} unopened Safe Deposit Box 0005`,
        steps: [{ move: "ritual", to: { split: 1, stamp: 1 }, ms: 340, ease: "drop" }],
      });
      scheduleLiveCommit(undefined, 500);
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
    const px = nx * 520;
    const py = ny * 356;

    if (ritual === "card-tear" || ritual === "heavy-destroy") {
      if (weapon === "match" || weapon === "acid") {
        const last = burnHits[burnHits.length - 1];
        const dist = last ? Math.hypot(px - last.x, py - last.y) : 999;
        if (dist > 14) {
          burnHits = [
            ...burnHits.slice(-18),
            { x: px, y: py, r: 22 + Math.min(34, burnHits.length * 2.4), seed: px * 0.13 + py * 0.07 },
          ];
          soundscape.playFoley(weapon === "acid" ? "foil-scratch" : "paper-slide");
        } else if (last) {
          burnHits = burnHits.map((h, i) => (i === burnHits.length - 1 ? { ...h, r: Math.min(72, h.r + 3.5) } : h));
        }
        progress = Math.min(1, progress + 0.075);
        if (progress >= 0.78) completeInteractiveRitual();
      } else if (weapon === "shredder") {
        const next = Math.max(progress, Math.min(1, (ny - 0.14) / 0.68));
        const bumped = Math.min(1, Math.max(next, progress + 0.065));
        if (bumped > progress + 0.04) soundscape.playFoley("foil-scratch");
        progress = bumped;
        if (progress >= 0.78) completeInteractiveRitual();
      } else {
        if (ritual === "card-tear") {
          cutY = Math.max(96, Math.min(266, py));
          const next = Math.max(progress, Math.min(1, (nx - 0.14) / 0.72));
          if (next > progress + 0.05) soundscape.playFoley("paper-slide");
          progress = next;
          if (progress >= 0.76) completeInteractiveRitual();
        } else {
          progress = Math.min(1, progress + 0.085);
          if (progress >= 0.82) completeInteractiveRitual();
        }
      }
    } else if (ritual === "foil-burn") {
      const gain = progress > 0.45 ? 0.036 : 0.058;
      progress = Math.min(1, progress + gain);
      dustFlakes = [
        ...dustFlakes.slice(-26),
        { x: px + (Math.random() - 0.5) * 18, y: py + (Math.random() - 0.5) * 14, r: 1.4 + Math.random() * 2.2 },
      ];
      if (Math.random() < 0.35) soundscape.playFoley("foil-scratch");
      if (progress >= 0.94) completeInteractiveRitual();
    } else if (ritual === "contact-strike") {
      progress = Math.min(1, Math.max(progress, (nx - 0.14) / 0.72));
      if (progress >= 0.78) completeInteractiveRitual();
    } else if (ritual === "sticker-press") {
      progress = Math.min(1, progress + 0.08);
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
    scheduleLiveCommit(choice === "opened" ? "open" : "blow-up", 550);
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
      const cx0 = 26;
      const cy0 = 20;
      const cw = 468;
      const ch = 316;
      const seamY = weapon === "scissors" ? cutY : 206;
      const activeProg = Math.max(progress, pose.split);
      const sep = pose.split * 22;
      const rot = pose.split * (weapon === "scissors" ? 0.032 : 0.055);
      const tearX = cx0 + 20 + activeProg * (cw - 40);

      const paintDocument = (ctx: CanvasRenderingContext2D) => {
        ctx.fillStyle = palette.securityPaper;
        ctx.fillRect(cx0, cy0, cw, ch);
        paperGrain(ctx, w, h, 307, 0.14);

        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx0 + 5, cy0 + 5, cw - 10, ch - 10);

        ctx.fillStyle = palette.referenceCard;
        ctx.fillRect(cx0 + 11, cy0 + 11, cw - 22, 34);
        ctx.fillStyle = palette.margin;
        ctx.font = `800 21px ${palette.font.display}`;
        spaced(ctx, 1.4);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(live?.report ? `FIELD REPORT  /  ${live.report.number}` : "DISCRETIONARY BUDGET", cx0 + cw / 2, cy0 + 28);
        spaced(ctx, 0);

        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle = palette.ink;
        if (live?.report) {
          ctx.font = `400 16px ${palette.font.typewriter}`;
          wrapCanvasText(ctx, live.report.text, cw - 40).forEach((line, i) =>
            ctx.fillText(line, cx0 + 20, cy0 + 62 + i * 21),
          );
          return;
        }
        ctx.font = `600 15px ${palette.font.ui}`;
        const quote =
          '"I\'ve tapped into an idle internal fund for your mission. Just don\'t mention it to anyone—this ain\'t by the book."';
        const qLines = wrapCanvasText(ctx, quote, 320);
        qLines.forEach((line, idx) => ctx.fillText(line, cx0 + 16, cy0 + 54 + idx * 19));

        const px = cx0 + cw - 114;
        const py = cy0 + 54;
        ctx.fillStyle = palette.margin;
        ctx.fillRect(px - 3, py - 3, 96, 102);
        ctx.strokeStyle = palette.inkMuted;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(px - 3, py - 3, 96, 102);
        if (coopPortrait) {
          ctx.drawImage(coopPortrait, px, py, 90, 96);
        } else {
          ctx.fillStyle = palette.manilaDeep;
          ctx.fillRect(px, py, 90, 96);
        }
        ctx.strokeStyle = palette.steel;
        ctx.lineWidth = 2.4;
        roundedRect(ctx, px + 68, py + 7, 30, 10, 5);
        ctx.stroke();

        ctx.fillStyle = palette.ink;
        ctx.font = `600 15.2px ${palette.font.ui}`;
        const rule1 =
          "During setup, check 1 box to add an extra Event card to the Player deck (does not affect funding).";
        const rLines = wrapCanvasText(ctx, rule1, cw - 32);
        rLines.forEach((line, idx) => ctx.fillText(line, cx0 + 16, cy0 + 162 + idx * 19.5));

        for (let b = 0; b < 3; b++) {
          const bx = cx0 + 18 + b * 36;
          const by = cy0 + 228;
          ctx.fillStyle = palette.margin;
          ctx.fillRect(bx, by, 25, 22);
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(bx, by, 25, 22);
        }

        ctx.fillStyle = palette.inkMuted;
        ctx.font = `italic 600 14.8px ${palette.font.ui}`;
        ctx.fillText("Keep in reserve. Destroy once all 3 boxes are checked.", cx0 + 18, cy0 + ch - 30);
      };

      if (weapon === "shredder") {
        // Keep the Discretionary Budget intact until dragged into the shredder blades; keep shredded ribbons 100% unclipped inside canvas.
        const shredCy0 = 26;
        const shredCh = 284;
        const paintShredBudget = (ctx: CanvasRenderingContext2D) => {
          ctx.save();
          ctx.translate(0, shredCy0);
          ctx.scale(1, shredCh / ch);
          ctx.translate(0, -cy0);
          paintDocument(ctx);
          ctx.restore();
        };

        if (activeProg <= 0.015) {
          paint.save();
          paint.shadowColor = palette.ink;
          paint.shadowBlur = 12;
          paint.shadowOffsetY = 5;
          paint.fillStyle = palette.securityPaper;
          paint.fillRect(cx0, shredCy0, cw, shredCh);
          paint.restore();
          paint.save();
          paint.beginPath();
          paint.rect(cx0, shredCy0, cw, shredCh);
          paint.clip();
          paintShredBudget(paint);
          paint.restore();
        } else {
          const strips = 12;
          const sw = cw / strips;
          for (let s = 0; s < strips; s++) {
            const drop = activeProg * (14 + ((s * 7) % 14));
            const sway = activeProg * ((s % 2 === 0 ? -1 : 1) * (2.2 + (s % 3)));
            const sx = cx0 + s * sw;
            paint.save();
            paint.translate(sway, drop);
            paint.shadowColor = palette.ink;
            paint.shadowBlur = 8;
            paint.shadowOffsetY = 4;
            paint.fillStyle = palette.securityPaper;
            paint.fillRect(sx + 0.6, shredCy0, sw - 1.4, shredCh);
            paint.restore();

            paint.save();
            paint.translate(sway, drop);
            paint.beginPath();
            paint.rect(sx + 0.6, shredCy0, sw - 1.4, shredCh);
            paint.clip();
            paintShredBudget(paint);
            paint.restore();
          }
        }
        // Brushed steel shredder jaw housing seated flush along the top border (clear of card title)
        paint.save();
        paint.shadowColor = palette.ink;
        paint.shadowBlur = 12;
        paint.shadowOffsetY = 4;
        paint.fillStyle = palette.referenceCard;
        roundedRect(paint, cx0 - 16, shredCy0 - 21, cw + 32, 22, 5);
        paint.fill();
        paint.strokeStyle = palette.steel;
        paint.lineWidth = 2;
        paint.stroke();
        paint.fillStyle = palette.steel;
        for (let t = 0; t < 12; t++) {
          paint.fillRect(cx0 + t * (cw / 12) + 4, shredCy0 - 5, cw / 12 - 8, 3.5);
        }
        paint.restore();
      } else if (weapon === "match" || weapon === "acid") {
        // Paint card onto an offscreen canvas via the shared painter so `destination-out` exposes real walnut wood!
        const cardBuf = makeCanvas(w, h, dpr);
        const cp = cardBuf.context;
        cp.save();
        cp.beginPath();
        cp.rect(cx0, cy0, cw, ch);
        cp.clip();
        paintDocument(cp);

        if (activeProg > 0.02 || burnHits.length > 0) {
          const defaultHoles =
            weapon === "match"
              ? [
                  { x: cx0 + cw * 0.52, y: cy0 + ch * 0.52, r: activeProg * 96, seed: 1.2 },
                  { x: cx0 + cw * 0.34, y: cy0 + ch * 0.44, r: Math.max(0, activeProg - 0.14) * 74, seed: 2.7 },
                ]
              : [
                  { x: cx0 + cw * 0.38, y: cy0 + ch * 0.52, r: activeProg * 68, seed: 0.9 },
                  { x: cx0 + cw * 0.62, y: cy0 + ch * 0.46, r: Math.max(0, activeProg - 0.1) * 74, seed: 2.3 },
                ];
          const holes =
            burnHits.length > 0
              ? burnHits.map((h) => ({ x: h.x, y: h.y, r: h.r * (0.75 + activeProg * 0.75), seed: h.seed }))
              : defaultHoles;

          const traceOn = (ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, seed: number) => {
            const pts = 28;
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
              const a = (i / pts) * Math.PI * 2;
              const wobble =
                1 +
                0.17 * Math.sin(a * 3 + seed) +
                0.12 * Math.cos(a * 5 - seed * 1.4) +
                0.06 * Math.sin(a * 8 + seed * 0.7);
              const r = radius * wobble;
              const hx = cx + Math.cos(a) * r;
              const hy = cy + Math.sin(a) * r * 0.86;
              if (i === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.closePath();
          };

          // 1. Soot / dark acid soak halo
          for (const hole of holes) {
            if (hole.r <= 2) continue;
            traceOn(cp, hole.x, hole.y, hole.r + 12, hole.seed);
            cp.fillStyle = weapon === "match" ? palette.ink : palette.medusa;
            cp.globalAlpha = 0.68;
            cp.fill();
            traceOn(cp, hole.x, hole.y, hole.r + 4.5, hole.seed);
            cp.fillStyle = weapon === "match" ? palette.attention : palette.positive;
            cp.globalAlpha = 0.9;
            cp.fill();
            cp.globalAlpha = 1;
          }

          // 2. Punch transparent irregular holes right through the paper so walnut wood shines through!
          cp.globalCompositeOperation = "destination-out";
          for (const hole of holes) {
            if (hole.r <= 2) continue;
            traceOn(cp, hole.x, hole.y, Math.max(2, hole.r - 2), hole.seed);
            cp.fill();
          }
          cp.globalCompositeOperation = "source-over";
        }
        cp.restore();

        // Draw card buffer onto main transparent desk canvas with realistic drop shadow (including inner hole edges!)
        paint.save();
        paint.shadowColor = palette.ink;
        paint.shadowBlur = 16;
        paint.shadowOffsetY = 7;
        paint.drawImage(cardBuf.canvas, 0, 0, w, h);
        paint.restore();

        if (activeProg > 0.04) {
          // Subtle glowing embers or fizzing droplets along dissolved rims
          for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2 + activeProg * 2.5;
            const dist = 42 + activeProg * 96 + (i % 3) * 14;
            const bx = cx0 + cw * 0.52 + Math.cos(ang) * dist;
            const by = cy0 + ch * 0.54 + Math.sin(ang) * (dist * 0.58);
            paint.fillStyle = weapon === "match" ? palette.attention : palette.positive;
            paint.globalAlpha = 0.85;
            paint.beginPath();
            paint.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2);
            paint.fill();
          }
          paint.globalAlpha = 1;
        }
      } else {
        // Bare Hands (jagged organic tear) OR Giant Shears (razor-straight metallic cut with scissor glint)
        const useStraightCut = weapon === "scissors";
        const drawCardHalf = (side: "top" | "bottom") => {
          paint.save();
          paint.translate(w / 2, seamY + (side === "top" ? -sep : sep));
          paint.rotate(side === "top" ? -rot : rot);
          paint.translate(-w / 2, -seamY);

          const traceHalf = () => {
            paint.beginPath();
            if (side === "top") {
              paint.moveTo(cx0, cy0);
              paint.lineTo(cx0 + cw, cy0);
              paint.lineTo(cx0 + cw, seamY);
              if (useStraightCut) {
                paint.lineTo(cx0, seamY);
              } else {
                for (let i = JAG_OFFSETS.length - 1; i >= 0; i--) {
                  const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
                  const jag = px <= tearX ? JAG_OFFSETS[i]! : 0;
                  paint.lineTo(px, seamY + jag);
                }
              }
            } else {
              paint.moveTo(cx0, cy0 + ch);
              paint.lineTo(cx0 + cw, cy0 + ch);
              paint.lineTo(cx0 + cw, seamY);
              if (useStraightCut) {
                paint.lineTo(cx0, seamY);
              } else {
                for (let i = JAG_OFFSETS.length - 1; i >= 0; i--) {
                  const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
                  const jag = px <= tearX ? JAG_OFFSETS[i]! : 0;
                  paint.lineTo(px, seamY + jag);
                }
              }
            }
            paint.closePath();
          };

          paint.save();
          paint.shadowColor = palette.ink;
          paint.shadowBlur = 16;
          paint.shadowOffsetY = 7;
          traceHalf();
          paint.fillStyle = palette.securityPaper;
          paint.fill();
          paint.restore();

          traceHalf();
          paint.clip();
          paintDocument(paint);
          paint.restore();
        };

        if (activeProg <= 0.015 && !completed) {
          paint.save();
          paint.shadowColor = palette.ink;
          paint.shadowBlur = 16;
          paint.shadowOffsetY = 7;
          paint.fillStyle = palette.securityPaper;
          paint.fillRect(cx0, cy0, cw, ch);
          paint.restore();

          paint.save();
          paint.beginPath();
          paint.rect(cx0, cy0, cw, ch);
          paint.clip();
          paintDocument(paint);
          paint.restore();
        } else {
          drawCardHalf("top");
          drawCardHalf("bottom");
        }

        if (!completed && activeProg > 0.015) {
          paint.strokeStyle = useStraightCut ? palette.ink : palette.margin;
          paint.lineWidth = 2.6;
          paint.beginPath();
          if (useStraightCut) {
            paint.moveTo(cx0, seamY);
            paint.lineTo(tearX, seamY);
          } else {
            for (let i = 0; i < JAG_OFFSETS.length; i++) {
              const px = cx0 + (i / (JAG_OFFSETS.length - 1)) * cw;
              if (px > tearX) break;
              if (i === 0) paint.moveTo(px, seamY + JAG_OFFSETS[i]!);
              else paint.lineTo(px, seamY + JAG_OFFSETS[i]!);
            }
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
      paint.fillText(`ASSET · CONTACT · ${(live?.contactCity ?? CONTACT_CITY).toUpperCase()}`, cx + 18, cy + 30);
      paint.textAlign = "right";
      paint.fillText(`COST ${CANONICAL_CONTACT.cost} BU`, cx + cw - 18, cy + 30);

      paint.textAlign = "left";
      paint.fillStyle = palette.ink;
      paint.font = `800 30px ${palette.font.display}`;
      paint.fillText((live?.contactName ?? CANONICAL_CONTACT.name).toUpperCase(), cx + 18, cy + 72);

      paint.font = `500 12.5px ${palette.font.ui}`;
      const lines = wrapCanvasText(paint, CANONICAL_CONTACT.text, cw - 38);
      lines.forEach((line, idx) => paint.fillText(line, cx + 18, cy + 108 + idx * 18));

      if (completed) {
        paint.fillStyle = palette.stampDeep;
        paint.font = `700 10.5px ${palette.font.typewriter}`;
        paint.fillText("DEBRIEF 139 · CONTACT KILLED", cx + 18, cy + ch - 22);
      }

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
      // Only show the physical CRUSHED stamp for Bare Hands; other implements physically shear, shred, burn, or dissolve Box 0005!
      const box = paintSafeDepositBox(palette, "0005", completed && weapon === "hands" ? "destroyed" : "sealed");
      const activeProg = Math.max(progress, pose.split);
      const bw = 296;
      const bh = 211;
      const bx0 = (w - bw) / 2;
      const by0 = (h - bh) / 2;

      if (weapon === "shredder") {
        // Keep Box 0005 intact until dragged into the shredder blades; keep shredded strips unclipped inside canvas.
        const shredBy0 = 56;
        if (activeProg <= 0.015) {
          paint.save();
          paint.shadowColor = palette.ink;
          paint.shadowBlur = 14;
          paint.shadowOffsetY = 6;
          paint.drawImage(box, bx0, shredBy0, bw, bh);
          paint.restore();
        } else {
          const strips = 10;
          const sw = bw / strips;
          for (let s = 0; s < strips; s++) {
            const drop = activeProg * (18 + ((s * 11) % 24));
            const sway = activeProg * ((s % 2 === 0 ? -1 : 1) * (2.2 + (s % 3)));
            paint.save();
            paint.translate(sway, drop);
            paint.shadowColor = palette.ink;
            paint.shadowBlur = 9;
            paint.shadowOffsetY = 5;
            paint.drawImage(
              box,
              (s / strips) * box.width,
              0,
              box.width / strips,
              box.height,
              bx0 + s * sw + 0.8,
              shredBy0,
              sw - 1.6,
              bh,
            );
            paint.restore();
          }
        }
        // Brushed steel shredder jaw seated cleanly flush above Box 0005's top edge (never slicing the SEALED banner)
        paint.save();
        paint.shadowColor = palette.ink;
        paint.shadowBlur = 12;
        paint.shadowOffsetY = 4;
        paint.fillStyle = palette.referenceCard;
        roundedRect(paint, bx0 - 16, shredBy0 - 22, bw + 32, 22, 4);
        paint.fill();
        paint.strokeStyle = palette.steel;
        paint.lineWidth = 2;
        paint.stroke();
        paint.fillStyle = palette.steel;
        for (let t = 0; t < 10; t++) {
          paint.fillRect(bx0 + t * (bw / 10) + 4, shredBy0 - 6, bw / 10 - 8, 3.5);
        }
        paint.restore();
      } else if (weapon === "match" || weapon === "acid") {
        // Composite real `destination-out` charred or acid-dissolved organic holes straight through Box 0005 to real walnut wood!
        const buf = makeCanvas(w, h, dpr);
        const bp = buf.context;
        bp.drawImage(box, bx0, by0, bw, bh);

        if (activeProg > 0.02 || burnHits.length > 0) {
          const holes =
            burnHits.length > 0
              ? burnHits.map((h) => ({ x: h.x, y: h.y, r: h.r * (0.7 + activeProg * 0.7), seed: h.seed }))
              : [
                  { x: w * 0.44, y: h * 0.48, r: activeProg * 64, seed: 1.5 },
                  { x: w * 0.6, y: h * 0.56, r: Math.max(0, activeProg - 0.14) * 56, seed: 3.1 },
                ];
          const traceBoxHole = (ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, seed: number) => {
            const pts = 26;
            ctx.beginPath();
            for (let i = 0; i <= pts; i++) {
              const a = (i / pts) * Math.PI * 2;
              const wobble = 1 + 0.18 * Math.sin(a * 3 + seed) + 0.11 * Math.cos(a * 5 - seed);
              const r = radius * wobble;
              const hx = cx + Math.cos(a) * r;
              const hy = cy + Math.sin(a) * r * 0.85;
              if (i === 0) ctx.moveTo(hx, hy);
              else ctx.lineTo(hx, hy);
            }
            ctx.closePath();
          };
          for (const hole of holes) {
            if (hole.r <= 2) continue;
            traceBoxHole(bp, hole.x, hole.y, hole.r + 11, hole.seed);
            bp.fillStyle = weapon === "match" ? palette.ink : palette.medusa;
            bp.globalAlpha = 0.74;
            bp.fill();
            traceBoxHole(bp, hole.x, hole.y, hole.r + 4, hole.seed);
            bp.fillStyle = weapon === "match" ? palette.attention : palette.positive;
            bp.globalAlpha = 0.9;
            bp.fill();
            bp.globalAlpha = 1;
          }
          bp.globalCompositeOperation = "destination-out";
          for (const hole of holes) {
            if (hole.r <= 2) continue;
            traceBoxHole(bp, hole.x, hole.y, Math.max(2, hole.r - 2), hole.seed);
            bp.fill();
          }
          bp.globalCompositeOperation = "source-over";
        }
        paint.save();
        paint.shadowColor = palette.ink;
        paint.shadowBlur = 18;
        paint.shadowOffsetY = 9;
        paint.drawImage(buf.canvas, 0, 0, w, h);
        paint.restore();
      } else if (weapon === "scissors") {
        // Shears cleanly split Box 0005 along a diagonal shear plane into two drifting halves!
        const sep = activeProg * 22;
        const rot = activeProg * 0.06;
        for (const side of ["top", "bottom"] as const) {
          paint.save();
          paint.translate(w / 2, h / 2 + (side === "top" ? -sep : sep));
          paint.rotate(side === "top" ? -rot : rot);
          paint.translate(-w / 2, -h / 2);
          paint.beginPath();
          if (side === "top") {
            paint.moveTo(bx0, by0);
            paint.lineTo(bx0 + bw, by0);
            paint.lineTo(bx0 + bw, by0 + bh * 0.56);
            paint.lineTo(bx0, by0 + bh * 0.44);
          } else {
            paint.moveTo(bx0, by0 + bh * 0.44);
            paint.lineTo(bx0 + bw, by0 + bh * 0.56);
            paint.lineTo(bx0 + bw, by0 + bh);
            paint.lineTo(bx0, by0 + bh);
          }
          paint.closePath();
          paint.clip();
          paint.shadowColor = palette.ink;
          paint.shadowBlur = 18;
          paint.shadowOffsetY = 8;
          paint.drawImage(box, bx0, by0, bw, bh);
          paint.restore();
        }
      } else {
        const squish = 1 - activeProg * 0.14;
        paint.save();
        paint.shadowColor = palette.ink;
        paint.shadowBlur = 20;
        paint.shadowOffsetY = 10;
        paint.translate(w / 2, h / 2);
        paint.scale(1.85, 1.85 * squish);
        paint.rotate(activeProg * 0.06);
        paint.drawImage(box, -box.width / 4, -box.height / 4, box.width / 2, box.height / 2);
        paint.restore();
        if (activeProg > 0.08 && !completed) {
          pencilLine(
            paint,
            [
              [114, 72],
              [114 + activeProg * 145, 178],
              [114 + activeProg * 290, 282],
            ],
            { color: palette.stampDeep, width: 3.6, seed: 55 },
          );
        }
      }
    }

    paint.restore();
  });

  const info = $derived.by(() => {
    const base = RITUAL_INFO[ritual];
    if (!live) return base;
    return {
      code: live.code ?? base.code,
      title: live.title ?? base.title,
      ruleText: live.ruleText ?? base.ruleText,
      commitLabel: live.commitLabel ?? base.commitLabel,
    };
  });
</script>

<DeskSurface {palette} transparent={Boolean(live)}>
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
              disabled={!allWitnessesReady || completed}
              aria-pressed={briefcaseOutcome === "opened"}
              data-testid="briefcase-open"
              onclick={() => resolveBriefcase("opened")}
            >
              Open the case
            </button>
            <button
              type="button"
              class="desk-act blast"
              disabled={!allWitnessesReady || completed}
              aria-pressed={briefcaseOutcome === "detonated"}
              data-testid="briefcase-blow-up"
              onclick={() => resolveBriefcase("detonated")}
            >
              Blow it up
            </button>
            {#if live?.onignore}
              <button
                type="button"
                class="desk-act"
                disabled={completed}
                data-testid="briefcase-ignore"
                onclick={() => {
                  soundscape.playFoley("paper-slide");
                  live.onignore?.();
                }}
              >
                Ignore for Now
              </button>
            {/if}
          </div>
        </div>
      {:else}
        <div class="artifact-well">
          {#if isDestructionRitual}
            <!-- Wacky Destruction Weapon Tray directly on the desk edge (zero text tutorials!) -->
            <div class="weapon-tray" role="radiogroup" aria-label="Choose destruction implement">
              {#each WEAPONS as item (item.id)}
                <button
                  type="button"
                  role="radio"
                  class="weapon-btn"
                  aria-checked={weapon === item.id}
                  onclick={() => {
                    weapon = item.id;
                    if (completed) resetRitual();
                    soundscape.playFoley("radio-click");
                  }}
                >
                  <TracedIcon id={item.icon} size="xl" />
                  <span>{item.label}</span>
                </button>
              {/each}
            </div>
          {/if}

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

          {#if completed || progress > 0.05}
            <div class="desk-edge-actions">
              <button type="button" class="desk-act" onclick={resetRitual}>
                {completed ? "Restore Fresh Material" : "Reset"}
              </button>
            </div>
          {/if}
        </div>
      {/if}
    </div>

    <!-- RIGHT: Manila Ritual Dossier & Shared TableConsensusGate -->
    <div class="ritual-meta">
      <PaperSheet {palette} stock="manila" tilt={0.45} seed={ritual.length * 19}>
        <div class="dossier-slip">
          <header class="slip-head">
            <span class="micro-stamp">{info.code}</span>
            {#if !syncedWitness && !live}
              <span class="state-badge" data-done={completed}>
                {completed ? "COMMITTED" : "READY"}
              </span>
            {/if}
          </header>
          <h3>{info.title}</h3>
          <div class="rule-block">
            <p><RulesCopy text={info.ruleText} /></p>
          </div>

          <TableConsensusGate
            {palette}
            mode="unanimous"
            seats={live?.seats}
            allowedSeat={live?.allowedSeat ?? null}
            enabled={syncedWitness}
            unanimousVotes={effectiveWitnessVotes}
            onToggleUnanimous={(seat, next) => {
              if (live?.onToggleVote) {
                live.onToggleVote(seat, next);
              } else {
                witnessVotes = { ...witnessVotes, [seat]: next };
              }
            }}
            {completed}
          />

          {#if live && ritual !== "nz-briefcase" && !completed}
            <button
              type="button"
              class="desk-act blast"
              disabled={!allWitnessesReady}
              data-testid="ritual-commit-btn"
              onclick={completeInteractiveRitual}
            >
              {isDestructionRitual ? `${activeWeaponMeta.verb} · ${info.commitLabel}` : info.commitLabel}
            </button>
          {/if}

          {#if live?.onstepaside}
            <button type="button" class="reset-link" onclick={live.onstepaside} data-testid="ritual-step-aside">
              Inspect Board
            </button>
          {/if}

          {#if !live && ritual === "nz-briefcase" && completed}
            <button type="button" class="reset-link" onclick={resetRitual}>Restore Unopened Briefcase</button>
          {/if}
        </div>
      </PaperSheet>
    </div>
  </div>
</DeskSurface>

<style>
  .ritual-desk {
    max-width: 66rem;
    margin-inline: auto;
    display: grid;
    grid-template-columns: minmax(0, 34rem) minmax(0, 30rem);
    justify-content: center;
    gap: var(--space-5);
    align-items: center;
    min-height: 27rem;
  }

  .artifact-well {
    display: grid;
    gap: var(--space-2);
    justify-items: center;
  }

  /* Unboxed desk implements resting directly on walnut wood (zero dark SaaS toolbar frame!) */
  .weapon-tray {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    gap: var(--space-3);
    width: 100%;
    max-width: 34rem;
    padding: var(--space-0-5) 0;
  }

  .weapon-btn {
    padding: var(--space-1-5) var(--space-2-5);
    border: 0;
    border-bottom: 2.5px solid transparent;
    background: transparent;
    color: var(--surface-manila);
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    letter-spacing: 0.04em;
    filter: drop-shadow(0 4px 6px var(--surface-desk));
    cursor: pointer;
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      color var(--duration-fast) var(--ease-mechanical);
  }

  .weapon-btn:hover {
    transform: translateY(-4px) rotate(-1.5deg);
    color: var(--signal-attention);
  }

  .weapon-btn[aria-checked="true"] {
    color: var(--signal-attention);
    border-bottom-color: var(--signal-attention);
    transform: translateY(-6px) scale(1.08);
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
    gap: var(--space-2-5);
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
    gap: var(--space-2);
  }

  .hold-note {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    color: var(--ink-muted);
  }

  .desk-act {
    padding: var(--space-1-5) var(--space-2-5);
    border: 1.4px solid var(--border-strong);
    background: color-mix(in srgb, var(--surface-manila) 90%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-label);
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
    padding: var(--space-3-5) var(--space-4);
    display: grid;
    gap: var(--space-2-5);
    color: var(--ink-paper);
    overflow: visible;
  }

  .slip-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1.4px solid var(--border-paper);
    padding-bottom: var(--space-1-5);
  }

  .micro-stamp {
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-paper-muted);
  }

  .state-badge {
    padding: var(--space-0-5) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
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
    font-size: var(--font-size-overlay-title);
    font-weight: 800;
    text-transform: uppercase;
  }

  .rule-block {
    padding: var(--space-2) var(--space-3);
    border-left: 3px solid var(--signal-espionage-deep);
    background: color-mix(in srgb, var(--surface-map-margin) 76%, transparent);
    display: grid;
    gap: var(--space-1);
  }

  .rule-block p {
    margin: 0;
    font-size: var(--font-size-body);
    line-height: 1.44;
  }

  .reset-link {
    justify-self: start;
    padding: var(--space-1) var(--space-2);
    border: 1.4px solid var(--ink-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-display);
    font-size: var(--font-size-control);
    font-weight: 800;
    cursor: pointer;
  }
</style>
