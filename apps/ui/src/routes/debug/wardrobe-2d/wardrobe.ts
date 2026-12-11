import { pack, type Affiliation } from "@repo/game";
import airport from "./art/airport.webp";
import beret from "./art/beret.webp";
import bob from "./art/bob.webp";
import cairo from "./art/cairo.webp";
import clinic from "./art/clinic.webp";
import crop from "./art/crop.webp";
import curls from "./art/curls.webp";
import farm from "./art/farm.webp";
import flight from "./art/flight.webp";
import istanbul from "./art/istanbul.webp";
import leningrad from "./art/leningrad.webp";
import london from "./art/london.webp";
import mexico from "./art/mexico.webp";
import moscow from "./art/moscow.webp";
import paris from "./art/paris.webp";
import plane from "./art/plane.webp";
import prague from "./art/prague.webp";
import sweep from "./art/sweep.webp";
import tailleur from "./art/tailleur.webp";
import ushanka from "./art/ushanka.webp";
import waves from "./art/waves.webp";
import wool from "./art/wool.webp";

export const cuts = {
  waves: { label: "Marcel waves", image: waves, frame: "translate(0 0)" },
  curls: { label: "Blonde curls", image: curls, frame: "translate(12 -4)" },
  bob: { label: "Blunt bob", image: bob, frame: "translate(12 -4)" },
  sweep: { label: "Pompadour", image: sweep, frame: "translate(14 -8)" },
  crop: { label: "Side part", image: crop, frame: "translate(12 -8)" },
};
export const hats = {
  bare: { label: "Bareheaded", image: null },
  beret: { label: "Wool beret", image: beret },
  ushanka: { label: "Ushanka", image: ushanka },
};
export const suits = {
  tailleur: { label: "Bow suit", image: tailleur },
  flight: { label: "Flight jacket", image: flight },
  wool: { label: "Greatcoat", image: wool },
};
export const frames = {
  horn: { label: "Horn rims" },
  sun: { label: "Sunglasses" },
  wire: { label: "Gold wire" },
  none: { label: "No glasses" },
};

export type Look = {
  hair: keyof typeof cuts;
  hat: keyof typeof hats;
  suit: keyof typeof suits;
  glasses: keyof typeof frames;
};

export type Identity = Look & {
  given: string;
  surname: string;
  city: string;
  serial: string;
  scratched: number;
};

export const papers = {
  allied: {
    scene: london,
    heading: "Diplomatic",
    occupation: pack.occupationById["clinic-planner"],
    print: clinic,
    stamps: [paris, istanbul],
  },
  neutral: {
    scene: airport,
    heading: "Civil",
    occupation: pack.occupationById["cargo-pilot"],
    print: plane,
    stamps: [mexico, cairo],
  },
  soviet: {
    scene: moscow,
    heading: "Service",
    occupation: pack.occupationById["collective-manager"],
    print: farm,
    stamps: [prague, leningrad],
  },
};

export function fitLine(element: HTMLElement) {
  const parent = element.parentElement!;
  const observer = new ResizeObserver(() => {
    element.style.scale = `${Math.min(1, parent.clientWidth / element.offsetWidth)} 1`;
  });
  observer.observe(element);
  observer.observe(parent);
  return () => observer.disconnect();
}

type Agent = {
  name: string;
  born: number;
  styles: Look["hair"][];
  aliases: Record<Affiliation, Identity>;
};

export function openFiles(): Agent[] {
  return [
    {
      name: "Simone Hargreave",
      born: 1928,
      styles: ["waves", "curls", "bob"],
      aliases: {
        allied: {
          given: "Simone Ruth", surname: "Hargreave", city: "Leeds", serial: "B 77102",
          hair: "waves", hat: "bare", suit: "tailleur", glasses: "horn", scratched: 0,
        },
        neutral: {
          given: "Eva", surname: "Vermeer", city: "Delft", serial: "H 40519",
          hair: "waves", hat: "beret", suit: "flight", glasses: "sun", scratched: 0,
        },
        soviet: {
          given: "Nina", surname: "Kovaleva", city: "Minsk", serial: "K 31648",
          hair: "waves", hat: "ushanka", suit: "wool", glasses: "none", scratched: 0,
        },
      },
    },
    {
      name: "Vera Chan",
      born: 1924,
      styles: ["sweep", "crop"],
      aliases: {
        allied: {
          given: "Vera", surname: "Chan", city: "Hong Kong", serial: "B 82971",
          hair: "sweep", hat: "bare", suit: "tailleur", glasses: "wire", scratched: 0,
        },
        neutral: {
          given: "Irene", surname: "Tan", city: "Singapore", serial: "S 68420",
          hair: "crop", hat: "beret", suit: "flight", glasses: "none", scratched: 0,
        },
        soviet: {
          given: "Lidia", surname: "Kim", city: "Alma-Ata", serial: "D 10877",
          hair: "sweep", hat: "ushanka", suit: "wool", glasses: "horn", scratched: 0,
        },
      },
    },
  ];
}
