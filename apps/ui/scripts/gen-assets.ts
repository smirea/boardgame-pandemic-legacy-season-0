#!/usr/bin/env bun
/**
 * Draws the Season 0 art library with Grok's image_gen tool.
 *
 *   ./apps/ui/scripts/gen-assets.ts --only style-anchor
 *   ./apps/ui/scripts/gen-assets.ts
 *   ./apps/ui/scripts/gen-assets.ts --only cooper --force
 *   ./apps/ui/scripts/gen-assets.ts --category disguises
 *   ./apps/ui/scripts/gen-assets.ts --manifest-only
 *   ./apps/ui/scripts/gen-assets.ts --contact-sheet
 *
 * A changed style anchor invalidates every other asset. Regenerating the anchor
 * stops the run so it can be looked at before the rest of the library is drawn.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(dirname(import.meta.path), "../../..");
const STATIC = resolve(ROOT, "apps/ui/static");
const STYLE_PATH = resolve(ROOT, "apps/ui/src/lib/assets/STYLE.md");
const MANIFEST_PATH = resolve(ROOT, "apps/ui/src/lib/assets/manifest.generated.ts");
const CACHE_PATH = resolve(ROOT, "apps/ui/src/lib/assets/cache.json");
const QA_DIR = "/tmp/s0-asset-qa";
const PARALLEL = 4;
const PROCESS_VERSION = 1;
const KEY_VERSION = 2;
const NO_TEXT =
  "NO TEXT, NO LETTERS, NO NUMBERS, NO CAPTIONS, NO TITLES, NO FRAMES, NO BORDERS, NO WATERMARKS.";

const NOT_CAST =
  "This person is not John Cooper (no thick mustache, no tweed, no bow tie), not Dr. Helen Morris (no jaw-length bob, no pearl studs, no tailored blazer), and not Charles Sabik (no upturned overcoat collar hiding the face, no translucent veined skin). Bare head, clean-shaven, no eyeglasses.";

type Category = "style" | "cast" | "agent" | "disguise" | "prop" | "scene";
type Framing = "framing-anchor" | "framing-portrait" | "framing-disguise" | "framing-prop" | "framing-scene";
type Aspect = "3:2" | "2:3" | "16:9";

type Spec = {
  id: string;
  category: Category;
  label: string;
  aspect: Aspect;
  width: number;
  height: number;
  gravity: "center" | "north";
  key: boolean;
  framing: Framing;
  subject: string;
};

const SPECS: readonly Spec[] = [
  {
    id: "style-anchor",
    category: "style",
    label: "Style anchor",
    aspect: "3:2",
    width: 1536,
    height: 1024,
    gravity: "center",
    key: false,
    framing: "framing-anchor",
    subject:
      "A quiet 1962 intelligence desk at a slight three-quarter angle. Brass lamplight pools on warm manila paper. A blank steel box with no markings sits beside a sage blotter. A charcoal wool sleeve and a leather glove rest at the edge of the sheet. A vermilion wax seal has no imprint. The crop is close enough to read brush edges, ink weight, and paper grain. No face.",
  },
  {
    id: "cooper",
    category: "cast",
    label: "John Cooper",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject:
      "John Cooper, a white American man in his late forties. Warm, tired, kindly eyes, lived-in brow lines, and a neat thick brown mustache. Rumpled brown tweed jacket and a modest bow tie. He looks like a handler who slept badly and still means to be kind. Soft brass key light.",
  },
  {
    id: "morris",
    category: "cast",
    label: "Dr. Helen Morris",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject:
      "Dr. Helen Morris, a white American woman in her mid forties. A neat jaw-length bob, small pearl studs, and a structured charcoal blazer over a pale blouse. Sharp observant eyes and a stern mouth that is tired rather than sneering. Cool north light. Immaculate, not glamorous.",
  },
  {
    id: "sabik-shadow",
    category: "cast",
    label: "Charles Sabik, shadowed",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject:
      "Charles Sabik before he shows his face: a man in his late thirties buried in a heavy charcoal overcoat, collar turned up, dark leather gloves, a wool wrap across the mouth. Only the eyes catch a little light. Winter. The face stays hidden.",
  },
  {
    id: "sabik-unmasked",
    category: "cast",
    label: "Charles Sabik, unmasked",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject:
      "Charles Sabik unmasked, a gaunt white man in his late thirties with short unkempt dark hair and hollow cheeks. His skin is pale and translucent, with blue-green veins visible at the temples and along the neck. Haunted, lucid eyes. A dark open-collar shirt. Tragic and uncanny, not a monster, not gore, not a costume.",
  },
  {
    id: "agent-01",
    category: "agent",
    label: "Field agent Reed",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 34-year-old Korean-American man with short black hair in a precise side part, a faint scar through the left eyebrow, an oval face, calm narrow eyes, and a charcoal wool flannel shirt. ${NOT_CAST}`,
  },
  {
    id: "agent-02",
    category: "agent",
    label: "Field agent Voss",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 28-year-old Swedish woman with pale skin, straight ash-blonde hair pulled into a low knot at the nape, a long neck, cool grey eyes, and a grey wool day dress with a small collar. No jewelry. ${NOT_CAST}`,
  },
  {
    id: "agent-03",
    category: "agent",
    label: "Field agent Diallo",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 46-year-old West African man with deep brown skin, hair cropped close and grey at the temples, a broad nose, warm brown eyes, and an olive-drab cotton field shirt. ${NOT_CAST}`,
  },
  {
    id: "agent-04",
    category: "agent",
    label: "Field agent Moreau",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 52-year-old French woman with silver-streaked dark hair in a thick twist pinned low, a lined mouth, arched brows, and a rust-colored blouse. No pearls and no blazer. ${NOT_CAST}`,
  },
  {
    id: "agent-05",
    category: "agent",
    label: "Field agent Kaplan",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 23-year-old man with curly dark auburn hair, freckles across a soft jaw, wary dark eyes, and a cream oxford-cloth shirt. ${NOT_CAST}`,
  },
  {
    id: "agent-06",
    category: "agent",
    label: "Field agent Rahman",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 39-year-old Egyptian woman with warm olive skin, black hair in a sleek low bun worn fully off the face, a strong straight nose, dark eyes, and a midnight-navy high-neck blouse. No earrings. ${NOT_CAST}`,
  },
  {
    id: "agent-07",
    category: "agent",
    label: "Field agent Nowak",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 61-year-old Polish man with thin white hair combed back, deep forehead lines, pale blue eyes, a long weathered face, and a brown wool cardigan over a collarless undershirt. ${NOT_CAST}`,
  },
  {
    id: "agent-08",
    category: "agent",
    label: "Field agent Ellis",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: false,
    framing: "framing-portrait",
    subject: `A 31-year-old Black British woman with hair cropped close to the scalp, high cheekbones, gold-brown eyes, and a forest-green cotton collared shirt. No jewelry. ${NOT_CAST}`,
  },
  {
    id: "glasses",
    category: "disguise",
    label: "Browline glasses",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject:
      "Only one pair of 1962 browline eyeglasses and nothing else. Dark upper rims, thin brass lower rims, empty lens holes. The bridge sits about 32 percent down from the top, and the pair is about two-fifths of the canvas wide. No headscarf, no hat, no hair, no face, and no skin.",
  },
  {
    id: "mustache",
    category: "disguise",
    label: "Chevron mustache",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject:
      "Only one small dark-brown chevron mustache and nothing else. Centered, about 46 percent down from the top, about one fifth of the canvas wide. No glasses, no hat, no mouth, no face, no skin, and no torn paper.",
  },
  {
    id: "fedora",
    category: "disguise",
    label: "Charcoal fedora",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject:
      "Only a charcoal felt fedora with a 1962 crown and brim, front facing, sitting on the invisible crown. Green shows around the brim.",
  },
  {
    id: "beret",
    category: "disguise",
    label: "Wool beret",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject: "Only a black wool beret with a slight slouch, sitting on the invisible crown.",
  },
  {
    id: "scarf",
    category: "disguise",
    label: "Vermilion scarf",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject:
      "Only one muted vermilion wool scarf and nothing else. Looped once into a ring, centered, the crossing about 58 percent down from the top. No hat, no sunglasses, no coat, no person, and no skin.",
  },
  {
    id: "sunglasses",
    category: "disguise",
    label: "Dark sunglasses",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject:
      "Only one pair of dark 1962 sunglasses and nothing else. Thick charcoal rims and solid dark lenses. The bridge sits about 34 percent down from the top. No headband, no scarf, no hair, no face, and no skin.",
  },
  {
    id: "ushanka",
    category: "disguise",
    label: "Fur ushanka",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject:
      "Only a grey-brown fur ushanka with the ear flaps down and no badge, sitting on the invisible crown.",
  },
  {
    id: "headscarf",
    category: "disguise",
    label: "Manila headscarf",
    aspect: "2:3",
    width: 900,
    height: 1200,
    gravity: "north",
    key: true,
    framing: "framing-disguise",
    subject:
      "Only a warm manila cotton headscarf tied under the chin around the invisible head. The face opening is empty green. The cloth covers where the hair would be and wraps the neck.",
  },
  {
    id: "game-box-lid",
    category: "prop",
    label: "Game box lid",
    aspect: "3:2",
    width: 1200,
    height: 800,
    gravity: "center",
    key: false,
    framing: "framing-prop",
    subject:
      "A closed 1962 board-game box. The lid is matte cardboard with a geometric arrangement of slate, manila, vermilion, and sage shapes in the manner of a Saul Bass cover. The spine and lid carry no logotype and no letters.",
  },
  {
    id: "safe-deposit-box",
    category: "prop",
    label: "Safe deposit box",
    aspect: "3:2",
    width: 1200,
    height: 800,
    gravity: "center",
    key: false,
    framing: "framing-prop",
    subject:
      "A small blank steel safe-deposit box, warm grey metal, a simple latch and a seam. The front face is completely unmarked so a number can be printed on it later.",
  },
  {
    id: "nz-briefcase",
    category: "prop",
    label: "New Zealand briefcase",
    aspect: "3:2",
    width: 1200,
    height: 800,
    gravity: "center",
    key: false,
    framing: "framing-prop",
    subject:
      "A lone black leather 1962 attaché case with brass clasps. A small cloth New Zealand flag, the Union Jack in the canton and four red stars, is tied to the handle. No words on the case or the flag.",
  },
  {
    id: "pearl-dossier",
    category: "prop",
    label: "PEARL dossier",
    aspect: "3:2",
    width: 1200,
    height: 800,
    gravity: "center",
    key: false,
    framing: "framing-prop",
    subject:
      "A thick cold grey-blue dossier tied shut with black string, a blank tab, and a brass fastener, on a steel table. A small unlabeled glass vial lies beside it. Clinical and heavy. Nothing is printed on the cover.",
  },
  {
    id: "langley-1962",
    category: "scene",
    label: "Langley, 1962",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "CIA headquarters at Langley in 1962. A low modernist concrete-and-glass building under an overcast Virginia sky, period cars on the drive, bare winter trees, manila light in a few windows. Quiet institutional dread.",
  },
  {
    id: "siberian-bunker",
    category: "scene",
    label: "Siberian bunker",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "Inside an unheated Siberian bunker. Raw concrete, one bare bulb, frost on the walls, a bundled figure seen from behind in a heavy coat, breath in the air. The face is not visible.",
  },
  {
    id: "medusa-outbreak",
    category: "scene",
    label: "MEDUSA outbreak",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "A 1962 city street where a biological threat has begun. Period coats, a muted sage haze low across the pavement, people keeping a wary distance. Unease, not gore, and nobody in a modern hazmat suit.",
  },
  {
    id: "langley-raid",
    category: "scene",
    label: "Langley raid",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "Night at the modernist Langley building just after a raid. Searchlights, a vermilion emergency glow, smoke at the entrance, 1962 cars left at angles. No readable signs.",
  },
  {
    id: "sabik-hq-memo",
    category: "scene",
    label: "Sabik's desk",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "A cramped Leningrad room. A bare wooden desk, one creased blank sheet of paper, a harsh lamp, a chair pushed back. The paper has no writing. Someone has just stepped out.",
  },
  {
    id: "pearl-compound",
    category: "scene",
    label: "PEARL compound",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "A vast brutalist medical compound in a Siberian snowfield. Cyan-grey concrete, tiny human figures for scale, searchlights, a low sage cast in the windows. The architecture is the subject.",
  },
  {
    id: "november-offer",
    category: "scene",
    label: "November offer",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "A bare wood desk in an empty safehouse. One folded blank note in the center, cold window light, a second chair waiting. Stillness before a terrible conversation. No handwriting.",
  },
  {
    id: "december-standoff",
    category: "scene",
    label: "December standoff",
    aspect: "16:9",
    width: 1600,
    height: 900,
    gravity: "center",
    key: false,
    framing: "framing-scene",
    subject:
      "A dim San Francisco room at midnight. Two silhouettes, one holding a glass syringe, the other backed toward a window. Faces stay in shadow. The air is still.",
  },
];

const ANCHOR = SPECS[0]!;

type CacheFile = {
  version: 1;
  entries: Record<string, { promptHash: string; fileHash: string; keyVersion?: number }>;
};

const args = process.argv.slice(2);
const flags = {
  force: false,
  manifestOnly: false,
  contactSheet: false,
  only: [] as string[],
  category: null as string | null,
};

for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--force") flags.force = true;
  else if (arg === "--manifest-only") flags.manifestOnly = true;
  else if (arg === "--contact-sheet") flags.contactSheet = true;
  else if (arg === "--only") flags.only.push(requiredArg(args, ++index, "--only"));
  else if (arg === "--category") flags.category = requiredArg(args, ++index, "--category");
  else throw new Error(`Unknown argument ${arg}`);
}

function requiredArg(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (!value || value.startsWith("--")) throw new Error(`${flag} needs a value`);
  return value;
}

function fence(markdown: string, name: string): string {
  const needle = `\`\`\`${name}\n`;
  const start = markdown.indexOf(needle);
  if (start < 0) throw new Error(`STYLE.md is missing ${name}`);
  const body = markdown.slice(start + needle.length);
  const end = body.indexOf("```");
  if (end < 0) throw new Error(`STYLE.md leaves ${name} unclosed`);
  return body.slice(0, end).trim();
}

function sha256(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

async function sha256File(path: string): Promise<string> {
  return sha256(Buffer.from(await Bun.file(path).arrayBuffer()));
}

function magick(args: string[]): string {
  const result = spawnSync("magick", args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr || `magick failed: ${args.join(" ")}`);
  return result.stdout.trim();
}

function publicSrc(spec: Spec): string {
  if (spec.category === "style") return "/art/style-anchor.webp";
  const folder = {
    cast: "cast",
    agent: "agents",
    disguise: "disguises",
    prop: "props",
    scene: "scenes",
  }[spec.category];
  return `/${folder}/${spec.id}.webp`;
}

function outputPath(spec: Spec): string {
  return resolve(STATIC, publicSrc(spec).slice(1));
}

function normalizeCategory(value: string): Category {
  const name = value.toLowerCase();
  const table: Record<string, Category> = {
    style: "style",
    art: "style",
    cast: "cast",
    agent: "agent",
    agents: "agent",
    disguise: "disguise",
    disguises: "disguise",
    prop: "prop",
    props: "prop",
    scene: "scene",
    scenes: "scene",
  };
  const category = table[name];
  if (!category) throw new Error(`Unknown category ${value}`);
  return category;
}

function selectedSpecs(): Spec[] {
  let specs = [...SPECS];
  if (flags.category) {
    const category = normalizeCategory(flags.category);
    specs = specs.filter((spec) => spec.category === category);
  }
  if (flags.only.length > 0) {
    const known = new Set(SPECS.map((spec) => spec.id));
    for (const id of flags.only) if (!known.has(id)) throw new Error(`Unknown asset ${id}`);
    const wanted = new Set(flags.only);
    specs = specs.filter((spec) => wanted.has(spec.id));
  }
  return specs;
}

const styleMarkdown = readFileSync(STYLE_PATH, "utf8");
const styleLock = fence(styleMarkdown, "prompt");
const framingText = new Map<Framing, string>();
for (const name of ["framing-anchor", "framing-portrait", "framing-disguise", "framing-prop", "framing-scene"] as const) {
  framingText.set(name, fence(styleMarkdown, name));
}

function imagePrompt(spec: Spec): string {
  const framing = framingText.get(spec.framing);
  if (!framing) throw new Error(`Missing framing ${spec.framing}`);
  const prompt = [styleLock, framing, spec.subject, NO_TEXT].join("\n\n");
  if (!prompt.includes("NO TEXT, NO LETTERS, NO NUMBERS, NO CAPTIONS, NO TITLES, NO FRAMES, NO BORDERS, NO WATERMARKS")) {
    throw new Error(`Prompt guard missing from ${spec.id}`);
  }
  return prompt;
}

function workerPrompt(spec: Spec, anchor: string | null, dest: string, prompt: string): string {
  const look = anchor
    ? `Before you generate anything, read the image at ${anchor}. Match its brushwork, matte print grain, ink line weight, and muted 1962 palette. Do not copy the objects in that reference.`
    : "This image is the style anchor. Establish the brushwork, matte print grain, ink line weight, and muted 1962 palette.";
  return `Use your built-in image_gen tool. Do not write a drawing program. Do not edit a repository. Do not spawn subagents.

${look}

Call image_gen with aspect_ratio "${spec.aspect}". Pass the prompt below to image_gen unchanged. Do not add a title, a caption, a signature, or any lettering, and do not paint these instructions into the picture.
${spec.key ? "The image is one accessory on flat #00FF00. It must not include a person, skin, hair, a face, or a second accessory. If it does, call image_gen once more with only that accessory, then copy the clean image." : "Call image_gen exactly once."}

${prompt}

When image_gen returns a file, copy that file to exactly:
${dest}

Reply with only that absolute path.`;
}

let cache: CacheFile = { version: 1, entries: {} };
if (existsSync(CACHE_PATH)) {
  try {
    cache = JSON.parse(readFileSync(CACHE_PATH, "utf8")) as CacheFile;
    cache.entries ??= {};
  } catch {
    cache = { version: 1, entries: {} };
  }
}

let cacheTail = Promise.resolve();
function enqueueCache(job: () => Promise<void>): Promise<void> {
  const run = cacheTail.then(job, job);
  cacheTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

const OCR_SOURCE = `import Foundation
import Vision
import AppKit

let path = CommandLine.arguments[1]
guard let image = NSImage(contentsOfFile: path),
      let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
  fputs("unreadable\\n", stderr)
  exit(2)
}
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
do {
  try handler.perform([request])
} catch {
  exit(0)
}
let hits = (request.results ?? []).compactMap { observation -> String? in
  guard let candidate = observation.topCandidates(1).first, candidate.confidence > 0.55 else { return nil }
  let text = candidate.string.trimmingCharacters(in: .whitespacesAndNewlines)
  guard text.range(of: "[A-Za-z0-9]{2,}", options: .regularExpression) != nil else { return nil }
  return text
}
if hits.isEmpty {
  print("clean")
} else {
  print(hits.joined(separator: " | "))
  exit(3)
}
`;

let ocrBin: string | null = null;
let ocrWork: string | null = null;
function ensureOcr(): string | null {
  if (ocrBin) return ocrBin;
  const work = mkdtempSync(join(tmpdir(), "s0-ocr-"));
  ocrWork = work;
  const source = join(work, "ocr.swift");
  const bin = join(work, "ocr");
  writeFileSync(source, OCR_SOURCE);
  const compiled = spawnSync("swiftc", ["-O", "-o", bin, source], { encoding: "utf8" });
  if (compiled.status !== 0) {
    console.error(`text check unavailable: ${compiled.stderr.split("\n").at(-2) ?? "swiftc failed"}`);
    return null;
  }
  ocrBin = bin;
  return bin;
}

function strayText(png: string): string | null {
  const bin = ensureOcr();
  if (!bin) return null;
  const result = spawnSync(bin, [png], { encoding: "utf8" });
  if (result.status === 3) return result.stdout.trim();
  return null;
}

function keyBackground(input: string, output: string) {
  const sample = magick([input, "-format", "%[hex:u.p{1,1}]", "info:"]).replace(/[^0-9A-Fa-f]/g, "");
  const hex = sample.slice(0, 6);
  const alpha = sample.length >= 8 ? Number.parseInt(sample.slice(6, 8), 16) : 255;
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  const args = [input, "-alpha", "set"];
  const greenish = green > red + 24 && green > blue + 24;
  const light = red > 220 && green > 220 && blue > 200;
  if (alpha > 200 && hex.length === 6 && (greenish || light)) {
    args.push("-fuzz", "12%", "-transparent", `#${hex}`);
  }
  args.push(
    "-fuzz",
    "8%",
    "-transparent",
    "#00FF00",
    "-channel",
    "A",
    "-fx",
    "(g>(r+0.15) && g>(b+0.15) && g>0.25) ? 0 : a",
    "+channel",
    output,
  );
  magick(args);
}

function writeWebp(png: string, dest: string) {
  mkdirSync(dirname(dest), { recursive: true });
  const encoded = spawnSync("cwebp", ["-quiet", "-q", "82", "-alpha_q", "95", "-m", "6", png, "-o", dest], {
    encoding: "utf8",
  });
  if (encoded.status !== 0) throw new Error(encoded.stderr || `cwebp failed for ${dest}`);
}

function assertTransparent(spec: Spec, file: string) {
  if (magick([file, "-format", "%[opaque]", "info:"]) === "True") {
    throw new Error(`${spec.id} came back fully opaque`);
  }
  const mean = Number(magick([file, "-alpha", "extract", "-format", "%[fx:mean]", "info:"]));
  if (!(mean < 0.93)) throw new Error(`${spec.id} alpha is still mostly opaque (${mean.toFixed(3)})`);
}

function postprocess(spec: Spec, raw: string, dest: string, work: string) {
  const fitted = join(work, "fitted.png");
  magick([
    raw,
    "-auto-orient",
    "-resize",
    `${spec.width}x${spec.height}^`,
    "-gravity",
    spec.gravity,
    "-extent",
    `${spec.width}x${spec.height}`,
    "-strip",
    fitted,
  ]);
  let png = fitted;
  if (spec.key) {
    png = join(work, "keyed.png");
    keyBackground(fitted, png);
    assertTransparent(spec, png);
  }
  const text = strayText(png);
  if (text) throw new Error(`${spec.id} contains text: ${text}`);
  writeWebp(png, dest);
  if (spec.key) assertTransparent(spec, dest);
}

async function remember(spec: Spec, promptHash: string) {
  const fileHash = await sha256File(outputPath(spec));
  await enqueueCache(async () => {
    cache.entries[spec.id] = {
      promptHash,
      fileHash,
      ...(spec.key ? { keyVersion: KEY_VERSION } : {}),
    };
    await Bun.write(CACHE_PATH, `${JSON.stringify(cache, null, 2)}\n`);
  });
}

async function collectRaster(work: string, dest: string, output: string): Promise<string> {
  if (existsSync(dest) && statSync(dest).size > 8_000) return dest;
  const mentioned = [...output.matchAll(/(\/\S+\.(?:png|jpe?g|webp))/gi)].map((match) => match[1]!);
  for (const path of mentioned) {
    if (path.endsWith("style-anchor.webp")) continue;
    if (existsSync(path) && statSync(path).size > 8_000) return path;
  }
  const found: string[] = [];
  for await (const file of new Bun.Glob("**/*.{png,jpg,jpeg,webp}").scan({ cwd: work, absolute: true })) {
    found.push(file);
  }
  found.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  const raw = found.find((file) => statSync(file).size > 8_000);
  if (raw) return raw;
  throw new Error(`Grok drew nothing:\n${output.slice(-2000)}`);
}

