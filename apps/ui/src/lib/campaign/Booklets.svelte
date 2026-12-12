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
    session: SessionView;
    view: PlayerView;
    color: PassportColor;
    palette: Palette;
    onclose: () => void;
  } = $props();

  const owner = $derived(view.table.seats.find((s) => s.seat === seatForPassport(view, color)));
  const editable = $derived(owner && !session.readOnly && session.localPlayers.includes(owner.player));
  const viewer = $derived(session.localPlayers[0] ?? session.player);
  let fitting = $state<Affiliation>();
  let selected = $state<Affiliation>();
  function close() {
    if (!fitting) return onclose();
    fitting = undefined;
    void tick().then(() => {
      if (document.activeElement === document.body) {
        document.querySelector<HTMLElement>("[data-change-outfit]")?.focus({ preventScroll: true });
      }
    });
  }

  function key(e: KeyboardEvent) {
    if (e.key !== "Escape" || e.defaultPrevented || e.repeat) return;
    e.preventDefault();
    close();
  }
</script>

<svelte:window onkeydown={key} />
{#if fitting && owner && editable}
  {@const affiliation = fitting}
  {@const alias = view.campaign.passports[color].aliases[affiliation]}
  {@const person = owner}
  <FittingRoom {palette} wardrobe={view.campaign.wardrobe} {viewer} book={{ color, affiliation }} {view}
    onfit={(change) => session.send({ type: "FIT", player: person.player, ...change })}
    onseen={(items) => session.send({ type: "SEEN_GEAR", items, player: viewer })}>
    {#snippet header()}<button type="button" onclick={close} {@attach button => { button.focus({ preventScroll: true }); }}>← Return to passport</button>{/snippet}
    {#snippet identity()}
      <strong><InlineSymbol id={affiliation} /> {alias.name}</strong>
      {#if alias.occupation}<div>{pack.occupationById[alias.occupation].name}</div>{/if}
    {/snippet}
  </FittingRoom>
{:else}
  <PassportDesk {view} {color} {palette} {onclose} initial={selected}
    onfit={editable ? (affiliation) => { selected = fitting = affiliation; } : undefined} />
{/if}

<style>
  button { cursor: pointer; font-weight: 600; }
  strong { font-family: var(--font-display); font-size: var(--font-size-overlay-title); text-transform: uppercase; }
</style>
