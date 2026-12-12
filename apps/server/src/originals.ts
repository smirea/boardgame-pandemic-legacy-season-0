import type { OriginalIndex, OriginalRecord } from "@repo/shared";

const root = new URL("../../../docs/game/", import.meta.url);
export const rulebook = new URL("source/rulebook-1j1ju.pdf", root);

type WorkshopObject = {
  GUID: string;
  Nickname: string;
  Description: string;
  States?: Record<string, WorkshopObject>;
  ContainedObjects?: WorkshopObject[];
};

function labelsFor(objects: WorkshopObject[]) {
  const labels: OriginalIndex["labels"] = {};
  function collect(object: WorkshopObject) {
    if (object.Nickname || object.Description) {
      labels[object.GUID] = { name: object.Nickname, description: object.Description };
    }
    object.ContainedObjects?.forEach(collect);
    Object.values(object.States ?? {}).forEach(collect);
  }
  objects.forEach(collect);
  return labels;
}

async function load() {
  const index: { records: { id: string; file: string }[] } = await Bun.file(new URL("index.json", root)).json();
  const workshop = await Bun.file(new URL("source/workshop.json", root)).json();
  const media = Array.from(new Bun.Glob("media/{original,split}/*").scanSync({ cwd: root.pathname })).sort();
  const records: OriginalRecord[] = [];
  for (let start = 0; start < index.records.length; start += 32) {
    records.push(...await Promise.all(index.records.slice(start, start + 32).map(async ({ id, file }) => {
      const record: OriginalRecord = await Bun.file(new URL(file, root)).json();
      if (record.id !== id) throw new Error(`Expected ${id} at ${file}`);
      return record;
    })));
  }
  return JSON.stringify({ records, labels: labelsFor(workshop.ObjectStates), media } satisfies OriginalIndex);
}

let catalog: Promise<string> | undefined;

export async function originals() {
  catalog ??= load().catch(error => {
    catalog = undefined;
    throw error;
  });
  return new Response(await catalog, { headers: { "Content-Type": "application/json" } });
}
