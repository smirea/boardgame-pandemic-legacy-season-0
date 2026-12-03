import { describe, expect, test } from "bun:test";
import { createSessionStorage, type KeyValueStore } from "./storage.ts";

function memoryStore(): KeyValueStore & { dump: () => Record<string, string> } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe("session storage isolation", () => {
  test("entering and mutating a debug milestone sandbox leaves the persisted campaign save untouched, and clearing sandbox restores campaign reads", () => {
    const local = memoryStore();
    const session = memoryStore();
    const storage = createSessionStorage({ local, session });

    storage.writeSave("campaign", '{"month":5,"branch":"cia"}');
    storage.writeCosmetics("campaign", '{"drawings":"stroke-1"}');
    storage.writeSeenReading("campaign", 42);
    const campaignBefore = local.dump();

    storage.enterSandbox("september-pearl", {
      saveJson: '{"month":9,"branch":"cia"}',
      cosmeticsJson: '{"drawings":null}',
      seenReadingId: 99,
    });
    storage.writeSave("sandbox", '{"month":9,"turn":2}');
    storage.writeCosmetics("sandbox", '{"drawings":"sandbox-stroke"}');
    storage.writeSeenReading("sandbox", 104);

    expect(storage.readActiveSandbox()).toBe("september-pearl");
    expect(storage.readSlot("sandbox")).toEqual({
      saveRaw: '{"month":9,"turn":2}',
      cosmeticsRaw: '{"drawings":"sandbox-stroke"}',
      seenReadingRaw: "104",
    });
    expect(local.dump()).toEqual(campaignBefore);

    storage.clearSandbox();
    expect(storage.readActiveSandbox()).toBeNull();
    expect(storage.readSlot("campaign")).toEqual({
      saveRaw: '{"month":5,"branch":"cia"}',
      cosmeticsRaw: '{"drawings":"stroke-1"}',
      seenReadingRaw: "42",
    });
  });
});