async function runGrok(work: string, prompt: string): Promise<string> {
  const proc = Bun.spawn(
    [
      "grok",
      "-p",
      prompt,
      "--no-memory",
      "--permission-mode",
      "bypassPermissions",
      "--no-subagents",
      "--disable-web-search",
      "--no-alt-screen",
      "--max-turns",
      "8",
      "--reasoning-effort",
      "low",
      "--leader-socket",
      join(work, "leader.sock"),
      "--cwd",
      work,
      "--output-format",
      "plain",
    ],
    { cwd: work, stdin: "ignore", stdout: "pipe", stderr: "pipe", timeout: 8 * 60 * 1000 },
  );
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  await proc.exited;
  return `${stdout}\n${stderr}`;
}

async function draw(spec: Spec): Promise<"drew" | "cached"> {
  const anchorPath = spec.id === "style-anchor" ? null : outputPath(ANCHOR);
  if (anchorPath && !existsSync(anchorPath)) {
    throw new Error("style-anchor.webp is missing. Run --only style-anchor first.");
  }
  const prompt = imagePrompt(spec);
  const anchorHash = anchorPath ? await sha256File(anchorPath) : null;
  const promptHash = sha256(JSON.stringify({ version: PROCESS_VERSION, prompt, anchorHash }));
  const dest = outputPath(spec);
  const cached = cache.entries[spec.id];
  const promptMatches = !flags.force && existsSync(dest) && cached?.promptHash === promptHash;
  if (promptMatches && (!spec.key || cached?.keyVersion === KEY_VERSION)) {
    console.log(`cached ${spec.id}`);
    return "cached";
  }
  if (promptMatches && spec.key) {
    const work = mkdtempSync(join(tmpdir(), `s0-rekey-${spec.id}-`));
    try {
      const keyed = join(work, "keyed.png");
      keyBackground(dest, keyed);
      assertTransparent(spec, keyed);
      const text = strayText(keyed);
      if (text) throw new Error(`${spec.id} contains text: ${text}`);
      writeWebp(keyed, dest);
      await remember(spec, promptHash);
      console.log(`rekeyed ${spec.id}`);
      return "drew";
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }

  let last = "unknown failure";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const work = mkdtempSync(join(tmpdir(), `s0-${spec.id}-`));
    try {
      const rawDest = join(work, "raw.png");
      const brief = workerPrompt(spec, anchorPath, rawDest, prompt);
      writeFileSync(join(work, "prompt.txt"), brief);
      const output = await runGrok(work, brief);
      const raw = await collectRaster(work, rawDest, output);
      postprocess(spec, raw, dest, work);
      await remember(spec, promptHash);
      console.log(`drew ${spec.id}`);
      return "drew";
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
      console.error(`attempt ${attempt} failed for ${spec.id}: ${last.split("\n")[0]}`);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
  throw new Error(`${spec.id}: ${last}`);
}

async function pool(specs: Spec[]): Promise<string[]> {
  const queue = [...specs];
  const failures: string[] = [];
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
      for (;;) {
        const spec = queue.shift();
        if (!spec) return;
        try {
          await draw(spec);
        } catch (error) {
          failures.push(error instanceof Error ? error.message : String(error));
        }
      }
    }),
  );
  return failures;
}

