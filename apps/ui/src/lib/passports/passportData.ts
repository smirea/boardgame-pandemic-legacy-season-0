import {
  pack,
  type Affiliation,
  type AssetId,
  type LiabilityId,
  type OccupationId,
  type PassportColor,
  type RegionId,
  type SpecializationId,
} from "@repo/game";
import { makeCanvas, paperGrain, pencilLine, roundedRect, seeded, spaced } from "#lib/board/paint.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type CoverPip = (typeof pack.passportTracks)[keyof typeof pack.passportTracks][number];

export type PassportEra = "january" | "april" | "august";

export const UNLOCKED_BY_ERA: Record<PassportEra, readonly Affiliation[]> = {
  january: ["allied"],
  april: ["allied", "neutral"],
  august: ["allied", "neutral", "soviet"],
};

/** Canonical per-seat, per-affiliation scratch-off Cover Track straight from `@repo/game`. */
export function getCoverTrack(seat: PassportColor, affiliation: Affiliation): readonly CoverPip[] {
  return pack.passportTracks[`${seat}-${affiliation}`] ?? pack.passportTracks["green-allied"]!;
}

/** Exact 1-based pip index that burns this passport booklet (`green-neutral`/`soviet` burn at pip 8, `allied` at 10). */
export function burnPipIndex(track: readonly CoverPip[]): number {
  const idx = track.indexOf("burned");
  return idx === -1 ? track.length : idx + 1;
}

export function coverPipSummary(pip: CoverPip, scratched: boolean): { title: string; body: string } {
  if (!scratched) {
    return {
      title: "Unscratched Cover Foil",
      body: "Drag across or click to rub off metallic silver foil and reveal what lies underneath.",
    };
  }
  if (pip === "liability") {
    return {
      title: "Liability (Handcuffs)",
      body: "Attach a Liability sticker to this alias page (two dark-brown slots on the right).",
    };
  }
  if (pip === "discard") {
    return {
      title: "Discard (Crossed Card)",
      body: "Discard 1 card from your hand immediately.",
    };
  }
  if (pip === "burned") {
    return {
      title: "Alias Burned (Flame)",
      body: "Discard your hand, return your pawn to Washington, and take an unused Temporary Alias next turn.",
    };
  }
  return {
    title: "Clean Security Paper",
    body: "Cover holds — no additional penalty on this scratch.",
  };
}

export type TravelStamp = {
  city: string;
  date: string;
  region: RegionId;
  shape: "round" | "box" | "oval" | "hex";
  tilt: number;
};

export type PassportAssetSlot = {
  assetId: AssetId;
  city?: string;
  checkedBoxes?: number;
};

export type PassportLiabilitySlot = {
  liabilityId: LiabilityId;
  region?: RegionId;
};

export type AliasDossierPreset = {
  affiliation: Affiliation;
  specializationId: SpecializationId;
  assets: readonly PassportAssetSlot[];
  liabilities: readonly PassportLiabilitySlot[];
  stamps: readonly TravelStamp[];
};

