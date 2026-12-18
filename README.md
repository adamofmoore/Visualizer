# Visualizer

**Live app:** https://adamofmoore.github.io/Visualizer/

A local-first, browser-based WebGL2 audio-reactive visual synthesizer. Drop any song and an optional image to drive 17 procedural shader scenes, color palettes, feedback trails, frame shapers, and live video recording — with no DAW, plugins, or external backend required.

| Mandelbulb | Black Hole | Morphogen | Sacred Vesica |
| :---: | :---: | :---: | :---: |
| ![Mandelbulb](public/previews/mandelbulb.webp) | ![Black Hole](public/previews/blackHole.webp) | ![Morphogen](public/previews/morphogen.webp) | ![Sacred Vesica](public/previews/vesica.webp) |

## What it does

- **Live audio (Spotify, YouTube, Mac):** Click **Spotify / Tab audio** to capture audio directly from any Chrome tab or Mac screen, or click **Mic** to listen through your Mac microphone or a loopback driver like BlackHole.
- **Audio files & demo groove:** Drop or pick any local `MP3`, `WAV`, `M4A`, `OGG`, or `FLAC` file with a waveform scrubber, or click **Demo** for a built-in Web Audio synth groove.
- **Clean fullscreen stage:** Click **Fullscreen**, press `F`, or double-click the canvas; the side panel tucks away and floating controls auto-hide after 2.4 seconds of mouse stillness.
- **Image attachment:** Drop any image to extract a 5-color palette automatically, distort it inside **Prism Image**, or composite it as an audio-reactive overlay (`Screen`, `Normal`, `Overlay`, `Difference`, or clean FX-bypass).
- **Multi-pass FX & capture:** **React / Decay / Brightness / Input gain**, ping-pong **Trails & Chaos**, **Heat** bloom, **Symmetry (0–12x)**, **Tiles**, **Twist**, **Slice**, 7 optical **Lens** styles, PNG snapshots, and live video+audio recording.

## Built-in scenes (17)

| Category | Scenes |
|---|---|
| **Fractals** | `Mandelbulb`, `Mandelbox`, `Kali Mandala`, `Julia Tendril` |
| **Fluid & smoke** | `Fume`, `Ink`, `Morphogen` (interactive GPU Gray-Scott reaction-diffusion — drag canvas to paint) |
| **Endless zooms** | `Hex Spiral`, `Crystal Rosette`, `Machined Gate` |
| **Geometry** | `Chladni Sand`, `Sacred Vesica`, `Synapse Lattice` |
| **Cosmos & light** | `Cloud Sea`, `Black Hole`, `Spacetime Rays` |
| **Image lab** | `Prism Image` (`Breathe`, `Droste`, `Kaleido`, `Melt`, `Pixel Sort`, `VHS Scan`, `Terrain`, `Halftone`) |

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Play / pause audio (starts built-in demo beat if no song is loaded) |
| `B` | Open the **All Scenes** browser modal |
| `←` / `→` | Previous / next scene |
| `P` | Cycle color palette |
| `X` | Shuffle scene, palette, and FX |
| `A` | Cycle aspect ratio (`Full`, `16:9`, `9:16`, `1:1`) |
| `G` | Show / hide the control panel |
| `S` | Save PNG snapshot |
| `R` | Start / stop live video+audio recording |
| `F` | Toggle fullscreen |

## Run locally

```sh
git clone https://github.com/adamofmoore/Visualizer.git
cd Visualizer
npm install
npm run start
```

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server on `http://localhost:5178/` |
| `npm run start` | Start Vite dev server and open in browser |
| `npm run build` | Type-check (`tsc --noEmit`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |

## Tech stack

- **UI:** React 19, TypeScript, Vite 6, dark-mode CSS
- **Graphics:** Custom multi-pass WebGL2 / GLSL ES 3.00 fragment shaders (raymarching, reaction-diffusion FBOs, trails feedback, post-FX)
- **Audio & capture:** Web Audio API (`AnalyserNode`, `AudioBuffer`, procedural demo synth) and `MediaRecorder` (`captureStream` + `MediaStreamAudioDestinationNode`)
- **Deploy:** Automated GitHub Actions deployment to GitHub Pages on every push to `main`
