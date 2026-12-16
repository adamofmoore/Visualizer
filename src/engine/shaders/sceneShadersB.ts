import { COMMON_GLSL } from './common';

// Gray-Scott Reaction-Diffusion simulation step (16-bit packed U in RG, V in BA)
export const MORPHOGEN_SIM_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPrev;
uniform vec2 uTexSize;
uniform float uTime;
uniform vec4 uAudio1;
uniform vec4 uAudio2;
uniform float uReact;
uniform vec4 uParams1; // x: growth, y: pattern, z: spread, w: relief
uniform vec2 uMouse;
uniform float uMouseDown;
uniform float uReset;

vec2 unpackUV(vec4 c) {
  float u = c.r + c.g / 255.0;
  float v = c.b + c.a / 255.0;
  return vec2(u, v);
}

vec4 packUV(vec2 uv) {
  uv = clamp(uv, 0.0, 1.0);
  float uHi = floor(uv.x * 255.0) / 255.0;
  float uLo = clamp((uv.x - uHi) * 255.0, 0.0, 1.0);
  float vHi = floor(uv.y * 255.0) / 255.0;
  float vLo = clamp((uv.y - vHi) * 255.0, 0.0, 1.0);
  return vec4(uHi, uLo, vHi, vLo);
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  if (uReset > 0.5) {
    // Seed symmetric organic rings & noise spots
    vec2 p = vUv - 0.5;
    float r = length(p);
    float seed = smoothstep(0.06, 0.01, abs(r - 0.16))
               + smoothstep(0.05, 0.01, r)
               + smoothstep(0.04, 0.01, abs(r - 0.30));
    float spots = step(0.96, hash21(floor(vUv * 48.0)));
    float v = clamp(seed + spots * 0.75, 0.0, 1.0);
    fragColor = packUV(vec2(1.0 - v * 0.5, v * 0.5));
    return;
  }

  vec2 px = 1.0 / max(uTexSize, vec2(1.0));
  vec2 c = unpackUV(texture(uPrev, vUv));

  // 9-point Laplacian
  vec2 lap = -c;
  lap += 0.2 * unpackUV(texture(uPrev, vUv + vec2(px.x, 0.0)));
  lap += 0.2 * unpackUV(texture(uPrev, vUv - vec2(px.x, 0.0)));
  lap += 0.2 * unpackUV(texture(uPrev, vUv + vec2(0.0, px.y)));
  lap += 0.2 * unpackUV(texture(uPrev, vUv - vec2(0.0, px.y)));
  lap += 0.05 * unpackUV(texture(uPrev, vUv + vec2(px.x, px.y)));
  lap += 0.05 * unpackUV(texture(uPrev, vUv + vec2(-px.x, px.y)));
  lap += 0.05 * unpackUV(texture(uPrev, vUv + vec2(px.x, -px.y)));
  lap += 0.05 * unpackUV(texture(uPrev, vUv + vec2(-px.x, -px.y)));

  float pat = uParams1.y; // pattern morph: spots -> coral -> labyrinth -> waves
  float feed = mix(0.028, 0.058, pat) + uAudio1.z * uReact * 0.008;
  float kill = mix(0.056, 0.064, pat) - uAudio1.y * uReact * 0.004;
  float du = 1.0;
  float dv = mix(0.42, 0.56, uParams1.z);
  float dt = 0.75 + uParams1.x * 0.35;

  float u = c.x;
  float v = c.y;
  float uvv = u * v * v;
  u += (du * lap.x - uvv + feed * (1.0 - u)) * dt;
  v += (dv * lap.y + uvv - (feed + kill) * v) * dt;

  // Kick-seeded pulsing rings near center so reaction never dies out
  float kick = uAudio1.y * uReact;
  if (kick > 0.42) {
    vec2 seedPos = vec2(0.5 + 0.22 * sin(uTime * 1.7), 0.5 + 0.22 * cos(uTime * 1.3));
    float dSeed = length(vUv - seedPos);
    if (dSeed < 0.025) {
      v = max(v, 0.52);
    }
  }

  // Mouse painting!
  if (uMouseDown > 0.5) {
    float md = length(vUv - uMouse);
    if (md < 0.032) {
      v = mix(v, 0.72, smoothstep(0.032, 0.004, md));
    }
  }

  fragColor = packUV(vec2(u, v));
}
`;

// Lit 3D glazed-clay renderer for Morphogen RD field
export const MORPHOGEN_RENDER_FRAG = `${COMMON_GLSL}
uniform sampler2D uRdTex;

