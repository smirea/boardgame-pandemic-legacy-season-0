#!/usr/bin/env bun
/**
 * Generates standardized 1962 gouache modular Character Builder assets using Nano Banana
 * (`gemini-nano-banana-3`) + `rembg` transparent background extraction.
 *
 * All 6 base operatives are anchored to the first base's framing via `--ref` so head size,
 * eye height, mouth height, and shoulder width stay strictly uniform across every portrait,
 * passport, 3D cutout standee, vehicle pilot, and voting medallion.
 *
 * All 22 interchangeable disguise layers (headwear, eyewear, facial hair, wardrobe collars,
 * accessories) are generated as isolated front-facing 1962 gouache cutouts on pure white
 * and trimmed cleanly to transparent WebP.
 *
 * Usage:
 *   ./scripts/gen-builder-assets.ts
 *   ./scripts/gen-builder-assets.ts --only base-1,hat-fedora
 *   ./scripts/gen-builder-assets.ts --force
 */
import { $ } from "bun";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const OUT_DIR = resolve(ROOT, "apps/ui/static/art/builder");
const MODEL = "gemini-nano-banana-3";
const CONCURRENCY = 4;

type AssetSpec = {
  id: string;
  file: string;
  aspect: string;
  kind: "base" | "prop";
  clearLens?: boolean;
  prompt: string;
};

const STYLE =
  "1962 mid-century gouache editorial spy illustration style like classic Cold War paperback art, rich hand-painted brushstrokes, crisp warm studio lighting, isolated centered on a SOLID PURE FLAT WHITE (#FFFFFF) background with ZERO shadows on the background, ZERO borders, ZERO text, ZERO watermark.";

const BASE_SPECS: readonly AssetSpec[] = [
  {
    id: "base-1",
    file: "base-1.webp",
    aspect: "3:4",
    kind: "base",
    prompt: `Front-facing head-and-shoulders studio passport bust portrait of a 36-year-old European man with neat side-parted dark brown hair, clean-shaven jaw, sharp composed gaze, wearing a simple plain neutral charcoal crew-neck undershirt so coats can layer cleanly over the shoulders. Head centered cleanly in the upper-middle third (eyes around 38% from top, top of hair around 18% from top, shoulders filling bottom 30%). ${STYLE}`,
  },
  {
    id: "base-2",
    file: "base-2.webp",
    aspect: "3:4",
    kind: "base",
    prompt: `Matching the EXACT head scale, eye height, face width, shoulder height, and dead-center front-facing studio framing of the reference portrait: a 33-year-old woman with sculpted 1962 auburn pageboy bob hair, poised intelligent expression, wearing a simple plain neutral dark boat-neck top so collars and coats layer cleanly over her shoulders. ${STYLE}`,
  },
  {
    id: "base-3",
    file: "base-3.webp",
    aspect: "3:4",
    kind: "base",
    prompt: `Matching the EXACT head scale, eye height, face width, shoulder height, and dead-center front-facing studio framing of the reference portrait: a 30-year-old French-Mediterranean woman with chic short dark wavy 1962 pixie-bob hair, dark observant eyes, wearing a simple plain neutral dark scoop-neck top so collars and coats layer cleanly over her shoulders. ${STYLE}`,
  },
  {
    id: "base-4",
    file: "base-4.webp",
    aspect: "3:4",
    kind: "base",
    prompt: `Matching the EXACT head scale, eye height, face width, shoulder height, and dead-center front-facing studio framing of the reference portrait: a 44-year-old Scandinavian man with swept-back silver-blonde hair, clean-shaven strong cheekbones, calm steady gaze, wearing a simple plain neutral dark crew-neck top so coats layer cleanly over his shoulders. ${STYLE}`,
  },
  {
    id: "base-5",
    file: "base-5.webp",
    aspect: "3:4",
    kind: "base",
    prompt: `Matching the EXACT head scale, eye height, face width, shoulder height, and dead-center front-facing studio framing of the reference portrait: a 34-year-old Black American field operative man with neat close-cropped 1962 hair, clean-shaven focused expression, wearing a simple plain neutral dark crew-neck top so coats layer cleanly over his shoulders. ${STYLE}`,
  },
  {
    id: "base-6",
    file: "base-6.webp",
    aspect: "3:4",
    kind: "base",
    prompt: `Matching the EXACT head scale, eye height, face width, shoulder height, and dead-center front-facing studio framing of the reference portrait: a 35-year-old East Asian woman operative with sleek dark 1962 updo chignon hair, calm analytical gaze, wearing a simple plain neutral dark boat-neck top so collars and coats layer cleanly over her shoulders. ${STYLE}`,
  },
];

