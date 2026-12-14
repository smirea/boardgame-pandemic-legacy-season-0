#!/usr/bin/env bun
/**
 * Generates high-craft 1962 mid-century spy iconography via xAI Grok (`grok-imagine-image-2.0`),
 * cleans & centers each monochrome PNG with ImageMagick, traces crisp vector paths with `potrace`,
 * and writes `apps/ui/src/lib/symbols/tracedIcons.generated.ts`.
 *
 * Resumable: existing icons in `tracedIcons.generated.ts` are preserved unless `--force` or `--only <id>` is passed.
 *
 * Usage:
 *   ./scripts/gen-icons.ts
 *   ./scripts/gen-icons.ts --only weapon-scissors
 *   ./scripts/gen-icons.ts --force
 */
import { $ } from "bun";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

export type IconSpec = {
  id: string;
  subject: string;
};

export const ICON_SPECS: readonly IconSpec[] = [
  // Core gameplay symbology
  { id: "allied", subject: "a sharp 4-point diplomatic compass star emblem with slim diagonal secondary rays" },
  { id: "neutral", subject: "a clean mid-century minimalist meridian globe with crisp latitude and longitude arcs" },
  { id: "soviet", subject: "a classic bold crossed hammer and sickle emblem" },
  { id: "agent", subject: "a 1962 spy silhouette wearing a tilted brimmed fedora hat, dark sunglasses, and upturned trenchcoat collar" },
  { id: "van", subject: "a 1962 European covert surveillance panel van side profile silhouette with rounded roof and wheels" },
  { id: "safehouse", subject: "a 1962 modernist brick apartment safehouse building facade with clean symmetrical windows and entrance door" },
  { id: "surveillance", subject: "an iconic mid-century espionage watching eye symbol with crisp almond lids and piercing iris" },
  { id: "target", subject: "a crisp sniper crosshair bullseye reticle with four clean sighting ticks and center dot" },
  { id: "cover", subject: "a diplomat passport security shield with subtle diagonal scratch marks across one corner" },
  { id: "medusa", subject: "a sharp classic scientific biohazard warning trefoil symbol" },
  { id: "incident", subject: "a sharp comic-noir spy alert starburst explosion with an exclamation mark cut out of the center" },
  { id: "outbreak", subject: "a jagged biological contagion burst icon with a bold central spore core" },
  { id: "pursuit", subject: "a running spy silhouette in a trenchcoat sprinting urgently forward in mid-stride" },
  { id: "satellite", subject: "a 1962 Sputnik-era orbital reconnaissance satellite with spherical body and four swept radar antennae" },
  { id: "action", subject: "a bold sharp mid-century lightning bolt symbol" },
  { id: "debrief", subject: "a secret top-classified dossier file folder with tabbed edge and neat redacted document lines" },

  // Character builder & passport workbench icons
  { id: "hair", subject: "a stylish 1962 barber comb and sculpted wave silhouette representing hairstyle customization" },
  { id: "hat", subject: "a classic 1962 diplomat trilby fedora hat silhouette with neat ribbon band" },
  { id: "eyewear", subject: "stylish 1962 mid-century horn-rimmed spectacles glasses front view" },
  { id: "facial-hair", subject: "a dapper trimmed 1962 diplomat handlebar mustache silhouette" },
  { id: "wardrobe", subject: "a tailored 1962 spy trenchcoat collar with necktie silhouette" },
  { id: "accessory", subject: "a vintage 1962 covert spy wrist camera and pocket briar pipe icon" },
  { id: "stamp", subject: "a side-view silhouette of a classic wooden office rubber stamp with round top knob, narrow waist, and wide flat rectangular base stamping pad" },
  { id: "passport-icon", subject: "an upright closed diplomatic passport book silhouette with a crisp bold white 4-point star emblem cut out in the middle of its cover" },
  { id: "visa", subject: "a circular airport customs travel visa ink stamp impression with airplane silhouette inside" },
  { id: "pawn", subject: "a sleek minimalist wooden board game player pawn piece silhouette with round sphere head, smooth tapered neck, flared conical body, and flat wide circular base" },
  { id: "shuffle", subject: "two crisp crossing curved mid-century arrows pointing right representing shuffle or randomize" },
  { id: "undo", subject: "a single bold undo arrow curving counterclockwise from the lower right up and back to a large triangular arrowhead pointing horizontally left, simple solid silhouette readable at 16 pixels" },

  // Passport cover-track revealed icons
  { id: "cover-liability", subject: "a pair of heavy 1962 steel police handcuffs arranged diagonally at a 35-degree angle with thick chunky circular shackle rings, prominent notched locking bars with keyhole dots, and two stout chain links connecting them so it fills the square composition" },
  { id: "cover-discard", subject: "a solid upright rounded-corner playing card silhouette with a single bold thick white X cross cleanly cut out across the entire card face (hollow X negative space inside a solid black card, rounded corners, never filled triangles or hourglass shapes)" },
  { id: "cover-burned", subject: "a bold stylized mid-century fire flame icon with sharp licking inner and outer flame tongues representing a burned alias" },

  // Wacky ritual destruction weapons
  { id: "weapon-scissors", subject: "a pair of heavy vintage tailor shears scissors opened wide in an X shape with two complete closed circular handle rings and sharp blades" },
  { id: "weapon-shredder", subject: "a heavy mechanical 1962 office paper shredder machine chewing a sheet into vertical strips" },
  { id: "weapon-match", subject: "a wooden strike-anywhere matchstick burning with a bold stylized flame at its tip" },
  { id: "weapon-hands", subject: "two dramatic hands gripping and tearing a paper document apart down the middle" },
  { id: "weapon-acid", subject: "a vintage glass laboratory conical flask emitting fizzing bubbles and vapor drops" },

  // Campaign-unlocked & expanded gameplay icons
  { id: "checkpoint", subject: "a 1962 Cold War border roadblock barrier gate arm with striped crossbar resting on two heavy vertical stanchion posts" },
  { id: "control-center", subject: "a brutalist 1962 Soviet concrete command bunker tower topped with a bold radar dish antenna" },
  { id: "exposed", subject: "an open geometric warning triangle containing a central microbial pathogen droplet spot" },
  { id: "contaminated", subject: "a stark biohazard warning skull-free contaminated zone emblem made of three interlocking toxic fume clouds over a sharp horizontal hazard bar" },
  { id: "tunnel", subject: "an arched underground concrete secret bunker tunnel portal with bold concentric receding arch rings leading into darkness" },
  { id: "bug", subject: "a 1962 covert electronic listening wiretap microphone bug with round transmitter disc and two crisp radiating radio signal arcs" },
  { id: "briefcase", subject: "a sleek 1962 diplomat hard-shell spy attache briefcase front silhouette with top carry handle and two crisp latch clasps" },
  { id: "action-token", subject: "a heavy round embossed espionage coin token with a bold sharp lightning bolt cut out of the center" },
  { id: "chronic-infection", subject: "a bold medical caduceus-free dark circular stamp emblem with a spiked viral pathogen ring encircling a stark central cross" },
  { id: "quarantine", subject: "a heavy military cordon shield emblem crossed by bold diagonal quarantine tape bars" },
  { id: "relapse", subject: "a sharp jagged circular medical setback arrow looping backward around a central biohazard droplet" },
];

