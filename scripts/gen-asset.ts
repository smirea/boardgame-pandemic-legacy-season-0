#!/usr/bin/env bun
/**
 * Generates 1962 spy-noir visual assets for Pandemic Legacy: Season 0.
 *
 * Default provider is xAI Grok (`grok-imagine-image-2.0`).
 * Use `--provider nano-banana` (`gemini-nano-banana-3`) when Grok does not meet
 * the composition, typography, or style-matching bar (supports `--ref` images).
 *
 * Usage:
 *   ./scripts/gen-asset.ts --prompt "..." --out apps/ui/static/art/example.webp
 *   ./scripts/gen-asset.ts --provider nano-banana --ref path/to/ref.png --aspect 3:4 --prompt "..." --out out.webp
 *   ./scripts/gen-asset.ts --rembg --max-size 768 --prompt "..." --out out.webp
 */
import { $ } from "bun";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const USAGE = `Generate a game art asset with Grok (default) or Nano Banana.

  ./scripts/gen-asset.ts --prompt "<text>" --out <path> [options]

  --provider   grok (default, grok-imagine-image-2.0) | nano-banana (gemini-nano-banana-3)
  --prompt     Art direction prompt
  --out        Destination file path (.webp, .png, or .jpg)
  --aspect     Aspect ratio (1:1, 3:4, 4:3, 2:3, 3:2, 16:9, 9:16; default: 1:1)
  --ref        Optional reference image path (multiple allowed; passed to nano-banana, or first to grok edit)
  --rembg      Strip background to alpha transparency via rembg (outputs transparent PNG/WebP)
  --max-size   Resize longest edge to at most N pixels via ImageMagick (default: 1024)
  --quality    Output WebP/JPEG quality 1-100 (default: 88)
  --dry-run    Print request summary without calling the API`;

const { values } = parseArgs({
  options: {
    provider: { type: "string", default: "grok" },
    prompt: { type: "string" },
    out: { type: "string" },
    aspect: { type: "string", default: "1:1" },
    ref: { type: "string", multiple: true, default: [] },
    rembg: { type: "boolean", default: false },
    "max-size": { type: "string", default: "1024" },
    quality: { type: "string", default: "88" },
    "dry-run": { type: "boolean", default: false },
    help: { type: "boolean", short: "h" },
  },
});

if (values.help || !values.prompt || !values.out) {
  console.log(USAGE);
  process.exit(values.help ? 0 : 1);
}

const provider = values.provider;
if (provider !== "grok" && provider !== "nano-banana") {
  console.error(`Unsupported --provider "${provider}". Use "grok" or "nano-banana".`);
  process.exit(1);
}

const maxSize = Number(values["max-size"]);
const quality = Number(values.quality);
const outPath = resolve(values.out);

async function resolveKey(envName: string, fallbackRepoDir: string): Promise<string> {
  const fromEnv = process.env[envName];
  if (fromEnv) return fromEnv;
  if (existsSync(fallbackRepoDir)) {
    const raw = await $`env-manager --no-local values`.cwd(fallbackRepoDir).text();
    const parsed = JSON.parse(raw) as Record<string, string | undefined>;
    if (parsed[envName]) return parsed[envName]!;
  }
  throw new Error(`${envName} not found in environment or env-manager (${fallbackRepoDir}).`);
}