const PROP_SPECS: readonly AssetSpec[] = [
  // Headwear (5)
  {
    id: "hat-fedora",
    file: "hat-fedora.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 charcoal-brown wool felt trilby fedora hat with dark crimson silk ribbon band, viewed straight-on front-facing slightly tilted for placing onto a portrait head. NO person, NO head, NO mannequin — ONLY the floating hat. ${STYLE}`,
  },
  {
    id: "hat-homburg",
    file: "hat-homburg.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 formal diplomat slate-navy wool Homburg hat with curled brim and crisp grosgrain ribbon, viewed straight-on front-facing for placing onto a portrait head. NO person, NO head, NO mannequin — ONLY the floating hat. ${STYLE}`,
  },
  {
    id: "hat-beret",
    file: "hat-beret.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 Continental European burgundy-plum wool Riviera beret tilted stylishly with tiny top stem, viewed straight-on front-facing for placing onto a portrait head. NO person, NO head — ONLY the floating beret. ${STYLE}`,
  },
  {
    id: "hat-pillbox",
    file: "hat-pillbox.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 ivory-and-camel tailored diplomatic pillbox hat with delicate black birdcage veil trim, viewed straight-on front-facing for placing onto a portrait head. NO person, NO head — ONLY the floating hat. ${STYLE}`,
  },
  {
    id: "hat-ushanka",
    file: "hat-ushanka.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 Soviet winter dark charcoal-grey astrakhan fur ushanka cap with folded plush front cuff, tiny gold-and-crimson center enamel star pin, and tied-down warm ear flaps on left and right, viewed straight-on front-facing. NO person, NO face, NO head — ONLY the floating hat. ${STYLE}`,
  },

  // Eyewear (4)
  {
    id: "eye-hornrims",
    file: "eye-hornrims.webp",
    aspect: "4:3",
    kind: "prop",
    clearLens: true,
    prompt: `Single isolated pair of 1962 dark tortoiseshell horn-rimmed reading eyeglasses, viewed dead-straight front-on with completely EMPTY PURE WHITE (#FFFFFF) open lens interiors (no tint, no reflection inside lenses) and crisp dark amber-brown acetate frames. NO face, NO head — ONLY the glasses frames. ${STYLE}`,
  },
  {
    id: "eye-shades",
    file: "eye-shades.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated pair of 1962 glossy black Continental espionage sunglasses with sleek dark smoked-obsidian lenses and subtle diagonal highlight gleam, viewed dead-straight front-on. NO face, NO head — ONLY the sunglasses. ${STYLE}`,
  },
  {
    id: "eye-wire",
    file: "eye-wire.webp",
    aspect: "4:3",
    kind: "prop",
    clearLens: true,
    prompt: `Single isolated pair of 1962 antique gold-brass round wire-rim academic spectacles, viewed dead-straight front-on with completely EMPTY PURE WHITE (#FFFFFF) open lens interiors (no tint inside lenses). NO face, NO head — ONLY the wire spectacles. ${STYLE}`,
  },
  {
    id: "eye-cateye",
    file: "eye-cateye.webp",
    aspect: "4:3",
    kind: "prop",
    clearLens: true,
    prompt: `Single isolated pair of chic 1962 upswept tortoiseshell-and-gold cat-eye eyeglasses, viewed dead-straight front-on with completely EMPTY PURE WHITE (#FFFFFF) open lens interiors (no tint inside lenses). NO face, NO head — ONLY the cat-eye glasses. ${STYLE}`,
  },

  // Facial Hair (4)
  {
    id: "face-pencil",
    file: "face-pencil.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 neatly trimmed dark espresso-brown thin Continental pencil mustache, viewed dead-straight front-on with fine painterly hair strokes. NO face, NO nose, NO lips, NO skin — ONLY the isolated mustache on pure white. ${STYLE}`,
  },
  {
    id: "face-handlebar",
    file: "face-handlebar.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 full distinguished chestnut-brown diplomat mustache curving gently at the tips, viewed dead-straight front-on with fine painterly hair texture. NO face, NO nose, NO lips, NO skin — ONLY the isolated mustache on pure white. ${STYLE}`,
  },
  {
    id: "face-goatee",
    file: "face-goatee.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 beatnik/academic neatly sculpted dark brown Van Dyke goatee beard and slim mustache with an open space in the center for the mouth, viewed dead-straight front-on. NO face, NO skin, NO lips — ONLY the dark facial hair silhouette on pure white. ${STYLE}`,
  },
  {
    id: "face-walrus",
    file: "face-walrus.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Single isolated 1962 thick salt-and-pepper Eastern European walrus mustache, hearty and bushy with realistic painted bristle texture, viewed dead-straight front-on. NO face, NO nose, NO skin — ONLY the isolated mustache on pure white. ${STYLE}`,
  },

  // Wardrobe / Outerwear Collars (5)
  {
    id: "wear-tweed",
    file: "wear-tweed.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Isolated front-facing shoulders and upper chest garment cutout ONLY: a 1962 warm olive-brown herringbone tweed suit jacket with crisp white dress shirt collar and narrow burgundy striped necktie, with an OPEN hollow neck cutout at the top center where a person's neck fits. NO head, NO neck, NO skin, NO mannequin — ONLY the clothing shoulders & collar. ${STYLE}`,
  },
  {
    id: "wear-trench",
    file: "wear-trench.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Isolated front-facing shoulders and upper chest garment cutout ONLY: a 1962 classic khaki-tan double-breasted spy trenchcoat with upturned collar lapels and a knotted dark burgundy silk scarf tucked at the throat, OPEN hollow neck space at top center. NO head, NO neck, NO skin — ONLY the trenchcoat shoulders & scarf. ${STYLE}`,
  },
  {
    id: "wear-diplomat",
    file: "wear-diplomat.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Isolated front-facing shoulders and upper chest garment cutout ONLY: a sharp 1962 midnight-navy tailored diplomatic blazer with crisp ivory shirt lapels and subtle gold pocket square, OPEN hollow neck space at top center. NO head, NO neck, NO skin — ONLY the tailored blazer shoulders. ${STYLE}`,
  },
  {
    id: "wear-pearls",
    file: "wear-pearls.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Isolated front-facing shoulders and upper chest garment cutout ONLY: an elegant 1962 emerald-forest tailored wool Chanel-style jacket over an ivory silk blouse with a lustrous strand of cream pearls draped across the neckline, OPEN hollow neck space at top center. NO head, NO neck, NO skin — ONLY the jacket, blouse & pearls. ${STYLE}`,
  },
  {
    id: "wear-greatcoat",
    file: "wear-greatcoat.webp",
    aspect: "4:3",
    kind: "prop",
    prompt: `Isolated front-facing shoulders and upper chest garment cutout ONLY: a heavy 1962 Soviet winter dark charcoal-olive wool greatcoat with a thick plush dark-brown astrakhan fur shawl collar and brass double-breasted buttons, OPEN hollow neck space at top center. NO head, NO neck, NO skin — ONLY the winter greatcoat shoulders. ${STYLE}`,
  },

  // Accessories (4)
  {
    id: "acc-pipe",
    file: "acc-pipe.webp",
    aspect: "1:1",
    kind: "prop",
    prompt: `Single isolated classic 1962 polished mahogany bent briar tobacco pipe angled cleanly to the right with black vulcanite stem, tiny wisp-free clean silhouette. NO hand, NO face, NO smoke cloud — ONLY the pipe. ${STYLE}`,
  },
  {
    id: "acc-holder",
    file: "acc-holder.webp",
    aspect: "1:1",
    kind: "prop",
    prompt: `Single isolated chic 1962 slender black-and-gold Continental cigarette holder angled gracefully upward-right. NO hand, NO face, NO smoke — ONLY the cigarette holder. ${STYLE}`,
  },
  {
    id: "acc-camera",
    file: "acc-camera.webp",
    aspect: "1:1",
    kind: "prop",
    prompt: `Single isolated compact 1962 brushed-silver-and-black-leather Leica rangefinder spy camera hanging from a slim brown leather neck strap, front view. NO person, NO hands — ONLY the camera. ${STYLE}`,
  },
  {
    id: "acc-pin",
    file: "acc-pin.webp",
    aspect: "1:1",
    kind: "prop",
    prompt: `Single isolated 1962 brass-and-crimson enamel diplomatic service lapel medal pin with subtle gold compass crest, crisp metallic sheen. NO fabric, NO person — ONLY the enamel pin. ${STYLE}`,
  },
];

