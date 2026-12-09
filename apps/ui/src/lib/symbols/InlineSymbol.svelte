<script lang="ts">
  import { SYMBOL_BY_ID, type SymbolId } from "./symbols.ts";

  let {
    id,
    size = "1.18em",
    labeled = false,
  }: {
    id: SymbolId;
    size?: string;
    labeled?: boolean;
  } = $props();

  const spec = $derived(SYMBOL_BY_ID[id]);
</script>

<span
  class="sym"
  role={labeled ? "img" : undefined}
  aria-label={labeled ? spec.label : undefined}
  aria-hidden={labeled ? undefined : "true"}
  style:width={size}
  style:height={size}
>
  {#if id === "allied"}
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.5" fill="var(--affiliation-medallion)" stroke="var(--surface-map-margin)" stroke-width="1.4" />
      <polygon points="12,4 13.9,10.1 20,12 13.9,13.9 12,20 10.1,13.9 4,12 10.1,10.1" fill="var(--affiliation-allied)" />
    </svg>
  {:else if id === "neutral"}
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.5" fill="var(--affiliation-medallion)" stroke="var(--surface-map-margin)" stroke-width="1.4" />
      <circle cx="12" cy="12" r="6.4" fill="none" stroke="var(--affiliation-neutral)" stroke-width="1.6" />
      <ellipse cx="12" cy="12" rx="3" ry="6.4" fill="none" stroke="var(--affiliation-neutral)" stroke-width="1.35" />
      <line x1="5.6" y1="12" x2="18.4" y2="12" stroke="var(--affiliation-neutral)" stroke-width="1.5" />
    </svg>
  {:else if id === "soviet"}
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.5" fill="var(--affiliation-medallion)" stroke="var(--surface-map-margin)" stroke-width="1.4" />
      <path
        d="M12.6 6.2 A5.7 5.7 0 1 1 8.4 15.8"
        fill="none"
        stroke="var(--affiliation-soviet)"
        stroke-width="1.95"
        stroke-linecap="round"
      />
      <line x1="8.7" y1="15.3" x2="6.3" y2="17.7" stroke="var(--affiliation-soviet)" stroke-width="2.4" stroke-linecap="round" />
      <line x1="17.2" y1="17.2" x2="9.7" y2="9.7" stroke="var(--affiliation-soviet)" stroke-width="2" stroke-linecap="round" />
      <rect x="6.5" y="7.1" width="5.4" height="3.2" transform="rotate(-45 9.2 8.7)" fill="var(--affiliation-soviet)" />
    </svg>
  {:else if id === "agent"}
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.5" fill="var(--ink-paper)" stroke="var(--signal-espionage)" stroke-width="1.3" />
      <path d="M5 12.2 C7.5 10.6 16.5 10.6 19 12.2 L17.6 12.9 C15.2 12.1 8.8 12.1 6.4 12.9 Z" fill="var(--surface-manila)" />
      <path d="M7.6 11.4 L8.6 6.7 L11.4 7.6 L12.6 7.6 L15.4 6.7 L16.4 11.4 Z" fill="var(--surface-manila)" />
      <path d="M7.8 14.3 H11.2 L10.7 16.4 H8.3 Z M12.8 14.3 H16.2 L15.7 16.4 H13.3 Z" fill="var(--surface-manila)" />
      <line x1="11.1" y1="14.9" x2="12.9" y2="14.9" stroke="var(--surface-manila)" stroke-width="1.2" />
    </svg>
  {:else if id === "van-allied" || id === "van-neutral" || id === "van-soviet"}
    {@const accent =
      id === "van-allied"
        ? "var(--affiliation-allied)"
        : id === "van-soviet"
          ? "var(--affiliation-soviet)"
          : "var(--affiliation-neutral)"}
    <svg viewBox="0 0 24 24">
      <rect x="1.8" y="6.2" width="14.2" height="10.4" rx="1.6" fill={accent} stroke="var(--ink-paper)" stroke-width="1.3" />
      <path d="M15.8 8.6 H19.9 L22.2 12 V16.6 H15.8 Z" fill={accent} stroke="var(--ink-paper)" stroke-width="1.3" />
      <rect x="16.8" y="9.8" width="3.1" height="2.4" fill="var(--surface-map-margin)" />
      <circle cx="6.8" cy="17.4" r="2.2" fill="var(--ink-paper)" stroke="var(--surface-map-margin)" stroke-width="1" />
      <circle cx="18.2" cy="17.4" r="2.2" fill="var(--ink-paper)" stroke="var(--surface-map-margin)" stroke-width="1" />
      <circle cx="8.9" cy="11.4" r="4.1" fill="var(--affiliation-medallion)" stroke="var(--surface-map-margin)" stroke-width="0.7" />
      {#if id === "van-allied"}
        <polygon points="8.9,8.1 9.7,10.6 12.2,11.4 9.7,12.2 8.9,14.7 8.1,12.2 5.6,11.4 8.1,10.6" fill={accent} />
      {:else if id === "van-neutral"}
        <circle cx="8.9" cy="11.4" r="2.6" fill="none" stroke={accent} stroke-width="0.95" />
        <ellipse cx="8.9" cy="11.4" rx="1.2" ry="2.6" fill="none" stroke={accent} stroke-width="0.8" />
        <line x1="6.3" y1="11.4" x2="11.5" y2="11.4" stroke={accent} stroke-width="0.85" />
      {:else}
        <path d="M9.2 9.1 A2.2 2.2 0 1 1 7.4 13" fill="none" stroke={accent} stroke-width="0.95" stroke-linecap="round" />
        <line x1="11.1" y1="13.5" x2="7.7" y2="10.1" stroke={accent} stroke-width="1" stroke-linecap="round" />
        <rect x="6.6" y="9.1" width="2.2" height="1.3" transform="rotate(-45 7.7 9.75)" fill={accent} />
      {/if}
    </svg>
  {:else if id === "safehouse"}
    <!-- Matches the flat-roofed 2×3 window building printed on reference/1 and painted in mapTexture.ts -->
    <svg viewBox="0 0 24 24">
      <rect x="5" y="3.2" width="14" height="17.6" fill="var(--surface-map-margin)" stroke="var(--ink-paper)" stroke-width="1.6" />
      <rect x="7.4" y="5.4" width="3.3" height="2.4" fill="var(--ink-paper)" />
      <rect x="13.3" y="5.4" width="3.3" height="2.4" fill="var(--ink-paper)" />
      <rect x="7.4" y="9.2" width="3.3" height="2.4" fill="var(--ink-paper)" />
      <rect x="13.3" y="9.2" width="3.3" height="2.4" fill="var(--ink-paper)" />
      <rect x="7.4" y="13.0" width="3.3" height="2.4" fill="var(--ink-paper)" />
      <rect x="13.3" y="13.0" width="3.3" height="2.4" fill="var(--ink-paper)" />
      <rect x="10.4" y="16.9" width="3.2" height="3.9" fill="var(--ink-paper)" />
    </svg>
  {:else if id === "surveillance"}
    <svg viewBox="0 0 24 24">
      <path
        d="M2.5 12 C5.4 7.2 18.6 7.2 21.5 12 C18.6 16.8 5.4 16.8 2.5 12 Z"
        fill="var(--surface-map-margin)"
        stroke="var(--ink-paper)"
        stroke-width="1.6"
      />
      <circle cx="12" cy="12" r="4" fill="var(--signal-espionage)" />
      <circle cx="12" cy="12" r="1.7" fill="var(--ink-paper)" />
    </svg>
  {:else if id === "target"}
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9.4" fill="none" stroke="var(--signal-espionage)" stroke-width="2.1" />
      <circle cx="12" cy="12" r="5.6" fill="none" stroke="var(--signal-espionage)" stroke-width="2" />
      <circle cx="12" cy="12" r="2.2" fill="var(--signal-espionage)" />
    </svg>
  {:else if id === "cover"}
    <svg viewBox="0 0 24 24">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="var(--surface-cover-foil)" stroke="var(--ink-paper)" stroke-width="1.6" />
      <path d="M6.5 9.5 L11.5 6.5 M6.5 14.5 L17 8 M11.5 17.5 L17.5 13.5" stroke="var(--surface-map-margin)" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  {:else if id === "medusa"}
    <svg viewBox="0 0 24 24">
      <rect x="4" y="4" width="16" height="16" rx="2.5" fill="var(--signal-medusa)" stroke="var(--ink-paper)" stroke-width="1.6" />
      <circle cx="12" cy="9.2" r="2.6" fill="none" stroke="var(--ink-paper)" stroke-width="1.6" />
      <circle cx="9.2" cy="14.2" r="2.6" fill="none" stroke="var(--ink-paper)" stroke-width="1.6" />
      <circle cx="14.8" cy="14.2" r="2.6" fill="none" stroke="var(--ink-paper)" stroke-width="1.6" />
      <circle cx="12" cy="12.3" r="1.3" fill="var(--ink-paper)" />
    </svg>
  {:else if id === "incident"}
    <svg viewBox="0 0 24 24">
      <polygon
        points="12,2.4 14.8,7.4 20.5,6.4 17.5,11.5 21.4,15.8 15.6,16.4 14.2,21.6 10.6,17.2 5,18.8 7.4,13.4 3,9.8 8.8,8.4"
        fill="var(--signal-espionage)"
        stroke="var(--ink-paper)"
        stroke-width="1.4"
      />
      <rect x="11" y="7.5" width="2" height="5.5" fill="var(--surface-map-margin)" />
      <circle cx="12" cy="15.6" r="1.2" fill="var(--surface-map-margin)" />
    </svg>
  {:else if id === "outbreak"}
    <svg viewBox="0 0 24 24">
      <polygon
        points="12,2.5 15,7.8 20.8,7.2 17.4,12 20.8,16.8 15,16.2 12,21.5 9,16.2 3.2,16.8 6.6,12 3.2,7.2 9,7.8"
        fill="var(--signal-medusa)"
        stroke="var(--ink-paper)"
        stroke-width="1.5"
      />
      <circle cx="12" cy="12" r="3.1" fill="var(--ink-paper)" />
    </svg>
  {:else if id === "pursuit"}
    <svg viewBox="0 0 24 24">
      <polygon points="3,12 12,4 21,12 12,20" fill="var(--signal-classified)" stroke="var(--ink-paper)" stroke-width="1.5" />
      <path d="M8.5 12 H15.5 M12.5 9 L15.5 12 L12.5 15" fill="none" stroke="var(--ink-paper)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  {:else if id === "satellite"}
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9.5" fill="var(--surface-blueprint-deep)" stroke="var(--ink-blueprint)" stroke-width="1.3" />
      <ellipse cx="12" cy="12" rx="7.6" ry="3.2" transform="rotate(-30 12 12)" fill="none" stroke="var(--signal-attention)" stroke-width="1.5" />
      <rect x="9.6" y="9.6" width="4.8" height="4.8" fill="var(--ink-blueprint)" />
    </svg>
  {:else if id === "action"}
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9.6" fill="var(--signal-attention)" stroke="var(--ink-paper)" stroke-width="1.6" />
      <polygon points="13,5.2 7.5,13 11.6,13 10.6,18.8 16.5,11 12.4,11" fill="var(--ink-paper)" />
    </svg>
  {:else}
    <svg viewBox="0 0 24 24">
      <rect x="4" y="3.5" width="16" height="17" rx="1.6" fill="var(--signal-classified)" stroke="var(--ink-paper)" stroke-width="1.5" />
      <line x1="7.5" y1="8.5" x2="16.5" y2="8.5" stroke="var(--ink-paper)" stroke-width="1.6" />
      <line x1="7.5" y1="12" x2="16.5" y2="12" stroke="var(--ink-paper)" stroke-width="1.6" />
      <line x1="7.5" y1="15.5" x2="13.5" y2="15.5" stroke="var(--ink-paper)" stroke-width="1.6" />
    </svg>
  {/if}
</span>

<style>
  .sym {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: -0.22em;
    flex: none;
  }

  svg {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
