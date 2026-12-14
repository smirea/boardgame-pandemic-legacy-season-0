# Attention borders

Open [Beacons](http://127.0.0.1:14240/debug/beacons) to compare the actual map print, paper and dark surfaces. Pick a situation, switch regions, change the stroke or motion, then use **Hide** and **Replay all**. **City cluster** joins a badge, label and token. Move the token on either axis and toggle parts of the cluster. Reset restores the page without opening a campaign.

Keep the [renderer](../../apps/ui/src/lib/symbols/Beacon.svelte) and [geometry](../../apps/ui/src/lib/symbols/beacon.ts) local during iteration. The [city presets](../../apps/ui/src/lib/scene/citySignals.ts) and [badge paths](../../apps/ui/src/lib/board/cityBadge.ts) belong to Season 0.

## Using Beacon

Place it inside a positioned element that allows overflow. The default is a circle inscribed in that element. A box follows its dimensions. Stroke, corner radius, glow and gap are in CSS pixels. Speed is a multiplier. Set turns to zero for a settled line. The system reduced-motion preference suppresses animation.

```svelte
<Beacon />
<Beacon shape="box" intent="action" tone="attention" />
<Beacon shape={cityOutline(region)} intent="focus" />
<Beacon intent="ping" color={seatColor} speed={1.5} turns={3} />
<Beacon shape={beaconPolygon([[50, 0], [100, 100], [0, 100]])} />
<Beacon shape={beaconPath("M0 0H60V20H30V60H0Z", "0 0 60 60")} />
<Beacon targets={[{ element: badge, shape: cityOutline(region) }, label, token]} />
```

Choose `highlight` for an ordinary sweep, `focus` for a quick trace, `action` for a longer prompt, `warning` for a persistent state or `ping` for a pulse. Override `motion` with `sweep`, `draw`, `pulse` or `still`. Use `secondary` for split colors and `dashed` for objectives. For stage-driven drawing, set `motion="still"` and supply `progress` from 0 to 1.

Group targets share a coordinate space with the overlay. A plain HTML element contributes its bounds and corner radius. For a canvas or illustration, supply its shape explicitly. SVG geometry contributes its transformed outline. Use one closed silhouette per target. The perimeter joins nearby shapes, keeps concave corners and bridges separated parts at their nearest edges. It updates on target attribute changes, resizing and scrolling. For changes driven solely by a parent transform, pass fresh targets when the layout changes.

The table uses one border per city. Legal moves preserve primed colors. Objective and deck previews take priority while inspected. Direct focus wins until the pointer leaves. Physical Threat markers, incident effects and the engine’s multiplayer ping lifecycle remain separate. The workbench includes border treatments for trying those situations before engine extraction.
