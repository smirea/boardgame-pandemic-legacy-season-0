import type { Affiliation, OccupationId } from "@repo/game";
import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
import london from "./art/london.webp";
import moscow from "./art/moscow.webp";
import airport from "./art/airport.webp";
import farm from "./art/farm.webp";
import clinic from "./art/clinic.webp";
import plane from "./art/plane.webp";

export const papers = {
  allied: { scene: london, heading: "Diplomatic" },
  neutral: { scene: airport, heading: "Civil" },
  soviet: { scene: moscow, heading: "Service" },
} satisfies Record<Affiliation, { scene: string; heading: string }>;

export function occupationPrint(id: OccupationId) {
  switch (id) {
    case "clinic-planner":
      return clinic;
    case "cargo-pilot":
      return plane;
    case "collective-manager":
      return farm;
    default:
      return getCardArtUrl("occupation", id);
  }
}

export function fitLine(element: HTMLElement) {
  const parent = element.parentElement!;
  const observer = new ResizeObserver(() => {
    element.style.scale = `${Math.min(1, parent.clientWidth / element.offsetWidth)} 1`;
  });
  observer.observe(element);
  observer.observe(parent);
  return () => observer.disconnect();
}
