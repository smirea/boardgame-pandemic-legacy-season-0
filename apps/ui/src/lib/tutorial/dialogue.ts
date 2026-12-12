import { briefings } from "./briefings.ts";
import { debriefs } from "./debriefs.ts";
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

export const dialogue: Dialogue = { ...briefings, ...debriefs };
