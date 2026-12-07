import { geoProjection } from "d3-geo";

/**
 * Scan pixels cropped off the top of the 2000 × 1262 printed board once the Operations, Game End, and printed
 * deck boxes are removed, yielding a clean 2000 × 1125 (16:9) digital map frame with Leningrad and Santiago
 * balanced vertically.
 */
export const SCAN_CROP_TOP = 152;

/**
 * The printed board is drawn on a Mercator projection that leans a little: its parallels fall about 8.5 px for
 * every radian of longitude. These numbers were fitted by least squares to the 24 coast points measured on the
 * scan (`landControlPoints` in `board-layout.json`), in the scan's pixels, and shifted by `SCAN_CROP_TOP` to
 * align exactly with `world-map-base.jpg`.
 */
const FIT = { centralMeridian: 10, scale: 383.08, x: 1001, y: 844.77 - SCAN_CROP_TOP, stretch: 1.00423, lean: 0.02215 };

const POLE = (85 * Math.PI) / 180;

function leaningMercator(lambda: number, phi: number): [number, number] {
  const latitude = Math.max(-POLE, Math.min(POLE, phi));
  return [lambda, FIT.stretch * Math.log(Math.tan(Math.PI / 4 + latitude / 2)) + FIT.lean * lambda];
}

/** `unit` is sheet units per scan pixel. */
export function boardProjection(unit: number) {
  return geoProjection(leaningMercator)
    .rotate([-FIT.centralMeridian, 0])
    .scale(FIT.scale * unit)
    .translate([FIT.x * unit, FIT.y * unit]);
}