float sampleV(vec2 uv) {
  vec4 c = texture(uRdTex, uv);
  return c.b + c.a / 255.0;
}

void main() {
  float scale = 0.55 + (1.0 - uParams2.x) * 1.1;
  vec2 uv = (vUv - 0.5) * scale + 0.5;
  uv = fract(uv);

  float relief = 2.0 + uParams1.w * 7.0;
  float contrast = 0.7 + uParams2.z * 1.1;
  int mode = int(uParams2.w + 0.5);
  float kick = uAudio1.y * uReact;
  float highs = uAudio2.x * uReact;

  vec2 eps = vec2(1.0 / 320.0, 0.0);
  float hC = sampleV(uv);
  float hL = sampleV(uv - eps.xy);
  float hR = sampleV(uv + eps.xy);
  float hD = sampleV(uv - eps.yx);
  float hU = sampleV(uv + eps.yx);

  vec3 n = normalize(vec3((hL - hR) * relief, (hD - hU) * relief, 1.0));
  vec3 lDir = normalize(vec3(0.55 * cos(uTime * 0.25), 0.65, 0.75));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  float diff = max(dot(n, lDir), 0.0);
  float spec = pow(max(dot(reflect(-lDir, n), viewDir), 0.0), 32.0);
  float rim = pow(max(0.0, 1.0 - max(n.z, 0.0)), 2.2);

  float val = smoothstep(0.08, 0.42, hC);
  val = pow(clamp(val, 0.0, 1.0), contrast);

  vec3 baseCol;
  vec3 specCol;
  if (mode == 1) {
    // Glazed Porcelain
    baseCol = mix(vec3(0.08, 0.1, 0.14), vec3(0.92, 0.90, 0.86), val);
    baseCol = mix(baseCol, uCol3, rim * 0.5);
    specCol = vec3(1.0, 0.98, 0.95);
  } else if (mode == 2) {
    // Translucent Jade
    baseCol = mix(vec3(0.02, 0.08, 0.07), vec3(0.18, 0.74, 0.60), val);
    baseCol += vec3(0.45, 0.95, 0.82) * rim * 0.55;
    specCol = vec3(0.85, 1.0, 0.94);
  } else if (mode == 3) {
    // Molten Magma
    baseCol = mix(vec3(0.05, 0.04, 0.05), vec3(0.96, 0.34, 0.08), val);
    baseCol += vec3(1.0, 0.82, 0.35) * pow(val, 3.0) * (0.7 + kick * 0.9);
    specCol = vec3(1.0, 0.72, 0.35);
  } else {
    // Active Palette
    baseCol = samplePalette(val);
    specCol = uCol4;
  }

  vec3 col = baseCol * (0.28 + diff * 0.92);
  col += specCol * spec * (0.45 + highs * 0.65);
  col += uCol3 * rim * (0.35 + kick * 0.55);

  fragColor = vec4(col, 1.0);
}
`;

export const SPIRAL_FRAG = `${COMMON_GLSL}
float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
}

