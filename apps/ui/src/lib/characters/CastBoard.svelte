<script lang="ts">
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onDestroy, onMount } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster, disguiseLabel } from "#lib/agents/identity.svelte.ts";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import DeskSurface from "#lib/surfaces/DeskSurface.svelte";
  import { paintNagraPlate } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import { CAST_ROSTER, type CharacterId } from "./cast.ts";
  import { voiceManifest } from "./voices.generated.ts";

  type Props = {
    palette: Palette;
    selectedId?: CharacterId;
    sabikUnmasked?: boolean;
  };
  let { palette, selectedId = $bindable("coop"), sabikUnmasked = false }: Props = $props();

  const character = $derived(CAST_ROSTER.find((c) => c.id === selectedId) ?? CAST_ROSTER[0]!);
  let beatIndex = $state(0);

  $effect(() => {
    void selectedId;
    stopAudition();
    beatIndex = selectedId === "sabik" && sabikUnmasked ? 1 : 0;
  });

  const activeBeat = $derived(character.beats[beatIndex] ?? character.beats[0]!);
  const sabikRevealed = $derived(character.id === "sabik" && (sabikUnmasked || Boolean(activeBeat.unmasked)));

  // Anti-drawl cadence auditioner: runs Web Speech API when available, keeping the visual VU/reel timer alive even if speechSynthesis errors in headless/muted browsers.
  let speaking = $state(false);
  let elapsedSec = $state(0);
  let estDuration = $state(5);
  let windowActive = $state(true);
  let timerId: ReturnType<typeof setInterval> | null = null;

  function syncWindowActive(forceInactive = false) {
    if (typeof document === "undefined") return;
    const active = !forceInactive && !document.hidden && document.hasFocus();
    windowActive = active;
    if (!active && speaking) {
      stopAudition();
    }
  }

  onMount(() => {
    syncWindowActive();
    const onFocus = () => syncWindowActive(false);
    const onBlur = () => syncWindowActive(true);
    const onVisibility = () => syncWindowActive(document.hidden);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  });

  function stopAudition() {
    soundscape.stopVoice();
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    speaking = false;
  }

  function playAudition() {
    stopAudition();
    speaking = true;
    elapsedSec = 0;
    const estWords = activeBeat.line.split(/\s+/).length;
    estDuration = Math.max(4.0, Math.round((estWords / (2.5 * character.speechRate)) * 10) / 10);

    timerId = setInterval(() => {
      if (typeof document !== "undefined" && (document.hidden || !document.hasFocus())) {
        stopAudition();
        return;
      }
      elapsedSec = Math.round((elapsedSec + 0.1) * 10) / 10;
      if (elapsedSec >= estDuration + 2.5 && soundscape.auditioningBeatId !== activeBeat.id) {
        stopAudition();
      }
    }, 100);

    soundscape.playBeatVoice(character.id, activeBeat.id, () => {
      stopAudition();
    });
  }

  const activeVoiceReady = $derived(Boolean(voiceManifest[activeBeat.id]));

  onDestroy(stopAudition);

  function vuBarHeight(barIndex: number): number {
    if (!speaking || !windowActive) return 24;
    if (typeof window !== "undefined" && prefersReducedMotion()) return 54;
    return 24 + Math.round(Math.abs(Math.sin(elapsedSec * (4.6 + barIndex * 1.15) + barIndex * 0.9)) * 72);
  }

  // Canvas-painted Nagra III tape plate for the unseen Station/Debrief Narrator (frozen under prefers-reduced-motion)
  const nagraAnimated = $derived(
    speaking && windowActive && !(typeof window !== "undefined" && prefersReducedMotion()),
  );
  const nagraUrl = $derived(
    paintNagraPlate(
      palette,
      nagraAnimated ? elapsedSec * 1.6 : 0.35,
      nagraAnimated ? 0.42 + Math.abs(Math.sin(elapsedSec * 5.2)) * 0.48 : speaking ? 0.52 : 0.08,
    ).toDataURL("image/png"),
  );

  const SEATS = ["black", "green", "pink", "white"] as const;
</script>