async function resolveGeminiKey(): Promise<string> {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const fallbackRepo = "/Users/stefan/code/boardgame-pandemic-legacy-season-2";
  if (existsSync(fallbackRepo)) {
    const raw = await $`env-manager --no-local values`.cwd(fallbackRepo).text();
    const parsed = JSON.parse(raw) as Record<string, string | undefined>;
    if (parsed.GEMINI_API_KEY) return parsed.GEMINI_API_KEY.trim();
  }
  throw new Error(`GEMINI_API_KEY not found in environment or env-manager (${fallbackRepo}).`);
}

async function callNanoBanana(apiKey: string, prompt: string, aspect: string, refPath?: string): Promise<Uint8Array> {
  const parts: Record<string, unknown>[] = [];
  if (refPath && existsSync(refPath)) {
    const bytes = await readFile(refPath);
    parts.push({ inlineData: { mimeType: "image/webp", data: bytes.toString("base64") } });
  }
  parts.push({ text: prompt });

  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseModalities: ["IMAGE"],
              imageConfig: { aspectRatio: aspect },
            },
          }),
        },
      );
      if (!response.ok) {
        const err = await response.text();
        throw new Error(`Nano Banana HTTP ${response.status}: ${err.slice(0, 300)}`);
      }
      const json = (await response.json()) as {
        candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[];
      };
      for (const cand of json.candidates ?? []) {
        for (const p of cand.content?.parts ?? []) {
          if (p.inlineData?.data) return Buffer.from(p.inlineData.data, "base64");
        }
      }
      throw new Error("Nano Banana returned no image data");
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await Bun.sleep(1500 * attempt);
    }
  }
  throw lastErr;
}