void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.4 + uParams1.x * 2.2;
  float twistAmt = (uParams1.y - 0.5) * 2.4;
  float carving = 0.5 + uParams1.z * 2.5;
  float zoom = 1.6 - uParams2.x * 0.95;
  float tilt = (uParams2.y - 0.5) * 0.8;
  float contrast = 0.7 + uParams2.z * 1.2;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec3 ro = vec3(0.0, tilt * 0.4, t * 2.2);
  vec3 rd = normalize(vec3(p * zoom, 1.35));

  vec3 col = uCol0;
  float acc = 0.0;
  float depth = 0.0;
  bool hit = false;
  vec3 hitPos = vec3(0.0);

  for (int i = 0; i < 64; i++) {
    vec3 q = ro + rd * depth;
    // Twist tunnel around Z
    q.xy = rot2(q.z * (0.28 * twistAmt + bass * 0.06)) * q.xy;
    q.x += sin(q.z * 0.35) * 0.35;
    q.y += cos(q.z * 0.28) * 0.28;

    float h = hexDist(q.xy);
    float ringZ = abs(fract(q.z * 0.55) - 0.5);
    float ribs = sin(atan(q.y, q.x) * (mode == 1 ? 12.0 : 6.0) + q.z * 1.5) * 0.06 * carving;
    float arch = smoothstep(0.18, 0.0, ringZ) * 0.14 * carving;
    float tunnelRad = 1.28 + kick * 0.12 - ribs - arch;
    float d = tunnelRad - h;

    acc += 0.012 / (0.04 + abs(d) * 5.0);
    if (d < 0.01) {
      hit = true;
      hitPos = q;
      break;
    }
    depth += max(d * 0.55, 0.03);
    if (depth > 18.0) break;
  }

  if (hit) {
    float zBand = 0.5 + 0.5 * sin(hitPos.z * 3.5 - t * 2.0);
    float angBand = 0.5 + 0.5 * cos(atan(hitPos.y, hitPos.x) * 6.0);
    float pattern = mix(zBand, angBand, 0.45);
    if (mode == 2) pattern = pow(pattern, 2.4);
    float shade = clamp(pow(pattern, contrast) * exp(-depth * 0.085), 0.0, 1.0);
    col = samplePalette(shade);
    float edgeGlow = smoothstep(0.88, 0.99, zBand) * exp(-depth * 0.07);
    col += uCol4 * edgeGlow * (0.7 + kick * 1.1 + highs * 0.5);
    col = mix(col, uCol1, smoothstep(7.0, 18.0, depth));
  }

  // Far central vortex glow
  float center = exp(-length(p) * (2.6 - kick * 0.6));
  col += uCol3 * (acc * 0.06 + center * (0.35 + mids * 0.5));

  fragColor = vec4(col, 1.0);
}
`;

export const CRYSTAL_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.22 + uParams1.x * 1.1;
  float facets = floor(5.0 + uParams1.y * 9.0);
  int layers = int(4.0 + uParams1.z * 5.0);
  float zoom = 1.4 - uParams2.x * 0.7;
  float dispersion = 0.4 + uParams2.z * 1.4;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec3 col = uCol0;
  float totalWeight = 0.0;

  for (int i = 0; i < 9; i++) {
    if (i >= layers) break;
    float fi = float(i) / float(layers);
    // Infinite logarithmic zoom wrap
    float zDepth = fract(fi - t * 0.28);
    float scale = mix(3.6, 0.16, zDepth) * zoom;
    float fade = smoothstep(0.0, 0.18, zDepth) * smoothstep(1.0, 0.65, zDepth);

    vec2 q = rot2(t * 0.2 + fi * 1.2 + bass * 0.25) * (p * scale);
    float a = atan(q.y, q.x);
    float r = length(q);
    float sec = TAU / facets;
    a = abs(mod(a, sec) - sec * 0.5);
    vec2 fp = vec2(cos(a), sin(a)) * r;

    float d;
    if (mode == 0) {
      // Faceted hexagonal gemstone shell
      float hex = max(fp.x * 0.866 + abs(fp.y) * 0.5, abs(fp.y));
      d = hex - (0.52 + kick * 0.08);
    } else if (mode == 1) {
      // Lotus petal gem
      d = length(fp - vec2(0.55, 0.18 * sin(r * 4.0))) - (0.34 + kick * 0.08);
    } else {
      // Razor shard
      d = abs(fp.y - fp.x * 0.42 + 0.15 * sin(t + fi * 6.0));
    }

    float edge = exp(-abs(d) * (12.0 - kick * 3.5));
    float fill = smoothstep(0.24, -0.08, d) * 0.52;
    float facetLight = 0.5 + 0.5 * sin(fp.x * 9.0 - fp.y * 7.0 + t * 2.0);

    vec3 layerCol = samplePalette(clamp(fi * 0.65 + facetLight * 0.4 + mids * 0.15, 0.0, 1.0));
    vec3 prism = vec3(
      exp(-abs(d - 0.018 * dispersion) * 18.0),
      exp(-abs(d) * 18.0),
      exp(-abs(d + 0.018 * dispersion) * 18.0)
    );
    col += (layerCol * (fill + edge * 1.25) + prism * uCol4 * (0.55 + highs * 0.85)) * fade;
    totalWeight += fade;
  }

  col /= max(totalWeight * 0.55, 1.0);
  fragColor = vec4(col, 1.0);
}
`;

