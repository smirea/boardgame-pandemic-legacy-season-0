<script lang="ts">
  import type { Decision, PassportColor } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { tick, untrack } from "svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import TabletopOverlay from "#lib/surfaces/TabletopOverlay.svelte";
  import Cover from "./Cover.svelte";
  import Escalation from "./Escalation.svelte";
  import FieldOrders from "./FieldOrders.svelte";
  import Hand from "./Hand.svelte";
  import Intelligence from "./Intelligence.svelte";
  import TurningPoint from "./TurningPoint.svelte";
  import type { CrisisProps } from "./decision.ts";
  import "./crisis.css";

  let {
    view, session, palette, mapBase, decision, visibleSeats,
    steppedAside = $bindable(false), onopensite,
  }: Omit<CrisisProps<Decision["t"]>, "stepAside"> & {
    visibleSeats: readonly PassportColor[];
    steppedAside?: boolean;
    onopensite?: (siteId: "pearl" | "sabik-safehouse" | "sabik-hq" | "langley") => void;
  } = $props();

  const scene = $derived({ view, session, palette, mapBase, stepAside });
  const standoff = $derived(decision.t === "sabik-offer" || decision.t === "december-choice");
  const key = $derived(JSON.stringify(decision));
  let stage: HTMLDivElement | undefined;

  $effect(() => {
    void key;
    untrack(() => (steppedAside = false));
  });

  function stepAside() {
    steppedAside = true;
    soundscape.playFoley("paper-slide");
    void tick().then(() => stage?.closest('[role="dialog"]')?.querySelector<HTMLButtonElement>('[data-testid="overlay-return"]')?.focus());
  }

  function keyboard(event: KeyboardEvent) {
    if (!stage || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape" && !event.repeat && !steppedAside) {
      event.preventDefault();
      stepAside();
    }
    if (steppedAside || event.key !== "Tab") return;
    const targets = stage.querySelectorAll<HTMLButtonElement>(":is(button,input):enabled:not([inert] *)");
    const first = targets[0];
    const last = targets[targets.length - 1];
    if (!stage.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
</script>

<svelte:window onkeydown={keyboard} />

<TabletopOverlay
  origin={decision.t === "escalation" || decision.t === "forecast" ? "deck" : "bottom"}
  align={standoff ? "bottom" : "center"}
  label={`Field decision · ${decision.t.replaceAll("-", " ")}`}
  returnLabel="Return to Decision"
  bind:steppedAside
>
  <div class="crisis" bind:this={stage} inert={steppedAside} {@attach feedback("LiveDecision", () => ({ kind: decision.t }))}>
    {#if decision.t === "escalation"}
      <Escalation {...scene} {decision} />
    {:else}
      {#key key}
        {#if decision.t === "hand-limit" || decision.t === "discard-card" || decision.t === "forecast"}
          <Hand {...scene} {decision} />
        {:else if decision.t === "cover-mitigation" || decision.t === "choose-liability"}
          <Cover {...scene} {decision} />
        {:else if decision.t === "sabik-offer" || decision.t === "december-choice" || decision.t === "door14-briefcase"}
          <TurningPoint {...scene} {decision} {visibleSeats} />
        {:else if decision.t === "psych-questions" || decision.t === "file-report" || decision.t === "transmission-report" || decision.t === "deployment-report" || decision.t === "kill-contact"}
          <Intelligence {...scene} {decision} {visibleSeats} />
        {:else if decision.t !== "pick-temp-alias" && decision.t !== "create-aliases"}
          <FieldOrders {...scene} {decision} {onopensite} />
        {/if}
      {/key}
    {/if}
  </div>
</TabletopOverlay>
