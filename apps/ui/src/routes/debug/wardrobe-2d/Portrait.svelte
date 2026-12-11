<script lang="ts">
  import { cuts, hats, suits, type Look } from "./wardrobe.ts";

  let { look, crop, label }: { look: Look; crop: keyof typeof views; label?: string } = $props();
  const views = {
    poster: "0 -20 600 1028",
    photo: "117 -8 354 474",
  };
  const hair = $derived(cuts[look.hair]);
  const hat = $derived(hats[look.hat].image);
  const wire = $derived(look.glasses === "wire");
  const sun = $derived(look.glasses === "sun");
</script>

<svg
  viewBox={views[crop]}
  preserveAspectRatio="xMidYMin slice"
  role={label ? "img" : undefined}
  aria-label={label}
  aria-hidden={!label}
>
  <image href={suits[look.suit].image} y="220" width="600" height="790" />
  <image href={hair.image} x="110" width="380" height="340" />
  {#if hat}
    <image href={hat} x="110" width="380" height="340" />
  {/if}
  {#if look.glasses !== "none"}
    <g transform={hair.frame} class="spectacles" stroke-linejoin="round">
      <g class:wire stroke="currentColor" fill="none">
        <path d="M226 194 Q227 190 237 184 L274 156" stroke-width={wire ? 2 : 6} />
        <path d="M331 169 Q340 162 350 171" stroke-width={wire ? 2 : 6} />
        <g
          fill={sun ? "var(--surface-photo-backdrop-edge)" : "var(--surface-security-paper)"}
          fill-opacity={sun ? 0.89 : 0.06}
          stroke-width={wire ? 1.85 : 4.6}
        >
          {#if wire}
            <ellipse cx="302" cy="171" rx="29" ry="25" />
            <ellipse cx="372" cy="175" rx="23" ry="23" />
          {:else}
            <path d="M263 146 Q308 141 332 162 Q335 191 307 193 Q279 196 271 168 Z" />
            <path d="M350 166 Q368 151 403 156 L394 181 Q389 198 370 196 Q348 193 350 166 Z" />
          {/if}
        </g>
      </g>
      {#if !wire}
        <path fill="var(--ink-paper)" d="M259 142 Q307 136 333 160 L330 167 Q308 148 265 151 L266 163 L258 154 Z M349 165 Q367 149 407 152 L402 167 L396 169 L397 160 Q370 157 349 171Z" />
        <path fill="var(--surface-ashtray)" d="M244 174l3 3 8-6-4-4z M268 144l3 6 8-1-3-7z M281 142l4 6h5l-3-6z M319 179l3 2 6-8-3-1z M362 157l4 3 7-3-4-3z M390 189l4-6-3-1-4 5z M288 190l7 4 4-3-6-2z" />
        <path fill="var(--light-lamp)" d="M263 148 l5 -1 3 2 -4 2Z M397 156 h5 l-3 3Z M278 145 Q296 144 313 151 Q295 146 280 147Z" />
      {/if}
      <path d="M277 156 Q294 150 306 157 L279 167Z M363 165 Q373 159 388 162 L361 173Z" fill="var(--light-lamp)" opacity={sun ? 0.5 : 0.28} />
    </g>
  {/if}
</svg>

<style>
  svg {
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  .spectacles {
    color: var(--surface-coffee);
    filter: drop-shadow(0.08rem 0.26rem 0.035rem color-mix(in srgb, var(--surface-coffee) 44%, transparent));
  }
  .wire {
    color: var(--ink-liability);
    filter: drop-shadow(0.04rem 0.06rem var(--surface-coffee));
  }
</style>