function dimensions(file: string): { width: number; height: number } {
  const [width, height] = magick([file, "-format", "%w %h", "info:"]).split(/\s+/).map(Number);
  if (!width || !height) throw new Error(`Could not measure ${file}`);
  return { width, height };
}

async function writeManifest() {
  const catalog: {
    styleAnchor: Record<string, unknown> | null;
    cast: Record<string, unknown>;
    agents: Record<string, unknown>;
    disguises: Record<string, unknown>;
    props: Record<string, unknown>;
    scenes: Record<string, unknown>;
  } = { styleAnchor: null, cast: {}, agents: {}, disguises: {}, props: {}, scenes: {} };

  for (const spec of SPECS) {
    const file = outputPath(spec);
    if (!existsSync(file)) continue;
    const { width, height } = dimensions(file);
    const entry = {
      id: spec.id,
      src: publicSrc(spec),
      width,
      height,
      hash: await sha256File(file),
      category: spec.category,
      label: spec.label,
    };
    if (spec.category === "style") catalog.styleAnchor = entry;
    else if (spec.category === "cast") catalog.cast[spec.id] = entry;
    else if (spec.category === "agent") catalog.agents[spec.id] = entry;
    else if (spec.category === "disguise") catalog.disguises[spec.id] = entry;
    else if (spec.category === "prop") catalog.props[spec.id] = entry;
    else catalog.scenes[spec.id] = entry;
  }

  const source = `// Generated by apps/ui/scripts/gen-assets.ts. Do not edit by hand.
import type { AssetCatalog } from "../contracts";

export const ASSETS = ${JSON.stringify(catalog, null, 2)} satisfies AssetCatalog;
`;
  writeFileSync(MANIFEST_PATH, source);
}

