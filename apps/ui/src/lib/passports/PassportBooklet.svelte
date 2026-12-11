<script lang="ts">
  import {
    AFFILIATIONS,
    booklet,
    pack,
    unseenGear,
    type Affiliation,
    type AgentAppearance,
    type OccupationId,
    type PassportColor,
    type PassportView,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { fitLine } from "./prints.ts";
  import { onMount } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintPassportCover } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import FittingRoom from "./FittingRoom.svelte";
  import PassportIdentityPage from "./PassportIdentityPage.svelte";
  import OccupationSlip from "./OccupationSlip.svelte";
  import Foil from "./Foil.svelte";
  import TravelPages from "./TravelPages.svelte";
  import {
    PASSPORT_PRESETS,
    UNLOCKED_BY_ERA,
    VISA_STAMPS_PER_PAGE,
    burnPipIndex,
    getCoverTrack,
    getAsset,
    getLiability,
    type PassportEra,
    type TravelStamp,
    type CoverPip,
  } from "./passportData.ts";

  export type LiveBookletProps = {
    session: SessionView;
    passport: PassportView;
    tempAlias?: OccupationId | null;
    canScratch?: boolean;
    onscratch: () => void;
    onclose: () => void;
  };
  let {
    palette,
    seat = "green",
    era = "august",
    activeAffiliation = $bindable("allied"),
    coverScratched = $bindable(2),
    contactCrossedOut = $bindable(false),
    chronicInfections = 1,
    showTempAlias = $bindable(false),
    pageMode = $bindable("dossier"),
    extraStamps = [],
    live,
  }: {
    palette: Palette;
    seat?: PassportColor;
    era?: PassportEra;
    activeAffiliation?: Affiliation;
    coverScratched?: number;
    contactCrossedOut?: boolean;
    chronicInfections?: number;
    showTempAlias?: boolean;
    pageMode?: "dossier" | "visas";
    extraStamps?: readonly TravelStamp[];
    live?: LiveBookletProps;
  } = $props();

  const session = $derived(live?.session);
  const view = $derived(session?.view);
  const seatId = $derived(seatForPassport(view ?? null, seat));
  const owner = $derived(view?.table.seats.find((s) => s.seat === seatId)?.player);
  const editable = $derived(!!owner && session?.localPlayers.includes(owner));
  const viewer = $derived(session?.mode === "solo" ? session.localPlayers[0]! : session?.player);
  const active = $derived(seatId && view?.game?.players[seatId]?.activeAlias);
  const unlocked = $derived(
    live ? AFFILIATIONS.filter((a) => live?.passport.aliases[a].created) : UNLOCKED_BY_ERA[era],
  );
  const book = $derived({ color: seat, affiliation: activeAffiliation });
  const roster = $derived(agentRoster[seat]);
  const alias = $derived(roster.aliases[activeAffiliation]);
  const page = $derived(live?.passport.aliases[activeAffiliation]);
  const sample = $derived(live ? null : PASSPORT_PRESETS[seat][activeAffiliation]);
  const wardrobe = $derived(view?.campaign.wardrobe);
  const newItems = $derived(wardrobe && viewer ? unseenGear(wardrobe, viewer) : []);
  const chronic = $derived(live ? live.passport.chronicInfections : chronicInfections);
  const name = $derived(page ? page.name : [roster.given, alias.surname].join(" "));
  const occupation = $derived(page ? page.occupation : alias.occupationId);
  const specialization = $derived(
    page ? page.specialization : era === "january" ? null : sample!.specializationId,
  );
  const track = $derived<readonly CoverPip[]>(
    page
      ? Array.from({ length: page.coverTrackLength }, (_, i) => page!.revealedCoverTrack[i] ?? "empty")
      : getCoverTrack(seat, activeAffiliation),
  );
  const scratched = $derived(page ? page.coverScratched : Math.min(coverScratched, track.length));
  const burned = $derived(page ? page.burned : scratched >= burnPipIndex(track));
  const charges = $state<Record<string, number>>({});
  const assets = $derived(
    page
      ? page.assets.map((a) => ({
          assetId: a.id,
          city: a.city ? pack.cityById[a.city].name : undefined,
          checkedBoxes: a.boxesChecked,
          dead: a.dead,
        }))
      : sample!.assets.map((a) => ({
          ...a,
          dead: contactCrossedOut && getAsset(a.assetId).category === "contact",
          checkedBoxes: charges[seat + activeAffiliation + a.assetId] ?? a.checkedBoxes ?? 0,
        })),
  );
  const liabilities = $derived(
    page ? page.liabilities.map((l) => ({ liabilityId: l.id, region: l.region })) : sample!.liabilities,
  );
  const stamps = $derived.by((): TravelStamp[] => {
    if (sample) return [...sample.stamps, ...extraStamps];
    return booklet(wardrobe!, book).stamps.map(({ city, month, attempt }, i) => {
      const cityInfo = pack.cityById[city];
      return {
        id: city,
        city: cityInfo.name.toUpperCase(),
        region: cityInfo.region,
        date: `${pack.monthNames[month]!.slice(0, 3).toUpperCase()} 62 · ${attempt}`,
        tilt: (((i * 11) % 13) - 6) * 0.035,
        shape: (["box", "round", "hex", "oval"] as const)[i % 4]!,
      };
    });
  });
  const change = $derived(
    editable && view?.viewerSeat === seatId
      ? view.options.find(
          ({ command: c }) =>
            c.type === "ACTION" && c.action.a === "change-alias" && c.action.affiliation === activeAffiliation,
        )?.command
      : null,
  );
  const stock = $derived(stickerPaperTextureUrl(palette));
  const covers = $derived(
    unlocked
      .filter((aff) => aff !== activeAffiliation)
      .map((aff) => {
        const record = roster.aliases[aff];
        return {
          aff,
          src: paintPassportCover(
            palette,
            seat,
            { ...roster, ...record, affiliation: aff },
            { burned: !!live?.passport.aliases[aff].burned },
          ).toDataURL(),
        };
      }),
  );
  let dressing = $state(false);
  let leaf = $state(0);
  const spreads = $derived(Math.max(1, Math.ceil(stamps.length / (2 * VISA_STAMPS_PER_PAGE))));
  const stage = new Stage();
  stage.add("leaf", { lift: 0 });
  onMount(() => attachStageRaf(stage));

  function turn(target: "dossier" | number) {
    pageMode = target === "dossier" ? "dossier" : "visas";
    leaf = typeof target === "number" ? target : 0;
    stage.play({
      name: "Turn passport leaf",
      steps: [
        { move: "leaf", to: { lift: 1 }, ms: 1, ease: "linear" },
        { move: "leaf", to: { lift: 0 }, ms: 240, ease: "settle" },
      ],
    });
  }
  function open(aff: Affiliation) {
    activeAffiliation = aff;
    turn("dossier");
  }
  $effect(() => {
    if (unlocked.length && !unlocked.includes(activeAffiliation)) open(unlocked[0]!);
    if (leaf >= spreads) leaf = spreads - 1;
  });
  function scratch() {
    if (live) live.onscratch();
    else {
      coverScratched++;
      if (coverScratched >= burnPipIndex(track)) showTempAlias = true;
    }
  }
