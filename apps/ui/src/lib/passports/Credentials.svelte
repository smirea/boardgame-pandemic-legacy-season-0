<script lang="ts">
  import Beacon from "#lib/symbols/Beacon.svelte";
  import { contacts, isContact } from "#lib/audio/contacts.ts";
  import { pack, type AliasView, type AssetId } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import type { Palette } from "#lib/scene/palette.ts";
  import InspectSlip from "#lib/symbols/InspectSlip.svelte";
  import RulesCopy from "#lib/symbols/RulesCopy.svelte";
  import { printNotice } from "#lib/cards/PlayingCard.svelte";
  import { PrintFailures } from "#lib/cards/print.ts";
  import { contactPhoto, fitLine, occupationPrint, watchPrint } from "./prints.ts";
  import { assetDetails, liabilityDetails, occupationDetails } from "./identityDetails.ts";
  import { getAsset, paintContactStrike } from "./passportData.ts";
  import clip from "./art/brass.webp";

  type VisaId = Extract<AssetId, `visa-${number}`>;
  const reminders: Record<Exclude<AssetId, VisaId>, string> = {
    "auth-715": "1 action to remove all agents in an active team’s city.",
    "auth-424": "Remove 1 agent in an adjacent city once per turn.",
    "auth-405": "Discard a City card to move a team there.",
    "spy-camera": "Recover this city’s card from the discard pile.",
    "tracking-device": "Peek at up to 2 Threat cards for free during actions.",
    "gunbrella": "Neutralize 1 or 2 agents here.",
    "black-book": "Discard a City card to build a safehouse there.",
    "code-book": "Identify with 1 fewer card.",
    "forged-papers": "Fly commercial to a Soviet city with its card.",
    "experimental-medicine": "Remove all Disease cubes here.",
    "portable-computing-device": "Infiltrate with keypad numbers off by 1.",
    "suitcase-full-of-money": "Prevent 1 cover loss per box.",
    "shortwave-radio": "Identify from any safehouse.",
    "unapproved-supplements": "Remove 1 Disease cube in an adjacent city.",
    "infrared-goggles": "Gain 2 Action tokens on entry or exit once per turn.",
    "prescription-pills": "Hand limit +1 while active.",
    "shop-owner": "Here, trade 2 City cards for 1 from discards.",
    "crime-boss": "Remove 1 agent here or adjacent once per turn.",
    "politician": "Here, give a City card anywhere once per turn.",
    "dr-robert": "Start your turn here for 2 Action tokens.",
    "army-doctor": "Return all Symptom cards on arrival.",
    "field-medic": "Treat 1 cube here or next door.",
    "cobbler": "3 City cards to convert a local team.",
    "test-pilot": "Here, remove a Satellite for 1 action.",
  };

  function isVisa(id: AssetId): id is VisaId {
    return getAsset(id).category === "visa";
  }

  const id = $props.id();
  let { alias, palette, used }: {
    alias: AliasView;
    palette: Palette;
    used: readonly string[];
  } = $props();
  const { occupation: job, occupationStatus } = $derived(occupationDetails(alias.occupation, used));
  const plate = $derived(alias.occupation === null ? null : occupationPrint(alias.occupation));
  const failures = new PrintFailures();
  let credentials: HTMLElement;
  $effect.pre(() => {
    if (!failures.size && credentials?.querySelector(".notice :focus")) {
      credentials.focus({ preventScroll: true });
    }
  });
  const special = $derived(alias.specialization && pack.specializationById[alias.specialization]);
  const crowded = $derived(alias.assets.length + alias.liabilities.length >= 3);
  const threeAcross = $derived(alias.assets.length === 3);
  const wideLiability = $derived(crowded && alias.liabilities.length === 1);
  let pinned = $state<string>();
  function dismiss() {
    pinned = undefined;
  }
  function toggle(key: string) {
    pinned = pinned === key ? undefined : key;
  }
  function strike(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot cross out contact");
    paintContactStrike(ctx, palette, canvas.width, canvas.height, 1);
  }
</script>

