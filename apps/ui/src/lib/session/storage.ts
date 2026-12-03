import type { MilestoneId } from "@repo/game";

export type StorageSlot = "campaign" | "sandbox";

export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const CAMPAIGN_KEYS = {
  save: "pls0:campaign-save:v2",
  cosmetics: "pls0:table-cosmetics:v1",
  seenReading: "pls0:seen-reading-id:v1",
} as const;

export const SANDBOX_KEYS = {
  milestone: "pls0:sandbox-milestone:v1",
  save: "pls0:sandbox-save:v1",
  cosmetics: "pls0:sandbox-cosmetics:v1",
  seenReading: "pls0:sandbox-seen-reading-id:v1",
} as const;

export type SlotSnapshot = {
  saveRaw: string | null;
  cosmeticsRaw: string | null;
  seenReadingRaw: string | null;
};

export type SessionStorage = {
  readActiveSandbox: () => MilestoneId | null;
  readSlot: (slot: StorageSlot) => SlotSnapshot;
  writeSave: (slot: StorageSlot, saveJson: string) => void;
  writeCosmetics: (slot: StorageSlot, cosmeticsJson: string) => void;
  writeSeenReading: (slot: StorageSlot, seenReadingId: number) => void;
  removeSave: (slot: StorageSlot) => void;
  enterSandbox: (
    milestone: MilestoneId,
    snapshot: { saveJson: string; cosmeticsJson: string; seenReadingId: number },
  ) => void;
  clearSandbox: () => void;
};

function safeGet(store: KeyValueStore | null, key: string): string | null {
  if (!store) return null;
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(store: KeyValueStore | null, key: string, value: string): void {
  if (!store) return;
  try {
    store.setItem(key, value);
  } catch {
    // Ignore storage quota errors in restricted browser environments.
  }
}

function safeRemove(store: KeyValueStore | null, key: string): void {
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}

export function createSessionStorage(backends: {
  local: KeyValueStore | null;
  session: KeyValueStore | null;
}): SessionStorage {
  const storeFor = (slot: StorageSlot) => (slot === "sandbox" ? backends.session : backends.local);
  const keysFor = (slot: StorageSlot) => (slot === "sandbox" ? SANDBOX_KEYS : CAMPAIGN_KEYS);

  return {
    readActiveSandbox() {
      const id = safeGet(backends.session, SANDBOX_KEYS.milestone);
      return id ? (id as MilestoneId) : null;
    },

    readSlot(slot) {
      const store = storeFor(slot);
      const keys = keysFor(slot);
      return {
        saveRaw: safeGet(store, keys.save),
        cosmeticsRaw: safeGet(store, keys.cosmetics),
        seenReadingRaw: safeGet(store, keys.seenReading),
      };
    },

    writeSave(slot, saveJson) {
      safeSet(storeFor(slot), keysFor(slot).save, saveJson);
    },

    writeCosmetics(slot, cosmeticsJson) {
      safeSet(storeFor(slot), keysFor(slot).cosmetics, cosmeticsJson);
    },

    writeSeenReading(slot, seenReadingId) {
      safeSet(storeFor(slot), keysFor(slot).seenReading, String(seenReadingId));
    },

    removeSave(slot) {
      safeRemove(storeFor(slot), keysFor(slot).save);
    },

    enterSandbox(milestone, snapshot) {
      safeSet(backends.session, SANDBOX_KEYS.milestone, milestone);
      safeSet(backends.session, SANDBOX_KEYS.save, snapshot.saveJson);
      safeSet(backends.session, SANDBOX_KEYS.cosmetics, snapshot.cosmeticsJson);
      safeSet(backends.session, SANDBOX_KEYS.seenReading, String(snapshot.seenReadingId));
    },

    clearSandbox() {
      safeRemove(backends.session, SANDBOX_KEYS.milestone);
      safeRemove(backends.session, SANDBOX_KEYS.save);
      safeRemove(backends.session, SANDBOX_KEYS.cosmetics);
      safeRemove(backends.session, SANDBOX_KEYS.seenReading);
    },
  };
}

export function browserSessionStorage(): SessionStorage {
  if (typeof window === "undefined") {
    return createSessionStorage({ local: null, session: null });
  }
  return createSessionStorage({
    local: window.localStorage,
    session: window.sessionStorage,
  });
}
