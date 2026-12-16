import { COMMON_GLSL } from './common';

export const SYNAPSE_FRAG = `${COMMON_GLSL}
float lineSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec2 getCellPoint(vec2 id, float t, int mode) {
  vec2 n = hash22(id);
  if (mode == 1) {
    // Polyhedral geometric snap
    return vec2(0.5) + 0.36 * vec2(cos(t * 0.9 + n.x * TAU), sin(t * 0.9 + n.y * TAU));
  }
  return 0.5 + 0.42 * sin(t * (0.7 + n.x * 0.6) + n * TAU);
}

float synapseLayer(vec2 uv, float t, float linkReach, float kick, int mode) {
  vec2 gv = fract(uv) - 0.5;
  vec2 id = floor(uv);
  vec2 pts[9];
  int idx = 0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 offs = vec2(float(x), float(y));
      pts[idx++] = offs + getCellPoint(id + offs, t, mode) - 0.5;
    }
  }
  float m = 0.0;
  vec2 centerPt = pts[4];
  for (int i = 0; i < 9; i++) {
    vec2 p = pts[i];
    // Glowing node star
    float dNode = length(gv - p);
    float pulse = 0.75 + 0.45 * sin(t * 3.0 + float(i) * 1.7);
    m += (0.008 + kick * 0.008) * pulse / max(dNode * dNode, 0.0008);

    // Connect center to neighbors within reach
    if (i != 4) {
      float segLen = length(centerPt - p);
      float fade = smoothstep(linkReach, linkReach * 0.25, segLen);
      if (fade > 0.01) {
        float dLine = lineSeg(gv, centerPt, p);
        m += smoothstep(0.025, 0.003, dLine) * fade * 0.85;
      }
    }
  }
  // Cross diagonals for dense constellation feel
  float dA = lineSeg(gv, pts[1], pts[3]);
  float dB = lineSeg(gv, pts[1], pts[5]);
  float dC = lineSeg(gv, pts[7], pts[3]);
  float dD = lineSeg(gv, pts[7], pts[5]);
  m += (smoothstep(0.02, 0.003, dA) + smoothstep(0.02, 0.003, dB)
      + smoothstep(0.02, 0.003, dC) + smoothstep(0.02, 0.003, dD)) * 0.25;
  return m;
}

void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.2 + uParams1.x * 1.1;
  float density = 2.2 + uParams1.w * 4.5;
  float linkReach = 0.85 + uParams1.z * 0.85;
  float depthSpread = 0.5 + uParams2.x * 1.2;
  float glowAmt = 0.6 + uParams2.z * 1.3;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec3 col = mix(uCol0, uCol1 * 0.5, smoothstep(1.5, 0.0, length(p)));

  for (int i = 0; i < 4; i++) {
    float fi = float(i) / 4.0;
    float z = fract(fi + t * 0.14);
    float scale = mix(density * 2.2, density * 0.45, z) * depthSpread;
    float fade = smoothstep(0.0, 0.25, z) * smoothstep(1.0, 0.72, z);
    vec2 lUv = rot2(fi * 1.1 + t * 0.06) * p * scale + vec2(fi * 13.7, t * 0.35);
    if (mode == 2) {
      lUv = rot2(length(p) * 0.45 + bass * 0.25) * lUv;
    }
    float layerVal = synapseLayer(lUv, t * 1.2 + fi * 4.0, linkReach, kick, mode);
    vec3 lCol = samplePalette(clamp(0.25 + fi * 0.55 + mids * 0.2, 0.0, 1.0));
    col += lCol * layerVal * fade * glowAmt * 0.52;
    col += uCol4 * pow(clamp(layerVal * 0.25, 0.0, 1.0), 2.5) * fade * (0.5 + highs * 0.8);
  }

  fragColor = vec4(col, 1.0);
}
`;

