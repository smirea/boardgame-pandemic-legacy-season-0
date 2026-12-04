import { pack } from "@repo/game";
import type { Affiliation, RegionId } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import { MAP_FRAME, SHEET_H, SHEET_W, zone, zoneParts } from "./mapData.ts";
import type { Box, ZoneId } from "./mapData.ts";
import { medallion, regionPattern, roundedRect, spaced, star } from "./paint.ts";
import type { Paint } from "./paint.ts";

/**
 * Everything on the board that is not the map: the tracks, the card spaces and the reminders. Each sits where
 * the printed board has it. The drawing and the wording are ours, and the reminders are shorter than the printed
 * ones so they can be set in a size that reads from the seat once the camera leans in.
 */

const BODY = { largest: 12, smallest: 9 };

function panel(paint: Paint, palette: Palette, box: Box, radius: number) {
  paint.save();
  paint.globalAlpha = 0.28;
  paint.fillStyle = palette.ink;
  roundedRect(paint, box.x + 1.5, box.y + 2.5, box.width, box.height, radius);
  paint.fill();
  paint.globalAlpha = 1;
  roundedRect(paint, box.x, box.y, box.width, box.height, radius);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.globalAlpha = 0.55;
  paint.lineWidth = 1.4;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.restore();
}

function heading(paint: Paint, palette: Palette, text: string, x: number, y: number, size: number, color = palette.ink) {
  paint.save();
  paint.font = `800 ${size}px ${palette.font.display}`;
  spaced(paint, size * 0.06);
  paint.textAlign = "left";
  paint.textBaseline = "top";
  paint.fillStyle = color;
  paint.fillText(text, x, y);
  paint.restore();
}

/** Text straight on the map, with a paper halo so it holds over land, sea and routes alike. */
function onMap(paint: Paint, palette: Palette, text: string, x: number, y: number, font: string, align: CanvasTextAlign = "left") {
  paint.save();
  paint.font = font;
  paint.textAlign = align;
  paint.textBaseline = "top";
  paint.lineJoin = "round";
  paint.lineWidth = 3.5;
  paint.globalAlpha = 0.8;
  paint.strokeStyle = palette.margin;
  paint.strokeText(text, x, y);
  paint.globalAlpha = 1;
  paint.fillStyle = palette.ink;
  paint.fillText(text, x, y);
  paint.restore();
}

