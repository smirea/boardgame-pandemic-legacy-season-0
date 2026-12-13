import { handleSignal, SignalHub } from "@stefan.inc/game-networking/worker";

export { SignalHub };

export default {
  async fetch(request, env): Promise<Response> {
    if (new URL(request.url).pathname !== "/signal") return new Response("Not found", { status: 404 });
    return handleSignal(request, env, { open: true });
  },
} satisfies ExportedHandler<Env>;
