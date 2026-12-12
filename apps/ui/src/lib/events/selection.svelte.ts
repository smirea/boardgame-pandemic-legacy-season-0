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
  if (aim.play) return summary(view, aim.play);
  return aim.groups.flatMap(group => {
    if ("cities" in group) return group.selected ? [pack.cityById[group.selected].name] : [];
    return group.choices.filter(item => item.selected).map(item => label(view, item));
  }).join(" · ");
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
  map = $derived.by(() => {
    if (!this.#mapping || this.changed) return;
    const group = this.aim.groups.find(g => g.title === this.#mapping);
    return group && "cities" in group && group.cities.length ? group : undefined;
  });

  choose(draft: EventDraft) {
    this.#mapping = undefined;
    this.#reset = false;
    const next = eventTargets(this.view, this.seat, this.cardId, draft);
    this.#selection = Object.keys(draft).length
      ? { draft, marks: selected(this.view, next), ready: !!next.play, plan: plan(this.view, next) }
      : undefined;
  }

  refresh() {
    if (this.#lost) {
      this.#selection = undefined;
      this.#reset = true;
    }
    if (!this.map) this.#mapping = undefined;
  }

  showMap(title?: string) {
    this.#mapping = title;
  }

  pickCity(city: CityId) {
    const group = this.map;
    if (group?.cities.includes(city)) this.choose(group.pick(city));
  }
}
