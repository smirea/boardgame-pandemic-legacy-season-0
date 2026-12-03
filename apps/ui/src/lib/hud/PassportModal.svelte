<script lang="ts">
  import { pack } from "@repo/game";
  import type { Affiliation, PassportColor, PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { CloseButton, Scrim } from "@stefan.inc/boardgame-engine/svelte";
  import AgentPortrait from "#lib/cards/AgentPortrait.svelte";
  import SymbolIcon from "#lib/cards/SymbolIcon.svelte";
  import type { ForgedPassportLook } from "#lib/contracts.ts";
  import { AFFILIATION_TOKENS, REGION_TOKENS, SEAT_TOKENS, cssVar } from "#lib/design/tokens.ts";
  import { originals, scanForPassport } from "#lib/scans.svelte.ts";

  type Props = {
    view: PlayerView;
    passportColor: PassportColor;
    look: ForgedPassportLook;
    activeAffiliation: Affiliation | null;
    onclose: () => void;
    onpeek?: (refId: string, label: string) => void;
  };

  let { view, passportColor, look, activeAffiliation, onclose, onpeek }: Props = $props();

  const passport = $derived(view.campaign.passports[passportColor]);
  /**
   * Separate physical passports per unlocked affiliation (DESIGN.md):
   * Never telegraph locked future Neutral/Soviet booklets before Box 0007 / Box 0002!
   */
  const unlockedAffiliations = $derived.by(() => {
    const order: Affiliation[] = ["allied", "neutral", "soviet"];
    const created = order.filter((a) => passport.aliases[a].created);
    return created.length > 0 ? created : (["allied"] as Affiliation[]);
  });

  let selectedAff = $state<Affiliation>("allied");
  let tab = $state<"identity" | "stamps">("identity");

  $effect(() => {
    if (activeAffiliation && unlockedAffiliations.includes(activeAffiliation)) {
      selectedAff = activeAffiliation;
    } else if (!unlockedAffiliations.includes(selectedAff)) {
      selectedAff = unlockedAffiliations[0]!;
    }
  });

  const alias = $derived(passport.aliases[selectedAff]);
  const affToken = $derived(AFFILIATION_TOKENS[selectedAff]);
  const seatToken = $derived(SEAT_TOKENS[passportColor]);
  const occDef = $derived(alias.occupation ? pack.occupationById[alias.occupation] : null);
  const specDef = $derived(alias.specialization ? pack.specializationById[alias.specialization] : null);
  const originalScan = $derived(scanForPassport(passportColor, selectedAff));
  const showingOriginal = $derived(originals.held && Boolean(originalScan));
</script>

<Scrim label={`${seatToken.label} Passport`} kind="cover" onclose={onclose} clickaway>
  <div
    class="booklet-shell"
    role="dialog"
    aria-label={`${seatToken.label} Passport`}
    data-original-active={showingOriginal ? "true" : undefined}
    {@attach feedback(`${seatToken.label} Passport (${affToken.label})`, () => ({
      passportColor,
      affiliation: selectedAff,
      alias: alias.name,
      burned: alias.burned,
      coverLeft: alias.coverTrackLength - alias.coverScratched,
      tab,
    }))}
  >
    <!-- Separate Passport Stack Tabs (only unlocked passports appear!) -->
    {#if unlockedAffiliations.length > 1}
      <nav class="passport-stack" aria-label="Unlocked Passports">
        {#each unlockedAffiliations as aff (aff)}
          {@const tok = AFFILIATION_TOKENS[aff]}
          <button
            type="button"
            class="stack-booklet"
            class:active={selectedAff === aff}
            style:background={cssVar(tok.passportCoverToken)}
            onclick={() => (selectedAff = aff)}
          >
            <SymbolIcon kind={aff} size={16} />
            <span>{tok.label} Passport</span>
            {#if passport.aliases[aff].burned}
              <em class="burn-mini">BURNED</em>
            {/if}
          </button>
        {/each}
      </nav>
    {/if}

    <div class="booklet" style:--cover-bg={cssVar(affToken.passportCoverToken)}>
      <!-- Left embossed cover flap -->
      <aside class="cover-page">
        <div class="emboss-frame">
          <p class="emboss-top">DIPLOMATIC PASSPORT</p>
          <SymbolIcon kind={selectedAff} size={46} />
          <strong class="emboss-title">{affToken.label.toUpperCase()}</strong>
          <span class="seat-pill" style:background={cssVar(seatToken.colorToken)}>
            {seatToken.label} Seat
          </span>
        </div>

        {#if passport.chronicInfections > 0}
          <div class="chronic-badge">
            <SymbolIcon kind="disease" size={16} />
            <span>CHRONIC INFECTION ×{passport.chronicInfections}</span>
          </div>
        {/if}

        <div class="booklet-tabs">
          <button type="button" class:active={tab === "identity"} onclick={() => (tab = "identity")}>
            Identity Spread
          </button>
          <button type="button" class:active={tab === "stamps"} onclick={() => (tab = "stamps")}>
            Travel Stamps ({look.travelStamps.length})
          </button>
          {#if onpeek}
            <button
              type="button"
              onclick={() => onpeek(`passport/${passportColor}-${selectedAff}`, `${seatToken.label} ${affToken.label} Passport`)}
            >
              Original Scan
            </button>
          {/if}
        </div>
      </aside>

      <!-- Right security-paper interior spread -->
      <section class="interior-page">
        <header class="interior-head">
          <div>
            <span class="serial">NO. 1962-{passportColor.toUpperCase()}-{selectedAff.slice(0, 3).toUpperCase()}</span>
            <h2>{alias.created ? alias.name || "Unnamed Alias" : "Unforged Identity"}</h2>
          </div>
          {#if alias.burned}
            <span class="burned-stamp">ALIAS BURNED</span>
          {/if}
          <CloseButton label="Close passport" onclick={onclose} />
        </header>

        {#if showingOriginal && originalScan}
          <div class="original-passport-view">
            <img
              src={originalScan.front}
              alt={`Original printed ${seatToken.label} ${affToken.label} passport`}
              class="original-passport-img"
            />
          </div>
        {:else if tab === "identity"}
          <div class="identity-grid">
            <div class="portrait-box">
              <AgentPortrait
                portraitId={look.portraitId}
                disguise={look.disguises[selectedAff] ?? null}
                alt={alias.name || `${seatToken.label} operative portrait`}
                burned={alias.burned}
              />
              {#if look.disguises[selectedAff]}
                <small class="disguise-tag">{look.disguises[selectedAff]}</small>
              {/if}
            </div>

            <div class="fields">
              <div class="field">
                <span class="lbl">COVER OCCUPATION</span>
                <strong>{occDef ? occDef.name : "None assigned"}</strong>
                {#if occDef}<p>{occDef.text}</p>{/if}
              </div>

              {#if specDef}
                <div class="field">
                  <span class="lbl">SPECIALIZATION</span>
                  <strong>{specDef.name}</strong>
                  <p>{specDef.text}</p>
                </div>
              {/if}
            </div>
          </div>

          <div class="lists-row">
            <div class="box-list">
              <span class="lbl">ASSETS ({alias.assets.length}/3)</span>
              {#if alias.assets.length === 0}
                <p class="empty">No contacts, visas, or gear attached.</p>
              {:else}
                {#each alias.assets as a, idx (`${a.id}-${idx}`)}
                  {@const def = pack.assetById[a.id]}
                  <div class="sticker-row" class:is-dead={a.dead}>
                    <strong>{def?.name ?? a.id}</strong>
                    {#if a.city}<small>{pack.cityById[a.city].name}</small>{/if}
                    {#if a.dead}<span class="dead-tag">KILLED</span>{/if}
                  </div>
                {/each}
              {/if}
            </div>

            <div class="box-list">
              <span class="lbl">LIABILITIES ({alias.liabilities.length})</span>
              {#if alias.liabilities.length === 0}
                <p class="empty">Clean security record.</p>
              {:else}
                {#each alias.liabilities as l, idx (`${l.id}-${idx}`)}
                  {@const def = pack.liabilityById[l.id]}
                  <div class="sticker-row liability-row">
                    <strong>{def?.name ?? l.id}</strong>
                    {#if l.region}<small>{REGION_TOKENS[l.region].label}</small>{/if}
                  </div>
                {/each}
              {/if}
            </div>
          </div>

          <div class="cover-section">
            <div class="cover-head">
              <span class="lbl">COVER FOIL TRACK</span>
              <span class="cover-count">
                {alias.coverTrackLength - alias.coverScratched} / {alias.coverTrackLength} intact
              </span>
            </div>
            <div class="cover-track">
              {#each Array.from({ length: alias.coverTrackLength }) as _, idx}
                {@const scratched = idx < alias.coverScratched}
                {@const pip = scratched ? alias.revealedCoverTrack[idx] : null}
                <span class="pip" class:scratched class:has-liability={pip === "liability"} class:is-final={idx === alias.coverTrackLength - 1}>
                  {#if scratched}
                    {pip === "liability" ? "!" : "×"}
                  {:else}
                    {idx + 1}
                  {/if}
                </span>
              {/each}
            </div>
          </div>
        {:else}
          <div class="stamps-spread">
            {#if look.travelStamps.length === 0}
              <p class="empty-stamps">
                No border-control visas stamped yet. Flying into cities permanently stamps this passport.
              </p>
            {:else}
              <div class="stamp-grid">
                {#each look.travelStamps as stamp (stamp.cityId)}
                  <div class="visa-stamp" style:transform={`rotate(${stamp.angle}deg)`}>
                    <span class="visa-city">{stamp.cityName}</span>
                    <small>{stamp.region.replace(/-/g, " ").toUpperCase()} · M{stamp.month}</small>
                  </div>
                {/each}
              </div>
            {/if}
          </div>
        {/if}
      </section>
    </div>
  </div>
</Scrim>

<style>
  .booklet-shell {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: min(94vw, 54rem);
  }

  .passport-stack {
    display: flex;
    gap: 0.45rem;
  }

  .stack-booklet {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.4rem 0.85rem;
    border: 1.5px solid var(--ink-passport-foil);
    color: var(--ink-passport-foil);
    font-family: var(--font-display);
    font-size: 0.9rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    opacity: 0.72;
  }

  .stack-booklet.active {
    opacity: 1;
    box-shadow: var(--shadow-lifted);
  }

  .burn-mini {
    font-style: normal;
    font-family: var(--font-typewriter);
    font-size: 0.65rem;
    color: var(--signal-espionage);
  }

  .booklet {
    display: grid;
    grid-template-columns: 15.5rem 1fr;
    border: 2px solid var(--border-strong);
    box-shadow: var(--shadow-document);
    overflow: hidden;
  }

  .cover-page {
    background: var(--cover-bg);
    color: var(--ink-passport-foil);
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 1rem;
    border-right: 2px solid var(--ink-paper);
  }

  .emboss-frame {
    border: 1.5px solid color-mix(in srgb, var(--ink-passport-foil) 65%, transparent);
    padding: 1.2rem 0.85rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.7rem;
    text-align: center;
  }

  .emboss-top {
    margin: 0;
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    letter-spacing: 0.14em;
  }

  .emboss-title {
    font-family: var(--font-display);
    font-size: 1.45rem;
    letter-spacing: 0.1em;
  }

  .seat-pill {
    padding: 0.18rem 0.6rem;
    border-radius: 999px;
    border: 1px solid var(--ink-paper);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.66rem;
    font-weight: 700;
    text-transform: uppercase;
  }

  .chronic-badge {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.4rem 0.55rem;
    background: color-mix(in srgb, var(--signal-medusa) 22%, var(--surface-desk));
    border: 1px solid var(--signal-medusa);
    color: var(--signal-medusa);
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    font-weight: 700;
  }

  .booklet-tabs {
    display: grid;
    gap: 0.35rem;
  }

  .booklet-tabs button {
    padding: 0.4rem 0.6rem;
    border: 1px solid color-mix(in srgb, var(--ink-passport-foil) 50%, transparent);
    background: transparent;
    color: var(--ink-passport-foil);
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    text-align: left;
    cursor: pointer;
  }

  .booklet-tabs button.active {
    background: color-mix(in srgb, var(--ink-passport-foil) 22%, transparent);
    font-weight: 700;
  }

  .interior-page {
    background: var(--surface-security-paper);
    color: var(--ink-paper);
    padding: 1.25rem 1.4rem;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .interior-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.8rem;
    border-bottom: 1.5px solid var(--border-paper);
    padding-bottom: 0.55rem;
  }

  .serial {
    font-family: var(--font-typewriter);
    font-size: 0.68rem;
    letter-spacing: 0.1em;
    color: var(--ink-paper-muted);
  }

  h2 {
    margin: 0.1rem 0 0;
    font-family: var(--font-display);
    font-size: 1.75rem;
    line-height: 1;
    text-transform: uppercase;
  }

  .burned-stamp {
    padding: 0.2rem 0.55rem;
    border: 2.5px solid var(--signal-espionage);
    color: var(--signal-espionage);
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    transform: rotate(-6deg);
  }

  .identity-grid {
    display: grid;
    grid-template-columns: 7.5rem 1fr;
    gap: 1rem;
  }

  .portrait-box {
    position: relative;
    width: 7.5rem;
    height: 10rem;
    background: var(--surface-desk);
    border: 1.5px solid var(--border-paper);
    overflow: hidden;
  }

  .disguise-tag {
    position: absolute;
    left: 0.25rem;
    bottom: 0.25rem;
    padding: 0.08rem 0.35rem;
    border: 1px solid var(--border-paper);
    background: color-mix(in srgb, var(--surface-manila) 90%, transparent);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.58rem;
    font-weight: 700;
    text-transform: uppercase;
  }

  .fields {
    display: grid;
    gap: 0.6rem;
    align-content: start;
  }

  .lbl {
    display: block;
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.09em;
    color: var(--ink-paper-muted);
    margin-bottom: 0.15rem;
  }

  .field strong {
    font-family: var(--font-display);
    font-size: 1.1rem;
    letter-spacing: 0.03em;
  }

  .field p {
    margin: 0.15rem 0 0;
    font-size: 0.78rem;
    line-height: 1.35;
    color: var(--ink-paper-muted);
  }

  .lists-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.85rem;
  }

  .box-list {
    padding: 0.55rem 0.7rem;
    background: var(--surface-manila);
    border: 1px solid var(--border-paper);
  }

  .empty {
    margin: 0.25rem 0 0;
    font-size: 0.76rem;
    color: var(--ink-paper-muted);
  }

  .sticker-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.25rem 0;
    border-top: 1px dashed var(--border-paper);
    font-size: 0.8rem;
  }

  .sticker-row.is-dead {
    text-decoration: line-through;
    opacity: 0.65;
  }

  .dead-tag {
    font-family: var(--font-typewriter);
    font-size: 0.64rem;
    color: var(--signal-espionage-deep);
    text-decoration: none;
  }

  .liability-row {
    color: var(--surface-liability);
  }

  .cover-section {
    padding-top: 0.5rem;
    border-top: 1.5px solid var(--border-paper);
  }

  .cover-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.4rem;
  }

  .cover-count {
    font-family: var(--font-typewriter);
    font-size: 0.72rem;
    font-weight: 700;
  }

  .cover-track {
    display: grid;
    grid-template-columns: repeat(10, 1fr);
    gap: 0.35rem;
  }

  .pip {
    height: 2.1rem;
    display: grid;
    place-items: center;
    border: 1.5px solid var(--ink-paper);
    background: var(--surface-cover-foil);
    color: var(--ink-paper);
    font-family: var(--font-typewriter);
    font-size: 0.78rem;
    font-weight: 700;
  }

  .pip.scratched {
    background: var(--surface-manila);
    color: var(--ink-paper-muted);
    border-style: dashed;
  }

  .pip.has-liability {
    background: var(--surface-liability);
    color: var(--ink-liability);
    border-style: solid;
  }

  .pip.is-final {
    border-color: var(--signal-espionage-deep);
  }

  .stamps-spread {
    min-height: 15rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .empty-stamps {
    text-align: center;
    font-family: var(--font-typewriter);
    font-size: 0.85rem;
    color: var(--ink-paper-muted);
  }

  .stamp-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    padding: 0.5rem;
  }

  .visa-stamp {
    padding: 0.45rem 0.75rem;
    border: 2px solid var(--signal-espionage-deep);
    color: var(--signal-espionage-deep);
    font-family: var(--font-typewriter);
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .visa-city {
    font-family: var(--font-display);
    font-size: 0.98rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .visa-stamp small {
    font-size: 0.62rem;
    letter-spacing: 0.06em;
  }

  @media (max-width: 680px) {
    .booklet-shell {
      max-height: 90dvh;
      overflow-y: auto;
    }

    .booklet {
      grid-template-columns: 1fr;
    }

    .cover-page {
      border-right: 0;
      border-bottom: 2px solid var(--ink-paper);
      padding: 0.9rem;
      gap: 0.65rem;
    }

    .identity-grid,
    .lists-row {
      grid-template-columns: 1fr;
    }

    .cover-track {
      grid-template-columns: repeat(5, 1fr);
    }
  }
  .original-passport-view {
    display: grid;
    place-items: center;
    padding: 0.35rem;
    background: var(--surface-desk);
    border: 1px solid var(--border-strong);
  }

  .original-passport-img {
    max-width: 100%;
    max-height: 24rem;
    object-fit: contain;
    display: block;
  }
</style>
