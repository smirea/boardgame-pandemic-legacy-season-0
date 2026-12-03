# 1962 Espionage Print — Art Bible

One art direction for every cast portrait, field-agent headshot, disguise overlay, ritual prop, and showstopper plate in Pandemic Legacy: Season 0.

This is **1962 Mid-Century Modernist Espionage**: Saul Bass flat color shapes, Robert McGinnis editorial figure painting, Swiss-grid restraint, and cold-war industrial print. It is cooler, sharper, and inkier than a warm antiquarian chart. It is a matte printed plate, not a screenshot of a film.

The generator in `apps/ui/scripts/gen-assets.ts` copies the fenced blocks below into every image prompt. Change the look here, then regenerate.

## Materials

Painted gouache on tooth-heavy paper, drawn over bold black ink contours. Colors sit in flat-to-soft shapes with a visible brush edge. A fine halftone / letterpress grain covers the whole sheet. Edges are crisp. Nothing is glossy, subsurface-scattered, ray-traced, or plastic.

Lighting is a single practical source: a brass desk lamp, a north window, or a bare bunker bulb. Shadows are blue-grey, not pure black. Skin is painted, not photographed.

## Palette

Use only these inks. They are the Situation Room tokens in `apps/ui/src/routes/theme.css`.

| Role | Token | Ink |
|---|---|---|
| Desk, vignette, night | `--surface-desk` / `--surface-chrome` | `#111518` / `#181d22` |
| Cool distance, ocean, steel | `--surface-map-ocean` | `#6d8e95` |
| Paper map, wool, concrete | `--surface-map-land` | `#b4bcb6` |
| Manila, warm paper | `--surface-manila` / `--surface-manila-deep` | `#e2dcc8` / `#d6c8a8` |
| Printed ink | `--ink-paper` | `#1c1915` |
| Espionage vermilion | `--signal-espionage` / `--signal-espionage-deep` | `#c93b27` / `#a63406` |
| MEDUSA sage | `--signal-medusa` | `#8aa224` |
| Brass, foil, lamp | `--ink-passport-foil` / `--signal-warning` | `#c7a944` / `#d8a94e` |
| Blueprint cold | `--surface-blueprint` | `#4a769e` |

Vermilion is for seals, scarves, and alarm light. Sage is for biological dread. Brass is for lamps, clasps, and jewelry that a specific person actually wears. Do not introduce neon, cyan HUD glow, matrix green, or saturated crimson outside the vermilion ink.

## Era

1962 only. Wool, cotton, felt, leather, steel, brass, manila, carbon paper. Cars, coats, lamps, and architecture are mid-century. No sportswear, no synthetic shells, no smartphones, no earbuds, no modern logos, no zip-front technical jackets.

## People

Cast portraits follow `docs/CHARACTERS.md` and stay inside the Distinctness Matrix. Field agents are eight other people. None of them may share a silhouette with John Cooper (late-forties mustache, tweed, bow tie), Dr. Helen Morris (jaw-length bob, pearl studs, tailored blazer), or Charles Sabik (buried in an upturned collar, or later gaunt with translucent veined skin).

Agent headshots are bareheaded, clean-shaven, and without eyeglasses, so the disguise stickers can sit on top. Cast members keep the features that belong to them: Cooper's mustache, Morris's pearls and bob, Sabik's coat or his unmasked skin.

Every portrait uses the same camera so a disguise file can overlay any agent:

- Vertical 3:4 plate, straight-on, head centered.
- Small empty margin above the hair.
- Eyes on one horizontal line about 36 percent down the finished plate.
- Chin about 58 percent down. Shoulders enter the bottom edge.
- Background is a soft dark slate vignette. No room, no furniture, no props behind a portrait.

## Disguises

Each disguise is only the accessory, registered to that same invisible head, on a pure flat chroma-key green `#00FF00`. The generator cuts that green, including a green head-shaped blob, to transparency and keeps the full 3:4 canvas so the sticker lines up on every agent without a per-file offset. Lens openings and the face opening of a headscarf stay empty. A plate that also paints a person, skin, or a second accessory is a failed plate.

## Props and plates

Props are physical objects on a desk, seen from slightly above, with a soft contact shadow. Safe-deposit boxes are unmarked; the interface draws `0001`–`0008`. Scene plates are 16:9 editorial paintings of a place and a mood. Faces in plates stay distant or turned away, so the portrait files remain the likeness.

## Hard rule

The generator appends this line to every image prompt, verbatim:

`NO TEXT, NO LETTERS, NO NUMBERS, NO CAPTIONS, NO TITLES, NO FRAMES, NO BORDERS, NO WATERMARKS.`

Blank paper stays blank. Metal stays unmarked. Wax is unstamped. Do not paint that instruction, a signature, a poster credit, or a fake document into the picture.

## Prompt lock

```prompt
1962 editorial illustration, matte gouache over bold black ink contours, on tooth-heavy paper with a fine halftone print grain. Saul Bass flat color shapes and Robert McGinnis mid-century figure rendering, cooler and sharper than an antiquarian print. Palette limited to slate #111518, chrome #181d22, blue-grey #6d8e95, wool grey #b4bcb6, warm manila #e2dcc8 and #d6c8a8, ink #1c1915, vermilion #c93b27, sage #8aa224, brass #c7a944. Soft painted light from one practical source, blue-grey shadows, no gloss, no photographic skin, no 3D render. Wardrobe, vehicles, and rooms are strictly 1962 wool, cotton, felt, leather, steel, and paper.
```

## Framing — anchor

```framing-anchor
A horizontal 3:2 style specimen, full bleed to the edges. Show the print itself: brush edges, ink weight, paper grain, and the palette as physical objects. No face, so later portraits cannot drift toward this picture's person.
```

## Framing — portrait

```framing-portrait
Vertical portrait composed on a tall 2:3 canvas. The finished plate is cropped from the bottom to 3:4, so keep the whole head in the upper two thirds and leave expendable shoulder room at the bottom. Head centered. Crown near 11 percent from the top. Eyes on a level line about 32 percent down. Chin about 52 percent down. Straight-on passport camera, both eyes visible, looking into the lens. Background is a soft dark slate vignette, #111518 at the edges and #181d22 behind the head. No room, no furniture, no floating props.
```

## Framing — disguise

```framing-disguise
Vertical 2:3 canvas, the same framing as the passport portraits, later cropped from the bottom to 3:4. Draw only one accessory, registered to an invisible head: crown near 11 percent from the top, eyes at 32 percent, chin at 52 percent, neck near 62 percent. Crisp inked outer edges. The rest of the canvas, including the inside of eyeglass lenses and the face opening of a headscarf, is pure flat chroma-key green #00FF00 with no shadow, no floor, no gradient, and no person.
```

## Framing — prop

```framing-prop
Horizontal 3:2 desk study. One physical object, centered, seen from slightly above at a three-quarter angle, resting on a dark slate desk #111518. Soft contact shadow. Full bleed, no caption card, no measuring scale.
```

## Framing — scene

```framing-scene
Wide 16:9 narrative plate, full bleed, no letterbox bars and no film-strip holes. An atmospheric 1962 place, painted as an editorial illustration. People, if any, are small, distant, or turned away so they cannot be mistaken for a cast portrait. Leave the foreground readable and uncluttered.
```
