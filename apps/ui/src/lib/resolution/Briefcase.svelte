<script lang="ts">
  import type { Command, PlayerView } from "@repo/game";
  import { feedback } from "@stefan.inc/boardgame-engine/feedback";
  import RuleTerm from "#lib/tutorial/RuleTerm.svelte";
  import { tick } from "svelte";
  import type { SessionView } from "#lib/session/session.svelte.ts";
  import { PrintFailures } from "#lib/cards/print.ts";
  import { contents } from "#lib/packages/openings.ts";
  import { watchPrint } from "#lib/passports/prints.ts";
  import { readPalette, type Palette } from "#lib/scene/palette.ts";
  import { deskBackdropUrl } from "#lib/surfaces/materials.ts";
  import PaperSheet from "#lib/surfaces/PaperSheet.svelte";
  import { centeredTopLayer } from "#lib/surfaces/portal.ts";
  import { ownsRetryFocus } from "#lib/surfaces/retryFocus.ts";

  let { view, session, palette, initial = false, oncommand }: {
    session?: Pick<SessionView, "ballots" | "player" | "mode" | "revision" | "notice">;
    view: PlayerView;
    palette?: Palette;
    initial?: boolean;
    oncommand?: (command: Command) => void | string | null;
  } = $props();

  const photo = contents({ kind: "door", id: "14" })[0]?.art;
  if (!photo) throw new Error("Missing New Zealand briefcase artwork");
  const description = "A black briefcase bearing the New Zealand flag, left outside the door";
  const failures = PrintFailures.forCover();
  const watch = watchPrint(failures, () => "briefcase photo");
  let delayed = $state(false);
  let retryPhoto = $state<HTMLButtonElement>();
  const paper = $derived(palette ?? readPalette());
  const id = $props.id();
  const choices = $derived(view.options.flatMap(({ command, key, label }) => {
    const choice = initial
      ? command.type === "DECIDE" && command.answer.t === "door14-briefcase" && command.answer.choice
      : command.type === "RESOLVE_DOOR_14" && command.choice;
    return choice ? [{ command, key, label, choice }] : [];
  }));
  let trigger = $state<HTMLButtonElement>();
  let sheet = $state<HTMLElement>();
  let open = $state(false);
  const accepted = $derived.by(() => {
    const vote = session?.ballots.find(b => b.player === session?.player);
    const answer = initial
      ? vote?.type === "DECIDE" && vote.answer.t === "door14-briefcase" && vote.answer.choice
      : vote?.type === "RESOLVE_DOOR_14" && vote.choice;
    return answer ? choices.find(option => option.choice === answer)?.key : undefined;
  });
  let sending = $state.raw<Pick<SessionView, "notice" | "revision">>();
  let mark = $state<string>();
  const selected = $derived(choices.find(option => option.key === mark));
  const voter = $derived(session && session.mode !== "solo" ? session.player : view.viewer);
  const context = $derived(JSON.stringify([voter, view.phase, !!oncommand, choices.map(o => o.key)]));
  $effect.pre(() => {
    void context;
    sending = undefined;
    open = false;
    mark = accepted;
  });

  $effect.pre(() => {
    if (!sending || !session) return;
    if (sending.revision === session.revision && (!session.notice || session.notice === sending.notice)) return;
    sending = undefined;
    if (!initial && !open) mark = accepted;
  });

  function enter(heading: HTMLElement) {
    void tick().then(() => {
      if (initial && oncommand && choices.length && !heading.closest("[inert]") &&
        (document.activeElement === document.body || document.activeElement?.closest("[inert]"))) {
        heading.focus({ preventScroll: true });
      }
    });
  }

  function watchPhoto(image: HTMLImageElement) {
    const stop = watch(image);
    const timer = setTimeout(() => delayed = !image.complete, 400);
    return () => {
      clearTimeout(timer);
      delayed = false;
      stop();
    };
  }

  // Move the same print into the top layer so inspecting it never restarts a pending request.
  function enlarge(slot: HTMLElement) {
    const image = trigger!.querySelector("img")!;
    const home = image.parentElement!;
    slot.append(image);
    return () => home.append(image);
  }

  function restoreFocus() {
    if (ownsRetryFocus(retryPhoto)) focusChoice();
  }

  function focusChoice() {
    const target = sheet?.querySelector<HTMLInputElement>("input:checked:enabled")
      ?? sheet?.querySelector<HTMLElement>("input:enabled, .close")
      ?? sheet?.querySelector("h1") ?? trigger;
    target?.focus({ preventScroll: true });
  }

  function dismiss() {
    if (!sending) mark = accepted;
    open = false;
  }

  function close() {
    if (initial) sheet?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
    else trigger?.focus({ preventScroll: true });
    dismiss();
  }

  function submit() {
    if (!selected || !oncommand || accepted || sending) return;
    const proposal = session?.mode === "join" ? { notice: session.notice, revision: session.revision } : undefined;
    if (!oncommand(selected.command)) sending = proposal;
  }

  let notice: HTMLButtonElement | undefined;
  $effect(() => {
    if (!open || !session?.notice || !sheet) return;
    const button = sheet.closest(".campaign")?.querySelector<HTMLButtonElement>("[data-session-notice]");
    if (!button) return;
    notice = button;
    const hide = centeredTopLayer()(button);
    return () => {
      hide?.();
      button.removeAttribute("popover");
      button.removeAttribute("data-top-layer");
      notice = undefined;
    };
  });

  $effect.pre(() => {
    if (open && !session?.notice && document.activeElement === notice) focusChoice();
  });

  function inspect(node: HTMLElement) {
    const signals = node.closest(".campaign")?.querySelector<HTMLElement>("[data-ping-layer]");
    const lower = signals && centeredTopLayer()(signals);
    void tick().then(() => node.querySelector<HTMLElement>("input:enabled, .close")?.focus({ preventScroll: true }));
    function outside(event: Event) {
      if (event.target instanceof Node && event.target !== notice && !signals?.contains(event.target) && !node.contains(event.target)) dismiss();
    }
    function tab(event: KeyboardEvent) {
      if (event.key !== "Tab" || event.defaultPrevented) return;
      const ping = signals?.querySelector<HTMLButtonElement>("[data-tool=ping]");
      const end = notice ?? node.querySelector<HTMLButtonElement>(".close");
      if (!ping || !end) return;
      if (event.target === end && !event.shiftKey) {
        event.preventDefault();
        ping.focus({ preventScroll: true });
      } else if (event.target === ping) {
        event.preventDefault();
        if (event.shiftKey) end.focus({ preventScroll: true });
        else focusChoice();
      }
    }
    document.addEventListener("keydown", tab, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("keydown", key, true);
    return () => {
      lower?.();
      signals?.removeAttribute("popover");
      signals?.removeAttribute("data-top-layer");
      document.removeEventListener("keydown", tab, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("keydown", key, true);
    };
  }

  function key(event: KeyboardEvent) {
    if (event.key === "Tab" && notice) {
      const leave = sheet?.querySelector<HTMLButtonElement>(".close");
      if (event.target !== (event.shiftKey ? notice : leave)) return;
      event.preventDefault();
      (event.shiftKey ? leave : notice)?.focus({ preventScroll: true });
      return;
    }
    if (event.key !== "Escape" || event.defaultPrevented || sheet?.closest("[inert]") || (initial && (!mark || accepted || sending))) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) close();
  }
</script>

<svelte:document onkeydown={initial ? key : undefined} />

{#snippet photograph()}
  <img src={photo} alt={initial || open ? description : ""} {@attach watchPhoto} onload={() => delayed = false} />
{/snippet}

{#snippet retryButton()}
  <button type="button" class="retry" bind:this={retryPhoto} onclick={() => failures.retry(restoreFocus)}>Retry photo</button>
{/snippet}

{#snippet decision()}
  <section data-vote bind:this={sheet} aria-label="New Zealand briefcase"
    {@attach feedback("Briefcase", () => ({ initial, choice: selected?.choice }))}>
    <div class="print" data-ping="briefcase:photo" data-present={initial ? "" : undefined} data-preview={!initial ? "" : undefined}>
      <div class="frame" {@attach initial ? undefined : enlarge}>
        {#if initial}{@render photograph()}{/if}
        {#if failures.size}
          <div class="notice">
            <strong role="alert">Photo unavailable</strong>
            <p>{description}</p>
            {#if failures.local}{@render retryButton()}{/if}
          </div>
        {:else if delayed}
          <span class="notice" role="status">Loading photo…</span>
        {/if}
      </div>
    </div>
    <div class="slip" data-ping="briefcase:slip" data-present={initial ? "" : undefined} data-preview={!initial ? "" : undefined}>
      <PaperSheet palette={paper} stock="manila" tilt={2} crease elevated>
        <div class="sheet">
          <h1 {@attach enter} data-vote-return tabindex="-1"><RuleTerm topic="briefcase" text="The briefcase" /></h1>
          {#if choices.length}
            <fieldset disabled={!oncommand || !!accepted || !!sending}>
              <legend>{initial ? "What do you do?" : "Still sealed. What do you do?"}</legend>
              {#each choices as option (option.key)}
                <label data-ping={`briefcase:${option.key}`}>
                  <input type="radio" data-vote name={id} value={option.key} bind:group={mark} />
                  <span>{option.label}</span>
                </label>
              {/each}
            </fieldset>
            <div class="review" aria-live="polite">
              {#if selected && !accepted}
                {#key selected.choice}<p data-response>{selected.choice === "ignore" ? "Keep it in reserve for later." : "This decision is permanent."}</p>{/key}
                <button type="button" data-vote class="seal" class:danger={selected.choice === "blow-up"} onclick={submit} aria-disabled={!!sending} disabled={!oncommand}>
                  {sending ? "Waiting for host…" : selected.choice === "open" ? "Confirm opening" : selected.choice === "blow-up" ? "Confirm destruction" : "Set aside"}
                </button>
              {/if}
            </div>
          {:else}
            <p>The team is deciding.</p>
          {/if}
          {#if !initial}
            <button type="button" class="close" onclick={close}>{!oncommand || sending || accepted ? "Close" : "Leave in reserve"} · Esc</button>
          {/if}
        </div>
      </PaperSheet>
    </div>
  </section>
{/snippet}

{#if initial && view.game?.pendingTop?.t === "door14-briefcase"}
  <div class="stage" style:background-image={`url(${deskBackdropUrl(paper)})`}>
    {@render decision()}
  </div>
{:else if !initial && choices.length}
  <div class="reserve">
    <button type="button" class="return" data-ping="briefcase:revisit" bind:this={trigger} aria-expanded={open}
      onclick={() => { if (open) close(); else open = true; }}>
      <span class="thumbnail" hidden={!!failures.size || delayed}>{@render photograph()}</span>
      <span>Revisit briefcase
        {#if !open && sending}<small role="status">Waiting for host…</small>{/if}
        {#if !open && failures.size}
          <small role="alert">Photo unavailable</small>
        {:else if !open && delayed}
          <small role="status">Loading photo…</small>
        {/if}
      </span>
    </button>
    {#if !open && failures.local && failures.size}
      {@render retryButton()}
    {/if}
  </div>
  {#if open}
    <div class="inspection" data-table-modal data-ping-fallback="briefcase:revisit" data-ping-no-feedback popover="manual" {@attach centeredTopLayer()} {@attach inspect}
      onclick={event => { if (event.target === event.currentTarget) close(); }}>
      {@render decision()}
    </div>
  {/if}
{/if}

<style>
  .stage { width: 100%; height: 100%; background-size: cover; display: grid; place-items: center; padding-bottom: var(--space-8); }
  .inspection { position: fixed; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: none; background: color-mix(in srgb, var(--surface-desk) 42%, transparent); }
  .inspection:popover-open { display: grid; place-items: center; }
  section { display: flex; align-items: center; justify-content: center; width: 59rem; }
  .print { flex: 1; background: var(--surface-sticker); padding: var(--space-3); box-shadow: var(--shadow-document); transform: rotate(-5deg); }
  .frame { position: relative; aspect-ratio: 4 / 3; background: var(--surface-desk); color: var(--ink-primary); }
  img { width: 100%; height: 100%; display: block; }
  .notice { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--space-4); padding: var(--space-12); text-align: center; font-size: var(--font-size-body); }
  .retry { padding: var(--space-2); font-size: var(--font-size-body); background: var(--surface-chrome); color: var(--ink-primary); white-space: nowrap; }
  .retry:hover { color: var(--signal-attention); }
  .slip { width: 24rem; margin-left: calc(-1 * var(--space-12)); }
  .sheet { padding: var(--space-6) var(--space-7); }
  h1, .seal { font-family: var(--font-display); font-weight: 800; text-transform: uppercase; line-height: 1; }
  h1 { font-size: var(--font-size-hero); padding-bottom: var(--space-3); border-bottom: 0.25rem double; }
  legend, p { font-family: var(--font-typewriter); line-height: 1.25; }
  legend { padding-block: var(--space-4); }
  label { display: flex; align-items: center; gap: var(--space-3); padding-block: var(--space-3); border-bottom: thin solid var(--border-paper); font-size: var(--font-size-card-title); font-weight: 600; }
  label:has(:enabled), button { cursor: pointer; }
  label:has(:checked), label:has(:enabled):hover { color: var(--ink-stamp-allied); }
  input { appearance: none; width: 1.25rem; height: 1.25rem; border: thin solid var(--ink-paper); display: grid; place-items: center; cursor: inherit; }
  input:checked::after { content: ""; width: 0.8rem; height: 1.6rem; border: solid var(--ink-stamp-allied); border-width: 0 0.25rem 0.25rem 0; transform: translate(0.18rem, -0.65rem) rotate(38deg); }
  label:has(:focus-visible), .sheet button:focus-visible { outline: 0.16rem solid var(--ink-stamp-allied); outline-offset: 0.125rem; }
  input:focus-visible { outline: none; }
  .review { min-height: 6.5rem; padding-top: var(--space-4); }
  .seal { width: 100%; margin-top: var(--space-3); background: var(--surface-desk); color: var(--ink-primary); padding: var(--space-3); font-size: var(--font-size-sheet-title); }
  .seal.danger { background: var(--ink-stamp-soviet); }
  .seal[aria-disabled="true"] { cursor: wait; background: var(--surface-desk); }
  .seal:hover { box-shadow: var(--shadow-slip); }
  .seal:active { transform: translateY(0.125rem); }
  .close { width: 100%; padding-block: var(--space-1); font-size: var(--font-size-body); text-decoration: underline; }
  .return { background: var(--surface-desk); color: var(--ink-primary); display: flex; align-items: center; gap: var(--space-2); padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1); font-weight: 600; font-size: var(--font-size-body); }
  .reserve { display: flex; align-items: center; gap: var(--space-1); }
  .return small { display: block; font-size: var(--font-size-label); font-weight: 400; }
  .thumbnail { width: 2.75rem; aspect-ratio: 4 / 3; border: thin solid var(--surface-sticker); transform: rotate(-4deg); }
  .return[aria-expanded="true"] .thumbnail { visibility: hidden; }
  .return:hover, .return[aria-expanded="true"] { color: var(--signal-attention); }
</style>
