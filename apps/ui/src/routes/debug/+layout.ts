import { error } from "@sveltejs/kit";
import { DEBUG_ENDPOINT_BY_SLUG, DEBUG_ENDPOINTS, isDebugSlug } from "#lib/debug/catalog.ts";

// A catalog entry is served by [id] as a stub until a folder named after its slug exists beside this file.
const STUB_ROUTE = "[id]";
const built = new Set(
  Object.keys(import.meta.glob("./*/+page.svelte"))
    .map((path) => path.split("/")[1]!)
    .filter((slug) => slug !== STUB_ROUTE),
);

export const load = () => {
  for (const slug of built) {
    if (!isDebugSlug(slug)) {
      error(500, `/debug/${slug} has a page but no entry in apps/ui/src/lib/debug/catalog.ts.`);
    }
    if (DEBUG_ENDPOINT_BY_SLUG[slug].status === "stub") {
      error(
        500,
        `/debug/${slug} has a built page, so update its status in apps/ui/src/lib/debug/catalog.ts from "stub" to "in-progress" or "ready".`,
      );
    }
  }
  for (const endpoint of DEBUG_ENDPOINTS) {
    if (endpoint.status !== "stub" && !built.has(endpoint.slug)) {
      error(
        500,
        `/debug/${endpoint.slug} is marked "${endpoint.status}" in catalog.ts, but apps/ui/src/routes/debug/${endpoint.slug}/+page.svelte does not exist.`,
      );
    }
  }
  return { built: [...built] };
};
