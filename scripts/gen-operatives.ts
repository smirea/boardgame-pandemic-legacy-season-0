#!/usr/bin/env bun
import { GoogleGenAI } from "@google/genai";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { AFFILIATIONS, people, peopleIds } from "@repo/game";
import { deliveries, operativeId, operativeText, profiles, reactions } from "../apps/ui/src/lib/audio/operatives.ts";
import { contactDeliveries, contactIds, contactReactions, contacts } from "../apps/ui/src/lib/audio/contacts.ts";
import { teamDeliveries, teamReactions, teams } from "../apps/ui/src/lib/audio/teams.ts";
import type { DesignedVoiceEntry } from "../apps/ui/src/lib/characters/voices.generated.ts";
import { beatHash, ensureDesignedVoices, resolveGeminiKey, synthesizeJob, voiceDesignHash } from "./gemini-voice.ts";

const args = process.argv.slice(2);
if (args.includes("--teams") && args.includes("--contacts")) throw new Error("Choose a single cast");
const cast = args.includes("--teams") ? "teams" : args.includes("--contacts") ? "contacts" : "operatives";
const dir = resolve(import.meta.dir, "../apps/ui/src/lib/audio", cast);
const manifest = resolve(import.meta.dir, cast + ".generated.json");
const only = args.indexOf("--only");
const filter = only < 0 ? "" : args[only + 1];
if (filter === undefined || filter.startsWith("-")) throw new Error("--only needs a clip name or prefix");

const american = "Native American English as spoken in the Midwest. Ordinary casual conversation, full rhotic R in every syllable, the American flapped T, American vowels. Natural, conversational and matter of fact.";
const coaching: Record<string, string> = {
  "ken-soviet": "Breathe a soft, near whispered aside in a light, airy tenor. Speak English with a clear Russian accent, Moscow vowels, light tapped R. Hushed, confidential, for one listener.",
  "helen-allied": american,
  "sylvie-allied": american,
  "grant-neutral": "Native Swedish speaker using English as a second language. Strong Swedish vowels and the distinctive rising and falling melody of Stockholm speech.",
  "grant-soviet": "Native Russian speaker using English as a second language. Distinct Russian accent, tapped R, pure vowels, dental consonants, falling melody.",
  "june-neutral": "An unmistakable Amsterdam Dutch accent when speaking English. Precise final consonants and rounded Dutch vowels. Buoyant and fast.",
  "ken-neutral": "Danish is his first language. Clearly Danish-accented English, soft consonants and rounded Copenhagen vowels, airy tenor.",
};
const dialectEdits: Record<string, string> = {
  "helen-soviet": "A fluent speaker of English with a distinct Russian from Moscow accent. A precise, measured contralto with the crisp falling cadence of Moscow Russian.",
  "sylvie-neutral": "An elegant light soprano speaking English with an unmistakable French accent from Brussels. Keep the bright, musical pitch and amused delivery.",
  "sylvie-soviet": "Native Russian speaker from Moscow, English as a second language. Distinct natural Russian accent, crisp articulation, lively musical soprano with dry wit.",
  "grant-soviet": "Give him an unmistakable native Moscow Russian accent speaking English as a second language. Native Russian vowels, clear hard dental consonants, tapped r, Russian stress. Maintain his quick, eager tenor.",
  "grant-neutral": "Change the accent to distinctly Swedish-accented English. A native Swede speaking English as a second language, strong Stockholm pitch accent and pure Swedish vowels. Keep the bright tenor.",
  "ken-neutral": "Change his English pronunciation to the strong, unmistakable Danish accent of a Dane from Copenhagen speaking English. Distinctive Danish vowels, soft d, gently glottal articulation, same soft tenor.",
  "june-neutral": "Change her accent to unmistakably Dutch-accented English. She grew up in Amsterdam speaking Dutch first. Distinctive Dutch vowels, Dutch g, final devoicing and Dutch intonation. Retain her bright alto.",
};
const ids = cast === "teams" ? AFFILIATIONS : cast === "contacts" ? contactIds : peopleIds;

