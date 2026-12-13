#!/usr/bin/env bun
/**
 * Assembles `apps/signal/site`, the static half of the deployed Worker: the built UI, and the scans it links to under
 * `/api/scans/`, where the Bun server serves them in development. Only the scans the built bundle names are copied:
 * `docs/game/media` also holds sources the game never shows.
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { Glob } from "bun";

/** Cloudflare refuses a static asset over 25 MiB and a Worker with more than 20,000 of them. */
const MAX_ASSET_BYTES = 25 * 1024 * 1024;
const MAX_ASSETS = 20_000;

const root = new URL("../../../", import.meta.url).pathname;
const site = join(root, "apps/signal/site");
const uiBuild = join(root, "apps/ui/build");
const media = join(root, "docs/game/media");

const build = Bun.spawnSync(["bun", "run", "build"], {
  cwd: join(root, "apps/ui"),
  stdio: ["inherit", "inherit", "inherit"],
});
if (build.exitCode !== 0) throw new Error("the UI build failed");

rmSync(site, { recursive: true, force: true });
cpSync(uiBuild, site, { recursive: true });

const scans = new Set<string>();
for (const file of new Glob("**/*.{js,html,css,json}").scanSync({ cwd: uiBuild })) {
  for (const [, path] of readFileSync(join(uiBuild, file), "utf8").matchAll(
    /media\/((?:original|split)\/[\w./-]+\.(?:jpg|png|webp|obj))/g,
  ))
    scans.add(path!);
}
if (!scans.size) throw new Error("the UI build names no scans under media/");

for (const scan of scans) {
  const from = join(media, scan);
  if (!existsSync(from)) throw new Error(`the UI build names media/${scan}, which docs/game/media lacks`);
  if (statSync(from).size > MAX_ASSET_BYTES) throw new Error(`media/${scan} is over Cloudflare's 25 MiB asset limit`);
  const to = join(site, "api/scans", scan);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}

const assets = [...new Glob("**/*").scanSync({ cwd: site })];
if (assets.length > MAX_ASSETS) throw new Error(`the site has ${assets.length} files, over Cloudflare's ${MAX_ASSETS}`);
for (const asset of assets)
  if (statSync(join(site, asset)).size > MAX_ASSET_BYTES) throw new Error(`${asset} is over Cloudflare's 25 MiB asset limit`);
console.log(`site: the UI and ${scans.size} scans, ${assets.length} files in ${site}`);
