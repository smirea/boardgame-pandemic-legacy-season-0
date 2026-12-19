<script lang="ts">
  import DeckSettings from "#lib/cards/DeckSettings.svelte";
  import { provideDeckSettings } from "#lib/cards/editionContext.svelte.ts";
  import { provideSessionGuide } from "#lib/tutorial/guide.svelte.ts";
  import { downloadJson, readJsonFile } from "@stefan.inc/boardgame-engine/browser";
  import { MILESTONES, parseUndo, phaseOf, recordingFrames, toSave, violations, type MilestoneId, type UndoEntry, type World } from "@repo/game";
  import { listScenarios, type PlaytestScenario } from "@repo/game/playtest";
  import { getContext, onMount, untrack } from "svelte";
  import { doubleAgentFixture, coverFixture, endFixture, tableFixture, undoFixture } from "#lib/debug/table.ts";
  import { fixture } from "#lib/debug/infiltration.ts";
  import { registerSessionFeedback } from "#lib/feedback.ts";
  import { rememberTrigger } from "@stefan.inc/boardgame-engine/svelte";
  import Campaign from "#lib/game/Campaign.svelte";
  import { loadDeskAssets } from "#lib/scene/deskAssets.svelte.ts";
  import { parseCampaignSave } from "#lib/session/backup.ts";
  import { presentTransition, saveCampaign, type CampaignSave } from "#lib/session/presentation.ts";
  import { GameSession } from "#lib/session/session.svelte.ts";
  import { DEBUG_ID } from "#lib/storage.ts";

  const DEBUG_TABLE_KEY = DEBUG_ID ? `season0-debug-table:${DEBUG_ID}` : "season0-debug-table";
  type StoredDebugTable = {
    save: unknown;
    undo?: unknown[];
    checkpoint?: unknown;
    currentId?: string;
    staged?: string;
    players?: 2 | 3 | 4;
    seed?: number;
    full?: boolean;
    open?: boolean;
    selectedLocalPlayer?: string;
  };

  const assets = loadDeskAssets();
  let instance = $state.raw<GameSession>();
  provideDeckSettings(() => instance?.view, true);
  const guide = provideSessionGuide(() => instance);
  let players = $state<2 | 3 | 4>(4);
  let seed = $state(42);
  let full = $state(false);
  const scenarios = listScenarios();
  let current = $state.raw<MilestoneId | PlaytestScenario>("prologue-play");
  let revision = $state(0);
  let open = $state(true);
  rememberTrigger(() => open);
  let error = $state("");
  let checkpoint = $state.raw<ReturnType<GameSession["exportSave"]>>(null);

  let source = $state.raw<CampaignSave>();
  let frames = $state.raw<World[]>([]);
  let step = $state(0);
  let staged = $state("prologue-play");
  let handle = $state(false);
  let fileName = $state("");
  let dirty = false;
  let initialRevision = "";

  function clearStoredTable() {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.removeItem(DEBUG_TABLE_KEY);
    } catch {
      // Ignore restricted sessionStorage contexts.
    }
  }

  function persistTable() {
    if (!dirty || !instance || typeof window === "undefined") return;
    const save = instance.exportSave();
    if (!save) return;
    const base = {
      currentId: typeof current === "string" ? current : current.id,
      staged,
      players,
      seed,
      full,
      open,
      selectedLocalPlayer: instance.selectedLocalPlayer,
    };
    const undo = instance.exportUndo();
    const candidates: StoredDebugTable[] = [
      { ...base, save, ...(undo.length ? { undo } : {}), ...(checkpoint ? { checkpoint } : {}) },
      { ...base, save: { ...save, record: undefined, pendingReplays: undefined }, ...(undo.length ? { undo } : {}) },
    ];
    for (const payload of candidates) {
      try {
        sessionStorage.setItem(DEBUG_TABLE_KEY, JSON.stringify(payload));
        return;
      } catch {
        // Fall through to the slimmer snapshot if sessionStorage quota is exceeded.
      }
    }
  }

  function restoreStoredTable(): { save: CampaignSave; undo: UndoEntry[]; selectedLocalPlayer: string } | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem(DEBUG_TABLE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredDebugTable | null;
      if (!parsed || typeof parsed !== "object" || !parsed.save) return null;
      const save = parseCampaignSave(parsed.save);
      const undo = !save.presentation && phaseOf(save.world).startsWith("playing.")
        ? parseUndo(parsed.undo)
        : [];
      if (parsed.players === 2 || parsed.players === 3 || parsed.players === 4) players = parsed.players;
      if (typeof parsed.seed === "number" && Number.isFinite(parsed.seed)) seed = parsed.seed;
      if (typeof parsed.full === "boolean") full = parsed.full;
      if (typeof parsed.open === "boolean") open = parsed.open;
      if (typeof parsed.staged === "string" && parsed.staged) staged = parsed.staged;
      if (typeof parsed.currentId === "string") {
        const milestone = MILESTONES.find((m) => m.id === parsed.currentId);
        const scenario = scenarios.find((s) => s.id === parsed.currentId);
        if (milestone) current = milestone.id;
        else if (scenario) current = scenario;
      }
      if (parsed.checkpoint) {
        try {
          checkpoint = parseCampaignSave(parsed.checkpoint);
        } catch {
          checkpoint = null;
        }
      }
      dirty = true;
      return {
        save,
        undo,
        selectedLocalPlayer: typeof parsed.selectedLocalPlayer === "string" ? parsed.selectedLocalPlayer : "",
      };
    } catch {
      clearStoredTable();
      return null;
    }
  }

  function markDirty() {
    dirty = true;
    persistTable();
  }

  const registerReset = getContext<((hook: () => void) => () => void) | undefined>("debugReset");

  function loadTable(save: CampaignSave) {
    if (!instance) throw new Error("Wait for the table to load.");
    instance.importSave(save);
    guide.closeHandbook();
    dirty = true;
  }

  async function readBackup(file: File) {
    try {
      const save = parseCampaignSave(await readJsonFile(file));
      const states = save.record ? recordingFrames(save.record) : [];
      loadTable(save);
      source = save;
      frames = states;
      step = states.length - 1;
      fileName = file.name;
      staged = fileName;
      error = "";
    } catch (cause) {
      error = String(cause);
    }
  }

  function fork() {
    try {
      const after = frames[step];
      const before = frames[step - 1];
      if (!after) throw new Error("Choose a recorded step.");
      const play = handle && before && source?.record?.steps[step - 1]?.command?.type !== "UNDO";
      const pending = play ? presentTransition(before, after) : null;
      loadTable(saveCampaign(after, pending));
      staged = `${fileName} · step ${step}`;
      open = false;
      error = "";
    } catch (cause) {
      error = String(cause);
    }
  }

  function stageEnd(completed: "none" | "some" | "all") {
    try {
      const state = instance?.exportSave();
      if (!state || state.presentation) throw new Error("Finish the current sequence before staging the debrief.");
      loadTable(endFixture(state, completed));
      open = false;
      error = "";
    } catch (cause) {
      error = String(cause);
    }
  }

  function scratch(burn: boolean) {
    try {
      const state = instance?.exportSave();
      if (!state || state.presentation) throw new Error("Finish the current sequence before staging cover loss.");
      loadTable(coverFixture(state, burn));
      error = "";
      open = false;
    } catch (cause) {
      error = String(cause);
    }
  }

  const blueprints = [
    ["Safehouse", "sabik-safehouse", "Entry"],
    ["HQ", "sabik-hq", "Entry"],
    ["Armory", "langley", "Visit", "lg-armory"],
    ["PEARL entry", "pearl", "Deal"],
    ["Two routes", "pearl", "Two routes"],
    ["Reveal tokens", "pearl", "Visit", "pearl-monitoring-room"],
    ["Swap tokens", "pearl", "Visit", "pearl-access-panel"],
    ["Director’s Office", "pearl", "Visit", "pearl-directors-office"],
    ["Laboratory", "pearl", "Visit", "pearl-laboratory"],
  ] as const;

  function stageSite([, site, scene, room]: (typeof blueprints)[number]) {
    try {
      const { world } = fixture(site, scene, room);
      const issues = violations(world);
      if (issues.length) throw new Error(issues.join("\n"));
      loadTable(toSave(world));
      staged = site;
      open = false;
      error = "";
    } catch (cause) {
      error = String(cause);
    }
  }

  function stageEditions(qualified: boolean, split = false) {
    players = 3;
    seed = 42;
    current = "january-play";
    full = false;
    loadTable(doubleAgentFixture(qualified, split));
    staged = qualified ? "Double Agent" : split ? "Regional promotion" : "One stamp away";
    revision++;
    error = "";
    markDirty();
  }

  function stageUndo() {
    if (!instance) return;
    try {
      const { save, player } = undoFixture(players);
      loadTable(save);
      const reason = instance.send({ type: "ACTION", player, action: { a: "drive", to: "new-york" } })
        ?? instance.send({ type: "UNDO", player });
      if (reason || !instance.view?.table.undoVote) throw new Error(reason ?? "Expected an undo vote.");
      revision++;
      staged = "Undo tribunal";
      open = false;
      error = "";
    } catch (cause) {
      error = String(cause);
    }
  }

  function load(start: MilestoneId | PlaytestScenario) {
    try {
      const save = tableFixture(start, players, seed, full);
      loadTable(save);
      revision++;
      current = start;
      staged = typeof start === "string" ? start : start.id;
      open = false;
      error = "";
    } catch (cause) {
      error = String(cause);
    }
  }

  $effect(() => {
    const rev = instance?.revision;
    void open;
    void checkpoint;
    void staged;
    void players;
    void seed;
    void full;
    void instance?.selectedLocalPlayer;
    if (rev && initialRevision && rev !== initialRevision) dirty = true;
    untrack(() => persistTable());
  });

  onMount(() => {
    const unregReset = registerReset?.(() => {
      dirty = false;
      clearStoredTable();
    });
    const restored = restoreStoredTable();
    const session = new GameSession({
      mode: "solo",
      player: "p1",
      save: restored?.save ?? tableFixture(current, players, seed, false),
      ...(restored?.undo.length ? { undo: restored.undo } : {}),
      persist: false,
    });
    if (restored?.selectedLocalPlayer) session.selectLocalPlayer(restored.selectedLocalPlayer);
    initialRevision = session.revision;
    instance = session;
    const unregisterFeedback = registerSessionFeedback("debug-table", () => instance, {
      label: () => staged,
      extra: () => ({
        staged,
        currentId: typeof current === "string" ? current : current.id,
        players,
        seed,
        full,
        open,
        fileName: fileName || null,
        forkStep: frames.length ? step : null,
        hasCheckpoint: Boolean(checkpoint),
      }),
    });
    const scope = window as typeof window & { __season0?: ReturnType<GameSession["debugApi"]> };
    scope.__season0 = session.debugApi();
    const onPageHide = () => persistTable();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      unregisterFeedback();
      unregReset?.();
      delete scope.__season0;
      session.close();
    };
  });
