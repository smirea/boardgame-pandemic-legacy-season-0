import { isRoomDiscovered, optionsFor, pack, passageRoom, roomTitle, type PlayerView, type RoomId, type World } from "@repo/game";

export function printedRoom(campaign: PlayerView["campaign"], id: RoomId) {
  return isRoomDiscovered(campaign, pack.roomById[id].site, id) ? id : roomTitle(campaign, id);
}

export function terminalOptions(world: World, view: PlayerView) {
  // Keep every host payment and swap, including alternatives compacted in the tabletop view.
  return optionsFor(world, view.viewer, view.undoDepth).map(option => {
    const { command } = option;
    if (command.type !== "ACTION" || command.action.a !== "infiltrate") return option;
    const { to, revealCards } = command.action;
    if (isRoomDiscovered(view.campaign, pack.roomById[to].site, to)) return option;
    const crossing = view.game?.crossings?.find(c =>
      passageRoom(view, c.edgeId) === to && c.revealCards.length === revealCards.length &&
      c.revealCards.every((id, i) => id === revealCards[i]));
    if (!crossing) throw new Error("Missing printed passage for infiltration option");
    return { ...option, key: crossing.key, label: crossing.label };
  });
}