</script>

{#snippet biography(look: AgentAppearance, compact = false)}
  <div
    class="spread"
    class:compact
    style:transform={`perspective(80rem) rotateY(${stage.poses.leaf!.lift! * 12}deg)`}
    {@attach feedback("PassportSpread", () => ({ seat, activeAffiliation, pageMode }))}
  >
    {#if pageMode === "visas" && !compact}
      <TravelPages {palette} {book} {wardrobe} {stamps} index={leaf} />
    {:else}
      <div class="left" class:details={!compact}>
        <PassportIdentityPage {seat} {palette} affiliation={activeAffiliation} appearance={look} {name} {burned} />
        {#if !compact}
          <section class="entries" {@attach feedback("Liabilities")}>
            {#if specialization}
              {@const skill = pack.specializationById[specialization]}
              <p class="special"><strong>{skill.name}</strong> · <RulesCopy text={skill.text} /></p>
            {/if}
            {#each [0, 1] as index (index)}
              {@const slot = liabilities[index]}
              {#if slot}
                {@const def = getLiability(slot.liabilityId)}
                <p class="liability">
                  <strong>{def.name}{slot.region ? " · " + pack.regionNames[slot.region] : ""}</strong> · <RulesCopy
                    text={def.text}
                  />
                </p>
              {:else}<div class="vacant" aria-label="Empty liability slot"></div>{/if}
            {/each}
          </section>
        {/if}
        {#key seat + activeAffiliation}
          <Foil
            {palette}
            affiliation={activeAffiliation}
            {track}
            {scratched}
            onscratch={!compact && !burned && (!live || (live.canScratch && active === activeAffiliation))
              ? scratch
              : undefined}
            onreset={live ? undefined : () => (coverScratched = 0)}
          />
        {/key}
      </div>
      <div class="right">
        {#if occupation}<OccupationSlip id={occupation} />{/if}
        {#if compact}
          <div class="travel-note">
            <strong>{stamps.length} / {pack.cities.length} cities</strong>
            {#if stamps.length === pack.cities.length}<p>
                World tour complete · All seven pieces issued to the shared wardrobe.
              </p>{:else}<p>
                Complete a region to add a piece to the shared wardrobe. Visit every city for a tailored outfit.
              </p>{/if}
            <p>Removing a piece returns it to the table.</p>
          </div>
        {:else}
          {#each [0, 1, 2] as index (index)}
            {@const slot = assets[index]}
            {#if slot}
              {@const def = getAsset(slot.assetId)}
              <section
                class="sticker"
                class:dead={slot.dead}
                {@attach feedback("PassportAsset", () => ({ id: def.id }))}
              >
                <img src={getCardArtUrl("asset", def.id)} alt="" />
                <div>
                  <strong>{def.name}{slot.city ? " · " + slot.city : ""}</strong>
                  {#if def.category === "contact" && !live}<button
                      type="button"
                      onclick={() => (contactCrossedOut = !contactCrossedOut)}
                    >
                      Strike
                    </button>{/if}
                  {#if def.maxBoxes}
                    <span class="charges" aria-label={`${def.maxBoxes - slot.checkedBoxes} charges remaining`}>
                      {#each Array(def.maxBoxes) as _, i (i)}
                        <button
                          type="button"
                          disabled={!!live}
                          aria-label={`Charge ${i + 1}`}
                          aria-pressed={i < slot.checkedBoxes}
                          onclick={() =>
                            (charges[seat + activeAffiliation + def.id] = i < slot.checkedBoxes ? i : i + 1)}
                        >
                          {i < slot.checkedBoxes ? "☒" : "☐"}
                        </button>
                      {/each}
                    </span>
                  {/if}
                  <p><RulesCopy text={def.text} /></p>
                </div>
              </section>
            {:else}<div class="vacant" aria-label="Empty asset slot"></div>{/if}
          {/each}
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

<main
  class:live={!!live}
  style:--paper={`url("${stock}")`}
  {@attach feedback("PassportBooklet", () => ({ seat, activeAffiliation, pageMode }))}
>
  {#if dressing && wardrobe && session && editable && owner && viewer}
    {#key seat + activeAffiliation}
      <FittingRoom
        {palette}
        {wardrobe}
        {book}
        {viewer}
        onfit={(f) => session?.send({ type: "FIT", player: owner!, ...f })}
        onseen={(items) => session?.send({ type: "SEEN_GEAR", player: viewer!, items })}
      >
        {#snippet header()}
          {#each unlocked as aff (aff)}
            <button class="tab" type="button" aria-pressed={activeAffiliation === aff} onclick={() => open(aff)}>
              <InlineSymbol id={aff} /><span class="label">
                <span {@attach fitLine}>{live?.passport.aliases[aff].name}</span>
              </span>
            </button>
          {/each}
        {/snippet}
        {#snippet caption()}<button class="tab" type="button" onclick={() => (dressing = false)}>
            Close wardrobe
          </button>{/snippet}
        {#snippet content(look)}{@render biography(look, true)}{/snippet}
      </FittingRoom>
    {/key}
  {:else}
    <nav>
      {#if live}<button class="tab" type="button" onclick={live.onclose} data-testid="booklet-close">
          Return to board
        </button>{/if}
      {#if unlocked.length}
        <button type="button" class="tab" aria-pressed={pageMode === "dossier"} onclick={() => turn("dossier")}>
          Dossier
        </button>
        <button type="button" class="tab" aria-pressed={pageMode === "visas" && leaf >= 0} onclick={() => turn(0)}>
          Visas · {stamps.length}
        </button>
        <button
          type="button"
          class="tab"
          aria-pressed={pageMode === "visas" && leaf === -1}
          onclick={() => turn(-1)}
        >
          Regional tally
        </button>
        {#if pageMode === "visas" && leaf >= 0 && spreads > 1}
          <button
            class="tab"
            type="button"
            aria-label="Previous visas"
            disabled={!leaf}
            onclick={() => turn(leaf - 1)}
          >
            ‹
          </button>
          <span>{leaf + 1} / {spreads}</span>
          <button
            class="tab"
            type="button"
            aria-label="Next visas"
            disabled={leaf === spreads - 1}
            onclick={() => turn(leaf + 1)}
          >
            ›
          </button>
        {/if}
        {#if editable}
          <button type="button" class="tab wardrobe" onclick={() => (dressing = true)}>
            Wardrobe {#if newItems.length}<b>New</b>{/if}
          </button>
        {/if}
        {#if change}<button type="button" class="tab" onclick={() => change && session?.send(change)}>
            Change alias · 1 action
          </button>{/if}
      {/if}
    </nav>
    <div class="desk">
      {#if !unlocked.length && live?.tempAlias}
        <section class="field-id" {@attach feedback("TemporaryAliasSlip")}>
          <div class="badge">
            <strong>Field ID</strong>
            <AgentPortrait {palette} {seat} fill />
            <h2>{roster.given} {roster.surname}</h2>
            <em>Temporary alias</em>
          </div>
          <div class="assignment">
            <OccupationSlip id={live.tempAlias} />
            <p>When you lose cover, discard one card if possible.</p>
            <small>Visas begin with your first signed passport.</small>
          </div>
        </section>
      {:else if covers.length || chronic || live?.tempAlias || showTempAlias}
        <aside>
          {#each covers as cover (cover.aff)}
            <button
              type="button"
              aria-label={`Switch to ${cover.aff} diplomatic passport`}
              onclick={() => open(cover.aff)}
            >
              <img src={cover.src} alt="" />
            </button>
          {/each}
          {#if chronic}<p class="chronic">
              <InlineSymbol id="medusa" /> Chronic infection ×{chronic}<br />Relapse · {chronic * 2} symptoms
            </p>{/if}
          {#if live?.tempAlias || showTempAlias}
            <div class="temp" {@attach feedback("TemporaryAliasSlip")}>
              <strong>Temporary alias</strong>
              {#if live?.tempAlias}
                {@const temp = pack.occupationById[live.tempAlias]}
                <h2>{temp.name}</h2>
                <RulesCopy text={temp.text} />
              {/if}
              <p>Lose cover · Discard a card if possible</p>
            </div>
          {/if}
        </aside>
      {/if}
      {#if unlocked.length}
        {@render biography(alias.appearance)}
      {:else if live && !live.tempAlias}
        <p class="unissued">No passport issued. Travel stamps begin with your first signed alias.</p>
      {/if}
    </div>
  {/if}
</main>

<style>
  main {
    width: 100%;
    height: calc(100dvh - 11rem);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--space-2);
    color: var(--ink-paper);
    font-family: var(--font-print);
    font-weight: 600;
    line-height: 1.12;
  }
  main.live {
    height: min(93dvh, 53rem);
    width: min(96vw, 85rem);
    flex: none;
  }
  main:has(> :global(.fitting)) {
    display: block;
  }
  nav,
  .desk {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
  }
  nav {
    color: var(--surface-sticker);
  }
  button:enabled {
    cursor: pointer;
  }
  .tab {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    background: var(--surface-sticker) var(--paper);
    background-blend-mode: multiply;
    color: var(--ink-paper);
    box-shadow: var(--shadow-document);
    font-size: var(--font-size-card-title);
    border-radius: 0.16rem;
  }
  .label {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 12rem;
    justify-items: center;
    white-space: nowrap;
  }
  .label span {
    width: max-content;
  }
  .tab[aria-pressed="true"],
  .tab:enabled:hover {
    background: var(--surface-passport-allied);
    color: var(--surface-sticker);
  }
  .wardrobe,
  b {
    background: var(--ink-stamp-soviet);
    color: var(--surface-sticker);
  }
  b {
    font-size: var(--font-size-label);
    border: 1px solid;
    padding: 0 var(--space-1);
    rotate: -7deg;
  }
  .desk {
    min-height: 0;
    height: 100%;
  }
  aside {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 14%;
    max-height: 100%;
    align-items: center;
  }
  aside button {
    min-height: 0;
    flex: 0 1 24dvh;
  }
  aside img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    max-height: 24dvh;
    rotate: -4deg;
    filter: drop-shadow(0.12rem 0.35rem 0.28rem var(--surface-coffee));
  }
  aside button:hover {
    transform: rotate(4deg);
  }
  .field-id {
    display: grid;
    grid-template-columns: 40% 1fr;
    width: min(46rem, 100dvh);
    align-items: center;
    gap: var(--space-7);
  }
  .badge,
  .assignment p,
  .assignment small {
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    box-shadow: var(--shadow-document);
    padding: var(--space-3);
  }
  .badge {
    rotate: -5deg;
    text-align: center;
    outline: 0.18rem double var(--ink-stamp-neutral);
    outline-offset: -0.5rem;
    padding: var(--space-5);
    text-transform: uppercase;
  }
  .badge strong {
    display: block;
    background: var(--surface-blueprint-deep);
    color: var(--surface-map-margin);
    font-size: var(--font-size-overlay-title);
    font-family: var(--font-display);
    font-weight: 800;
    font-style: italic;
    letter-spacing: 0.1em;
    margin-bottom: var(--space-2);
  }
  .badge h2 {
    font-size: var(--font-size-sheet-title);
    margin: var(--space-2) 0;
  }
  .badge em {
    color: var(--ink-stamp-soviet);
    font-family: var(--font-typewriter);
    font-size: var(--font-size-label);
  }
  .assignment {
    height: min(30rem, 66dvh);
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto auto;
    gap: var(--space-2);
    rotate: 3deg;
  }
  .assignment p {
    font-size: var(--font-size-card-title);
    color: var(--ink-stamp-soviet);
  }
  .assignment small {
    font-size: var(--font-size-button);
  }
  .chronic,
  .temp,
  .unissued {
    flex: none;
    background: var(--surface-sticker) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-3);
    box-shadow: var(--shadow-document);
    rotate: 2deg;
  }
  .temp {
    font-size: var(--font-size-label);
  }
  .temp h2 {
    margin-block: var(--space-1);
    font-size: var(--font-size-card-title);
  }
  .chronic,
  .temp strong {
    color: var(--ink-stamp-soviet);
  }
  .spread {
    height: 100%;
    width: min(100%, 135dvh);
    position: relative;
    background: url("./art/book.webp") center/100% 100%;
    filter: drop-shadow(0.2rem 0.5rem 0.35rem var(--surface-coffee));
    flex-shrink: 1;
    display: grid;
    grid-template-columns: 41% 41%;
    grid-template-rows: 85%;
    place-content: center;
    justify-content: space-evenly;
    font-size: var(--font-size-body);
  }
  .spread.compact {
    max-width: 86dvh;
  }
  .left,
  .right {
    min-height: 0;
    display: grid;
    gap: var(--space-2);
  }
  .left {
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .left.details {
    grid-template-rows: minmax(0, 1fr) auto auto;
  }
  .right {
    grid-template-rows: minmax(0, 1fr) auto auto auto;
  }
  .compact .right {
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .entries {
    display: grid;
    gap: var(--space-1);
  }
  .special,
  .liability,
  .sticker,
  .travel-note {
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    box-shadow: 0.06rem 0.1rem 0.21rem var(--border-paper);
    padding: var(--space-1-5) var(--space-2);
  }
  .liability {
    border-left: 0.25rem solid var(--ink-stamp-soviet);
  }
  .liability strong,
  .dead strong {
    color: var(--ink-stamp-soviet);
  }
  .special strong,
  .sticker strong {
    color: var(--surface-passport-allied);
  }
  strong {
    font-weight: 700;
    font-size: var(--font-size-card-title);
  }
  .vacant {
    height: 3rem;
    border: 1px dashed var(--border-paper);
    opacity: 0.52;
  }
  .right .vacant {
    height: 4.7rem;
  }
  .sticker {
    display: grid;
    grid-template-columns: 20% 1fr;
    gap: var(--space-2);
    position: relative;
    align-items: center;
  }
  .sticker:nth-child(odd) {
    rotate: 0.7deg;
  }
  .sticker img {
    width: 100%;
    height: 4.1rem;
    object-fit: cover;
    rotate: -2deg;
  }
  .dead {
    filter: sepia(0.6);
    text-decoration: line-through;
    text-decoration-color: var(--ink-stamp-soviet);
  }
  .dead img {
    filter: grayscale(1);
  }
  .dead::before,
  .dead::after {
    content: "";
    position: absolute;
    left: 2%;
    width: 20%;
    height: 0.2rem;
    background: var(--ink-stamp-soviet);
    rotate: 35deg;
    z-index: 1;
  }
  .dead::after {
    rotate: -35deg;
  }
  .charges {
    float: right;
    font-family: var(--font-ui);
  }
  .charges button {
    color: var(--ink-stamp-soviet);
    font-size: var(--font-size-card-title);
  }
  .travel-note {
    text-align: center;
    font-style: italic;
    rotate: 1deg;
    padding: var(--space-3);
  }
  @media (max-height: 780px), (max-width: 1340px) {
    .spread {
      font-size: var(--font-size-label);
    }
    .sticker img {
      height: 3.3rem;
    }
    .sticker strong,
    .entries strong {
      font-size: var(--font-size-body);
    }
    .vacant {
      height: 2.5rem;
    }
    .right .vacant {
      height: 4rem;
    }
    .left,
    .right {
      gap: var(--space-1-5);
    }
  }
</style>
