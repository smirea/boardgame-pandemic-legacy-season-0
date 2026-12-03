import { error } from "@sveltejs/kit";
import { findPage } from "#lib/debug/catalog.ts";

// A catalog entry is a stub, served by [id], until a folder named after its id exists beside this file.
const STUB_ROUTE = "[id]";
const built = Object.keys(import.meta.glob("./*/+page.svelte"))
  .map((path) => path.split("/")[1]!)
  .filter((id) => id !== STUB_ROUTE);

export const load = () => {
  const stray = built.find((id) => !findPage(id));
  if (stray) error(500, `/debug/${stray} has a page but no entry in apps/ui/src/lib/debug/catalog.ts.`);
  return { built };
};
