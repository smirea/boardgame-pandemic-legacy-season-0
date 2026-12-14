<script lang="ts" module>
  import type { SecurityBox } from "./inventory.ts";
  import { pack, type RegionId, type SecuritySymbol } from "@repo/game";

  const REGION_CODE: Record<RegionId, string> = {
    "north-america": "NA",
    "south-america": "SA",
    europe: "EU",
    africa: "AF",
    asia: "AS",
    "pacific-rim": "PR",
  };

  export function securityTokenLabel(symbol: SecuritySymbol): string {
    if (symbol.kind === "keypad") return `Keypad ${symbol.value}`;
    if (symbol.kind === "region") return REGION_CODE[symbol.region];
    return symbol.affiliation[0]!.toUpperCase() + symbol.affiliation.slice(1);
  }
</script>

<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { badgeShapes } from "#lib/board/cityBadge.ts";
  import { makeCanvas, medallion, paperGrain, roundedRect } from "#lib/board/paint.ts";
  import { TOKEN_SIZE_VARS, type TokenSizeName } from "#lib/design/tokens.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  export type SecurityTokenSize = TokenSizeName | "blueprint" | "blueprint-compact";

  type Props = {
    palette: Palette;
    symbol: SecuritySymbol | null;
    box: SecurityBox;
    flipped?: boolean;
    matched?: boolean;
    size?: SecurityTokenSize;
    onclick?: () => void;
  };
  let { palette, symbol, box, flipped = false, matched = false, size = "md", onclick }: Props = $props();

  const face = $derived.by(() => {
    if (flipped && !symbol) throw new Error("Revealed security token is missing its symbol");
    return flipped ? symbol : null;
  });

  const resolvedSize = $derived(
    size === "blueprint" ? "2.8cqw" : size === "blueprint-compact" ? "2.3cqw" : TOKEN_SIZE_VARS[size],
  );

  let canvasEl = $state<HTMLCanvasElement>();

  $effect(() => {
    if (!canvasEl) return;
    const dim = 96;
    const { canvas, context: paint } = makeCanvas(dim, dim, 2);
    const cx = dim / 2;
    const cy = dim / 2;
    const r = dim * 0.46;

    paint.save();
    paint.beginPath();
    paint.arc(cx, cy, r, 0, Math.PI * 2);
    paint.clip();

    if (!face) {
      paint.fillStyle = box === "0003" ? palette.stampBlue : palette.medallion;
      paint.fillRect(0, 0, dim, dim);
      paint.strokeStyle = box === "0003" ? palette.blueprintInk : palette.margin;
      paint.globalAlpha = 0.55;
      paint.lineWidth = 2;
      paint.setLineDash([4, 4]);
      paint.beginPath();
      paint.arc(cx, cy, r - 6, 0, Math.PI * 2);
      paint.stroke();
      paint.setLineDash([]);
      paint.globalAlpha = 1;
      paint.fillStyle = box === "0003" ? palette.blueprintInk : palette.margin;
      paint.font = `800 40px ${palette.font.display}`;
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillText("?", cx, cy + 2);
    } else if (face.kind === "region") {
      paint.fillStyle = palette.margin;
      paint.fillRect(0, 0, dim, dim);
      paint.save();
      paint.translate(cx, cy);
      paint.scale(r / 34, r / 34);
      const shape = new Path2D(badgeShapes[face.region].path);
      paint.fillStyle = palette.region[face.region].color;
      paint.fill(shape);
      paint.strokeStyle = palette.ink;
      paint.lineWidth = 1.5;
      paint.stroke(shape);
      paint.restore();
      paint.beginPath();
      paint.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
      paint.fillStyle = palette.margin;
      paint.fill();
      paint.lineWidth = 2.4;
      paint.strokeStyle = palette.ink;
      paint.stroke();
      paint.fillStyle = palette.ink;
      paint.font = `800 22px ${palette.font.display}`;
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillText(REGION_CODE[face.region], cx, cy + 1.5);
    } else if (face.kind === "affiliation") {
      const aff = palette.affiliation[face.affiliation];
      paint.fillStyle = palette.medallion;
      paint.fillRect(0, 0, dim, dim);
      medallion(paint, aff.icon, cx, cy, r - 2, {
        disc: palette.medallion,
        glyph: aff.color,
        rim: palette.margin,
      });
    } else {
      // Keypad digit rendered as a period typewriter keycap inside a cream security chit.
      paint.fillStyle = palette.manila;
      paint.fillRect(0, 0, dim, dim);
      roundedRect(paint, cx - 22, cy - 22, 44, 44, 8);
      paint.fillStyle = palette.margin;
      paint.fill();
      paint.lineWidth = 3.2;
      paint.strokeStyle = palette.ink;
      paint.stroke();
      paint.fillStyle = palette.ink;
      paint.font = `800 32px ${palette.font.display}`;
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillText(String(face.value), cx, cy + 2);
    }

    paperGrain(paint, dim, dim, 53, 0.14);
    paint.restore();

    // Crisp physical dark-rimmed cardboard disc perimeter.
    paint.beginPath();
    paint.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
    paint.lineWidth = 4;
    paint.strokeStyle = palette.ink;
    paint.stroke();

    canvasEl.width = canvas.width;
    canvasEl.height = canvas.height;
    canvasEl.getContext("2d")!.drawImage(canvas, 0, 0);
  });

  const label = $derived(
    face
      ? `Security token ${face.kind === "region" ? pack.regionNames[face.region] : securityTokenLabel(face)} (Box ${box})`
      : `Flip facedown Box ${box} security token`,
  );
</script>

<button
  type="button"
  class="token-disc"
  style:width={resolvedSize}
  style:height={resolvedSize}
  aria-pressed={flipped}
  aria-label={label}
  {onclick}
  {@attach feedback("SecurityToken", () => ({ box, flipped, matched, symbol: face }))}
>
  {#if matched}<Beacon preset="selected" />{/if}
  <canvas bind:this={canvasEl}></canvas>
</button>

<style>
  .token-disc {
    position: relative;
    display: block;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
    box-shadow: var(--shadow-slip);
    transition:
      transform var(--duration-fast) var(--ease-mechanical),
      box-shadow var(--duration-fast) var(--ease-mechanical);
  }

  .token-disc:hover {
    transform: translateY(-1px) scale(1.06);
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
  }
</style>
