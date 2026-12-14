<script lang="ts">
  import { pack, type RegionId, type CityId } from "@repo/game";
  import { cityOutline, paintCityBadge } from "#lib/board/cityBadge.ts";
  import { CITY_POS } from "#lib/board/mapData.ts";
  import { loadMapBase } from "#lib/board/mapBase.ts";
  import { paintMap, puckAtlas } from "#lib/board/mapTexture.ts";
  import { readPalette } from "#lib/scene/palette.ts";
  import { citySignals, beaconDefaults, beaconTreatment, type CitySignal, type BeaconPreset } from "#lib/symbols/beacon.ts";
  import Beacon from "#lib/symbols/Beacon.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { beaconIntents, beaconMotions, beaconPolygon, beaconTones, beaconPath, type BeaconShape, type BeaconIntent, type BeaconTone, type BeaconMotion } from "#lib/symbols/beacon.ts";

  const palette = readPalette();
  const labels: Record<CitySignal, string> = {
    legal: "Legal destination", hover: "City hover", card: "Card hover", target: "Objective",
    "chance-low": "Draw below 20%", "chance-mid": "Draw 20–49%", "chance-high": "Draw 50%+",
    legalAgents: "Legal + agents", legalCubes: "Legal + cubes", legalBoth: "Legal + both",
    agents: "Three agents", cubes: "Three cubes", primed: "Both at limit",
    incident: "Incident", outbreak: "Outbreak", both: "Both risks",
  };
  const examples = {
    ...labels, resolved: "Action resolved", lesson: "Lesson", satellite: "Satellite",
    activeStand: "Active stand", pawn: "Select player", van: "Select team", eye: "Surveillance",
    threatRate: "Threat rate", payment: "Payment card", deck: "Draw pile", nextAction: "Action button",
    tablePing: "Table ping", interfacePing: "Interface ping", shockwave: "Shockwave", group: "City cluster",
    availableAction: "Optional action", urgentAction: "Urgent action", radialAction: "Radial action",
    lowSupply: "Low supply", incidentAlarm: "Incident alarm", selected: "Selected", inspect: "Inspect", pieceFocus: "Piece focus",
  } satisfies Record<BeaconPreset | "resolved" | "pawn" | "van" | "eye" | "payment" | "deck" | "group", string>;
  type Example = keyof typeof examples;
  const extraPresets = {
    resolved: "hover", pawn: "nextAction", van: "nextAction", eye: "hover", payment: "nextAction", deck: "nextAction", group: "legal",
  } satisfies Record<Exclude<Example, BeaconPreset>, BeaconPreset>;
  const shapes = ["city", "circle", "ellipse", "box", "polygon", "path", "group"] as const;
  type Shape = typeof shapes[number];
  const intents = Object.keys(beaconIntents) as BeaconIntent[];
  const polygon = beaconPolygon([[5, 9], [95, 9], [95, 90], [50, 66], [5, 90]]);
  let region = $state<RegionId>("europe");
  let selected = $state<Example>("legal");
  let kind = $state<Shape>("city");
  let intent = $state<BeaconIntent>("highlight");
  let tone = $state<BeaconTone>("attention");
  let motion = $state<BeaconMotion>("sweep");
  let continuous = $state(true);
  let intensity = $state(beaconDefaults.intensity);
  let turns = $state(2);
  let speed = $state(1);
  let gap = $state(beaconDefaults.gap);
  let width = $state(beaconDefaults.width);
  let glow = $state(beaconDefaults.glow);
  let radius = $state(beaconDefaults.radius);
  let size = $state(88);
  let custom = $state(false);
  let color = $state(palette.classified);
  let split = $state(false);
  let secondary = $state(palette.medusa);
  let dashed = $state(false);
  let revision = $state(0);
  let still = $state(false);
  let backdrop = $state<"Map" | "Paper" | "Dark">("Map");
  const surfaceName = $derived(backdrop === "Map" && kind !== "city" ? "Paper" : backdrop);
  const onMap = $derived(surfaceName === "Map");
  let visible = $state(true);
  let inspecting = $state(false);
  const cities: Record<RegionId, CityId> = {
    "north-america": "atlanta", "south-america": "lima", europe: "paris",
    asia: "bangkok", africa: "lagos", "pacific-rim": "manila",
  };
  const city = $derived(cities[region]);
  const map = Promise.all([loadMapBase(), document.fonts.ready]).then(([base]) => {
    const { sheet, pucks } = paintMap(palette, base, 2);
    const ctx = sheet.getContext("2d")!;
    pack.cities.forEach(({ id }, index) => {
      const at = CITY_POS[id];
      const cell = puckAtlas.center(index);
      ctx.drawImage(pucks, (cell.x - 32) * 2, (cell.y - 32) * 2, 128, 128, at.x - 32, at.y - 32, 64, 64);
    });
    return sheet;
  });
  function crop(node: HTMLCanvasElement, sheet: HTMLCanvasElement, place: CityId, diameter: number) {
    const draw = () => {
      const { x, y } = CITY_POS[place];
      node.width = node.clientWidth * 2;
      node.height = node.clientHeight * 2;
      const scale = 56 / diameter;
      const w = node.width * scale;
      const h = node.height * scale;
      node.getContext("2d")!.drawImage(sheet, x * 2 - w / 2, y * 2 - h / 2, w, h, 0, 0, node.width, node.height);
    };
    const resize = new ResizeObserver(draw);
    resize.observe(node);
    draw();
    return () => resize.disconnect();
  }
  let path = $state("M5 5H95V41H60V95H5Z");
  let badge = $state<HTMLCanvasElement>();
  let label = $state<HTMLSpanElement>();
  let token = $state<HTMLSpanElement>();
  let includeLabel = $state(true);
  let includeToken = $state(true);
  let offset = $state(0);
  let across = $state(103);
  const targets = $derived([
    ...(badge ? [{ element: badge, shape: cityOutline(region) }] : []),
    ...(label && includeLabel ? [label] : []),
    ...(token && includeToken ? [token] : []),
  ]);
  const customShape = $derived.by(() => {
    if (kind !== "path") return;
    try {
      return beaconPath(path);
    } catch { return; }
  });
  const shape: BeaconShape = $derived(kind === "city" ? cityOutline(region) : kind === "polygon" ? polygon : kind === "path" ? customShape ?? "box" : kind === "group" ? "box" : kind);
  const white = getComputedStyle(document.documentElement).getPropertyValue("--surface-sticker").trim();
  const settings = $derived({ intent, tone, color: custom ? color === white ? "var(--surface-sticker)" : color : undefined, secondary: split ? secondary : undefined,
    motion: still ? "still" as const : motion, intensity, turns: continuous ? undefined : turns, speed, gap, width, glow, dashed, radius });
  const preview = $derived(inspecting && kind === "city" ? { ...citySignals.hover, motion: still ? "still" as const : undefined } : settings);
  function paint(canvas: HTMLCanvasElement, id: RegionId) {
    const ctx = canvas.getContext("2d")!;
    ctx.reset();
    paintCityBadge(ctx, palette, id, "allied", 112, 112, 224);
  }
  function useIntent(next: BeaconIntent) {
    intent = next;
    continuous = true;
    intensity = beaconDefaults.intensity;
    ({ motion, tone } = beaconIntents[next]);
    custom = split = dashed = false;
    speed = 1;
    revision++;
  }
  function choose(key: Example) {
    still = false;
    visible = true;
    selected = key;
    kind = "city";
    const item = beaconTreatment(key in extraPresets ? extraPresets[key as keyof typeof extraPresets] : key as BeaconPreset);
    useIntent(item.intent);
    ({ motion, tone, gap, width, radius, glow, intensity } = item);
    size = key in citySignals ? 88 : 108;
    function ink(variable: string) {
      return getComputedStyle(document.documentElement).getPropertyValue(variable.slice(4, -1)).trim();
    }
    if (item.color) { custom = true; color = ink(item.color); }
    if (item.secondary) { split = true; secondary = ink(item.secondary); }
    dashed = !!item.dashed;
    if (key in citySignals) return;
    if (key === "group" || key === "eye") {
      kind = "group";
      includeLabel = key === "group";
      includeToken = true;
      offset = key === "eye" ? -36 : 0;
      across = key === "eye" ? 32 : 103;
    }
    else if (["satellite", "activeStand", "threatRate", "pieceFocus"].includes(key)) kind = "ellipse";
    else if (["payment", "nextAction", "deck", "interfacePing", "selected", "inspect", "availableAction", "urgentAction", "radialAction", "lowSupply", "incidentAlarm"].includes(key)) kind = "box";
    else if (key !== "resolved") kind = "circle";
  }
