<script lang="ts">
  import { pack } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { passportForSeat } from "#lib/game/seatHelpers.ts";
  import { paintCoverPipCanvas, type CoverPip } from "#lib/passports/passportData.ts";
  import { getCardArtUrl } from "#lib/story/storyData.ts";
  import { stickerPaperTextureUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import InlineSymbol from "#lib/symbols/InlineSymbol.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { choices, surname, type CrisisProps } from "./decision.ts";
  import Inspect from "./Inspect.svelte";
  import Pages from "./Pages.svelte";
  import PortraitPrint from "./PortraitPrint.svelte";

  let { view, session, palette, decision, stepAside }: CrisisProps<"cover-mitigation" | "choose-liability"> = $props();
  const player = $derived(view.game!.players[decision.seat]);
  const owner = $derived(surname(view, decision.seat));
  const target = $derived(decision.t === "choose-liability" ? decision.targetAlias : undefined);
  const passport = $derived(target?.passport ?? passportForSeat(view, player.seat));
  const affiliation = $derived(target?.affiliation ?? player.activeAlias!);
  const alias = $derived(view.campaign.passports[passport].aliases[affiliation]);
  const cover = $derived(choices(view, "cover-mitigation"));
  const scratch = $derived(cover.find((o) => o.answer.choice === "scratch"));
  const suitcase = $derived(cover.find((o) => o.answer.choice === "suitcase"));
  const manager = $derived(cover.filter((o) => o.answer.choice === "collective-manager"));
  const liabilities = $derived(choices(view, "choose-liability"));
  const paper = $derived(stickerPaperTextureUrl(palette, 61));
  const location = $derived(player.infiltration ? pack.roomById[player.infiltration.room].name : pack.cityById[player.location].name);
  const remaining = $derived(alias.coverTrackLength - alias.coverScratched);
  let rubbing = $state(false);
  let progress = $state(0);

  function pip(image: HTMLCanvasElement, revealed: CoverPip | undefined, wear = 0) {
    image.width = image.height = 160;
    const ctx = image.getContext("2d")!;
    ctx.scale(2, 2);
    paintCoverPipCanvas(ctx, palette, revealed ?? "empty", revealed ? 1 : wear, 17, 80);
  }

  function loseCover() {
    if (!scratch) return;
    rubbing = false;
    progress = 0;
    session.send(scratch.command);
  }

  function rub(event: PointerEvent) {
    if (!rubbing || !scratch) return;
    progress += Math.hypot(event.movementX, event.movementY) / 105;
    if (progress >= 0.92) loseCover();
  }
</script>

<section class="exposure develop" class:liability={decision.t === "choose-liability"}
  aria-label={decision.t === "choose-liability" ? "Assign Permanent Liability" : "Cover Compromised"}
  {@attach feedback("CoverDecision", () => ({ passport, affiliation, seat: decision.seat }))}>
  <div class="photo">
    <PortraitPrint {palette} seat={passport} {affiliation}>
      <div class="name"><InlineSymbol id={affiliation} /> {alias.name}</div>
      <span class="stamp">{target ? affiliation + " alias" : location}</span>
    </PortraitPrint>
  </div>

  <div class="sheet">
    <PaperSheet {palette} stock="margin" crease tilt={0.6} seed={719} elevated>
      <div class="wire">
        {#if decision.t === "cover-mitigation"}
          <header class="row">
            <span class="slug hot">Cover at risk</span>
            <Inspect {stepAside} />
          </header>
          <div>
            <h2 class="ink">{decision.source}</h2>
            <p>{remaining ? "Rub the foil to lose one cover." : "One more loss burns this alias."}{decision.more ? ` Then face ${decision.more} more.` : ""}</p>
          </div>

          <div class="row foot" {@attach feedback("CoverFoilPip", () => ({ seat: player.seat, progress }))}>
            {#if remaining}
              <canvas
                class="foil"
                class:rubbing
                aria-label="Rub the silver foil to lose one cover"
                {@attach (node) => pip(node, undefined, progress)}
                onpointerdown={(event) => {
                  if (!scratch || event.button !== 0) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  rubbing = true;
                }}
                onpointermove={rub}
                onlostpointercapture={() => (rubbing = false)}
              ></canvas>
            {/if}
            <div class="track">
              <span class="stamp">{remaining} cover left</span>
              <div class="pips">
                {#each Array(alias.coverTrackLength) as _, i (i)}
                  {@const revealed = alias.revealedCoverTrack[i]}
                  <canvas class:next={i === alias.coverScratched} aria-label={revealed ?? "Sealed"}
                    {@attach (node) => pip(node, revealed)}></canvas>
                {/each}
              </div>
            </div>
            <button type="button" class="go hot" data-testid="cover-scratch-btn" disabled={!scratch} onclick={loseCover}>
              {scratch ? remaining ? "Scratch foil" : "Burn alias" : `Waiting for ${owner}`}
            </button>
          </div>

          {#if suitcase || manager.length}
            <div class="alternatives">
              <strong class="stamp">Prevent this loss</strong>
              {#if suitcase}
                <button type="button" class="pick money" data-testid="cover-suitcase-btn"
                  onclick={() => session.send(suitcase!.command)}
                  {@attach feedback("CoverMitigationOption", () => ({ kind: "suitcase" }))}>
                  <img src={getCardArtUrl("asset", "suitcase-full-of-money")} alt="" />
                  Use Suitcase Full of Money
                </button>
              {/if}
              {#if manager.length}
                <strong>Collective Manager · Discard a city</strong>
                <div class="cities">
                  {#each manager as opt (opt.key)}
                    {@const card = player.hand.find((entry) => entry.id === opt.answer.card)!.card}
                    {#if card.kind === "city"}
                      <button type="button" class="pick" onclick={() => session.send(opt.command)}
                        {@attach feedback("CoverMitigationOption", () => ({ kind: "collective-manager", key: opt.key }))}>
                        <InlineSymbol id={pack.cityById[card.city].affiliation} /> {pack.cityById[card.city].name}
                      </button>
                    {/if}
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
        {:else}
          {@const region = pack.regionNames[decision.region]}
          <header class="row">
            <span class="slug hot">Cover lost · {region}</span>
            <Inspect {stepAside} />
          </header>
          <h2 class="ink">Choose a permanent liability</h2>
          {#if liabilities.length}
            <div class="stickers" {@attach feedback("LiabilitySpread", () => ({ region, passport }))}>
              <Pages items={liabilities} size={6}>
                {#snippet children(options)}
                  <div class="sheet-of-six develop">
                    {#each options as opt (opt.key)}
                      {@const item = pack.liabilityById[opt.answer.liability]}
                      <button type="button" class="sticker" style:background-image={`url(${paper})`}
                        onclick={() => session.send(opt.command)} data-testid={`liability-${item.id}`}
                        {@attach feedback("LiabilitySticker", () => ({ id: item.id }))}>
                        <strong>{item.name}</strong>
                        <span><RulesCopy text={item.text.replace("the marked region", region)} /></span>
                      </button>
                    {/each}
                  </div>
                {/snippet}
              </Pages>
            </div>
          {:else}
            <p>Waiting for {owner}</p>
          {/if}
        {/if}
      </div>
    </PaperSheet>
  </div>
</section>

<style>
  .exposure { display: flex; align-items: center; }
  .photo { width: 16rem; z-index: 1; }
  .name {
    font-family: var(--font-display);
    font-weight: 800;
    text-transform: uppercase;
    line-height: 1;
    font-size: var(--font-size-overlay-title);
    overflow-wrap: anywhere;
  }
  .sheet { width: 35rem; margin-left: calc(-1 * var(--space-2)); }
  .wire { padding-left: var(--space-8); }
  .liability .sheet { width: 45rem; }
  h2 + p { margin-top: var(--space-2); }
  .foil { width: 5rem; height: 5rem; cursor: grab; touch-action: none; }
  .rubbing { cursor: grabbing; }
  .track { flex: 1; }
  .pips { display: flex; }
  .pips canvas { width: 1.26rem; height: 1.26rem; }
  .next { outline: 0.12rem solid var(--signal-espionage-deep); border-radius: 50%; }
  .alternatives, .stickers { display: grid; gap: var(--space-2); }
  .money, .cities { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .money img { width: 4.5rem; }
  .sheet-of-six { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
  .sticker {
    display: grid;
    align-content: start;
    text-align: left;
    padding: var(--space-2) var(--space-3);
    background-color: var(--surface-sticker);
    border: 1px solid var(--border-paper);
    border-radius: 0.3rem;
    box-shadow: 0 3px 4px var(--border-paper);
    font-size: var(--font-size-body);
    line-height: 1.2;
    cursor: pointer;
    transition: transform var(--duration-fast) var(--ease-mechanical);
  }
  .sticker strong {
    color: var(--signal-espionage-deep);
    font-family: var(--font-display);
    text-transform: uppercase;
    font-size: var(--font-size-card-title);
    margin-bottom: var(--space-1);
  }
  .sticker:is(:hover,:focus-visible) { transform: translateY(-0.25rem) rotate(-1deg); box-shadow: var(--shadow-slip); }
</style>