</script>

<main>
  {#await assets}
    <p>Preparing the desk…</p>
  {:then bundle}
    {#if instance?.view}
      {#key revision}
        <div inert={open} style="display: contents">
          <Campaign session={instance} assets={bundle} paused={open} onmenu={() => open = true} />
        </div>
      {/key}
    {/if}
  {:catch problem}
    <p>{String(problem)}</p>
  {/await}
  {#if open}
    <aside aria-label="Stage the table">
      <header>
        <h1>Table &amp; turns</h1>
        <label>People
          <select bind:value={players}>{#each [2, 3, 4] as n (n)}<option value={n}>{n}</option>{/each}</select>
        </label>
        <button type="button" aria-pressed={guide.enabled} onclick={() => guide.toggle()}>Tutorials {guide.enabled ? "on" : "off"}</button>
        <label>Seed <input type="number" min="0" bind:value={seed} /></label>
        <label><input type="checkbox" bind:checked={full} /> Fill milestone hands</label>
        <button type="button" onclick={() => { instance?.newCampaign(); guide.closeHandbook(); staged = "New table"; open = false; markDirty(); }}>New table</button>
        <button type="button" onclick={() => load(current)}>Restage</button>
        <button type="button" onclick={() => { checkpoint = instance?.exportSave() ?? null; markDirty(); }}>Checkpoint</button>
        <button type="button" disabled={!checkpoint} onclick={() => { loadTable(checkpoint!); staged = "Checkpoint"; open = false; }}>Restore</button>
        <button type="button" onclick={() => { open = false; markDirty(); }}>Return to table</button>
      </header>
      <p>Rehearse on an isolated copy. Restage repeats the selected start with the current seed and people. Click a city to act or tap it to compare orders. Hover or hold to inspect. Pinch to zoom, drag to pan and reset to fit. Check four full hands at 951×669 in landscape and with the browser controls visible. Done confirms only while actions remain.</p>
      <div class="events">
        <DeckSettings />
        <button type="button" onclick={() => stageEditions(false, true)}>Regional promotion</button>
        <button type="button" onclick={() => stageEditions(false)}>One stamp away</button>
        <button type="button" onclick={() => stageEditions(true)}>Double Agent earned</button>
        <span>Three players · Drive Washington → Atlanta. Meet Coop after a region or a full booklet. Undo to relock.</span>
      </div>
      <div class="events">
        <span>View</span>
        <button type="button" aria-pressed={!instance?.selectedLocalPlayer} onclick={() => instance?.selectLocalPlayer("")}>Follow the action</button>
        {#each instance?.view?.table.seats ?? [] as member (member.seat)}
          <button type="button" aria-pressed={member.player === instance?.selectedLocalPlayer} onclick={() => instance?.selectLocalPlayer(member.player)}>{member.name}</button>
        {/each}
        <label>Backup <input type="file" accept=".json,application/json" onchange={e => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void readBackup(file);
        }} /></label>
        <button type="button" onclick={() => downloadJson("Staged table.json", instance?.exportSave())}>Export copy</button>
        {#if source}
          <button type="button" onclick={() => { loadTable(source!); staged = fileName; open = false; }}>Resume {fileName}</button>
        {/if}
      </div>
      {#if frames.length}
        <div class="events">
          <label>Step <input type="number" min="0" max={frames.length - 1} bind:value={step} /></label>
          <span>of {frames.length - 1} · {source?.record?.steps[step - 1]?.command?.type ?? "Start"} · Turn {frames[step]?.game?.turn ?? "—"}</span>
          <label><input type="checkbox" bind:checked={handle} /> Include the reading</label>
          <button type="button" disabled={!frames[step]} onclick={fork}>Play from this step</button>
          <span>A new branch here leaves the recording and your saves intact.</span>
        </div>
      {/if}
      <div class="events">
        <button type="button" onclick={stageUndo}>Undo tribunal</button>
        <span>March · seed 42 · A hidden Symptom needs unanimous approval to rewind.</span>
      </div>
      <div class="events">
        <span>Turn sequence</span>
        <button type="button" onclick={() => { seed = 4; full = false; load("prologue-play"); }}>Escalation on first draw pair</button>
        <span>End actions, draw both cards and follow the Threats to the next operative.</span>
      </div>
      <div class="events">
        <span>Stage finish</span>
        <button type="button" onclick={() => stageEnd("none")}>No objectives</button>
        <button type="button" onclick={() => stageEnd("some")}>One objective</button>
        <button type="button" onclick={() => stageEnd("all")}>All objectives</button>
        <span>Active passport</span>
        <button type="button" onclick={() => scratch(false)}>Scratch cover</button>
        <button type="button" onclick={() => scratch(true)}>Burn identity</button>
      </div>
      <div class="events">
        <span>Blueprints · 4 players</span>
        {#each blueprints as item (item[0])}
          <button type="button" onclick={() => stageSite(item)}>{item[0]}</button>
        {/each}
      </div>
      {#if error}<p role="alert">{error}</p>{/if}
      <h2>Milestones · {MILESTONES.length}</h2>
      <div class="inventory" role="group" aria-label="Milestones">
        {#each MILESTONES as item (item.id)}
          <button type="button" aria-pressed={item.id === current} onclick={() => load(item.id)}>
            <strong>{item.label}</strong><span>{item.summary}</span>
          </button>
        {/each}
      </div>
      <h2>Playtest scenarios · {scenarios.length}</h2>
      <div class="inventory" role="group" aria-label="Playtest scenarios">
        {#each scenarios as scenario (scenario.id)}
          <button type="button" data-scenario={scenario.id} aria-pressed={current === scenario}
            disabled={scenario.seats && !scenario.seats.includes(players)} onclick={() => load(scenario)}>
            <strong>{scenario.title}</strong>
            <span>{scenario.id}{scenario.seats ? ` · Requires ${scenario.seats.join(" or ")} people` : ""}</span>
            <span>{scenario.description}</span>
          </button>
        {/each}
      </div>
    </aside>
  {:else}
    <button class="show" type="button" onclick={() => open = true}>Staged · {staged}</button>
  {/if}
</main>

<style>
  main { position: relative; width: 100%; height: 100%; }
  aside { position: absolute; inset: var(--space-5); z-index: var(--z-host); background: var(--surface-chrome); padding: var(--space-5); overflow: auto; box-shadow: var(--shadow-lifted); }
  header, .events { display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-5); }
  header, .events { flex-wrap: wrap; }
  h1 { font-family: var(--font-display); font-size: var(--font-size-display); margin-right: auto; }
  h2 { font-size: var(--font-size-sheet-title); margin: var(--space-4) 0 var(--space-2); }
  p { margin-bottom: var(--space-4); }
  [role="alert"] { position: sticky; top: 0; bottom: 0; background: var(--surface-chrome); color: var(--signal-attention); padding: var(--space-3); }
  button, input, select { background: var(--surface-desk); padding: var(--space-1) var(--space-2); cursor: pointer; }
  button:hover, [aria-pressed="true"] { color: var(--signal-attention); }
  button:disabled { opacity: 0.45; cursor: default; }
  input[type="number"] { width: 6rem; }
  .inventory { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--space-2); }
  .inventory button { padding: var(--space-3); text-align: left; display: grid; align-content: start; gap: var(--space-1); }
  .inventory button:disabled { opacity: 1; color: var(--ink-muted); cursor: not-allowed; }
  .inventory button:disabled span:first-of-type { color: var(--signal-attention); }
  span { color: var(--ink-muted); font-size: var(--font-size-label); }
  .show { position: absolute; bottom: 0; left: 0; z-index: var(--z-bar); font-size: var(--font-size-label); }
  :global(.shell.full) .show { display: none; }
</style>