function supportingJobs<T extends string>(
  id: string, profile: { name: string; voice: string; accent: string; gender?: "male" | "female"; lines: Record<T, string> },
  takes: T[], directions: Record<T, readonly [string, string]>,
) {
  const { name, voice, accent, gender = "male" } = profile;
  const actor = {
    id,
    voiceBrief: {
      label: name, displayName: (cast === "teams" ? "Medusa Radio " : "Medusa Contact ") + name.replaceAll(".", ""),
      gender, radioEffect: cast === "teams", languageCode: "en-US", accent, tone: voice,
      designPrompt: voice + " Native " + accent + " accent speaking English. Clean dry close microphone.",
      defaultDelivery: voice + " Speak English with a distinct " + accent + " accent. Use a full, clear speaking voice at normal volume, lively and conversational.",
    },
  };
  return takes.map(reaction => ({
    base: actor, actor, conversational: true, id: id + "-" + reaction,
    line: profile.lines[reaction], direction: directions[reaction][1] + ".",
  }));
}
function operativeJobs(person: typeof peopleIds[number]) {
  const profile = profiles[person];
  const { frame, name } = people[person];
  const base = {
    id: person,
    voiceBrief: {
      label: name,
      displayName: "Medusa Operative " + name,
      gender: frame,
      languageCode: "en-US",
      accent: "American",
      tone: profile.character,
      designPrompt: `Natural English speaking voice of a ${frame} intelligence officer in 1962. ${profile.character} Native ${profile.american} accent. Conversational close microphone, clean dry sound.`,
      defaultDelivery: "A brief, spontaneous aside to one colleague, close and conversational. Brisk, no theatrical projection.",
    },
  };
  return AFFILIATIONS.flatMap(affiliation => {
    const accent = { allied: profile.american, neutral: profile.european, soviet: "Russian from Moscow" }[affiliation];
    const cover = person + "-" + affiliation;
    const actor = affiliation === "allied" ? base : {
      id: cover,
      voiceBrief: {
        ...base.voiceBrief,
        accent,
        defaultDelivery: affiliation === "soviet"
          ? "Speak English with a pronounced natural Russian accent. Fluent, unmistakably Russian rhythm and pronunciation."
          : `Speak English with a pronounced natural ${accent} accent. Fluent, unmistakably ${accent} rhythm and pronunciation.`,
        displayName: base.voiceBrief.displayName + " " + affiliation,
        designPrompt: dialectEdits[cover] ?? `A fluent speaker of English with a distinct ${accent} accent. ${profile.character}`,
      },
    };
    const coachingNote = coaching[cover];
    if (coachingNote) actor.voiceBrief.defaultDelivery = coachingNote;
    const conversational = !!coachingNote && affiliation !== "soviet";
    const direction = affiliation !== "allied" || coachingNote
      ? "Brisk and conversational."
      : `Speak English with a distinct natural ${accent} accent throughout. Keep the same vocal timbre and age. Fluent, authentic, understated.`;
    return reactions.map(reaction => ({
      actor, base, conversational,
      languageCode: conversational && affiliation === "allied" ? "en-US" : undefined,
      id: operativeId({ person, affiliation, reaction }),
      line: operativeText({ person, affiliation, reaction }),
      direction: `${direction} ${deliveries[reaction][1]}.`,
    }));
  });
}

const recordings = cast === "teams"
  ? AFFILIATIONS.flatMap(id => supportingJobs(id, teams[id], teamReactions, teamDeliveries))
  : cast === "contacts"
    ? contactIds.flatMap(id => supportingJobs(id, contacts[id], contactReactions, contactDeliveries))
    : peopleIds.flatMap(operativeJobs);
const jobs = recordings.filter(job => job.id.startsWith(filter));
if (!jobs.length) throw new Error("No matching voice lines");
const state: { voices: Record<string, DesignedVoiceEntry>; hashes: Record<string, string> } =
  existsSync(manifest) ? await Bun.file(manifest).json() : { voices: {}, hashes: {} };
function save() {
  const hashes = Object.fromEntries(Object.entries(state.hashes).sort());
  const voices = Object.fromEntries(Object.entries(state.voices).sort());
  writeFileSync(manifest, JSON.stringify({ voices, hashes }, null, 2) + "\n");
}

async function parallel<T>(items: T[], limit: number, run: (item: T) => Promise<void>) {
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) await run(items[cursor++]!);
  }));
}

const dry = args.includes("--dry-run");
const redesign = args.includes("--redesign");
if (redesign && filter && !ids.some(id => id === filter)) {
  throw new Error("Redesign a complete character at a time.");
}
const ai = dry ? null : new GoogleGenAI({ apiKey: await resolveGeminiKey(), apiVersion: "v1beta" });
const bases = [...new Set(jobs.map(job => job.base))];
const covers = new Map(jobs.filter(job => job.actor !== job.base).map(({ actor, base }) => [actor, base]));
async function design(actors: Parameters<typeof ensureDesignedVoices>[2]) {
  if (!ai) return;
  await parallel([...actors], 6, async actor => {
    await ensureDesignedVoices(ai, state.voices, [actor], redesign);
    save();
  });
}
await design(bases);
const remixes = [...covers].map(([actor, base]) => ({
  ...actor, baseVoice: state.voices[base.id]?.voiceId,
}));
await design(remixes);
const stale = new Set([...bases, ...remixes].filter(actor =>
  redesign || state.voices[actor.id]?.designHash !== voiceDesignHash(actor),
).map(actor => actor.id));
const pending = jobs.filter(job => {
  const file = resolve(dir, job.id + ".mp3");
  const voice = state.voices[job.actor.id];
  return args.includes("--force") || stale.has(job.base.id) || stale.has(job.actor.id)
    || !voice || state.hashes[job.id] !== beatHash(voice.voiceId, job.actor, job)
    || !existsSync(file) || statSync(file).size < 512;
});
console.log(`${pending.length} of ${jobs.length} ${cast} lines need recording`);
if (ai) {
  mkdirSync(dir, { recursive: true });
  let completed = 0;
  await parallel(pending, 9, async job => {
    const voice = state.voices[job.actor.id]!.voiceId;
    const bytes = await synthesizeJob(ai, voice, job.actor, job);
    writeFileSync(resolve(dir, job.id + ".mp3"), bytes);
    state.hashes[job.id] = beatHash(voice, job.actor, job);
    save();
    console.log(`[${++completed}/${pending.length}] ${job.id} ${bytes.length} bytes`);
  });
}