const rembgBin = existsSync(`${process.env.HOME}/.local/bin/rembg`)
  ? `${process.env.HOME}/.local/bin/rembg`
  : "rembg";

async function generateOne(apiKey: string, spec: AssetSpec, refPath?: string): Promise<void> {
  const outPath = join(OUT_DIR, spec.file);
  const workDir = await mkdtemp(join(tmpdir(), `builder-${spec.id}-`));
  try {
    const rawBytes = await callNanoBanana(apiKey, spec.prompt, spec.aspect, refPath);
    const rawFile = join(workDir, "raw.png");
    const cutFile = join(workDir, "cut.png");
    await writeFile(rawFile, rawBytes);

    if (spec.clearLens) {
      // Clear spectacles: strip pure white studio background & empty white lens interiors cleanly without eating dark frames.
      await $`magick ${rawFile} -alpha set -fuzz 14% -transparent "#ffffff" -trim +repage -resize 384x384\> -quality 92 ${outPath}`.quiet();
    } else if (spec.kind === "base") {
      // Base operatives: keep exact 480x640 aspect alignment via rembg so all 6 share identical facial landmarks.
      await $`${rembgBin} i ${rawFile} ${cutFile}`.quiet();
      await $`magick ${cutFile} -resize 480x640\! -quality 90 ${outPath}`.quiet();
    } else {
      // Modular painted props: rembg + trim tightly to content bounds for precise landmark anchoring.
      await $`${rembgBin} i ${rawFile} ${cutFile}`.quiet();
      await $`magick ${cutFile} -trim +repage -resize 420x420\> -quality 92 ${outPath}`.quiet();
    }
    const kb = Math.round(Bun.file(outPath).size / 1024);
    console.log(`  [ok] ${spec.id.padEnd(16)} -> ${spec.file} (${kb} KB)`);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

async function runBatch(apiKey: string, specs: readonly AssetSpec[], force: boolean, refPath?: string) {
  const queue = specs.filter((s) => force || !existsSync(join(OUT_DIR, s.file)));
  if (!queue.length) return;
  let idx = 0;
  let failed: Error | null = null;
  async function worker() {
    while (idx < queue.length && !failed) {
      const spec = queue[idx++]!;
      try {
        await generateOne(apiKey, spec, refPath);
      } catch (err) {
        failed = err instanceof Error ? err : new Error(String(err));
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker()));
  if (failed) throw failed;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const onlyIdx = args.indexOf("--only");
  const onlySet = onlyIdx >= 0 ? new Set((args[onlyIdx + 1] ?? "").split(",").filter(Boolean)) : null;

  await mkdir(OUT_DIR, { recursive: true });
  const apiKey = await resolveGeminiKey();

  // Step 1: Generate base-1 first so bases 2..6 inherit its exact head/eye/shoulder geometry via --ref.
  const base1 = BASE_SPECS[0]!;
  if ((!onlySet || onlySet.has(base1.id)) && (force || !existsSync(join(OUT_DIR, base1.file)))) {
    console.log("Generating anchor base portrait (base-1)...");
    await generateOne(apiKey, base1);
  }

  const anchorRef = join(OUT_DIR, base1.file);
  const otherBases = BASE_SPECS.slice(1).filter((s) => !onlySet || onlySet.has(s.id));
  if (otherBases.length) {
    console.log(`Generating ${otherBases.length} aligned base operatives anchored to base-1...`);
    await runBatch(apiKey, otherBases, force, anchorRef);
  }

  const props = PROP_SPECS.filter((s) => !onlySet || onlySet.has(s.id));
  if (props.length) {
    console.log(`Generating ${props.length} modular 1962 gouache disguise layers...`);
    await runBatch(apiKey, props, force);
  }

  console.log(`Done. Builder assets ready in ${OUT_DIR}`);
}
