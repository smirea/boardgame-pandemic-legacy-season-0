<script lang="ts">
  import {
    AFFILIATIONS,
    booklet,
    pack,
    unseenGear,
    type Affiliation,
    appearanceFor,
    starterGear,
    type Wardrobe,
    type OccupationId,
    type PassportColor,
    type PassportView,
  } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { fitLine } from "./prints.ts";
  import { onMount, type Snippet } from "svelte";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { agentRoster } from "#lib/agents/identity.svelte.ts";
  import { seatForPassport } from "#lib/game/seatHelpers.ts";
  import { Stage, attachStageRaf } from "#lib/motion/stage.svelte.ts";
  import { paintPassportCover } from "#lib/scene/art.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import PassportAssets from "./PassportAssets.svelte";
  import VisaImprint from "./VisaImprint.svelte";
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
    coverScratched = $bindable(0),
    contactCrossedOut = $bindable(false),
    chronicInfections = 1,
    showTempAlias = $bindable(false),
    pageMode = $bindable("dossier"),
    extraStamps = [],
    live,
    draft,
    portrait = false,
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
    portrait?: boolean;
    draft?: {
      wardrobe: Wardrobe;
      name: string;
      occupation: OccupationId;
      authorized: boolean;
      onname?: (name: string) => void;
      choices: Snippet;
      controls: Snippet;
      onreturn: () => void;
      scratchable: boolean;
    };
  } = $props();

  const session = $derived(live?.session);
  const view = $derived(session?.view);
  const seatId = $derived(seatForPassport(view ?? null, seat));
  const owner = $derived(view?.table.seats.find((s) => s.seat === seatId)?.player);
  const editable = $derived(!!view?.game && !!owner && session?.localPlayers.includes(owner));
  const viewer = $derived(session?.mode === "solo" ? session.localPlayers[0]! : session?.player);
  const active = $derived(seatId && view?.game?.players[seatId]?.activeAlias);
  const unlocked = $derived(
    draft ? [activeAffiliation] : live ? AFFILIATIONS.filter((a) => live?.passport.aliases[a].created) : UNLOCKED_BY_ERA[era],
  );
  const book = $derived({ color: seat, affiliation: activeAffiliation });
  const roster = $derived(agentRoster[seat]);
  const alias = $derived(roster.aliases[activeAffiliation]);
  const page = $derived(live?.passport.aliases[activeAffiliation]);
  const sample = $derived(live || draft ? null : PASSPORT_PRESETS[seat][activeAffiliation]);
  const wardrobe = $derived(view?.campaign.wardrobe ?? draft?.wardrobe);
  const newItems = $derived(wardrobe && viewer ? unseenGear(wardrobe, viewer) : []);
  const chronic = $derived(draft ? 0 : live ? live.passport.chronicInfections : chronicInfections);
  const name = $derived(draft?.name ?? page?.name ?? [roster.given, alias.surname[0] + alias.surname.slice(1).toLowerCase()].join(" "));
  const appearance = $derived(wardrobe ? appearanceFor(wardrobe, book) : {
    ...alias.appearance,
    eyewear: starterGear.find((g) => g.slot === "eyewear" && !g.frame)!.id,
  });
  const occupation = $derived(draft ? draft.occupation : page ? page.occupation : alias.occupationId);
  const specialization = $derived(
    page ? page.specialization : era === "january" || portrait ? null : sample?.specializationId,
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
      : (sample?.assets ?? []).slice(0, portrait ? 1 : undefined).map((a) => ({
          ...a,
          dead: contactCrossedOut && getAsset(a.assetId).category === "contact",
          checkedBoxes: charges[seat + activeAffiliation + a.assetId] ?? a.checkedBoxes ?? 0,
        })),
  );
  const liabilities = $derived(
    page ? page.liabilities.map((l) => ({ liabilityId: l.id, region: l.region })) : portrait ? [] : sample?.liabilities ?? [],
  );
  const stamps = $derived.by((): TravelStamp[] => {
    if (sample) {
      const cities = sample.assets.map((a) => a.city?.toUpperCase());
      const entries = portrait ? sample.stamps.filter((s) => cities.includes(s.city)) : sample.stamps;
      return [...entries, ...extraStamps];
    }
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
      if (!draft && coverScratched >= burnPipIndex(track)) showTempAlias = true;
    }
  }
