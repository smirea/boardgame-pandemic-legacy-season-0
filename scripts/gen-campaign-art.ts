#!/usr/bin/env bun
/**
 * Generates cohesive 1962 Saul Bass / archival print visual artwork for every missing
 * Event card, Symptom card (+ Relapse), Asset/Equipment/Contact/Visa, Cover Occupation,
 * and Showstopper Story Illustration across Prologue -> December of Pandemic Legacy: Season 0.
 *
 * Uses xAI Grok (`grok-imagine-image-2.0`) + ImageMagick WebP optimization.
 * Resumable: skips any destination WebP already on disk (> 2 KB) unless `--force` or `--only <id>`.
 * Always writes `apps/ui/src/lib/story/artManifest.generated.ts`.
 *
 * Usage:
 *   ./scripts/gen-campaign-art.ts
 *   ./scripts/gen-campaign-art.ts --only event-forecast
 *   ./scripts/gen-campaign-art.ts --category story
 *   ./scripts/gen-campaign-art.ts --manifest-only
 *   ./scripts/gen-campaign-art.ts --force
 */
import { $ } from "bun";
import { existsSync, statSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { ArtAssetCategory } from "../apps/ui/src/lib/story/contract.ts";

const ROOT = resolve(dirname(import.meta.path), "..");
const STATIC_ROOT = resolve(ROOT, "apps/ui/static");
const MANIFEST_OUT = resolve(ROOT, "apps/ui/src/lib/story/artManifest.generated.ts");

const CONCURRENCY = 6;

type ArtSpec = {
  category: ArtAssetCategory;
  id: string;
  outRel: string; // path relative to apps/ui/static, e.g. "/art/cards/event-forecast.webp"
  aspect: "4:3" | "3:4" | "16:9" | "1:1";
  maxSize: number;
  quality: number;
  existing?: boolean;
  prompt: string;
};

const STYLE_EVENT =
  "1962 mid-century modernist espionage woodcut and linocut editorial illustration on warm aged archival cream paper (#F2EAD7). Bold pitch-black charcoal ink linework with crisp hand-carved hatching, dramatic Saul Bass diagonal composition, dynamic shadow play, subtle newsprint paper grain. Strictly zero text, zero letters, zero numbers, zero borders, zero frames, clean full-bleed cream margins.";

const STYLE_SYMPTOM =
  "1962 vintage medical textbook anatomical stipple engraving and distressed etching on aged warm manila archive paper (#ECE2C8). Intricate charcoal-black ink crosshatching and stippling infused with muted sickly olive-ochre biological contagion ink wash (#5A6432). Clinical Cold War bio-dossier atmosphere. Strictly zero text, zero letters, zero numbers, zero borders, zero frames.";

const STYLE_GEAR =
  "1962 Cold War CIA technical quartermaster field manual illustration on warm aged cream archival paper (#F2EAD7). Crisp black charcoal ink pen-and-ink linework with restrained muted slate-blue and brass-ochre mid-century flat print spot-color accents, Saul Bass graphic clarity, subtle archival paper tooth. Centered iconic object study. Strictly zero text, zero letters, zero numbers, zero borders, zero frames.";

const STYLE_VISA =
  "1962 diplomatic passport ink-stamp and engraved guilloche customs emblem centered on warm vintage security cream paper (#F1E9D6). Authentic slightly worn rubber-stamp ink texture, fine geometric engraving arcs, mid-century modernist travel iconography, crisp symmetrical seal craft. Strictly zero legible text, zero words, zero letters, zero numbers, zero outer rectangular card border.";

const STYLE_STORY =
  "1962 Cold War espionage cinema key-art illustration in Saul Bass and classic mid-century graphic novel gouache and ink print style. Dramatic chiaroscuro lighting, rich archival print grain, cinematic widescreen framing, restrained 1962 palette of deep ink charcoal, warm tungsten manila, Soviet crimson, and cyan blueprint accents. Strictly zero text, zero titles, zero watermarks, zero borders.";

export const ART_SPECS: readonly ArtSpec[] = [
  // =========================================================================
  // EVENTS (17 total — airlift already exists on disk)
  // =========================================================================
  {
    category: "event",
    id: "airlift",
    outRel: "/art/cards/event-airlift.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    existing: true,
    prompt: "",
  },
  {
    category: "event",
    id: "a-holdover-from-the-war",
    outRel: "/art/cards/event-a-holdover-from-the-war.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A weathered 1962 European brick townhouse safehouse doorway at dusk with iron stairs, half-shuttered upstairs window, and heavy cellar door tucked down a quiet cobbled side street. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "counter-intelligence",
    outRel: "/art/cards/event-counter-intelligence.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A gloved intelligence officer's hand tipping a smoldering classified file card into a heavy glass ashtray beside a spinning reel-to-reel magnetic tape deck and cipher wheel. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "cover-of-darkness",
    outRel: "/art/cards/event-cover-of-darkness.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A sleek 1962 European spy sedan with headlights switched off gliding silently down a rain-slicked midnight cobblestone alley beneath towering arched shadows and mist. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "forecast",
    outRel: "/art/cards/event-forecast.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A brass magnifying loupe and compass dividers hovering over a folded geopolitical world map with pinned trajectories and sweeping strategic route arcs. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "bureaucratic-entanglements",
    outRel: "/art/cards/event-bureaucratic-entanglements.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A towering precariously leaning stack of 1962 government dossier folders bound in tangled knotted twine with heavy wooden office rubber stamps and spilled paperclips. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "encoded-messages",
    outRel: "/art/cards/event-encoded-messages.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A 1962 spy cipher wheel, brass Morse telegraph key, fountain pen, and curled perforated teletype paper ribbon laid diagonally across a desk. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "weekend-rendezvous",
    outRel: "/art/cards/event-weekend-rendezvous.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `Two 1962 covert operatives in trenchcoats and fedoras sitting back-to-back on an iron park bench beside a misty river embankment with an arched bridge in the distance. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "scramble-teams",
    outRel: "/art/cards/event-scramble-teams.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `Three 1962 European surveillance panel vans accelerating outward in dramatic diverging diagonal arcs with crisp motion streaks across a rainy airfield tarmac. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "diversion",
    outRel: "/art/cards/event-diversion.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A billowing decoy smoke flare erupting on a dark cobbled square as sweeping searchlights turn toward the smoke while a lone trenchcoat silhouette slips away into the opposite alley. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "one-quiet-night",
    outRel: "/art/cards/event-one-quiet-night.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A hushed moonlit 1962 European city skyline of pitched slate rooftops, calm still clouds, and a solitary quiet radio mast silhouetted against a crisp crescent moon. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "undocumented-actions",
    outRel: "/art/cards/event-undocumented-actions.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A shadowed hand sliding an unmarked sealed manila envelope beneath a heavy locked desk drawer next to a brass skeleton key and snuffed candle. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "extended-time",
    outRel: "/art/cards/event-extended-time.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A dramatic close-up of a 1962 precision mechanical chronograph stopwatch tilted dynamically with sweeping hands, sub-dials, and radiating geometric tick marks. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "border-security",
    outRel: "/art/cards/event-border-security.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A 1962 Cold War frontier roadblock checkpoint with striped barrier gate arm, timber guardhouse, coiled barbed wire, and a sharp diagonal searchlight beam cutting through night fog. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "trial-vaccine",
    outRel: "/art/cards/event-trial-vaccine.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A 1962 vintage glass-and-steel medical syringe alongside three sealed glass vaccine ampoules arranged neatly on an angled stainless clinic tray. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "spectrum-interference",
    outRel: "/art/cards/event-spectrum-interference.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A 1962 rooftop parabolic radio jamming antenna dish firing jagged geometric interference wave arcs upward to shatter an orbital signal beam in the sky. ${STYLE_EVENT}`,
  },
  {
    category: "event",
    id: "decryption-book",
    outRel: "/art/cards/event-decryption-book.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A thick leather-bound 1962 cipher codebook splayed open atop rolled architectural compound blueprints beside brass drafting compasses and a heavy iron security key. ${STYLE_EVENT}`,
  },

  // =========================================================================
  // SYMPTOMS (12 total — memory-loss already exists as symptom-memory.webp) + RELAPSE
  // =========================================================================
  {
    category: "symptom",
    id: "memory-loss",
    outRel: "/art/cards/symptom-memory.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    existing: true,
    prompt: "",
  },
  {
    category: "symptom",
    id: "mild-paralysis",
    outRel: "/art/cards/symptom-mild-paralysis.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `Anatomical forearm and stiffened human hand with fine nerve pathways branching from the wrist, frozen in rigid geometric tension rings of muted olive contagion ink. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "difficulty-breathing",
    outRel: "/art/cards/symptom-difficulty-breathing.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `Anatomical cross-section of human ribcage and bronchial lungs constricted by spiraling dark stippled bands and olive-ochre misty spore clouds. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "lack-of-coordination",
    outRel: "/art/cards/symptom-lack-of-coordination.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `An anatomical human figure silhouette losing balance across off-kilter concentric equilibrium rings and fractured plumb-line vectors dissolving into stipple dust. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "slurred-speech",
    outRel: "/art/cards/symptom-slurred-speech.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A profile engraving of a human jaw, throat, and vocal larynx emitting warped, sagging acoustic waveform oscillations dissolving into blurred olive ink droplets. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "tremors",
    outRel: "/art/cards/symptom-tremors.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `An outstretched anatomical human hand double-exposed in sharp vibrating stroboscopic ink echoes with jagged seismograph tremor arcs radiating from the fingertips. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "slow-response-time",
    outRel: "/art/cards/symptom-slow-response-time.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A human brain and spinal reflex arc overlaid with lagging trailing pendulum rings and delayed neural spark gaps drifting into stippled olive haze. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "tingling-limbs",
    outRel: "/art/cards/symptom-tingling-limbs.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `Anatomical engraving of human arms and legs crackling with dense static stipple prickles and fine electric needle-like peripheral nerve bursts in olive-ochre ink. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "blurred-vision",
    outRel: "/art/cards/symptom-blurred-vision.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A detailed anatomical human eye with overlapping double-refracted iris rings, unfocused optical refraction arcs, and creeping olive-charcoal visual static. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "weakness",
    outRel: "/art/cards/symptom-weakness.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `An anatomical engraving of hunched human shoulders and musculature fraying into faint broken stipple fibers and downward-draining olive shadow lines. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "persistent-headache",
    outRel: "/art/cards/symptom-persistent-headache.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A classical profile of a human cranium pierced at the temple by tight pulsing concentric pressure rings and jagged radiating stress fractures in charcoal and muted olive. ${STYLE_SYMPTOM}`,
  },
  {
    category: "symptom",
    id: "radiating-back-pain",
    outRel: "/art/cards/symptom-radiating-back-pain.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A posterior anatomical engraving of the human vertebral spine with sharp flaring nerve shockwaves radiating symmetrically outward from the lower vertebrae in charcoal and olive wash. ${STYLE_SYMPTOM}`,
  },
  {
    category: "special",
    id: "relapse",
    outRel: "/art/cards/relapse.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    prompt: `A dramatic 1962 medical crisis engraving showing a spiked pathogen cell erupting anew from dormant scar tissue inside a shattered clinical glass Petri dish, dark charcoal stippling with intense sickly olive-ochre and dark crimson warning halos. ${STYLE_SYMPTOM}`,
  },

  // =========================================================================
  // SPECIAL EXISTING CARDS (already on disk)
  // =========================================================================
  {
    category: "special",
    id: "escalation",
    outRel: "/art/cards/escalation-alert.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    existing: true,
    prompt: "",
  },
  {
    category: "special",
    id: "satellite",
    outRel: "/art/cards/satellite-orbit.webp",
    aspect: "4:3",
    maxSize: 768,
    quality: 88,
    existing: true,
    prompt: "",
  },

  // =========================================================================
  // ASSETS: 16 GEAR ITEMS
  // =========================================================================
  {
    category: "asset",
    id: "spy-camera",
    outRel: "/art/assets/spy-camera.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A sleek 1962 brushed-silver Minox subminiature spy camera slid open beside a tiny film cassette and delicate metal measuring chain. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "auth-424",
    outRel: "/art/assets/auth-424.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A 1962 perforated intelligence clearance punch-card badge clipped to a brass cryptographic key ring with a heavy red wax seal emblem. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "tracking-device",
    outRel: "/art/assets/tracking-device.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A compact 1962 magnetic covert homing transmitter pod with a telescoping wire antenna, rotary dial switch, and subtle concentric signal arcs. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "auth-715",
    outRel: "/art/assets/auth-715.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A 1962 high-priority encrypted tactical dispatch pouch with brass lock clasp, coiled teletype tape ribbon, and heavy circular dispatch seal. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "auth-405",
    outRel: "/art/assets/auth-405.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A 1962 covert air-transport logistics pass portfolio with miniature brass aircraft wing pin, route dividers, and embossed star seal. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "gunbrella",
    outRel: "/art/assets/gunbrella.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A tailored black 1962 Cold War gentleman's rolled umbrella with curved mahogany handle angled diagonally, revealing a precision concealed dart mechanism at its brass tip ferrule. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "black-book",
    outRel: "/art/assets/black-book.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A battered pocket-sized 1962 black pebbled leather contact ledger bound with an elastic band, tucked brass fountain pen, and corner brass rivets. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "code-book",
    outRel: "/art/assets/code-book.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A thick clothbound 1962 diplomatic cipher codebook opened flat to geometric grid diagrams alongside a brass proportional divider and loupe. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "forged-papers",
    outRel: "/art/assets/forged-papers.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A covert 1962 forger's kit of fanned blank transit passports, carved rubber seal stamp, tin inkpad, fine steel nib pen, and jeweler's loupe. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "experimental-medicine",
    outRel: "/art/assets/experimental-medicine.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A 1962 padded leather field vial case opened to show two sealed apothecary glass serum bottles glowing with muted olive-amber reagent and a glass dropper pipette. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "portable-computing-device",
    outRel: "/art/assets/portable-computing-device.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A 1962 precision mechanical Curta-style cylindrical hand-crank cipher calculator in matte black enamel and brushed steel with knurled setting sliders and rotary top crank. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "suitcase-full-of-money",
    outRel: "/art/assets/suitcase-full-of-money.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A classic 1962 dark leather hard-shell diplomat attache briefcase popped open on brass hinges, packed tightly with neat paper-banded stacks of crisp vintage banknotes. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "shortwave-radio",
    outRel: "/art/assets/shortwave-radio.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A rugged 1962 Cold War suitcase shortwave transceiver radio opened to reveal glowing vacuum tubes, precision rotary tuning dials, Bakelite headphones, and a brass Morse key. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "unapproved-supplements",
    outRel: "/art/assets/unapproved-supplements.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A vintage 1962 dark amber glass apothecary bottle with ribbed steel cap tilted on its side beside spilled unlabeled medical capsules and a small steel mortar scoop. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "infrared-goggles",
    outRel: "/art/assets/infrared-goggles.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A bulky 1962 prototype military dual-barrel infrared night-vision optic headset with heavy rubber eyecups, canvas head straps, and coiled power cord. ${STYLE_GEAR}`,
  },
  {
    category: "asset",
    id: "prescription-pills",
    outRel: "/art/assets/prescription-pills.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A sleek 1962 brushed-aluminum hinged pocket pillbox opened to display neat rows of small round clinical tablets beside a glass water tumbler silhouette. ${STYLE_GEAR}`,
  },

  // =========================================================================
  // ASSETS: 7 DISTINCT DIPLOMATIC VISAS
  // =========================================================================
  {
    category: "asset",
    id: "visa-1",
    outRel: "/art/assets/visa-1.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A deep slate-blue circular 1962 transatlantic diplomatic air-transit passport stamp featuring an engraved twin-propeller airliner flying across a four-point compass star inside concentric guilloche rings. ${STYLE_VISA}`,
  },
  {
    category: "asset",
    id: "visa-2",
    outRel: "/art/assets/visa-2.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A deep burgundy-and-charcoal octagonal 1962 continental European rail-customs passport visa seal featuring a streamlined express train crossing a stone viaduct arch. ${STYLE_VISA}`,
  },
  {
    category: "asset",
    id: "visa-3",
    outRel: "/art/assets/visa-3.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A muted maritime teal circular 1962 port-authority diplomatic entry stamp featuring a stylized ocean liner prow, fouled anchor, and crisp geometric sea waves. ${STYLE_VISA}`,
  },
  {
    category: "asset",
    id: "visa-4",
    outRel: "/art/assets/visa-4.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A warm ochre-gold and ink diamond-shaped 1962 neutral alpine diplomatic transit visa stamp featuring snow-capped peaks, meridian globe arcs, and twin olive branches. ${STYLE_VISA}`,
  },
  {
    category: "asset",
    id: "visa-5",
    outRel: "/art/assets/visa-5.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A warm terracotta-vermilion scalloped oval 1962 Mediterranean and African consulate visa stamp featuring a stylized sun-burst compass rose, arches, and palm fronds. ${STYLE_VISA}`,
  },
  {
    category: "asset",
    id: "visa-6",
    outRel: "/art/assets/visa-6.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `A stark crimson-and-black hexagonal 1962 Eastern Bloc frontier transit pass stamp featuring a five-point star, brutalist gatehouse tower, and heavy chevron border ticks. ${STYLE_VISA}`,
  },
  {
    category: "asset",
    id: "visa-7",
    outRel: "/art/assets/visa-7.webp",
    aspect: "4:3",
    maxSize: 640,
    quality: 86,
    prompt: `An indigo-and-crimson circular 1962 Pacific Rim diplomatic courier visa stamp featuring stylized geometric ocean swells, arched harbor bridge, and swept courier wings. ${STYLE_VISA}`,
  },

  // =========================================================================
  // STORY ILLUSTRATIONS
  // =========================================================================
  {
    category: "story",
    id: "09-01-pearl-false-bottom",
    outRel: "/art/story/09-01-pearl-false-bottom.webp",
    aspect: "16:9",
    maxSize: 1024,
    quality: 88,
    prompt: `Cinematic 1962 tabletop espionage reveal looking down at a heavy dark archival game box on a Situation Room desk: its cardboard false bottom has been torn open to unfold a colossal glowing cyan architectural blueprint of a secret subterranean Siberian bunker complex with 14 sealed chamber doors, frost-rimmed compass dividers, and looming taiga pine shadows. ${STYLE_STORY}`,
  },
  {
    category: "story",
    id: "sabik-1960-photo",
    outRel: "/art/story/sabik-1960-photo.webp",
    aspect: "3:4",
    maxSize: 768,
    quality: 88,
    existing: true,
    prompt: "",
  },
];

async function resolveXaiKey(): Promise<string> {
  if (process.env.XAI_API_KEY) return process.env.XAI_API_KEY;
  const fallback = "/Users/stefan/code/a-better-me";
  if (existsSync(fallback)) {
    const raw = await $`env-manager --no-local values`.cwd(fallback).text();
    const parsed = JSON.parse(raw) as Record<string, string | undefined>;
    if (parsed.XAI_API_KEY) return parsed.XAI_API_KEY;
  }
  throw new Error("XAI_API_KEY not found in environment or env-manager.");
}

async function generateGrokImage(apiKey: string, prompt: string, aspect: string): Promise<Uint8Array> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const response = await fetch("https://api.x.ai/v1/images/generations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "grok-imagine-image-2.0",
          prompt,
          aspect_ratio: aspect,
          response_format: "b64_json",
        }),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Grok ${response.status}: ${text.slice(0, 300)}`);
      }
      const json = (await response.json()) as { data?: { b64_json?: string; url?: string }[] };
      const first = json.data?.[0];
      if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
      if (first?.url) return new Uint8Array(await (await fetch(first.url)).arrayBuffer());
      throw new Error("Empty Grok response");
    } catch (err) {
      lastErr = err;
      if (attempt < 4) await Bun.sleep(attempt * 1500);
    }
  }
  throw lastErr;
}

async function writeArtManifest() {
  const manifest: Record<ArtAssetCategory, Record<string, string>> = {
    event: {},
    symptom: {},
    asset: {},
    special: {
      escalation: "/art/cards/escalation-alert.webp",
      satellite: "/art/cards/satellite-orbit.webp",
      relapse: "/art/cards/relapse.webp",
    },
    story: {},
  };

  for (const spec of ART_SPECS) {
    manifest[spec.category][spec.id] = spec.outRel;
  }
  // Allow relapse lookup under both "special" and "symptom"
  manifest.symptom.relapse = "/art/cards/relapse.webp";

  for (const [category, entries] of Object.entries(manifest)) {
    for (const [id, url] of Object.entries(entries)) {
      const file = resolve(STATIC_ROOT, url.replace(/^\//, ""));
      if (!existsSync(file) || !statSync(file).size) throw new Error(`Missing card art for ${category}/${id} at ${file}`);
    }
  }

  // Sort every category alphabetically for deterministic git diffs
  const sorted = Object.fromEntries(
    (Object.keys(manifest) as ArtAssetCategory[]).map((cat) => [
      cat,
      Object.fromEntries(Object.entries(manifest[cat]).toSorted(([a], [b]) => a.localeCompare(b))),
    ]),
  );

  const content = `// Generated by scripts/gen-campaign-art.ts using xAI Grok (grok-imagine-image-2.0).