export const PASSPORT_PRESETS: Record<PassportColor, Record<Affiliation, AliasDossierPreset>> = {
  green: {
    allied: {
      affiliation: "allied",
      specializationId: "treat",
      assets: [
        { assetId: "shop-owner", city: "Paris" },
        { assetId: "visa-1", city: "Istanbul" },
        { assetId: "suitcase-full-of-money", checkedBoxes: 1 },
      ],
      liabilities: [
        { liabilityId: "followed-soviet" },
        { liabilityId: "cipher-decoded", region: "europe" },
      ],
      stamps: [
        { city: "WASHINGTON", date: "04 JAN 62", region: "north-america", shape: "box", tilt: -0.08 },
        { city: "PARIS", date: "11 JAN 62", region: "europe", shape: "round", tilt: 0.14 },
        { city: "LONDON", date: "19 JAN 62", region: "europe", shape: "oval", tilt: -0.11 },
        { city: "ISTANBUL", date: "02 MAR 62", region: "europe", shape: "hex", tilt: 0.06 },
        { city: "CAIRO", date: "14 MAR 62", region: "africa", shape: "round", tilt: -0.09 },
      ],
    },
    neutral: {
      affiliation: "neutral",
      specializationId: "transport-crew",
      assets: [
        { assetId: "crime-boss", city: "Mexico City" },
        { assetId: "visa-2", city: "Cairo" },
        { assetId: "portable-computing-device" },
      ],
      liabilities: [
        { liabilityId: "tracked", region: "africa" },
        { liabilityId: "watch-list" },
      ],
      stamps: [
        { city: "MEXICO CITY", date: "09 APR 62", region: "north-america", shape: "hex", tilt: 0.09 },
        { city: "MADRID", date: "17 APR 62", region: "europe", shape: "round", tilt: -0.12 },
        { city: "CAIRO", date: "28 APR 62", region: "africa", shape: "box", tilt: 0.07 },
        { city: "LAGOS", date: "12 MAY 62", region: "africa", shape: "oval", tilt: -0.05 },
      ],
    },
    soviet: {
      affiliation: "soviet",
      specializationId: "deep-cover",
      assets: [
        { assetId: "dr-robert", city: "Leningrad" },
        { assetId: "visa-3", city: "Prague" },
        { assetId: "forged-papers" },
      ],
      liabilities: [
        { liabilityId: "monitored-soviet" },
        { liabilityId: "symptomatic" },
      ],
      stamps: [
        { city: "PRAGUE", date: "04 AUG 62", region: "europe", shape: "box", tilt: -0.1 },
        { city: "LENINGRAD", date: "18 AUG 62", region: "europe", shape: "round", tilt: 0.13 },
        { city: "MOSCOW", date: "02 SEP 62", region: "europe", shape: "hex", tilt: -0.07 },
        { city: "NOVOSIBIRSK", date: "19 SEP 62", region: "asia", shape: "oval", tilt: 0.08 },
      ],
    },
  },
  black: {
    allied: {
      affiliation: "allied",
      specializationId: "treat",
      assets: [
        { assetId: "politician", city: "London" },
        { assetId: "visa-1", city: "New York" },
        { assetId: "spy-camera" },
      ],
      liabilities: [
        { liabilityId: "authorities-watching" },
        { liabilityId: "hassled-soviet" },
      ],
      stamps: [
        { city: "LONDON", date: "06 JAN 62", region: "europe", shape: "round", tilt: -0.14 },
        { city: "NEW YORK", date: "18 JAN 62", region: "north-america", shape: "box", tilt: 0.06 },
        { city: "BERLIN", date: "03 FEB 62", region: "europe", shape: "hex", tilt: -0.07 },
      ],
    },
    neutral: {
      affiliation: "neutral",
      specializationId: "transport-crew",
      assets: [
        { assetId: "field-medic", city: "Bombay" },
        { assetId: "visa-2", city: "Tokyo" },
        { assetId: "shortwave-radio" },
      ],
      liabilities: [
        { liabilityId: "recognized-region", region: "asia" },
        { liabilityId: "airports-alerted-neutral" },
      ],
      stamps: [
        { city: "BOMBAY", date: "14 APR 62", region: "asia", shape: "oval", tilt: 0.1 },
        { city: "TOKYO", date: "26 APR 62", region: "pacific-rim", shape: "round", tilt: -0.09 },
      ],
    },
    soviet: {
      affiliation: "soviet",
      specializationId: "deep-cover",
      assets: [
        { assetId: "dr-robert", city: "Kiev" },
        { assetId: "visa-3", city: "Warsaw" },
        { assetId: "gunbrella" },
      ],
      liabilities: [
        { liabilityId: "followed-soviet" },
        { liabilityId: "careless" },
      ],
      stamps: [
        { city: "PRAGUE", date: "03 FEB 62", region: "europe", shape: "round", tilt: -0.12 },
        { city: "KIEV", date: "19 FEB 62", region: "europe", shape: "box", tilt: 0.08 },
        { city: "MOSCOW", date: "01 SEP 62", region: "europe", shape: "hex", tilt: -0.06 },
      ],
    },
  },
  pink: {
    allied: {
      affiliation: "allied",
      specializationId: "treat",
      assets: [
        { assetId: "shop-owner", city: "Paris" },
        { assetId: "visa-1", city: "Rome" },
        { assetId: "tracking-device" },
      ],
      liabilities: [
        { liabilityId: "airports-alerted-soviet" },
        { liabilityId: "cipher-decoded", region: "north-america" },
      ],
      stamps: [
        { city: "PARIS", date: "08 JAN 62", region: "europe", shape: "round", tilt: 0.11 },
        { city: "ROME", date: "22 JAN 62", region: "europe", shape: "oval", tilt: -0.08 },
        { city: "SAN FRANCISCO", date: "09 FEB 62", region: "north-america", shape: "box", tilt: 0.05 },
      ],
    },
    neutral: {
      affiliation: "neutral",
      specializationId: "transport-crew",
      assets: [
        { assetId: "cobbler", city: "Cairo" },
        { assetId: "visa-2", city: "Bombay" },
        { assetId: "code-book" },
      ],
      liabilities: [
        { liabilityId: "followed-neutral" },
        { liabilityId: "watch-list" },
      ],
      stamps: [
        { city: "CAIRO", date: "27 JAN 62", region: "africa", shape: "hex", tilt: -0.11 },
        { city: "BOMBAY", date: "08 MAR 62", region: "asia", shape: "round", tilt: 0.09 },
        { city: "BANGKOK", date: "24 APR 62", region: "pacific-rim", shape: "box", tilt: -0.05 },
      ],
    },
    soviet: {
      affiliation: "soviet",
      specializationId: "deep-cover",
      assets: [
        { assetId: "army-doctor", city: "East Berlin" },
        { assetId: "visa-3", city: "Leningrad" },
        { assetId: "prescription-pills" },
      ],
      liabilities: [
        { liabilityId: "hassled-soviet" },
        { liabilityId: "bad-cover-story" },
      ],
      stamps: [
        { city: "WARSAW", date: "11 AUG 62", region: "europe", shape: "box", tilt: 0.08 },
        { city: "LENINGRAD", date: "29 AUG 62", region: "europe", shape: "round", tilt: -0.1 },
      ],
    },
  },
  white: {
    allied: {
      affiliation: "allied",
      specializationId: "treat",
      assets: [
        { assetId: "crime-boss", city: "Toronto" },
        { assetId: "visa-1", city: "London" },
        { assetId: "auth-424" },
      ],
      liabilities: [
        { liabilityId: "monitored-allied" },
        { liabilityId: "tracked", region: "south-america" },
      ],
      stamps: [
        { city: "LONDON", date: "30 DEC 61", region: "europe", shape: "round", tilt: -0.12 },
        { city: "TORONTO", date: "21 FEB 62", region: "north-america", shape: "box", tilt: 0.07 },
        { city: "BUENOS AIRES", date: "13 MAR 62", region: "south-america", shape: "oval", tilt: -0.09 },
      ],
    },
    neutral: {
      affiliation: "neutral",
      specializationId: "transport-crew",
      assets: [
        { assetId: "test-pilot", city: "Sydney" },
        { assetId: "visa-2", city: "Lima" },
        { assetId: "infrared-goggles" },
      ],
      liabilities: [
        { liabilityId: "hassled-neutral" },
        { liabilityId: "incautious" },
      ],
      stamps: [
        { city: "LIMA", date: "15 APR 62", region: "south-america", shape: "hex", tilt: 0.11 },
        { city: "SYDNEY", date: "04 MAY 62", region: "pacific-rim", shape: "round", tilt: -0.08 },
      ],
    },
    soviet: {
      affiliation: "soviet",
      specializationId: "deep-cover",
      assets: [
        { assetId: "dr-robert", city: "Moscow" },
        { assetId: "visa-3", city: "Novosibirsk" },
        { assetId: "experimental-medicine" },
      ],
      liabilities: [
        { liabilityId: "followed-soviet" },
        { liabilityId: "marginalized" },
      ],
      stamps: [
        { city: "MOSCOW", date: "08 AUG 62", region: "europe", shape: "box", tilt: -0.08 },
        { city: "NOVOSIBIRSK", date: "21 SEP 62", region: "asia", shape: "round", tilt: 0.13 },
      ],
    },
  },
};

