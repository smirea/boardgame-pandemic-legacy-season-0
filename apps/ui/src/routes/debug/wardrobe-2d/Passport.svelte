<script lang="ts">
  import type { Affiliation } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import { PASSPORT_PRESETS } from "#lib/passports/passportData.ts";
  import type { Palette } from "#lib/scene/palette.ts";
  import { getCardArtUrl } from "#lib/story/artManifest.generated.ts";
  import Foil from "./Foil.svelte";
  import Portrait from "./Portrait.svelte";
  import { fitLine, papers, type Identity } from "./wardrobe.ts";
  import seal from "./art/seal.webp";
  import crown from "./art/crown.webp";

  let { identity = $bindable(), affiliation, born, palette }: {
    identity: Identity;
    affiliation: Affiliation;
    born: number;
    palette: Palette;
  } = $props();
  const paper = $derived(papers[affiliation]);
  const contact = $derived(PASSPORT_PRESETS.green[affiliation].assets[0]!);
  const fullName = $derived(identity.given + " " + identity.surname);
  let editing = $state(false);
  let given = $state("");
  let surname = $state("");

  function edit() {
    given = identity.given;
    surname = identity.surname;
    editing = true;
  }

  function sign(event: SubmitEvent) {
    event.preventDefault();
    identity.given = given.trim();
    identity.surname = surname.trim();
    editing = false;
  }

</script>

