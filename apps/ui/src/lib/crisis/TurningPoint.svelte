<script lang="ts">
  import type { PassportColor, SeatId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import RitualBench from "#lib/rituals/RitualBench.svelte";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import TableConsensusGate from "#lib/surfaces/TableConsensusGate.svelte";
  import { choices, type CrisisProps } from "./decision.ts";
  import Inspect from "./Inspect.svelte";

  let { view, session, palette, decision, stepAside, visibleSeats }:
    CrisisProps<"sabik-offer" | "december-choice" | "door14-briefcase"> & {
      visibleSeats: readonly PassportColor[];
    } = $props();

  const solo = $derived(session.mode === "solo");
  const mine = $derived(view.viewerSeat ? passportForSeat(view, view.viewerSeat) : null);
  const seats = $derived(new Map(view.table.seats.map((s) => [passportForSeat(view, s.seat), s.seat])));
  const votes = $derived(session.consensusVotes[decision.t] ?? {});
  const witness = $derived.by(() => {
    const signed = { black: false, green: false, pink: false, white: false };
    for (const [passport, seat] of seats) signed[passport] = votes[seat] === "yes";
    return signed;
  });
  const ballots = $derived.by(() => {
    const group: Partial<Record<PassportColor, "A" | "B">> = {};
    for (const [passport, seat] of seats) {
      const vote = votes[seat];
      if (vote === "A" || vote === "B") group[passport] = vote;
    }
    return group;
  });

  function vote(color: PassportColor, value: "A" | "B" | "yes" | null) {
    const seat: SeatId | undefined = seats.get(color);
    if (seat && color === mine) session.castConsensusVote(decision.t, seat, value);
  }

  const offer = $derived(decision.t === "sabik-offer");
  const cia = $derived(decision.t === "december-choice" && decision.variant === "cia-sabik");
  const a = $derived(offer ? { tag: "LANGLEY", label: "Stay with Langley" }
    : cia ? { tag: "STOP", label: "Forcefully stop Sabik" }
    : { tag: "ALLOW", label: "Let Sabik proceed" });
  const b = $derived(offer ? { tag: "SABIK", label: "Join Sabik" }
    : cia ? { tag: "TALK", label: "Talk Sabik down" }
    : { tag: "STOP", label: "Forcefully stop Sabik" });

  function commit(choice: "decline" | "accept" | "a" | "b" | "ignore" | "open" | "blow-up") {
    const selected = choices(view, decision.t).find((option) => option.answer.choice === choice);
    if (!selected) throw new Error(`Unavailable ${decision.t} choice: ${choice}`);
    session.send(selected.command);
  }

  function decide(side: "A" | "B") {
    commit(offer ? side === "A" ? "decline" : "accept" : side === "A" ? "a" : "b");
  }
</script>

{#if decision.t === "door14-briefcase"}
  <RitualBench {palette} ritual="nz-briefcase" syncedWitness={!solo}
    live={{
      seats: visibleSeats, allowedSeat: mine, syncedVotes: solo ? undefined : witness,
      onToggleVote: solo ? undefined : (color, next) => vote(color, next ? "yes" : null),
      onstepaside: stepAside,
      oncommit: (outcome) => commit(outcome === "blow-up" ? "blow-up" : "open"),
      onignore: () => commit("ignore"),
    }} />
{:else}
  <section class="standoff" class:offer class:solo aria-label={offer ? "Sabik’s offer" : "December final confrontation"}
    {@attach feedback(offer ? "NovemberSchismStage" : "DecemberStandoffStage", () => ({ mode: session.mode }))}>
    <div class="beam"></div>
    <img class="sabik" src={offer ? "/art/characters/sabik-bitter.webp" : "/art/characters/sabik-intense.webp"}
      alt="Charles Sabik" draggable="false" {@attach feedback("SabikBust", () => ({ offer }))} />
    {#if !offer}
      <img class="coop" src="/art/characters/coop-grim.webp" alt="John Cooper" draggable="false"
        {@attach feedback("StandoffBust", () => ({ speaker: "coop" }))} />
    {/if}
    <div class="last-word">
      {#if offer && solo}
        <img class="note" alt="Sabik’s note" src={getCardArtUrl("story", "11-01-sabik-note")} />
      {/if}
      <PaperSheet {palette} stock="margin" seed={offer ? 1101 : 1281} tilt={-0.7} elevated crease>
        <div class="wire">
          <header class="row">
            <span class="slug">Charles Sabik</span>
            <Inspect {stepAside} />
          </header>
          {#if offer}
            <h2 class="ink">“I’m not your enemy.”</h2>
            <p>“We all want to stop MEDUSA, so let’s work together. … We won’t always follow the rules, but we’ll get the job done.”</p>
          {:else if cia}
            <h2 class="ink">“They’ll betray you too!”</h2>
            <p>Cooper can barely stand. Sabik has him by the collar. “Look at me! LOOK WHAT THEY DID TO ME!” The syringe moves toward Cooper’s neck.</p>
          {:else}
            <h2 class="ink">“This is what you did to me.”</h2>
            <p>“This is C0dA.” Sabik walks toward Cooper with the filled syringe. His voice is calm now. His hand is steady.</p>
          {/if}
          {#if solo}
            <div class="row foot">
              <button type="button" class="go" class:hot={cia} data-testid={offer ? "sabik-decline" : "december-choice-a"} onclick={() => decide("A")}>{a.label}</button>
              <button type="button" class="go" class:hot={!cia} data-testid={offer ? "sabik-accept" : "december-choice-b"} onclick={() => decide("B")}>{b.label}</button>
            </div>
          {:else}
            <TableConsensusGate {palette} seats={visibleSeats} mode="choice" allowedSeat={mine}
              choiceVotes={ballots} onToggleChoice={vote} optionA={a} optionB={b} onCommitChoice={decide} />
          {/if}
        </div>
      </PaperSheet>
    </div>
  </section>
{/if}

<style>
  .standoff {
    width: calc(100vw - 2rem);
    position: relative;
    isolation: isolate;
    display: flex;
    justify-content: center;
    margin-bottom: calc(-1 * var(--space-2-5));
    padding-bottom: var(--space-8);
  }
  .beam {
    position: absolute;
    z-index: -1;
    left: -2rem;
    bottom: 0;
    width: 51vw;
    height: 82vh;
    background: var(--surface-vermilion) url("../game/art/grain.svg");
    mix-blend-mode: screen;
    opacity: 0.55;
    clip-path: polygon(0 35%, 100% 0, 44% 100%, 0 100%);
  }
  .sabik, .coop {
    position: absolute;
    bottom: 0;
    left: -6.4vw;
    width: 35vw;
    max-height: 82vh;
    object-fit: contain;
    object-position: bottom;
    filter: drop-shadow(0 1rem 2rem var(--surface-desk));
    animation: approach 520ms var(--ease-mechanical);
  }
  .coop {
    left: auto;
    right: -4.6vw;
    width: 34vw;
    scale: -1 1;
    filter: saturate(0.78) drop-shadow(0 1rem 2rem var(--surface-desk));
  }
  .offer .sabik { left: -1rem; width: 45vw; }
  .last-word { width: 38rem; animation: crisis-print 350ms 110ms var(--ease-mechanical) backwards; }
  .offer .last-word { margin-left: 0; translate: 14vw; }
  .slug { margin-left: calc(-1 * var(--space-8)); }
  .note {
    width: 19rem;
    rotate: 6deg;
    border: 0.4rem solid var(--surface-manila);
    box-shadow: var(--shadow-lifted);
    margin: 0 var(--space-5) calc(-1 * var(--space-4)) auto;
  }
  .solo .ink { font-size: var(--font-size-poster); }
  .solo p { font-size: var(--font-size-sheet-title); }
  @keyframes approach { from { translate: -9% 7%; opacity: 0; } }
</style>
