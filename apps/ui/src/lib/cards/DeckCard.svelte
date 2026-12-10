<script lang="ts">
  import type { CityId, PassportColor, RegionId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import { CARD } from "./cityCard.ts";
  import {
    paintEscalationCard,
    paintEventCard,
    paintInfectionCard,
    paintOperationsCard,
    paintReferenceCard,
    paintSatelliteCard,
    paintSymptomCard,
    paintTemporaryAliasCard,
    paintThreatCard,
    type DeckArtSet,
    type DeckCardKind,
  } from "./deckCards.ts";

  type Props = {
    palette: Palette;
    mapBase: HTMLImageElement;
    art?: DeckArtSet;
    kind: DeckCardKind;
    city?: CityId;
    region?: RegionId;
    seat?: PassportColor;
    title?: string;
    code?: string;
    body?: string;
    timing?: string;
    shownAt?: number;
  };

  let {
    palette,
    mapBase,
    art = {},
    kind,
    city = "moscow",
    region = "europe",
    seat = "green",
    title = "",
    code = "70",
    body = "",
    timing,
    shownAt = 210,
  }: Props = $props();

  let element = $state<HTMLCanvasElement>();

  $effect(() => {
    if (!element) return;
    const resolution = Math.min(4, Math.max(2, Math.ceil((shownAt * devicePixelRatio) / CARD.width)));
    let painted: HTMLCanvasElement;
    if (kind === "threat") {
      painted = paintThreatCard(
        palette,
        mapBase,
        city,
        title || "Recognized",
        body || "Players in Europe or Africa not in a safehouse each lose 1 cover.",
        resolution,
      );
    } else if (kind === "infection") {
      painted = paintInfectionCard(palette, mapBase, city, resolution);
    } else if (kind === "event") {
      painted = paintEventCard(
        palette,
        art.eventAirlift,
        title || "Airlift",
        body || "Move a pawn to any city or move a team to any city.",
        timing,
        resolution,
      );
    } else if (kind === "escalation") {
      painted = paintEscalationCard(palette, art.escalationAlert, resolution);
    } else if (kind === "satellite") {
      painted = paintSatelliteCard(palette, art.satelliteOrbit, region, resolution);
    } else if (kind === "symptom") {
      painted = paintSymptomCard(
        palette,
        art.symptomMemory,
        title || "Memory Loss",
        body || "Cannot be discarded. Counts toward hand limit while in hand.",
        resolution,
      );
    } else if (kind === "operations") {
      painted = paintOperationsCard(
        palette,
        code,
        title || "Acquire Sabik's Intel",
        body || "Move an active Allied or Neutral team into the identified target city and execute Acquire Targets.",
        resolution,
      );
    } else if (kind === "temp-alias") {
      painted = paintTemporaryAliasCard(
        palette,
        "allied",
        title || "Field Courier",
        body || "Prologue temporary clearance. When you Drive/Ferry to an Allied city, you may move 1 extra city.",
        resolution,
      );
    } else {
      painted = paintReferenceCard(palette, seat, resolution);
    }
    element.width = painted.width;
    element.height = painted.height;
    element.getContext("2d")!.drawImage(painted, 0, 0);
  });
  const cardLabel = $derived(title ? `${kind} card: ${title}` : `${kind} card`);
</script>

<canvas
  bind:this={element}
  role="img"
  aria-label={cardLabel}
  style:width="{shownAt}px"
  {@attach feedback("DeckCard", () => ({ kind, title: title || undefined, city, region, seat, code }))}
></canvas>

<style>
  canvas {
    display: block;
    height: auto;
    border-radius: 6px;
    box-shadow: var(--shadow-slip);
  }
</style>
