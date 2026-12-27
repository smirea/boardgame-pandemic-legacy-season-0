import type {
  Affiliation,
  Answer,
  AssessmentScore,
  BoxId,
  CityId,
  CorridorReachability,
  DoorId,
  InfiltrationSiteId,
  PassportColor,
  PlayerView,
  ReadingEntry,
  RoomId,
} from "@repo/game";
import type { HandlingStep } from "#lib/packages/handling.ts";
import type { Palette } from "#lib/scene/palette.ts";

export type PassportDeskProps = {
  view: PlayerView;
  color: PassportColor;
  palette: Palette;
  initial?: Affiliation;
  onclose?: () => void;
  onfit?: (affiliation: Affiliation) => void;
  scratch?: { affiliation: Affiliation; index: number; submitted?: boolean; revealed?: boolean; onreveal?: () => void };
};

export type StorySceneProps = {
  reading: ReadingEntry;
  line: number;
  sheet?: number;
  narrator?: string;
  onadvance?: () => void;
  autoplayVoice?: boolean;
  paused?: boolean;
  assessment?: AssessmentScore;
  speed?: number;
};

export type PackageTask =
  | { kind: "inventory" }
  | { kind: "box"; id: BoxId }
  | { kind: "door"; id: DoorId }
  | { kind: "quarantine"; city: CityId; intensity: number }
  | { kind: "destroy"; item: "infection"; city: CityId; intensity: number; label: string }
  | { kind: "expose"; city: CityId; intensity: number }
  | { kind: "mark"; city: CityId; sticker: "control-center" | "bug" }
  | { kind: "destroy"; item: "restrictions"; cards: number[]; label: string }
  | { kind: "destroy"; item: "objectives"; cards: string[]; label: string }
  | { kind: "destroy"; item: "blanks"; count: number; intensity: number; trialMonth?: number; label: string }
  | { kind: "destroy"; item: "box-0005" | "legacy-deck"; label: string }
  | { kind: "destroy"; item: "card"; ref: string; label: string; budgetMarks?: number };

export type GameBoxProps = {
  view: PlayerView;
  palette: Palette;
  task: PackageTask;
  step?: HandlingStep;
  oncomplete?: () => void;
};

export type BlueprintProps = {
  view: PlayerView;
  site: InfiltrationSiteId;
  palette: Palette;
  corridors: readonly CorridorReachability[];
  selected?: RoomId;
  selectedToken?: string;
  ontransition?: (listener: (cues: readonly import("@repo/game").AnimationCue[], view: PlayerView) => void) => () => void;
  speed?: number;
  onroom?: (id: RoomId) => void;
  onedge?: (id: string) => void;
  ontoken?: (id: string) => void;
  onclose?: () => void;
};

export type FileAnswer = Extract<Answer, {
  t: "psych-questions" | "transmission-report" | "deployment-report" | "file-report";
}>;

export type SabikAnswer = Extract<Answer, { t: "sabik-offer" | "december-choice" }>;

/** One group decision as each person sees it: their own vote, everyone else's and a way to answer. */
export type GroupAnswer<A extends Answer> = {
  ballot?: A;
  proposals: readonly {
    name: string;
    color: PassportColor;
    answer: A;
  }[];
  onanswer?: (answer: A) => void;
  solo?: boolean;
};

export type Folder = "operations" | "intelligence" | "personnel" | "manual" | "reserve";

export type FieldFilesProps = Partial<GroupAnswer<FileAnswer>> & {
  infections?: PlayerView["campaign"]["reserve"]["infections"];
  view: PlayerView;
  palette: Palette;
  section: Folder | "decision";
  onnavigate?: (section: Folder) => void;
  onclose?: () => void;
};
