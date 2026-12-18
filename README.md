<div align="center">

<a href="https://adamofmoore.github.io/Visualizer/"><img src="public/favicon.svg" width="96" height="96" alt="Visualizer icon"></a>

# Visualizer

**Turn any song into live visuals.**

A browser-based WebGL2 visual synthesizer for your music: 17 procedural scenes,<br>
live Spotify/tab or microphone audio, image color extraction, and direct video capture.

[**Open App**](https://adamofmoore.github.io/Visualizer/) · [Scenes](#scenes) · [Audio sources](#audio-sources) · [Quick start](#quick-start) · [Get it](#get-it) · [Shortcuts](#shortcuts) · [Fork it](#dont-like-something-fork-it)

[![License: MIT](https://img.shields.io/badge/license-MIT-5cb8ff?style=flat-square&labelColor=0b1118)](LICENSE)
[![Scenes: 17 WebGL2](https://img.shields.io/badge/scenes-17%20WebGL2-7ee787?style=flat-square&labelColor=0b1118)](#scenes)
[![DAW: none required](https://img.shields.io/badge/DAW-not%20required-d2a8ff?style=flat-square&labelColor=0b1118)](#overview)
[![Releases: rolling on main](https://img.shields.io/badge/release-rolling%20on%20main-ffb454?style=flat-square&labelColor=0b1118)](#get-it)
[![Forks](https://img.shields.io/github/forks/adamofmoore/Visualizer?style=flat-square&labelColor=0b1118&color=5cb8ff)](https://github.com/adamofmoore/Visualizer/fork)
[![Last commit](https://img.shields.io/github/last-commit/adamofmoore/Visualizer?style=flat-square&labelColor=0b1118&color=5cb8ff)](https://github.com/adamofmoore/Visualizer/commits/main)

<a href="https://adamofmoore.github.io/Visualizer/"><img src="docs/screenshot.png" width="100%" alt="Visualizer running in dark mode with the Fume Orb scene, top dock toolbar, bottom audio controls, and right-hand Media panel"></a>

<sub>Running live in the browser — click the screenshot to open Visualizer.</sub>

</div>

## Overview

Visualizer runs entirely on your GPU inside the browser. There is no DAW plugin to install, no account to create, and no audio uploaded anywhere.

- **17 GPU-rendered scenes.** Raymarched 3D fractals, fluid smoke, interactive Gray-Scott reaction-diffusion, endless tunnels, acoustic Chladni sand, sacred geometry, volumetric clouds, a gravitational-lensing black hole, and an 8-mode image distortion lab.
- **Any audio source.** Capture live audio straight from a Spotify Web or YouTube tab, listen through your Mac microphone or BlackHole loopback, drop a local song file, or tap the built-in synth demo beat.
- **Attach any image.** Drop a photo or logo to extract a 5-color palette automatically, feed it into **Prism Image**, or layer it as an audio-reactive overlay over any scene.
- **Clean fullscreen stage.** Press `F` or double-click the canvas. The side panel tucks away, and floating controls plus the cursor fade out after 2.4 seconds of stillness.
- **Instant export.** Snap full-resolution PNG stills (`S`) or record live video with muxed audio (`R`) directly to disk.

## Scenes

Every preview below is rendered directly from the live WebGL2 shaders.

### Fractals

| Mandelbulb | Mandelbox |
| :---: | :---: |
| <img src="public/previews/mandelbulb.webp" width="100%" alt="Mandelbulb preview"> | <img src="public/previews/mandelbox.webp" width="100%" alt="Mandelbox preview"> |
| Raymarched 3D Mandelbulb folding and regrowing on kicks.<br><sub>Modes: `Sculpted` · `Hollow` · `Neon`</sub> | Raymarched architectural Mandelbox lattice with glowing veins.<br><sub>Modes: `Citadel` · `Cathedral` · `Monolith`</sub> |

| Kali Mandala | Julia Tendril |
| :---: | :---: |
| <img src="public/previews/mandala.webp" width="100%" alt="Kali Mandala preview"> | <img src="public/previews/tendril.webp" width="100%" alt="Julia Tendril preview"> |
| Iterated Kali fractal kaleidoscope blooming in radial symmetry.<br><sub>Modes: `Bloom` · `Cathedral` · `Prism`</sub> | Glossy orbital-trap Julia set filaments curling through space.<br><sub>Modes: `Ring` · `Lace` · `Weave` · `Thorn`</sub> |

### Fluid & smoke

| Fume | Ink | Morphogen |
| :---: | :---: | :---: |
| <img src="public/previews/fume.webp" width="100%" alt="Fume preview"> | <img src="public/previews/ink.webp" width="100%" alt="Ink preview"> | <img src="public/previews/morphogen.webp" width="100%" alt="Morphogen preview"> |
| Volumetric swirling luminous smoke and plasma rings.<br><sub>Modes: `Orb` · `Plumes` · `Rings`</sub> | Domain-warped liquid ink currents curling to bass and melody.<br><sub>Modes: `Marbled` · `Silk` · `Storm`</sub> | Live GPU reaction-diffusion ridges with 3D clay lighting (drag canvas to paint).<br><sub>Modes: `Palette` · `Porcelain` · `Jade` · `Magma`</sub> |

### Endless zooms

| Hex Spiral | Crystal Rosette | Machined Gate |
| :---: | :---: | :---: |
| <img src="public/previews/spiral.webp" width="100%" alt="Hex Spiral preview"> | <img src="public/previews/crystal.webp" width="100%" alt="Crystal Rosette preview"> | <img src="public/previews/gate.webp" width="100%" alt="Machined Gate preview"> |
| Endless flight down twisting carved hexagonal stone vaults.<br><sub>Modes: `Vault` · `Honeycomb` · `Obsidian`</sub> | Infinite dive into faceted refractive gemstone rosettes.<br><sub>Modes: `Facet` · `Lotus` · `Shard`</sub> | Raymarched corridor of illuminated geometric arches.<br><sub>Modes: `Arches` · `Monolith` · `Rings`</sub> |

### Geometry

| Chladni Sand | Sacred Vesica | Synapse Lattice |
| :---: | :---: | :---: |
| <img src="public/previews/sand.webp" width="100%" alt="Chladni Sand preview"> | <img src="public/previews/vesica.webp" width="100%" alt="Sacred Vesica preview"> | <img src="public/previews/synapse.webp" width="100%" alt="Synapse Lattice preview"> |
| Spectrum-driven acoustic nodal resonance plate with shimmering grains.<br><sub>Modes: `Gold Dust` · `Fine Grain` · `Neon Nodal`</sub> | Compass-drawn sacred geometry glowing with harmonic resonance.<br><sub>Modes: `Flower` · `Metatron` · `Torus` · `Golden`</sub> | Multi-layered 3D constellation graph pulsing with transients.<br><sub>Modes: `Neural` · `Polyhedra` · `Orbitals`</sub> |

### Cosmos & light

| Cloud Sea | Black Hole | Spacetime Rays |
| :---: | :---: | :---: |
| <img src="public/previews/cloudSea.webp" width="100%" alt="Cloud Sea preview"> | <img src="public/previews/blackHole.webp" width="100%" alt="Black Hole preview"> | <img src="public/previews/spacetime.webp" width="100%" alt="Spacetime Rays preview"> |
| Ambient flight over sunlit volumetric clouds and crepuscular rays.<br><sub>Modes: `Golden Hour` · `Dusk` · `Moonlight` · `Palette`</sub> | Raytraced gravitational lensing accretion disk and photon ring.<br><sub>Modes: `Ember` · `Blue Giant` · `Rose` · `Palette`</sub> | Converging hyperspace laser beams and volumetric concert fans.<br><sub>Modes: `Forward` · `Reverse` · `Laser Fan` · `Tunnel`</sub> |

### Image lab

| Prism Image |
| :---: |
| <img src="public/previews/prismImage.webp" width="460" alt="Prism Image preview"> |
| Audio-reactive distortion engine driven by your attached image (or built-in fallback artwork).<br><sub>Modes: `Breathe` · `Droste` · `Kaleido` · `Melt` · `Pixel Sort` · `VHS Scan` · `Terrain` · `Halftone`</sub> |

<details>
<summary><b>FX, lens styles, and palettes</b>: full post-processing stack</summary>

<br>

| Group | Controls |
|---|---|
| **Tune** | `React`, `Decay`, `Brightness`, `Input gain`, plus 20 curated 5-stop palettes (`Nocturne`, `Ember`, `Glacial`, `Orchid`, `Moss`, `Sodium`, `Pearl`, `Cobalt`, `Neon`, `Vapor`, `Aurora`, `Acid`, `Reef`, `Velvet`, `Sage`, `Canyon`, `Umber`, `Prism`, `Tropic`, `Candy`) and auto-extracted **Image Palette** |
| **Energy & trails** | `Chaos` (turbulence warp), `Trails` (ping-pong FBO feedback persistence), `Heat` (kick-reactive bloom and flash) |
| **Frame shapers** | `Symmetry` (`Off`, `Mirror`, `Quad`, `3-fold`–`12-fold`), `Tiles` (`1x1`–`6x6`), `Twist`, `Slice` |
| **Optical lens** | `Glass ribs`, `Anamorphic`, `Liquid melt`, `Glitch`, `Pixels`, `Fly eye`, `Chromatic` |
| **Finish & framing** | `Spin`, `Hue drift`, `Vignette`, aspect masks (`Full`, `16:9`, `9:16`, `1:1`) |
| **Image overlay** | Composite any attached image over any scene with `Screen`, `Normal over`, `Overlay`, or `Difference` blend, `Opacity`, `Size`, `Kick pulse`, `Spin`, and `Keep clean (skip FX pass)` |

</details>

## Audio sources

| Source | How to use it | Best for |
|---|---|---|
| **Spotify / Tab audio** | Click **Spotify / Tab audio**, choose your browser tab (or screen with *Also share audio*), and press play. | Spotify Web Player, YouTube, SoundCloud, Apple Music web |
| **Microphone / Loopback** | Click **Mic**, or pick a specific input device in the **Media** tab. | Room audio, live instruments, or Spotify desktop via [BlackHole 2ch](https://existential.audio/blackhole/) |
| **Song file** | Click **Song file** or drag-and-drop `MP3`, `WAV`, `M4A`, `OGG`, or `FLAC` anywhere on the window. | Scrubbing, visual design, and recording synced music videos |
| **Demo** | Click **Demo** (or press `Space` with no track loaded). | Testing scenes and FX immediately with a built-in 122 BPM synth groove |

Live tab and microphone streams route directly to the FFT analyzer and video recorder without re-routing to your speakers, so there is zero echo or feedback.

## Quick start

Use it directly in your browser at **https://adamofmoore.github.io/Visualizer/**, or run it locally:

```sh
git clone https://github.com/adamofmoore/Visualizer.git
cd Visualizer
npm install
npm run start
```

`npm run start` launches Vite on `http://localhost:5178/` and opens it in your browser.

- **Needs** Node 20 or newer and a WebGL2-capable browser (Chrome, Edge, Safari, or Firefox).
- **Tab / system audio capture** works best in Chrome or Edge on desktop.
- **Presets** save locally in browser `localStorage` with one-click JSON backup and restore.

## Get it

| Option | Details |
|---|---|
| **Live app** | https://adamofmoore.github.io/Visualizer/ |
| **Clone** | `git clone https://github.com/adamofmoore/Visualizer.git` |
| **Fork** | `gh repo fork adamofmoore/Visualizer --clone` |
| **Download** | [ZIP of `main`](https://github.com/adamofmoore/Visualizer/archive/refs/heads/main.zip) |
| **Releases** | Rolling on `main` (auto-deployed to GitHub Pages) |
| **License** | [MIT](LICENSE) |

## Shortcuts

| Key | Action |
|---|---|
| `Space` | Play / pause audio (starts built-in demo beat if no track is loaded) |
| `B` | Open the **All Scenes** browser modal |
| `←` / `→` | Previous / next scene |
| `P` | Cycle color palette |
| `X` | Shuffle scene, palette, and FX |
| `A` | Cycle aspect ratio (`Full`, `16:9`, `9:16`, `1:1`) |
| `G` | Show / hide the control panel |
| `F` | Toggle clean fullscreen stage (or double-click the canvas) |
| `S` | Save full-resolution PNG snapshot |
| `R` | Start / stop live video + audio recording |

## Don't like something? Fork it

This is a personal visual studio, so you are welcome to fork it and make it your own:

```sh
gh repo fork adamofmoore/Visualizer --clone
```

- **Add your own scenes.** Drop a GLSL ES 3.00 fragment shader in `src/engine/shaders/` and register it in `src/data/scenes.ts` and `src/engine/webglRenderer.ts`.
- **Customize palettes & presets.** Edit `src/data/palettes.ts` and `FACTORY_PRESETS` in `src/data/scenes.ts`.
- **Publish your own build.** Pushing to `main` automatically deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Development

| Task | Command |
|---|---|
| **Dev server** | `npm run dev` (http://localhost:5178/) |
| **Type-check** | `npm run typecheck` (`tsc --noEmit`) |
| **Production build** | `npm run build` (`tsc --noEmit && vite build`) |
| **Preview build** | `npm run preview` |

## License

[MIT](LICENSE). Keep the license notice and the rest is up to you.
