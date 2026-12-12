import type { InfiltrationSiteId, RoomId } from "@repo/game";

export type RoomBox = {
  id: RoomId;
  x: number;
  y: number;
  w: number;
  h: number;
  mopUp?: boolean;
  objective?: boolean;
};

export type SiteBlueprintLayout = {
  siteId: InfiltrationSiteId;
  viewW: number;
  viewH: number;
  sheetCode: string;
  compass: { x: number; y: number };
  rooms: readonly RoomBox[];
};

export const SITE_LAYOUTS: Record<InfiltrationSiteId, SiteBlueprintLayout> = {
  "sabik-safehouse": {
    siteId: "sabik-safehouse",
    viewW: 980,
    viewH: 460,
    sheetCode: "OPS 70–71 · MEXICO CITY",
    compass: { x: 64, y: 404 },
    rooms: [
      { id: "ss-entrance", x: 54, y: 126, w: 204, h: 196 },
      { id: "ss-front-room", x: 388, y: 126, w: 204, h: 196, mopUp: true },
      { id: "ss-basement", x: 722, y: 126, w: 204, h: 196, objective: true },
    ],
  },
  "sabik-hq": {
    siteId: "sabik-hq",
    viewW: 1040,
    viewH: 520,
    sheetCode: "OPS 72–73 · LENINGRAD",
    compass: { x: 64, y: 464 },
    rooms: [
      { id: "hq-entrance", x: 46, y: 176, w: 208, h: 174 },
      { id: "hq-office", x: 412, y: 80, w: 216, h: 154 },
      { id: "hq-security", x: 412, y: 298, w: 216, h: 154 },
      { id: "hq-secret-annex", x: 786, y: 176, w: 208, h: 174, objective: true },
    ],
  },
  langley: {
    siteId: "langley",
    viewW: 1040,
    viewH: 520,
    sheetCode: "OPS 74–75 · WASHINGTON D.C.",
    compass: { x: 64, y: 464 },
    rooms: [
      { id: "lg-entrance", x: 46, y: 176, w: 208, h: 174 },
      { id: "lg-briefing-room", x: 412, y: 80, w: 216, h: 154 },
      { id: "lg-armory", x: 412, y: 298, w: 216, h: 154 },
      { id: "lg-cold-storage", x: 786, y: 176, w: 208, h: 174, objective: true },
    ],
  },
  pearl: {
    siteId: "pearl",
    viewW: 1296,
    viewH: 640,
    sheetCode: "BOX 0003 · NOVOSIBIRSK",
    // Open upper-left corner clear of all 14 areas and every corridor.
    compass: { x: 116, y: 128 },
    // Planar 14-door blueprint matching printed PEARL Compound topology:
    // Areas 8 (Records+Archives), 10 (Medical Ward+Director's Office), and 11 (Access Panel+Manufacturing Facility)
    // sit as directly adjacent room pairs under ONE unified sealed door flap separated by a barbed non-connecting wall.
    rooms: [
      // Col 0: Gatehouse (D2), Entrance (D1), Courtyard (D6)
      { id: "pearl-gatehouse", x: 28, y: 214, w: 178, h: 100, mopUp: true },
      { id: "pearl-entrance", x: 28, y: 362, w: 178, h: 100 },
      { id: "pearl-courtyard", x: 28, y: 510, w: 178, h: 100 },

      // Col 1: Loading Dock (D3), Monitoring Room (D7)
      { id: "pearl-loading-dock", x: 272, y: 74, w: 180, h: 100 },
      { id: "pearl-monitoring-room", x: 272, y: 292, w: 180, h: 104 },

      // Area 11 (unified horizontal door): Access Panel (left) + Manufacturing Facility (right)
      { id: "pearl-access-panel", x: 272, y: 510, w: 192, h: 100 },
      { id: "pearl-manufacturing-facility", x: 480, y: 510, w: 196, h: 100 },

      // Col 2: Barracks (D4) + Area 8 (unified vertical door: Records Room top + Archives bottom)
      { id: "pearl-barracks", x: 516, y: 74, w: 186, h: 100, mopUp: true },
      { id: "pearl-records-room", x: 516, y: 212, w: 186, h: 100 },
      { id: "pearl-archives", x: 516, y: 328, w: 186, h: 100 },

      // Col 3: Control Room (D5), Holding Cells (D9), Greenhouse (D13), Clinical Trial Room (D12)
      { id: "pearl-control-room", x: 768, y: 74, w: 188, h: 100 },
      { id: "pearl-holding-cells", x: 768, y: 218, w: 188, h: 100 },
      { id: "pearl-greenhouse", x: 768, y: 364, w: 188, h: 100, mopUp: true },
      { id: "pearl-clinical-trial-room", x: 768, y: 510, w: 188, h: 100 },

      // Col 4: Area 10 (unified vertical door: Medical Ward top + Director's Office bottom) + Laboratory (D14)
      { id: "pearl-medical-ward", x: 1016, y: 74, w: 186, h: 100 },
      { id: "pearl-directors-office", x: 1016, y: 190, w: 186, h: 100 },
      { id: "pearl-laboratory", x: 1016, y: 364, w: 186, h: 110, objective: true },
    ],
  },
};