export const BONUS_STAMP_CITIES: readonly TravelStamp[] = [
  { city: "TOKYO", date: "19 MAY 62", region: "pacific-rim", shape: "round", tilt: -0.14 },
  { city: "SAO PAULO", date: "07 JUN 62", region: "south-america", shape: "box", tilt: 0.09 },
  { city: "JOHANNESBURG", date: "23 JUL 62", region: "africa", shape: "oval", tilt: -0.07 },
  { city: "SYDNEY", date: "14 OCT 62", region: "pacific-rim", shape: "hex", tilt: 0.12 },
];

/**
 * Paints one metallic silver scratch-off cover pip with progressive `scratch` fraction [0..1]
 * so pointer rubbing or Stage animation flakes metallic silver foil off the printed icon.
 */
export function paintCoverPipCanvas(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  outcome: CoverPip,
  scratch: number,
  seed: number,
  size: number,
) {
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;
  const rand = seeded(seed * 31 + 7);
  const clamped = Math.max(0, Math.min(1, scratch));

  // Underneath: clean security paper + revealed canonical symbol
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = palette.securityPaper;
  ctx.fill();
  ctx.clip();

  if (clamped > 0.05) {
    // Subtle scrape tracks on security paper
    ctx.strokeStyle = palette.inkMuted;
    ctx.globalAlpha = 0.16 * clamped;
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 6; i++) {
      const y = size * 0.22 + i * (size * 0.11);
      ctx.beginPath();
      ctx.moveTo(size * 0.18 + rand() * 5, y);
      ctx.lineTo(size * 0.82 - rand() * 5, y + (rand() - 0.5) * 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const k = size / 64;
    if (outcome === "liability") {
      ctx.strokeStyle = palette.liability;
      ctx.lineWidth = 2.6 * k;
      ctx.beginPath();
      ctx.arc(cx - 10 * k, cy + 2 * k, 8.2 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 10 * k, cy + 2 * k, 8.2 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2 * k;
      ctx.beginPath();
      ctx.moveTo(cx - 4 * k, cy - 6 * k);
      ctx.lineTo(cx + 4 * k, cy - 6 * k);
      ctx.stroke();
    } else if (outcome === "discard") {
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2 * k;
      roundedRect(ctx, cx - 10 * k, cy - 13 * k, 20 * k, 26 * k, 2.5 * k);
      ctx.stroke();
      ctx.strokeStyle = palette.stamp;
      ctx.lineWidth = 2.8 * k;
      ctx.beginPath();
      ctx.moveTo(cx - 13 * k, cy - 12 * k);
      ctx.lineTo(cx + 13 * k, cy + 12 * k);
      ctx.moveTo(cx + 13 * k, cy - 12 * k);
      ctx.lineTo(cx - 13 * k, cy + 12 * k);
      ctx.stroke();
    } else if (outcome === "burned") {
      ctx.fillStyle = palette.stamp;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 15 * k);
      ctx.bezierCurveTo(cx + 11 * k, cy - 4 * k, cx + 13 * k, cy + 9 * k, cx, cy + 15 * k);
      ctx.bezierCurveTo(cx - 13 * k, cy + 9 * k, cx - 11 * k, cy - 4 * k, cx, cy - 15 * k);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = palette.attention;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5 * k);
      ctx.bezierCurveTo(cx + 5 * k, cy + 1 * k, cx + 5 * k, cy + 8 * k, cx, cy + 12 * k);
      ctx.bezierCurveTo(cx - 5 * k, cy + 8 * k, cx - 5 * k, cy + 1 * k, cx, cy - 5 * k);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Remaining metallic silver foil layer shrinking diagonally across the coin as scratch -> 1
  if (clamped < 0.99) {
    ctx.save();
    ctx.beginPath();
    if (clamped <= 0.01) {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    } else {
      const cutX = size * (clamped * 1.15);
      ctx.moveTo(cutX, 0);
      ctx.lineTo(size, 0);
      ctx.lineTo(size, size);
      ctx.lineTo(Math.max(0, cutX - size * 0.25), size);
      ctx.closePath();
    }
    ctx.clip();

    ctx.fillStyle = palette.steel;
    ctx.fillRect(0, 0, size, size);
    const sheen = ctx.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0, palette.margin);
    sheen.addColorStop(0.45, palette.steel);
    sheen.addColorStop(1, palette.inkMuted);
    ctx.globalAlpha = 0.44;
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 16; i++) {
      const y = rand() * size;
      ctx.globalAlpha = 0.08 + rand() * 0.14;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (rand() - 0.5) * 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Flaking metallic foil flecks along scratch edge / rim
  if (clamped > 0.05) {
    ctx.fillStyle = palette.steel;
    ctx.globalAlpha = 0.82;
    for (let f = 0; f < 10; f++) {
      const angle = rand() * Math.PI * 2;
      const dist = r * (0.78 + rand() * 0.2);
      ctx.fillRect(cx + Math.cos(angle) * dist - 1.5, cy + Math.sin(angle) * dist - 1, 2.8, 1.8);
    }
  }
  ctx.restore();

  // Outer coin ring (solid silver rim when unscratched, ragged leftover foil ring when scratched)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = clamped > 0.5 ? palette.steel : palette.inkMuted;
  ctx.lineWidth = clamped > 0.5 ? 2.2 : 1.3;
  if (clamped > 0.5) ctx.setLineDash([4, 3, 2, 5]);
  ctx.stroke();
  ctx.restore();
}

/** Paints a rough hand-drawn black fountain-pen strike-through using shared `pencilLine` from `board/paint.ts`. */
export function paintContactStrike(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  width: number,
  height: number,
  progress: number,
) {
  ctx.clearRect(0, 0, width, height);
  if (progress <= 0.02) return;
  const p1 = Math.min(1, progress * 1.45);
  const p2 = Math.max(0, (progress - 0.38) / 0.62);

  if (p1 > 0.02) {
    const pts: [number, number][] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * p1;
      pts.push([12 + t * (width - 24), height * 0.58 - t * height * 0.24 + Math.sin(i * 1.1) * 2.2]);
    }
    pencilLine(ctx, pts, { color: palette.ink, width: 3.4, seed: 19, wobble: 1.4 });
  }
  if (p2 > 0.02) {
    const pts: [number, number][] = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * p2;
      pts.push([width - 16 - t * (width - 32), height * 0.44 + t * height * 0.16 + Math.cos(i * 1.3) * 1.8]);
    }
    pencilLine(ctx, pts, { color: palette.ink, width: 2.6, seed: 37, wobble: 1.5 });
  }
}

