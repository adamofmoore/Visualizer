export type SceneCategory =
  | 'all'
  | 'fractals'
  | 'fluid'
  | 'zooms'
  | 'geometry'
  | 'cosmos'
  | 'image';

export type SceneId =
  | 'fume'
  | 'ink'
  | 'mandelbulb'
  | 'mandelbox'
  | 'mandala'
  | 'tendril'
  | 'morphogen'
  | 'spiral'
  | 'crystal'
  | 'gate'
  | 'sand'
  | 'vesica'
  | 'synapse'
  | 'cloudSea'
  | 'blackHole'
  | 'spacetime'
  | 'prismImage';

export type LensStyle =
  | 'none'
  | 'glassRibs'
  | 'anamorphic'
  | 'melt'
  | 'glitch'
  | 'pixels'
  | 'flyEye'
  | 'chromatic';

export type AspectMode = 'full' | '16:9' | '9:16' | '1:1';

export type ImageBlendMode = 'screen' | 'over' | 'overlay' | 'difference';

export type PanelDock = 'right' | 'left' | 'hidden';

export type ControlTab = 'scene' | 'tune' | 'fx' | 'media' | 'presets';

export interface Palette {
  id: string;
  name: string;
  group: 'classic' | 'bold' | 'earth' | 'rainbow' | 'custom';
  /** 5 hex colors: [background, shadow, mid, accent, glow] */
  colors: [string, string, string, string, string];
}

export interface SceneParamDef {
  key: 'speed' | 'shape' | 'complexity' | 'density' | 'fill' | 'tilt' | 'contrast';
  label: string;
  defaultValue: number;
  min?: number;
  max?: number;
}

export interface SceneDef {
  id: SceneId;
  name: string;
  category: Exclude<SceneCategory, 'all'>;
  summary: string;
  modes: string[];
  params: SceneParamDef[];
  /** Ambient scenes respond gently instead of flashing on transients */
  ambient?: boolean;
  /** Uses attached image texture as primary input */
  usesImage?: boolean;
  /** Runs ping-pong Gray-Scott reaction-diffusion simulation */
  reactionDiffusion?: boolean;
}

export interface SceneParams {
  mode: number;
  speed: number;
  shape: number;
  complexity: number;
  density: number;
  fill: number;
  tilt: number;
  contrast: number;
}

export interface TuneParams {
  react: number;
  decay: number;
  brightness: number;
  inputGain: number;
  paletteId: string;
}

export interface FxParams {
  chaos: number;
  trails: number;
  heat: number;
  symmetry: number; // 0..12
  tiles: number; // 1..6
  twist: number; // -100..100
  slice: number; // 0..100
  lensStyle: LensStyle;
  lensAmount: number; // 0..100
  spin: number; // -100..100
  hueDrift: number; // 0..100
  vignette: number; // 0..100
}

export interface ImageOverlayParams {
  enabled: boolean;
  clean: boolean; // skip FX pass
  opacity: number; // 0..100
  size: number; // 10..150
  pulse: number; // 0..100
  spin: number; // -100..100
  blend: ImageBlendMode;
}

export interface VisualizerState {
  sceneId: SceneId;
  sceneParams: SceneParams;
  tune: TuneParams;
  fx: FxParams;
  imageOverlay: ImageOverlayParams;
  aspect: AspectMode;
}

export interface Preset {
  id: string;
  name: string;
  factory?: boolean;
  state: VisualizerState;
}

export interface AudioMetrics {
  sub: number;
  kick: number;
  bass: number;
  mids: number;
  highs: number;
  energy: number;
  flux: number;
  centroid: number;
  beatPhase: number;
  playing: boolean;
}