function montage(files: string[], output: string, tile: string, geometry: string) {
  if (files.length === 0) return;
  magick([
    "montage",
    "-background",
    "#111518",
    "-fill",
    "#e2dcc8",
    "-font",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "-pointsize",
    "18",
    "-label",
    "%t",
    "-geometry",
    geometry,
    "-tile",
    tile,
    ...files,
    output,
  ]);
  console.log(`sheet ${output}`);
}

function contactSheets() {
  mkdirSync(QA_DIR, { recursive: true });
  const files = (category: Category) =>
    SPECS.filter((spec) => spec.category === category && existsSync(outputPath(spec))).map(outputPath);
  montage([outputPath(ANCHOR)].filter((file) => existsSync(file)), join(QA_DIR, "style.png"), "1x1", "768x512+12+28");
  montage(files("cast"), join(QA_DIR, "cast.png"), "4x1", "220x293+12+32");
  montage(files("agent"), join(QA_DIR, "agents.png"), "4x2", "220x293+12+32");
  montage(files("prop"), join(QA_DIR, "props.png"), "4x1", "300x200+12+32");
  montage(files("scene"), join(QA_DIR, "scenes.png"), "4x2", "320x180+12+32");

  const disguiseSpecs = SPECS.filter((spec) => spec.category === "disguise" && existsSync(outputPath(spec)));
  const alphaPreviews: string[] = [];
  const overlays: string[] = [];
  const agent = outputPath(SPECS.find((spec) => spec.id === "agent-01")!);
  for (const spec of disguiseSpecs) {
    const alpha = join(QA_DIR, `${spec.id}-alpha.png`);
    magick([
      "-size",
      `${spec.width}x${spec.height}`,
      "pattern:checkerboard",
      outputPath(spec),
      "-compose",
      "over",
      "-composite",
      alpha,
    ]);
    alphaPreviews.push(alpha);
    if (existsSync(agent)) {
      const overlay = join(QA_DIR, `${spec.id}-on-agent.png`);
      magick([agent, outputPath(spec), "-compose", "over", "-composite", overlay]);
      overlays.push(overlay);
    }
  }
  montage(alphaPreviews, join(QA_DIR, "disguises.png"), "4x2", "180x240+12+32");
  montage(overlays, join(QA_DIR, "disguises-on-agent.png"), "4x2", "180x240+12+32");
}

