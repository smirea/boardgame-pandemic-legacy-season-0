<script lang="ts">
  import type { Affiliation, CityId, PassportColor, RegionId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { loadImageAsset } from "#lib/agents/identity.svelte.ts";
  import { CARD_WIDTH_REM, CARD_WIDTH_VARS, rootFontSizePx, type CardSize } from "#lib/design/tokens.ts";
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
    artUrl?: string;
    kind: DeckCardKind;
    affiliation?: Affiliation;
    city?: CityId;
    region?: RegionId;
    seat?: PassportColor;
    title?: string;
    code?: string;
    body?: string;
    timing?: string;
    size?: CardSize;
    fill?: boolean;
  };

  let {
    palette,
    mapBase,
    art = {},
    artUrl,
    kind,
    affiliation = "allied",
    city = "moscow",
    region = "europe",
    seat = "green",
    title = "",
    code = "70",
    body = "",
    timing,
    size = "xl",
    fill = false,
  }: Props = $props();

  let element = $state<HTMLCanvasElement>();
  let loadedArt = $state.raw<HTMLImageElement | undefined>(undefined);

  $effect(() => {
    const url = artUrl;
    if (!url) {
      loadedArt = undefined;
      return;
    }
    let cancelled = false;
    void loadImageAsset(url)
      .then((img) => {
        if (!cancelled) loadedArt = img;
      })
      .catch(() => {
        if (!cancelled) loadedArt = undefined;
      });
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    if (!element) return;
    const shownPx = CARD_WIDTH_REM[size] * rootFontSizePx();
    const resolution = Math.min(4, Math.max(2, Math.ceil((shownPx * devicePixelRatio) / CARD.width)));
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
        loadedArt ?? art.eventAirlift,
        title || "Airlift",
        body || "Move a pawn to any city or move a team to any city.",
        timing,
        resolution,
      );
    } else if (kind === "escalation") {
      painted = paintEscalationCard(palette, loadedArt ?? art.escalationAlert, resolution);
    } else if (kind === "satellite") {
      painted = paintSatelliteCard(palette, loadedArt ?? art.satelliteOrbit, region, resolution);
    } else if (kind === "symptom") {
      painted = paintSymptomCard(
        palette,
        loadedArt ?? art.symptomMemory,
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
        affiliation,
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
  const cardInfo = $derived.by(() => {
    if (kind === "threat") {
      const name = title || "Recognized";
      return { label: `Threat card: ${name} (${city})`, data: { kind, city, title: name } };
    }
    if (kind === "infection") {
      return { label: `Infection card: ${city}`, data: { kind, city } };
    }
    if (kind === "event") {
      const name = title || "Airlift";
      return { label: `Event card: ${name}`, data: { kind, title: name, ...(timing ? { timing } : {}) } };
    }
    if (kind === "escalation") {
      return { label: "Escalation card", data: { kind } };
    }
    if (kind === "satellite") {
      return { label: `Satellite card: ${region}`, data: { kind, region } };
    }
    if (kind === "symptom") {
      const name = title || "Memory Loss";
      return { label: `Symptom card: ${name}`, data: { kind, title: name } };
    }
    if (kind === "operations") {
      const name = title || "Acquire Sabik's Intel";
      return { label: `Operations card ${code}: ${name}`, data: { kind, code, title: name } };
    }
    if (kind === "temp-alias") {
      const name = title || "Field Courier";
      return { label: `Temporary alias card: ${name}`, data: { kind, title: name } };
    }
    return { label: `Reference card (${seat})`, data: { kind, seat } };
  });
</script>

<canvas
  bind:this={element}
  role="img"
  aria-label={cardInfo.label}
  style:width={fill ? "100%" : CARD_WIDTH_VARS[size]}
  {@attach feedback("DeckCard", () => cardInfo.data)}
></canvas>

<style>
  canvas {
    display: block;
    height: auto;
    border-radius: 6px;
    box-shadow: var(--shadow-slip);
  }
</style>
