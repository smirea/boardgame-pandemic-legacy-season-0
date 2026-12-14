import { bakeImpulse, bakeNoise, bakeSample, SAMPLE_IDS, type Baked, type NoiseColor, type SampleId } from "./bake.ts";

type BakeWorkerResult = {
  noise: Record<NoiseColor, Baked>;
  samples: Record<SampleId, Baked>;
  plate: Baked;
  room: Baked;
  hall: Baked;
};

const workerScope = globalThis as unknown as {
  addEventListener: (type: "message", fn: (event: MessageEvent<number>) => void) => void;
  postMessage: (message: BakeWorkerResult, transfer: Transferable[]) => void;
};

workerScope.addEventListener("message", (event) => {
  const sr = event.data;
  const noise = {
    white: bakeNoise("white", 3, sr, 11),
    pink: bakeNoise("pink", 9, sr, 13),
    brown: bakeNoise("brown", 9, sr, 17),
  };
  const plate = bakeImpulse(2.6, sr, { decay: 2.1, darkStart: 0.35, darkEnd: 0.86, predelay: 0.012, seed: 0x9a7e });
  const room = bakeImpulse(0.95, sr, { decay: 4.2, darkStart: 0.5, darkEnd: 0.9, predelay: 0.004, seed: 0x400d });
  const hall = bakeImpulse(3.6, sr, { decay: 1.5, darkStart: 0.45, darkEnd: 0.9, predelay: 0.022, seed: 0x4a11 });
  const samples = {} as Record<SampleId, Baked>;
  for (const id of SAMPLE_IDS) samples[id] = bakeSample(id, sr);

  const result: BakeWorkerResult = { noise, samples, plate, room, hall };
  const transfer: Transferable[] = [];
  const collect = (baked: Baked) => {
    for (const ch of baked.channels) transfer.push(ch.buffer);
  };
  collect(noise.white);
  collect(noise.pink);
  collect(noise.brown);
  collect(plate);
  collect(room);
  collect(hall);
  for (const id of SAMPLE_IDS) collect(samples[id]);
  workerScope.postMessage(result, transfer);
});
