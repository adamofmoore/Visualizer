import { hexToRgbNormalized } from '../data/palettes';
import type {
  AspectMode,
  AudioMetrics,
  ImageBlendMode,
  LensStyle,
  Palette,
  SceneId,
  VisualizerState,
} from '../types';
import { FULLSCREEN_VERT } from './shaders/common';
import { POST_FRAG, TRAILS_FRAG } from './shaders/postShaders';
import {
  FUME_FRAG,
  INK_FRAG,
  MANDALA_FRAG,
  MANDELBOX_FRAG,
  MANDELBULB_FRAG,
  TENDRIL_FRAG,
} from './shaders/sceneShadersA';
import {
  CRYSTAL_FRAG,
  GATE_FRAG,
  MORPHOGEN_RENDER_FRAG,
  MORPHOGEN_SIM_FRAG,
  SAND_FRAG,
  SPIRAL_FRAG,
  VESICA_FRAG,
} from './shaders/sceneShadersB';
import {
  BLACK_HOLE_FRAG,
  CLOUD_SEA_FRAG,
  PRISM_IMAGE_FRAG,
  SPACETIME_FRAG,
  SYNAPSE_FRAG,
} from './shaders/sceneShadersC';

const SCENE_SHADERS: Record<SceneId, string> = {
  fume: FUME_FRAG,
  ink: INK_FRAG,
  mandelbulb: MANDELBULB_FRAG,
  mandelbox: MANDELBOX_FRAG,
  mandala: MANDALA_FRAG,
  tendril: TENDRIL_FRAG,
  morphogen: MORPHOGEN_RENDER_FRAG,
  spiral: SPIRAL_FRAG,
  crystal: CRYSTAL_FRAG,
  gate: GATE_FRAG,
  sand: SAND_FRAG,
  vesica: VESICA_FRAG,
  synapse: SYNAPSE_FRAG,
  cloudSea: CLOUD_SEA_FRAG,
  blackHole: BLACK_HOLE_FRAG,
  spacetime: SPACETIME_FRAG,
  prismImage: PRISM_IMAGE_FRAG,
};

const LENS_INDEX: Record<LensStyle, number> = {
  none: 0,
  glassRibs: 1,
  anamorphic: 2,
  melt: 3,
  glitch: 4,
  pixels: 5,
  flyEye: 6,
  chromatic: 7,
};

const BLEND_INDEX: Record<ImageBlendMode, number> = {
  screen: 0,
  over: 1,
  overlay: 2,
  difference: 3,
};

const ASPECT_INDEX: Record<AspectMode, number> = {
  full: 0,
  '16:9': 1,
  '9:16': 2,
  '1:1': 3,
};

interface CompiledProgram {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation | null>;
}

interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
}

export class WebGLRenderer {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private vao: WebGLVertexArrayObject;

  private programs = new Map<string, CompiledProgram>();
  private sceneFbo: FboTarget | null = null;
  private trailFbos: [FboTarget | null, FboTarget | null] = [null, null];
  private trailIdx = 0;

  // Reaction-diffusion ping-pong FBO (fixed 320x320 simulation grid)
  private rdFbos: [FboTarget | null, FboTarget | null] = [null, null];
  private rdIdx = 0;
  private rdInitialized = false;

  // Attached user image texture
  private imageTex: WebGLTexture;
  private hasImage = false;
  private imageAspect: [number, number] = [1, 1];

