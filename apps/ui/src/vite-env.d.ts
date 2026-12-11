/// <reference types="vite/client" />

import type { DebugApi } from "#lib/session/session.svelte.ts";

declare global {
  const __SIGNAL_URL__: string;
  interface Window {
    DEBUG?: DebugApi;
  }
}
