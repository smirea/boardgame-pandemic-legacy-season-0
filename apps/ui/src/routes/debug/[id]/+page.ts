import { error } from "@sveltejs/kit";
import { isDebugSlug } from "#lib/debug/catalog.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = ({ params }) => {
  if (!isDebugSlug(params.id)) {
    error(404, `No debug page "${params.id}". The inventory is apps/ui/src/lib/debug/catalog.ts.`);
  }
  return { slug: params.id };
};