<section class="book" aria-label={`Passport of ${fullName}`} {@attach feedback("WardrobePassport", () => ({ affiliation }))}>
  <div class="photograph">
    <Portrait look={identity} crop="photo" label={`Passport photograph of ${fullName}`} />
  </div>
  <img src={seal} class="seal" alt="" />
  <div class="details">
    {#if affiliation === "allied"}
      <img src={crown} class="crest" alt="" />
    {:else}
      <span class="emblem" aria-hidden="true">{affiliation === "soviet" ? "★" : "✵"}</span>
    {/if}
    <div class="heading">{paper.heading}<br />Passport</div>
    {#if editing}
      <form onsubmit={sign} onkeydown={(e) => { if (e.key === "Escape") editing = false; }}>
        <input aria-label="Surname" autocomplete="off" required maxlength="12" bind:value={surname} {@attach (input) => input.select()} />
        <input aria-label="Given names" autocomplete="off" required maxlength="14" bind:value={given} />
        <div>
          <button type="button" onclick={() => (editing = false)}>Cancel</button>
          <button class="sign" disabled={!given.trim() || !surname.trim()}>Sign</button>
        </div>
      </form>
    {:else}
      <button class="name" type="button" aria-label={`Edit alias name, ${fullName}`} onclick={edit}>
        <strong {@attach fitLine}>{identity.surname.toUpperCase()}</strong>
        <span class="given"><em {@attach fitLine}>{identity.given}</em></span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17 16 4l4 4L7 21l-5 1zM17 3l2-2 4 4-2 2z" fill="currentColor"/></svg>
      </button>
      <div class="serial">{identity.serial}</div>
      <div class="birth"><em {@attach fitLine}>{identity.city} · {born}</em></div>
    {/if}
  </div>
  <div class="signature"><span {@attach fitLine}>{fullName}</span></div>
  <Foil {affiliation} {palette} bind:scratched={identity.scratched} />

  <aside class="occupation" {@attach feedback("WardrobeOccupation", () => ({ occupation: paper.occupation.id }))}>
    <h2>{paper.occupation.name}</h2>
    <img src={paper.print} alt="" />
    <p>{paper.occupation.text}</p>
    <i aria-hidden="true"></i>
  </aside>

  <figure class="contact">
    <img src={getCardArtUrl("asset", contact.assetId)} alt="Contact" />
    <figcaption>{contact.city}</figcaption>
  </figure>
  <img class="stamp entry" src={paper.stamps[0]} alt="Entry stamp" />
  <img class="stamp exit" src={paper.stamps[1]} alt="Exit stamp" />
</section>

<style>
  .book {
    position: relative;
    height: 100%;
    width: 100%;
    color: var(--ink-paper);
    font-family: var(--font-print);
    font-weight: 600;
    background: url("./art/book.webp") center / 100% 100%;
    filter: drop-shadow(0.22rem 0.6rem 0.36rem var(--surface-desk-wood-grain));
    animation: unfold var(--duration-standard) var(--ease-mechanical);
  }

  @keyframes unfold {
    from { transform: perspective(90rem) rotateX(6deg) scale(0.983); }
  }
  .photograph, .contact, .occupation {
    position: absolute;
    background: var(--light-lamp) var(--paper);
    background-blend-mode: multiply;
    box-shadow: 0 0.05rem 0.12rem var(--surface-ashtray), 0.12rem 0.28rem 0.5rem var(--surface-cigar);
  }
  .photograph {
    inset: 12% auto auto 7.8%;
    width: 21%;
    height: 46%;
    padding: var(--space-2);
    transform: rotate(-4deg);
  }
  .photograph :global(svg) {
    background:
      radial-gradient(ellipse at 27% 45%, var(--surface-manila-deep), var(--surface-photo-backdrop) 82%),
      var(--paper) center / cover;
    background-blend-mode: multiply;
    filter: saturate(0.77) sepia(0.12);
  }
  .seal, .stamp, .details, .signature {
    position: absolute;
    mix-blend-mode: multiply;
  }
  .seal {
    width: 9.5%;
    left: 20.4%;
    top: 46.2%;
    rotate: -12deg;
    opacity: 0.87;
    pointer-events: none;
  }
  .details {
    inset: 10% 52.5% auto 30%;
    height: 48%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    line-height: 1.06;
    text-align: center;
  }
  .crest { width: 25%; }
  .emblem { color: var(--ink-stamp-soviet); font-size: var(--font-size-display); }
  .heading {
    font-size: var(--font-size-card-title);
    color: var(--surface-passport-allied);
    text-transform: uppercase;
    font-style: italic;
    letter-spacing: 0.06em;
    line-height: 0.98;
  }
  .name {
    width: 100%;
    position: relative;
    border-block: 1px solid var(--ink-stamp-neutral);
    padding-block: var(--space-2);
    display: grid;
    justify-items: center;
    grid-template-columns: minmax(0,1fr);
    gap: var(--space-1);
    cursor: pointer;
  }
  .name :is(strong, em), .birth em, .signature span {
    display: block;
    white-space: nowrap;
    width: max-content;
  }
  .name strong { font-size: var(--font-size-overlay-title); font-weight: 600; }
  .given { width: 78%; display: flex; justify-content: center; }
  .name em { font-size: var(--font-size-sheet-title); }
  .name svg {
    position: absolute;
    width: var(--icon-size-sm);
    bottom: var(--space-1);
    right: 0;
    color: var(--ink-stamp-allied);
  }
  .name:hover { color: var(--ink-stamp-allied); background: var(--surface-ceramic); }
  form {
    width: 100%;
    display: grid;
    gap: var(--space-1);
    font-family: var(--font-ui);
    font-size: var(--font-size-button);
  }
  form input {
    width: 100%;
    padding: var(--space-1);
    background: var(--surface-sticker);
    color: var(--ink-paper);
    border-bottom: 1px solid currentColor;
  }
  form div {
    display: flex;
    justify-content: space-between;
  }
  form button { cursor: pointer; padding: var(--space-1) var(--space-2); }
  .sign { background: var(--surface-passport-allied); color: var(--surface-sticker); }
  .sign:disabled { opacity: 0.5; cursor: default; }
  .serial {
    letter-spacing: 0.14em;
    font-family: var(--font-typewriter);
    font-size: var(--font-size-card-title);
  }
  .birth, .signature {
    display: flex;
    justify-content: center;
  }
  .birth { width: 100%; font-size: var(--font-size-card-title); }
  .signature, figcaption {
    font-family: var(--font-signature);
    font-weight: 400;
    color: var(--surface-passport-neutral);
    line-height: 1;
    text-shadow: 0.03rem 0.02rem currentColor;
  }
  .signature {
    inset: 63.5% 54% auto 8.5%;
    font-size: var(--font-size-hero);
    rotate: -3deg;
    border-bottom: 1px solid var(--border-paper);
  }
  .occupation {
    inset: 10% 8% 42% 53%;
    transform: rotate(-1.8deg);
    border-radius: 2.5%;
    outline: 1px solid var(--ink-stamp-neutral);
    outline-offset: -0.5rem;
    display: grid;
    grid-template-rows: 20% 44% 36%;
    padding: var(--space-3-5);
    font-style: italic;
  }
  .occupation h2 {
    font-size: var(--font-size-overlay-title);
    color: var(--surface-passport-allied);
    line-height: 1.1;
    align-self: center;
    width: max-content;
    border-bottom: 0.15rem solid var(--signal-classified-deep);
  }
  .occupation img {
    height: 100%;
    width: 100%;
    object-fit: cover;
  }
  .occupation p {
    align-self: center;
    font-size: var(--font-size-button);
    line-height: 1.1;
  }
  i, i::before {
    position: absolute;
    border: 0.19rem solid var(--ink-passport-foil);
    border-radius: 2rem;
    box-shadow: inset 0.04rem 0.09rem 0.12rem var(--surface-coffee), 0.08rem 0.16rem 0.13rem var(--surface-cigar);
  }
  i {
    width: 8%;
    height: 32%;
    right: 8%;
    top: -13%;
    transform: rotate(8deg);
  }
  i::before {
    content: "";
    inset: 0.1rem;
    border-top-color: transparent;
  }
  .contact {
    inset: 61.5% 30.5% 10% 54%;
    rotate: -7deg;
    padding: var(--space-2);
    display: grid;
    grid-template-rows: 80% 20%;
    text-align: center;
  }
  .contact img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    mix-blend-mode: multiply;
  }
  figcaption { font-size: var(--font-size-display); }
  .stamp { width: 18.5%; height: 18%; opacity: 0.91; }
  .entry { right: 11%; top: 57%; rotate: -10deg; }
  .exit { right: 7.2%; bottom: 7.2%; rotate: -6deg; }
  @media (max-height: 50rem), (max-width: 84rem) {
    .heading, .birth, .serial { font-size: var(--font-size-button); }
    .name strong, .occupation h2 { font-size: var(--font-size-sheet-title); }
    .occupation p { font-size: var(--font-size-label); }
    .name em { font-size: var(--font-size-card-title); }
    .signature { font-size: var(--font-size-display); }
    figcaption { font-size: var(--font-size-overlay-title); }
  }
</style>
