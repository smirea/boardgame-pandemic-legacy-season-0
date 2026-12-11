<script lang="ts">
  import {
    type Wardrobe,
    AFFILIATIONS,
    PASSPORT_COLORS,
    applyFitting,
    createWardrobe,
    defaultAliasEntries,
    markSeen,
    pack,
    type Affiliation,
    type Decision,
    type OccupationId,
    type PassportColor,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import FittingRoom from "./FittingRoom.svelte";
  import OccupationSlip from "./OccupationSlip.svelte";
  import PassportIdentityPage from "./PassportIdentityPage.svelte";
  import { getCoverTrack } from "./passportData.ts";
  import Foil from "./Foil.svelte";

  export type ForgeMilestone = "january-allied" | "april-neutral" | "august-soviet";
  type Signing = Extract<Decision, { t: "create-aliases" }>;
  type LiveForgeProps = {
    session: SessionView;
    decision: Signing;
    seats: readonly PassportColor[];
    onstepaside: () => void;
  };
  let {
    palette,
    live,
    milestone = "january-allied",
    coordination = "four-seat",
    workbench,
  }: {
    palette: Palette;
    live?: LiveForgeProps;
    milestone?: ForgeMilestone;
    coordination?: "solo" | "four-seat";
    workbench?: Wardrobe;
  } = $props();
  const sample = $state(createWardrobe());
  let sampleAff = $state<Affiliation>("allied");
  const affiliation = $derived(
    live?.decision.affiliation ?? (workbench ? sampleAff : (milestone.split("-")[1] as Affiliation)),
  );
  const session = $derived(live?.session);
  const view = $derived(session?.view);
  const seats = $derived(
    live?.seats ?? (coordination === "solo" ? (["green", "black"] as const) : PASSPORT_COLORS),
  );
  const wardrobe = $derived(view?.campaign.wardrobe ?? workbench ?? sample);
  const sampleSignatures = $state<Record<Affiliation, NonNullable<Signing["signed"]>>>({
    allied: {},
    neutral: {},
    soviet: {},
  });
  const signed = $derived(live ? (live.decision.signed ?? {}) : sampleSignatures[affiliation]);
  const drafts = $state<Record<string, { name: string; occupation?: OccupationId }>>({});
  let focus = $state<PassportColor>();
  const mine = $derived(view?.campaign.seating.find((s) => s.seat === view?.viewerSeat)?.passport);
  const seat = $derived(focus && seats.some((s) => s === focus) ? focus : (mine ?? seats[0]!));
  const player = $derived(view?.table.seats.find((s) => s.seat === seatForPassport(view, seat))?.player);
  const canEdit = $derived(!signed[seat] && (!live || (!!player && session?.localPlayers.includes(player))));
  const key = $derived(seat + "-" + affiliation);
  const preset = $derived(defaultAliasEntries(affiliation, signed)[seat]);
  const name = $derived(signed[seat]?.name ?? drafts[key]?.name ?? preset.name);
  const occupations = $derived(pack.occupations.filter((o) => o.affiliation === affiliation));
  const taken = $derived(Object.values(signed).map((s) => s.occupation));
  const occupation = $derived(signed[seat]?.occupation ?? drafts[key]?.occupation ?? preset.occupation);
  const viewer = $derived(session?.mode === "solo" ? session.localPlayers[0]! : (session?.player ?? "bench"));
  const scratches = $state<Record<string, number>>({});
  const track = $derived(getCoverTrack(seat, affiliation));

  function sign() {
    if (!canEdit) return;
    // The final signature closes the decision synchronously.
    const next = seats.find((s) => s !== seat && !signed[s]);
    if (live && player) {
      const solo = live.session.mode === "solo";
      const reason = live.session.send({
        type: "SIGN_PASSPORT",
        player,
        color: seat,
        affiliation,
        name,
        occupation,
      });
      if (reason) return;
      soundscape.playFoley("stamp-thump");
      if (!solo) return;
    } else if (!live) {
      sampleSignatures[affiliation][seat] = { name, occupation };
      wardrobe.operatives[seat].fixed = true;
    }
    if (next) focus = next;
  }
</script>

<main
  class:live={!!live}
  class:workbench={!!workbench}
  {@attach feedback("PassportForge", () => ({ seat, affiliation }))}
>
  {#key key}
    <FittingRoom
      {palette}
      {wardrobe}
      {viewer}
      book={{ color: seat, affiliation }}
      forging
      disabled={!canEdit}
      onfit={(f) => {
        if (live && player) live.session.send({ type: "FIT", player, ...f });
        else if (!live) applyFitting(wardrobe, f, "forge");
      }}
      onseen={(items) => {
        if (live) live.session.send({ type: "SEEN_GEAR", items, player: viewer });
        else markSeen(wardrobe, viewer, items);
      }}
    >
      {#snippet header()}
        {#if workbench}
          <a href="/debug" aria-label="Back to workbenches">←</a>
          {#each AFFILIATIONS as aff (aff)}
            <button type="button" aria-pressed={aff === affiliation} onclick={() => (sampleAff = aff)}>
              <InlineSymbol id={aff} />
              {aff}
            </button>
          {/each}
        {:else}
          {#each seats as color (color)}
            {@const owner = view?.table.seats.find((s) => s.seat === seatForPassport(view, color))}
            <button type="button" aria-pressed={seat === color} onclick={() => (focus = color)}>
              <i style:background={`var(--seat-${color})`}></i>
              {owner?.name ?? agentRoster[color].aliases[affiliation].surname}
              {signed[color] ? "✓" : ""}
            </button>
          {/each}
          {#if live}<button type="button" class="aside" onclick={live.onstepaside}>Inspect board</button>{/if}
        {/if}
      {/snippet}
      {#snippet caption()}
        {#if workbench}
          {#each PASSPORT_COLORS as color (color)}
            <button
              type="button"
              class="seat"
              aria-label={`Select ${color} operative`}
              aria-pressed={seat === color}
              onclick={() => (focus = color)}
            >
              <i style:background={`var(--seat-${color})`}></i>
            </button>
          {/each}
        {:else if signed[seat]}
          <strong>Signed · Waiting for the table</strong>
        {:else if canEdit}
          <button
            type="button"
            class="authorize"
            onclick={sign}
            disabled={!name.trim() || taken.includes(occupation)}
          >
            Sign &amp; seal passport
          </button>
        {:else}<strong>Awaiting signature</strong>{/if}
      {/snippet}
      {#snippet content(appearance)}
        <div class="book">
          <div class="left">
            <PassportIdentityPage
              {palette}
              {seat}
              {affiliation}
              {appearance}
              {name}
              authorized={!!signed[seat] || !!workbench}
              editable={canEdit}
              onname={(value) => (drafts[key] = { ...drafts[key], name: value })}
            />
            <Foil
              {palette}
              {affiliation}
              {track}
              scratched={scratches[key] ?? 0}
              onscratch={workbench ? () => (scratches[key] = (scratches[key] ?? 0) + 1) : undefined}
              onreset={workbench ? () => (scratches[key] = 0) : undefined}
            />
          </div>
          <div class="right">
            <OccupationSlip id={occupation} />
            <div class="occupations" aria-label="Occupation">
              {#each occupations as job (job.id)}
                <button
                  type="button"
                  aria-pressed={job.id === occupation}
                  disabled={!canEdit || taken.includes(job.id)}
                  onclick={() => (drafts[key] = { name, occupation: job.id })}
                >
                  {job.name}
                </button>
              {/each}
            </div>
          </div>
        </div>
      {/snippet}
    </FittingRoom>
  {/key}
</main>

<style>
  main {
    width: 100%;
    height: calc(100dvh - 9rem);
    min-height: 0;
  }
  main.live {
    height: min(92dvh, 51rem);
    width: min(96vw, 86rem);
    flex: none;
  }
  main.workbench {
    height: 100dvh;
  }
  .book {
    background: url("./art/book.webp") center/100% 100%;
    height: 100%;
    width: 100%;
    max-width: 83dvh;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-12);
    padding: var(--space-8) var(--space-10);
    filter: drop-shadow(0.2rem 0.4rem 0.4rem var(--surface-coffee));
  }
  .left,
  .right {
    display: grid;
    min-height: 0;
    gap: var(--space-3);
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .occupations {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1);
  }
  button,
  a {
    background: var(--surface-sticker);
    color: var(--ink-paper);
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-button);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    line-height: 1.06;
    box-shadow: var(--shadow-document);
    text-transform: capitalize;
    justify-content: center;
    border-radius: 0.15rem;
  }
  i {
    width: 1rem;
    aspect-ratio: 1;
    border: 1px solid var(--border-paper);
    border-radius: 50%;
  }
  button:enabled {
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.55;
  }
  .occupations button {
    padding: var(--space-1);
    font-size: var(--font-size-label);
  }
  .authorize {
    padding: var(--space-2) var(--space-5);
    background: var(--ink-stamp-soviet);
    color: var(--surface-sticker);
    font-size: var(--font-size-card-title);
  }
  button:hover:enabled,
  button[aria-pressed="true"] {
    background: var(--surface-passport-allied);
    color: var(--surface-sticker);
  }
  .aside {
    margin-left: auto;
  }
</style>
