# Manual browser playtest

Players make every decision in the built UI. The runner keeps one Chrome process and persistent profile per person on this Mac. Use the [engine lab](GUIDE.md) separately for scenarios and internal coverage.

## Start a table

Run from the repository root with Bun and Chrome installed. Build with `bun run build`, then leave `bun run start` running in the development environment so local room signaling is available. Use the **server origin it prints**, with the same hostname throughout the campaign. Replace the example port below.

```sh
./scripts/ui-playtest-cli.ts start riviera http://127.0.0.1:29241 rae kim
./scripts/ui-playtest-cli.ts riviera rae open 1440x932
./scripts/ui-playtest-cli.ts riviera rae click 'Host a table'
./scripts/ui-playtest-cli.ts riviera rae fill 'Your name | Rae'
./scripts/ui-playtest-cli.ts riviera rae click 'Host online →'
```

Choose a unique run name and list the host first, then each peer in rotation order. Use lowercase letters, digits and hyphens, starting with a letter. Use one name for a single browser controlling several hands. Use `serve` instead of `start` to keep the runner in the foreground.

Give each player their run name, seat name, width, invitation, known history and own notes. Each T3 thread can use the same executable from its own checkout. Replace the example invitation with the host's room code and origin.

```sh
./scripts/ui-playtest-cli.ts riviera kim open 1728x1117 'http://127.0.0.1:29241/?join=ABCD'
./scripts/ui-playtest-cli.ts riviera kim fill 'Your name | Kim'
./scripts/ui-playtest-cli.ts riviera kim click 'Join table'
./scripts/ui-playtest-cli.ts riviera kim
```

The last line opens a prompt. Enter commands directly there, or append one command to the same invocation in any terminal. Quote arguments containing pipes in a terminal. Use `quit` to leave the prompt with the browser still connected. Commands from different threads run in arrival order. Run `./scripts/ui-playtest-cli.ts help` for the short form.

## Take a seat

- `state` shows exposed text, focus, control labels, selection and disabled states. Check it again after a transition or another player's move. Use `shot` to see the actual board, art and any text the summary misses.
- `wait` returns the next visible change or assigned picture since your last screen, or shows you the table again after 45 seconds. Other seats can play while yours waits.
- `hover Drive or ferry`, `click Begin turn` and `click 720,466` use real pointer events. Labels match case-insensitively, exact before unique partial. For duplicates use current viewport coordinates. A failed or interrupted command may have moved the pointer or sent input. Check the result before trying again.
- `drag 675,374 | 791,374` moves with the left button held. `scroll 760,660 480` wheels down at that point. Use negative values for up and an optional second delta for horizontal scrolling.
- `key Tab`, `key Shift+Tab`, `key Enter` and `key Escape` use keyboard focus. `fill Your name | Kim` replaces a field. `type Kim` inserts into the focused field. Use disposable room passwords in the prompt. Avoid secrets in shell history, notes or captures.
- `resize 1728x1117` changes this seat's viewport. `reload` reloads this tab. `open` on an open seat preserves the current page.

After **each meaningful interaction**, record the result before sending another input. `state` and `shot` keep the last input frame. Each line below is an example for a different interaction.

```text
note none | Check the cost | See one action | The slip showed one action | Keep the cost visible
shot New object on the table
note optional | Read a card | Clear title | The counter competed with it | Let the counter recede
note essential | Rejoin | See my hand | The table stayed empty | Show reconnect status
```

The runner appends the seat, viewport, time, input step, seat-local frame number and visible game and turn when available. Frames index browser interactions, including failed attempts. They are independent of replay frames. A finding captures the current viewport unless you already took a directed shot for that frame. `notes` and `images` list your own records. Inspect the image path printed by the runner.

## Handoff

Keep all clients on the same live table. The host's public date and orders header identify the attempt and current turn. Seeing Turn 4 establishes three completed turns. A high-water mark per attempt prevents recounting on reload. Returning to Turn 1 after an advance starts a new count for the same date, as in repeated training. Use a separate run for an earlier save. Partial final turns without an advance, debug tables and replays do not count.

Every third completed turn gives the next seat a screenshot when its table shows the same attempt and turn. Check `state` for the next recipient and `images` for delivery. If overdue, return both views to the board and check the connection before continuing. A late capture shows the current view. Extra shots leave the rotation unchanged.

Keep the same run and ordered roster through game ends, retries and thread changes. Collect feedback before advancing. Pass on the next recipient, count, current width and seat's own notes. Rotate widths with `resize`. A replacement thread can run `state` on the same seat immediately.

For a full restart, save in the host's table menu, leave the room on peers, then save and leave on the host. Run `./scripts/ui-playtest-cli.ts stop riviera`. Repeat the original start command and open the host. Choose **Continue**, select the save, then **Host online** and submit. Reopen peers with the new invitation. Chrome keeps local saves and identities across restarts. The old live connection ends.

If a browser crashes, use `open` for that seat and resume or rejoin. If the runner crashes, repeat its start command and run `open` without a URL for every seat. This reconnects to surviving tabs. Check `state` before repeating any interrupted input.

The private run directory is `~/.local/share/medusa/RUN/`. Each seat has its own PNGs and append-only input, screenshot and feedback JSONL files. Keep the ledger, socket, runner log and hidden browser profiles with the lead. This separation relies on cooperating players sharing one Mac account. Use a fresh run for each independent campaign, fork or debug exploration. Blind players stay out of debug, source, profiles and other seats' directories.
