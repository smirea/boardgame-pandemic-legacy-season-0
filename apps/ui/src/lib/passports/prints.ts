import type { Affiliation, OccupationId } from "@repo/game";
import { pack } from "@repo/game";
import { untrack } from "svelte";
import type { PrintFailures } from "#lib/cards/print.ts";
import london from "./art/london.webp";
import moscow from "./art/moscow.webp";
import airport from "./art/airport.webp";

export const papers = {
  allied: { scene: london, heading: "Diplomatic" },
  neutral: { scene: airport, heading: "Civil" },
  soviet: { scene: moscow, heading: "Service" },
} satisfies Record<Affiliation, { scene: string; heading: string }>;

const stock = import.meta.glob<string>("./art/occupations/*.webp", { import: "default", eager: true });
const plates = new Map(pack.occupations.map(({ id }) => {
  const print = stock[`./art/occupations/${id}.webp`];
  if (!print) throw new Error("Missing occupation illustration for " + id);
  return [id, print] as const;
}));

export function occupationPrint(id: OccupationId) {
  const print = plates.get(id);
  if (!print) throw new Error("Missing occupation illustration for " + id);
  return print;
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
  const photo = contacts.get(id);
  if (!photo) throw new Error("Missing contact photograph for " + id);
  return photo;
}

const missing = new Set<HTMLImageElement>();

export function watchPrint(failures: PrintFailures, label: () => string) {
  return (image: HTMLImageElement) => {
    const source = image.src;
    // Each print is keyed. A new projection of the same page must keep its focused retry.
    const name = untrack(label);
    function retry() {
      if (missing.delete(image)) image.src = source;
    }
    function settle() {
      if (!image.naturalWidth) {
        image.style.visibility = "hidden";
        missing.add(image);
        failures.set(retry, name);
        return;
      }
      image.style.visibility = "";
      failures.delete(retry);
      // The picker and the budget can stay mounted beneath a second copy of the same print.
      for (const other of missing) {
        if (other.src !== source) continue;
        missing.delete(other);
        other.src = source;
      }
    }
    image.addEventListener("load", settle);
    image.addEventListener("error", settle);
    if (image.complete) untrack(settle);
    return () => {
      image.removeEventListener("load", settle);
      image.removeEventListener("error", settle);
      missing.delete(image);
      failures.delete(retry);
    };
  };
}
