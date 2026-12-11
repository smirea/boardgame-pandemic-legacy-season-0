import takes from "./takes.json";
import { gainNode, route, type Out } from "./instruments.ts";

export type Take = keyof typeof takes;
type Instrument = "bass" | "piano" | "horn";
const notes = Object.keys(takes).flatMap((name) => {
  const [part, pitch] = name.split("-");
  return part === "bass" || part === "piano" || part === "horn" ? [{ part, pitch: Number(pitch), name: name as Take }] : [];
});

export async function loadRecordings(ctx: BaseAudioContext): Promise<AudioBuffer> {
  const response = await fetch(new URL("./riviera.mp3", import.meta.url));
  if (!response.ok) throw new Error(`Table recordings unavailable (${response.status})`);
  const audio = await ctx.decodeAudioData(await response.arrayBuffer());
  for (const [name, [offset, length]] of Object.entries(takes)) {
    if (offset! + length! > audio.duration) throw new Error("Incomplete recording: " + name);
  }
  return audio;
}

export function take(
  out: Out,
  audio: AudioBuffer,
  id: Take,
  t: number,
  gain: number,
  rate: number,
  pan: number,
  wet: number,
  length = Infinity,
) {
  const [start, span] = takes[id];
  const { ctx } = out;
  const sample = ctx.createBufferSource();
  sample.buffer = audio;
  sample.playbackRate.value = rate;
  const amp = gainNode(ctx, 0);
  const dur = Math.min(length, span! / rate);
  const release = Math.min(0.19, dur * 0.32);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.004);
  amp.gain.setValueAtTime(gain, t + dur - release);
  amp.gain.linearRampToValueAtTime(0, t + dur);
  sample.connect(amp);
  route(out, amp, pan, wet);
  sample.start(t, start);
  sample.stop(t + dur);
}

export function note(
  out: Out,
  audio: AudioBuffer,
  instrument: Instrument,
  t: number,
  midi: number,
  dur: number,
  gain: number,
  pan: number,
) {
  const closest = notes
    .filter((n) => n.part === instrument)
    .reduce((a, b) => (Math.abs(midi - a.pitch) <= Math.abs(midi - b.pitch) ? a : b));
  const rate = 2 ** ((midi - closest.pitch) / 12);
  take(
    out,
    audio,
    closest.name,
    t,
    gain,
    rate,
    pan,
    instrument === "bass" ? 0.11 : instrument === "piano" ? 0.34 : 0.58,
    dur,
  );
}
