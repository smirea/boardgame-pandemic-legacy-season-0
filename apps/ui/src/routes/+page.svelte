<script lang="ts">
  import { toSave } from "@repo/game";
  import { CrashScreen } from "@stefan.inc/boardgame-engine/svelte";
  import LobbyDesk from "#lib/hud/LobbyDesk.svelte";
  import SituationRoom from "#lib/hud/SituationRoom.svelte";
  import { getTableSession } from "#lib/session/session.svelte";

  const session = getTableSession();

  $effect(() => {
    if (typeof window === "undefined") return;
    (window as unknown as { DEBUG?: ReturnType<typeof session.debugApi> }).DEBUG = session.debugApi();
    return () => {
      delete (window as unknown as { DEBUG?: unknown }).DEBUG;
    };
  });
</script>

<svelte:head>
  <title>Pandemic Legacy: Season 0</title>
</svelte:head>

<svelte:boundary>
  {#if session.phase === "lobby"}
    <LobbyDesk {session} />
  {:else}
    <SituationRoom {session} />
  {/if}
  {#snippet failed(err)}
    <CrashScreen
      error={err}
      exportSave={() => JSON.stringify(toSave(session.world), null, 2)}
      saveFilename="pandemic-legacy-s0-recovery.json"
      onreload={() => session.resetCampaign(3)}
    />
  {/snippet}
</svelte:boundary>
