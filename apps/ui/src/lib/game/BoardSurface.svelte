<script lang="ts">
  import { pack, type CityId, type PassportColor, type PlayerView, type SeatId } from "@repo/game";
  import { prefersReducedMotion } from "@stefan.inc/boardgame-engine/browser";
  import { untrack } from "svelte";
  import type { MapStickerState } from "#lib/board/mapTexture.ts";
  import Desk from "#lib/scene/Desk.svelte";
  import type { DeskAssetBundle } from "#lib/scene/deskAssets.svelte.ts";
  import type { Table } from "#lib/scene/table.svelte.ts";
  import type { BoardCityPieces } from "#lib/scene/parts/BoardPieces.svelte";
  import { LiveCueSequencer } from "#lib/session/cueSequencer.svelte.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { passportForSeat, seatForPassport } from "./seatHelpers.ts";

  let { table, assets, session, view, legalCities, oncity, onperson, ondeck, onbox, onmonth, onthreat }: {
    table: Table;
    assets: DeskAssetBundle;
    session: SessionView;
    view: PlayerView;
    legalCities: ReadonlySet<CityId>;
    oncity: (city: CityId) => void;
    onperson: (seat: SeatId) => void;
    ondeck: () => void;
    onmonth: (month: number) => void;
    onthreat: () => void;
    onbox: () => void;
  } = $props();
  const motion = new LiveCueSequencer();
  const game = $derived(view.game);
  const seats = $derived(game?.seats.map((id) => passportForSeat(view, id)) ?? []);
  let initialized = false;

  const board = $derived.by(() => {
    const pieces: BoardCityPieces[] = [];
    const stickers: MapStickerState = {};
    if (game) {
      const missions = game.objectives.filter((o) => o.status === "active");
      for (const { id } of pack.cities) {
        const c = game.cities[id];
        const trial = missions.some((o) => o.trialCities.includes(id));
        const target = missions.some((o) => o.revealedTargetCity === id || o.targetCities?.includes(id));
        pieces.push({
          city: id, agents: c.agents, cubes: c.diseaseCubes, incidents: c.incidents, outbreaks: c.outbreaks,
          pursuit: c.pursuit, surveillance: c.surveillance,
          safehouse: c.permanentSafehouse ? "permanent" : c.safehouse ? "temporary" : null,
          vans: game.teams.filter((team) => team.city === id).map((team) => team.affiliation),
          controlCenter: c.controlCenter, bugged: c.bugged, trial, target,
        });
        stickers[id] = {
          permanentSafehouse: c.permanentSafehouse, exposedIntensity: c.exposedIntensity, contaminated: c.contaminated,
          controlCenter: c.controlCenter, bugged: c.bugged, trial, target,
          eliminated: missions.some((o) => o.eliminatedCities.includes(id)),
        };
      }
    }
    return { pieces, stickers };
  });

  $effect(() => {
    const next = view;
    const visible = seats;
    untrack(() => {
      motion.syncAtmosphere(next, table);
      const current = next.game;
      if (!current) { initialized = false; return; }
      const at: Partial<Record<PassportColor, CityId>> = {};
      for (const id of current.seats) at[passportForSeat(next, id)] = current.players[id].location;
      table.syncFromView({
        at, activeSeats: visible, inHand: passportForSeat(next, current.active),
        crossedMonths: Array.from({ length: 12 }, (_, i) => i + 1 < next.campaign.month),
        threatSlot: current.threatLevelIndex,
        animate: initialized && !prefersReducedMotion(),
      });
      initialized = true;
    });
  });

  $effect(() => {
    const release = session.onTransition((cues, next) => {
      motion.ingest(cues, next, table);
    });
    return () => { release(); motion.dispose(); };
  });
</script>

<Desk
  {table} {...assets} ambient="auto" boardPieces={board.pieces} mapStickers={board.stickers}
  showGameBox={!!game} openedBoxesCount={view.campaign.openedBoxes.length}
  visibleSeats={seats} satellites={game?.satellites.map((region) => ({ region })) ?? []}
  checkpoints={game?.checkpoints ?? []} explosions={motion.explosions} cameraShake={motion.cameraShake}
  {legalCities} {onmonth} {onthreat} oncityclick={oncity} ondeckclick={ondeck} ongameboxclick={onbox}
  onpawnclick={(color) => {
    const seat = seatForPassport(view, color);
    if (seat) onperson(seat);
  }}
/>