function wrap(paint: Paint, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && paint.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

type Section = { heading?: string; lines: readonly string[] };

/** Sets the sections in the largest body size that fits the area, and refuses copy that cannot fit legibly. */
function notes(paint: Paint, palette: Palette, id: ZoneId, area: Box, sections: readonly Section[]) {
  const layout = (size: number) => {
    paint.font = `500 ${size}px ${palette.font.ui}`;
    const rows: { text: string; x: number; y: number; heading: boolean }[] = [];
    let y = 0;
    for (const section of sections) {
      if (y > 0) y += size * 0.8;
      if (section.heading) {
        rows.push({ text: section.heading, x: 0, y, heading: true });
        y += size * 1.62;
      }
      for (const entry of section.lines) {
        const number = /^\d\. /.exec(entry)?.[0] ?? "";
        const indent = paint.measureText(number).width;
        wrap(paint, entry.slice(number.length), area.width - indent).forEach((line, index) => {
          rows.push({ text: index === 0 ? number + line : line, x: index === 0 ? 0 : indent, y, heading: false });
          y += size * 1.24;
        });
      }
    }
    return { rows, height: y };
  };

  let size = BODY.largest;
  while (size > BODY.smallest && layout(size).height > area.height) size -= 0.5;
  const { rows, height } = layout(size);
  if (height > area.height) throw new Error(`The copy for the "${id}" panel does not fit at a legible size. Shorten it.`);

  paint.save();
  paint.textAlign = "left";
  paint.textBaseline = "top";
  paint.fillStyle = palette.ink;
  for (const row of rows) {
    if (row.heading) {
      heading(paint, palette, row.text, area.x, area.y + row.y, size * 1.3);
    } else {
      paint.font = `500 ${size}px ${palette.font.ui}`;
      paint.fillText(row.text, area.x + row.x, area.y + row.y);
    }
  }
  paint.restore();
}

function inset(box: Box, by: number): Box {
  return { x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 };
}

function protocolPlate(paint: Paint, palette: Palette, box: Box, name: string) {
  paint.save();
  roundedRect(paint, box.x, box.y, box.width, box.height, 5);
  paint.fillStyle = palette.margin;
  paint.fill();
  paint.globalAlpha = 0.2;
  paint.fillStyle = palette.ink;
  paint.fill();
  paint.globalAlpha = 0.6;
  paint.lineWidth = 1.2;
  paint.strokeStyle = palette.ink;
  paint.stroke();
  paint.globalAlpha = 1;
  paint.font = `700 14px ${palette.font.display}`;
  spaced(paint, 1.2);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillStyle = palette.ink;
  paint.fillText(`PROTOCOL: ${name}`, box.x + box.width / 2, box.y + box.height / 2 + 1);
  paint.restore();
}

/** A place on the board where a pile of cards lies. A deck's place is a dark well, a discard's only an outline. */
function cardSpace(paint: Paint, palette: Palette, id: ZoneId, lines: readonly string[], pile: "deck" | "discard", color: string) {
  const { box, radius } = zone(id);
  paint.save();
  roundedRect(paint, box.x, box.y, box.width, box.height, radius);
  paint.globalAlpha = pile === "deck" ? 0.86 : 0.4;
  paint.fillStyle = palette.ink;
  paint.fill();
  paint.globalAlpha = pile === "deck" ? 0.34 : 0.14;
  paint.fillStyle = color;
  paint.fill();
  paint.globalAlpha = pile === "deck" ? 0.9 : 0.7;
  paint.strokeStyle = palette.margin;
  paint.lineWidth = 1.6;
  paint.setLineDash([7, 5]);
  const line = inset(box, 6);
  roundedRect(paint, line.x, line.y, line.width, line.height, Math.max(radius - 4, 2));
  paint.stroke();
  paint.setLineDash([]);

  const size = 17;
  paint.font = `800 ${size}px ${palette.font.display}`;
  spaced(paint, 1.4);
  paint.textAlign = "center";
  paint.textBaseline = "middle";
  paint.fillStyle = palette.margin;
  // A discard with a protocol plate in its lower half keeps its name in the upper half.
  const middle = id === "cardSpaceTopRight" ? box.y + box.height * 0.36 : box.y + box.height / 2;
  lines.forEach((text, index) => paint.fillText(text, box.x + box.width / 2, middle + (index - (lines.length - 1) / 2) * size * 1.15));
  paint.restore();
}

const MONTHS = ["PROL.", "JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function monthTrack(paint: Paint, palette: Palette) {
  const boxes = zoneParts("monthTrack", "month box");
  if (boxes.length !== MONTHS.length) throw new Error(`The measured board has ${boxes.length} month boxes, not ${MONTHS.length}.`);
  boxes.forEach((month, index) => {
    panel(paint, palette, month.box, 3);
    paint.save();
    paint.font = `800 15px ${palette.font.display}`;
    spaced(paint, 0.8);
    paint.textAlign = "center";
    paint.textBaseline = "top";
    paint.fillStyle = palette.ink;
    paint.fillText(MONTHS[index]!, month.box.x + month.box.width / 2 + 0.4, month.box.y + 5);
    for (const at of month.stars) {
      paint.globalAlpha = 0.24;
      paint.beginPath();
      paint.arc(at.x, at.y, 6.4, 0, Math.PI * 2);
      paint.fill();
      paint.globalAlpha = 1;
      paint.fillStyle = palette.margin;
      star(paint, at.x, at.y, 5, 4.6, 2);
      paint.fill();
      paint.fillStyle = palette.ink;
    }
    paint.restore();
  });
}

function threatTrack(paint: Paint, palette: Palette) {
  const label = zoneParts("threatTrack", "label")[0]!.box;
  onMap(paint, palette, "THREAT", label.x, label.y - 3, `800 13px ${palette.font.display}`);
  onMap(paint, palette, "LEVEL", label.x, label.y + 10, `800 13px ${palette.font.display}`);

  const levels = zoneParts("threatTrack", "threat level circle");
  levels.forEach((level, index) => {
    const circle = level.circle;
    const rate = /rate (\d)/.exec(level.what)?.[1];
    if (!circle || !rate) throw new Error(`The measured threat track's "${level.what}" has no circle or no rate.`);
    paint.save();
    paint.beginPath();
    paint.arc(circle.x, circle.y, circle.radius, 0, Math.PI * 2);
    paint.fillStyle = palette.margin;
    paint.fill();
    // The track runs hotter toward its end.
    paint.globalAlpha = 0.42 + (0.58 * index) / (levels.length - 1);
    paint.beginPath();
    paint.arc(circle.x, circle.y, circle.radius - 3.2, 0, Math.PI * 2);
    paint.fillStyle = palette.stamp;
    paint.fill();
    paint.globalAlpha = 1;
    paint.lineWidth = 1.2;
    paint.strokeStyle = palette.ink;
    paint.beginPath();
    paint.arc(circle.x, circle.y, circle.radius, 0, Math.PI * 2);
    paint.stroke();
    paint.font = `800 22px ${palette.font.display}`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillStyle = palette.margin;
    paint.fillText(rate, circle.x, circle.y + 1.5);
    paint.restore();
  });
}

function legend(paint: Paint, palette: Palette) {
  const { box, radius } = zone("legend");
  panel(paint, palette, box, radius);
  const title = zoneParts("legend", "title")[0]!.box;
  const sides = zoneParts("legend", "affiliation column")[0]!.box;
  const regions = zoneParts("legend", "region column")[0]!.box;
  const divider = zoneParts("legend", "divider")[0]!.box;
  heading(paint, palette, "CITIES BY SIDE AND REGION", sides.x, title.y - 3, 12.5);

  const pitch = regions.height / 6;
  const row = (text: string, x: number, index: number) => {
    paint.font = `700 12px ${palette.font.display}`;
    spaced(paint, 0.5);
    paint.textAlign = "left";
    paint.textBaseline = "middle";
    paint.fillStyle = palette.ink;
    paint.fillText(text, x, regions.y + pitch * (index + 0.5) + 1);
  };

  paint.save();
  (Object.keys(palette.affiliation) as Affiliation[]).forEach((id, index) => {
    const side = palette.affiliation[id];
    const count = pack.cities.filter((city) => city.affiliation === id).length;
    medallion(paint, side.icon, sides.x + 6, regions.y + pitch * (index + 0.5), 6, {
      disc: palette.medallion,
      glyph: side.color,
      rim: palette.margin,
    });
    row(`${count} ${side.label.toUpperCase()}`, sides.x + 16, index);
  });

  paint.globalAlpha = 0.5;
  paint.fillStyle = palette.ink;
  paint.fillRect(divider.x, divider.y, 1.2, divider.height);
  paint.globalAlpha = 1;

  (Object.keys(palette.region) as RegionId[]).forEach((id, index) => {
    const region = palette.region[id];
    const count = pack.cities.filter((city) => city.region === id).length;
    const y = regions.y + pitch * (index + 0.5);
    paint.fillStyle = regionPattern(paint, region.pattern, region.color, region.tint);
    paint.fillRect(regions.x, y - 5, 10, 10);
    paint.lineWidth = 1;
    paint.strokeStyle = palette.ink;
    paint.strokeRect(regions.x, y - 5, 10, 10);
    row(`${count} ${region.label.toUpperCase()}`, regions.x + 15, index);
  });
  paint.restore();
}

function frame(paint: Paint, palette: Palette) {
  paint.save();
  // Everything off the map proper is the sheet's margin: the same paper, a shade down.
  paint.beginPath();
  paint.rect(0, 0, SHEET_W, SHEET_H);
  paint.roundRect(MAP_FRAME.x, MAP_FRAME.y, MAP_FRAME.width, MAP_FRAME.height, 9);
  paint.globalAlpha = 0.3;
  paint.fillStyle = palette.ink;
  paint.fill("evenodd");
  paint.globalAlpha = 0.85;
  paint.lineWidth = 2.6;
  paint.strokeStyle = palette.margin;
  roundedRect(paint, MAP_FRAME.x, MAP_FRAME.y, MAP_FRAME.width, MAP_FRAME.height, 9);
  paint.stroke();
  paint.restore();
}

export function paintZones(paint: Paint, palette: Palette) {
  frame(paint, palette);

  const operations = zone("operations");
  panel(paint, palette, operations.box, operations.radius);
  heading(paint, palette, "OPERATIONS", operations.box.x + 9, operations.box.y + 7, 15);

  const gameEnd = zone("gameEnd");
  panel(paint, palette, gameEnd.box, gameEnd.radius);
  notes(paint, palette, "gameEnd", inset(gameEnd.box, 8), [
    {
      heading: "GAME END",
      lines: [
        "1. Check objectives",
        "2. Check cities",
        "3. Check the Legacy deck",
        "4. Check the Game End Area",
        "5. Spend budget: 2, 3 or 4 by player count, +1 with every objective done",
        "6. Clean up",
      ],
    },
  ]);

  const gameEndArea = zone("gameEndArea");
  panel(paint, palette, gameEndArea.box, gameEndArea.radius);
  ["GAME", "END", "AREA"].forEach((word, index) =>
    heading(paint, palette, word, gameEndArea.box.x + 8, gameEndArea.box.y + 7 + index * 14, 14, palette.inkMuted),
  );

  cardSpace(paint, palette, "cardSpaceTopLeft", ["THREAT", "DECK"], "deck", palette.stamp);
  cardSpace(paint, palette, "cardSpaceTopRight", ["THREAT DISCARD"], "discard", palette.stamp);
  protocolPlate(paint, palette, zoneParts("cardSpaceTopRight", "protocol slot")[0]!.box, "CRANE");
  cardSpace(paint, palette, "cardSpaceBottomLeft", ["PLAYER", "DECK"], "deck", palette.attention);
  cardSpace(paint, palette, "cardSpaceBottomRight", ["PLAYER", "DISCARD"], "discard", palette.attention);

  threatTrack(paint, palette);
  monthTrack(paint, palette);

  const objectives = zone("objectives").box;
  onMap(paint, palette, "1962 OBJECTIVES", objectives.x, objectives.y - 2, `800 14px ${palette.font.display}`);
  onMap(paint, palette, "Cross off each month you complete.", objectives.x, objectives.y + 14, `500 10px ${palette.font.ui}`);

  const incidents = zone("incidents");
  panel(paint, palette, incidents.box, incidents.radius);
  const plates = zoneParts("incidents", "protocol slot");
  const reminders = inset(incidents.box, 8);
  notes(paint, palette, "incidents", { ...reminders, height: plates[0]!.box.y - 8 - reminders.y }, [
    {
      heading: "INCIDENTS",
      lines: [
        "No city takes a 4th agent. Instead:",
        "1. Put an Incident token on the city.",
        "2. Read the incident on the bottom Threat card.",
        "3. Send that card to the Game End Area.",
      ],
    },
    { heading: "INCIDENT TOKENS", lines: ["A token lands on your city: scratch 1 cover. A safehouse spares you."] },
    {
      heading: "SURVEILLANCE",
      lines: ["Start your turn under surveillance: scratch 1 cover per eye, 3 at most. A safehouse spares you."],
    },
  ]);
  ["STRAW", "HADES", "ZEPHYR"].forEach((name, index) => protocolPlate(paint, palette, plates[index]!.box, name));
  protocolPlate(paint, palette, zone("protocolRabbit").box, "RABBIT");

  legend(paint, palette);

  const playerTurn = zone("playerTurn");
  panel(paint, palette, playerTurn.box, playerTurn.radius);
  notes(paint, palette, "playerTurn", inset(playerTurn.box, 8), [
    {
      heading: "PLAYER TURN",
      lines: [
        "1. Check surveillance",
        "2. Do 4 actions",
        "3. Mop up",
        "4. Draw 2 Player cards",
        "5. Draw Threat cards",
        "The hand limit holds at all times (usually 7 cards).",
      ],
    },
  ]);
}
