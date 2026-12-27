<script lang="ts">
  import { keypadsIssued, provideKeypads } from "#lib/cards/editions.ts";
  import { provideGuide } from "#lib/tutorial/guide.svelte.ts";
  import { assessmentScore, createMilestoneScenario, MILESTONES, pack, viewFor, type MilestoneId, type PlayerView } from "@repo/game";
  import { referenceForSeat, referenceStickers } from "#lib/cards/catalog.ts";
  import { rememberVote } from "@stefan.inc/boardgame-engine/svelte";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import PlayingCard, { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { loadCardStock, PrintFailures } from "#lib/cards/print.ts";
  import AssessmentSlip from "#lib/files/AssessmentSlip.svelte";
  import ReadingsArchive from "#lib/story/ReadingsArchive.svelte";
  import FieldFiles from "#lib/files/FieldFiles.svelte";
  import GameBox from "#lib/packages/GameBox.svelte";
  import { pages } from "#lib/files/manual.ts";
  import { legacy, pendingFile, reports, reserve } from "#lib/files/documents.ts";
  import type { FieldFilesProps, FileAnswer } from "#lib/game/surfaces.ts";
  import { readPalette } from "#lib/scene/palette.ts";
  import { replacementObjectives } from "#lib/story/digital.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import { fresh, milestone, stage, submit, timeline, type Step } from "./fixtures.ts";

  type Section = FieldFilesProps["section"];
  const palette = readPalette();
  const desk = deskBackdropUrl(palette);
  const failures = new PrintFailures();
  const stock = loadCardStock(failures);
  const sources = new Map(referenceStickers.map(({ source }) => [source.id, source]));
  const party = createMilestoneScenario("prologue-play", { seed: 42, playerCount: 4 }).state.world;
  let viewer = $state("p2");
  let opened = $state<string[]>([]);
  const staged = $derived.by(() => {
    const next = structuredClone(viewFor(party, viewer));
    const c = next.campaign;
    c.readings = [];
    for (const source of sources.values()) {
      if (!opened.includes(source.id)) continue;
      if (source.kind === "box") c.openedBoxes.push(source.id);
      else c.openedDoors.push(source.id);
    }
    return next;
  });
  function references(player = viewer) {
    viewer = player;
    present(staged, "manual", "Staged · No reading history");
  }
  const modes: Section[] = ["decision", "intelligence", "personnel", "manual", "reserve"];
  const full = milestone("finished-cia");
  full.campaign.unlockedEvents = pack.events.map(i => i.id);
  full.campaign.reserve = {
    events: [...full.campaign.unlockedEvents], satellites: [...pack.regions], sealedSatellite: false,
    infections: pack.cities.map(({ id }) => ({ id, city: id, startingIntensity: 1 })),
  };
  full.campaign.availableAssets = pack.assets.map(i => i.id);
  full.campaign.availableLiabilities = pack.liabilities.map(i => i.id);
  full.campaign.restrictions = pack.restrictions.map(i => i.id);
  full.campaign.openedDoors.push("43");
  full.campaign.discretionaryBudgetBoxesLeft = 2;
  if (full.game) {
    full.game.pickedEvents = [];
    full.game.activeRestrictions = [];
    full.game.supplies.symptoms = [...pack.symptomNames];
    full.game.playerDiscard = [];
    for (const seat of full.game.seats) full.game.players[seat].hand = [];
  }
  const collection = reserve(full);
  const notes = [
    ...pack.rulebookClarifications.map(n => ({ ...n, ref: n.id })),
    ...Object.entries(pack.recordClarifications).flatMap(([ref, entries]) => entries.map(n => ({ ...n, ref }))),
  ];

  let history = $state(fresh());
  let step = $state<Step>("01-05");
  let archive = $state(false);
  let section = $state<Section>("decision");
  let view = $state.raw<PlayerView>(viewFor(stage(fresh(), "01-05", true), "p1"));
  provideGuide(() => view.campaign);
  provideKeypads(() => keypadsIssued(view.campaign));
  let readonly = $state(false);
  let closed = $state(false);
  let status = $state("Legacy 01-05");
  let epoch = $state(0);
  let rejected = $state<number>();
  let group = $state(false);
  let tally = $state(false);
  const score = $derived(assessmentScore(view.campaign, "legacy/" + step));
  let ballot = $state.raw<FileAnswer>();
  let workbench = $state<HTMLElement>();
  rememberVote(() => workbench, () => ballot, false);
  let peerCopy = $state<0 | 1 | null>(1);
  const decision = $derived(pendingFile(view));
  const copies = $derived(decision?.t === "file-report" ? decision.options : undefined);
  const peer = $derived.by((): FileAnswer | undefined => {
    switch (decision?.t) {
      case "file-report": return peerCopy === null ? undefined : { t: decision.t, chosen: decision.options[peerCopy] };
      case "psych-questions": return {
        t: decision.t,
        answers: Object.fromEntries(decision.questions.map(q => [q.number, q.kind === "agree-disagree" ? "DISAGREE" : 5])),
      };
      case "transmission-report": return { t: decision.t, method: "waterborne" };
      case "deployment-report": return { t: decision.t, answer: "pollen" };
    }
  });

  const proposals = $derived(group && peer
    ? [{ name: view.table.seats[1]!.name, color: passportForSeat(view, view.table.seats[1]!.seat), answer: peer }] : []);

  function present(next: PlayerView, mode: Section, label: string) {
    archive = false;
    view = next;
    tally = false;
    section = mode;
    status = label;
    rejected = undefined;
    ballot = undefined;
    peerCopy = 1;
    closed = false;
    epoch++;
  }

  function show(target: Step, pending = false) {
    step = target;
    const prepared = stage(history, target, pending);
    const mode = pending ? "decision" : prepared.campaign.personnelFile.at(-1)?.id === "legacy/" + target ? "personnel" : "intelligence";
    const number = target === 113 && history.alternate ? 198 : target;
    present(viewFor(prepared, "p1"), mode, typeof target === "number" ? "Debrief " + number : "Legacy " + target);
  }

  function answer(value: FileAnswer) {
    const world = stage(history, step, true);
    submit(world, value);
    history.choices[step] = value;
    history.omit = history.omit.filter(i => i !== step);
    const receipt = value.t === "psych-questions" ? Object.values(value.answers).join(", ") :
      value.t === "file-report" ? "Operations " + value.chosen :
      value.t === "deployment-report" ? reports[value.t][value.answer] : reports[value.t][value.method];
    present(viewFor(world, "p1"), value.t === "psych-questions" ? "personnel" : "intelligence", "Filed · " + receipt);
    if (value.t === "file-report") rejected = world.campaign.destroyedOpsCards.at(-1);
  }

  function replacement(number: number, postgame = false) {
    const r = full.campaign.readings.find(entry => entry.ref === "operations/" + number);
    if (!r) throw new Error("Missing replacement reading " + number);
    const next = milestone(postgame ? "august-soviet" : "lobby");
    if (postgame) {
      next.phase = "postgame";
      step = "08-10";
      next.game!.pendingTop = { t: "deployment-report", cardId: "legacy/08-10" };
    }
    Object.assign(next.campaign, { readings: [r], readingsCount: 1, month: r.month, attempt: postgame ? 1 : 2 });
    present(next, "reserve", r.title);
  }

  function incoming() {
    const next = structuredClone(view);
    const c = next.campaign;
    const intro = full.campaign.readings[0]!;
    c.readings.push({ ...intro, id: ++c.readingsCount, month: c.month });
    archive = false;
    view = next;
    status = "Reading " + c.readingsCount;
  }

  function activeOrders(left: number | null, alone = false) {
    const next = structuredClone(full);
    next.game!.activeRestrictions = alone ? [] : [...next.campaign.restrictions];
    next.game!.ignoredRestrictionsThisTurn = alone ? [] : ["erratic"];
    next.campaign.helpFromSabikBoxesLeft = left;
    present(next, "operations", alone ? "Only Help from Sabik" : "Active restrictions · Erratic ignored this turn");
  }

  function at(id: MilestoneId, mode: Section = section === "decision" ? "manual" : section) {
    present(milestone(id), mode, id);
  }

  function lateFebruary() {
    const next = milestone("february-play");
    next.campaign.rules.push("F");
    next.campaign.attempt = 2;
    present(next, "manual", "Staged · Rule F before B");
  }

  function discoveredRooms() {
    const next = milestone("september-pearl");
    for (const room of ["pearl-loading-dock", "pearl-records-room"] as const) {
      next.campaign.pearlOpenedDoors.push(pack.roomById[room].pearlDoor!);
    }
    present(next, "manual", "Staged · Dock and Records Room");
  }

  function empty() {
    const projected = milestone("december-cia");
    Object.assign(projected.campaign, {
      availableAssets: [], availableLiabilities: [], availablePermanentSafehouses: 0, availableCounterSurveillance: 0,
      availableTunnels: 0, availableContaminationStickers: 0, availableChronicInfections: 0, unlockedEvents: [],
    });
    projected.campaign.reserve = { events: [], infections: [], satellites: [], sealedSatellite: false };
    projected.game!.supplies.symptoms = [];
    present(projected, "reserve", "Spent reserve");
  }
</script>

<main bind:this={workbench}>
  <div class="work">
    <header>
      {#each modes as mode (mode)}
        <button type="button" aria-pressed={!archive && section === mode} onclick={() => { archive = false; section = mode; closed = false; rejected = undefined; tally = false; }}>{mode}</button>
      {/each}
      <button type="button" aria-pressed={archive} onclick={() => archive = true}>Readings</button>
      <label><input type="checkbox" bind:checked={readonly} onchange={() => epoch++} /> Read only</label>
      <output>{status}</output>
    </header>
    <div class="desk" data-debug-stage="[data-file-content]" style:background-image={`url(${desk})`}>
      {#if archive}
        <div class="archive" data-file-content><ReadingsArchive campaign={view.campaign} {palette} /></div>
      {:else if tally && score}
        {#key epoch}<AssessmentSlip {score} {palette} />{/key}
      {:else if rejected}
        <GameBox {palette} {view} task={{ kind: "destroy", item: "card", ref: "operations/" + rejected, label: "Operations " + rejected }}
          oncomplete={readonly ? undefined : () => rejected = undefined} />
      {:else if closed}
        <button type="button" onclick={() => closed = false}>Reopen {section}</button>
      {:else}
        {#key epoch}
          <FieldFiles {palette} {view} {section} {ballot} {proposals} solo={!group}
            onanswer={readonly ? undefined : group ? value => ballot = value : answer} onclose={() => closed = true} />
        {/key}
      {/if}
    </div>
  </div>
  <aside aria-label="Archive and staged histories">
    <h2>Field files</h2>
    <p>Keep the printed order. Search only disclosed files and readings. Scroll the full index or jump by month. Open on your own card and keep every issued copy in reach.</p>
    <h2>Evaluation marks</h2>
    <p>Circle each filed answer before announcing the total. Credit only reports the group kept.</p>
    <div class="controls" data-debug-fixture>
      {#each timeline.filter(entry => assessmentScore(view.campaign, "legacy/" + entry.step)) as entry (entry.step)}
        <button type="button" onclick={() => { show(entry.step); tally = true; }}>Score {entry.step}</button>
      {/each}
    </div>
    <h2>Action references · staged</h2>
    <div class="controls" data-debug-fixture>
      <button type="button" onclick={() => references("spectator")}>Spectator</button>
      <button type="button" onclick={() => { opened = [...sources.keys()]; references(); }}>Open all</button>
      <button type="button" onclick={() => { opened = []; references("p2"); }}>Reset</button>
      {#each sources.values() as source (source.id)}
        <label><input type="checkbox" checked={opened.includes(source.id)} onchange={event => {
          opened = event.currentTarget.checked ? [...opened, source.id] : opened.filter(id => id !== source.id);
          references();
        }} />
          {source.kind} {source.id}</label>
      {/each}
    </div>
    {@render printNotice(failures, ".copies button")}
    <div class="copies" data-debug-fixture>
      {#await stock then ready}
        {#each party.table.seats as seat (seat.seat)}
          {const card = $derived(referenceForSeat(passportForSeat(staged, seat.seat), staged.campaign))}
          <button type="button" onclick={() => references(seat.player)}>
            <PlayingCard stock={ready} {card} thumbnail />
          </button>
        {/each}
      {/await}
    </div>
    <h2>Group decision</h2>
    <p>Peer portraits mark proposed answers and report copies. Keep the viewer’s own marks when a peer changes or withdraws a vote.</p>
    <div class="controls">
      <label><input type="checkbox" bind:checked={group} onchange={() => ballot = undefined} /> Wait for group</label>
      {#if group && section === "decision" && (peer || copies)}
        {#if copies}
          {#each ([0, 1] as const) as index (index)}
            <button type="button" aria-pressed={peerCopy === index} onclick={() => peerCopy = index}>Peer files {copies[index]}</button>
          {/each}
          <button type="button" disabled={peerCopy === null} onclick={() => peerCopy = null}>Peer withdraws</button>
        {/if}
        <button type="button" disabled={readonly || !peer} onclick={() => ballot = peer}>Agree with peer</button>
        <button type="button" data-withdraw disabled={readonly || !ballot} onclick={() => ballot = undefined}>Withdraw</button>
        <button type="button" disabled={readonly || !ballot} onclick={() => ballot && answer(ballot)}>Group agrees</button>
      {/if}
    </div>
    <h2>Staged history · seed 42</h2>
    <p>Choose a form, then open a later entry. Unplayed forms use Agree, 3, the first copy, Airborne and We don’t know.</p>
    <div class="controls" data-debug-fixture>
      <button type="button" onclick={lateFebruary}>Late February manual</button>
      <button type="button" onclick={discoveredRooms}>Manual with rooms open</button>
      <button type="button" onclick={incoming}>Receive a reading</button>
      <button type="button" onclick={() => replacement(68, true)}>Postgame replacement</button>
      <button type="button" onclick={() => at("lobby", "intelligence")}>Empty files</button>
      <button type="button" onclick={() => empty()}>Spent reserve</button>
      <button type="button" onclick={() => at("december-cia", "reserve")}>Sixth satellite</button>
      <button type="button" onclick={() => present(full, "reserve", "All reserve items")}>Full reserve</button>
      <button type="button" onclick={() => activeOrders(2)}>All active Operations</button>
      <button type="button" onclick={() => activeOrders(null)}>Restrictions without Help</button>
      {#each [3, 2, 1] as left (left)}
        <button type="button" onclick={() => activeOrders(left, true)}>Help from Sabik alone · {left} left</button>
      {/each}
      <button type="button" onclick={() => { history.omit = [223]; show("06-01"); }}>No May report</button>
      <button type="button" onclick={() => { history.omit = [210, 223, 123]; show("10-05"); }}>No field reports</button>
      <button type="button" onclick={() => { history.omit = ["04-01"]; show("05-06"); }}>Missing transmission</button>
      <button type="button" onclick={() => { history.omit = ["08-10"]; show("12-01"); }}>Missing deployment</button>
      <button type="button" onclick={() => { history.omit = ["05-07", "06-06"]; show("06-07"); }}>Missing Q5–9</button>
      <button type="button" onclick={() => { history.alternate = !history.alternate; show(113); }}>80 via {history.alternate ? "113" : "198"}</button>
      <button type="button" onclick={() => { history.sabik = !history.sabik; show("12-01"); }}>December · {history.sabik ? "CIA" : "Sabik"}</button>
    </div>
    {#each timeline as entry (entry.step)}
      <article>
        <button type="button" data-debug-fixture onclick={() => show(entry.step, entry.decision)}>{entry.step} · {entry.label}</button>
        <details>
          <summary>Source</summary>
          <p>{entry.source}</p>
          {#each entry.supplements as item (item.id)}<p>{item.number} · {item.text}</p>{/each}
          {#if entry.step === "12-01"}<p>{legacy("legacy/sealed-12-01").back}</p>{/if}
          {#if entry.step === 113}<p>198 · {pack.debriefArchive[198]!.fullText}</p>{/if}
        </details>
      </article>
    {/each}
    <h2>Milestones · current file</h2>
    <div class="controls" data-debug-fixture>
      {#each MILESTONES as item (item.id)}
        <button type="button" onclick={() => at(item.id)}>{item.id}</button>
      {/each}
    </div>
    <h2>Evaluation and report outcomes</h2>
    {#each ["03-06", "05-06", "06-01", "06-07", "08-09", "10-05", "12-01", "sealed-12-01", "12-08", "sealed-12-08"] as code (code)}
      {const item = $derived(legacy("legacy/" + code))}
      <details>
        <summary>Legacy {code}</summary>
        <p>{item.front}{"\n"}{item.back}</p>
        {#each item.edges.filter(e => e.targetId.startsWith("debrief/")) as edge (edge.targetId)}
          <p>{edge.targetId} · {pack.debriefArchive[Number(edge.targetId.split("/")[1])]!.fullText}</p>
        {/each}
      </details>
    {/each}
    <h2>Substitute objectives</h2>
    {#each replacementObjectives.values() as { card: item } (item.number)}
      <article>
        <button type="button" data-debug-fixture onclick={() => replacement(item.number)}>Operations {item.number}</button>
        <details><summary>Source</summary><p>{item.text}</p></details>
      </article>
    {/each}
    <h2>Reserve</h2>
    {#each collection as item, i (i)}
      <details>
        <summary>{item.source} · {item.title}</summary>
        <p>{item.text}</p>
        {#each item.stock ?? [] as row (row.name)}<p>{row.name} × {row.count}</p>{/each}
      </details>
    {/each}
    <h2>Field manual · printed order</h2>
    {#each pages as item, i (i)}
      <details>
        <summary>{item.source} · {item.title}</summary>
        {#if item.rule}<p>{pack.ruleByLetter[item.rule].unlockedBy}</p>{/if}
        <p>{item.text}</p>
      </details>
    {/each}
    <h2>Clarifications</h2>
    {#each notes as note, i (i)}
      <details>
        <summary>{note.ref}</summary>
        <p>{note.text}</p>
        <a href={note.source} target="_blank" rel="noreferrer">{note.authority} · {note.attribution} ↗</a>
      </details>
    {/each}
  </aside>
</main>

<style>
  main { display: grid; grid-template-rows: minmax(0, 1fr); grid-template-columns: minmax(0, 1fr) 22rem; height: 100%; }
  .work { min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); min-width: 0; }
  .archive { width: 100%; background: var(--surface-manila); padding: var(--space-3); }
  .desk { background-size: cover; display: grid; place-items: center; grid-template: minmax(0, 1fr) / 1fr; }
  header, .controls { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
  header, aside { padding: var(--space-3); background: var(--surface-chrome); font-size: var(--font-size-label); }
  header button { text-transform: capitalize; }
  output { margin-left: auto; color: var(--signal-positive); }
  button:disabled { opacity: 0.5; }
  button, summary { cursor: pointer; padding: var(--space-1) var(--space-2); background: var(--surface-desk); text-align: left; }
  button:hover, button[aria-pressed=true], summary:hover, a { color: var(--signal-attention); }
  aside { overflow-y: auto; }
  h2 { margin: var(--space-3) 0; font-size: var(--font-size-sheet-title); }
  .controls { margin-bottom: var(--space-4); }
  .copies { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--space-1); }
  article { display: grid; grid-template-columns: 1fr auto; }
  article button { font-weight: 600; }
  article:has([open]) { display: block; }
  article button, details { margin-bottom: var(--space-1); }
  p { margin: var(--space-2) 0; white-space: pre-line; }
  summary { overflow-wrap: anywhere; color: var(--ink-muted); }
</style>
