# A Thousand Ways to Say I Love You — Animated 360° Typographic Bouquet

A Lily of the Valley bouquet built entirely from multilingual typography in 3D, with a choreographed opening sequence, on pure black.

## Opening sequence

1. **Immediately on load:** the bouquet begins assembling from top to bottom; each word descends into its final place instead of flying in from scattered positions.
2. **After the build:** the camera moves in on the flower cluster itself, whose bells are formed from multilingual expressions of love.
3. **Close-up:** the flowers hold briefly with a soft glow, then the camera zooms back out to the full bouquet.
4. **After the zoom-out:** construction and camera animation stop; full 360° OrbitControls are enabled and the heading + hint appear.

The animation never restarts automatically.

## Typography defines the shape

- **Bells** — each of the 42 languages is repeated around 6 rings following a flaring bell profile with a recurved rim. Word size is adaptive: proportional to the local ring radius, clamped so words never collide vertically.
- **Stems** — green “stem” words run along 8 arching 3D curves with tapered word size (larger at base, smaller at tip).
- **Pedicels** — tiny “stem” words trace each curved pedicel.
- **Leaves** — green “leaf” words follow folded, drooping blades; word size and spacing adapt to local leaf width and surface speed, so the word layout itself cuts the leaf silhouette.

## Performance

- All words are merged into **one geometry** (one draw call) with a single canvas atlas.
- Animation updates only the merged position/color buffers of quads that are still forming; once done, buffers are static.
- Materials/geometries are shared; no per-frame geometry rebuilds.

## Controls (after intro)

- **Drag** — 360° orbit around the bouquet
- **Scroll / pinch** — zoom from full bouquet to readable bell
- **Right-drag / two-finger drag** — pan around the arrangement
- **Click / tap a bell** — the bell glows gold; panel shows its language + translation
- **Esc / × / click empty space** — dismiss the panel

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Canvas, heading, hint, panel, import map |
| `style.css` | Pure black page, minimal typography, panel |
| `typography.js` | 42 languages, canvas atlas, merged quad builder + metadata |
| `bouquet.js` | Adaptive bells/stems/leaves + per-quad animation prep |
| `script.js` | Scene, bloom composer, choreography, 360° controls, selection |
| `README.md` | This file |

## Run

Open the folder in VS Code → right-click `index.html` → **Open with Live Server** (`http://127.0.0.1:…`). No backend, no npm, no build.

Three.js r160 + matching addons (OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass) load from jsDelivr via the import map.