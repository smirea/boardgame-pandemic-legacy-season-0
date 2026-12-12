<script lang="ts">
  import { pack, type ThreatCard } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { printFace } from "#lib/board/paint.ts";
  import DeckCard from "#lib/cards/DeckCard.svelte";
  import { paintCardBack } from "#lib/cards/cityCard.ts";
  import { paintThreatDisc } from "#lib/scene/tracks.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import { choices, eventPlays, incidentReport, surname, type CrisisProps } from "./decision.ts";
  import Inspect from "./Inspect.svelte";
  import Pages from "./Pages.svelte";
  import Threat from "./Threat.svelte";

  let { view, session, palette, mapBase, decision, stepAside }: CrisisProps<"escalation"> = $props();

  const game = $derived(view.game!);
  const owner = $derived(surname(view, game.active));
  const next = $derived(choices(view, "escalation")[0]);
  const step = $derived(decision.step);
  const back = $derived(paintCardBack(palette));
  const discs = $derived(pack.threatTrack.map((rate, i, track) =>
    paintThreatDisc(palette, rate, i, track.length),
  ));
  const phases = $derived([
    ["increase", "Threat"], ["add-agents", "Draw"], ["intensify", "Intensify"],
    ...(game.escalationIncludesPursuit ? [["pursuit", "Pursuit"]] : []),
  ]);
  const counter = $derived.by(() => {
    if (step !== "intensify") return [];
    const seats = session.mode === "solo" ? game.seats : [view.viewerSeat!];
    return seats.flatMap((seat) => {
      const options = seat === view.viewerSeat ? view.options : session.optionsForSeat(seat);
      return eventPlays(options).flatMap(({ command, key, play }) => {
        if (play.e !== "counter-intelligence") return [];
        const card = game.threatDiscard.find((c) => c.id === play.threatCardId)!;
        return [{ key, command, card, seat }];
      });
    });
  });

  const draw = $derived(game.recentLog.findLastIndex((e) => e.t === "escalation" && e.step === "add-agents"));
  const effects = $derived(step !== "intensify" || draw < 0 ? [] : game.recentLog.slice(draw + 1));
  const incidents = $derived(effects.filter((e) => e.t === "incident"));
  const source = $derived(incidents.length === 1 ? incidentReport(view, incidents[0]!).card : null);
  const outbreaks = $derived(effects.filter((e) => e.t === "outbreak"));
  const bottom = $derived.by((): Pick<ThreatCard, "kind" | "city"> | undefined => {
    if (step !== "intensify") return;
    if (decision.drawnBottomCity) return { kind: "city", city: decision.drawnBottomCity };
    // Infections have no drawnBottomCity. Only match a face already identified in this draw's public log.
    const entry = game.recentLog[draw];
    if (entry?.t !== "escalation") return;
    return [...game.threatDiscard, ...game.gameEndArea].find(
      (c) => c.kind === "infection" && entry.detail.includes(`(${pack.cityById[c.city].name})`),
    );
  });
  const count = $derived(game.threatDiscard.length);
  const advance = {
    increase: "Advance threat", "add-agents": "Draw bottom card",
    intensify: "Intensify deck", pursuit: "Advance pursuit",
  };

  function proceed() {
    if (!next) return;
    const cue = step === "add-agents" && game.threatDeckCount ? "card-flip"
      : step === "intensify" && count ? "deck-shuffle" : null;
    if (!session.send(next.command) && cue) soundscape.playFoley(cue);
  }
</script>

