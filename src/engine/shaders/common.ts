export const FULLSCREEN_VERT = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID & 1) * 4 - 1, (gl_VertexID & 2) * 2 - 1);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const COMMON_GLSL = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uAudioTime;
uniform vec4 uAudio1; // x: sub, y: kick, z: bass, w: mids
uniform vec4 uAudio2; // x: highs, y: energy, z: flux, w: centroid
uniform float uReact; // 0..2
uniform vec4 uParams1; // x: speed, y: shape, z: complexity, w: density (all 0..1)
uniform vec4 uParams2; // x: fill, y: tilt, z: contrast, w: mode (int as float)
uniform vec3 uCol0; // background
uniform vec3 uCol1; // shadow
uniform vec3 uCol2; // mid
uniform vec3 uCol3; // accent
uniform vec3 uCol4; // glow
uniform vec2 uMouse; // normalized 0..1
uniform float uMouseDown;
uniform sampler2D uImage;
uniform float uHasImage;
uniform vec2 uImageAspect; // width, height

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

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = m * p * 2.02 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    vec3 fl = floor(p);
    vec3 fr = fract(p);
    fr = fr * fr * (3.0 - 2.0 * fr);
    float n0 = hash21(fl.xy + fl.z * 37.0);
    float n1 = hash21(fl.xy + vec2(1.0, 0.0) + fl.z * 37.0);
    float n2 = hash21(fl.xy + vec2(0.0, 1.0) + fl.z * 37.0);
    float n3 = hash21(fl.xy + vec2(1.0, 1.0) + fl.z * 37.0);
    float n4 = hash21(fl.xy + (fl.z + 1.0) * 37.0);
    float n5 = hash21(fl.xy + vec2(1.0, 0.0) + (fl.z + 1.0) * 37.0);
    float n6 = hash21(fl.xy + vec2(0.0, 1.0) + (fl.z + 1.0) * 37.0);
    float n7 = hash21(fl.xy + vec2(1.0, 1.0) + (fl.z + 1.0) * 37.0);
    float nx0 = mix(mix(n0, n1, fr.x), mix(n2, n3, fr.x), fr.y);
    float nx1 = mix(mix(n4, n5, fr.x), mix(n6, n7, fr.x), fr.y);
    v += a * mix(nx0, nx1, fr.z);
    p = p * 2.03 + vec3(13.7, 29.1, 7.3);
    a *= 0.5;
  }
  return v;
}

vec3 samplePalette(float t) {
  t = clamp(t, 0.0, 1.0);
  if (t < 0.25) return mix(uCol0, uCol1, t * 4.0);
  if (t < 0.5) return mix(uCol1, uCol2, (t - 0.25) * 4.0);
  if (t < 0.75) return mix(uCol2, uCol3, (t - 0.5) * 4.0);
  return mix(uCol3, uCol4, (t - 0.75) * 4.0);
}

vec2 aspectUv(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= uRes.x / max(uRes.y, 1.0);
  return p;
}

vec3 coverImageSample(vec2 uv) {
  float screenA = uRes.x / max(uRes.y, 1.0);
  float imgA = uImageAspect.x / max(uImageAspect.y, 1.0);
  vec2 centered = uv - 0.5;
  if (screenA > imgA) {
    centered.y *= imgA / screenA;
  } else {
    centered.x *= screenA / imgA;
  }
  return texture(uImage, centered + 0.5).rgb;
}
`;
