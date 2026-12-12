import type { AnySymbolId } from "#lib/symbols/symbols.ts";
import type { Topic } from "./topics.ts";

export type Mention = {
  phrase: string;
  topic: Topic;
  symbol?: AnySymbolId;
  at?: number;
  occurrence?: number;
};

export type Dialogue = Record<string, readonly Mention[]>;

// Seconds in the supplied recording. Phrases also anchor the printed wording and silent reading.
export const dialogue: Dialogue = {
  "legacy/00-01": [
    { phrase: "somewhere in Europe", topic: "identify", at: 7.9 },
    { phrase: "Soviet agents", topic: "agents", at: 14.74 },
    { phrase: "teams", topic: "teams", at: 16.4 },
    { phrase: "Allied countries", topic: "map", at: 21.2 },
    { phrase: "Reds", topic: "unrecorded", at: 25.76 },
    { phrase: "flying won't be easy", topic: "unrecorded", at: 27.28 },
  ],
  "legacy/01-01": [{ phrase: "alias", topic: "alias", at: 2.46 }],
  "legacy/01-02": [
    { phrase: "alias", topic: "alias", at: 0.68 },
    { phrase: "objectives", topic: "objectives", at: 2.92 },
    { phrase: "Asia", topic: "map", at: 4.96 },
    { phrase: "South America", topic: "map", at: 10.12 },
  ],
};
