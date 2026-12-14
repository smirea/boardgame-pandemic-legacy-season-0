# Pandemic Legacy: Season 0

Play the campaign from the Prologue through the annual review. Start with the [implementation brief](AGENTS.md) and [design directives](docs/design/directives/README.md). The [playtest records](docs/playtests/) contain full campaign spoilers.

Open `/` for the poster home, `/character-builder` to build a sample operative or `/debug` for the component indexes. The builder and debug controls use local previews and do not change campaign saves. Run the UI and API together for the Originals archive. It contains spoilers for the whole game.

**At the table** · Leave **Show tutorials on this device** on for a guided start in the Prologue or January. Draw normally, step ahead or skip the tour. Hover, focus or select a marked phrase to recall its illustration. Escape closes the note. The table menu lets you turn help off or reset this campaign’s tips without affecting other players.

**At the first briefing** · The game handles setup instructions and lookups. In January, choose **Create aliases** after Coop speaks. Take turns choosing a look, opening **Passport**, naming the alias and signing. The last signature resumes the story for everyone.

**For authors** · Rehearse in [Tutorials](apps/ui/src/routes/debug/tutorials/+page.svelte) and compare the supplied material in [Originals](apps/ui/src/routes/debug/originals/+page.svelte). Follow the [authoring guide](docs/design/directives/008-tutorials.md), [archive policy](docs/design/directives/009-originals.md) and [digital reading direction](docs/design/directives/010-digital-readings.md). The [coverage report](docs/playtests/tutorial-check.md) and [card and voice audit](docs/design/digital-readings-progress.md) contain campaign spoilers.

| Section | Contents |
| --- | --- |
| [Cards](apps/ui/src/routes/debug/cards/+page.svelte) | Card families, printable sides and campaign markings |
| [Originals](apps/ui/src/routes/debug/originals/+page.svelte) | Search the complete source archive by words, description, ID, printed number or filename. Filter by collection, kind or media. Quote a phrase for an exact match. |
| [Decks](apps/ui/src/routes/debug/decks/+page.svelte) | Physical deck orders and playable draw sequences from engine scenarios |
| [Pieces & Vehicles](apps/ui/src/routes/debug/pieces/+page.svelte) | 3D pieces, vehicles and both boxes of security tokens |
| [Wardrobe](apps/ui/src/routes/debug/wardrobe/+page.svelte) | Character builder with the whole collection available to try on |
| [Travel Rewards](apps/ui/src/routes/debug/travel-rewards/+page.svelte) | Arrival stamps, regional unlocks and full completion sequences |
| [Symbology](apps/ui/src/routes/debug/symbology/+page.svelte) | Rules symbols and traced icons |
| [Story & Sound](apps/ui/src/routes/debug/story/+page.svelte) | Compare each operative’s three passport voices at `/debug/story#operatives`, hear all eight contacts at `/debug/story#contacts` and audition the three teams at `/debug/story#teams`. The surrounding story index contains campaign spoilers. |
| [Tutorials](apps/ui/src/routes/debug/tutorials/+page.svelte) | Rehearse a voiced or silent briefing, both openings and the first turn. Browse every rule card and its references. |
| [Renderer](apps/ui/src/routes/debug/renderer/+page.svelte) | Interactive 3D table, pawn movement and city draws |

[AGENTS.md](AGENTS.md) contains the design and engineering rules. See the [design directives](docs/design/directives/README.md) for decisions and references, the [component library](apps/ui/src/lib/components.ts) for shared UI, and [the wardrobe guide](docs/wardrobe.md) for the travel house rule.

## Operative, contact and team voices

Edit [the cast and their lines](apps/ui/src/lib/audio/operatives.ts), then run `./scripts/gen-operatives.ts --dry-run` to list how many recordings need updating. Run `./scripts/gen-operatives.ts` to record those lines with Gemini and encode them with FFmpeg. The generator reads `GEMINI_API_KEY` from the environment or the sibling Season 2 checkout via env-manager. Playing the game needs no key.

Use `--only marcel-soviet-greet --force` for another take of Jack’s Soviet greeting. Use `--only marcel --redesign` to replace his base voice and regenerate all three covers. Commit the changed recordings and [voice manifest](scripts/operatives.generated.json) together.

Edit [contact voices and dialogue](apps/ui/src/lib/audio/contacts.ts) and run `./scripts/gen-operatives.ts --contacts`. The same filters apply. For example, `./scripts/gen-operatives.ts --contacts --only cobbler-disguise --force` records a new take of Nico’s disguise remark. Keep the [contact manifest](scripts/contacts.generated.json) with the recordings.

Edit the [team radio scripts](apps/ui/src/lib/audio/teams.ts) and run `./scripts/gen-operatives.ts --teams`. Keep the [team manifest](scripts/teams.generated.json) with the recordings. Each team has a distinct speaker and a radio filter. The Story & Sound index also has a two-person audition under Operatives.

## Commands

```sh
bun install            # install deps + lefthook pre-commit hooks
bun run env:generate   # regenerate env readers after editing .env / .env.local
bun run dev            # UI (14240) + API (14241)
bun run lint:ci        # oxlint
bun run lint:design    # UI design-token & tabletop layout rules
bun run lint:arch      # package determinism & boundary rules
bun run typecheck      # Svelte + TypeScript checks across all workspaces
bun run test           # in-process millisecond logic & archive checks
bun run build          # production UI + server build
bun run start          # Bun server and the built UI
```

Open `http://127.0.0.1:14240/` in development. For the HTTPS address on this Mac, run `mpm status`. Vite forwards `/api/*` and the `/signal` WebSocket to the Bun server.

The production client also connects to `/signal` on the same origin. Forward WebSocket upgrades to the same Bun process for everyone in a room. The process keeps room listings in memory and introduces peers. The host browser runs the game and saves it locally. The built-in relay supplies no TURN servers, so peers need a direct WebRTC connection.
