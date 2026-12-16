// Pass 2: Feedback Trails & Chaos Turbulence
export const TRAILS_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uPrevTrail;
uniform float uTrails; // 0..1
uniform float uChaos; // 0..1
uniform float uTime;
uniform float uKick;
uniform float uBass;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 fresh = texture(uSceneTex, vUv).rgb;
  if (uTrails <= 0.005 && uChaos <= 0.005) {
    fragColor = vec4(fresh, 1.0);
    return;
  }

  vec2 centered = vUv - 0.5;
  // Gentle outward drift in feedback buffer so trails bloom into motion comets
  float zoomDrift = 1.0 - (0.004 + uKick * 0.012) * uTrails;
  vec2 fbUv = centered * zoomDrift + 0.5;

  if (uChaos > 0.005) {
    float ang = (vnoise(vUv * 5.0 + vec2(uTime * 0.45, -uTime * 0.35)) - 0.5) * 6.28318;
    float amt = uChaos * (0.012 + uBass * 0.018);
    fbUv += vec2(cos(ang), sin(ang)) * amt;
  }

  vec3 prev = texture(uPrevTrail, clamp(fbUv, 0.001, 0.999)).rgb;
  float persist = pow(uTrails, 0.65) * 0.93;
  // Energy-preserving feedback mix so highlights leave glowing tails without whiteout
  vec3 blended = max(fresh, prev * persist);
  vec3 smoothMix = mix(fresh, prev, persist * 0.88);
  vec3 outCol = mix(smoothMix, blended, 0.55);

  fragColor = vec4(outCol, 1.0);
}
`;

// Pass 3: Frame Shapers, 7 Lens Styles, Spin, Hue Drift, Heat, Brightness, Vignette, Image Overlay & Aspect Framing
export const POST_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uInputTex;
uniform sampler2D uImage;
uniform float uHasImage;
uniform vec2 uImageAspect;
uniform vec2 uRes;
uniform float uTime;

// FX Uniforms
uniform float uSymmetry; // 0..12
uniform float uTiles; // 1..6
uniform float uTwist; // -1..1
uniform float uSlice; // 0..1
uniform int uLensStyle; // 0:none, 1:glassRibs, 2:anamorphic, 3:melt, 4:glitch, 5:pixels, 6:flyEye, 7:chromatic
uniform float uLensAmount; // 0..1
uniform float uSpin; // -1..1
uniform float uHueDrift; // 0..1
uniform float uHeat; // 0..1
uniform float uBrightness; // 0.5..2.2
uniform float uVignette; // 0..1
uniform float uKick;
uniform float uHighs;

// Overlay uniforms
uniform float uOverlayEnabled;
uniform float uOverlayClean;
uniform float uOverlayOpacity;
uniform float uOverlaySize;
uniform float uOverlayPulse;
uniform float uOverlaySpin;
uniform int uOverlayBlend; // 0:screen, 1:over, 2:overlay, 3:difference

// Aspect mask: 0=full, 1=16:9, 2=9:16, 3=1:1
uniform int uAspectMode;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

vec3 hueShift(vec3 col, float shift) {
  const vec3 k = vec3(0.57735);
  float c = cos(shift);
  return col * c + cross(k, col) * sin(shift) + k * dot(k, col) * (1.0 - c);
}

vec4 sampleOverlay(vec2 uv) {
  if (uHasImage < 0.5 || uOverlayEnabled < 0.5) return vec4(0.0);
  float screenA = uRes.x / max(uRes.y, 1.0);
  float imgA = uImageAspect.x / max(uImageAspect.y, 1.0);
  vec2 p = uv - 0.5;
  p.x *= screenA;
  p = rot2(uTime * uOverlaySpin * 1.4) * p;
  float scale = max(0.08, uOverlaySize * (1.0 + uKick * uOverlayPulse * 0.45));
  p /= scale;
  p.x /= max(imgA, 0.01);
  vec2 iUv = p + 0.5;
  if (iUv.x < 0.0 || iUv.x > 1.0 || iUv.y < 0.0 || iUv.y > 1.0) return vec4(0.0);
  vec4 tex = texture(uImage, iUv);
  // Soft edge feather
  vec2 edge = smoothstep(0.0, 0.015, iUv) * smoothstep(1.0, 0.985, iUv);
  tex.a *= edge.x * edge.y * uOverlayOpacity;
  return tex;
}

vec3 compositeOverlay(vec3 base, vec4 ov) {
  if (ov.a <= 0.001) return base;
  vec3 blended;
  if (uOverlayBlend == 0) {
    // Screen
    blended = 1.0 - (1.0 - base) * (1.0 - ov.rgb);
  } else if (uOverlayBlend == 1) {
    // Over
    blended = ov.rgb;
  } else if (uOverlayBlend == 2) {
    // Overlay
    blended = mix(2.0 * base * ov.rgb, 1.0 - 2.0 * (1.0 - base) * (1.0 - ov.rgb), step(0.5, base));
  } else {
    // Difference
    blended = abs(base - ov.rgb);
  }
  return mix(base, blended, ov.a);
}

vec2 warpFrameUv(vec2 uv) {
  vec2 p = uv - 0.5;
  float aspect = uRes.x / max(uRes.y, 1.0);
  p.x *= aspect;

  if (abs(uSpin) > 0.005) {
    p = rot2(uTime * uSpin * 1.2) * p;
  }

  if (abs(uTwist) > 0.005) {
    float r = length(p);
    p = rot2(r * uTwist * 3.5) * p;
  }

  if (uSymmetry >= 0.5) {
    if (uSymmetry < 1.5) {
      p.x = abs(p.x);
    } else if (uSymmetry < 2.5) {
      p = abs(p);
    } else {
      float segs = floor(uSymmetry + 0.5);
      float a = atan(p.y, p.x);
      float r = length(p);
      float sec = TAU / segs;
      a = abs(mod(a, sec) - sec * 0.5);
      p = vec2(cos(a), sin(a)) * r;
    }
  }

  p.x /= aspect;
  vec2 q = p + 0.5;

  if (uTiles > 1.01) {
    q = q * uTiles;
    vec2 cell = floor(q);
    q = fract(q);
    if (mod(cell.x, 2.0) > 0.5) q.x = 1.0 - q.x;
    if (mod(cell.y, 2.0) > 0.5) q.y = 1.0 - q.y;
  }

  if (uSlice > 0.005) {
    float slices = 6.0 + floor(uSlice * 16.0);
    float row = floor(q.y * slices);
    float shift = sin(row * 2.1 + uTime * 2.5) * uSlice * (0.12 + uKick * 0.08);
    q.x = fract(q.x + shift);
  }

  return q;
}

vec3 sampleWithFx(vec2 uv, out vec2 warpedUv) {
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 q = warpFrameUv(uv);
  warpedUv = q;

  // Lens styles
  vec3 col;
  float la = uLensAmount;
  if (uLensStyle == 1 && la > 0.005) {
    // Glass Ribs
    float ribs = 18.0 + la * 24.0;
    q.x += sin(q.x * ribs * PI) * 0.024 * la;
    col = texture(uInputTex, clamp(q, 0.001, 0.999)).rgb;
  } else if (uLensStyle == 2 && la > 0.005) {
    // Anamorphic cinema squeeze + horizontal streak flare
    vec2 aq = q;
    aq.y = (aq.y - 0.5) * (1.0 + la * 0.25) + 0.5;
    col = texture(uInputTex, clamp(aq, 0.001, 0.999)).rgb;
    vec3 streak = vec3(0.0);
    for (int i = -3; i <= 3; i++) {
      streak += texture(uInputTex, clamp(aq + vec2(float(i) * 0.018 * la, 0.0), 0.001, 0.999)).rgb;
    }
    streak /= 7.0;
    col += max(streak - 0.55, 0.0) * (1.4 * la + uKick * 0.5) * vec3(0.7, 0.9, 1.2);
  } else if (uLensStyle == 3 && la > 0.005) {
    // Melt (liquid vertical drip)
    float drip = sin(q.x * 16.0 + uTime * 1.4) * cos(q.x * 9.0 - uTime * 0.8);
    q.y = fract(q.y + drip * 0.14 * la);
    col = texture(uInputTex, clamp(q, 0.001, 0.999)).rgb;
  } else if (uLensStyle == 4 && la > 0.005) {
    // Glitch
    float row = floor(q.y * 28.0);
    float rnd = hash21(vec2(row, floor(uTime * 16.0)));
    if (rnd > 1.0 - la * 0.55) {
      q.x = fract(q.x + (rnd - 0.5) * 0.25 * la);
    }
    float ca = (0.01 + uKick * 0.02) * la;
    col.r = texture(uInputTex, clamp(q + vec2(ca, 0.0), 0.001, 0.999)).r;
    col.g = texture(uInputTex, clamp(q, 0.001, 0.999)).g;
    col.b = texture(uInputTex, clamp(q - vec2(ca, 0.0), 0.001, 0.999)).b;
  } else if (uLensStyle == 5 && la > 0.005) {
    // Pixels mosaic
    float res = mix(240.0, 24.0, la);
    vec2 grid = vec2(res * aspect, res);
    q = (floor(q * grid) + 0.5) / grid;
    col = texture(uInputTex, clamp(q, 0.001, 0.999)).rgb;
  } else if (uLensStyle == 6 && la > 0.005) {
    // Fly Eye bead lattice
    float cells = mix(4.0, 18.0, la);
    vec2 g = q * vec2(cells * aspect, cells);
    vec2 f = fract(g) - 0.5;
    vec2 beadUv = (floor(g) + 0.5) / vec2(cells * aspect, cells) + f * (0.55 / cells);
    float mask = smoothstep(0.52, 0.36, length(f));
    col = texture(uInputTex, clamp(beadUv, 0.001, 0.999)).rgb * (0.25 + 0.75 * mask);
  } else if (uLensStyle == 7 && la > 0.005) {
    // Chromatic prism aberration
    vec2 dir = (q - 0.5) * (0.045 * la + uHighs * 0.015 * la);
    col.r = texture(uInputTex, clamp(q + dir, 0.001, 0.999)).r;
    col.g = texture(uInputTex, clamp(q, 0.001, 0.999)).g;
    col.b = texture(uInputTex, clamp(q - dir, 0.001, 0.999)).b;
  } else {
    col = texture(uInputTex, clamp(q, 0.001, 0.999)).rgb;
  }

  // Overlay inside FX chain when clean == false
  if (uOverlayEnabled > 0.5 && uOverlayClean < 0.5) {
    col = compositeOverlay(col, sampleOverlay(q));
  }

  return col;
}

void main() {
  // Compute aspect-ratio letterbox/pillarbox frame
  vec2 uv = vUv;
  if (uAspectMode > 0) {
    float screenA = uRes.x / max(uRes.y, 1.0);
    float targetA = uAspectMode == 1 ? (16.0 / 9.0) : (uAspectMode == 2 ? (9.0 / 16.0) : 1.0);
    vec2 p = vUv - 0.5;
    if (screenA > targetA) {
      float halfW = 0.5 * (targetA / screenA);
      if (abs(p.x) > halfW) {
        fragColor = vec4(0.02, 0.025, 0.035, 1.0);
        return;
      }
      uv.x = (p.x / (halfW * 2.0)) + 0.5;
    } else {
      float halfH = 0.5 * (screenA / targetA);
      if (abs(p.y) > halfH) {
        fragColor = vec4(0.02, 0.025, 0.035, 1.0);
        return;
      }
      uv.y = (p.y / (halfH * 2.0)) + 0.5;
    }
  }

  vec2 warpedUv;
  vec3 col = sampleWithFx(uv, warpedUv);

  // Heat: bloom halo + kick flash sampled around warped UV
  if (uHeat > 0.005) {
    vec2 off = 3.5 / max(uRes, vec2(1.0));
    vec3 blur = (
      texture(uInputTex, clamp(warpedUv + vec2(off.x, off.y), 0.001, 0.999)).rgb +
      texture(uInputTex, clamp(warpedUv + vec2(-off.x, off.y), 0.001, 0.999)).rgb +
      texture(uInputTex, clamp(warpedUv + vec2(off.x, -off.y), 0.001, 0.999)).rgb +
      texture(uInputTex, clamp(warpedUv + vec2(-off.x, -off.y), 0.001, 0.999)).rgb
    ) * 0.25;
    vec3 hot = max(blur - 0.35, 0.0) * (1.2 + uKick * 1.4);
    col += hot * uHeat;
    col *= 1.0 + uKick * uHeat * 0.42;
  }

  // Hue Drift
  if (uHueDrift > 0.005) {
    col = hueShift(col, uTime * uHueDrift * 0.65);
  }

  // Brightness / Exposure
  col *= uBrightness;

  // Clean image overlay (bypasses all FX, heat, and hue drift)
  if (uOverlayEnabled > 0.5 && uOverlayClean > 0.5) {
    col = compositeOverlay(col, sampleOverlay(uv));
  }

  // Vignette
  if (uVignette > 0.005) {
    float d = length((uv - 0.5) * vec2(1.15, 1.0));
    float vig = smoothstep(0.95, 0.25, d * (0.7 + uVignette * 0.75));
    col *= mix(1.0, vig, uVignette);
  }

  // Subtle soft-clip shoulder to avoid harsh clipping
  col = max(col, 0.0);
  col = col / (1.0 + max(col - 0.9, 0.0) * 0.45);

  fragColor = vec4(col, 1.0);
}
`;
