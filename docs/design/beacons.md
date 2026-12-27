# Attention borders

Open [Beacons](http://127.0.0.1:14240/debug/beacons) to compare the actual map print, paper and dark surfaces. Pick a situation, switch regions, change the stroke or motion, then use **Hide** and **Replay all**. **City cluster** joins a badge, label and token. Move the token on either axis and toggle parts of the cluster. Reset restores the page without opening a campaign.

The renderer and geometry are `Beacon` in `@stefan.inc/boardgame-engine/svelte`, shared with other games. Improve them there. The [semantic presets](../../apps/ui/src/lib/symbols/beacon.ts) and [badge paths](../../apps/ui/src/lib/board/cityBadge.ts) belong to Season 0, and the [wrapper](../../apps/ui/src/lib/symbols/Beacon.svelte) looks presets up by name.

## Using Beacon

At rest, only the active hand has a Beacon. The `activePlayer` preset puts a gold bar under the portrait and cards. Its bright segment reverses at each end. The track stays visible under reduced motion. Keep contextual prompts for actions, tutorials and pings.

Place it inside a positioned element that allows overflow. The default is a circle inscribed in that element. A box follows its dimensions. Stroke, corner radius, glow and gap are in CSS pixels. The default gap is 4 and the base stroke is 3. Intensity ranges from 0 to 1. At 0.5 the base stroke, glow and speed apply unchanged. Higher values increase all three. Animation loops until its owner removes the mark, pauses on blur or when hidden, and resumes in place. Reduced motion keeps a steady outline. Set `turns` only for an explicit finite effect.

```svelte
<Beacon />
<Beacon preset="activePlayer" />
<Beacon shape="box" preset="nextAction" />
<Beacon shape="box" preset="selected" />
<Beacon shape={cityOutline(region)} intent="focus" />
<Beacon preset="interfacePing" color={seatColor} speed={1.5} />
<Beacon shape={cityOutline(region)} preset="incident" intensity={odds} />
<Beacon shape={beaconPolygon([[50, 0], [100, 100], [0, 100]])} />
<Beacon shape={beaconPath("M0 0H60V20H30V60H0Z", "0 0 60 60")} />
<Beacon targets={[{ element: badge, shape: cityOutline(region) }, label, token]} />
```

Use `beaconPresets` for live cues. Choose `nextAction` for a prompt, `availableAction` for optional moves, `selected` for chosen items and `rehearsal` for a guided action. Add new treatments to the registry and workbench together. The underlying intents are `highlight`, `focus`, `action`, `warning` and `ping`. Override `motion` with `sweep`, `draw`, `pulse` or `still`. Use `secondary` for split colors and `dashed` for objectives. For stage-driven drawing, supply `progress` from 0 to 1.

Group targets share a coordinate space with the overlay. A plain HTML element contributes its bounds and corner radius. For a canvas or illustration, supply its shape explicitly. SVG geometry contributes its transformed outline. Use one closed silhouette per target. A single target retains its contour. Multiple targets use a padded convex hull with no holes or inner borders. It updates on target attribute changes, resizing and scrolling. For changes driven solely by a parent transform, pass fresh targets when the layout changes.

The table uses one border per city. Mark destinations only after an action is selected. Threat inspection glows under every city that could come up (`HeatLight`), wider and brighter as the chance grows. Beacon outlines only the primed ones, in incident and outbreak colors, and prints a number only where the chance differs from the common one. Legal destinations still show capacity warnings. Hover shows details without marking the object under the pointer. A card, objective or deck may identify related cities elsewhere on the map. Resolved actions briefly mark the affected city. Draw probability sets the intensity of a primed risk, above a minimum that keeps it visible. The physical Threat collar, moving pieces and sparks retain their models. Beacon draws the attention borders. Pings pass Beacon to the engine’s UiPings through its `border` snippet, while the engine still owns placement, attribution, clipping and expiry.
