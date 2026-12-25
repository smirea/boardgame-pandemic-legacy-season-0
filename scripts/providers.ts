/** Model provider access shared by the generator scripts. Importing it has no side effects. */
import { $ } from "bun";
import { existsSync } from "node:fs";

export async function resolveKey(envName: string, fallbackRepoDir: string): Promise<string> {
  const fromEnv = process.env[envName];
  if (fromEnv) return fromEnv;
  if (existsSync(fallbackRepoDir)) {
    const raw = await $`env-manager --no-local values`.cwd(fallbackRepoDir).text();
    const parsed = JSON.parse(raw) as Record<string, string | undefined>;
    if (parsed[envName]) return parsed[envName]!;
  }
  throw new Error(`${envName} not found in environment or env-manager (${fallbackRepoDir}).`);
}

export const resolveXaiKey = () => resolveKey("XAI_API_KEY", "/Users/stefan/code/a-better-me");

/** One Grok picture. With `refUrl` it tries an edit of that image first, then a plain generation. */
export async function generateGrokImage(
  apiKey: string,
  prompt: string,
  aspect: string,
  { attempts, backoffMs, refUrl }: { attempts: number; backoffMs: number; refUrl?: string },
): Promise<Uint8Array> {
  const post = (endpoint: "generations" | "edits", extra?: { image: { url: string } }) =>
    fetch(`https://api.x.ai/v1/images/${endpoint}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "grok-imagine-image-2.0",
        prompt,
        ...extra,
        aspect_ratio: aspect,
        response_format: "b64_json",
      }),
    });
  const picture = async (response: Response) => {
    const json = (await response.json()) as { data?: { b64_json?: string; url?: string }[] };
    const first = json.data?.[0];
    if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
    if (first?.url) return new Uint8Array(await (await fetch(first.url)).arrayBuffer());
    return null;
  };

  let lastErr: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      if (refUrl) {
        const response = await post("edits", { image: { url: refUrl } });
        if (response.ok) {
          const bytes = await picture(response);
          if (bytes) return bytes;
        }
      }
      const response = await post("generations");
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`xAI Grok image generation failed (${response.status}): ${errText.slice(0, 400)}`);
      }
      const bytes = await picture(response);
      if (bytes) return bytes;
      throw new Error("xAI Grok returned no image payload.");
    } catch (err) {
      lastErr = err;
      if (attempt < attempts) await Bun.sleep(attempt * backoffMs);
    }
  }
  throw lastErr;
}
