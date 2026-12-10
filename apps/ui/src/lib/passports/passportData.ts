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
import type { SymbolId } from "#lib/symbols/symbols.ts";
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
      title: "Unscratched Foil",
      body: "Drag or click to scratch.",
    };
  }
  if (pip === "liability") {
    return {
      title: "Liability",
      body: "Attach 1 Liability sticker to this alias.",
    };
  }
  if (pip === "discard") {
    return {
      title: "Discard",
      body: "Discard 1 card from your hand.",
    };
  }
  if (pip === "burned") {
    return {
      title: "Alias Burned",
      body: "Discard hand, return to Washington, take Temporary Alias.",
    };
  }
  return {
    title: "Clear",
    body: "Cover holds.",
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
        { city: "NEW YORK", date: "02 FEB 62", region: "north-america", shape: "hex", tilt: 0.08 },
        { city: "ROME", date: "16 FEB 62", region: "europe", shape: "round", tilt: -0.06 },
        { city: "ISTANBUL", date: "02 MAR 62", region: "europe", shape: "hex", tilt: 0.06 },
        { city: "CAIRO", date: "14 MAR 62", region: "africa", shape: "round", tilt: -0.09 },
        { city: "BOMBAY", date: "29 MAR 62", region: "asia", shape: "box", tilt: 0.1 },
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
    // Subtle paper grain speckle under scratched foil (no horizontal notebook lines).
    ctx.fillStyle = palette.inkMuted;
    for (let i = 0; i < 18; i++) {
      ctx.globalAlpha = (0.04 + rand() * 0.08) * clamped;
      ctx.fillRect(rand() * size, rand() * size, 1.3, 1.3);
    }
    ctx.globalAlpha = 1;

    const k = size / 64;
    if (outcome === "liability") {
      ctx.strokeStyle = palette.liability;
      ctx.lineWidth = 3 * k;
      ctx.beginPath();
      ctx.arc(cx - 10.5 * k, cy + 2.5 * k, 8.6 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 10.5 * k, cy + 2.5 * k, 8.6 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2.4 * k;
      ctx.beginPath();
      ctx.moveTo(cx - 4.5 * k, cy - 6 * k);
      ctx.lineTo(cx + 4.5 * k, cy - 6 * k);
      ctx.stroke();
    } else if (outcome === "discard") {
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.2 * k;
      roundedRect(ctx, cx - 10.5 * k, cy - 13.5 * k, 21 * k, 27 * k, 2.5 * k);
      ctx.stroke();
      ctx.strokeStyle = palette.stamp;
      ctx.lineWidth = 3.1 * k;
      ctx.beginPath();
      ctx.moveTo(cx - 13.5 * k, cy - 12 * k);
      ctx.lineTo(cx + 13.5 * k, cy + 12 * k);
      ctx.moveTo(cx + 13.5 * k, cy - 12 * k);
      ctx.lineTo(cx - 13.5 * k, cy + 12 * k);
      ctx.stroke();
    } else if (outcome === "burned") {
      ctx.fillStyle = palette.stamp;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16 * k);
      ctx.bezierCurveTo(cx + 12 * k, cy - 4 * k, cx + 14 * k, cy + 9 * k, cx, cy + 16 * k);
      ctx.bezierCurveTo(cx - 14 * k, cy + 9 * k, cx - 12 * k, cy - 4 * k, cx, cy - 16 * k);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = palette.attention;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5.5 * k);
      ctx.bezierCurveTo(cx + 5.5 * k, cy + 1 * k, cx + 5.5 * k, cy + 8.5 * k, cx, cy + 12.5 * k);
      ctx.bezierCurveTo(cx - 5.5 * k, cy + 8.5 * k, cx - 5.5 * k, cy + 1 * k, cx, cy - 5.5 * k);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Remaining brushed metallic silver foil layer peeling back with a ragged coin-rub edge
  if (clamped < 0.99) {
    ctx.save();
    ctx.beginPath();
    if (clamped <= 0.01) {
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    } else {
      const cutBase = size * (clamped * 1.12);
      const segments = 10;
      ctx.moveTo(size + 2, -2);
      ctx.lineTo(size + 2, size + 2);
      for (let i = segments; i >= 0; i--) {
        const y = (i / segments) * size;
        const jitter = (seeded(seed * 31 + i * 17)() - 0.5) * size * 0.16;
        const slant = (i / segments) * size * 0.14;
        ctx.lineTo(Math.max(-2, cutBase - slant + jitter), y);
      }
      ctx.closePath();
    }
    ctx.clip();

    // Brushed metallic foil base with bright specular diagonal reflection streak
    const foilGrad = ctx.createLinearGradient(0, 0, size, size);
    foilGrad.addColorStop(0, palette.inkMuted);
    foilGrad.addColorStop(0.24, palette.steel);
    foilGrad.addColorStop(0.46, palette.margin);
    foilGrad.addColorStop(0.58, palette.steel);
    foilGrad.addColorStop(0.84, palette.inkMuted);
    foilGrad.addColorStop(1, palette.steel);
    ctx.fillStyle = foilGrad;
    ctx.fillRect(0, 0, size, size);

    // Fine brushed metal lathe streaks
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 0.85;
    for (let i = 0; i < 18; i++) {
      const y = rand() * size;
      ctx.globalAlpha = 0.12 + rand() * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, y - 3);
      ctx.lineTo(size, y + 4 + (rand() - 0.5) * 4);
      ctx.stroke();
    }

    // Subtle embossed coin rim highlight inside foil
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2.2, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
  }

  // Flaking metallic silver crumbs left along the scratched rim
  if (clamped > 0.05) {
    for (let f = 0; f < 14; f++) {
      const angle = rand() * Math.PI * 2;
      const dist = r * (0.76 + rand() * 0.22);
      ctx.fillStyle = f % 3 === 0 ? palette.margin : palette.steel;
      ctx.globalAlpha = 0.72 + rand() * 0.25;
      ctx.fillRect(cx + Math.cos(angle) * dist - 1.5, cy + Math.sin(angle) * dist - 1, 2.4 + rand() * 1.5, 1.5);
    }
  }
  ctx.restore();

  // Outer coin ring (crisp metallic rim when unscratched, ragged leftover foil ring when scratched)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = clamped > 0.5 ? palette.steel : palette.ink;
  ctx.globalAlpha = clamped > 0.5 ? 0.92 : 0.48;
  ctx.lineWidth = clamped > 0.5 ? 2.2 : 1.5;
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
      pts.push([10 + t * (width - 20), height * 0.82 - t * height * 0.66 + Math.sin(i * 1.1) * 2.2]);
    }
    pencilLine(ctx, pts, { color: palette.ink, width: 3.6, seed: 19, wobble: 1.5 });
  }
  if (p2 > 0.02) {
    const pts: [number, number][] = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * p2;
      pts.push([14 + t * (width - 28), height * 0.22 + t * height * 0.62 + Math.cos(i * 1.3) * 1.9]);
    }
    pencilLine(ctx, pts, { color: palette.ink, width: 3.0, seed: 37, wobble: 1.5 });
  }
}

