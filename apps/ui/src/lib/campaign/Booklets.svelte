<script lang="ts" module>
  import type { Affiliation, AliasView, Fitting, PassportColor, PlayerView } from "@repo/game";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";

  type Controls = {
    owner: string;
    viewer: string;
    onfit: (change: Fitting) => void;
    onseen: (items: string[]) => void;
  };

  export function wardrobeControls(
    session: Pick<SessionView, "readOnly" | "localPlayers" | "player" | "send">,
    view: PlayerView,
    color: PassportColor,
  ): Controls | undefined {
    const owner = view.table.seats.find((s) => s.seat === seatForPassport(view, color));
    if (!owner || session.readOnly || !session.localPlayers.includes(owner.player)) return;
    const viewer = view.wardrobeViewer;
    return {
      owner: owner.player,
      viewer,
      onfit: change => session.send({ type: "FIT", player: owner.player, viewer, ...change }),
      onseen: items => session.send({ type: "SEEN_GEAR", items, player: owner.player, viewer }),
    };
  }
</script>

<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import FittingRoom from "#lib/passports/FittingRoom.svelte";
  import PassportDesk from "#lib/passports/PassportDesk.svelte";
  import PassportEditor from "#lib/passports/PassportEditor.svelte";
  import type { Palette } from "#lib/scene/palette.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";

  let { controls, view, color, palette, onclose, initial, upgrade, inline = false }: {
    controls?: Controls;
    initial?: Affiliation;
    inline?: boolean;
    view: PlayerView;
    color: PassportColor;
    palette: Palette;
    onclose: () => void;
    upgrade?: {
      affiliation: Affiliation;
      origin?: string;
      preview?: AliasView["assets"][number];
      action?: Snippet;
    };
  } = $props();

  const passport = $derived(view.campaign.passports[color]);
  let root: HTMLElement;
  let desk = $state<ReturnType<typeof PassportDesk>>();
  let fitting = $state<{ affiliation: Affiliation; color: PassportColor; owner: string }>();
  let selected = $state<Affiliation>();
  const current = $derived.by(() => {
    if (!fitting || fitting.color !== color || fitting.owner !== controls?.owner) return;
    const alias = passport.aliases[fitting.affiliation];
    if (alias.created && !alias.burned) return alias;
  });

  $effect.pre(() => {
    if (fitting && !current) close();
  });

  function dress(affiliation: Affiliation) {
    if (!controls) return;
    selected = affiliation;
    fitting = { affiliation, color, owner: controls.owner };
    void tick().then(() => root?.querySelector<HTMLElement>("[data-open-passport]")?.focus({ preventScroll: true }));
  }
  function close() {
    if (!fitting) return onclose();
    fitting = undefined;
    void tick().then(() => {
      if (document.activeElement !== document.body && !root?.contains(document.activeElement)) return;
      if (desk) desk.focusAfterFit();
      else root?.querySelector<HTMLElement>("[data-change-outfit]")?.focus({ preventScroll: true });
    });
  }

  function key(e: KeyboardEvent) {
    if (e.key !== "Escape" || e.defaultPrevented || e.repeat || root.closest("[inert]")) return;
    if (inline && (!(e.target instanceof Node) || !root.contains(e.target))) return;
    if (e.target instanceof Element && e.target.closest("select, input, textarea, [contenteditable=true]")) return;
    e.preventDefault();
    close();
  }
</script>

<svelte:document onkeydown={key} />
<div class="booklets" bind:this={root}>
  {#if fitting && current && controls}
    {const { affiliation } = $derived(fitting)}
    <FittingRoom {palette} wardrobe={view.campaign.wardrobe} viewer={controls.viewer} book={{ color, affiliation }}
      {view} onfit={controls.onfit} onseen={controls.onseen} onpassport={close}>
      {#snippet header()}
        <strong><InlineSymbol id={affiliation} /> {current.name}</strong>
      {/snippet}
    </FittingRoom>
  {:else if upgrade}
    {const page = $derived(passport.aliases[upgrade.affiliation])}
    {const alias = $derived(upgrade.preview ? { ...page, assets: [...page.assets, upgrade.preview] } : page)}
    <PassportEditor {palette} {color} {alias} origin={upgrade.origin} wardrobe={view.campaign.wardrobe}
      infections={passport.chronicInfections} action={upgrade.action} onfit={controls ? dress : undefined}
      exit={{ label: "Upgrades", onclick: onclose }} />
  {:else}
    <PassportDesk bind:this={desk} {view} {color} {palette} {onclose} initial={selected ?? initial}
      onfit={controls ? dress : undefined} />
  {/if}
</div>

<style>
  .booklets { width: 100%; height: 100%; }
  strong {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    font-size: var(--font-size-overlay-title);
    overflow-wrap: anywhere;
    line-height: 1.1;
  }
</style>
