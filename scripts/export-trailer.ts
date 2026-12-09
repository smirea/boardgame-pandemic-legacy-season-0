#!/usr/bin/env bun
import { dirname, resolve } from "node:path";
import { runTrailerExportCli } from "@stefan.inc/boardgame-engine/video-export";
import { renderTrailerScore } from "../apps/ui/src/lib/trailer/audioScore.ts";
import {
  POSTER_TIME_MS,
  TRAILER_DURATION_MS,
  TRAILER_FPS,
} from "../apps/ui/src/lib/trailer/storyboard.ts";

const repoRoot = resolve(dirname(new URL(import.meta.url).pathname), "..");

await runTrailerExportCli({
  title:
    "Export the Pandemic Legacy: Season 0 launch trailer to a 1080p MP4 with 48 kHz stereo score.",
  repoRoot,
  durationMs: TRAILER_DURATION_MS,
  defaultFps: TRAILER_FPS,
  posterTimeMs: POSTER_TIME_MS,
  defaultCrf: 23,
  defaultMaxrate: "2800k",
  defaultBufsize: "5600k",
  tempPrefix: "season0-trailer-",
  renderAudio: (_decoded, sr) => renderTrailerScore(sr),
  keyframes: [
    ["01-cold-iris", 650],
    ["02-cold-desk", 2200],
    ["03-passport-3d", 3850],
    ["04-passport-burned", 5950],
    ["05-vehicles-travel", 7400],
    ["06-handler-coop", 10200],
    ["07-handler-morris", 11100],
    ["08-handler-sabik", 12100],
    ["09-cards-escalation", 14600],
    ["10-moscow-explosion", 16220],
    ["11-medusa-outbreak", 17420],
    ["12-pearl-breach", 21450],
    ["13-sabik-unmasked", 22450],
    ["14-macro-blast", 23600],
    ["15-climax-eruption", 24820],
    ["16-title-slam", 26400],
  ],
});