// Do not edit by hand — re-run ./scripts/gen-campaign-art.ts to regenerate.
import type { ArtAssetCategory, CardArtManifest } from "./contract.ts";

export const CARD_ART_MANIFEST: CardArtManifest = ${JSON.stringify(sorted, null, 2)};

function normalizeArtKey(id: string): string {
  return id
    .trim()
    .toLowerCase()
    .replace(/^event-/, "")
    .replace(/^symptom-/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const SYMPTOM_ALIASES: Record<string, string> = {
  memory: "memory-loss",
};

export function getCardArtUrl(category: ArtAssetCategory, id: string): string {
  const bucket = CARD_ART_MANIFEST[category];
  if (typeof bucket?.[id] === "string" && bucket[id]) return bucket[id];
  const normalized = normalizeArtKey(id);
  if (typeof bucket?.[normalized] === "string" && bucket[normalized]) return bucket[normalized];
  const alias = category === "symptom" && SYMPTOM_ALIASES[normalized];
  if (typeof alias === "string" && bucket?.[alias]) return bucket[alias];
  throw new Error(\`Missing card art for \${category}/\${id} (normalized: \${normalized})\`);
}
`;

  await mkdir(dirname(MANIFEST_OUT), { recursive: true });
  await writeFile(MANIFEST_OUT, content, "utf8");
  console.log(`Wrote art manifest -> ${MANIFEST_OUT}`);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const manifestOnly = args.includes("--manifest-only");
  const onlyIdx = args.indexOf("--only");
  const onlyId = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
  const catIdx = args.indexOf("--category");
  const onlyCat = catIdx >= 0 ? (args[catIdx + 1] as ArtAssetCategory) : null;

  if (manifestOnly) {
    await writeArtManifest();
    process.exit(0);
  }

  const todo = ART_SPECS.filter((spec) => {
    if (spec.existing) return false;
    if (onlyId && spec.id !== onlyId && `${spec.category}-${spec.id}` !== onlyId) return false;
    if (onlyCat && spec.category !== onlyCat) return false;
    const outPath = resolve(STATIC_ROOT, spec.outRel.replace(/^\//, ""));
    if (!force && existsSync(outPath) && statSync(outPath).size > 2048) return false;
    return true;
  });

  console.log(`Campaign Art Pipeline (grok-imagine-image-2.0): ${ART_SPECS.length} total | ${todo.length} to generate`);

  if (todo.length > 0) {
    const apiKey = await resolveXaiKey();
    const workDir = await mkdtemp(join(tmpdir(), "season0-campaign-art-"));
    const started = Date.now();
    let cursor = 0;
    let done = 0;
    let firstError: Error | null = null;

    try {
      const worker = async () => {
        while (cursor < todo.length && !firstError) {
          const spec = todo[cursor++]!;
          const outPath = resolve(STATIC_ROOT, spec.outRel.replace(/^\//, ""));
          const rawPath = join(workDir, `${spec.category}-${spec.id}.png`);
          try {
            const bytes = await generateGrokImage(apiKey, spec.prompt, spec.aspect);
            await writeFile(rawPath, bytes);
            await mkdir(dirname(outPath), { recursive: true });
            const resizeArg = `${spec.maxSize}x${spec.maxSize}>`;
            await $`magick ${rawPath} -resize ${resizeArg} -quality ${spec.quality} -strip ${outPath}`.quiet();
            const sizeKb = Math.round(statSync(outPath).size / 1024);
            done++;
            console.log(`[${done}/${todo.length}] ${spec.category}/${spec.id} -> ${spec.outRel} (${sizeKb} KB)`);
          } catch (err) {
            firstError = err instanceof Error ? err : new Error(String(err));
            return;
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, () => worker()));
      if (firstError) throw firstError;
      console.log(`Generated ${done} artwork assets in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }

  await writeArtManifest();
}
