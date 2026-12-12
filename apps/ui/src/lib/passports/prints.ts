import type { Affiliation, OccupationId } from "@repo/game";
import { pack } from "@repo/game";
import london from "./art/london.webp";
import moscow from "./art/moscow.webp";
import airport from "./art/airport.webp";

export const papers = {
  allied: { scene: london, heading: "Diplomatic" },
  neutral: { scene: airport, heading: "Civil" },
  soviet: { scene: moscow, heading: "Service" },
} satisfies Record<Affiliation, { scene: string; heading: string }>;

const stock = import.meta.glob<string>("./art/*.webp", { import: "default", eager: true });
const plateNames: Partial<Record<OccupationId, string>> = { "clinic-planner": "clinic", "collective-manager": "farm", "cargo-pilot": "plane" };
const plates = new Map(pack.occupations.map(({ id }) => {
  const name = plateNames[id] ?? id;
  const print = stock[`./art/${name}.webp`];
  if (!print) throw new Error("Missing occupation illustration for " + id);
  return [id, print] as const;
}));

export function occupationPrint(id: OccupationId) {
  return plates.get(id)!;
}

export function fitLine(element: HTMLElement) {
  const parent = element.parentElement!;
  const observer = new ResizeObserver(() => {
    element.style.scale = `${Math.min(1, parent.clientWidth / Math.max(1, element.offsetWidth))} 1`;
  });
  observer.observe(element);
  observer.observe(parent);
  return () => observer.disconnect();
}

const photographs = import.meta.glob<string>("./art/contacts/*.webp", { import: "default", eager: true });
const contacts = new Map(pack.assets.filter((asset) => asset.category === "contact").map(({ id }) => {
  const photo = photographs[`./art/contacts/${id}.webp`];
  if (!photo) throw new Error("Missing contact photograph for " + id);
  return [id, photo] as const;
}));

export function contactPhoto(id: keyof typeof pack.assetById) {
  return contacts.get(id)!;
}