</script>

<main>
  <section class="bench">
    <div class="toolbar"><h2>{onMap ? pack.cityById[city].name : kind === "group" ? "City cluster" : examples[selected]}</h2>
      {#each (["Map", "Paper", "Dark"] as const) as surface}
        <button aria-pressed={surfaceName === surface} onclick={() => { backdrop = surface; if (surface === "Map") kind = "city"; }}>{surface}</button>
      {/each}
      <button aria-pressed={!visible} onclick={() => visible = !visible}>{visible ? "Hide" : "Show"}</button>
      <button aria-pressed={still} onclick={() => still = !still}>Static</button>
      <button class="replay" onclick={() => { visible = true; still = false; revision++; }}>Replay all</button>
    </div>
    <div class="stage" class:paper={backdrop !== "Dark"} data-debug-stage style:--size={size + "px"}>
      {#if onMap}
        {#await map then sheet}
          <canvas class="map" aria-label={pack.cityById[city].name} {@attach node => crop(node, sheet, city, size)}></canvas>
        {/await}
      {/if}
      {#if kind === "group"}
        <div class="cluster">
          <canvas bind:this={badge} width="224" height="224" {@attach node => paint(node, region)}></canvas>
          {#if includeLabel}<span class="name" bind:this={label}>{palette.region[region].label}</span>{/if}
          {#if includeToken}<span class="token" bind:this={token} style:top={offset + "px"} style:left={across + "%"}><InlineSymbol id="surveillance" size="xl" /></span>{/if}
          {#if visible}{#key revision}<Beacon {targets} {...settings} />{/key}{/if}
        </div>
      {:else if kind === "path" && !customShape}
        <strong>Enter a closed SVG path in a 100 × 100 square.</strong>
      {:else}
        <div class="subject" onpointerenter={() => inspecting = true} onpointerleave={() => inspecting = false} class:wide={kind === "ellipse" || (kind === "box" && !["payment","deck"].includes(selected))} class:tall={kind === "box" && ["payment","deck"].includes(selected)}>
          {#if kind === "city" && !onMap}
            <canvas width="224" height="224" {@attach node => paint(node, region)}></canvas>
          {:else if kind === "box" || kind === "circle" || kind === "ellipse"}
            <span class="sample" style:border-radius={kind === "box" ? radius + "px" : "50%"}>
              {#if selected === "eye"}<InlineSymbol id="surveillance" size="xl" />
              {:else if selected === "van"}<InlineSymbol id="van-allied" size="xl" />
              {:else if selected === "threatRate"}2
              {:else if selected === "nextAction" || selected === "interfacePing"}Done
              {:else if selected === "payment" || selected === "deck"}Paris
              {:else}<InlineSymbol id="action" size="xl" />{/if}
            </span>
          {/if}
          {#if visible}{#key revision}<Beacon {shape} {...preview} />{/key}{/if}
        </div>
      {/if}
    </div>
    <div class="regions">
      {#each pack.regions as id}
        <button aria-pressed={region === id} onclick={() => { region = id; if (kind !== "group") kind = "city"; revision++; }}>
          <span class="badge"><canvas width="224" height="224" {@attach node => paint(node, id)}></canvas>
            {#if visible}{#key revision}<Beacon shape={cityOutline(id)} {...settings} />{/key}{/if}
          </span>{palette.region[id].label}
        </button>
      {/each}
    </div>
    <p aria-live="polite">{#if kind === "city"}Hover the center badge to try focus over the current border. Move away to restore it.
      {:else if kind === "group"}Move the token or toggle parts to redraw the perimeter.
      {:else if kind === "path"}Use a closed SVG path in a 100 × 100 square.
      {:else}Choose an intent, then adjust its motion and ink. Replay restarts the animation.{/if}</p>
    <h3>Situation presets</h3>
    <div class="cases">
      {#each Object.keys(examples) as key}
        {@const example = key as Example}
        <button aria-pressed={selected === key} onclick={() => choose(example)}>{examples[example]}</button>
      {/each}
    </div>
  </section>
  <section class="controls">
    <h3>Outline</h3>
    <div class="cases">{#each shapes as value}<button aria-pressed={kind === value} onclick={() => { kind = value; revision++; }}>{value}</button>{/each}</div>
    {#if kind === "group"}
      <label><input type="checkbox" bind:checked={includeLabel} />Label</label>
      <label><input type="checkbox" bind:checked={includeToken} />Token</label>
      <label>Token X<input type="range" min="-90" max="160" bind:value={across} />{across}%</label>
      <label>Token Y<input type="range" min="-70" max="100" bind:value={offset} />{offset}</label>
    {:else if kind === "path"}<label>SVG path<input type="text" bind:value={path} /></label>{/if}
    <h3>Intent</h3>
    <div class="cases">{#each intents as value}<button aria-pressed={intent === value} onclick={() => useIntent(value)}>{value}</button>{/each}</div>
    <h3>Motion</h3>
    <div class="cases">{#each beaconMotions as value}<button aria-pressed={motion === value} onclick={() => { motion = value; }}>{value}</button>{/each}</div>
    <label>Speed<input type="range" min="0.25" max="4" step="0.25" bind:value={speed} />{speed}×</label>
    <label>Intensity<input type="range" min="0" max="1" step="0.01" bind:value={intensity} />{Math.round(intensity * 100)}%</label>
    <label><input type="checkbox" bind:checked={continuous} />Continuous</label>
    {#if !continuous}<label>Cycles<input type="range" min="1" max="10" bind:value={turns} />{turns}</label>{/if}
    <h3>Ink</h3>
    <div class="cases">{#each beaconTones as value}<button aria-pressed={!custom && tone === value} onclick={() => { tone = value; custom = false; }}>{value}</button>{/each}</div>
    <div class="cases">
      <label><input type="checkbox" bind:checked={custom} />Custom<input type="color" bind:value={color} oninput={() => custom = true} /></label>
      <label><input type="checkbox" bind:checked={split} />Split<input type="color" bind:value={secondary} oninput={() => split = true} /></label>
      <label><input type="checkbox" bind:checked={dashed} />Dashes</label>
    </div>
    <label>Size<input type="range" min="32" max="150" bind:value={size} />{size}</label>
    <label>Stroke<input type="range" min="1" max="8" step="0.5" bind:value={width} />{width}</label>
    <label>Gap<input type="range" min="0" max="14" step="0.5" bind:value={gap} />{gap}</label>
    <label>Glow<input type="range" min="0" max="16" bind:value={glow} />{glow}</label>
    {#if kind === "box"}<label>Corner<input type="range" min="0" max="40" bind:value={radius} />{radius}</label>{/if}
  </section>
</main>

<style>
  main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(22rem, 32%); gap: var(--space-4); padding: var(--space-4); font-size: var(--font-size-label); }
  .toolbar, .cases, label { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-1-5); }
  h2 { margin-right: auto; font-weight: 600; font-size: var(--font-size-overlay-title); font-family: var(--font-display); }
  p { margin-top: var(--space-3); color: var(--ink-muted); }
  h3 { margin: var(--space-4) 0 var(--space-2); color: var(--ink-muted); text-transform: uppercase; letter-spacing: .08em; }
  .controls h3:first-child { margin-top: 0; }
  button { padding: var(--space-1-5) var(--space-2-5); background: var(--surface-chrome); cursor: pointer; text-transform: capitalize; border: 1px solid transparent; }
  button:hover, button[aria-pressed=true] { border-color: var(--signal-attention); color: var(--signal-attention); }
  button.replay { background: var(--signal-attention); color: var(--ink-paper); }
  label { margin-top: var(--space-2); font-variant-numeric: tabular-nums; }
  input { accent-color: var(--signal-attention); }
  input[type=range] { flex: 1; margin-left: auto; min-width: 6rem; }
  input[type=text] { background: var(--surface-chrome); padding: var(--space-2); flex: 1; }
  input[type=color] { width: 2.5rem; }
  .map { position: absolute; inset: 0; height: 100%; }
  .stage { position: relative; margin: var(--space-3) 0; display: grid; place-items: center; height: 18rem; background: var(--surface-map-ocean); }
  .stage.paper { background: var(--surface-manila); color: var(--ink-paper); }
  .cluster, .subject, .badge { display: block; position: relative; width: var(--size); aspect-ratio: 1; }
  .wide { aspect-ratio: 2.5; }
  .tall { aspect-ratio: .72; }
  .token, .name, .sample { background: var(--surface-desk); color: var(--surface-manila); display: grid; place-items: center; }
  .sample { position: absolute; inset: 0; }
  .token { position: absolute; width: 2.4rem; height: 2.4rem; border-radius: 50%; }
  .name { position: absolute; top: 100%; left: 50%; translate: -50% 0; white-space: nowrap; padding: var(--space-1) var(--space-2); }
  canvas { width: 100%; display: block; }
  .regions { display: grid; grid-template-columns: repeat(6, 1fr); gap: var(--space-1); }
  .regions button { display: grid; justify-items: center; gap: var(--space-3); padding: var(--space-4) 0 var(--space-1-5); }
  .badge { width: 3.5rem; }
  @media (max-width: 70rem) { main { grid-template-columns: 1fr; } }
</style>