function mimeFor(path: string): string {
  const ext = extname(path).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

async function generateGrok(prompt: string, aspect: string, refs: string[]): Promise<Uint8Array> {
  const apiKey = await resolveKey("XAI_API_KEY", "/Users/stefan/code/a-better-me");
  const model = "grok-imagine-image-2.0";

  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      if (refs.length > 0) {
        const refBuf = await readFile(resolve(refs[0]!));
        const dataUrl = `data:${mimeFor(refs[0]!)};base64,${refBuf.toString("base64")}`;
        const response = await fetch("https://api.x.ai/v1/images/edits", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            prompt,
            image: { url: dataUrl },
            aspect_ratio: aspect,
            response_format: "b64_json",
          }),
        });
        if (response.ok) {
          const json = (await response.json()) as { data?: { b64_json?: string; url?: string }[] };
          const first = json.data?.[0];
          if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
          if (first?.url) return new Uint8Array(await (await fetch(first.url)).arrayBuffer());
        }
      }

      const response = await fetch("https://api.x.ai/v1/images/generations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          prompt,
          aspect_ratio: aspect,
          response_format: "b64_json",
        }),
      });
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`xAI Grok image generation failed (${response.status}): ${errText.slice(0, 400)}`);
      }
      const json = (await response.json()) as { data?: { b64_json?: string; url?: string }[] };
      const first = json.data?.[0];
      if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
      if (first?.url) return new Uint8Array(await (await fetch(first.url)).arrayBuffer());
      throw new Error("xAI Grok returned no image payload.");
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await Bun.sleep(attempt * 1200);
    }
  }
  throw lastErr;
}

async function generateNanoBanana(prompt: string, aspect: string, refs: string[]): Promise<Uint8Array> {
  const apiKey = await resolveKey("GEMINI_API_KEY", "/Users/stefan/code/boardgame-pandemic-legacy-season-2");
  const model = "gemini-nano-banana-3";
  const parts: Record<string, unknown>[] = [];
  for (const refPath of refs) {
    const abs = resolve(refPath);
    const bytes = await readFile(abs);
    parts.push({
      inlineData: {
        mimeType: mimeFor(abs),
        data: bytes.toString("base64"),
      },
    });
  }
  parts.push({ text: prompt });

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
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
    const errText = await response.text();
    throw new Error(`Gemini Nano Banana generation failed (${response.status}): ${errText.slice(0, 400)}`);
  }
  const json = (await response.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[];
  };
  for (const candidate of json.candidates ?? []) {
    for (const part of candidate.content?.parts ?? []) {
      if (part.inlineData?.data) {
        return Buffer.from(part.inlineData.data, "base64");
      }
    }
  }
  throw new Error("Nano Banana returned no image payload.");
}

if (values["dry-run"]) {
  console.log(
    JSON.stringify(
      {
        provider,
        aspect: values.aspect,
        refs: values.ref,
        rembg: values.rembg,
        maxSize,
        quality,
        out: outPath,
        promptLength: values.prompt.length,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

const workDir = await mkdtemp(join(tmpdir(), "season0-asset-"));
try {
  const rawBytes =
    provider === "grok"
      ? await generateGrok(values.prompt, values.aspect, values.ref)
      : await generateNanoBanana(values.prompt, values.aspect, values.ref);

  let currentFile = join(workDir, "raw.png");
  await writeFile(currentFile, rawBytes);

  if (values.rembg) {
    const cutFile = join(workDir, "cut.png");
    const rembgBin = existsSync(`${process.env.HOME}/.local/bin/rembg`)
      ? `${process.env.HOME}/.local/bin/rembg`
      : "rembg";
    await $`${rembgBin} i ${currentFile} ${cutFile}`.quiet();
    currentFile = cutFile;
  }

  await mkdir(dirname(outPath), { recursive: true });
  const ext = extname(outPath).toLowerCase();
  const resizeArg = `${maxSize}x${maxSize}>`;
  if (ext === ".webp") {
    await $`magick ${currentFile} -resize ${resizeArg} -quality ${quality} ${outPath}`.quiet();
  } else if (ext === ".jpg" || ext === ".jpeg") {
    await $`magick ${currentFile} -resize ${resizeArg} -quality ${quality} -strip ${outPath}`.quiet();
  } else {
    await $`magick ${currentFile} -resize ${resizeArg} ${outPath}`.quiet();
  }

  const stat = Bun.file(outPath);
  console.log(`Generated (${provider}) -> ${outPath} (${Math.round(stat.size / 1024)} KB)`);
} finally {
  await rm(workDir, { recursive: true, force: true });
}
