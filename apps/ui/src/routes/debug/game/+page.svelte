<script lang="ts">
  import { MILESTONES, type MilestoneId } from "@repo/game";
  import { CrashScreen } from "@stefan.inc/boardgame-engine/svelte";
  import { onDestroy, onMount } from "svelte";
  import Game from "#lib/game/Game.svelte";
  import GameDebug from "#lib/game/GameDebug.svelte";
  import { GameSession } from "#lib/session/session.svelte.ts";

  const browser = typeof window !== "undefined";
  const validMilestones = new Set<string>(MILESTONES.map((m) => m.id));

  let session = $state<GameSession | null>(null);

  onMount(() => {
    const params = new URLSearchParams(location.search);
    const milestoneParam = params.get("milestone");
    const playersParam = Number(params.get("players"));
    const playerCount: 2 | 3 | 4 =
      playersParam === 3 || playersParam === 4 ? playersParam : 2;

    const next = new GameSession({
      mode: "solo",
      title: "Solo Debug Table",
      persist: false,
    });

    if (milestoneParam && validMilestones.has(milestoneParam)) {
      next.loadMilestone(milestoneParam as MilestoneId, playerCount);
    }

    session = next;
    window.DEBUG = next.debugApi();
  });

  onDestroy(() => {
    session?.close();
    if (browser) delete window.DEBUG;
  });
</script>

<svelte:head>
  <title>Solo Debug Table — Pandemic Legacy: Season 0</title>
</svelte:head>

{#if session}
  <svelte:boundary>
    <Game {session} onleave={() => (location.href = "/")} />
    <GameDebug {session} />
    {#snippet failed(error)}
      <CrashScreen
        {error}
        title="Debug Table Error"
        message="An error occurred in the solo debug tabletop."
        exportSave={() => JSON.stringify(session?.exportSave() ?? {}, null, 2)}
      />
    {/snippet}
  </svelte:boundary>
{/if}
