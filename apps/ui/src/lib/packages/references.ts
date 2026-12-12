import { PASSPORT_COLORS, SEAT_IDS, type PlayerView } from "@repo/game";
import { referenceForSeat } from "#lib/cards/catalog.ts";
import { paintReferenceCard } from "#lib/cards/deckCards.ts";
import { passportForSeat, seatForPassport } from "#lib/game/seatHelpers.ts";
import type { Palette } from "#lib/scene/palette.ts";
import type { Opening } from "./openings.ts";
import { labelsFor } from "./pocketPrints.ts";

export function issuedPrints(view: PlayerView, item: Opening, palette: Palette) {
  const before = {
    openedDoors: view.campaign.openedDoors.filter(id => id !== item.id),
    openedBoxes: view.campaign.openedBoxes.filter(id => id !== item.id),
  };
  const after = { openedDoors: [...before.openedDoors], openedBoxes: [...before.openedBoxes] };
  if (item.kind === "door") after.openedDoors.push(item.id);
  else after.openedBoxes.push(item.id);
  const primary = view.viewerSeat ?? view.table.seats[0]?.seat;
  const first = primary && passportForSeat(view, primary);
  const colors = first ? [first, ...PASSPORT_COLORS.filter(color => color !== first)] : PASSPORT_COLORS;
  return colors.map((color, index) => {
    const seat = seatForPassport(view, color);
    const owner = !seat ? "Reserve" : seat === view.viewerSeat ? "You" : `Seat ${SEAT_IDS.indexOf(seat) + 1}`;
    const current = referenceForSeat(color, before);
    const earned = referenceForSeat(color, after);
    const face = earned.face;
    if (face.kind !== "reference") throw new Error(`Invalid action print for ${color}`);
    const slots = labelsFor(item).map(({ title }) => {
      const n = face.stickers.findIndex(label => label.title === title);
      if (n < 0) throw new Error(`Missing destination for ${title}`);
      // Registration marks in the coordinate system of paintReferenceCard.
      return { left: 16 + n % 2 * 206, top: 261 + Math.floor(n / 2) * 63, width: 198, height: 58 };
    });
    const resolution = index ? 1 : 3;
    const print = paintReferenceCard(palette, color, resolution, face.stickers);
    return { owner, color, current, earned, slots, print, w: print.width / resolution, h: print.height / resolution };
  });
}