  // Runtime clocks & state
  private elapsedTime = 0;
  private audioTime = 0;
  private lastSceneId: SceneId | null = null;
  private mouseNorm: [number, number] = [0.5, 0.5];
  private mouseDown = false;
  private contextLost = false;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.programs.clear();
      this.sceneFbo = null;
      this.trailFbos = [null, null];
      this.rdFbos = [null, null];
      this.rdInitialized = false;
    };
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 is required for Photism Local.');
    }
    this.gl = gl;

    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create VAO.');
    this.vao = vao;

    // 1x1 black placeholder image texture
    const tex = gl.createTexture();
    if (!tex) throw new Error('Failed to create image texture.');
    this.imageTex = tex;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Pre-compile core post-processing shaders
    this.getProgram('__trails', TRAILS_FRAG);
    this.getProgram('__post', POST_FRAG);
  }

  public setMouse(nx: number, ny: number, down: boolean): void {
    this.mouseNorm = [nx, 1 - ny];
    this.mouseDown = down;
  }

  public resetMorphogen(): void {
    this.rdInitialized = false;
  }

  public clearTrails(): void {
    const gl = this.gl;
    for (const target of this.trailFbos) {
      if (!target) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  public setImage(img: HTMLImageElement | null): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    if (!img) {
      this.hasImage = false;
      this.imageAspect = [1, 1];
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 255]),
      );
      return;
    }

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.hasImage = true;
    this.imageAspect = [img.naturalWidth || 1, img.naturalHeight || 1];
  }

  public resize(cssWidth: number, cssHeight: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(64, Math.floor(cssWidth * dpr));
    const h = Math.max(64, Math.floor(cssHeight * dpr));
    if (this.canvas.width === w && this.canvas.height === h && this.sceneFbo) {
      return;
    }
    this.canvas.width = w;
    this.canvas.height = h;

    this.disposeFbo(this.sceneFbo);
    this.disposeFbo(this.trailFbos[0]);
    this.disposeFbo(this.trailFbos[1]);

    this.sceneFbo = this.createFbo(w, h, false);
    this.trailFbos = [this.createFbo(w, h, false), this.createFbo(w, h, false)];
    this.clearTrails();
  }

  public render(dt: number, state: VisualizerState, palette: Palette, audio: AudioMetrics): void {
    if (this.contextLost) return;
    const gl = this.gl;
    if (!this.sceneFbo || !this.trailFbos[0] || !this.trailFbos[1]) {
      this.resize(this.canvas.clientWidth || 1280, this.canvas.clientHeight || 720);
    }
    if (!this.sceneFbo || !this.trailFbos[0] || !this.trailFbos[1]) return;
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (this.lastSceneId !== state.sceneId) {
      this.clearTrails();
      this.lastSceneId = state.sceneId;
    }

    const react = (state.tune.react / 100) * 1.6;
    this.elapsedTime += dt;
    // Audio energy gently accelerates shader time
    this.audioTime += dt * (0.72 + audio.energy * react * 0.55);

    const sp = state.sceneParams;
    const c0 = hexToRgbNormalized(palette.colors[0]);
    const c1 = hexToRgbNormalized(palette.colors[1]);
    const c2 = hexToRgbNormalized(palette.colors[2]);
    const c3 = hexToRgbNormalized(palette.colors[3]);
    const c4 = hexToRgbNormalized(palette.colors[4]);

    gl.bindVertexArray(this.vao);

    // Optional Pass 0: Morphogen Gray-Scott RD simulation (6 steps per frame)
    if (state.sceneId === 'morphogen') {
      this.stepMorphogen(state, audio, react);
    }

    // Pass 1: Active Scene -> sceneFbo
    const sceneProg = this.getProgram(state.sceneId, SCENE_SHADERS[state.sceneId]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo.fbo);
    gl.viewport(0, 0, w, h);
    gl.useProgram(sceneProg.program);

    this.setUniform2f(sceneProg, 'uRes', w, h);
    this.setUniform1f(sceneProg, 'uTime', this.elapsedTime);
    this.setUniform1f(sceneProg, 'uAudioTime', this.audioTime);
    this.setUniform4f(sceneProg, 'uAudio1', audio.sub, audio.kick, audio.bass, audio.mids);
    this.setUniform4f(sceneProg, 'uAudio2', audio.highs, audio.energy, audio.flux, audio.centroid);
    this.setUniform1f(sceneProg, 'uReact', react);
    this.setUniform4f(
      sceneProg,
      'uParams1',
      sp.speed / 100,
      sp.shape / 100,
      sp.complexity / 100,
      sp.density / 100,
    );
    this.setUniform4f(
      sceneProg,
      'uParams2',
      sp.fill / 100,
      sp.tilt / 100,
      sp.contrast / 100,
      sp.mode,
    );
    this.setUniform3f(sceneProg, 'uCol0', c0[0], c0[1], c0[2]);
    this.setUniform3f(sceneProg, 'uCol1', c1[0], c1[1], c1[2]);
    this.setUniform3f(sceneProg, 'uCol2', c2[0], c2[1], c2[2]);
    this.setUniform3f(sceneProg, 'uCol3', c3[0], c3[1], c3[2]);
    this.setUniform3f(sceneProg, 'uCol4', c4[0], c4[1], c4[2]);
    this.setUniform2f(sceneProg, 'uMouse', this.mouseNorm[0], this.mouseNorm[1]);
    this.setUniform1f(sceneProg, 'uMouseDown', this.mouseDown ? 1 : 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    this.setUniform1i(sceneProg, 'uImage', 0);
    this.setUniform1f(sceneProg, 'uHasImage', this.hasImage ? 1 : 0);
    this.setUniform2f(sceneProg, 'uImageAspect', this.imageAspect[0], this.imageAspect[1]);

    if (state.sceneId === 'morphogen' && this.rdFbos[this.rdIdx]) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.rdFbos[this.rdIdx]!.tex);
      this.setUniform1i(sceneProg, 'uRdTex', 1);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 2: Trails + Chaos Feedback -> trailFbo[next]
    const prevTrail = this.trailFbos[this.trailIdx]!;
    const nextIdx = 1 - this.trailIdx;
    const nextTrail = this.trailFbos[nextIdx]!;

    const trailProg = this.getProgram('__trails', TRAILS_FRAG);
    gl.bindFramebuffer(gl.FRAMEBUFFER, nextTrail.fbo);
    gl.viewport(0, 0, w, h);
    gl.useProgram(trailProg.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneFbo.tex);
    this.setUniform1i(trailProg, 'uSceneTex', 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prevTrail.tex);
    this.setUniform1i(trailProg, 'uPrevTrail', 1);

    this.setUniform1f(trailProg, 'uTrails', state.fx.trails / 100);
    this.setUniform1f(trailProg, 'uChaos', state.fx.chaos / 100);
    this.setUniform1f(trailProg, 'uTime', this.elapsedTime);
    this.setUniform1f(trailProg, 'uKick', audio.kick * react);
    this.setUniform1f(trailProg, 'uBass', audio.bass * react);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.trailIdx = nextIdx;

    // Pass 3: Post-FX, Shapers, Lens, Heat, Brightness, Vignette, Image Overlay -> Screen
    const postProg = this.getProgram('__post', POST_FRAG);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(postProg.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, nextTrail.tex);
    this.setUniform1i(postProg, 'uInputTex', 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    this.setUniform1i(postProg, 'uImage', 1);

    this.setUniform1f(postProg, 'uHasImage', this.hasImage ? 1 : 0);
    this.setUniform2f(postProg, 'uImageAspect', this.imageAspect[0], this.imageAspect[1]);
    this.setUniform2f(postProg, 'uRes', w, h);
    this.setUniform1f(postProg, 'uTime', this.elapsedTime);

    this.setUniform1f(postProg, 'uSymmetry', state.fx.symmetry);
    this.setUniform1f(postProg, 'uTiles', state.fx.tiles);
    this.setUniform1f(postProg, 'uTwist', state.fx.twist / 100);
    this.setUniform1f(postProg, 'uSlice', state.fx.slice / 100);
    this.setUniform1i(postProg, 'uLensStyle', LENS_INDEX[state.fx.lensStyle]);
    this.setUniform1f(postProg, 'uLensAmount', state.fx.lensAmount / 100);
    this.setUniform1f(postProg, 'uSpin', state.fx.spin / 100);
    this.setUniform1f(postProg, 'uHueDrift', state.fx.hueDrift / 100);
    this.setUniform1f(postProg, 'uHeat', state.fx.heat / 100);
    // Brightness 0..100 -> 0.5..2.2 (50 = 1.05x)
    const bNorm = state.tune.brightness / 100;
    const exposure = bNorm <= 0.5 ? 0.5 + bNorm * 1.1 : 1.05 + (bNorm - 0.5) * 2.3;
    this.setUniform1f(postProg, 'uBrightness', exposure);
    this.setUniform1f(postProg, 'uVignette', state.fx.vignette / 100);
    this.setUniform1f(postProg, 'uKick', audio.kick * react);
    this.setUniform1f(postProg, 'uHighs', audio.highs * react);

    const ov = state.imageOverlay;
    this.setUniform1f(postProg, 'uOverlayEnabled', ov.enabled ? 1 : 0);
    this.setUniform1f(postProg, 'uOverlayClean', ov.clean ? 1 : 0);
    this.setUniform1f(postProg, 'uOverlayOpacity', ov.opacity / 100);
    this.setUniform1f(postProg, 'uOverlaySize', ov.size / 100);
    this.setUniform1f(postProg, 'uOverlayPulse', ov.pulse / 100);
    this.setUniform1f(postProg, 'uOverlaySpin', ov.spin / 100);
    this.setUniform1i(postProg, 'uOverlayBlend', BLEND_INDEX[ov.blend]);
    this.setUniform1i(postProg, 'uAspectMode', ASPECT_INDEX[state.aspect]);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private stepMorphogen(state: VisualizerState, audio: AudioMetrics, react: number): void {
    const gl = this.gl;
    const rdSize = 320;
    if (!this.rdFbos[0] || !this.rdFbos[1]) {
      this.rdFbos = [this.createFbo(rdSize, rdSize, true), this.createFbo(rdSize, rdSize, true)];
      this.rdInitialized = false;
    }

    const simProg = this.getProgram('__morphogen_sim', MORPHOGEN_SIM_FRAG);
    gl.useProgram(simProg.program);
    gl.viewport(0, 0, rdSize, rdSize);

    const sp = state.sceneParams;
    const steps = this.rdInitialized ? 6 : 24;

    for (let i = 0; i < steps; i++) {
      const src = this.rdFbos[this.rdIdx]!;
      const dstIdx = 1 - this.rdIdx;
      const dst = this.rdFbos[dstIdx]!;

      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      this.setUniform1i(simProg, 'uPrev', 0);
      this.setUniform2f(simProg, 'uTexSize', rdSize, rdSize);
      this.setUniform1f(simProg, 'uTime', this.elapsedTime);
      this.setUniform4f(simProg, 'uAudio1', audio.sub, audio.kick, audio.bass, audio.mids);
      this.setUniform4f(simProg, 'uAudio2', audio.highs, audio.energy, audio.flux, audio.centroid);
      this.setUniform1f(simProg, 'uReact', react);
      this.setUniform4f(
        simProg,
        'uParams1',
        sp.speed / 100,
        sp.shape / 100,
        sp.complexity / 100,
        sp.density / 100,
      );
      this.setUniform2f(simProg, 'uMouse', this.mouseNorm[0], this.mouseNorm[1]);
      this.setUniform1f(simProg, 'uMouseDown', this.mouseDown ? 1 : 0);
      this.setUniform1f(simProg, 'uReset', !this.rdInitialized && i === 0 ? 1 : 0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.rdIdx = dstIdx;
    }

    this.rdInitialized = true;
  }

  private createFbo(width: number, height: number, repeat: boolean): FboTarget {
    const gl = this.gl;
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) throw new Error('Failed to create framebuffer.');

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return { fbo, tex, width, height };
  }

  private disposeFbo(target: FboTarget | null): void {
    if (!target) return;
    this.gl.deleteFramebuffer(target.fbo);
    this.gl.deleteTexture(target.tex);
  }

  private getProgram(key: string, fragSource: string): CompiledProgram {
    const cached = this.programs.get(key);
    if (cached) return cached;

    const gl = this.gl;
    let vs: WebGLShader | null = null;
    let fs: WebGLShader | null = null;
    try {
      vs = this.compileShader(gl.VERTEX_SHADER, FULLSCREEN_VERT, `${key}:vert`);
      fs = this.compileShader(gl.FRAGMENT_SHADER, fragSource, `${key}:frag`);

      const program = gl.createProgram();
      if (!program) throw new Error('Failed to create WebGL program.');
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const info = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(`Program link failed (${key}): ${info}`);
      }

      const compiled: CompiledProgram = { program, uniforms: new Map() };
      this.programs.set(key, compiled);
      return compiled;
    } finally {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    }
  }

  private compileShader(type: number, source: string, label: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) throw new Error(`Failed to create shader (${label}).`);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile error (${label}): ${log}`);
    }
    return shader;
  }

  private getUniform(prog: CompiledProgram, name: string): WebGLUniformLocation | null {
    if (prog.uniforms.has(name)) return prog.uniforms.get(name)!;
    const loc = this.gl.getUniformLocation(prog.program, name);
    prog.uniforms.set(name, loc);
    return loc;
  }

  private setUniform1f(p: CompiledProgram, name: string, v: number): void {
    const loc = this.getUniform(p, name);
    if (loc) this.gl.uniform1f(loc, v);
  }

  private setUniform1i(p: CompiledProgram, name: string, v: number): void {
    const loc = this.getUniform(p, name);
    if (loc) this.gl.uniform1i(loc, v);
  }

  private setUniform2f(p: CompiledProgram, name: string, x: number, y: number): void {
    const loc = this.getUniform(p, name);
    if (loc) this.gl.uniform2f(loc, x, y);
  }

  private setUniform3f(p: CompiledProgram, name: string, x: number, y: number, z: number): void {
    const loc = this.getUniform(p, name);
    if (loc) this.gl.uniform3f(loc, x, y, z);
  }

  private setUniform4f(
    p: CompiledProgram,
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
  ): void {
    const loc = this.getUniform(p, name);
    if (loc) this.gl.uniform4f(loc, x, y, z, w);
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    const gl = this.gl;
    this.disposeFbo(this.sceneFbo);
    this.disposeFbo(this.trailFbos[0]);
    this.disposeFbo(this.trailFbos[1]);
    this.disposeFbo(this.rdFbos[0]);
    this.disposeFbo(this.rdFbos[1]);
    this.sceneFbo = null;
    this.trailFbos = [null, null];
    this.rdFbos = [null, null];
    gl.deleteTexture(this.imageTex);
    gl.deleteVertexArray(this.vao);
    for (const { program } of this.programs.values()) {
      gl.deleteProgram(program);
    }
    this.programs.clear();
  }
}
