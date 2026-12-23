# For You — A 3D Bouquet

An interactive, romantic single-page web experience that begins with a textured paper envelope sealed with a heart wax seal and smoothly opens on click to reveal a lush, interactive 3D bouquet of roses and tulips rendered with Three.js.

---

## Features

### Scene 1: Interactive Envelope
- **Tactile Paper Styling:** Layered cream/blush envelope folds with subtle paper grain overlay and drop shadows.
- **Heart Wax Seal:** Embossed crimson wax seal that bursts into golden/pink sparkle particles when clicked.
- **Smooth Flap & Card Reveal:** 3D CSS `rotateX` flap animation revealing an inner note card before transitioning to the 3D scene.
- **Accessible Controls:** Supports both mouse/touch clicks and keyboard navigation (`Enter` / `Space`).

### Scene 2: 3D Bouquet (Three.js)
- **Dense, Realistic Arrangement:**
  - **12 Sculpted Roses:** Built with **38 individually curved petals** per bloom arranged in a golden-angle spiral phyllotaxis (`~137.5°`), transitioning from tight velvet inner buds to softly reflexed outer guard petals with green calyx sepals.
  - **13 Flame-Gradient Tulips:** Built from 6 overlapping egg-cupped tepals with subtle outward tip flare and golden-green centers.
  - **Botanical Fillers:** Broad arching tulip leaves, glossy rose foliage clusters, eucalyptus sprigs, and airy baby's breath clusters.
- **Procedural Canvas Textures & Realism:**
  - Fine radial petal veining bump maps and micro-velvet roughness maps so petals scatter light organically instead of looking plastic.
  - Subtle glistening dewdrops nestled on select outer rose petals.
  - Artisanal layered kraft and blush tissue wrapping paper tied with a crimson satin ribbon bow.
- **Atmospheric Lighting & Mood:**
  - Deep, romantic dark plum-rose radial background so the blooms pop.
  - Warm golden-hour key light, cool sky fill, translucent pink rim light, and optional `RoomEnvironment` reflections.
  - Drifting translucent petals and floating golden sparkle particles.
- **Interactive Camera & UI:**
  - Full `OrbitControls` support (drag to rotate, scroll/pinch to zoom).
  - Floating glassmorphic message card with **Pause/Play** auto-rotation and **Replay** buttons.

---

## Tech Stack

- **HTML5 & CSS3** (Custom 3D CSS transforms, keyframe animations, glassmorphism)
- **Tailwind CSS** (CDN)
- **Google Fonts** (`Playfair Display`, `Dancing Script`, `Inter`)
- **Three.js (r128)** with `OrbitControls` and `RoomEnvironment`

---

## Project Structure

```text
index.html
├── <style>        # Dark plum-rose theme, paper grain, 3D envelope CSS, glassmorphic UI
├── Scene 1 HTML   # Envelope, inner note, wax seal, floating dust motes
├── Scene 2 HTML   # WebGL canvas container, interaction hint, bottom message card
└── <script>
    ├── 1. Dust Motes & Sparkle Burst
    ├── 2. Three.js Scene, Lighting & Environment Setup
    ├── 3. Procedural Textures (Veining Bump Map, Velvet Roughness Map)
    ├── 4. Sculpted Geometries (Roses, Tulips, Foliage, Wrapping Paper, Bow)
    ├── 5. Ambient Floating Petals & Sparkles
    └── 6. Animation Loop & UI Event Handlers
```

---

## How to Customize

1. **Change the Message Text:**
   - Envelope preview note: Edit the text inside `.envelope-letter` in `index.html`.
   - Bouquet message card: Edit the `<h2>` and `<p>` inside `.glass-card` under `#scene-bouquet`.
2. **Change Flower Colors:**
   - Update the hex values in `rosePalettes` (crimson red, blush pink, creamy ivory) and `tulipPalettes` (soft pink, coral/peach, creamy white, magenta) inside `buildBouquetContents()`.
3. **Adjust Rotation Speed:**
   - Modify `controls.autoRotateSpeed = 0.85;` inside `initThreeScene()`.

---

## How to Run

Simply open `index.html` in any modern web browser (no build step or local server required). Internet access is needed to load the Three.js, Tailwind CSS, and Google Fonts CDNs.