for (const spec of SPECS) mkdirSync(dirname(outputPath(spec)), { recursive: true });
mkdirSync(dirname(CACHE_PATH), { recursive: true });

try {
  const todo = selectedSpecs();
  if (todo.length === 0) throw new Error("No assets selected");

  if (!flags.manifestOnly) {
    const anchorSelected = todo.find((spec) => spec.id === "style-anchor");
    const rest = todo.filter((spec) => spec.id !== "style-anchor");
    if (!anchorSelected && rest.length > 0 && !existsSync(outputPath(ANCHOR))) {
      throw new Error("style-anchor.webp is missing. Run --only style-anchor first.");
    }
    const anchorStatus = anchorSelected ? await draw(anchorSelected) : "cached";
    if (anchorStatus === "drew" && rest.length > 0) {
      console.log("Style anchor regenerated. Inspect apps/ui/static/art/style-anchor.webp before drawing the rest.");
    } else if (rest.length > 0) {
      const failures = await pool(rest);
      if (failures.length > 0) {
        await writeManifest();
        if (flags.contactSheet) contactSheets();
        throw new Error(failures.join("\n\n"));
      }
    }
  }

  await writeManifest();
  if (flags.contactSheet) contactSheets();
  const present = SPECS.filter((spec) => existsSync(outputPath(spec))).length;
  console.log(`manifest ${present}/${SPECS.length}`);
} finally {
  if (ocrWork) rmSync(ocrWork, { recursive: true, force: true });
}
