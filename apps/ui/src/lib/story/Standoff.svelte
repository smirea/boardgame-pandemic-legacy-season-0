<script lang="ts" module>
  import { decemberChoices, type Decision } from "@repo/game";
  import type { GroupAnswer, SabikAnswer } from "#lib/game/surfaces.ts";
  import confrontation from "#lib/game/art/props/standoff.webp";
  import offer from "#lib/game/art/props/offer.webp";
  import pistol from "#lib/game/art/props/pistol.webp";
  import syringe from "#lib/game/art/props/syringe.webp";
  import key from "#lib/game/art/props/key.webp";
  import credentials from "#lib/game/art/props/credentials.webp";

  type SabikDecision = Extract<Decision, { t: SabikAnswer["t"] }>;
  type Prop = { answer: SabikAnswer; label: string; art: string; print?: boolean };

  function table(decision: SabikDecision): { scene: string; objects: [Prop, Prop] } {
    if (decision.t === "sabik-offer") return {
      scene: offer,
      objects: [
        { answer: { t: "sabik-offer", choice: "decline" }, label: "Decline Sabik's offer", art: credentials },
        { answer: { t: "sabik-offer", choice: "accept" }, label: "Accept Sabik's offer", art: key },
      ],
    };
    const { a, b } = decemberChoices[decision.variant];
    const talk = decision.variant === "cia-sabik";
    const prop = { a: talk ? pistol : syringe, b: talk ? "/art/story/sabik-1960-photo.webp" : pistol };
    return {
      scene: confrontation,
      objects: [
        { answer: { t: "december-choice", choice: "a" }, label: a.label, art: prop.a },
        { answer: { t: "december-choice", choice: "b" }, label: b.label, art: prop.b, print: talk },
      ],
    };
  }
</script>

<script lang="ts">
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import Proposers from "#lib/game/Proposers.svelte";
  import TableVote from "#lib/game/TableVote.svelte";
  import { actor } from "#lib/motion/layout.svelte.ts";
  import type { Palette } from "#lib/scene/palette.ts";

  /** The two decisions the group makes in front of Sabik. Each answer is an object to pick up. */
  let { decision, palette, solo, ballot, proposals, onanswer }: GroupAnswer<SabikAnswer> & { decision: SabikDecision; palette: Palette } = $props();

  const form = $props.id();
  const { scene, objects } = $derived(table(decision));
  let draft = $state.raw<SabikAnswer>();
  const held = $derived((ballot ?? draft)?.choice);
  const editable = $derived(!!onanswer && !ballot);

  function pick({ answer }: Prop) {
    if (held === answer.choice) return;
    draft = answer;
    soundscape.playFoley("paper-slide");
  }
</script>

<section tabindex="-1" data-vote-return aria-label={decision.t === "sabik-offer" ? "Sabik's offer" : "The confrontation"} class={{ shared: !solo }}
  {@attach feedback("Standoff", () => ({ decision: decision.t }))}>
  <img class="scene" src={scene} alt="" data-present />
  <div class="props">
    {#each objects as prop (prop.answer.choice)}
      {const up = $derived(held === prop.answer.choice)}
      {const peers = $derived(proposals.filter(p => p.answer.choice === prop.answer.choice))}
      {const id = $derived(form + "-" + prop.answer.choice)}
      <div class={['prop', { up, down: held && !up }]} data-motion={actor("token", prop.answer.choice)}>
        <button type="button" data-ping={`decision-option:${prop.answer.choice}`} data-briefing-step disabled={!editable} aria-pressed={up}
          aria-describedby={peers.length ? id : undefined} onclick={() => pick(prop)}>
          <span class="object"><img class={{ print: prop.print }} src={prop.art} alt="" /></span>
          <strong>{prop.label}</strong>
        </button>
        <Proposers people={peers} {id} {palette} />
        {#if up && editable}
          <span data-preview><TableVote variant="send" label={solo ? "Vote" : "Propose to group"} onclick={() => draft && onanswer?.(draft)} /></span>
        {/if}
      </div>
    {/each}
  </div>
</section>

<style>
  section { position: absolute; inset: 0; overflow: clip; isolation: isolate; background: var(--surface-desk); container-type: size; }
  .scene { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: top; z-index: -1; }
  .props {
    position: absolute; inset: auto 0 0; padding: var(--space-16) var(--space-10) var(--space-6);
    display: grid; grid-template-columns: repeat(2, minmax(0, 28rem)); justify-content: space-evenly;
  }
  .shared .props { padding-bottom: var(--space-28); }
  /* The last row is held open for the vote, so nothing moves when an object is picked up. */
  .prop { display: grid; grid-template-rows: auto auto minmax(2.75rem, auto); justify-items: center; gap: var(--space-2); }
  button { display: grid; justify-items: center; gap: var(--space-3); width: 100%; cursor: grab; }
  button:disabled { cursor: default; }
  .object { height: 26cqh; display: grid; place-items: center; transition: translate var(--duration-deliberate) var(--ease-mechanical), scale var(--duration-deliberate) var(--ease-mechanical), rotate var(--duration-deliberate) var(--ease-mechanical); }
  .object img { max-width: 100%; height: 26cqh; object-fit: contain; filter: drop-shadow(0 0.35rem 0.35rem color-mix(in srgb, var(--ink-paper) 75%, transparent)); }
  .object img.print { padding: var(--space-1-5); background: var(--surface-sticker); }
  .prop:first-child .object { rotate: -4deg; }
  .prop:last-child .object { rotate: 3deg; }
  strong {
    font-family: var(--font-display); font-size: var(--font-size-overlay-title); line-height: 1.1; text-align: center; text-transform: uppercase;
    transition: opacity var(--duration-standard) var(--ease-mechanical);
  }
  button:enabled:hover .object { translate: 0 -0.5rem; }
  .prop.up .object, .prop.up button:enabled:hover .object { translate: 0 -2.5rem; scale: 1.16; rotate: 0deg; }
  .down .object { scale: 0.94; }
  .down button:not(:hover) strong { opacity: 0.55; }
  @media (prefers-reduced-motion: reduce) { .object, strong { transition: none; } }
</style>