/** Paints the living 1962 passport back visa-stamp page directly onto transparent canvas for multiply ink soaking. */
export function paintVisaPage(
  palette: Palette,
  stamps: readonly TravelStamp[],
  serial: string,
  newestScale = 1,
): HTMLCanvasElement {
  const width = 420;
  const height = 430;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  paint.fillStyle = palette.inkMuted;
  paint.font = `800 13px ${palette.font.display}`;
  spaced(paint, 3);
  paint.textAlign = "left";
  paint.fillText("VISAS · BORDER CONTROL", 14, 22);
  paint.textAlign = "right";
  paint.font = `700 11px ${palette.font.typewriter}`;
  spaced(paint, 0.5);
  paint.fillText(serial, width - 14, 22);

  paint.strokeStyle = palette.inkMuted;
  paint.globalAlpha = 0.28;
  paint.lineWidth = 1;
  paint.beginPath();
  paint.moveTo(12, 32);
  paint.lineTo(width - 12, 32);
  paint.stroke();
  paint.globalAlpha = 1;

  const slots: readonly [number, number][] = [
    [110, 98],
    [304, 108],
    [118, 204],
    [302, 214],
    [112, 308],
    [304, 316],
    [126, 390],
    [296, 392],
  ];

  stamps.slice(0, slots.length).forEach((stamp, idx) => {
    const [sx, sy] = slots[idx]!;
    const color = stamp.region === "europe" ? palette.liability : palette.region[stamp.region].color;
    const isNewest = idx === stamps.length - 1;
    const sc = isNewest ? newestScale : 1;
    paint.save();
    paint.translate(sx, sy);
    paint.scale(sc, sc);
    paint.rotate(stamp.tilt);
    paint.globalCompositeOperation = "multiply";
    paint.globalAlpha = 0.86;
    paint.strokeStyle = color;
    paint.fillStyle = color;
    paint.lineWidth = 2.4;

    if (stamp.shape === "round") {
      paint.beginPath();
      paint.arc(0, 0, 42, 0, Math.PI * 2);
      paint.stroke();
      paint.lineWidth = 1;
      paint.beginPath();
      paint.arc(0, 0, 36, 0, Math.PI * 2);
      paint.stroke();
    } else if (stamp.shape === "box") {
      roundedRect(paint, -62, -28, 124, 56, 5);
      paint.stroke();
      paint.lineWidth = 1;
      roundedRect(paint, -56, -22, 112, 44, 3);
      paint.stroke();
    } else if (stamp.shape === "oval") {
      paint.beginPath();
      paint.ellipse(0, 0, 60, 32, 0, 0, Math.PI * 2);
      paint.stroke();
      paint.lineWidth = 1;
      paint.beginPath();
      paint.ellipse(0, 0, 53, 26, 0, 0, Math.PI * 2);
      paint.stroke();
    } else {
      paint.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const rx = Math.cos(a) * 54;
        const ry = Math.sin(a) * 32;
        if (i === 0) paint.moveTo(rx, ry);
        else paint.lineTo(rx, ry);
      }
      paint.closePath();
      paint.stroke();
    }

    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.font = `800 13px ${palette.font.display}`;
    spaced(paint, 1.5);
    paint.fillText(stamp.city, 0, -9);
    paint.fillRect(-30, 0, 60, 1.2);
    paint.font = `700 11px ${palette.font.typewriter}`;
    spaced(paint, 0.3);
    paint.fillText(stamp.date, 0, 11);
    paint.font = `700 8px ${palette.font.display}`;
    spaced(paint, 1.4);
    paint.fillText("ADMITTED", 0, 22);
    paint.restore();
  });

  return canvas;
}

