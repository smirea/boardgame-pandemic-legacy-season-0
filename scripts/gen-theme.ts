#!/usr/bin/env bun
import { resolve } from "node:path";
import { renderThemeCss } from "../apps/ui/src/lib/design/theme.ts";

const ROOT = resolve(import.meta.dir, "..");
const THEME_CSS_PATH = resolve(ROOT, "apps/ui/src/routes/theme.css");

const check = process.argv.includes("--check");
const unknown = process.argv.slice(2).filter((arg) => arg !== "--check");
if (unknown.length > 0) {
  throw new Error(`Unknown argument: ${unknown.join(" ")}. Only --check is supported.`);
}

const expected = renderThemeCss();
const current = await Bun.file(THEME_CSS_PATH).exists() ? await Bun.file(THEME_CSS_PATH).text() : "";

if (check) {
  if (current !== expected) {
    console.error("apps/ui/src/routes/theme.css is out of date with apps/ui/src/lib/design/theme.ts. Run: bun run gen:theme");
    process.exit(1);
  }
  console.log("theme.css matches theme.ts.");
  process.exit(0);
}

if (current !== expected) {
  await Bun.write(THEME_CSS_PATH, expected);
  console.log("Generated apps/ui/src/routes/theme.css from apps/ui/src/lib/design/theme.ts.");
} else {
  console.log("apps/ui/src/routes/theme.css already up to date.");
}