<DeskSurface {palette}>
  <div
    class="cast-stage"
    {@attach feedback("CastBoard", () => ({ selectedId, beat: activeBeat.id, speaking, sabikRevealed }))}
  >
    <!-- Featured Character Artifact — genuinely distinct 1962 physical stationery per speaker -->
    <div class="featured-wrap">
      {#if character.stationery === "coop-memo"}
        <PaperSheet {palette} stock="manila" tilt={-0.55} coffeeRing seed={29}>
          <article class="artifact coop-memo">
            <figure class="coop-photo">
              <svg class="wire-clip" viewBox="0 0 28 54" aria-hidden="true">
                <path
                  d="M19 11 V38 A7 7 0 0 1 5 38 V14 A5 5 0 0 1 15 14 V35 A3 3 0 0 1 9 35 V18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                />
              </svg>
              <img src={character.portraitUrl} alt={`1962 portrait of ${character.name}`} />
              <figcaption>{character.callsign}</figcaption>
            </figure>

            <div class="artifact-body">
              <header class="coop-head">
                <div class="doc-meta">
                  <span class="doc-code">MISSION BRIEFING · {activeBeat.month} · {activeBeat.title.toUpperCase()}</span>
                  <InspectSlip {palette} stock="manila" stamp="CAST FILE" headline={character.name} align="right">
                    <div class="cast-slip">
                      <p><strong>Silhouette:</strong> {character.silhouette}</p>
                      <p><strong>Voice ({character.speechRate.toFixed(2)}×):</strong> {character.vocalRegister} — {character.deliveryPace}</p>
                      <p><strong>Surface:</strong> {character.traits[0]}</p>
                      <p><strong>Depth:</strong> {character.traits[1]}</p>
                    </div>
                  {#snippet trigger()}
                      <span class="dossier-chip">Voice &amp; Cast File</span>
                  {/snippet}
                  </InspectSlip>
                </div>
                <h2>{character.name}</h2>
              </header>

              <div class="beat-row" role="group" aria-label="Cooper story beats">
                {#each character.beats as beat, idx (beat.id)}
                  <button
                    type="button"
                    class="stamp-tab"
                    aria-pressed={beatIndex === idx}
                    onclick={() => {
                      stopAudition();
                      beatIndex = idx;
                    }}
                  >
                    {beat.month}: {beat.title}
                  </button>
                {/each}
              </div>

              <blockquote class="coop-quote">“{activeBeat.line}”</blockquote>

              <div class="tape-trigger-row">
                <button
                  type="button"
                  class="tape-btn"
                  aria-pressed={speaking}
                  onclick={() => (speaking ? stopAudition() : playAudition())}
                >
                  {speaking ? `Stop Tape (${elapsedSec.toFixed(1)}s)` : "Play Briefing Tape"}
                </button>
                {#if speaking}
                  <span class="vu-strip" aria-label="Playing audio cadence">
                    {#each [0, 1, 2, 3, 4] as barIdx (barIdx)}
                      <span style:height={`${vuBarHeight(barIdx)}%`}></span>
                    {/each}
                  </span>
                {:else if activeVoiceReady}
                  <span class="voice-tag">VOICE TAPE READY · {character.voiceBrief.label}</span>
                {/if}
              </div>
            </div>
          </article>
        </PaperSheet>
      {:else if character.stationery === "morris-update"}
        <PaperSheet {palette} stock="manila-deep" tilt={0} seed={53}>
          <article class="artifact morris-update">
            <div class="crimson-rule" aria-hidden="true"></div>
            <div class="morris-body">
              <header class="morris-head">
                <div class="doc-meta">
                  <span class="update-stamp">UPDATE · {activeBeat.month}</span>
                  <InspectSlip {palette} stock="manila" stamp="CAST FILE" headline={character.name} align="right">
                    <div class="cast-slip">
                      <p><strong>Silhouette:</strong> {character.silhouette}</p>
                      <p><strong>Voice ({character.speechRate.toFixed(2)}×):</strong> {character.vocalRegister} — {character.deliveryPace}</p>
                      <p><strong>Surface:</strong> {character.traits[0]}</p>
                      <p><strong>Depth:</strong> {character.traits[1]}</p>
                    </div>
                  {#snippet trigger()}
                      <span class="dossier-chip">Voice &amp; Cast File</span>
                  {/snippet}
                  </InspectSlip>
                </div>
                <h2>{character.name}</h2>
              </header>

              <div class="beat-row" role="group" aria-label="Morris directives">
                {#each character.beats as beat, idx (beat.id)}
                  <button
                    type="button"
                    class="stamp-tab morris-tab"
                    aria-pressed={beatIndex === idx}
                    onclick={() => {
                      stopAudition();
                      beatIndex = idx;
                    }}
                  >
                    {beat.month}: {beat.title}
                  </button>
                {/each}
              </div>

              <blockquote class="morris-quote">“{activeBeat.line}”</blockquote>

              <div class="tape-trigger-row">
                <button
                  type="button"
                  class="tape-btn morris-btn"
                  aria-pressed={speaking}
                  onclick={() => (speaking ? stopAudition() : playAudition())}
                >
                  {speaking ? `Stop Tape (${elapsedSec.toFixed(1)}s)` : "Play Directive Tape"}
                </button>
                {#if speaking}
                  <span class="vu-strip" aria-label="Playing audio cadence">
                    {#each [0, 1, 2, 3, 4] as barIdx (barIdx)}
                      <span style:height={`${vuBarHeight(barIdx)}%`}></span>
                    {/each}
                  </span>
                {:else if activeVoiceReady}
                  <span class="voice-tag">VOICE TAPE READY · {character.voiceBrief.label}</span>
                {/if}
              </div>
            </div>

            <figure class="morris-photo">
              <img src={character.portraitUrl} alt={`1962 portrait of ${character.name}`} />
              <figcaption>{character.callsign}</figcaption>
            </figure>
          </article>
        </PaperSheet>
      {:else if character.stationery === "sabik-note"}
        <div class="sabik-desk-layout" class:unmasked={sabikRevealed}>
          {#if sabikRevealed}
            <figure class="sabik-unmasked-frame">
              <img src={character.unmaskedPortraitUrl} alt="Agent Charles Sabik unmasked — November COdA reveal" />
              <figcaption>OPS 76 · SUBJECT ALPHA</figcaption>
            </figure>
          {:else}
            <InspectSlip {palette} stock="manila" stamp="UNSEEN EARLY" headline="Ghost in the Margin">
              <div class="cast-slip">
                <p>Through July, Sabik never appears on CIA stationery — only folded dead-drop slips left on bare wood.</p>
                <p><strong>Silhouette:</strong> {character.silhouette}</p>
              </div>
            {#snippet trigger()}
                <figure class="sabik-shadow-peek">
                  <img src={character.portraitUrl} alt="Obscured reconnaissance silhouette of Agent Sabik" />
                  <figcaption>RECON · UNVERIFIED</figcaption>
                </figure>
            {/snippet}
            </InspectSlip>
          {/if}

          <PaperSheet {palette} stock="margin" crease tilt={-1.15} seed={97}>
            <article class="artifact sabik-slip">
              <div class="doc-meta">
                <span class="sabik-mark">{activeBeat.month} · {activeBeat.code}</span>
                <InspectSlip {palette} stock="manila" stamp="CAST FILE" headline={character.name} align="right">
                  <div class="cast-slip">
                    <p><strong>Voice ({character.speechRate.toFixed(2)}×):</strong> {character.vocalRegister} — {character.deliveryPace}</p>
                    <p><strong>Surface:</strong> {character.traits[0]}</p>
                    <p><strong>Depth:</strong> {character.traits[1]}</p>
                  </div>
                {#snippet trigger()}
                    <span class="dossier-chip">Voice &amp; Cast File</span>
                {/snippet}
                </InspectSlip>
              </div>

              <div class="beat-row" role="group" aria-label="Sabik dead-drop moments">
                {#each character.beats as beat, idx (beat.id)}
                  <button
                    type="button"
                    class="stamp-tab"
                    aria-pressed={beatIndex === idx}
                    onclick={() => {
                      stopAudition();
                      beatIndex = idx;
                    }}
                  >
                    {beat.month}: {beat.title}
                  </button>
                {/each}
              </div>

              <blockquote class="sabik-hand">“{activeBeat.line}”</blockquote>
              <span class="sabik-sig">— S.</span>

              <div class="tape-trigger-row">
                <button
                  type="button"
                  class="tape-btn"
                  aria-pressed={speaking}
                  onclick={() => (speaking ? stopAudition() : playAudition())}
                >
                  {speaking ? `Stop Recording (${elapsedSec.toFixed(1)}s)` : "Audition Line"}
                </button>
                {#if speaking}
                  <span class="vu-strip" aria-label="Playing audio cadence">
                    {#each [0, 1, 2, 3, 4] as barIdx (barIdx)}
                      <span style:height={`${vuBarHeight(barIdx)}%`}></span>
                    {/each}
                  </span>
                {:else if activeVoiceReady}
                  <span class="voice-tag">VOICE TAPE READY · {character.voiceBrief.label}</span>
                {/if}
              </div>
            </article>
          </PaperSheet>
        </div>
      {:else}
        <!-- Station / Debrief Narrator: Physical Nagra III field tape deck + open Debrief Book N4245.4 newsprint -->
        <div class="narrator-layout">
          <div class="nagra-unit">
            <img src={nagraUrl} alt="1962 Nagra III field tape recorder faceplate" />
            <button
              type="button"
              class="tape-btn nagra-btn"
              aria-pressed={speaking}
              onclick={() => (speaking ? stopAudition() : playAudition())}
            >
              {speaking ? `Stop Reel (${elapsedSec.toFixed(1)}s)` : "Play Archive Tape"}
            </button>
          </div>

          <PaperSheet {palette} stock="margin" tilt={0.3} seed={131}>
            <article class="artifact debrief-page">
              <div class="doc-meta">
                <span class="doc-code">DEBRIEF BOOK N4245.4 · {activeBeat.month}</span>
                <InspectSlip {palette} stock="manila" stamp="ARCHIVE VOICE" headline={character.name} align="right">
                  <div class="cast-slip">
                    <p><strong>Presence:</strong> {character.silhouette}</p>
                    <p><strong>Voice ({character.speechRate.toFixed(2)}×):</strong> {character.vocalRegister} — {character.deliveryPace}</p>
                    <p><strong>Tone:</strong> {character.traits[0]}</p>
                  </div>
                {#snippet trigger()}
                    <span class="dossier-chip">Voice &amp; Cast File</span>
                {/snippet}
                </InspectSlip>
              </div>
              <div class="entry-head">
                <span class="entry-num">182</span>
                <h2>{activeBeat.title}</h2>
              </div>
              <blockquote class="debrief-copy">“{activeBeat.line}”</blockquote>
            </article>
          </PaperSheet>
        </div>
      {/if}
    </div>

    <!-- Bottom: Compact 4-Seat Live Disguised Operatives Polaroid Strip (fits cleanly inside 1280×720!) -->
    <section class="operatives-rail" aria-label="Four seat field operatives">
      <div class="rail-caption">
        <span>FIELD OPERATIVES · ACTIVE COVER PHOTOGRAPHS</span>
      </div>
      <div class="agent-strip">
        {#each SEATS as seat (seat)}
          {@const id = agentRoster[seat]}
          <InspectSlip {palette} stock="manila" stamp={`${seat.toUpperCase()} SEAT`} headline={`${id.given} ${id.surname}`} placement="top">
            <div class="cast-slip">
              <p><strong>Disguise:</strong> {disguiseLabel(id.disguise)}</p>
              <p><strong>Active Cover:</strong> {id.trade} ({id.affiliation})</p>
              <p><strong>Aliases:</strong> {id.aliases.allied.surname} / {id.aliases.neutral.surname} / {id.aliases.soviet.surname}</p>
            </div>
          {#snippet trigger()}
              <div class="agent-polaroid" style:--seat-bar={`var(--seat-${seat})`}>
                <div class="agent-thumb">
                  <AgentPortrait {palette} {seat} width={96} height={116} />
                </div>
                <div class="agent-details">
                  <div class="agent-foot">
                    <InlineSymbol id={id.affiliation} size="0.88rem" />
                    <strong>{id.surname}</strong>
                  </div>
                  <span class="agent-disguise">{disguiseLabel(id.disguise)}</span>
                  <span class="agent-trade">{id.trade}</span>
                </div>
              </div>
          {/snippet}
          </InspectSlip>
        {/each}
      </div>
    </section>
  </div>
</DeskSurface>

<style>
  .cast-stage {
    display: grid;
    gap: 0.95rem;
    max-width: 66rem;
    margin-inline: auto;
  }

  .featured-wrap {
    width: 100%;
    max-width: 60rem;
    margin-inline: auto;
  }

  .artifact {
    position: relative;
    color: var(--ink-paper);
  }

  .coop-memo {
    display: grid;
    grid-template-columns: 10.6rem minmax(0, 1fr);
    gap: 1.35rem;
    padding: 1.05rem 1.3rem;
    align-items: start;
  }

  .coop-photo {
    position: relative;
    margin: 0;
    padding: 0.35rem;
    background: var(--surface-map-margin);
    border: 1.5px solid var(--ink-paper);
    box-shadow: var(--shadow-slip);
    transform: rotate(-1.8deg);
  }

  .wire-clip {
    position: absolute;
    top: -1rem;
    left: 0.85rem;
    width: 1.55rem;
    height: 2.9rem;
    color: var(--surface-cover-foil);
    filter: drop-shadow(0 2px 2px var(--ink-paper));
    transform: rotate(-11deg);
  }

  .coop-photo img,
  .morris-photo img,
  .sabik-unmasked-frame img,
  .sabik-shadow-peek img {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    object-fit: cover;
  }

  .coop-photo figcaption,
  .morris-photo figcaption,
  .sabik-unmasked-frame figcaption,
  .sabik-shadow-peek figcaption {
    margin-top: 0.34rem;
    font-family: var(--font-typewriter);
    font-size: 0.76rem;
    font-weight: 700;
    text-align: center;
    letter-spacing: 0.05em;
    color: var(--ink-paper-muted);
  }

  .artifact-body,
  .morris-body,
  .debrief-page {
    display: grid;
    gap: 0.62rem;
  }

  .doc-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .doc-code {
    font-family: var(--font-typewriter);
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink-paper-muted);
  }

  .dossier-chip {
    padding: 0.22rem 0.58rem;
    border: 1.5px dashed var(--ink-paper-muted);
    background: color-mix(in srgb, var(--surface-map-margin) 75%, transparent);
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    color: var(--ink-paper);
    cursor: help;
  }

  .cast-slip {
    display: grid;
    gap: 0.36rem;
    font-size: 0.88rem;
    line-height: 1.4;
  }

  .cast-slip p {
    margin: 0;
  }

  h2 {
    margin: 0.05rem 0 0;
    font-family: var(--font-display);
    font-size: 1.72rem;
    font-weight: 800;
    line-height: 1;
    text-transform: uppercase;
    color: var(--ink-paper);
  }

  .beat-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.38rem;
  }

  .stamp-tab {
    padding: 0.26rem 0.62rem;
    border: 1.5px solid var(--border-paper);
    background: var(--surface-map-margin);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
  }

  .stamp-tab[aria-pressed="true"] {
    border-color: var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-map-margin);
  }

  .morris-tab[aria-pressed="true"] {
    border-color: var(--signal-espionage-deep);
    background: var(--signal-espionage-deep);
  }

  .coop-quote,
  .morris-quote,
  .debrief-copy {
    margin: 0;
    padding: 0.78rem 0.96rem;
    border-left: 3.5px solid var(--ink-paper);
    background: color-mix(in srgb, var(--surface-map-margin) 76%, transparent);
    font-family: var(--font-typewriter);
    font-size: 0.98rem;
    line-height: 1.5;
    color: var(--ink-paper);
  }

  .morris-update {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 10.2rem;
    gap: 1.35rem;
    padding: 1.15rem 1.3rem 1rem;
    align-items: start;
  }

  .crimson-rule {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 7px;
    background: var(--signal-espionage-deep);
  }

  .update-stamp {
    padding: 0.1rem 0.45rem;
    background: var(--signal-espionage-deep);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.09em;
  }

  .morris-quote {
    border-left-color: var(--signal-espionage-deep);
  }

  .morris-photo {
    margin: 0;
    padding: 0.3rem;
    background: var(--surface-map-margin);
    border: 2.5px solid var(--signal-espionage-deep);
    box-shadow: var(--shadow-slip);
  }

  /* Agent Charles Sabik: Bare creased folded dead-drop slip (face obscured until November Ops 76) */
  .sabik-desk-layout {
    display: grid;
    grid-template-columns: 8.6rem minmax(0, 1fr);
    gap: 1.35rem;
    align-items: center;
  }

  .sabik-desk-layout.unmasked {
    grid-template-columns: 11rem minmax(0, 1fr);
  }

  .sabik-shadow-peek {
    margin: 0;
    padding: 0.3rem;
    background: var(--surface-desk);
    border: 1.5px solid var(--border-strong);
    box-shadow: var(--shadow-lifted);
    transform: rotate(-3.2deg);
    cursor: help;
  }

  .sabik-shadow-peek img {
    opacity: 0.72;
    filter: contrast(1.15);
  }

  .sabik-shadow-peek figcaption,
  .sabik-unmasked-frame figcaption {
    color: var(--surface-manila);
  }

  .sabik-unmasked-frame {
    margin: 0;
    padding: 0.35rem;
    background: var(--surface-desk);
    border: 2px solid var(--signal-medusa);
    box-shadow: var(--shadow-document);
    transform: rotate(1.1deg);
  }

  .sabik-slip {
    padding: 1rem 1.35rem;
    display: grid;
    gap: 0.5rem;
  }

  .sabik-mark {
    font-family: var(--font-typewriter);
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 0.07em;
    color: var(--signal-classified-deep);
  }

  .sabik-hand {
    margin: 0;
    padding: 0.5rem 0.3rem;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 1rem;
    line-height: 1.54;
    color: var(--ink-paper);
  }

  .sabik-sig {
    justify-self: end;
    font-family: var(--font-typewriter);
    font-style: italic;
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--ink-paper);
  }

  /* Station / Debrief Narrator: Nagra III deck + Debrief Book N4245.4 newsprint */
  .narrator-layout {
    display: grid;
    grid-template-columns: 14.5rem minmax(0, 1fr);
    gap: 1.25rem;
    align-items: center;
  }

  .nagra-unit {
    display: grid;
    gap: 0.45rem;
    justify-items: stretch;
  }

  .nagra-unit img {
    display: block;
    width: 100%;
    height: auto;
    box-shadow: var(--shadow-document);
  }

  .debrief-page {
    padding: 1.05rem 1.3rem;
  }

  .entry-head {
    display: flex;
    align-items: baseline;
    gap: 0.65rem;
    border-bottom: 1.5px solid var(--ink-paper);
    padding-bottom: 0.28rem;
  }

  .entry-num {
    padding: 0.08rem 0.45rem;
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 1.2rem;
    font-weight: 800;
  }

  .tape-trigger-row {
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }

  .tape-btn {
    padding: 0.3rem 0.74rem;
    border: 1.5px solid var(--ink-paper);
    background: var(--ink-paper);
    color: var(--surface-map-margin);
    font-family: var(--font-display);
    font-size: 0.86rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .tape-btn[aria-pressed="true"] {
    background: var(--signal-espionage);
    border-color: var(--signal-espionage-deep);
  }

  .morris-btn {
    background: var(--signal-espionage-deep);
    border-color: var(--signal-espionage-deep);
  }

  .nagra-btn {
    background: var(--surface-reference-card);
    border-color: var(--border-strong);
    color: var(--signal-attention);
  }

  .vu-strip {
    display: inline-flex;
    align-items: flex-end;
    gap: 0.18rem;
    height: 1rem;
  }

  .vu-strip span {
    width: 3px;
    background: var(--signal-espionage);
  }

  .operatives-rail {
    display: grid;
    gap: 0.38rem;
  }

  .rail-caption {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.09em;
    color: var(--surface-manila);
  }

  .agent-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.7rem;
  }

  .agent-strip :global(.inspect-anchor) {
    width: 100%;
  }

  .agent-polaroid {
    width: 100%;
    display: grid;
    grid-template-columns: 3.8rem minmax(0, 1fr);
    align-items: center;
    gap: 0.55rem;
    padding: 0.32rem 0.45rem;
    background: var(--surface-map-margin);
    border: 1.5px solid var(--ink-paper);
    border-left: 5px solid var(--seat-bar);
    color: var(--ink-paper);
    box-shadow: var(--shadow-slip);
    cursor: help;
  }

  .agent-thumb {
    width: 3.8rem;
    border: 1px solid var(--ink-paper);
  }

  .agent-details {
    display: grid;
    gap: 0.1rem;
    min-width: 0;
  }

  .agent-foot {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    font-family: var(--font-display);
    font-size: 0.92rem;
    font-weight: 800;
    letter-spacing: 0.03em;
  }

  .agent-disguise {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    color: var(--signal-espionage-deep);
  }

  .agent-trade {
    font-size: 0.8rem;
    line-height: 1.25;
    color: var(--ink-paper-muted);
  }

  .voice-tag {
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
    color: var(--ink-paper-muted);
  }
</style>
