import { label, summary } from "./labels.ts";
import { eventTargets, pack, type CardId, type CityId, type EventDraft, type EventTargets, type PlayerView, type SeatId } from "@repo/game";

// Compare only the objects the player touched. A new card in another hand should
// leave the plan alone, whereas a pawn picked up in a different city should not.
function selected(view: PlayerView, aim: EventTargets) {
  const marks: string[] = [];
  for (const group of aim.groups) {
    if ("cities" in group) {
      if (group.selected && group.cities.includes(group.selected)) marks.push(group.title + "/" + group.selected);
      continue;
    }
    for (const item of group.choices) {
      if (!item.selected || item.reason) continue;
      switch (item.kind) {
        case "pawn": marks.push(item.seat + "/" + view.game!.players[item.seat].location); break;
        case "team": marks.push(item.team.id + "/" + item.team.city); break;
        case "token": marks.push(item.token.city + "/" + item.token.index); break;
        case "card": marks.push(item.seat + "/" + item.card.id); break;
        case "threat": marks.push(item.card.id); break;
        case "restriction": marks.push(item.id); break;
        case "satellite": marks.push(item.region); break;
      }
    }
  }
  return marks.sort().join("|");
}

function plan(view: PlayerView, aim: EventTargets) {
  const tokens = tokenMap(view, aim);
  if (tokens) return tokens.status;
  if (aim.play) return summary(view, aim.play);
  return aim.groups.flatMap(group => {
    if ("cities" in group) return group.selected ? [pack.cityById[group.selected].name] : [];
    return group.choices.filter(item => item.selected).map(item => label(view, item));
  }).join(" · ");
}

function tokenMap(view: PlayerView, aim: EventTargets) {
  const tokens = aim.groups.flatMap(group => "choices" in group ? group.choices.filter(item => item.kind === "token") : []);
  const first = tokens[0];
  if (!first) return;
  const selected = tokens.filter(item => item.selected);
  const available = tokens.filter(item => !item.selected && !item.reason);
  const piece = { agents: "agent", incidents: "Incident", diseaseCubes: "cube" }[first.piece];
  const title = (available.length ? "Select " : "Deselect ") + piece;
  const names = selected.map(item => label(view, item)).join(", ");
  const destination = aim.play?.e === "diversion" ? " → " + pack.cityById[aim.play.to].name : "";
  const status = `${selected.length} selected` + (names ? " · " + names : "") + destination;
  // One map pick adds the first free piece at a stack. At capacity, undo the top pick instead.
  const picks = new Map<CityId, EventDraft>();
  for (const item of [...available, ...selected.toReversed()]) {
    if (!picks.has(item.token.city)) picks.set(item.token.city, item.next);
  }
  return { title, status, full: !available.length, cities: [...picks.keys()], pick: (city: CityId) => picks.get(city)! };
}

export class EventSelection {
  constructor(readonly current: () => PlayerView, readonly seat: SeatId, readonly cardId: CardId) {}

  #selection = $state.raw<{ draft: EventDraft; marks: string; ready: boolean; plan: string }>();
  #mapping = $state<string>();
  #reset = $state(false);
  get view() { return this.current(); }
  get picked() { return !!this.#selection; }
  get paused() { return this.aim.reason && !this.aim.groups.length ? this.#selection?.plan : undefined; }
  #preview = $derived.by(() => eventTargets(this.view, this.seat, this.cardId, this.#selection?.draft));
  #lost = $derived(!!this.#selection && this.#preview.groups.length > 0 && (
    this.#selection.marks !== selected(this.view, this.#preview) || (this.#selection.ready && !this.#preview.play)
  ));
  aim = $derived.by(() => this.#lost ? eventTargets(this.view, this.seat, this.cardId) : this.#preview);
  changed = $derived(this.#lost || this.#reset);
  tokens = $derived(tokenMap(this.view, this.aim));
  destinations = $derived(this.aim.groups.filter(group => "cities" in group));
  pieces = $derived.by(() => {
    const choices = new Map<string, EventDraft>();
    for (const group of this.aim.groups) {
      if (!("choices" in group)) continue;
      for (const item of group.choices) {
        if (item.reason) continue;
        if (item.kind === "pawn") choices.set(item.seat, item.next);
        if (item.kind === "team") choices.set(item.team.id, item.next);
      }
    }
    return choices;
  });
  map = $derived.by(() => {
    const destination = this.destinations.at(-1);
    const sources = this.tokens;
    if (sources && (!destination || this.#mapping === "tokens" || (!this.#mapping && !sources.full))) return sources;
    return this.destinations.find(group => group.title === this.#mapping) ?? destination;
  });

  choose(draft: EventDraft) {
    this.#mapping = draft.tokens?.length && draft.to && this.map !== this.tokens ? this.map?.title : undefined;
    this.#reset = false;
    if (draft.tokens?.length === 0) draft = {};
    const next = eventTargets(this.view, this.seat, this.cardId, draft);
    this.#selection = Object.keys(draft).length
      ? { draft, marks: selected(this.view, next), ready: !!next.play, plan: plan(this.view, next) }
      : undefined;
  }

  refresh() {
    if (this.#lost) {
      this.#mapping = undefined;
      this.#selection = undefined;
      this.#reset = true;
    }
  }

  showMap(title: string) {
    this.#reset = false;
    this.#mapping = title;
  }

  pickCity(city: CityId) {
    const group = this.map;
    if (group?.cities.includes(city)) this.choose(group.pick(city));
  }
}