export const CLOUD_SEA_FRAG = `${COMMON_GLSL}
float cloudDensity(vec3 p, float cover, float detail) {
  vec2 q = p.xz * 0.22;
  float base = fbm(q + vec2(0.0, -uAudioTime * 0.12));
  float fine = fbm(q * (2.2 + detail * 1.8) + vec2(base * 1.4, uAudioTime * 0.06));
  float d = mix(base, fine, 0.42) - (0.68 - cover * 0.44);
  float heightProfile = smoothstep(1.6, 0.2, abs(p.y + 0.65));
  return clamp(d * heightProfile * 2.4, 0.0, 1.0);
}

void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.2 + uParams1.x * 1.1;
  float cover = uParams1.w;
  float detail = uParams1.z;
  float rays = uParams1.y;
  float altitude = 0.45 + uParams2.x * 1.4;
  float tilt = (uParams2.y - 0.5) * 0.65;
  int mode = int(uParams2.w + 0.5);

  // Ambient smooth energy response (no harsh flashing)
  float energy = uAudio2.y * uReact * 0.45;
  float bass = uAudio1.z * uReact * 0.35;
  float t = uAudioTime * speed;

  vec3 skyTop, skyHorizon, sunCol, cloudLit, cloudShadow;
  if (mode == 0) {
    // Golden Hour
    skyTop = vec3(0.14, 0.17, 0.36);
    skyHorizon = vec3(0.95, 0.52, 0.32);
    sunCol = vec3(1.0, 0.88, 0.62);
    cloudLit = vec3(1.0, 0.78, 0.58);
    cloudShadow = vec3(0.24, 0.18, 0.30);
  } else if (mode == 1) {
    // Dusk
    skyTop = vec3(0.05, 0.06, 0.18);
    skyHorizon = vec3(0.62, 0.24, 0.46);
    sunCol = vec3(0.98, 0.52, 0.66);
    cloudLit = vec3(0.86, 0.44, 0.62);
    cloudShadow = vec3(0.11, 0.09, 0.22);
  } else if (mode == 2) {
    // Moonlight
    skyTop = vec3(0.02, 0.05, 0.12);
    skyHorizon = vec3(0.18, 0.34, 0.52);
    sunCol = vec3(0.82, 0.93, 1.0);
    cloudLit = vec3(0.62, 0.78, 0.92);
    cloudShadow = vec3(0.05, 0.09, 0.18);
  } else {
    // Active Palette
    skyTop = uCol0;
    skyHorizon = uCol2;
    sunCol = uCol4;
    cloudLit = uCol3;
    cloudShadow = uCol1;
  }

  vec3 ro = vec3(sin(t * 0.12) * 1.4, altitude + bass * 0.25, t * 1.8);
  vec3 rd = normalize(vec3(p.x, p.y - 0.12 + tilt * 0.45, 1.35));
  vec3 sunDir = normalize(vec3(0.32, 0.22 + energy * 0.08, 0.92));

  // Sky gradient + sun halo
  float skyT = clamp(rd.y * 1.6 + 0.28, 0.0, 1.0);
  vec3 col = mix(skyHorizon, skyTop, pow(skyT, 0.75));
  float sunAmt = max(dot(rd, sunDir), 0.0);
  col += sunCol * (pow(sunAmt, 12.0) * (0.45 + rays * 0.65) + pow(sunAmt, 120.0) * 1.1);

  // Volumetric cloud march
  vec4 sum = vec4(0.0);
  float dist = 1.2;
  for (int i = 0; i < 36; i++) {
    vec3 pos = ro + rd * dist;
    if (pos.y < 1.2 && pos.y > -2.4) {
      float den = cloudDensity(pos, cover, detail);
      if (den > 0.01) {
        // Directional lighting sample toward sun
        float denSun = cloudDensity(pos + sunDir * 0.55, cover, detail);
        float lit = clamp((den - denSun) * 2.2 + 0.52, 0.0, 1.0);
        vec3 cCol = mix(cloudShadow, cloudLit, lit);
        cCol += sunCol * pow(sunAmt, 5.0) * (1.0 - den) * (0.35 + rays * 0.55 + energy * 0.4);
        // Atmospheric distance fog
        float fog = 1.0 - exp(-dist * 0.085);
        cCol = mix(cCol, skyHorizon, fog * 0.75);

        float alpha = den * 0.34;
        sum.rgb += (1.0 - sum.a) * cCol * alpha;
        sum.a += (1.0 - sum.a) * alpha;
        if (sum.a > 0.96) break;
      }
    }
    dist += 0.42 + dist * 0.05;
  }

  col = mix(col, sum.rgb / max(sum.a, 0.001), sum.a);
  fragColor = vec4(col, 1.0);
}
`;

