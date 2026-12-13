import type { Action, CityId } from "@repo/game";
import { getContext, setContext } from "svelte";

type Rehearsal = { readonly action: Action["a"]; readonly city?: CityId };
const key = Symbol("Action rehearsal");

export function provideRehearsal(rehearsal: Rehearsal) {
  setContext(key, rehearsal);
}

export function rehearsal() {
  return getContext<Rehearsal | undefined>(key);
}