export const GATE_FRAG = `${COMMON_GLSL}
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float mapGate(vec3 p, float shapeParam, float detailParam, int mode, float kick) {
  float spacing = 2.6;
  vec3 q = p;
  q.z = mod(q.z + spacing * 0.5, spacing) - spacing * 0.5;

  float archWidth = 1.15 + shapeParam * 0.65 + kick * 0.12;
  float d;
  if (mode == 2) {
    // Glowing concentric torus gates
    vec2 t = vec2(length(q.xy) - archWidth, q.z);
    d = length(t) - (0.14 + detailParam * 0.12);
  } else if (mode == 1) {
    // Brutalist twin monolith slabs
    vec3 mq = q;
    mq.x = abs(mq.x) - archWidth;
    d = sdBox(mq, vec3(0.22 + detailParam * 0.18, 2.6, 0.25));
  } else {
    // Machined archway frame (outer box minus inner tunnel)
    float outer = sdBox(q, vec3(archWidth + 0.35, 1.85, 0.24));
    float inner = sdBox(q, vec3(archWidth, 1.45, 0.45));
    d = max(outer, -inner);
  }
  // Reflective floor plane
  float floorD = p.y + 1.45;
  return min(d, floorD);
}

void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.5 + uParams1.x * 2.8;
  float shapeP = uParams1.y;
  float detailP = uParams1.z;
  float fov = 1.2 + uParams2.x * 0.85;
  float tilt = (uParams2.y - 0.5) * 0.6;
  float contrast = 0.75 + uParams2.z * 1.1;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec3 ro = vec3(sin(t * 0.35) * 0.22, tilt * 0.5 - 0.1, t * 2.8);
  vec3 rd = normalize(vec3(p, fov));
  rd.xy = rot2(sin(t * 0.2) * 0.08) * rd.xy;

  float dist = 0.0;
  float glow = 0.0;
  bool hit = false;
  vec3 hitP = vec3(0.0);

  for (int i = 0; i < 64; i++) {
    vec3 pos = ro + rd * dist;
    float d = mapGate(pos, shapeP, detailP, mode, kick);
    glow += 0.015 / (0.04 + abs(d) * 5.0);
    if (d < 0.008) {
      hit = true;
      hitP = pos;
      break;
    }
    dist += d * 0.78;
    if (dist > 28.0) break;
  }

  vec3 col = mix(uCol0, uCol1, smoothstep(1.2, 0.0, length(p)) * 0.65);

  if (hit) {
    float zPulse = 0.5 + 0.5 * sin(hitP.z * 1.2 - t * 3.5);
    float isFloor = step(hitP.y, -1.42);
    float grid = smoothstep(0.92, 0.99, max(abs(sin(hitP.x * 4.0)), abs(sin(hitP.z * 2.4))));
    float rimLight = exp(-abs(hitP.y) * 0.8) * (0.4 + zPulse * 0.6);

    float fog = exp(-dist * 0.075);
    vec3 surf = samplePalette(clamp(rimLight * 0.75 + zPulse * 0.25, 0.0, 1.0));
    col = surf * pow(fog, contrast) * (0.45 + bass * 0.55);
    col += uCol4 * grid * isFloor * fog * (0.45 + highs * 0.8);
    col += uCol3 * (1.0 - isFloor) * pow(zPulse, 4.0) * fog * (0.65 + kick * 1.2);
  }

  // Horizon beacon
  float beacon = exp(-length(p) * (3.2 - kick * 0.9));
  col += uCol3 * glow * (0.07 + mids * 0.08) + uCol4 * beacon * (0.45 + kick * 0.75);

  fragColor = vec4(col, 1.0);
}
`;

