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

/** Paints the stationary 1962 hinged brass-tin ink pad resting on the Passport Forge desk. */
export function paintDeskInkPad(palette: Palette, affiliation: Affiliation): HTMLCanvasElement {
  const width = 112;
  const height = 66;
  const { canvas, context: paint } = makeCanvas(width, height, 2);

  // Subtle tin shadow & brass casing
  roundedRect(paint, 6, 12, 100, 48, 6);
  paint.fillStyle = palette.deskWoodGrain;
  paint.fill();
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 2.4;
  paint.stroke();

  // Rear hinge knuckles
  for (const hx of [24, 74]) {
    roundedRect(paint, hx, 7, 14, 7, 2);
    paint.fillStyle = palette.foil;
    paint.fill();
    paint.strokeStyle = palette.ink;
    paint.lineWidth = 1;
    paint.stroke();
  }

  // Inked felt cushion tinted to the active passport affiliation's archival stamp ink
  roundedRect(paint, 14, 19, 84, 34, 3);
  paint.fillStyle = palette.stampInk[affiliation];
  paint.fill();
  paint.save();
  paint.translate(14, 19);
  paperGrain(paint, 84, 34, 19, 0.32);
  paint.restore();

  // Crisp metallic inner lip highlight (no micro text needed on the inked felt cushion)
  roundedRect(paint, 14, 19, 84, 34, 3);
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.4;
  paint.stroke();

  // Subtle brass bevel highlight across front rim
  paint.strokeStyle = palette.foil;
  paint.globalAlpha = 0.5;
  paint.lineWidth = 1;
  paint.beginPath();
  paint.moveTo(18, 56);
  paint.lineTo(94, 56);
  paint.stroke();
  paint.globalAlpha = 1;

  return canvas;
}

/** Paints a crisp 1962 turned-wood & brass rubber stamp handle (chased brass plaque, no button text). */
export function paintWoodenStampHandle(palette: Palette, affiliation: Affiliation, pressed: boolean): HTMLCanvasElement {
  const width = 148;
  const height = 82;
  const { canvas, context: paint } = makeCanvas(width, height, 2);
  const cx = width / 2;

  // Rubber die cushion at the bottom carrying affiliation stamp ink
  roundedRect(paint, 14, 65, 120, 10, 2);
  paint.fillStyle = palette.stampInk[affiliation];
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.4;
  paint.stroke();

  // Beveled warm-oak stamp mount block
  const blockGrad = paint.createLinearGradient(10, 41, 10, 66);
  blockGrad.addColorStop(0, palette.manilaDeep);
  blockGrad.addColorStop(0.55, palette.ashtray);
  blockGrad.addColorStop(1, palette.deskWood);
  roundedRect(paint, 10, 41, 128, 25, 3.5);
  paint.fillStyle = blockGrad;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.6;
  paint.stroke();

  // Chased brass front plaque with twin rivets and affiliation diamond ornament
  roundedRect(paint, 18, 45.5, 112, 16, 2);
  paint.fillStyle = pressed ? palette.affiliation[affiliation].cover : palette.deskWoodGrain;
  paint.fill();
  paint.strokeStyle = palette.foil;
  paint.lineWidth = 1.4;
  paint.stroke();

  paint.strokeStyle = palette.foil;
  paint.globalAlpha = 0.65;
  paint.lineWidth = 0.9;
  roundedRect(paint, 22, 48.5, 104, 10, 1);
  paint.stroke();
  paint.globalAlpha = 1;

  for (const rx of [29, width - 29]) {
    paint.beginPath();
    paint.arc(rx, 53.5, 2.2, 0, Math.PI * 2);
    paint.fillStyle = palette.foil;
    paint.fill();
  }

  // Center stamped diamond crest (brightened when sealed)
  paint.save();
  paint.translate(cx, 53.5);
  paint.fillStyle = pressed ? palette.attention : palette.foil;
  paint.beginPath();
  paint.moveTo(0, -4.5);
  paint.lineTo(7, 0);
  paint.lineTo(0, 4.5);
  paint.lineTo(-7, 0);
  paint.closePath();
  paint.fill();
  paint.restore();

  // Brass collar neck
  const neckGrad = paint.createLinearGradient(cx - 14, 26, cx + 14, 26);
  neckGrad.addColorStop(0, palette.liability);
  neckGrad.addColorStop(0.45, palette.foil);
  neckGrad.addColorStop(1, palette.deskWoodGrain);
  roundedRect(paint, cx - 13, 27, 26, 16, 2);
  paint.fillStyle = neckGrad;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.3;
  paint.stroke();

  // Crisp turned wood dome knob with specular rim light
  const knobGrad = paint.createRadialGradient(cx - 7, 13, 2, cx, 17, 24);
  knobGrad.addColorStop(0, palette.manila);
  knobGrad.addColorStop(0.45, palette.ashtray);
  knobGrad.addColorStop(1, palette.deskWood);
  paint.beginPath();
  paint.ellipse(cx, 18, 22, 13, 0, 0, Math.PI * 2);
  paint.fillStyle = knobGrad;
  paint.fill();
  paint.strokeStyle = palette.ink;
  paint.lineWidth = 1.6;
  paint.stroke();

  // Subtle rim highlight arc along top of turned wood knob
  paint.beginPath();
  paint.arc(cx, 19, 14, Math.PI * 1.15, Math.PI * 1.75);
  paint.strokeStyle = palette.margin;
  paint.globalAlpha = 0.45;
  paint.lineWidth = 1.5;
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
