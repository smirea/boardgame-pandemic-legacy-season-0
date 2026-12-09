import type { TravelMode } from "#lib/board/mapData.ts";
import type { Channels, Sequence, Step } from "#lib/motion/sequence.ts";
import type { SheetPose, Spot, StandingPose } from "./layout.ts";

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Every motion on the desk is one of these: plain data built from where things are and where they are going.
 * Common input stays under about half a second; only the camera and anything thrown takes longer.
 */

export type Shuffle = { actor: string; to: StandingPose; why: string };

const VEHICLE_CHANNEL: Record<TravelMode, "car" | "ferry" | "plane"> = {
  land: "car",
  sea: "ferry",
  air: "plane",
};

const VEHICLE_LABEL: Record<TravelMode, string> = {
  land: "1962 spy roadster",
  sea: "coastal spy launch",
  air: "twin-prop covert airliner",
};

export function pawnHop(
  actor: string,
  who: string,
  from: Spot,
  to: StandingPose,
  city: string,
  shuffles: Shuffle[],
  mode: TravelMode = "air",
): Sequence {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  const baseMs = mode === "air" ? 560 : mode === "sea" ? 520 : 440;
  const ms = Math.round(clamp(baseMs + distance * 740, 460, 940));
  const heading = Math.round((Math.atan2(-dz, dx) * 180) / Math.PI);
  const morphMs = Math.min(135, Math.round(ms * 0.22));
  const cruiseMs = Math.max(80, ms - morphMs * 2);
  const channel = VEHICLE_CHANNEL[mode];
  const arc =
    mode === "air"
      ? clamp(0.055 + distance * 0.16, 0.055, 0.125)
      : mode === "sea"
        ? 0.008
        : clamp(0.014 + distance * 0.03, 0.014, 0.024);

  const pitchSteps: Step[] =
    mode === "air"
      ? [
          { move: actor, to: { vehPitch: 17, vehRoll: 0 }, ms: Math.round(ms * 0.34), ease: "glide", as: "noses up into climb" },
          { move: actor, to: { vehPitch: -15, vehRoll: 0 }, ms: Math.round(ms * 0.48), ease: "glide", as: "dips nose onto approach" },
          { move: actor, to: { vehPitch: 0, vehRoll: 0 }, ms: Math.round(ms * 0.18) + 80, ease: "settle", as: "levels on touchdown" },
        ]
      : mode === "sea"
        ? [
            { move: actor, to: { vehRoll: 8, vehPitch: 2 }, ms: Math.round(ms * 0.28), ease: "glide", as: "heels into the swell" },
            { move: actor, to: { vehRoll: -8, vehPitch: -1 }, ms: Math.round(ms * 0.36), ease: "glide", as: "rolls across the wake" },
            { move: actor, to: { vehRoll: 0, vehPitch: 0 }, ms: Math.round(ms * 0.36), ease: "settle", as: "settles into harbor" },
          ]
        : [
            { move: actor, to: { vehPitch: 4, vehRoll: 0 }, ms: Math.round(ms * 0.28), ease: "snap", as: "accelerates down the highway" },
            { move: actor, to: { vehPitch: -3, vehRoll: 0 }, ms: Math.round(ms * 0.44), ease: "glide", as: "brakes into town" },
            { move: actor, to: { vehPitch: 0, vehRoll: 0 }, ms: Math.round(ms * 0.28), ease: "settle", as: "suspends level" },
          ];

  return {
    name: `${who} travels to ${city} by ${VEHICLE_LABEL[mode]}`,
    steps: [
      {
        move: actor,
        to: { vehRy: heading, car: 0, ferry: 0, plane: 0 },
        ms: 0,
        as: `aligns ${VEHICLE_LABEL[mode]} toward ${city}`,
      },
      {
        together: [
          {
            inOrder: [
              {
                move: actor,
                to: { x: to.x, y: to.y, z: to.z, ry: to.ry, rz: to.rz, scale: to.scale },
                ms,
                ease: "glide",
                arc,
                place: city,
              },
              { mark: "pawn lands" },
            ],
          },
          {
            inOrder: [
              { move: actor, to: { [channel]: 1 }, ms: morphMs, ease: "snap", as: `morphs into ${VEHICLE_LABEL[mode]}` },
              { wait: cruiseMs, why: `cruises to ${city}` },
              { move: actor, to: { [channel]: 0 }, ms: morphMs, ease: "settle", as: "morphs back into passport standee" },
            ],
          },
          { inOrder: pitchSteps },
          ...shuffles.map(
            (other): Step => ({
              move: other.actor,
              to: { x: other.to.x, y: other.to.y, z: other.to.z, ry: other.to.ry, rz: other.to.rz, scale: other.to.scale },
              ms: 260,
              ease: "glide",
              as: other.why,
            }),
          ),
        ],
      },
    ],
  };
}

export function pawnPicked(actor: string, who: string, at: StandingPose): Sequence {
  return {
    name: `${who} is taken in hand`,
    steps: [
      {
        together: [
          { move: actor, to: { y: at.y }, ms: 300, ease: "glide", arc: 0.022, as: "bobs 2 cm off the map and back" },
          {
            inOrder: [
              { move: actor, to: { rz: at.rz + 8 }, ms: 110, ease: "snap", as: "tips 8°" },
              { move: actor, to: { rz: at.rz }, ms: 380, ease: "settle", as: "rocks back into its fan slot" },
            ],
          },
        ],
      },
    ],
  };
}

