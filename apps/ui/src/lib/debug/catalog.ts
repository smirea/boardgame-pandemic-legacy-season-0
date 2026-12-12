export const DEBUG_ENDPOINTS = [
  { slug: "cards", kind: "subsystem", status: "ready", title: "Cards" },
  { slug: "decks", kind: "subsystem", status: "ready", title: "Decks" },
  { slug: "pieces", kind: "subsystem", status: "ready", title: "Pieces & Vehicles" },
  { slug: "wardrobe", kind: "subsystem", status: "ready", title: "Wardrobe" },
  { slug: "travel-rewards", kind: "subsystem", status: "ready", title: "Travel Rewards" },
  { slug: "symbology", kind: "subsystem", status: "ready", title: "Symbology" },
  { slug: "renderer", kind: "subsystem", status: "ready", title: "Renderer" },
] as const;

export const sections = DEBUG_ENDPOINTS.map((entry) => ({
  ...entry,
  href: `/debug/${entry.slug}`,
}));