export const VISA_STAMPS_PER_PAGE = 6;

export const REGION_ORDER: readonly RegionId[] = [
  "north-america",
  "south-america",
  "europe",
  "africa",
  "asia",
  "pacific-rim",
];

function normalizeCityName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

/** Groups every unvisited board city cleanly by the 6 regions for the final passport Visa page. */
export function missingCitiesByRegion(stamps: readonly TravelStamp[]): {
  region: RegionId;
  label: string;
  total: number;
  missing: string[];
}[] {
  const stampedSet = new Set(stamps.map((s) => normalizeCityName(s.city)));
  return REGION_ORDER.map((region) => {
    const cities = pack.cities.filter((c) => c.region === region);
    const missing = cities
      .filter((c) => !stampedSet.has(normalizeCityName(c.name)))
      .map((c) => c.name);
    return {
      region,
      label: pack.regionNames[region],
      total: cities.length,
      missing,
    };
  });
}

/** Paints one spacious 1962 passport visa-stamp page (up to 6 stamps) directly onto transparent canvas for multiply ink soaking. */
export function paintVisaPage(
  palette: Palette,
  stamps: readonly TravelStamp[],
  serial: string,
  pageNumber: number,
  totalStampPages: number,
  newestScale = 1,
  isLastStampPage = true,
): HTMLCanvasElement {
  const width = 420;
  const height = 396;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  paint.fillStyle = palette.inkMuted;
  paint.font = `800 14px ${palette.font.display}`;
  spaced(paint, 2.5);
  paint.textAlign = "left";
  paint.fillText(`VISAS · STAMP PAGE ${pageNumber} OF ${totalStampPages}`, 14, 22);
  paint.textAlign = "right";
  paint.font = `700 13.5px ${palette.font.typewriter}`;
  spaced(paint, 0.5);
  paint.fillText(serial, width - 14, 22);

  paint.strokeStyle = palette.inkMuted;
  paint.globalAlpha = 0.28;
  paint.lineWidth = 1;
  paint.beginPath();
  paint.moveTo(12, 33);
  paint.lineTo(width - 12, 33);
  paint.stroke();
  paint.globalAlpha = 1;

  const slots: readonly [number, number][] = [
    [110, 96],
    [306, 106],
    [116, 214],
    [304, 224],
    [112, 330],
    [306, 336],
  ];

  stamps.slice(0, slots.length).forEach((stamp, idx) => {
    const [sx, sy] = slots[idx]!;
    const color = stamp.region === "europe" ? palette.liability : palette.region[stamp.region].color;
    const isNewest = isLastStampPage && idx === stamps.length - 1;
    const sc = isNewest ? newestScale : 1;
    paint.save();
    paint.translate(sx, sy);
    paint.scale(sc, sc);
    paint.rotate(stamp.tilt);
    paint.globalCompositeOperation = "multiply";
    paint.globalAlpha = 0.88;
    paint.strokeStyle = color;
    paint.fillStyle = color;
    paint.lineWidth = 2.5;

    if (stamp.shape === "round") {
      paint.beginPath();
      paint.arc(0, 0, 44, 0, Math.PI * 2);
      paint.stroke();
      paint.lineWidth = 1.1;
      paint.beginPath();
      paint.arc(0, 0, 38, 0, Math.PI * 2);
      paint.stroke();
    } else if (stamp.shape === "box") {
      roundedRect(paint, -64, -30, 128, 60, 5);
      paint.stroke();
      paint.lineWidth = 1.1;
      roundedRect(paint, -58, -24, 116, 48, 3);
      paint.stroke();
    } else if (stamp.shape === "oval") {
      paint.beginPath();
      paint.ellipse(0, 0, 62, 34, 0, 0, Math.PI * 2);
      paint.stroke();
      paint.lineWidth = 1.1;
      paint.beginPath();
      paint.ellipse(0, 0, 55, 28, 0, 0, Math.PI * 2);
      paint.stroke();
    } else {
      paint.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const rx = Math.cos(a) * 56;
        const ry = Math.sin(a) * 34;
        if (i === 0) paint.moveTo(rx, ry);
        else paint.lineTo(rx, ry);
      }
      paint.closePath();
      paint.stroke();
    }

    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.font = `800 15px ${palette.font.display}`;
    spaced(paint, 1.3);
    paint.fillText(stamp.city, 0, -8);
    paint.fillRect(-34, 2, 68, 1.4);
    paint.font = `700 13px ${palette.font.typewriter}`;
    spaced(paint, 0.3);
    paint.fillText(stamp.date, 0, 12);
    paint.restore();
  });

  return canvas;
}