export function ringTo(spot: Spot | null, city: string | null): Sequence {
  const steps: Step[] = [{ move: "ring", to: { drawn: 0 }, ms: 90, ease: "linear", as: "is rubbed out" }];
  if (spot && city) {
    steps.push(
      { move: "ring", to: { x: spot.x, y: spot.y, z: spot.z }, ms: 0, as: `is put down, undrawn, at ${city}` },
      { move: "ring", to: { drawn: 1 }, ms: 210, ease: "glide", as: `draws itself once round ${city}` },
    );
  }
  return { name: city ? `Highlight ${city}` : "Highlight cleared", steps };
}

export type PassportMove = { actor: string; who: string; rest: Channels; open: Channels };

/** Thrown from the edge of the desk, opening in the air, while the camera leans in to read it. */
export function passportOpen(passport: PassportMove, lean: Channels, closing: PassportMove | null): Sequence {
  const steps: Step[] = [
    { move: passport.actor, to: { x: passport.open.x!, y: passport.open.y!, z: passport.open.z!, ry: passport.open.ry! }, ms: 460, ease: "toss", arc: 0.07, place: "the open desk in front of the seat" },
    {
      inOrder: [
        { wait: 150, why: "the passport is in the air before its cover moves" },
        { move: passport.actor, to: { open: 1 }, ms: 520, ease: "settle", as: "cover swings open and slaps flat" },
        { mark: "passport lands open" },
      ],
    },
    { move: "camera", to: lean, ms: 640, ease: "glide", as: "leans in over the open passport" },
  ];
  if (closing) steps.push(...putAway(closing));
  return { name: `${passport.who} throws their passport open`, steps: [{ together: steps }] };
}

function putAway(passport: PassportMove): Step[] {
  return [
    { move: passport.actor, to: { open: 0 }, ms: 260, ease: "snap", as: "cover snaps shut" },
    {
      inOrder: [
        { wait: 120, why: "it closes before it is slid away" },
        { move: passport.actor, to: { x: passport.rest.x!, y: passport.rest.y!, z: passport.rest.z!, ry: passport.rest.ry! }, ms: 380, ease: "glide", place: "its place on the edge of the desk" },
      ],
    },
  ];
}

export function passportClose(passport: PassportMove, home: Channels): Sequence {
  return {
    name: `${passport.who} puts their passport away`,
    steps: [{ together: [...putAway(passport), { move: "camera", to: home, ms: 520, ease: "glide", as: "sits back to see the whole map" }] }],
  };
}

export type CardMove = { actor: string; name: string };

export function cardDrawn(card: CardMove, deckTop: number, reading: Channels, held: { card: CardMove; pile: Channels } | null): Sequence {
  const steps: Step[] = [
    {
      inOrder: [
        { move: card.actor, to: { y: deckTop + 0.03 }, ms: 110, ease: "snap", as: "peels 3 cm off the deck" },
        { move: card.actor, to: reading, ms: 430, ease: "glide", arc: 0.025, place: "reading distance, square to the lens" },
        { mark: "card readable" },
      ],
    },
  ];
  if (held) steps.push(...discard(held.card, held.pile));
  return { name: `Draw ${card.name}`, steps: [{ together: steps }] };
}

function discard(card: CardMove, pile: Channels): Step[] {
  return [
    {
      inOrder: [
        { move: card.actor, to: pile, ms: 420, ease: "toss", arc: 0.04, place: "the discard pile" },
        { mark: "card lands" },
      ],
    },
  ];
}

export function cardDiscarded(card: CardMove, pile: Channels): Sequence {
  return { name: `Discard ${card.name}`, steps: discard(card, pile) };
}

/** The discard pile goes back on the deck one card at a time, each a beat behind the last. */
export function cardsRestacked(cards: { card: CardMove; deck: Channels }[]): Sequence {
  return {
    name: "Discards go back on the deck",
    steps: [
      {
        together: cards.map(({ card, deck }, index) => ({
          inOrder: [
            ...(index === 0 ? [] : [{ wait: index * 90, why: "one card behind the last" }]),
            { move: card.actor, to: deck, ms: 380, ease: "glide", arc: 0.05, place: "the deck, face down" },
          ] satisfies Step[],
        })),
      },
    ],
  };
}

export function monthToggled(index: number, name: string, crossed: boolean): Sequence {
  return {
    name: crossed ? `${name} is crossed off` : `${name} is unmarked`,
    steps: [
      {
        move: `month-${index}`,
        to: { crossed: crossed ? 1 : 0 },
        ms: 180,
        ease: "snap",
        as: crossed ? "is crossed off in grease pencil" : "cross-off is rubbed out",
      },
    ],
  };
}

export function threatMoved(to: SheetPose, slot: number, rate: number): Sequence {
  return {
    name: `Threat level moves to slot ${slot + 1} (rate ${rate})`,
    steps: [
      {
        move: "threat-marker",
        to: { x: to.x, y: to.y, z: to.z, rx: to.rx, rz: to.rz },
        ms: 260,
        ease: "glide",
        arc: 0.018,
        place: `slot ${slot + 1} (rate ${rate})`,
      },
    ],
  };
}

export function dreadShifted(
  to: Channels,
  label: string,
  threat?: { to: SheetPose; slot: number; rate: number },
): Sequence {
  const steps: Step[] = [
    {
      move: "dread",
      to,
      ms: 460,
      ease: "glide",
      as: `tightens desk lighting and tension markings (${label.toLowerCase()})`,
    },
  ];
  if (threat) {
    steps.push({
      move: "threat-marker",
      to: { x: threat.to.x, y: threat.to.y, z: threat.to.z, rx: threat.to.rx, rz: threat.to.rz },
      ms: 280,
      ease: "glide",
      arc: 0.018,
      place: `slot ${threat.slot + 1} (rate ${threat.rate})`,
    });
  }
  return {
    name: label,
    steps: steps.length > 1 ? [{ together: steps }] : steps,
  };
}
