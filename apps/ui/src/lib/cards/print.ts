import { pack } from "@repo/game";
import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
import { loadMapBase } from "#lib/board/mapBase.ts";
import { loadPaintFonts, readPalette, type Palette } from "#lib/scene/palette.ts";
import type { Card } from "./catalog.ts";
import { paintCardBack, paintCityCard, type CardMarks } from "./cityCard.ts";
import {
  paintEscalationCard,
  paintEventCard,
  paintInfectionCard,
  paintReferenceCard,
  paintSatelliteCard,
  paintSymptomCard,
  paintTemporaryAliasCard,
  paintThreatCard,
} from "./deckCards.ts";

export type CardStock = { palette: Palette; mapBase: HTMLImageElement };

export async function loadCardStock(): Promise<CardStock> {
  const palette = readPalette();
  const [mapBase] = await Promise.all([loadMapBase(), loadPaintFonts(palette)]);
  return { palette, mapBase };
}

export function scan(card: Card, reverse: boolean) {
  if (reverse) {
    if (!card.back) throw new Error(`No back for ${card.id}`);
    return card.back === "player" ? undefined : card.back.url;
  }
  return "url" in card.face ? card.face.url : undefined;
}

export async function printCard(
  { palette, mapBase }: CardStock,
  card: Card | null,
  reverse: boolean,
  marks: CardMarks,
  resolution: number,
) {
  if (reverse) return paintCardBack(palette, resolution);
  if (!card) throw new Error("Cannot print the face of a hidden card");
  const { face, title, text } = card;
  switch (face.kind) {
    case "city":
      return paintCityCard(palette, mapBase, face.city, marks, resolution);
    case "threat": {
      const { incidentTitle, incidentText } = pack.cityById[face.city];
      return paintThreatCard(palette, mapBase, face.city, incidentTitle, incidentText, resolution);
    }
    case "infection":
      return paintInfectionCard(palette, mapBase, face.city, face.intensity, resolution);
    case "event":
      return paintEventCard(
        palette,
        await loadImageAsset(face.art),
        title,
        text,
        undefined,
        resolution,
      );
    case "escalation":
      return paintEscalationCard(palette, await loadImageAsset(face.art), resolution);
    case "satellite":
      return paintSatelliteCard(palette, await loadImageAsset(face.art), face.region, resolution);
    case "symptom":
    case "relapse":
      return paintSymptomCard(
        palette,
        await loadImageAsset(face.art),
        title,
        text,
        face.kind,
        resolution,
      );
    case "alias":
      return paintTemporaryAliasCard(
        palette,
        face.affiliation,
        title,
        face.ability,
        face.cover,
        resolution,
      );
    case "reference":
      return paintReferenceCard(palette, face.seat, resolution, face.stickers);
    case "extra":
    case "legacy":
    case "operations":
      throw new Error(`Use the printed face for ${card.id}`);
  }
}
