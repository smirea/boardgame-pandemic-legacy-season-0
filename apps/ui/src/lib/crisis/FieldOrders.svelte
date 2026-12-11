<script lang="ts">
  import { pack, REGIONS, type Answer, type AssetId, type CityId, type RegionId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import AgentPortrait from "#lib/agents/AgentPortrait.svelte";
  import { soundscape } from "#lib/audio/soundscape.svelte.ts";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { cleanOptionLabel } from "#lib/hud/liveActions.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { choices, surname, type CrisisProps } from "./decision.ts";
  import Inspect from "./Inspect.svelte";
  import Pages from "./Pages.svelte";
  import Threat from "./Threat.svelte";

  type Order = "place-counter-surveillance" | "free-infrared-goggles" | "distribute-action-tokens"
    | "choose-return-symptom" | "remove-agents-board" | "reveal-pearl-tokens" | "place-free-checkpoint"
    | "remove-safehouse" | "border-security" | "room-choice";

  let { view, session, palette, mapBase, decision, stepAside, onopensite }: CrisisProps<Order> & {
    onopensite?: (site: "pearl") => void;
  } = $props();

  const titles = {
    "place-counter-surveillance": "Erase surveillance",
    "free-infrared-goggles": "Issue infrared goggles",
    "distribute-action-tokens": "Assign an action token",
    "choose-return-symptom": "Return a symptom card?",
    "remove-agents-board": "Remove a Soviet agent",
    "reveal-pearl-tokens": "Reveal a security token",
    "place-free-checkpoint": "Place a checkpoint",
    "remove-safehouse": "Safehouse compromised",
    "border-security": "Border security",
  };
  const game = $derived(view.game!);
  const owner = $derived(view.decisionOwner && surname(view, view.decisionOwner));
  const incident = $derived.by(() => {
    const d = decision;
    if (d.t !== "remove-safehouse") return;
    return game.gameEndArea.findLast((c) => c.kind === "city" && d.source.startsWith(pack.cityById[c.city].name + " ("));
  });
  const room = $derived(decision.t === "room-choice" ? pack.roomById[decision.room] : null);
  const options = $derived(choices(view, decision.t));
  let region = $state<RegionId | "all">("all");
  let asset = $state<AssetId>();

  function cities(answer: Extract<Answer, { t: Order }>): CityId[] {
    if ("city" in answer) return [answer.city];
    if (answer.t === "place-free-checkpoint") return [answer.a, answer.b];
    if (answer.t === "border-security" && answer.neighbor) return [answer.neighbor];
    if (answer.t === "room-choice" && "city" in answer.choice && answer.choice.city) return [answer.choice.city];
    return [];
  }

  const orders = $derived.by(() => {
    const displayed = new Set<AssetId>();
    return options.filter(({ answer }) => {
      if (answer.t === "room-choice" && answer.choice.room === "lg-armory" && !answer.choice.skip && answer.choice.city) {
        const id = answer.choice.asset;
        if (asset) return asset === id;
        if (displayed.has(id)) return false;
        displayed.add(id);
        return true;
      }
      return !asset;
    });
  });
  const regions = $derived(REGIONS.filter((id) => orders.some(({ answer }) =>
    cities(answer).some((city) => pack.cityById[city].region === id),
  )));
  const filtered = $derived(orders.filter(({ answer }) =>
    region === "all" || !cities(answer).length || cities(answer).some((city) => pack.cityById[city].region === region),
  ));

  function choose(opt: (typeof orders)[number]) {
    const { answer } = opt;
    if (!asset && answer.t === "room-choice" && answer.choice.room === "lg-armory" && !answer.choice.skip && answer.choice.city) {
      asset = answer.choice.asset;
      region = "all";
      soundscape.playFoley("paper-slide");
      return;
    }
    session.send(opt.command);
  }
</script>

<section class="orders develop" aria-label={room ? room.name : "Field orders"}
  {@attach feedback("CrisisOrders", () => ({ kind: decision.t, region, asset }))}>
  {#if incident}
    <div class="threat"><Threat {palette} {mapBase} card={incident} /></div>
  {/if}
  <div class="docket" class:compact={incident || orders.length < 5}>
    <PaperSheet {palette} stock={room ? "security" : "margin"} tilt={0.45} seed={769} crease elevated>
      <div class="wire">
        <div class="row">
          <span class="slug" class:hot={decision.t === "remove-safehouse"}>
            {#if decision.t === "remove-safehouse"}Incident · {pack.regionNames[decision.region]}
            {:else if room}{pack.sites[room.site].name}
            {:else if decision.t === "border-security"}{pack.cityById[game.players[decision.seatsLeft[0]!].location].name}
            {:else if "source" in decision}{decision.source.replace(/^(Debrief \d+|Legacy sealed-\S+) \((.+)\)$/, "$2")}
            {/if}
          </span>
          {#if owner}<strong class="stamp">{owner}</strong>{/if}
          <Inspect {stepAside} />
        </div>
        <header class="row">
          {#if decision.t === "border-security" || decision.t === "place-free-checkpoint"}
            <img class="engraving" src={getCardArtUrl("event", "border-security")} alt="" />
          {:else if decision.t === "free-infrared-goggles"}
            <img class="engraving" src={getCardArtUrl("asset", "infrared-goggles")} alt="" />
          {:else if decision.t === "reveal-pearl-tokens"}
            <img class="engraving" src={getCardArtUrl("event", "decryption-book")} alt="" />
          {:else if asset}
            <img class="engraving" src={getCardArtUrl("asset", asset)} alt="" />
          {/if}
          <div class="lead">
            <h2 class="ink">
              {#if asset}{pack.assetById[asset].name}
              {:else if decision.t === "room-choice"}{pack.roomById[decision.room].name}
              {:else}{titles[decision.t]}{/if}
            </h2>
            {#if asset}
              <p><RulesCopy text={pack.assetById[asset].text} /></p>
              <button type="button" class="quiet" onclick={() => { asset = undefined; region = "all"; }}>← Back to armory</button>
            {:else if room}
              <p><RulesCopy text={room.text} /></p>
            {:else if decision.t === "remove-safehouse"}
              <p>Choose one safehouse to remove.</p>
            {:else if decision.t === "free-infrared-goggles"}
              <p><RulesCopy text={pack.assetById["infrared-goggles"].text} /></p>
            {:else if decision.t === "reveal-pearl-tokens" && onopensite}
              <button type="button" class="quiet" onclick={() => onopensite?.("pearl")} data-testid="open-pearl-for-tokens">Inspect PEARL blueprint</button>
            {:else if decision.t === "border-security"}
              <p>{decision.placedByCurrent} placed by {owner} so far.</p>
            {/if}
          </div>
          {#if "remaining" in decision}<strong class="stamp">{decision.remaining} left</strong>{/if}
        </header>

        {#if regions.length > 1 && orders.length > 9}
          <div class="row foot" role="group" aria-label="Filter by region">
            {#each ["all" as const, ...regions] as id (id)}
              <button type="button" class="quiet" aria-pressed={region === id} onclick={() => (region = id)}>
                {id === "all" ? "All regions" : pack.regionNames[id]}
              </button>
            {/each}
          </div>
        {/if}

        {#if options.length}
          {#key asset + ":" + region}
            <Pages items={filtered} size={9}>
              {#snippet children(items)}
                <div class="choices develop" class:few={items.length <= 4}>
                  {#each items as opt (opt.key)}
                    {@const a = opt.answer}
                    <button type="button" class="pick" data-testid={`decide-${opt.key}`} onclick={() => choose(opt)}
                      {@attach feedback("DecisionOption", () => ({ decision: decision.t, key: opt.key }))}>
                      {#if a.t === "distribute-action-tokens"}
                        <AgentPortrait {palette} seat={passportForSeat(view, a.seat)} size="xs" transparent />
                        <span>{surname(view, a.seat)}<small>{pack.cityById[game.players[a.seat].location].name} · {game.players[a.seat].actionTokens} held</small></span>
                        <InlineSymbol id="action" size="xl" />
                      {:else if a.t === "free-infrared-goggles" && a.passport && a.affiliation}
                        <AgentPortrait {palette} seat={a.passport} affiliation={a.affiliation} size="xs" transparent />
                        <span>{view.campaign.passports[a.passport].aliases[a.affiliation].name}<small>{a.affiliation}</small></span>
                      {:else if a.t === "choose-return-symptom" && a.seat}
                        {@const symptom = game.players[a.seat].hand.find((e) => e.id === a.card)!.card}
                        {#if symptom.kind === "symptom"}
                          <img src={getCardArtUrl("symptom", symptom.name)} alt="" />
                          <span>{symptom.name}<small>{surname(view, a.seat)}</small></span>
                        {/if}
                      {:else if a.t === "remove-agents-board" || a.t === "remove-safehouse" || a.t === "place-counter-surveillance"}
                        <InlineSymbol id={a.t === "remove-agents-board" ? "agent" : a.t === "remove-safehouse" ? "safehouse" : "surveillance"} size="xl" />
                        {pack.cityById[a.city].name}
                        {#if a.t !== "remove-safehouse"}
                          <small>{a.t === "remove-agents-board" ? game.cities[a.city].agents : game.cities[a.city].surveillance} here</small>
                        {/if}
                      {:else if a.t === "place-free-checkpoint" || a.t === "border-security" && a.neighbor}
                        <span>{a.t === "place-free-checkpoint" ? pack.cityById[a.a].name + " ↔ " + pack.cityById[a.b].name : "To " + pack.cityById[a.neighbor!].name}
                          {#if a.relocateFrom}<small>Move from {a.relocateFrom.map((id) => pack.cityById[id].name).join(" ↔ ")}</small>{/if}
                        </span>
                      {:else if a.t === "room-choice" && a.choice.room === "lg-armory" && !a.choice.skip}
                        {#if asset && a.choice.city}
                          <InlineSymbol id={pack.cityById[a.choice.city].affiliation} /> {pack.cityById[a.choice.city].name}
                        {:else}
                          <img src={getCardArtUrl("asset", a.choice.asset)} alt="" />
                          <span>{pack.assetById[a.choice.asset].name}{#if a.choice.city}<small>Choose city →</small>{/if}</span>
                        {/if}
                      {:else}
                        {cleanOptionLabel(view, opt.label).replace(/ \(\+ Debrief \d+\)$/, "")}
                      {/if}
                    </button>
                  {/each}
                </div>
              {/snippet}
            </Pages>
          {/key}
        {:else}
          <p>Waiting for {owner}</p>
        {/if}
      </div>
    </PaperSheet>
  </div>
</section>

<style>
  .orders { display: flex; align-items: center; }
  .threat { width: 14rem; rotate: -6deg; z-index: 1; }
  .docket { width: 52rem; }
  .compact { width: 39rem; }
  .slug { margin-left: calc(-1 * var(--space-8)); }
  .stamp { flex-shrink: 0; }
  .lead { flex: 1; }
  .lead p { margin-top: var(--space-2); }
  .engraving { width: 8rem; mix-blend-mode: multiply; }
  .choices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2); }
  .choices.few { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pick { display: flex; align-items: center; gap: var(--space-2); overflow-wrap: anywhere; }
  .pick img { width: 4rem; }
  .pick span { flex: 1; }
  .quiet[aria-pressed="true"] { color: var(--signal-espionage-deep); text-decoration-thickness: 0.2rem; }
  small { display: block; font-family: var(--font-ui); font-size: var(--font-size-label); font-weight: 500; }
</style>