<section class="escalation" aria-label="Escalation Sequence"
  {@attach feedback("EscalationCrisis", () => ({ step, left: decision.escalationsLeft, city: bottom?.city }))}>
  <div class="spread">
    <div class="cards" {@attach feedback("EscalationCardVisual", () => ({ city: bottom?.city }))}>
      <div class="alert" class:behind={step !== "increase"}>
        <DeckCard {palette} {mapBase} kind="escalation" artUrl={getCardArtUrl("special", "escalation")} fill />
      </div>
      {#if step === "add-agents" && game.threatDeckCount || bottom}
        <div class="draw" class:turn={!!bottom} class:trigger={source}>
          <canvas role="img" aria-label="Face-down card" {@attach printFace(back)}></canvas>
          {#if bottom}
            <div class="face"><Threat {palette} {mapBase} card={bottom} /></div>
          {/if}
        </div>
      {/if}
      {#if source}
        <div class="effect"><Threat {palette} {mapBase} card={source} /></div>
      {/if}
    </div>
    <div class="dispatch">
      <PaperSheet {palette} stock="margin" crease tilt={0.7} elevated seed={701}>
        <div class="wire">
          <header class="row">
            <span class="slug hot">Escalation{decision.escalationsLeft > 1 ? " × " + decision.escalationsLeft : ""}</span>
            <ol aria-label="Sequence">
              {#each phases as [id, name], i (id)}
                <li aria-current={step === id ? "step" : undefined}
                  {@attach feedback("EscalationStep", () => ({ step: id, active: step === id }))}>
                  {i + 1} {name}
                </li>
              {/each}
            </ol>
          </header>
          <div class="row track">
            <span class="stamp">Threat level</span>
            <div class="discs" role="img" aria-label={`Threat ${game.threatLevel}, space ${game.threatLevelIndex + 1} of ${discs.length}`}>
              {#each discs as disc, idx (idx)}
                <canvas aria-hidden="true" {@attach printFace(disc)}></canvas>
              {/each}
              <span class="marker" style:translate={`${game.threatLevelIndex * 100}% 0`}></span>
            </div>
            <strong>{game.threatLevel} Threat cards</strong>
          </div>
          <div aria-live="polite">
            {#key step}
              <div class="develop report">
                {#if step === "increase"}
                  <h2 class="ink">They’re closing in.</h2>
                  <p>{owner} drew an Escalation. {game.threatLevelIndex === discs.length - 1 ? "Threat is already at the last space." : "Move the marker one space before drawing from the bottom of the Threat deck."}</p>
                {:else if step === "add-agents"}
                  <h2 class="ink">The bottom card</h2>
                  {#if game.threatDeckCount}
                    <p>A city draws three Soviet agents. A fourth agent triggers an Incident.</p>
                    <div class="stock"><InlineSymbol id="agent" /> {game.supplies.agents} in reserve <InlineSymbol id="incident" /> {game.supplies.incidentOutbreakTokens} tokens left</div>
                  {:else}
                    <p>The Threat deck is empty. There’s no bottom card to draw.</p>
                  {/if}
                {:else if step === "intensify"}
                  {#if bottom}
                    {@const city = pack.cityById[bottom.city]}
                    {@const local = game.cities[bottom.city]}
                    <div class="row">
                      <h2 class="ink">{city.name}</h2>
                      {#if bottom.kind === "city"}
                        <div class="stock" aria-label={`${local.agents} agents now in ${city.name}`}>
                          {#each Array(local.agents) as _, i (i)}
                            <span class="develop" style:animation-delay={`${130 + i * 55}ms`}><InlineSymbol id="agent" size="2xl" /></span>
                          {/each}
                        </div>
                      {:else}
                        <span class="stock"><InlineSymbol id="medusa" /> Infection · {local.diseaseCubes} cubes</span>
                      {/if}
                    </div>
                  {:else}
                    <h2 class="ink">No bottom card</h2>
                  {/if}
                  {#if incidents.length}
                    <Pages items={incidents} size={1}>
                      {#snippet children(reports)}
                        {#each reports as event (event.seq)}
                          {@const report = incidentReport(view, event)}
                          <div class="incident">
                            <strong><InlineSymbol id="incident" /> Incident in {pack.cityById[event.city].name} · {pack.cityById[report.card.city].name} card</strong>
                            <p><b>{event.title}</b> — {report.detail}</p>
                          </div>
                        {/each}
                      {/snippet}
                    </Pages>
                  {:else if outbreaks.length}
                    <p><InlineSymbol id="outbreak" /> Outbreak · {outbreaks.map((e) => pack.cityById[e.city].name).join(", ")}</p>
                  {/if}
                  <p>{count === 0 ? "The Threat discard is empty." : `Shuffle ${count} discarded Threat ${count === 1 ? "card" : "cards"} back on top. Those cities are in the firing line again.`}</p>
                {:else}
                  <h2 class="ink">Pursuit spreads</h2>
                  <p>Advance into adjacent cities. Checkpoints and active teams block the trail. Reaching a Soviet city or running out of tokens costs the objective.</p>
                  <div class="stock"><InlineSymbol id="pursuit" /> {game.supplies.pursuitTokens} tokens in reserve</div>
                {/if}
              </div>
            {/key}
          </div>
          <footer class="row foot">
            <Inspect {stepAside} />
            <button type="button" class="go hot" disabled={!next} data-testid="escalation-continue" onclick={proceed}>
              {next ? step === "add-agents" && !game.threatDeckCount ? "Continue" : advance[step] : `Waiting for ${owner}`}
            </button>
          </footer>
        </div>
      </PaperSheet>
    </div>
  </div>

  {#if counter.length}
    <aside class="develop intercept" aria-label="Counter-Intelligence window">
      <PaperSheet {palette} stock="security" tilt={-0.8} seed={707}>
        <div class="intercept-body">
          <img src={getCardArtUrl("event", "counter-intelligence")} alt="" />
          <div class="report">
            <strong>{surname(view, counter[0]!.seat)} · Counter-Intelligence · Remove one discard from play</strong>
            <Pages items={counter} size={8}>
              {#snippet children(cards)}
                <div class="targets">
                  {#each cards as item (item.seat + item.key)}
                    <button type="button" class="pick" onclick={() => session.send(item.command)}
                      data-testid={`ci-${item.key}`} {@attach feedback("CounterIntelOption", () => ({ key: item.key }))}>
                      {pack.cityById[item.card.city].name}{item.card.kind === "infection" ? " · Infection" : ""}
                    </button>
                  {/each}
                </div>
              {/snippet}
            </Pages>
          </div>
        </div>
      </PaperSheet>
    </aside>
  {/if}
</section>

<style>
  .escalation { display: grid; gap: var(--space-4); justify-items: center; }
  .spread { display: flex; align-items: center; }
  .cards { width: 17rem; position: relative; z-index: 1; perspective: 60rem; }
  .alert, .draw {
    width: 14.75rem;
    filter: drop-shadow(0 1rem 0.8rem var(--border-paper));
    rotate: -7deg;
    transition: transform var(--duration-deliberate) var(--ease-mechanical);
  }
  .behind { transform: translate(-3.2rem,-0.4rem) rotate(-5deg); }
  .draw {
    position: absolute;
    inset: 0 auto auto 1.2rem;
    transform-style: preserve-3d;
    rotate: -2deg;
    filter: none;
    animation: slide-in var(--duration-standard) var(--ease-mechanical);
  }
  .draw > canvas, .face {
    position: absolute;
    inset: 0;
    width: 100%;
    border-radius: 0.4rem;
    backface-visibility: hidden;
    box-shadow: var(--shadow-lifted);
  }
  .face { transform: rotateY(180deg); }
  .turn { transform: rotateY(180deg); }
  .trigger { translate: -10rem 0; rotate: -10deg; transition: transform var(--duration-deliberate) var(--ease-mechanical), translate 400ms 180ms var(--ease-mechanical); }
  .effect {
    position: absolute;
    inset: 0 auto auto 1.2rem;
    width: 14.75rem;
    filter: drop-shadow(0 1rem 0.8rem var(--border-paper));
    rotate: 3deg;
    animation: slide-in var(--duration-standard) 330ms var(--ease-mechanical) backwards;
  }
  @keyframes slide-in { from { translate: 15rem 8rem; rotate: 18deg; opacity: 0; } }
  .dispatch { width: 35rem; }
  .slug { margin-left: calc(-1 * var(--space-8)); }
  ol, .stock, .discs { display: flex; align-items: center; }
  ol {
    gap: var(--space-3);
    font-family: var(--font-display);
    font-weight: 800;
    text-transform: uppercase;
    font-size: var(--font-size-control);
    color: var(--ink-paper-muted);
  }
  [aria-current] { color: var(--signal-espionage-deep); box-shadow: 0 0.18rem currentColor; }
  .track {
    padding: var(--space-2) 0;
    border-block: 1px solid var(--border-paper);
    font-size: var(--font-size-body);
  }
  .discs { position: relative; }
  .discs canvas { width: 2.05rem; padding: var(--space-0-5); }
  .marker {
    position: absolute;
    width: 2.05rem;
    height: 2.05rem;
    border-radius: 50%;
    border: 0.18rem solid var(--ink-paper);
    box-shadow: 0 2px 4px var(--border-paper), inset 0 0 0 0.15rem var(--surface-saffron);
    transition: translate var(--duration-deliberate) var(--ease-mechanical);
  }
  .report { display: grid; gap: var(--space-2); }
  .report h2 { font-size: var(--font-size-poster); }
  .stock { gap: var(--space-2); font-size: var(--font-size-body); font-weight: 600; }
  .stock span { filter: drop-shadow(0 2px 2px var(--border-paper)); }
  .incident { font-size: var(--font-size-body); }
  .incident strong { color: var(--signal-espionage-deep); }
  .intercept { width: 54rem; }
  .intercept-body {
    display: grid;
    grid-template-columns: 8rem 1fr;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-4);
  }
  .intercept img { mix-blend-mode: multiply; }
  .targets { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-1-5); }
  .targets .pick { font-size: var(--font-size-button); }
</style>
