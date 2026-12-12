<script lang="ts">
  import { tick } from "svelte";
  import { pack, type Affiliation, type PassportColor, type PlayerView } from "@repo/game";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import FittingRoom from "#lib/passports/FittingRoom.svelte";
  import PassportDesk from "#lib/passports/PassportDesk.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let { session, view, color, palette, onclose }: {
    session: Pick<SessionView, "readOnly" | "localPlayers" | "player" | "send">;
    view: PlayerView;
    color: PassportColor;
    palette: Palette;
    onclose: () => void;
  } = $props();

  const owner = $derived(view.table.seats.find((s) => s.seat === seatForPassport(view, color)));
  const editable = $derived(owner && !session.readOnly && session.localPlayers.includes(owner.player));
  const viewer = $derived(session.localPlayers[0] ?? session.player);
  let desk = $state<ReturnType<typeof PassportDesk>>();
  let fitting = $state<{ affiliation: Affiliation; color: PassportColor; player: string }>();
  let selected = $state<Affiliation>();
  const current = $derived.by(() => {
    if (!editable || !fitting || fitting.color !== color || fitting.player !== owner?.player) return;
    const alias = view.campaign.passports[color].aliases[fitting.affiliation];
    if (alias.created && !alias.burned) return alias;
  });

  $effect.pre(() => {
    if (fitting && !current) close();
  });

  function close() {
    if (!fitting) return onclose();
    fitting = undefined;
    void tick().then(() => {
      if (document.activeElement === document.body) desk?.focusAfterFit();
    });
  }

  function key(e: KeyboardEvent) {
    if (e.key !== "Escape" || e.defaultPrevented || e.repeat) return;
    e.preventDefault();
    close();
  }
</script>

<svelte:window onkeydown={key} />
{#if fitting && current}
  {@const { affiliation, player } = fitting}
  {@const alias = current}
  <FittingRoom {palette} wardrobe={view.campaign.wardrobe} {viewer} book={{ color, affiliation }} {view}
    onfit={(change) => session.send({ type: "FIT", player, ...change })}
    onseen={(items) => session.send({ type: "SEEN_GEAR", items, player: viewer })}>
    {#snippet header()}<button type="button" onclick={close} {@attach button => { button.focus({ preventScroll: true }); }}>← Return to passport</button>{/snippet}
    {#snippet identity()}
      <strong><InlineSymbol id={affiliation} /> {alias.name}</strong>
      {#if alias.occupation}<div>{pack.occupationById[alias.occupation].name}</div>{/if}
    {/snippet}
  </FittingRoom>
{:else}
  <PassportDesk bind:this={desk} {view} {color} {palette} {onclose} initial={selected}
    onfit={editable && owner ? (affiliation) => {
      selected = affiliation;
      fitting = { affiliation, color, player: owner.player };
    } : undefined} />
{/if}

<style>
  button { cursor: pointer; font-weight: 600; }
  strong { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; }
</style>
