import {
  appearanceFor,
  awardUnlocked,
  booklet,
  booklets,
  doubleAgentProgress,
  earned,
  fitsPerson,
  fittedLook,
  pack,
  sameBook,
  travelAwards,
  type AgentAppearance,
  type Booklet,
  type CityId,
  type EntryStamp,
  type Gear,
  type PassportColor,
  type PlayerView,
  type RegionId,
  type Wardrobe,
} from "@repo/game";
import { untrack } from "svelte";
import type { SessionView } from "#lib/session/session.svelte.ts";

export type Edition = { item: Gear; look: AgentAppearance; loose: boolean; fresh: boolean };
export type Arrival = {
  book: Booklet;
  name: string;
  entry: EntryStamp;
  index: number;
  look: AgentAppearance;
  regional: Edition[];
  outfits: Edition[];
  promotion?: boolean;
};

type Destination = { color: PassportColor; city: CityId };

export function arrivals(
  before: Wardrobe,
  after: Wardrobe,
  moves: Destination[],
  nameOf: (book: Booklet) => string,
): Arrival[] {
  const visits: Arrival[] = [];
  for (const { color, city } of moves) {
    const book = booklets.find((b) =>
      b.color === color &&
      booklet(after, b).stamps.some((s) => s.city === city) &&
      !booklet(before, b).stamps.some((s) => s.city === city) &&
      !visits.some((v) => sameBook(v.book, b) && v.entry.city === city),
    );
    if (!book) continue;
    const { stamps } = booklet(after, book);
    const index = stamps.findIndex((s) => s.city === city);
    visits.push({
      book, name: nameOf(book), entry: stamps[index]!, index,
      look: appearanceFor(after, book), regional: [], outfits: [],
    });
  }

  for (const visit of visits) {
    const { book, entry, look } = visit;
    function editions(region: RegionId | "world"): Edition[] {
      const section = travelAwards.filter((a) => a.region === region && a.affiliation === book.affiliation);
      const personal = section.find((a) => sameBook(a, book))!;
      if (!earned(after, personal) || earned(before, personal)) return [];
      if (booklet(after, book).stamps.findLastIndex((s) => personal.cities.includes(s.city)) !== visit.index) return [];

      // Weekend Rendezvous can move several travelers together. File the shared
      // releases with the last qualifying arrival, once, in engine cue order.
      const last = visits.findLast((v) => v.book.affiliation === book.affiliation &&
        personal.cities.includes(v.entry.city) && earned(after, { ...v.book, region }));
      const extras = last === visit
        ? section.filter((a) => !earned(after, a) && awardUnlocked(after, a) && !awardUnlocked(before, a))
        : [];
      return [personal, ...extras].map((award) => {
        const { item } = award;
        const loose = item.slot === "accessory" || !fitsPerson(look.baseId, item);
        const wearer = item.slot === "hair" ? { ...look, hat: "none" } : look;
        return {
          item, loose, fresh: !awardUnlocked(before, award),
          look: loose ? look : fittedLook(wearer, { slot: item.slot, value: item.id }),
        };
      });
    }
    visit.regional = editions(pack.cityById[entry.city].region);
    visit.outfits = editions("world");
  }
  return visits;
}

export function trackTravel(source: () => SessionView | null) {
  let queue = $state.raw<Arrival[]>([]);
  $effect(() => {
    const session = source();
    queue = [];
    if (!session || (session.mode === "join" && session.status !== "connected")) return;
    let current = untrack(() => session.view);
    let prior: Wardrobe | undefined;
    // Joiners receive the state patch before its cues. Hosts publish both in
    // one turn. Associate the same before/after pair with either delivery order.
    function observe(view: PlayerView | null) {
      if (current === view) return;
      prior = current?.campaign.wardrobe;
      current = view;
      if (!queue.length) return;
      queue = view?.game ? queue.filter(({ book, entry, index }) => {
        const stamp = booklet(view.campaign.wardrobe, book).stamps[index];
        return stamp?.city === entry.city && stamp.month === entry.month && stamp.attempt === entry.attempt &&
          view.campaign.month === entry.month && view.campaign.attempt === entry.attempt;
      }) : [];
    }
    $effect(() => {
      const view = session.view;
      untrack(() => observe(view));
    });
    return session.onTransition((cues, view) => {
      observe(view);
      if (!prior || !view.game) return;
      const moves = cues.flatMap((cue) => {
        if (cue.cue !== "pawn-move") return [];
        const color = view.game!.players[cue.seat].passport;
        return color ? [{ color, city: cue.to }] : [];
      });
      if (moves.length) {
        const visits = arrivals(prior, view.campaign.wardrobe, moves,
          (book) => view.campaign.passports[book.color].aliases[book.affiliation].name);
        const reward = visits.findLast(visit => visit.regional.length > 0);
        if (reward && !session.readOnly && doubleAgentProgress(view.campaign).unlocked &&
          !doubleAgentProgress({ wardrobe: prior, seating: view.campaign.seating }).unlocked) {
          reward.promotion = true;
        }
        if (visits.length) queue = [...queue, ...visits];
      }
      prior = undefined;
    });
  });
  return {
    get current() { return queue[0]; },
    get busy() { return queue.length > 1; },
    advance() { queue = queue.slice(1); },
  };
}
