<script lang="ts">
  import { pack, type AnimationCue, type PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { onMount } from "svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { incidentReport, pearlToken, surname } from "./decision.ts";

  let { view, session, palette }: { view: PlayerView; session: SessionView; palette: Palette } = $props();
  let batch = $state.raw<readonly AnimationCue[]>([]);
  let origin = $state.raw<PlayerView>();
  const incidents = $derived(batch.filter((c) => c.cue === "incident"));
  const outbreaks = $derived(batch.filter((c) => c.cue === "outbreak"));
  const cover = $derived(batch.filter((c) => c.cue === "cover-scratch"));
  const burned = $derived(batch.filter((c) => c.cue === "alias-burned"));
  const tokens = $derived(batch.flatMap((c) => c.cue === "security-token-revealed" && c.site === "pearl" ? [c.tokenId] : []));

  onMount(() => {
    let expiry: ReturnType<typeof setTimeout>;
    const off = session.onTransition((cues, next) => {
      clearTimeout(expiry);
      origin = next;
      batch = cues;
      expiry = setTimeout(() => (batch = []), 5500);
    });
    return () => {
      clearTimeout(expiry);
      off();
    };
  });

  function result(value: string) {
    switch (value) {
      case "empty": return "Lost cover";
      case "temp-discard-choice":
      case "temp-discard":
      case "discard": return "Lost cover · Discard";
      case "temp-no-cards": return "Lost cover · No card to discard";
      case "liability": return "Lost cover · Liability";
      default: return value.startsWith("mitigated") ? "Cover protected" : value;
    }
  }
</script>

{#if origin === view && view.phase.startsWith("playing.") && !view.game?.pendingTop && (incidents.length || outbreaks.length || cover.length || burned.length || tokens.length)}
  {#key batch}
    <aside role="status" {@attach feedback("CrisisAftermath", () => ({ incidents: incidents.length, outbreaks: outbreaks.length }))}>
      <PaperSheet {palette} stock="margin" tilt={-1} seed={791}>
        <div class="dispatch">
          {#each tokens as id (id)}
            {@const passage = pearlToken(view, id)}
            <p><b>PEARL · {passage.rooms}</b> — {passage.face}</p>
          {/each}
          {#if incidents.length}
            <strong><InlineSymbol id="incident" /> Incident · {incidents.map((c) => pack.cityById[c.city].name).join(" → ")}</strong>
            {#each incidents as incident (incident.bottomCard)}
              {@const report = incidentReport(view, incident)}
              <p><b>{pack.cityById[report.card.city].name} · {incident.title}</b> — {report.detail}</p>
            {/each}
          {/if}
          {#if outbreaks.length}
            <strong><InlineSymbol id="outbreak" /> Outbreak · {outbreaks.map((c) => pack.cityById[c.city].name).join(" → ")}</strong>
          {/if}
          {#each burned as item (item.seat)}
            <strong>{view.campaign.passports[item.passport].aliases[item.alias].name} · Alias burned</strong>
            <p>Hand discarded. Back to Washington.</p>
          {/each}
          {#each cover as item}
            {#if item.result !== "burned"}
              <p><b>{surname(view, item.seat)}</b> · {item.source} · {result(item.result)}</p>
            {/if}
          {/each}
        </div>
      </PaperSheet>
    </aside>
  {/key}
{/if}

<style>
  aside {
    position: fixed;
    top: 12%;
    left: 50%;
    translate: -50%;
    width: min(35rem,45vw);
    z-index: var(--z-dock);
    pointer-events: none;
    animation: land var(--duration-standard) var(--ease-mechanical);
  }
  .dispatch {
    border-left: 0.5rem solid var(--surface-vermilion);
    padding: var(--space-2) var(--space-4);
    font-size: var(--font-size-body);
    line-height: 1.25;
  }
  strong {
    font-family: var(--font-display);
    font-size: var(--font-size-sheet-title);
    text-transform: uppercase;
    font-weight: 800;
    color: var(--signal-espionage-deep);
  }
  @keyframes land { from { translate: -45% -1rem; opacity: 0; rotate: 3deg; } }
  @media (prefers-reduced-motion: reduce) {
    aside { animation: none; }
  }
</style>
