import { sections } from "#lib/debug/catalog.ts";

const routes = new Set(Object.keys(import.meta.glob("./*/+page.svelte")));
for (const { slug } of sections) {
  if (!routes.delete(`./${slug}/+page.svelte`)) throw new Error(`Missing or duplicate debug page: ${slug}`);
}
if (routes.size) throw new Error(`Unlisted debug pages: ${[...routes].join(", ")}`);
