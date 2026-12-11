<script lang="ts">
  import { pack, type BoxId, type ReadingEntry } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { CAST_ROSTER, characterBustFor, type CharacterId } from "#lib/characters/cast.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DialogueTheater, { type DialogueBeat } from "./DialogueTheater.svelte";
  import { CARD_ART_MANIFEST, getStoryBeat } from "./storyData.ts";

  export type StorySetpieceRitual =
    | "morris-tear"
    | "chronic-sticker"
    | "destroy-box-0005"
    | "destroy-cia-deck";

  let {
    palette,
    readings,
    steppedAside = $bindable(false),
    onack,
    onopenbox,
    onopenritual,
  }: {
    palette: Palette;
    readings: readonly ReadingEntry[];
    steppedAside?: boolean;
    onack: (upToId: number) => void;
    onopenbox?: (boxId: BoxId) => void;
    onopenritual?: (ritual: StorySetpieceRitual) => void;
  } = $props();

  let readingIdx = $state(0);
  let beatIdx = $state(0);

  const stage = new Stage();
  stage.add("overlay", { aside: 0 });
  const detachRaf = attachStageRaf(stage);
  onDestroy(() => {
    detachRaf();
    soundscape.stopVoice();
    soundscape.updateSnapshot({ confrontationDrop: false });
  });

  const pose = $derived(stage.poses.overlay ?? { aside: 0 });
  const currentReading = $derived(readings[readingIdx] ?? readings[0] ?? null);

  function splitPassage(raw: string): string[] {
    const cleaned = raw.replace(/\r/g, "").trim();
    if (!cleaned) return [""];
    const blocks = cleaned
      .split(/\n{2,}/)
      .map((b) => b.replace(/\n+/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const chunks: string[] = [];
    let acc = "";
    for (const block of blocks) {
      if (acc && `${acc} ${block}`.length > 340) {
        chunks.push(acc);
        acc = block;
      } else {
        acc = acc ? `${acc} ${block}` : block;
      }
    }
    if (acc) chunks.push(acc);
    // Keep any unusually long single paragraph comfortable for 1280x720 without scrolling.
    const out: string[] = [];
    for (const chunk of chunks) {
      if (chunk.length <= 420) {
        out.push(chunk);
        continue;
      }
      const sentences = chunk.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [chunk];
      let cur = "";
      for (const s of sentences) {
        const next = cur ? `${cur} ${s.trim()}` : s.trim();
        if (cur && next.length > 360) {
          out.push(cur);
          cur = s.trim();
        } else {
          cur = next;
        }
      }
      if (cur) out.push(cur);
    }
    return out.length > 0 ? out : [cleaned];
  }

  function toneFor(speaker: CharacterId, ref: string, month: number): DialogueBeat["tone"] {
    if (ref === "legacy/05-01" || ref === "debrief/181" || ref === "debrief/184") return "crimson";
    if (ref === "debrief/182" || ref === "debrief/180" || ref === "debrief/105" || ref === "operations/76") {
      return "medusa";
    }
    if (speaker === "morris") return "crimson";
    if (speaker === "sabik") return month >= 11 ? "medusa" : "steel";
    if (speaker === "narrator") return month >= 9 ? "medusa" : "steel";
    return "amber";
  }

  const ritualCta = $derived.by<{ label: string; kind: "box" | "ritual"; box?: BoxId; ritual?: StorySetpieceRitual } | null>(() => {
    const ref = currentReading?.ref ?? "";
    if (ref === "legacy/05-01" && onopenritual) {
      return { label: "Destroy Coop's Budget", kind: "ritual", ritual: "morris-tear" };
    }
    if ((ref === "legacy/09-01" || ref === "box/0003") && onopenbox) {
      return { label: "Pry Open Box 0003", kind: "box", box: "0003" };
    }
    if (ref === "debrief/105" && onopenritual) {
      return { label: "Press Chronic Infection Sticker", kind: "ritual", ritual: "chronic-sticker" };
    }
    if (ref === "legacy/11-07" && onopenritual) {
      return { label: "Destroy Box 0005 Unopened", kind: "ritual", ritual: "destroy-box-0005" };
    }
    if (ref === "legacy/sealed-11-01" && onopenritual) {
      return { label: "Destroy CIA Legacy Deck", kind: "ritual", ritual: "destroy-cia-deck" };
    }
    return null;
  });

  const storyStillUrl = $derived.by<string | null>(() => {
    const ref = currentReading?.ref;
    if (!ref) return null;
    if (ref === "legacy/05-01") return CARD_ART_MANIFEST.story["05-01-langley-raid"] ?? null;
    if (ref === "legacy/09-01" || ref === "box/0003") return CARD_ART_MANIFEST.story["09-01-pearl-false-bottom"] ?? null;
    if (ref === "legacy/11-01" || ref === "operations/76") return CARD_ART_MANIFEST.story["11-01-sabik-note"] ?? null;
    if (ref === "legacy/12-08" || ref === "legacy/sealed-12-08") return CARD_ART_MANIFEST.story["12-08-annual-review"] ?? null;
    return null;
  });

  const liveBeats = $derived.by<DialogueBeat[]>(() => {
    if (!currentReading) return [];
    const meta = getStoryBeat(currentReading.ref, currentReading.month);
    const monthName = pack.monthNames[currentReading.month] ?? `Month ${currentReading.month}`;
    const monthBadge = currentReading.month === 0 ? "PROLOGUE · 1962" : `${monthName.toUpperCase()} · 1962`;

    const boxMatch = /^box\/(000[1-8])$/.exec(currentReading.ref);
    const boxId = boxMatch ? (boxMatch[1] as BoxId) : null;

    if (meta.dialogue && meta.dialogue.length > 0) {
      const list: DialogueBeat[] = [];
      for (let i = 0; i < meta.dialogue.length; i++) {
        const line = meta.dialogue[i]!;
        const actor = CAST_ROSTER.find((c) => c.id === line.speaker) ?? CAST_ROSTER[3]!;
        const partnerLine = meta.dialogue.find((d) => d.speaker !== line.speaker && d.speaker !== "narrator");
        const partner = partnerLine ? CAST_ROSTER.find((c) => c.id === partnerLine.speaker) : null;
        const segments = splitPassage(line.text);
        for (let s = 0; s < segments.length; s++) {
          list.push({
            id: `${currentReading.id}-${i}-${s}`,
            voiceBeatId: `${currentReading.ref}:${i}`,
            voiceUrl: s === 0 ? (line.voiceUrl ?? meta.voiceUrl) : undefined,
            speaker: actor.id,
            speakerName: actor.name,
            speakerRole: actor.callsign,
            side: actor.side,
            bustUrl: actor.id === "narrator" ? null : characterBustFor(actor, line.pose ?? meta.pose),
            partnerBustUrl: partner && actor.id !== "narrator" ? characterBustFor(partner, partnerLine?.pose) : null,
            partnerSide: partner ? (actor.side === "left" ? "right" : "left") : undefined,
            partnerName: partner?.name,
            month: monthBadge,
            title: currentReading.title,
            line: segments[s]!,
            tone: toneFor(actor.id, currentReading.ref, currentReading.month),
            actionLabel: boxId && onopenbox ? `Inspect Box ${boxId}` : undefined,
            onaction: boxId && onopenbox ? () => onopenbox(boxId) : undefined,
          });
        }
      }
      return list;
    }

    const actor = CAST_ROSTER.find((c) => c.id === meta.speaker) ?? CAST_ROSTER[3]!;
    const segments = splitPassage(currentReading.text || currentReading.title);
    return segments.map((seg, s) => ({
      id: `${currentReading.id}-0-${s}`,
      voiceBeatId: `${currentReading.ref}:0`,
      voiceUrl: s === 0 ? meta.voiceUrl : undefined,
      speaker: actor.id,
      speakerName: actor.name,
      speakerRole: actor.callsign,
      side: actor.side,
      bustUrl: actor.id === "narrator" ? null : characterBustFor(actor, meta.pose),
      month: monthBadge,
      title: currentReading.title,
      line: seg,
      tone: toneFor(actor.id, currentReading.ref, currentReading.month),
      actionLabel: boxId && onopenbox ? `Inspect Box ${boxId}` : undefined,
      onaction: boxId && onopenbox ? () => onopenbox(boxId) : undefined,
    }));
  });

  const activeMeta = $derived(currentReading ? getStoryBeat(currentReading.ref, currentReading.month) : null);

  let lastReadingId = -1;
  $effect(() => {
    const r = currentReading;
    if (!r) return;
    if (r.id === lastReadingId) return;
    lastReadingId = r.id;
    untrack(() => {
      beatIdx = 0;
      steppedAside = false;
      if (stage.poses.overlay) stage.poses.overlay.aside = 0;
      const chillRef =
        r.ref === "debrief/123" ||
        r.ref === "debrief/180" ||
        r.ref === "debrief/181" ||
        r.ref === "debrief/182" ||
        r.ref === "debrief/184";
      soundscape.updateSnapshot({ confrontationDrop: chillRef });
      if (r.ref === "legacy/00-05") {
        soundscape.playFoley("folder-tuck");
      } else if (r.kind === "box") {
        soundscape.playFoley("box-lid");
      } else if (r.kind === "door") {
        soundscape.playFoley("door-peel");
      } else if (r.ref === "legacy/05-01") {
        soundscape.playFoley("stamp-thump");
      } else {
        soundscape.playFoley("paper-slide");
      }
    });
  });

  // Clamp readingIdx when parent trims readings list.
  $effect(() => {
    if (readingIdx >= readings.length && readings.length > 0) {
      readingIdx = 0;
    }
  });

  function toggleAside() {
    steppedAside = !steppedAside;
    soundscape.playFoley("paper-slide");
    stage.play({
      name: steppedAside ? "Step briefing aside to inspect board" : "Return briefing to center",
      steps: [{ move: "overlay", to: { aside: steppedAside ? 1 : 0 }, ms: 260, ease: "glide" }],
    });
  }

  function advanceReading() {
    if (!currentReading) return;
    if (readingIdx + 1 < readings.length) {
      readingIdx += 1;
      beatIdx = 0;
    } else {
      soundscape.updateSnapshot({ confrontationDrop: false });
      onack(readings[readings.length - 1]!.id);
    }
  }

  function skipAllReadings() {
    if (readings.length === 0) return;
    soundscape.updateSnapshot({ confrontationDrop: false });
    onack(readings[readings.length - 1]!.id);
  }
</script>

{#if currentReading && liveBeats.length > 0}
  <div
    class="reading-backdrop"
    class:aside={steppedAside}
    role="dialog"
    aria-modal={!steppedAside}
    aria-label={`Campaign briefing: ${currentReading.title}`}
    {@attach feedback("LiveReadingOverlay", () => ({
      ref: currentReading.ref,
      title: currentReading.title,
      queueIndex: readingIdx + 1,
      queueLength: readings.length,
      steppedAside,
    }))}
  >
    {#if steppedAside}
      <button
        type="button"
        class="return-pill"
        data-testid="story-return"
        onclick={toggleAside}
      >
        Return to Briefing ({readingIdx + 1}/{readings.length})
      </button>
    {/if}

    <div
      class="reading-stage-shell"
      style:transform={`translateY(${pose.aside * 112}%)`}
      style:opacity={Math.max(0, 1 - pose.aside * 1.1)}
      style:pointer-events={steppedAside ? "none" : "auto"}
    >
      {#if storyStillUrl}
        <figure class="story-still" aria-label={currentReading.title}>
          <img src={storyStillUrl} alt={currentReading.title} draggable="false" />
        </figure>
      {/if}

      {#if ritualCta}
        <div class="setpiece-action-bar">
          <button
            type="button"
            class="setpiece-btn"
            data-testid={`story-ritual-${ritualCta.ritual ?? ritualCta.box}`}
            onclick={() => {
              if (readingIdx > 0) {
                const prev = readings[readingIdx - 1];
                if (prev) onack(prev.id);
              }
              if (ritualCta.kind === "box" && ritualCta.box) {
                onopenbox?.(ritualCta.box);
              } else if (ritualCta.ritual) {
                onopenritual?.(ritualCta.ritual);
              }
            }}
          >
            {ritualCta.label}
          </button>
        </div>
      {/if}

      <DialogueTheater
        {palette}
        beats={liveBeats}
        bind:beatIndex={beatIdx}
        autoPlay
        stepAsideLabel="Inspect Board"
        onstepaside={toggleAside}
        continueLabel={readingIdx + 1 < readings.length ? "Next Dispatch" : "Proceed"}
        oncontinue={advanceReading}
        skipAllLabel={readings.length > 1 ? "Skip Briefing" : undefined}
        onskipall={readings.length > 1 ? skipAllReadings : undefined}
      />
    </div>
  </div>
{/if}

<style>
  .reading-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-cover);
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    background: color-mix(in srgb, var(--surface-desk) 56%, transparent);
    transition: background var(--duration-fast) var(--ease-mechanical);
  }

  .reading-backdrop.aside {
    background: transparent;
    pointer-events: none;
  }

  .reading-stage-shell {
    position: relative;
    width: 100%;
    padding: 0 var(--space-4) var(--space-2-5);
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }

  .story-still {
    position: absolute;
    top: 2.6rem;
    left: 50%;
    transform: translateX(-50%) rotate(-0.6deg);
    z-index: 1;
    width: clamp(16rem, 32vw, 25rem);
    aspect-ratio: 16 / 9;
    margin: 0;
    padding: var(--space-1);
    background: var(--surface-map-margin);
    box-shadow: var(--shadow-document);
    pointer-events: none;
  }

  .story-still img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .setpiece-action-bar {
    position: absolute;
    top: 1.1rem;
    right: 1.25rem;
    z-index: var(--z-menu);
  }

  .setpiece-btn {
    padding: var(--space-2) var(--space-4);
    border: 1.5px solid var(--signal-attention);
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-button);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow: var(--shadow-lifted);
    cursor: pointer;
  }

  .setpiece-btn:hover {
    background: var(--signal-espionage);
  }

  .return-pill {
    position: fixed;
    bottom: 1.1rem;
    left: 50%;
    transform: translateX(-50%);
    pointer-events: auto;
    padding: var(--space-2) var(--space-4);
    border: 1.5px solid var(--ink-passport-foil);
    background: var(--surface-desk);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: var(--font-size-sm);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    box-shadow: var(--shadow-document);
    cursor: pointer;
  }

  .return-pill:hover {
    background: var(--surface-desk-elevated);
  }
</style>