</script>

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
        {view}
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
        {#snippet caption()}
          <button class="tab" type="button" onclick={() => { dressing = false; turn("dossier"); }}>Open passport</button>
          <button class="tab" type="button" onclick={live?.onclose}>Return to board</button>
        {/snippet}
      </FittingRoom>
    {/key}
  {:else}
    <nav aria-label="Passport">
      {#if draft}
        <button type="button" class="tab action" onclick={draft.onreturn}>← Back to wardrobe</button>
      {:else if live}
        <button class="tab" type="button" onclick={live.onclose} data-testid="booklet-close">← Return to board</button>
      {/if}
      {#if unlocked.length}
        <button type="button" class="tab" aria-pressed={pageMode === "dossier"} onclick={() => turn("dossier")}>
          <InlineSymbol id={activeAffiliation} /> Dossier
        </button>
        <button type="button" class="tab" aria-pressed={pageMode === "visas" && leaf >= 0} onclick={() => turn(0)}>
          Visas · {stamps.length}
        </button>
        <button type="button" class="tab" aria-pressed={pageMode === "visas" && leaf === -1} onclick={() => turn(-1)}>
          Regional tally
        </button>
        {#if pageMode === "visas" && leaf >= 0 && spreads > 1}
          <button class="tab" type="button" aria-label="Previous visas" disabled={!leaf} onclick={() => turn(leaf - 1)}>‹</button>
          <span>{leaf + 1} / {spreads}</span>
          <button class="tab" type="button" aria-label="Next visas" disabled={leaf === spreads - 1} onclick={() => turn(leaf + 1)}>›</button>
        {/if}
        {#if editable}
          <button type="button" class="tab action" onclick={() => (dressing = true)}>
            Wardrobe {#if newItems.length}<b>New</b>{/if}
          </button>
        {/if}
        {#if change}<button type="button" class="tab" onclick={() => change && session?.send(change)}>
            Change alias · 1 action
          </button>{/if}
        {#if draft}
          {@render draft.controls()}
        {/if}
      {/if}
    </nav>
    <div class="desk">
      {#if !unlocked.length && live?.tempAlias}
        <section class="field-id" {@attach feedback("TemporaryAliasSlip")}>
          <div class="badge">
            <strong>Field ID</strong>
            <AgentPortrait {palette} {seat} fill />
            <h2>{view?.table.seats.find((s) => s.seat === seatId)?.name}</h2>
            <em>Temporary alias</em>
          </div>
          <div class="assignment">
            <OccupationSlip id={live.tempAlias} />
            <p>When you lose cover, discard one card if possible.</p>
            <small>Visas begin with your first signed passport.</small>
          </div>
        </section>
      {:else if unlocked.length}
        <div
          class="spread"
          style:transform={`perspective(80rem) rotateY(${stage.poses.leaf!.lift! * 12}deg)`}
          {@attach feedback("PassportSpread", () => ({ seat, activeAffiliation, pageMode }))}
        >
          {#if pageMode === "visas"}
            <TravelPages {palette} {book} {wardrobe} {stamps} index={leaf} />
          {:else}
            <div class="left">
              <PassportIdentityPage
                {seat}
                {palette}
                affiliation={activeAffiliation}
                {appearance}
                {name}
                specimen={sample ? { serial: alias.serial, born: roster.born } : undefined}
                entries={stamps.length}
                {burned}
                authorized={draft?.authorized ?? true}
                editable={!!draft?.onname}
                onname={draft?.onname}
              />
              {#if specialization || liabilities.length || chronic || live?.tempAlias || showTempAlias}
                <section class="entries" {@attach feedback("Liabilities")}>
                  {#if specialization}
                    {@const skill = pack.specializationById[specialization]}
                    <p><strong>{skill.name}</strong> · <RulesCopy text={skill.text} /></p>
                  {/if}
                  {#each liabilities as slot, i (i)}
                    {@const def = getLiability(slot.liabilityId)}
                    <p class="liability">
                      <strong>{def.name}{slot.region ? " · " + pack.regionNames[slot.region] : ""}</strong> · <RulesCopy text={def.text} />
                    </p>
                  {/each}
                  {#if chronic}
                    <p class="liability"><InlineSymbol id="medusa" /> Chronic infection ×{chronic} · Relapse · {chronic * 2} symptoms</p>
                  {/if}
                  {#if live?.tempAlias || showTempAlias}
                    <p class="temp" {@attach feedback("TemporaryAliasSlip")}>
                      <strong>Temporary alias</strong>
                      {#if live?.tempAlias}
                        {@const temp = pack.occupationById[live.tempAlias]}
                        · {temp.name} · <RulesCopy text={temp.text} />
                      {/if}
                      · Lose cover · Discard a card if possible
                    </p>
                  {/if}
                </section>
              {/if}
              {#key seat + activeAffiliation}
                <Foil
                  {palette}
                  affiliation={activeAffiliation}
                  {track}
                  {scratched}
                  onscratch={!burned && (draft ? draft.scratchable : !live || (live.canScratch && active === activeAffiliation)) ? scratch : undefined}
                  onreset={live || (draft && !draft.scratchable) ? undefined : () => (coverScratched = 0)}
                />
              {/key}
            </div>
            <div class="right">
              {#if occupation}<OccupationSlip id={occupation} large />{/if}
              {#if draft}
                {@render draft.choices()}
              {:else if assets.length}
                <PassportAssets
                  {palette}
                  {assets}
                  {stamps}
                  onstrike={live ? undefined : () => (contactCrossedOut = !contactCrossedOut)}
                  oncharge={live ? undefined : (id, used) => (charges[seat + activeAffiliation + id] = used)}
                />
              {:else if stamps.length}
                <div class="postmarks">
                  {#each stamps.slice(-2) as stamp (stamp.city)}
                    <VisaImprint {stamp} {palette} seed={stamps.indexOf(stamp)} />
                  {/each}
                </div>
              {:else}
                <button class="register" type="button" onclick={() => turn(-1)}>
                  <strong>Entry register</strong> · {pack.cities.length} cities
                  <span>View regional tally →</span>
                </button>
              {/if}
            </div>
          {/if}
          {#if covers.length}
            <aside>
              {#each covers as cover (cover.aff)}
                <button type="button" aria-label={`Inspect ${cover.aff} passport`} onclick={() => open(cover.aff)}>
                  <img src={cover.src} alt="" />
                  <span>{cover.aff}</span>
                </button>
              {/each}
            </aside>
          {/if}
        </div>
      {:else if live}
        <p class="unissued">No passport issued. Travel stamps begin with your first signed alias.</p>
      {/if}
    </div>
  {/if}
</main>

<style>
  main {
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    color: var(--surface-coffee);
    font-family: var(--font-print);
    font-weight: 600;
    line-height: 1.12;
    background: var(--surface-coffee) url("./art/desk.webp") center / cover;
  }
  main.live {
    height: 100dvh;
    width: 100vw;
    flex: none;
  }
  main:has(> :global(.fitting)) { display: block; }
  nav,
  .desk {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  nav {
    color: var(--surface-sticker);
    padding: var(--space-1-5);
    font-size: var(--font-size-card-title);
  }
  button:enabled { cursor: pointer; }
  .tab {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1-5) var(--space-3);
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    color: var(--surface-coffee);
    box-shadow: var(--shadow-document);
    line-height: 1.1;
    font-size: var(--font-size-card-title);
    border-radius: 0.23rem;
  }
  .label {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    width: 10rem;
    justify-items: center;
    white-space: nowrap;
  }
  .label span { width: max-content; }
  .tab[aria-pressed="true"], .tab:enabled:hover {
    background: var(--surface-passport-allied);
    color: var(--surface-sticker);
    outline: 1px solid var(--ink-passport-foil);
  }
  .action, b {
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
    container: booklet / size;
    overflow: clip;
  }
  .spread {
    position: relative;
    height: 100%;
    width: min(100%, 181cqh);
    background: url("./art/spread.webp") center / 100% 100%;
    box-shadow: var(--shadow-lifted);
    display: grid;
    grid-template-columns: 41% 41%;
    grid-template-rows: 82%;
    place-content: center;
    column-gap: var(--space-16);
    font-size: var(--font-size-body);
  }
  .left, .right {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    gap: var(--space-3);
  }
  .left > :global(header), .right > :global(section.large) { flex: 1; }
  .right > :global(section.large) { margin-bottom: var(--space-2); }
  .postmarks {
    height: 32%;
    display: flex;
    align-items: center;
    justify-content: space-evenly;
  }
  .postmarks :global(canvas) { width: 48%; }
  .register {
    text-align: center;
    font-style: italic;
    font-size: var(--font-size-overlay-title);
    padding: var(--space-5);
    color: var(--surface-passport-allied);
    border-block: 0.2rem double;
    rotate: 1deg;
    mix-blend-mode: multiply;
  }
  .register span { display: block; font-size: var(--font-size-card-title); }
  .register:hover span { text-decoration: underline; }
  aside {
    position: absolute;
    top: 16%;
    right: 1.1%;
    width: 5%;
    display: grid;
    gap: var(--space-2);
  }
  aside button {
    position: relative;
    rotate: 2deg;
    overflow: hidden;
    border-radius: 0.15rem 0.78rem 0.78rem 0.15rem;
    box-shadow: var(--shadow-document);
    outline: 1px solid var(--ink-passport-foil);
    transition: scale var(--duration-fast);
  }
  aside img { width: 100%; }
  aside span {
    display: block;
    font-size: var(--font-size-label);
    text-transform: capitalize;
    background: var(--surface-sticker) var(--paper);
    color: var(--ink-paper);
    padding-block: var(--space-1);
  }
  aside button:hover { scale: 1.14; }
  .entries {
    display: grid;
    gap: var(--space-1);
    line-height: 1.05;
  }
  .entries p {
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-1) var(--space-2);
    box-shadow: 0.06rem 0.1rem 0.21rem var(--border-paper);
    border-left: 0.24rem solid var(--surface-passport-allied);
  }
  .entries strong { font-size: var(--font-size-card-title); color: var(--surface-passport-allied); }
  .entries .liability { border-color: var(--ink-stamp-soviet); }
  .liability strong, .temp strong { color: var(--ink-stamp-soviet); }
  .unissued {
    background: var(--surface-manila) var(--paper);
    padding: var(--space-5);
    font-size: var(--font-size-sheet-title);
  }
  @container booklet (height < 46rem) {
    .entries { font-size: var(--font-size-label); }
    .entries strong { font-size: var(--font-size-body); }
    .left, .right { gap: var(--space-2); }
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
</style>
