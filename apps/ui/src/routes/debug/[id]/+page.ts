import { error } from "@sveltejs/kit";
import { findPage } from "#lib/debug/catalog.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = ({ params }) => {
  const page = findPage(params.id);
  if (!page) error(404, `No debug page "${params.id}". The inventory is apps/ui/src/lib/debug/catalog.ts.`);
  return page;
};