export type TracedIconData = {
  viewBox: string;
  transform: string;
  d: string;
};

const ROOT = resolve(dirname(import.meta.path), "..");
const OUT_FILE = resolve(ROOT, "apps/ui/src/lib/symbols/tracedIcons.generated.ts");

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

async function generateRawPng(apiKey: string, subject: string): Promise<Uint8Array> {
  const prompt = [
    `Minimalist bold 1962 mid-century Swiss print icon silhouette of ${subject}.`,
    "Pure solid flat pitch-black ink (#000000) centered on a pure solid flat bright white background (#FFFFFF).",
    "Generous white empty margin on all four sides, crisp Saul Bass / Otto Neurath ISOTYPE pictogram style.",
    "Strictly black silhouette only — zero gray gradients, zero shading, zero drop shadows, zero frames, zero borders, zero text, zero background texture.",
  ].join(" ");

  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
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
          aspect_ratio: "1:1",
          response_format: "b64_json",
        }),
      });
      if (!response.ok) {
        throw new Error(`xAI Grok failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
      }
      const json = (await response.json()) as { data?: { b64_json?: string; url?: string }[] };
      const first = json.data?.[0];
      if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
      if (first?.url) return new Uint8Array(await (await fetch(first.url)).arrayBuffer());
      throw new Error("Empty Grok image payload");
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await Bun.sleep(attempt * 1200);
    }
  }
  throw lastErr;
}

async function tracePngToSvgPath(pngBytes: Uint8Array, workDir: string, id: string): Promise<TracedIconData> {
  const rawPath = join(workDir, `${id}-raw.png`);
  const pbmPath = join(workDir, `${id}.pbm`);
  const svgPath = join(workDir, `${id}.svg`);
  await writeFile(rawPath, pngBytes);

  // Convert to clean 512x512 centered black-on-white bitmap with generous uniform padding
  await $`magick ${rawPath} -alpha remove -alpha off -colorspace Gray -normalize -threshold 58% -bordercolor white -border 12 -fuzz 4% -trim +repage -resize 424x424 -gravity center -background white -extent 512x512 ${pbmPath}`.quiet();

  // Trace with potrace using flat single compound path & speckle removal
  await $`potrace ${pbmPath} -s --flat --turdsize 24 --alphamax 1.0 --opttolerance 0.45 -o ${svgPath}`.quiet();

  const svgText = await readFile(svgPath, "utf8");
  const viewBox = /viewBox="([^"]+)"/.exec(svgText)?.[1] ?? "0 0 512 512";
  const transform = /<g\s+transform="([^"]+)"/.exec(svgText)?.[1] ?? "";
  const paths = [...svgText.matchAll(/<path\s+d="([^"]+)"/g)].map((m) => m[1]!.replace(/\s+/g, " ").trim());
  const d = paths.join(" ");
  if (!d) throw new Error(`potrace produced empty path for ${id}`);
  return { viewBox, transform, d };
}

function loadExisting(): Record<string, TracedIconData> {
  if (!existsSync(OUT_FILE)) return {};
  try {
    const raw = Bun.file(OUT_FILE).text();
    void raw;
  } catch {
    return {};
  }
  const text = require("node:fs").readFileSync(OUT_FILE, "utf8") as string;
  const match = /export const TRACED_ICONS: Record<TracedIconId, TracedIconData> = (\{[\s\S]*\});/.exec(text);
  if (!match?.[1]) return {};
  try {
    return JSON.parse(match[1]) as Record<string, TracedIconData>;
  } catch {
    return {};
  }
}

async function writeGenerated(map: Record<string, TracedIconData>) {
  await mkdir(dirname(OUT_FILE), { recursive: true });
  const ids = ICON_SPECS.map((s) => s.id);
  const sorted = Object.fromEntries(ids.filter((id) => map[id]).map((id) => [id, map[id]]));
  const union = ids.map((id) => `  | "${id}"`).join("\n");
  const content = `// Generated by scripts/gen-icons.ts via xAI Grok (grok-imagine-image-2.0) + ImageMagick + potrace.
// Do not hand-draw SVG icon primitives — re-run ./scripts/gen-icons.ts to regenerate.

export type TracedIconId =
${union};

export type TracedIconData = {
  viewBox: string;
  transform: string;
  d: string;
};

export const TRACED_ICONS: Record<TracedIconId, TracedIconData> = ${JSON.stringify(sorted, null, 2)};
`;
  await writeFile(OUT_FILE, content, "utf8");
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const onlyIdx = args.indexOf("--only");
  const onlyId = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

  const existing = loadExisting();
  const todo = ICON_SPECS.filter((spec) => {
    if (onlyId) return spec.id === onlyId;
    return force || !existing[spec.id];
  });

  if (todo.length === 0) {
    console.log("All traced icons already cached in tracedIcons.generated.ts.");
    process.exit(0);
  }

  const apiKey = await resolveXaiKey();
  const workDir = await mkdtemp(join(tmpdir(), "season0-icons-"));
  const result: Record<string, TracedIconData> = { ...existing };

  try {
    const CONCURRENCY = 6;
    let cursor = 0;
    const worker = async () => {
      while (cursor < todo.length) {
        const spec = todo[cursor++]!;
        console.log(`  [grok+potrace] ${spec.id}...`);
        const png = await generateRawPng(apiKey, spec.subject);
        const traced = await tracePngToSvgPath(png, workDir, spec.id);
        result[spec.id] = traced;
        console.log(`  [done]         ${spec.id} (${traced.d.length} chars)`);
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, () => worker()));
    await writeGenerated(result);
    console.log(`Wrote ${Object.keys(result).length} traced vector icons -> ${OUT_FILE}`);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