/** Punches authentic ink-pad grain & paper fiber dropouts out of a freshly painted rubber stamp canvas. */
function distressRubberInk(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  width: number,
  height: number,
  seed: number,
  intensity = 1,
) {
  const rand = seeded(seed);
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  const count = Math.round(width * height * 0.015 * intensity);
  for (let i = 0; i < count; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const rw = 0.7 + rand() * 2.1;
    const rh = 0.7 + rand() * 1.6;
    ctx.globalAlpha = 0.22 + rand() * 0.55;
    ctx.fillRect(x, y, rw, rh);
  }
  // Occasional uneven press fade near one outer edge
  const edgeX = rand() < 0.5 ? width * 0.12 : width * 0.88;
  const edgeY = rand() * height;
  const dryPatch = ctx.createRadialGradient(edgeX, edgeY, 2, edgeX, edgeY, Math.min(width, height) * 0.32);
  dryPatch.addColorStop(0, palette.ink);
  dryPatch.addColorStop(1, "transparent");
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = dryPatch;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** Paints a distressed 1962 rubber-ink stamp impression directly onto a canvas (for ALIAS BURNED, forge date seal, or seat OK seal). */
export function paintRubberStamp(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  opts: {
    width: number;
    height: number;
    color: string;
    shape: "box" | "oval" | "round";
    title: string;
    subtitle?: string;
    seed: number;
  },
) {
  const { width, height, color, shape, title, subtitle, seed } = opts;
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;

  const drawPass = (dx: number, dy: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (shape === "round") {
      const r = Math.min(width, height) * 0.43;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shape === "oval") {
      const rx = width * 0.44;
      const ry = height * 0.41;
      ctx.lineWidth = 3.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx - 5, ry - 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const bw = width * 0.88;
      const bh = height * 0.78;
      ctx.lineWidth = 3.8;
      roundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 5);
      ctx.stroke();
      ctx.lineWidth = 1.3;
      roundedRect(ctx, -bw / 2 + 5, -bh / 2 + 5, bw - 10, bh - 10, 3);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const mainSize = Math.round(height * (subtitle ? 0.3 : 0.4));
    ctx.font = `800 ${mainSize}px ${palette.font.display}`;
    spaced(ctx, mainSize * 0.1);
    ctx.fillText(title, 0, subtitle ? -height * 0.09 : 1);

    if (subtitle) {
      const ruleW = width * (shape === "round" ? 0.56 : 0.64);
      ctx.fillRect(-ruleW / 2, height * 0.06, ruleW, 1.4);
      const subSize = Math.max(10, Math.round(height * 0.165));
      ctx.font = `700 ${subSize}px ${palette.font.typewriter}`;
      spaced(ctx, 0.8);
      ctx.fillText(subtitle, 0, height * 0.21);
    }
    ctx.restore();
  };

  // Subtle double-strike ghost + crisp main press, then paper-grain ink dropouts
  drawPass(1.1, 0.9, 0.2);
  drawPass(0, 0, 0.9);
  distressRubberInk(ctx, palette, width, height, seed, 1.05);
}

const VISA_SUBLINES = ["DIPLOMATIC", "ENTRY", "TRANSIT", "CUSTOMS", "AIR ENTRY", "CONTROL"] as const;
const VISA_INITIALS = ["M.K.", "R.V.", "J.H.", "A.D.", "V.S.", "E.B."] as const;

/** Paints ONE individual distressed 1962 border customs visa stamp directly onto its own canvas. */
export function paintSingleVisaStamp(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  stamp: TravelStamp,
  seed: number,
  width = 168,
  height = 104,
) {
  ctx.clearRect(0, 0, width, height);
  const rand = seeded(seed * 41 + stamp.city.length * 13);
  const color = stamp.region === "europe" ? palette.liability : palette.region[stamp.region].color;
  const cx = width / 2;
  const cy = height / 2;
  const sub = VISA_SUBLINES[seed % VISA_SUBLINES.length]!;
  const hasInitials = rand() < 0.42;
  const initials = VISA_INITIALS[seed % VISA_INITIALS.length]!;

  const drawStamp = (dx: number, dy: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.6;

    if (stamp.shape === "round") {
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();
    } else if (stamp.shape === "box") {
      roundedRect(ctx, -68, -32, 136, 64, 5);
      ctx.stroke();
      ctx.lineWidth = 1.1;
      roundedRect(ctx, -62, -26, 124, 52, 3);
      ctx.stroke();
    } else if (stamp.shape === "oval") {
      ctx.beginPath();
      ctx.ellipse(0, 0, 68, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 61, 30, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const rx = Math.cos(a) * 62;
        const ry = Math.sin(a) * 36;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 9.5px ${palette.font.display}`;
    spaced(ctx, 1.5);
    ctx.fillText(sub, 0, -20);

    ctx.font = `800 15.5px ${palette.font.display}`;
    spaced(ctx, 1.2);
    ctx.fillText(stamp.city, 0, -3);
    ctx.fillRect(-38, 6, 76, 1.4);

    ctx.font = `700 12.5px ${palette.font.typewriter}`;
    spaced(ctx, 0.3);
    ctx.fillText(stamp.date, 0, 17);
    ctx.restore();
  };

  drawStamp(1.0, 0.8, 0.18);
  drawStamp(0, 0, 0.88);
  distressRubberInk(ctx, palette, width, height, seed * 73 + 9, 1.1);

  // Occasional handwritten border-examiner initials beside the stamp
  if (hasInitials) {
    ctx.save();
    ctx.translate(width - 24, height - 14);
    ctx.rotate(-0.18);
    ctx.fillStyle = palette.stampBlue;
    ctx.globalAlpha = 0.52;
    ctx.font = `italic 700 11px ${palette.font.typewriter}`;
    ctx.textAlign = "right";
    ctx.fillText(initials, 0, 0);
    ctx.restore();
  }
}

/** Deterministic organic placement for scattered Visa stamps (slight overlap + one brushing the edge). */
export function visaStampPlacement(idx: number, seed: number): {
  leftPct: number;
  topPct: number;
  rotateDeg: number;
  scale: number;
} {
  const anchors: readonly [number, number][] = [
    [27, 20],
    [71, 24],
    [32, 48],
    [76, 52],
    [26, 76],
    [68, 79],
  ];
  const [ax, ay] = anchors[idx % anchors.length]!;
  const rand = seeded(seed * 29 + idx * 17);
  const jitterX = (rand() - 0.5) * 14;
  const jitterY = (rand() - 0.5) * 10;
  const rotateDeg = (rand() - 0.5) * 24;
  const scale = 0.88 + rand() * 0.22;
  return {
    leftPct: ax + jitterX,
    topPct: ay + jitterY,
    rotateDeg,
    scale,
  };
}

/** Paints a flowing fountain-pen bearer signature on canvas using shared `pencilLine`. */
export function paintSignatureCanvas(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  seed: number,
  width = 160,
  height = 34,
) {
  ctx.clearRect(0, 0, width, height);
  const rand = seeded(seed * 19 + 5);
  const pts: [number, number][] = [];
  const count = 28;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = 10 + t * (width - 20);
    const wave =
      Math.sin(i * (1.15 + rand() * 0.25)) * (6 + rand() * 5) +
      Math.cos(i * 0.6) * 3.5;
    const y = height * 0.56 + wave - t * 3;
    pts.push([x, Math.max(4, Math.min(height - 4, y))]);
  }
  pencilLine(ctx, pts, { color: palette.ink, width: 1.75, seed: seed + 11, wobble: 0.9 });
}

/** Paints a hand-drawn waxy Chinagraph red grease-pencil loop around the selected Contact Sheet frame. */
export function paintGreaseRingCanvas(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  width: number,
  height: number,
  seed = 17,
) {
  ctx.clearRect(0, 0, width, height);
  const rand = seeded(seed);
  const cx = width / 2;
  const cy = height / 2;
  const rx = width * 0.42;
  const ry = height * 0.43;
  const pts: [number, number][] = [];
  const steps = 42;
  // Slightly open overlapping loop (~395 degrees) like a real grease-pencil mark
  for (let i = 0; i <= steps; i++) {
    const a = -0.35 + (i / steps) * (Math.PI * 2.18);
    const wobbleR = 1 + Math.sin(a * 3 + seed) * 0.04 + (rand() - 0.5) * 0.03;
    pts.push([cx + Math.cos(a) * rx * wobbleR, cy + Math.sin(a) * ry * wobbleR]);
  }
  pencilLine(ctx, pts, { color: palette.stamp, width: 2.8, seed: seed + 3, wobble: 1.1 });
}

/** Paints a hand-drawn ink fountain-pen X inside a checked Suitcase Full of Money box. */
export function paintPenCrossCanvas(ctx: CanvasRenderingContext2D, palette: Palette, size: number, seed = 7) {
  ctx.clearRect(0, 0, size, size);
  const pad = size * 0.2;
  pencilLine(
    ctx,
    [
      [pad, pad + 1],
      [size * 0.52, size * 0.48],
      [size - pad, size - pad],
    ],
    { color: palette.stampDeep, width: 2.2, seed, wobble: 0.7 },
  );
  pencilLine(
    ctx,
    [
      [size - pad, pad],
      [size * 0.48, size * 0.52],
      [pad, size - pad - 1],
    ],
    { color: palette.stampDeep, width: 2.0, seed: seed + 19, wobble: 0.7 },
  );
}

/** Maps each occupation ID to a concise game symbol for quick comparison on the release sheet. */
export function occupationRoleIcon(id: OccupationId): SymbolId {
  switch (id) {
    case "clinic-planner":
      return "safehouse";
    case "hospital-administrator":
      return "action";
    case "medical-conference-coordinator":
      return "van-allied";
    case "research-assistant":
      return "debrief";
    case "aluminum-salesperson":
      return "neutral";
    case "cargo-pilot":
      return "van-neutral";
    case "electrician":
      return "surveillance";
    case "plastics-technician":
      return "target";
    case "collective-manager":
      return "cover";
    case "first-assistant":
      return "soviet";
    case "red-army-doctor":
      return "medusa";
    case "street-cleaner":
      return "agent";
  }
}

/** Paints a 3/4 overhead tabletop view of an open hinged 1962 brass ink pad tin with folded-back lid. */
export function paintDeskInkPad(palette: Palette, affiliation: Affiliation): HTMLCanvasElement {
  const width = 144;
  const height = 104;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  // Soft grounded tabletop shadow beneath tin
  paint.save();
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.46;
  roundedRect(paint, 14, 46, 120, 52, 8);
  paint.fill();
  paint.restore();

  // Folded-back open brass tin lid (3/4 angled trapezoid behind the hinge)
  paint.save();
  paint.beginPath();
  paint.moveTo(22, 10);
  paint.lineTo(122, 10);
  paint.lineTo(130, 38);
  paint.lineTo(14, 38);
  paint.closePath();
  const lidGrad = paint.createLinearGradient(14, 10, 14, 38);
  lidGrad.addColorStop(0, palette.deskWoodGrain);
  lidGrad.addColorStop(0.65, palette.ashtray);
  lidGrad.addColorStop(1, palette.deskWood);
  paint.fillStyle = lidGrad;
  paint.fill();
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 2;
  paint.stroke();

  // Subtle recessed underside ink smudge inside open lid
  paint.fillStyle = palette.stampInk[affiliation];
  paint.globalAlpha = 0.24;
  roundedRect(paint, 32, 16, 80, 16, 3);
  paint.fill();
  paint.restore();

  // Brass rear hinge knuckles connecting lid to base
  for (const hx of [34, 94]) {
    roundedRect(paint, hx, 34, 16, 8, 2);
    paint.fillStyle = palette.foil;
    paint.fill();
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 1.2;
    paint.stroke();
  }

  // Deep lower brass casing tray (3/4 perspective thickness along front lip)
  roundedRect(paint, 10, 42, 124, 52, 7);
  paint.fillStyle = palette.deskWood;
  paint.fill();
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 2.4;
  paint.stroke();

  // Upper beveled brass rim
  roundedRect(paint, 12, 41, 120, 44, 6);
  paint.fillStyle = palette.deskWoodGrain;
  paint.fill();
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 1.6;
  paint.stroke();

  // Saturated wet ink-soaked felt cushion
  roundedRect(paint, 20, 47, 104, 32, 4);
  paint.fillStyle = palette.stampInk[affiliation];
  paint.fill();
  paint.save();
  paint.translate(20, 47);
  paperGrain(paint, 104, 32, 23, 0.42);
  paint.restore();

  // Wet ink specular sheen across upper-left of felt cushion
  paint.save();
  const wetGrad = paint.createLinearGradient(20, 47, 118, 79);
  wetGrad.addColorStop(0, palette.margin);
  wetGrad.addColorStop(0.35, "transparent");
  wetGrad.addColorStop(1, palette.ink);
  paint.globalAlpha = 0.22;
  paint.fillStyle = wetGrad;
  roundedRect(paint, 20, 47, 104, 32, 4);
  paint.fill();
  paint.restore();

  roundedRect(paint, 20, 47, 104, 32, 4);
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.4;
  paint.stroke();

  return canvas;
}

/** Paints a weighty 3/4-perspective 1962 turned-mahogany & brass diplomatic rubber stamp. */
export function paintWoodenStampHandle(palette: Palette, affiliation: Affiliation, pressed: boolean): HTMLCanvasElement {
  const width = 176;
  const height = 114;
  const { canvas, context: paint } = makeCanvas(width, height, 2);
  const cx = width / 2;

  // Grounded tabletop cast shadow beneath rubber stamp base
  paint.save();
  paint.fillStyle = palette.ink;
  paint.globalAlpha = 0.5;
  paint.beginPath();
  paint.ellipse(cx + 4, 101, 70, 10, 0, 0, Math.PI * 2);
  paint.fill();
  paint.restore();

  // Inked vulcanized rubber die strip visible along the bottom edge
  roundedRect(paint, 22, 86, 132, 12, 3);
  paint.fillStyle = palette.stampInk[affiliation];
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.5;
  paint.stroke();

  // Solid beveled hardwood rectangular mount block (warm mahogany/walnut grain)
  const blockGrad = paint.createLinearGradient(16, 56, 16, 88);
  blockGrad.addColorStop(0, palette.manilaDeep);
  blockGrad.addColorStop(0.28, palette.ashtray);
  blockGrad.addColorStop(0.75, palette.deskWood);
  blockGrad.addColorStop(1, palette.deskWoodGrain);
  roundedRect(paint, 16, 56, 144, 32, 4.5);
  paint.fillStyle = blockGrad;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.8;
  paint.stroke();

  // Upper chamfer plane highlight on hardwood mount
  paint.save();
  paint.fillStyle = palette.manila;
  paint.globalAlpha = 0.2;
  roundedRect(paint, 20, 58, 136, 8, 2);
  paint.fill();
  paint.restore();

  // Recessed chased brass nameplate riveted to front face of hardwood block
  roundedRect(paint, 28, 66, 120, 16, 2);
  paint.fillStyle = pressed ? palette.affiliation[affiliation].cover : palette.deskWoodGrain;
  paint.fill();
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 1.5;
  paint.stroke();

  for (const rx of [36, width - 36]) {
    paint.beginPath();
    paint.arc(rx, 74, 2.2, 0, Math.PI * 2);
    paint.fillStyle = palette.foil;
    paint.fill();
  }

  paint.fillStyle = pressed ? palette.attention : palette.foil;
  paint.font = `800 11.5px ${palette.font.display}`;
  spaced(paint, 1.8);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillText(pressed ? "SEALED" : "AUTHORIZE", cx, 74.5);

  // Fluted brass collar ferrule supporting turned handle
  const ferruleGrad = paint.createLinearGradient(cx - 20, 42, cx + 20, 42);
  ferruleGrad.addColorStop(0, palette.liability);
  ferruleGrad.addColorStop(0.38, palette.foil);
  ferruleGrad.addColorStop(0.7, palette.ashtray);
  ferruleGrad.addColorStop(1, palette.deskWoodGrain);
  paint.beginPath();
  paint.moveTo(cx - 15, 36);
  paint.lineTo(cx + 15, 36);
  paint.lineTo(cx + 21, 58);
  paint.lineTo(cx - 21, 58);
  paint.closePath();
  paint.fillStyle = ferruleGrad;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.5;
  paint.stroke();

  // Lathe-turned mahogany bulbous grip knob with warm overhead specular catch
  const knobGrad = paint.createRadialGradient(cx - 9, 17, 3, cx, 22, 30);
  knobGrad.addColorStop(0, palette.manila);
  knobGrad.addColorStop(0.35, palette.ashtray);
  knobGrad.addColorStop(0.8, palette.deskWood);
  knobGrad.addColorStop(1, palette.deskWoodGrain);
  paint.beginPath();
  paint.ellipse(cx, 23, 27, 17, 0, 0, Math.PI * 2);
  paint.fillStyle = knobGrad;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.8;
  paint.stroke();

  paint.beginPath();
  paint.arc(cx, 24, 18, Math.PI * 1.15, Math.PI * 1.72);
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.45;
  paint.lineWidth = 1.8;
  paint.stroke();
  paint.globalAlpha = 1;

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
