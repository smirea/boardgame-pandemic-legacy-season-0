import type { PlayerView } from "@repo/game";
import type { Palette } from "#lib/scene/palette.ts";
import type { SessionView } from "#lib/session/session.svelte.ts";

export type CampaignDesk = {
  view: PlayerView;
  game: NonNullable<PlayerView["game"]>;
  session: SessionView;
  palette: Palette;
  mapBase: HTMLImageElement;
  inspect: () => void;
};
