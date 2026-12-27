<script lang="ts">
  import { editions, initialEditions, provideEditions } from "#lib/cards/editions.ts";
  import { gameKeys } from "#lib/game/gameKeys.ts";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";
  import { setPackageRate } from "#lib/packages/motion.svelte.ts";
  import { labelsFor } from "#lib/packages/pocketPrints.ts";
  import { createMilestoneScenario, pack, parseSave, toSave, type World, type Command, openDoor, readOperationsCard, viewFor, type MilestoneId, type PlayerView } from "@repo/game";
  import type { PackageTask } from "#lib/game/surfaces.ts";
  import { infection, inspectionCopy, intensities } from "#lib/cards/catalog.ts";
  import GameBox from "#lib/packages/GameBox.svelte";
  import { handlingSteps, objectiveLoss, restrictionLoss, settled, type HandlingStep } from "#lib/packages/handling.ts";
  import { boxes, contents, disclosed, doors, origin, type Destruction, type Opening } from "#lib/packages/openings.ts";
  import { BOX_METADATA, DESTINATIONS } from "#lib/packages/packageData.ts";
  import { loadPaintFonts, readPalette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import Briefcase from "#lib/resolution/Briefcase.svelte";
  import { apply, debrief, finishBudget, fundingCases, nextBudget, type FundingCase } from "./briefcase.ts";

  let prints = $state({ ...initialEditions });
  provideEditions(() => prints);
  const palette = readPalette();
  const fonts = loadPaintFonts(palette);
  const desk = deskBackdropUrl(palette);
  let surface: HTMLElement;
  const hotkey = gameKeys(() => surface);
  const openings: Opening[] = [
    ...boxes.map((id) => ({ kind: "box" as const, id })),
    ...doors.map((id) => ({ kind: "door" as const, id })),
  ];
  const archive = structuredClone(createMilestoneScenario("december-sabik", { seed: 42 }).state.world);
  const november = projection("november-offer");
  const june = projection("june-infiltration");
  const objectives = june.game!.objectives.map(o => o.cardCode);
  const losses: Destruction[] = [
    { kind: "destroy", item: "box-0005", label: "Box 0005" },
    restrictionLoss(november.campaign.restrictions.slice(0, 1)),
    restrictionLoss(november.campaign.restrictions),
    { kind: "destroy", item: "legacy-deck", label: "Remaining Legacy deck" },
    { kind: "destroy", item: "card", ref: "door/19", label: "Cash and opals" },
    { kind: "destroy", item: "card", ref: "legacy/03-07", label: "Discretionary Budget" },
    { kind: "destroy", item: "card", ref: "legacy/05-06", label: "Following Up" },
    { kind: "destroy", item: "card", ref: "legacy/09-11", label: "Relapse" },
    ...Object.values(pack.operationsArchive)
      .filter(item => item.text.startsWith("FIELD REPORT\n") || archive.campaign.destroyedOpsCards.includes(item.number) || item.number === 81)
      .map(({ number }): Destruction => ({
        kind: "destroy", item: "card", ref: "operations/" + number, label: "Operations " + number,
      })),
  ];
  for (const item of Object.values(pack.operationsArchive)) {
    if (item.text.startsWith("FIELD REPORT\n") || item.number === 81) readOperationsCard(archive, item.number);
  }
  openDoor(archive, "19");
  const revealed = viewFor(archive, "p1");
  const inventory: PackageTask = { kind: "inventory" };
  const budget: Opening = { kind: "door", id: "19" };
  const surveillance: Opening = { kind: "door", id: "24" };

  function projection(at: MilestoneId = "lobby") {
    return viewFor(createMilestoneScenario(at, { seed: 42 }).state.world, "p1");
  }

  let view = $state.raw(projection());
  provideGuide(() => view.campaign);
  let scenario = $state.raw<FundingCase>();
  let world: World;
  let restored = $state(0);
  const campaign = $derived(view.campaign);
  const pending = $derived(view.game?.pendingTop);
  const start = $derived(view.options.find(o => o.command.type === "START_GAME"));
  const placements = $derived(view.options.filter(o => o.command.type === "DECIDE" && o.command.answer.t === "place-counter-surveillance"));
  let task = $state.raw<PackageTask>(inventory);
  let revision = $state(0);
  let completions = $state(0);
  let readonly = $state(false);
  let dropNext = $state(false);
  let speed = $state(1);
  let intensity = $state(0);
  let step = $state<HandlingStep>();
  const opening = $derived(task.kind === "box" || task.kind === "door" ? task : undefined);
  const steps = $derived<HandlingStep[]>(opening && disclosed(view.campaign, opening) ? ["filed"] : handlingSteps(task));
  setPackageRate(() => speed);

  function replay(next: PackageTask = task, staged: PlayerView = view, restore?: HandlingStep) {
    scenario = undefined;
    completions = 0;
    dropNext = false;
    task = next;
    view = staged;
    step = restore ?? (opening || task.kind === "mark" || task.kind === "quarantine" ||
      task.kind === "destroy" && task.item === "infection" ? steps[0] : undefined);
    revision++;
  }

  function rehearse(next: FundingCase) {
    replay(inventory);
    scenario = next;
    restored = 0;
    project(debrief(next));
  }

  function project(next: World) {
    world = next;
    view = viewFor(world, "p1");
  }

  function send(command: Command) {
    project(apply(world, command));
  }

  function restore() {
    project(parseSave(toSave(world)).world);
    restored++;
    revision++;
  }

  function advance() {
    if (dropNext) {
      dropNext = false;
      return;
    }
    if (step) step = steps[steps.indexOf(step) + 1];
    if (!step || settled(step)) completions++;
  }

  function blanks(count: number) {
    stage({ kind: "destroy", item: "blanks", count, intensity, label: count === 1 ? "1 unused Infection card" : `${count} unused Infection cards` });
  }

  function stock(level: number) {
    intensity = level;
    if (task.kind === "destroy" && task.item === "blanks") blanks(task.count);
    else stage({ kind: "expose", city: task.kind === "expose" ? task.city : "johannesburg", intensity });
  }

  function quarantine(city: "cairo" | "shanghai", intensity: number) {
    const projected = projection("april-play");
    projected.game!.cities[city].exposedIntensity = intensity;
    replay({ kind: "destroy", item: "infection", city, intensity, label: `${pack.cityById[city].name} Infection card` }, projected);
  }

  function peel() {
    if (task.kind !== "destroy" || task.item !== "infection" || step !== "destroyed") return;
    replay({ kind: "quarantine", city: task.city, intensity: task.intensity });
  }

  function mark(city: "santiago" | "warsaw" | "lima", sticker: "control-center" | "bug") {
    const projected = projection(city === "lima" ? "april-play" : "may-morris");
    const state = projected.game!.cities[city];
    state.controlCenter = sticker === "bug";
    state.bugged = false;
    if (city === "lima") {
      state.exposedIntensity = 3;
      state.permanentSafehouse = true;
      state.contaminated = true;
    }
    replay({ kind: "mark", city, sticker }, projected);
  }

  function followCenter() {
    if (task.kind !== "mark" || task.sticker !== "control-center" || step !== "filed") return;
    const next = structuredClone(view);
    next.game!.cities[task.city].controlCenter = true;
    view = next;
    task = { ...task, sticker: "bug" };
    step = "press";
    completions = 0;
  }

  function stage(next: PackageTask) {
    const projected = projection(next.kind === "box" && next.id === "0003" ? "august-soviet" : "lobby");
    if (next.kind === "door" && next.id === "47") projected.campaign.openedBoxes = ["0003"];
    if (next.kind === "door" && (next.id === "19" || next.id === "24")) {
      projected.campaign.openedDoors = ["14"];
      projected.campaign.door14State = "pending";
    }
    replay(next, projected);
  }

  function last(item: Opening) {
    const projected = projection("december-sabik");
    projected.campaign.openedBoxes = projected.campaign.openedBoxes.filter(id => id !== item.id);
    projected.campaign.openedDoors = projected.campaign.openedDoors.filter(id => id !== item.id);
    replay(item, projected);
  }

  function fixture(next: PackageTask, at: MilestoneId, changes: Partial<PlayerView["campaign"]> = {}) {
    const projected = projection(at);
    Object.assign(projected.campaign, changes);
    replay(next, projected);
  }
</script>

<svelte:document onkeydown={hotkey} />

<main>
  <div class="work">
    <header>
      <button type="button" onclick={() => scenario ? rehearse(scenario) : replay()}>Replay</button>
      <label><input type="checkbox" bind:checked={readonly} /> Read only</label>
      {#if scenario}
        <span>{scenario.label} · Review the choice. Keep the outcome sealed.</span>
        <output>Funding {campaign.funding} · {campaign.door14State}</output>
        <button type="button" onclick={restore}>Save &amp; restore · {restored}</button>
      {:else}
        {#if (task.kind === "destroy" || task.kind === "expose" || task.kind === "mark" || task.kind === "quarantine" || step === "delivery") && !readonly && !completions && !settled(step ?? steps[0]!)}
          <label><input type="checkbox" bind:checked={dropNext} /> Drop next confirmation</label>
        {/if}
        <select aria-label="Motion" bind:value={speed}>
          <option value={8}>8× replay</option>
          <option value={1}>Normal motion</option>
          <option value={0.25}>Quarter speed</option>
          <option value={0}>Reduced motion</option>
        </select>
        <output>Completions · {completions}</output>
        {#if task.kind === "destroy" && task.item === "infection" && step === "destroyed"}
          <button type="button" onclick={peel}>Next · Peel sticker</button>
        {/if}
        {#if task.kind === "mark" && task.city !== "warsaw" && task.sticker === "control-center" && step === "filed"}
          <button type="button" onclick={followCenter}>Next · Bug</button>
        {/if}
        {#if task.kind !== "inventory"}
          <div class="cases">
            Restore
            {#each steps as position (position)}
              <button type="button" aria-pressed={step === position} onclick={() => replay(task, view, position)}>{position}</button>
            {/each}
          </div>
        {/if}
      {/if}
    </header>
    <div class={['desk', { rehearsal: !!scenario }]} bind:this={surface} data-debug-stage style:background-image={`url(${desk})`}>
      {#await fonts then}
        {#key revision}
          {#if scenario}
            {#if pending?.t === "door14-briefcase"}
              <Briefcase {view} {palette} initial oncommand={readonly ? undefined : send} />
            {:else}
              <div class="result">
                <h2>{view.campaign.monthName} · {view.phase}</h2>
                {#if view.game?.upkeep}<p>Budget · {view.game.upkeep.budget}</p>{/if}
                {#if campaign.door19BonusPending}<p>Bonus held for next budget</p>{/if}
                {#if campaign.door24CounterSurvPending}<p>Placements held · {campaign.door24CounterSurvPending}</p>{/if}
                {#if pending?.t === "place-counter-surveillance"}
                  <p>Remaining · {pending.remaining}</p>
                  <div class="targets">
                    {#each placements as option (option.key)}
                      <button type="button" disabled={readonly} onclick={() => send(option.command)}>{option.label}</button>
                    {/each}
                  </div>
                {:else}
                  <Briefcase {view} {palette} oncommand={readonly ? undefined : send} />
                  {#if view.phase === "upkeep" && campaign.door14State === "ignored"}
                    <button type="button" disabled={readonly} onclick={() => project(finishBudget(world))}>Finish upgrades for all → Lobby</button>
                  {:else if start && campaign.door19BonusPending}
                    <button type="button" disabled={readonly} onclick={() => project(nextBudget(world))}>Simulate to next budget</button>
                  {:else if start && campaign.door24CounterSurvPending}
                    <button type="button" disabled={readonly} onclick={() => start && send(start.command)}>Start next attempt</button>
                  {/if}
                {/if}
              </div>
            {/if}
          {:else}
            <GameBox {view} {task} {palette} step={step ?? (dropNext ? steps[0] : undefined)}
              oncomplete={readonly ? undefined : advance} />
          {/if}
        {/key}
      {/await}
    </div>
  </div>
  <aside data-debug-fixture aria-label="Package registry">
    <h2>Keypad stickers</h2>
    <p>Open 0006 to number the City deck once. Restore delivery to skip the transfer.</p>
    <select aria-label="City edition" bind:value={prints.player}>
      {#each Object.entries(editions) as [value, title] (value)}<option {value}>{title}</option>{/each}
    </select>
    <button type="button" onclick={() => stage({ kind: "box", id: "0006" })}>Open 0006</button>
    <h2>City stickers</h2>
    <p>Keep earlier marks. A Bug goes on a Control Center. Quarantine retires the named card before its sticker.</p>
    <div class="cases">
      <button type="button" onclick={() => quarantine("cairo", 1)}>Quarantine Cairo</button>
      <button type="button" onclick={() => quarantine("shanghai", 2)}>Quarantine Shanghai</button>
    </div>
    <div class="cases">
      <button type="button" onclick={() => mark("santiago", "control-center")}>Santiago · Center → Bug</button>
      <button type="button" onclick={() => mark("warsaw", "control-center")}>Warsaw · Center only</button>
      <button type="button" onclick={() => mark("warsaw", "bug")}>Warsaw · Bug existing center</button>
      <button type="button" onclick={() => mark("lima", "control-center")}>Lima · Crowded center → Bug</button>
    </div>
    <h2>Briefcase · January debrief</h2>
    <div class="cases">
      {#each fundingCases as item (item.label)}
        <button type="button" aria-pressed={scenario === item} onclick={() => rehearse(item)}>{item.label}</button>
      {/each}
    </div>
    <h2>Last addition · issued cards</h2>
    <div class="cases">
      {#each openings.filter(item => labelsFor(item).length) as item (item.id)}
        <button type="button" onclick={() => last(item)}>{origin(item)} last</button>
      {/each}
    </div>
    <h2>Inventory · staged views</h2>
    <p>Preview on hover, open on click. Count only disclosed contents in filters.</p>
    <div class="cases">
      <button type="button" onclick={() => stage(inventory)}>New box</button>
      <button type="button" onclick={() => fixture(inventory, "december-sabik")}>Opened 0005</button>
      <button type="button" onclick={() => fixture(inventory, "december-cia", { destroyedBox0005: true })}>Crushed 0005</button>
      <button type="button" onclick={() => fixture(inventory, "lobby", { openedDoors: ["14"], door14State: "ignored" })}>Ignored · lobby</button>
      <button type="button" onclick={() => fixture(budget, "january-upkeep", { openedDoors: ["14"], door14State: "pending" })}>Current budget</button>
      <button type="button" onclick={() => stage(budget)}>Next budget</button>
      <button type="button" onclick={() => fixture(budget, "lobby", { openedDoors: ["14", "19"], door14State: "opened-19", door19BonusPending: true })}>Held bonus</button>
      <button type="button" onclick={() => fixture(surveillance, "lobby", { openedDoors: ["14", "24"], door14State: "blown-24", door24CounterSurvPending: 6 })}>Placement pending</button>
      <button type="button" onclick={() => fixture(inventory, "lobby", { openedDoors: ["30", "42", "43"], availableCounterSurveillance: 0, availableTunnels: 0, availableChronicInfections: 0 })}>Spent stickers</button>
      <button type="button" onclick={() => fixture({ kind: "door", id: "41" }, "lobby", { pearlOpenedDoors: [1, 8] })}>Room found</button>
    </div>
    <h2>Trial exposure</h2>
    <div class="cases">
      Intensity
      {#each intensities as level (level)}
        <button type="button" aria-label={`Intensity ${level}`} aria-pressed={intensity === level} onclick={() => stock(level)}>{level}</button>
      {/each}
    </div>
    <div class="cases">
      Unused cards
      {#each [1, 2, 3, 4] as count (count)}
        <button type="button" aria-label={`Unused cards · ${count}`} aria-pressed={task.kind === "destroy" && task.item === "blanks" && task.count === count}
          onclick={() => blanks(count)}>{count}</button>
      {/each}
    </div>
    {#if task.kind === "expose"}
      {const card = $derived(infection(task.city, task.intensity))}
      <details>
        <summary>Infection rules</summary>
        <a href={`/debug/originals?id=${encodeURIComponent(card.source)}`}>Original stock ↗</a>
        <p>{inspectionCopy(card, false)}</p>
      </details>
    {/if}
    <div class="cases">
      {#each pack.cities as city (city.id)}
        <button type="button" aria-pressed={task.kind === "expose" && task.city === city.id}
          onclick={() => stage({ kind: "expose", city: city.id, intensity })}>{city.name}</button>
      {/each}
    </div>
    <h2>Destruction</h2>
    <p>Retire a finished month together. For a retry, keep every objective the debrief leaves in play.</p>
    <div class="cases">
      <button type="button" onclick={() => replay(objectiveLoss(objectives), june)}>June · All objectives</button>
      <button type="button" onclick={() => replay(objectiveLoss(objectives.slice(2)), june)}>June · Replace one</button>
      {#each losses as item (item.label)}
        <button type="button" onclick={() => replay(item, item.item === "restrictions" ? november : item.item === "card" ? revealed : projection())}>{item.label}</button>
      {/each}
      <button type="button" onclick={() => stage({ kind: "destroy", item: "card", ref: "legacy/09-11", label: "Sealed card" })}>Unread Relapse</button>
      <button type="button" onclick={() => stage({ kind: "destroy", item: "card", ref: "operations/70", label: "Operations 70" })}>Unread Operations 70</button>
    </div>
    <h2>Compartments & pockets</h2>
    <p>Lift the lid and tray, pull the tab or peel a seal. Release early or press Esc to cancel. A click also completes the step.</p>
    {#each openings as item (item.id)}
      <article>
        <button type="button" onclick={() => stage(item)}>
          <strong>{origin(item)} {item.kind === "box" ? BOX_METADATA[item.id].title : ""}</strong>
          {#each contents(item) as piece, i (i)}
            <span>{piece.label} → {DESTINATIONS[piece.to]}</span>
          {/each}
        </button>
        <details>
          <summary>Archive</summary>
          {#each (item.kind === "box" ? pack.boxArchive[item.id] : pack.doorArchive[item.id]) as text, index (index)}
            <p>{text}</p>
          {/each}
        </details>
      </article>
    {/each}
  </aside>
</main>

<style>
  main { height: 100%; display: grid; grid-template-columns: minmax(0, 1fr) 23rem; }
  .work { display: grid; grid-template-rows: auto minmax(0, 1fr); }
  header, .cases { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
  header, aside { padding: var(--space-3); }
  aside { overflow-y: auto; background: var(--surface-chrome); }
  .desk { background-size: cover; }
  .desk.rehearsal { display: grid; place-items: center; }
  .result { display: grid; justify-items: center; gap: var(--space-3); background: var(--surface-chrome); padding: var(--space-5); }
  .targets { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--space-1); }
  button:disabled { opacity: 0.6; }
  h2 { font-size: var(--font-size-sheet-title); margin: var(--space-2) 0; }
  button, select, summary { cursor: pointer; background: var(--surface-desk); padding: var(--space-1) var(--space-2); font-size: var(--font-size-label); }
  button:hover, summary:hover, button[aria-pressed=true] { color: var(--signal-attention); }
  aside .cases { margin-block: var(--space-2); }
  article { margin-bottom: var(--space-2); }
  article button, article span { display: block; width: 100%; text-align: left; }
  strong { color: var(--signal-attention); font-size: var(--font-size-body); }
  summary { color: var(--ink-muted); }
  p { white-space: pre-line; margin: var(--space-3); }
  output { margin-left: auto; }
</style>
