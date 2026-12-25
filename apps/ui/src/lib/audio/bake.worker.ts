import { bakeAll, type BakedAssets } from "./bake.ts";

const workerScope = globalThis as unknown as {
  addEventListener: (type: "message", fn: (event: MessageEvent<number>) => void) => void;
  postMessage: (message: BakedAssets, transfer: Transferable[]) => void;
};

workerScope.addEventListener("message", (event) => {
  const result = bakeAll(event.data);
  const { noise, plate, room, hall, samples } = result;
  const transfer: Transferable[] = [...Object.values(noise), plate, room, hall, ...Object.values(samples)]
    .flatMap((baked) => baked.channels.map((ch) => ch.buffer));
  workerScope.postMessage(result, transfer);
});
