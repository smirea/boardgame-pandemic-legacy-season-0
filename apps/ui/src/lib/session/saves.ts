import { pack, phaseOf, type PlayerView, type UndoEntry } from "@repo/game";
import { createMemorySaveBackend, createSaveLibrary } from "@stefan.inc/boardgame-engine/browser";
import { parseCampaignSave } from "./backup.ts";
import type { Ballots } from "./agreement.ts";
import type { CampaignSave } from "./presentation.ts";
import { DEBUG_ID } from "#lib/storage.ts";

export type CampaignSaveMeta = {
  month: number;
  attempt: 1 | 2;
  phase: string;
  branch: "cia" | "sabik";
  succeeding: number;
  adequate: number;
  failing: number;
};

export function monthLabel(month: number): string {
  return pack.monthNames[month] ?? (month > 12 ? "Campaign Complete" : `Month ${month}`);
}

type PhaseView = Pick<PlayerView, "phase"> & {
  campaign: Pick<PlayerView["campaign"], "month" | "attempt">;
  game: Pick<NonNullable<PlayerView["game"]>, "turn" | "outcome"> | null;
};

export function describePhase(view: PhaseView, evaluated = true): string {
  const { phase, campaign, game } = view;
  if (phase === "finished") return "1962 Campaign Complete";
  const m = monthLabel(campaign.month);
  const attempt = campaign.month > 0 && campaign.attempt === 2 ? " (2nd Attempt)" : "";
  if (phase === "lobby") return `${m}${attempt} · Briefing Room`;
  if (phase === "upkeep") return `${m}${attempt} · Spend Budget`;
  if (evaluated && (phase === "over" || phase === "postgame")) {
    const evalLabel = game?.outcome?.evaluation ?? "Debrief";
    return `${m}${attempt} · ${evalLabel}`;
  }
  if (phase.startsWith("setup")) return `${m}${attempt} · Mission Setup`;
  return `${m}${attempt} · Turn ${game?.turn ?? 1}`;
}

function describeSave(save: CampaignSave) {
  const current = save.presentation?.before.world ?? save.world;
  const { campaign, table, game } = current;
  const phase = phaseOf(current);
  const m = monthLabel(campaign.month);
  const seatNames = [...new Set(table.seats.map((entry) => entry.name.trim()).filter(Boolean))];
  let succeeding = 0;
  let adequate = 0;
  let failing = 0;
  for (const res of campaign.results) {
    if (res.month === 0) continue;
    if (res.evaluation === "SUCCEEDING") succeeding += 1;
    else if (res.evaluation === "ADEQUATE") adequate += 1;
    else failing += 1;
  }
  return {
    defaultName: campaign.month === 0 ? "Operation MEDUSA" : `Operation MEDUSA · ${m}`,
    // Saves list a finished game by its turn, not its evaluation.
    subtitle: describePhase({ phase, campaign, game }, false),
    players: seatNames,
    meta: {
      month: campaign.month,
      attempt: campaign.attempt,
      phase,
      branch: campaign.branch,
      succeeding,
      adequate,
      failing,
    } satisfies CampaignSaveMeta,
  };
}

type SessionExtras = {
  saveId: string;
  undo: UndoEntry[];
  ballots: Ballots;
};

export type LocalSave = CampaignSave & { local?: SessionExtras };

export function campaignLibrary(isolated = false) {
  const library = createSaveLibrary<LocalSave, CampaignSaveMeta>({
    dbName: "season0-saves",
    debugId: DEBUG_ID || null,
    ...(isolated ? { backend: createMemorySaveBackend<LocalSave, CampaignSaveMeta>(), pendingStorage: null } : {}),
    parseSave(raw) {
      const save = parseCampaignSave(raw);
      const local = (raw as LocalSave).local;
      return local ? { ...save, local } : save;
    },
    describe: describeSave,
    debounceMs: 400,
  });
  return {
    ...library,
    async get(id: string) {
      const entry = await library.get(id);
      if (!entry) return null;
      const { local, ...save } = entry.save;
      return { summary: entry.summary, save, local: local?.saveId === id ? local : undefined };
    },
    async importJson(raw: unknown, name?: string) {
      const value = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (value && typeof value === "object" && "local" in value) {
        return library.importJson(parseCampaignSave(value), name);
      }
      return library.importJson(value, name);
    },
  };
}

export const saveLibrary = campaignLibrary();