/** Paints the physical 1962 walnut-handle brass-mounted rubber stamp & crimson ink pad for the Passport Forge desk. */
export function paintDeskRubberStamp(palette: Palette, affiliation: Affiliation, pressed: boolean): HTMLCanvasElement {
  const width = 260;
  const height = 74;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  // Brass-edged ink pad resting on the left of the prop
  roundedRect(paint, 10, 18, 92, 46, 5);
  paint.fillStyle = palette.ink;
  paint.fill();
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 2;
  paint.stroke();

  roundedRect(paint, 18, 24, 76, 34, 3);
  paint.fillStyle = affiliation === "allied" ? palette.stampBlue : palette.stampDeep;
  paint.fill();
  paint.save();
  paint.translate(18, 24);
  paperGrain(paint, 76, 34, 19, 0.35);
  paint.restore();

  paint.fillStyle = palette.margin;
  paint.globalAlpha = 0.72;
  paint.font = `700 8px ${palette.font.typewriter}`;
  paint.textAlign = "center";
  paint.fillText("INK PAD", 56, 44);
  paint.globalAlpha = 1;

  // Turned walnut rubber-stamp handle resting beside the pad
  const sx = 122;
  const sy = pressed ? 14 : 10;
  // Base rubber die block
  roundedRect(paint, sx, sy + 34, 122, 20, 3);
  paint.fillStyle = palette.deskWood;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.6;
  paint.stroke();

  // Rubber foot strip
  paint.fillStyle = affiliation === "allied" ? palette.stampBlue : palette.stamp;
  paint.fillRect(sx + 4, sy + 52, 114, 5);

  // Brass collar & turned wooden knob
  paint.fillStyle = palette.foil;
  roundedRect(paint, sx + 44, sy + 24, 34, 12, 2);
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.2;
  paint.stroke();

  const knobGrad = paint.createRadialGradient(sx + 56, sy + 12, 4, sx + 61, sy + 16, 22);
  knobGrad.addColorStop(0, palette.ashtray);
  knobGrad.addColorStop(0.65, palette.deskWood);
  knobGrad.addColorStop(1, palette.deskWoodGrain);
  paint.fillStyle = knobGrad;
  paint.beginPath();
  paint.ellipse(sx + 61, sy + 15, 22, 12, 0, 0, Math.PI * 2);
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.4;
  paint.stroke();

  paint.fillStyle = palette.foil;
  paint.font = `800 10px ${palette.font.display}`;
  spaced(paint, 1.5);
  paint.textAlign = "center";
  paint.fillText(pressed ? "SEALED" : "AUTHORIZE", sx + 61, sy + 46);

  return canvas;
}

export function getOccupation(id: OccupationId) {
  return pack.occupationById[id];
}

export function getSpecialization(id: SpecializationId) {
  return pack.specializationById[id];
}

export function getAsset(id: AssetId) {
  return pack.assetById[id];
}

export function getLiability(id: LiabilityId) {
  return pack.liabilityById[id];
}