export const BLACK_HOLE_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float spin = 0.3 + uParams1.x * 1.8;
  float discSize = 2.6 + uParams1.y * 2.6;
  float detail = 1.5 + uParams1.z * 3.5;
  float camDist = 8.2 - uParams2.x * 3.8;
  float tilt = (uParams2.y - 0.5) * 1.15;
  float doppler = 0.4 + uParams2.z * 1.2;
  int mode = int(uParams2.w + 0.5);

  float energy = uAudio2.y * uReact;
  float bass = uAudio1.z * uReact;
  float kick = uAudio1.y * uReact;
  float t = uAudioTime * spin;

  // Camera orbit around singularity
  vec3 ro = vec3(sin(t * 0.14) * camDist, sin(tilt) * camDist * 0.55 + 0.6, cos(t * 0.14) * camDist);
  vec3 cw = normalize(-ro);
  vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
  vec3 cv = cross(cu, cw);
  vec3 rd = normalize(p.x * cu + p.y * cv + 1.55 * cw);

  vec3 cHot, cMid, cCool;
  if (mode == 0) {
    cHot = vec3(1.0, 0.92, 0.72);
    cMid = vec3(0.98, 0.42, 0.12);
    cCool = vec3(0.32, 0.08, 0.05);
  } else if (mode == 1) {
    cHot = vec3(0.92, 0.98, 1.0);
    cMid = vec3(0.24, 0.62, 1.0);
    cCool = vec3(0.06, 0.12, 0.38);
  } else if (mode == 2) {
    cHot = vec3(1.0, 0.88, 0.96);
    cMid = vec3(0.92, 0.28, 0.62);
    cCool = vec3(0.24, 0.05, 0.22);
  } else {
    cHot = uCol4;
    cMid = uCol3;
    cCool = uCol1;
  }

  vec3 pos = ro;
  vec3 vel = rd;
  vec3 glow = vec3(0.0);
  float rs = 1.05 + bass * 0.08;
  bool absorbed = false;

  for (int i = 0; i < 72; i++) {
    float r = length(pos);
    if (r < rs) {
      absorbed = true;
      break;
    }
    if (r > 18.0) break;

    // Gravitational deflection toward origin (curved spacetime geodesic)
    vec3 acc = -1.65 * pos / pow(max(r, 0.15), 3.0);
    float stepSize = clamp(r * 0.12, 0.07, 0.45);
    vec3 prevPos = pos;
    vel = normalize(vel + acc * stepSize);
    pos += vel * stepSize;

    // Photon sphere glow ring
    float photon = exp(-abs(r - rs * 1.48) * 6.5) * 0.055;
    glow += cHot * photon * (0.7 + kick * 0.5);

    // Accretion disc crossing near equatorial plane (y = 0)
    if (prevPos.y * pos.y <= 0.0 || abs(pos.y) < 0.16) {
      float rad = length(pos.xz);
      if (rad > rs * 1.35 && rad < discSize) {
        float ang = atan(pos.z, pos.x);
        float spiralU = ang * 2.0 + rad * detail - t * (2.6 / max(rad * 0.5, 0.5));
        float streaks = fbm(vec2(rad * 2.8, spiralU * 0.55));
        float radialFade = smoothstep(rs * 1.35, rs * 2.0, rad) * smoothstep(discSize, rs * 1.8, rad);
        float planeFade = exp(-abs(pos.y) * 9.0);
        // Relativistic Doppler beaming (brighter on approaching left side)
        float beam = 1.0 + doppler * 0.55 * dot(normalize(vec3(-pos.z, 0.0, pos.x)), -rd);
        float intensity = radialFade * planeFade * (0.35 + streaks * 1.25) * max(beam, 0.25);

        vec3 dCol = mix(cCool, cMid, clamp(streaks * 1.2, 0.0, 1.0));
        dCol = mix(dCol, cHot, pow(clamp(radialFade * streaks, 0.0, 1.0), 1.6));
        glow += dCol * intensity * (0.32 + energy * 0.28);
      }
    }
  }

  vec3 col = vec3(0.0);
  if (!absorbed) {
    // Lensed background starfield along deflected ray direction
    vec2 starUv = vec2(atan(vel.z, vel.x) * 14.0, asin(clamp(vel.y, -1.0, 1.0)) * 28.0);
    vec2 cell = floor(starUv);
    vec2 f = fract(starUv) - 0.5;
    float rnd = hash21(cell);
    if (rnd > 0.93) {
      float star = exp(-length(f) * 18.0) * (rnd - 0.93) * 16.0;
      col += mix(uCol3, vec3(1.0), 0.7) * star;
    }
    col += uCol0 * 0.6;
  }

  col += glow;
  // Soft filmic tone-map for hot accretion glow
  col = col / (1.0 + col * 0.45);
  fragColor = vec4(col, 1.0);
}
`;

export const SPACETIME_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.35 + uParams1.x * 2.2;
  float rayCount = floor(14.0 + uParams1.w * 42.0);
  float width = 0.04 + uParams1.y * 0.22;
  float detail = 0.5 + uParams1.z * 2.5;
  float zoom = 1.5 - uParams2.x * 0.9;
  float contrast = 0.7 + uParams2.z * 1.2;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed * (mode == 1 ? -1.0 : 1.0);

  vec2 uv = p * zoom;
  vec3 col = uCol0;

  if (mode == 2) {
    // Concert Laser Fan rig sweeping from top projectors
    for (int i = 0; i < 12; i++) {
      float fi = float(i) / 11.0;
      vec2 origin = vec2((fi - 0.5) * 2.4, 1.15);
      vec2 d = uv - origin;
      float sweep = sin(t * (0.9 + fi * 0.4) + fi * 4.2 + bass * 0.6) * 0.9;
      float ang = atan(d.x, -d.y) - sweep * 0.55;
      float beam = exp(-abs(ang) / (width * 0.32 + kick * 0.04));
      float haze = 0.6 + 0.4 * fbm(uv * (2.5 * detail) + vec2(0.0, t * 0.5));
      float falloff = exp(-length(d) * 0.45);
      vec3 bCol = samplePalette(clamp(0.35 + fi * 0.55, 0.0, 1.0));
      col += bCol * beam * haze * falloff * (0.38 + kick * 0.45 + highs * 0.35);
    }
  } else {
    // Radial Hyperspace / Tunnel converging rays
    float r = length(uv);
    float a = atan(uv.y, uv.x);
    float twist = mode == 3 ? r * 1.4 - t * 0.4 : 0.0;
    float sectorId = floor((a + twist + PI) / TAU * rayCount);
    float sectorF = fract((a + twist + PI) / TAU * rayCount) - 0.5;
    float rnd = hash21(vec2(sectorId, 3.7));

    float zFlow = fract(1.0 / max(r, 0.04) * 0.28 - t * (0.45 + rnd * 0.65) + rnd);
    float streak = smoothstep(0.0, 0.15, zFlow) * smoothstep(1.0, 0.25, zFlow);
    float beam = exp(-abs(sectorF) / (width * (0.5 + kick * 0.7)));
    float depthFade = smoothstep(0.04, 0.35, r);

    float wave = 0.5 + 0.5 * sin(r * 10.0 * detail - t * 4.0 + rnd * TAU);
    float intensity = pow(clamp(beam * streak * (0.55 + wave * 0.55), 0.0, 1.5), contrast) * depthFade;

    col = mix(uCol0, uCol1, smoothstep(1.4, 0.0, r) * 0.6);
    col += samplePalette(clamp(rnd * 0.7 + intensity * 0.45, 0.0, 1.0)) * intensity * (1.1 + bass * 0.7);
    col += uCol4 * pow(beam * streak, 3.0) * depthFade * (0.5 + highs * 0.9);
    // Core warp flash
    col += uCol3 * exp(-r * (5.5 - kick * 2.0)) * (0.7 + mids * 0.8 + kick * 0.9);
  }

  fragColor = vec4(col, 1.0);
}
`;