export const SAND_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.15 + uParams1.x * 0.8;
  float figParam = uParams1.y * 11.0;
  float harmonics = 1.0 + uParams1.z * 4.0;
  float grains = 0.5 + uParams1.w * 1.6;
  float zoom = 1.65 - uParams2.x * 0.95;
  float contrast = 0.7 + uParams2.z * 1.3;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec2 uv = rot2(t * 0.08) * (p * zoom);

  // Pair of harmonic Chladni modes morphing smoothly
  float fIdx = figParam + t * 0.25 + bass * 0.45;
  float n1 = floor(2.0 + mod(fIdx, 6.0)) + harmonics * 0.4;
  float m1 = floor(3.0 + mod(fIdx * 1.618, 7.0)) + harmonics * 0.6;
  float n2 = floor(2.0 + mod(fIdx + 1.0, 6.0)) + harmonics * 0.4;
  float m2 = floor(3.0 + mod((fIdx + 1.0) * 1.618, 7.0)) + harmonics * 0.6;
  float blend = smoothstep(0.0, 1.0, fract(fIdx));

  float c1 = cos(n1 * PI * uv.x) * cos(m1 * PI * uv.y) - cos(m1 * PI * uv.x) * cos(n1 * PI * uv.y);
  float c2 = cos(n2 * PI * uv.x) * cos(m2 * PI * uv.y) - cos(m2 * PI * uv.x) * cos(n2 * PI * uv.y);
  float chladni = mix(c1, c2, blend);
  // Secondary higher-frequency overtone driven by mids/highs
  float overtone = sin((n1 + m1) * PI * uv.x * 0.5) * sin((m1 - n1 + 2.0) * PI * uv.y * 0.5);
  chladni += overtone * (0.18 + mids * 0.35);

  float nodal = exp(-abs(chladni) * (8.0 + contrast * 7.0 - kick * 2.5));

  // Fine shimmering acoustic sand grain field
  vec2 grainCell = uv * (90.0 + grains * 140.0);
  float jitter = highs * 1.8 + kick * 1.2;
  float grainNoise = hash21(floor(grainCell + vec2(sin(t * 14.0), cos(t * 11.0)) * jitter));
  float sandDensity = smoothstep(0.18, 0.95, nodal + (grainNoise - 0.5) * 0.35 * grains);

  // Circular plate vignette
  float plate = smoothstep(1.38, 1.15, length(uv));
  float val = clamp(pow(nodal * 0.72 + sandDensity * 0.45, contrast) * plate, 0.0, 1.0);

  vec3 col;
  if (mode == 0) {
    // Gold Dust metallic plate
    vec3 plateCol = mix(uCol0, uCol1 * 0.5, plate);
    vec3 gold = mix(vec3(0.75, 0.52, 0.2), vec3(1.0, 0.92, 0.68), val);
    col = mix(plateCol, mix(gold, uCol4, 0.25), val);
  } else if (mode == 1) {
    // Fine Grain monochrome + palette glow
    col = samplePalette(val);
    col += uCol4 * step(0.86, grainNoise) * nodal * plate * (0.65 + highs * 0.9);
  } else {
    // Neon Nodal sharp electric lines
    float razor = exp(-abs(chladni) * 28.0) * plate;
    col = samplePalette(val * 0.85) + uCol4 * razor * (0.9 + kick * 1.1);
  }

  fragColor = vec4(col, 1.0);
}
`;

export const VESICA_FRAG = `${COMMON_GLSL}
float sdCircleRing(vec2 p, vec2 c, float r, float w) {
  return abs(length(p - c) - r) - w;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.12 + uParams1.x * 0.8;
  float rings = 3.0 + floor(uParams1.y * 6.0);
  float detail = 0.4 + uParams1.z * 1.2;
  float zoom = 1.8 - uParams2.x * 1.05;
  float glowAmt = 0.6 + uParams2.z * 1.6;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec2 uv = rot2(t * 0.22 + bass * 0.18) * (p * zoom);
  float lineW = 0.0055 + kick * 0.004;
  float minD = 1e5;
  float accGlow = 0.0;

  if (mode == 0) {
    // Flower of Life
    float r = 0.42 + bass * 0.05;
    float d0 = abs(length(uv) - r);
    minD = min(minD, d0);
    accGlow += exp(-d0 * 28.0);
    for (int i = 0; i < 6; i++) {
      float a = float(i) * TAU / 6.0;
      vec2 c1 = vec2(cos(a), sin(a)) * r;
      float d1 = abs(length(uv - c1) - r);
      minD = min(minD, d1);
      accGlow += exp(-d1 * 28.0) * 0.8;
      if (rings > 4.5) {
        vec2 c2 = vec2(cos(a + PI / 6.0), sin(a + PI / 6.0)) * (r * 1.732);
        float d2 = abs(length(uv - c2) - r);
        minD = min(minD, d2);
        accGlow += exp(-d2 * 30.0) * 0.6;
      }
    }
    float outer = abs(length(uv) - r * 2.02);
    minD = min(minD, outer);
    accGlow += exp(-outer * 22.0) * 0.9;
  } else if (mode == 1) {
    // Metatron's Cube
    float r = 0.52 + kick * 0.05;
    vec2 pts[13];
    pts[0] = vec2(0.0);
    for (int i = 0; i < 6; i++) {
      float a = float(i) * TAU / 6.0;
      pts[i + 1] = vec2(cos(a), sin(a)) * r;
      pts[i + 7] = vec2(cos(a), sin(a)) * (r * 2.0);
    }
    for (int i = 0; i < 13; i++) {
      float dc = abs(length(uv - pts[i]) - r * 0.46);
      minD = min(minD, dc);
      accGlow += exp(-dc * 30.0) * 0.55;
    }
    for (int i = 1; i <= 6; i++) {
      int next = (i % 6) + 1;
      int opp = ((i + 1) % 6) + 1;
      float s1 = sdSegment(uv, pts[i], pts[next]);
      float s2 = sdSegment(uv, pts[i + 6], pts[next + 6]);
      float s3 = sdSegment(uv, pts[i + 6], pts[opp + 6]);
      float s4 = sdSegment(uv, pts[0], pts[i + 6]);
      float dm = min(min(s1, s2), min(s3, s4));
      minD = min(minD, dm);
      accGlow += exp(-dm * 34.0) * 0.5;
    }
  } else if (mode == 2) {
    // Sacred Torus Lattice
    int count = int(12.0 + rings * 3.0);
    float r = 0.55 + bass * 0.07;
    for (int i = 0; i < 40; i++) {
      if (i >= count) break;
      float a = float(i) * TAU / float(count) + t * 0.15;
      vec2 c = vec2(cos(a), sin(a)) * (0.45 + 0.08 * sin(t + float(i)));
      float d = abs(length(uv - c) - r);
      minD = min(minD, d);
      accGlow += exp(-d * 34.0) * 0.25;
    }
  } else {
    // Golden Spiral + Harmonic Arcs
    float ang = atan(uv.y, uv.x);
    float rad = length(uv);
    float spiral = abs(fract(log(max(rad, 1e-4)) * (1.8 + detail) - ang / TAU * (2.0 + floor(rings * 0.5)) - t * 0.4) - 0.5);
    minD = spiral * rad * 0.5;
    accGlow += exp(-minD * 30.0) * 1.4;
    for (int i = 1; i <= 5; i++) {
      float rc = pow(1.618, float(i) - 3.0) * (0.9 + mids * 0.15);
      float dc = abs(rad - rc);
      minD = min(minD, dc);
      accGlow += exp(-dc * 28.0) * 0.65;
    }
  }

  float crisp = smoothstep(lineW * 2.2, lineW * 0.3, minD);
  float halo = clamp(accGlow * 0.32 * glowAmt, 0.0, 1.6);

  vec3 bg = mix(uCol0, uCol1 * 0.6, smoothstep(1.6, 0.0, length(uv)));
  vec3 col = bg + samplePalette(clamp(halo * 0.65 + crisp * 0.35, 0.0, 1.0)) * halo;
  col += uCol4 * crisp * (0.9 + highs * 0.9 + kick * 0.6);

  fragColor = vec4(col, 1.0);
}
`;