<section class={{ crowded, threeAcross }} aria-label="Credentials" bind:this={credentials} tabindex="-1" {@attach feedback("PassportCredentials", () => ({ occupation: alias.occupation }))}>
  {#if plate && job}
    {#key job.id}
    <article data-response data-ping={`occupation:${job.id}`}>
      <h2><span {@attach fitLine}>{job.name}</span></h2>
      <img class="plate" src={plate} alt="" {@attach watchPrint(failures, () => job.name)} />
      <p><RulesCopy help text={job.text} />
        {#if occupationStatus}<strong>{occupationStatus}</strong>{/if}
      </p>
      <svg width="0" height="0" aria-hidden="true">
        <filter id={id} color-interpolation-filters="sRGB">
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 -5 5 0" />
        </filter>
      </svg>
      <img class="clip" src={clip} alt="" {@attach watchPrint(failures, () => "paper clip")} style:filter={'url(#' + id + ') drop-shadow(0.12rem 0.2rem 0.11rem var(--surface-coffee))'} />
    </article>
    {/key}
  {/if}
  {@render printNotice(failures, '[aria-label="Credentials"]')}
  {#if special}
    <p class="special" data-ping={`specialization:${special.id}`}><strong>{special.name}</strong> <RulesCopy help text={special.text} /></p>
  {/if}
  {#if alias.assets.length || alias.liabilities.length}
    <div class="records" onfocusout={dismiss}>
      {#each alias.assets as item (item.id)}
        {const { asset, label, city, status } = $derived(assetDetails(item, used))}
        {const hint = $derived(isVisa(item.id) ? "Move here for 1 action." : reminders[item.id])}
        <InspectSlip {palette} headline={city ? label + " · " + city : label} stamp={status || undefined} align="right" placement="top" compact
          retainOnActivation pinned={pinned === item.id} disabled={!!pinned && pinned !== item.id} ondismiss={dismiss}>
          {#snippet trigger()}
            <button type="button" data-ping={`asset:${item.id}`} class={{ dead: item.dead, photo: asset.category === "contact" }} aria-describedby={id + item.id}
              aria-pressed={pinned === item.id} onclick={() => toggle(item.id)}>
              {#if pinned === item.id}<Beacon shape="box" preset="selected" />{/if}
              {#if asset.category === "contact"}
                <img src={contactPhoto(item.id)} alt="" {@attach watchPrint(failures, () => asset.name)} />
              {/if}
              <span>
                <span hidden id={id + item.id}>{asset.text}</span>
                <strong>{asset.name}</strong>
                {#if isContact(item.id) && contacts[item.id].name !== asset.name}
                  <span class="name">{contacts[item.id].name}</span>
                {/if}
                {#if city}<em>{city}</em>{/if}
                {#if status}
                  <em class="status" data-ink>{status}</em>
                {:else if !threeAcross || asset.category !== "contact"}
                  <span class="hint"><RulesCopy text={hint} /></span>
                {/if}
                {#if asset.maxBoxes}
                  <span class="uses" aria-label={item.boxesChecked + " of " + asset.maxBoxes + " used"}>
                    {#each Array(asset.maxBoxes) as _, n (n)}<i>{#if n < item.boxesChecked}<span data-ink>×</span>{/if}</i>{/each}
                  </span>
                {/if}
              </span>
              {#if item.dead}<canvas data-ink width="280" height="176" aria-hidden="true" {@attach strike}></canvas>{/if}
            </button>
          {/snippet}
          <RulesCopy text={asset.text} />
          {#if asset.maxBoxes}<p>{item.boxesChecked} of {asset.maxBoxes} used</p>{/if}
        </InspectSlip>
      {/each}
      {#each alias.liabilities as item (item.id)}
        {const { liability, region } = $derived(liabilityDetails(item))}
        <InspectSlip {palette} headline={region ? liability.name + " · " + region : liability.name} stamp="Liability" tone="refusal" align="right" placement="top" compact
          retainOnActivation pinned={pinned === item.id} disabled={!!pinned && pinned !== item.id} ondismiss={dismiss}>
          {#snippet trigger()}
            <button type="button" data-ping={`liability:${item.id}`} class={['liability', { wide: wideLiability }]} aria-describedby={id + item.id}
              aria-pressed={pinned === item.id} onclick={() => toggle(item.id)}>
              {#if pinned === item.id}<Beacon shape="box" preset="selected" />{/if}
              <strong>{liability.name}{#if region}{wideLiability ? " · " : " "}<em>{region}</em>{/if}</strong>
              <span id={id + item.id} hidden={!wideLiability}><RulesCopy text={liability.text} /></span>
            </button>
          {/snippet}
          <RulesCopy text={liability.text} />
        </InspectSlip>
      {/each}
    </div>
  {/if}
</section>

<style>
  section {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    line-height: 1.1;
  }
  article {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    flex: 1;
    min-height: 0;
    background: var(--surface-manila) var(--paper);
    background-blend-mode: multiply;
    padding: var(--space-5);
    outline: 1px solid var(--surface-passport-allied);
    outline-offset: -0.65rem;
    border-radius: 0.8rem;
    box-shadow: 0 0.16rem var(--surface-ashtray), var(--shadow-slip);
    rotate: -1.8deg;
  }
  h2 {
    width: 83%;
    color: var(--surface-passport-allied);
    font-style: italic;
    font-size: var(--font-size-hero);
    display: grid;
    justify-items: start;
    grid-template-columns: minmax(0, 1fr);
    margin-bottom: var(--space-2);
  }
  h2 span { width: max-content; transform-origin: left; }
  h2::after { content: ""; width: 68%; height: 0.19rem; background: var(--surface-vermilion); }
  .plate { width: 100%; height: 100%; object-fit: cover; min-height: 0; }
  .clip {
    position: absolute;
    top: -2.85rem;
    right: 10%;
    width: 7.8%;
    rotate: 10deg;
  }
  article p {
    margin-top: var(--space-2);
    font-style: italic;
    font-size: var(--font-size-sheet-title);
  }
  .special {
    border-block: 0.18rem double var(--surface-ashtray);
    padding: var(--space-2) var(--space-1);
    font-size: var(--font-size-card-title);
    color: var(--surface-coffee);
  }
  .special strong {
    margin-right: var(--space-2);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-stamp-allied);
  }
  .records {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-2);
    height: 31%;
    align-items: stretch;
  }
  .records > :global(*) { grid-column: span 3; justify-content: center; min-width: 0; min-height: 0; }
  .threeAcross .records > :global(.inspect-anchor:has(button:not(.liability))) { grid-column: span 2; }
  .records > :global(.inspect-anchor:has(.wide)) { grid-column: span 6; }
  .records:has(> :nth-child(3)) { grid-auto-rows: minmax(0, 1fr); }
  .records:has(> :nth-child(3)):has(:global(.liability)) { grid-template-rows: 3fr 2fr; }
  .records > :global(.inspect-anchor:nth-child(odd)) { rotate: -2deg; }
  .records > :global(.inspect-anchor:nth-child(even)) { rotate: 1.6deg; }
  button {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    position: relative;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    cursor: pointer;
    box-shadow: 0 0.12rem 0.32rem var(--surface-ashtray);
    background: var(--surface-sticker) var(--paper);
    background-blend-mode: multiply;
    color: var(--surface-coffee);
    padding: var(--space-2);
    font-size: var(--font-size-body);
    line-height: 1.02;
  }
  button:hover, button[aria-pressed="true"] { translate: 0 -0.15rem; }
  .hint {
    display: block;
    font-size: var(--font-size-label);
    line-height: 1.08;
    text-wrap: balance;
    margin-top: var(--space-1);
  }
  .status { color: var(--ink-stamp-soviet); }
  .photo { flex-direction: row; }
  .photo > span { min-width: 0; overflow-wrap: anywhere; }
  .photo img { width: 40%; height: 100%; min-height: 0; object-fit: cover; object-position: 50% 32%; }
  .crowded .photo img { width: 31%; }
  .crowded .photo { padding-block: var(--space-1); }
  .crowded .records:has(.photo):has(.wide) { grid-template-rows: 2fr 1fr; }
  .records:has(.photo) .wide { padding-block: 0; gap: 0; font-size: var(--font-size-label); line-height: 1; }
  .name { display: block; font-size: var(--font-size-label); }
  .threeAcross .photo em { font-size: var(--font-size-label); }
  .dead canvas { position: absolute; inset: 0 auto 0 0; height: 100%; width: 49%; }
  .dead strong { text-decoration: line-through; }
  em { display: block; color: var(--ink-stamp-allied); }
  .liability {
    color: var(--ink-stamp-soviet);
    outline: 0.2rem double;
    outline-offset: -0.3rem;
    text-transform: uppercase;
    letter-spacing: 0.025em;
  }
  .liability em { color: inherit; text-transform: none; }
  .wide em { display: inline; }
  .wide span { font-size: var(--font-size-label); text-transform: none; letter-spacing: normal; text-wrap: balance; }
  .uses { font-variant-numeric: tabular-nums; display: flex; justify-content: center; gap: var(--space-1); margin-top: var(--space-1); }
  i { width: 1em; height: 1em; border: 1px solid; }
  @container booklet (width < 62rem) {
    section { gap: var(--space-2); }
    article { padding: var(--space-3); outline-offset: -0.4rem; }
    h2 { font-size: var(--font-size-overlay-title); }
    .clip { top: -1.875rem; }
    article p { font-size: var(--font-size-body); }
    .special { padding-block: var(--space-1); font-size: var(--font-size-label); }
    section:has(.records, .special) {
      padding: var(--space-2); overflow-y: auto; /* lint-design:allow-scroll */
      overscroll-behavior: contain;
    }
    article { min-height: min-content; }
    .plate { contain: size; }
    section:has(.records, .special) article { grid-template-rows: auto minmax(3rem, 1fr) auto; }
    .records { flex: none; height: auto; }
    button { font-size: var(--font-size-label); min-height: var(--touch-target, 0rem); overflow-wrap: anywhere; }
  }
</style>