export const PRISM_IMAGE_FRAG = `${COMMON_GLSL}
vec3 sampleSource(vec2 uv) {
  if (uHasImage > 0.5) {
    return coverImageSample(uv);
  }
  // Built-in fallback artwork when no image is attached yet
  vec2 p = aspectUv(uv);
  float r = length(p);
  float a = atan(p.y, p.x);
  float ring = smoothstep(0.04, 0.0, abs(r - 0.48)) + smoothstep(0.03, 0.0, abs(r - 0.28));
  float rays = 0.5 + 0.5 * cos(a * 6.0 + r * 5.0);
  vec3 base = samplePalette(clamp(0.15 + rays * 0.55 * exp(-r * 0.7), 0.0, 1.0));
  return base + uCol4 * ring * 0.9;
}

void main() {
  vec2 uv = vUv;
  float speed = 0.25 + uParams1.x * 1.4;
  float distort = uParams1.y;
  float detail = 0.5 + uParams1.z * 2.5;
  float zoom = 1.45 - uParams2.x * 0.9;
  float paletteMix = uParams2.z;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec2 centered = (uv - 0.5) * zoom;
  vec3 col = vec3(0.0);

  if (mode == 0) {
    // Breathe: elastic zoom + chromatic shockwave on kick
    float scale = max(0.25, 1.0 - (bass * 0.14 + kick * 0.18) * (0.4 + distort));
    vec2 q = centered * scale + 0.5;
    float ca = (0.004 + kick * 0.025) * distort;
    col.r = sampleSource(q + vec2(ca, 0.0)).r;
    col.g = sampleSource(q).g;
    col.b = sampleSource(q - vec2(ca, 0.0)).b;
  } else if (mode == 1) {
    // Droste Infinite recursive tunnel
    vec2 p = centered * 2.0;
    float r = max(length(p), 0.001);
    float a = atan(p.y, p.x) + t * 0.25 * distort;
    float logR = log(r) - t * 0.65 - bass * 0.35;
    float wrapped = exp(fract(logR * (0.5 + detail * 0.45)) * 1.4 - 0.7);
    vec2 q = vec2(cos(a), sin(a)) * wrapped * 0.5 + 0.5;
    col = sampleSource(fract(q));
  } else if (mode == 2) {
    // Kaleido Prism
    float segs = floor(4.0 + distort * 10.0);
    float a = atan(centered.y, centered.x) + t * 0.35;
    float r = length(centered) * (1.0 - kick * 0.16);
    float sec = TAU / segs;
    a = abs(mod(a, sec) - sec * 0.5);
    vec2 q = vec2(cos(a), sin(a)) * r + 0.5;
    col = sampleSource(fract(q));
  } else if (mode == 3) {
    // Liquid Melt
    vec2 warp = vec2(
      fbm(centered * (2.5 * detail) + vec2(t * 0.4, 0.0)) - 0.5,
      fbm(centered * (2.5 * detail) + vec2(3.7, -t * 0.45)) - 0.5
    );
    vec2 q = centered + warp * (0.28 * distort + bass * 0.18) + 0.5;
    col = sampleSource(clamp(q, 0.0, 1.0));
  } else if (mode == 4) {
    // Pixel Sort streaks
    vec2 q = centered + 0.5;
    vec3 raw = sampleSource(q);
    float lum = dot(raw, vec3(0.299, 0.587, 0.114));
    float threshold = 0.25 + (1.0 - distort) * 0.5;
    if (lum > threshold) {
      float streak = (lum - threshold) * (0.35 + kick * 0.45 + highs * 0.25);
      q.y = fract(q.y - streak * sin(q.x * 12.0 * detail + t));
      col = sampleSource(q);
    } else {
      col = raw;
    }
  } else if (mode == 5) {
    // Scanline VHS
    vec2 q = centered + 0.5;
    float band = sin(q.y * 18.0 + t * 6.0);
    float jitter = (hash21(vec2(floor(q.y * 80.0), floor(t * 24.0))) - 0.5) * (0.04 * distort + kick * 0.06);
    q.x += jitter * step(0.65, abs(band));
    float split = 0.008 * distort + highs * 0.015;
    col.r = sampleSource(q + vec2(split, 0.0)).r;
    col.g = sampleSource(q).g;
    col.b = sampleSource(q - vec2(split, 0.0)).b;
    float scan = 0.84 + 0.16 * sin(vUv.y * uRes.y * 0.8);
    col *= scan;
  } else if (mode == 6) {
    // Terrain 3D luminance displacement
    vec2 q = centered + 0.5;
    float eps = 0.006;
    float lC = dot(sampleSource(q), vec3(0.3, 0.59, 0.11));
    float lR = dot(sampleSource(q + vec2(eps, 0.0)), vec3(0.3, 0.59, 0.11));
    float lU = dot(sampleSource(q + vec2(0.0, eps)), vec3(0.3, 0.59, 0.11));
    vec3 n = normalize(vec3((lC - lR) * (8.0 + distort * 18.0), (lC - lU) * (8.0 + distort * 18.0), 1.0));
    vec3 lDir = normalize(vec3(cos(t), sin(t * 0.7), 0.75));
    float diff = max(dot(n, lDir), 0.0);
    float spec = pow(max(dot(reflect(-lDir, n), vec3(0.0, 0.0, 1.0)), 0.0), 20.0);
    col = sampleSource(q + n.xy * (0.04 * distort + kick * 0.05)) * (0.45 + diff * 0.85) + uCol4 * spec * (0.4 + highs * 0.8);
  } else {
    // Halftone Pop
    vec2 q = centered + 0.5;
    float cells = 28.0 + detail * 42.0;
    vec2 cellUv = floor(q * cells) / cells;
    vec2 f = fract(q * cells) - 0.5;
    vec3 c = sampleSource(cellUv);
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    float rad = lum * (0.58 + kick * 0.22 + mids * 0.12);
    float dotMask = smoothstep(rad + 0.06, rad - 0.06, length(f));
    col = mix(uCol0, c * 1.25, dotMask);
  }

  // Optional palette tint blend
  float lumOut = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 palCol = samplePalette(clamp(lumOut * 1.15, 0.0, 1.0));
  col = mix(col, palCol, paletteMix * 0.85);

  fragColor = vec4(col, 1.0);
}
`;
