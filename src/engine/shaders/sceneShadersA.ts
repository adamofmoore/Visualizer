import { COMMON_GLSL } from './common';

export const FUME_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.25 + uParams1.x * 1.4;
  float smoke = 0.4 + uParams1.w * 1.4;
  float orbSize = 0.35 + uParams2.x * 0.7;
  float turb = 1.2 + uParams1.z * 3.0;
  float plumes = 0.4 + uParams1.y * 1.4;
  float contrast = 0.7 + uParams2.z * 1.2;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec2 q = p;
  if (mode == 1) {
    // Plumes rising
    q.y -= t * 0.35;
  } else if (mode == 2) {
    // Rings rotation
    q = rot2(t * 0.22 + bass * 0.35) * q;
  }

  vec2 warp = vec2(
    fbm(q * turb + vec2(t * 0.28, -t * 0.22)),
    fbm(q * turb + vec2(-t * 0.24, t * 0.31) + 4.3)
  );
  vec2 warp2 = vec2(
    fbm(q * (turb * 1.4) + warp * (1.8 * plumes) + vec2(t * 0.18, mids * 0.6)),
    fbm(q * (turb * 1.4) + warp * (1.8 * plumes) + vec2(-t * 0.16, highs * 0.6) + 9.1)
  );
  float f = fbm(q * turb + warp2 * (2.2 * plumes) + vec2(0.0, -t * 0.15));

  float r = length(p + (warp2 - 0.5) * (0.42 + kick * 0.22));
  float mask = 0.0;
  float core = 0.0;

  if (mode == 0) {
    // Luminous Fume Orb
    float rad = orbSize * (0.85 + bass * 0.28 + kick * 0.16);
    float dShell = (r - rad * 0.62) / (0.28 + smoke * 0.18);
    float shell = exp(-(dShell * dShell));
    float inner = smoothstep(rad * 1.35, 0.0, r);
    mask = (inner * 0.65 + shell * 0.85) * (0.45 + f * smoke);
    core = exp(-r * (3.6 - kick * 0.9)) * (0.7 + kick * 0.9);
  } else if (mode == 1) {
    // Rising volumetric plumes
    float column = exp(-abs(p.x + (warp.x - 0.5) * 0.9) * (1.6 / max(orbSize, 0.2)));
    float heightFade = smoothstep(-1.3, 0.2, p.y) * smoothstep(1.3, -0.4, p.y);
    mask = f * smoke * (0.45 + column * 0.95) * (0.55 + heightFade * 0.65);
    core = pow(max(0.0, f * column), 3.0) * (0.8 + kick * 0.9);
  } else {
    // Orbiting luminous plasma rings
    float ring1 = exp(-abs(r - orbSize * (0.65 + kick * 0.16)) * (7.5 - smoke * 2.5));
    float ring2 = exp(-abs(r - orbSize * (1.05 + mids * 0.15)) * (6.0 - smoke * 1.8));
    float angle = atan(p.y, p.x);
    float ribbon = 0.55 + 0.45 * sin(angle * 3.0 + t * 1.4 + warp.x * 5.0);
    mask = (ring1 + ring2 * 0.7) * ribbon * (0.55 + f * smoke) + f * 0.22 * smoothstep(1.5, 0.1, r);
    core = ring1 * ribbon * (0.8 + kick * 1.1);
  }

  float val = clamp(pow(max(0.0, mask), contrast) + core * 0.55, 0.0, 1.0);
  vec3 col = samplePalette(val);
  // Specular wispy edge lighting
  float edge = clamp(abs(f - warp2.x) * 2.6, 0.0, 1.0);
  col += uCol4 * edge * core * (0.65 + highs * 0.8);
  col = mix(uCol0, col, smoothstep(0.02, 0.18, val + 0.08));

  fragColor = vec4(col, 1.0);
}
`;

export const INK_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.18 + uParams1.x * 1.1;
  float comp = 1.4 + uParams1.z * 3.4;
  float warpAmt = 0.8 + uParams1.y * 2.6;
  float zoom = 1.65 - uParams2.x * 1.15;
  float contrast = 0.65 + uParams2.z * 1.4;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec2 uv = p * zoom;
  if (mode == 2) {
    uv = rot2(length(uv) * (0.4 + bass * 0.3) - t * 0.35) * uv;
  }

  vec2 q = vec2(
    fbm(uv * comp + vec2(t * 0.22, t * 0.13)),
    fbm(uv * comp + vec2(-t * 0.19, t * 0.27) + vec2(5.2, 1.3))
  );
  vec2 r = vec2(
    fbm(uv * comp + warpAmt * q + vec2(1.7, 9.2) + 0.18 * t + vec2(kick * 0.25, -mids * 0.2)),
    fbm(uv * comp + warpAmt * q + vec2(8.3, 2.8) - 0.15 * t + vec2(-bass * 0.22, highs * 0.22))
  );
  float f = fbm(uv * comp + warpAmt * r);

  if (mode == 1) {
    // Silk contour bands
    f = 0.5 + 0.5 * sin(f * 14.0 + r.x * 4.0 + bass * 2.0);
    f = smoothstep(0.08, 0.92, f);
  }

  float tone = clamp(pow(clamp(f * 1.15, 0.0, 1.0), contrast), 0.0, 1.0);
  vec3 col = samplePalette(tone);

  // Subtle liquid specular ridge from gradient approximation
  float f2 = fbm((uv + vec2(0.025, 0.025)) * comp + warpAmt * r);
  float ridge = clamp((f2 - f) * 14.0, 0.0, 1.0);
  col += uCol4 * ridge * (0.28 + highs * 0.55 + kick * 0.35);
  col = mix(col, uCol3, clamp(length(r - 0.5) * 0.65, 0.0, 0.55) * (0.3 + mids * 0.4));

  fragColor = vec4(col, 1.0);
}
`;

export const MANDELBULB_FRAG = `${COMMON_GLSL}
float gTrap = 1e5;

float mapBulb(vec3 pos, float power, float foldBoost) {
  vec3 z = pos;
  float dr = 1.0;
  float r = 0.0;
  gTrap = 1e5;
  for (int i = 0; i < 7; i++) {
    r = length(z);
    if (r > 2.2) break;
    gTrap = min(gTrap, r);
    float theta = acos(clamp(z.z / max(r, 1e-5), -1.0, 1.0));
    float phi = atan(z.y, z.x);
    dr = pow(r, power - 1.0) * power * dr + 1.0;
    float zr = pow(r, power);
    theta = theta * power + foldBoost;
    phi = phi * power;
    z = zr * vec3(sin(theta) * cos(phi), sin(phi) * sin(theta), cos(theta));
    z += pos;
  }
  return 0.5 * log(max(r, 1e-5)) * r / max(dr, 1e-5);
}

vec3 calcNormalBulb(vec3 p, float power, float foldBoost) {
  vec2 e = vec2(0.0025, -0.0025);
  return normalize(
    e.xyy * mapBulb(p + e.xyy, power, foldBoost) +
    e.yyx * mapBulb(p + e.yyx, power, foldBoost) +
    e.yxy * mapBulb(p + e.yxy, power, foldBoost) +
    e.xxx * mapBulb(p + e.xxx, power, foldBoost)
  );
}

void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.15 + uParams1.x * 0.9;
  float power = 5.0 + uParams1.y * 6.0 + uAudio1.y * uReact * 1.1;
  float detail = 0.0028 - uParams1.z * 0.0018;
  float camDist = 3.1 - uParams2.x * 1.45 - uAudio1.z * uReact * 0.18;
  float tilt = (uParams2.y - 0.5) * 1.4;
  float relief = 0.6 + uParams2.z * 1.2;
  int mode = int(uParams2.w + 0.5);

  float t = uAudioTime * speed;
  float kick = uAudio1.y * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float foldBoost = sin(t * 0.5) * 0.18 + mids * 0.25;

  vec3 ro = vec3(sin(t * 0.45) * camDist, sin(tilt) * camDist * 0.65, cos(t * 0.45) * camDist);
  vec3 ta = vec3(0.0);
  vec3 cw = normalize(ta - ro);
  vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
  vec3 cv = cross(cu, cw);
  vec3 rd = normalize(p.x * cu + p.y * cv + 1.55 * cw);

  float dist = 0.0;
  float glow = 0.0;
  bool hit = false;
  int maxSteps = mode == 1 ? 56 : 64;

  for (int i = 0; i < 64; i++) {
    if (i >= maxSteps) break;
    vec3 pos = ro + rd * dist;
    float d = mapBulb(pos, power, foldBoost);
    if (mode == 1) d = abs(d) - 0.012;
    glow += 0.014 / (0.04 + abs(d) * 6.0);
    if (d < detail) {
      hit = true;
      break;
    }
    dist += d * 0.85;
    if (dist > 6.5) break;
  }

  vec3 col = mix(uCol0, uCol1, smoothstep(1.3, 0.0, length(p)) * 0.55);

  if (hit) {
    vec3 pos = ro + rd * dist;
    vec3 n = calcNormalBulb(pos, power, foldBoost);
    vec3 l1 = normalize(vec3(0.8, 0.9, 0.6));
    vec3 l2 = normalize(vec3(-0.7, -0.4, 0.5));
    float diff1 = max(dot(n, l1), 0.0);
    float diff2 = max(dot(n, l2), 0.0) * 0.5;
    float rim = pow(max(0.0, 1.0 - max(dot(n, -rd), 0.0)), 3.0);
    float spec = pow(max(dot(reflect(-l1, n), -rd), 0.0), 24.0);
    float trapNorm = clamp(1.0 - gTrap * 0.72, 0.0, 1.0);

    vec3 baseCol = samplePalette(clamp(trapNorm * 0.85 + diff1 * 0.25, 0.0, 1.0));
    if (mode == 2) {
      // Neon wireframe / contour accent
      float lines = smoothstep(0.7, 0.98, abs(sin(gTrap * 26.0 + t * 2.0)));
      col = baseCol * (0.2 + rim * 1.4) + uCol4 * lines * (0.8 + highs * 0.9);
    } else {
      col = baseCol * (0.22 + (diff1 + diff2) * relief);
      col += uCol3 * rim * (0.6 + kick * 0.8);
      col += uCol4 * spec * (0.55 + highs * 0.75);
    }
    col = mix(col, uCol0, smoothstep(2.5, 6.2, dist));
  }

  col += uCol3 * glow * (0.08 + kick * 0.14);
  fragColor = vec4(col, 1.0);
}
`;

export const MANDELBOX_FRAG = `${COMMON_GLSL}
float gBoxTrap = 1e5;

float mapBox(vec3 p, float scale, float foldLimit) {
  vec4 q = vec4(p, 1.0);
  vec4 c = q;
  gBoxTrap = 1e5;
  for (int i = 0; i < 8; i++) {
    q.xyz = clamp(q.xyz, -foldLimit, foldLimit) * 2.0 - q.xyz;
    float r2 = dot(q.xyz, q.xyz);
    gBoxTrap = min(gBoxTrap, r2);
    if (r2 < 0.25) {
      q *= 4.0;
    } else if (r2 < 1.0) {
      q /= r2;
    }
    q = q * scale + c;
  }
  return (length(q.xyz) - abs(scale - 1.0)) / max(abs(q.w), 1e-4);
}

vec3 calcNormalBox(vec3 p, float scale, float foldLimit) {
  vec2 e = vec2(0.003, -0.003);
  return normalize(
    e.xyy * mapBox(p + e.xyy, scale, foldLimit) +
    e.yyx * mapBox(p + e.yyx, scale, foldLimit) +
    e.yxy * mapBox(p + e.yxy, scale, foldLimit) +
    e.xxx * mapBox(p + e.xxx, scale, foldLimit)
  );
}

void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.15 + uParams1.x * 0.85;
  float foldLimit = 0.85 + uParams1.y * 0.45 + uAudio1.z * uReact * 0.08;
  float detail = 0.004 - uParams1.z * 0.0025;
  float zoom = 4.6 - uParams2.x * 2.6;
  float tilt = (uParams2.y - 0.5) * 1.2;
  float contrast = 0.7 + uParams2.z * 1.2;
  int mode = int(uParams2.w + 0.5);

  float t = uAudioTime * speed;
  float kick = uAudio1.y * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float scale = mode == 1 ? -2.25 : (mode == 2 ? -2.65 : -1.95 - sin(t * 0.3) * 0.12);

  vec3 ro = vec3(sin(t * 0.32) * zoom, sin(tilt) * 1.4 + cos(t * 0.25) * 0.5, cos(t * 0.32) * zoom);
  vec3 ta = vec3(sin(t * 0.2) * 0.3, 0.0, 0.0);
  vec3 cw = normalize(ta - ro);
  vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
  vec3 cv = cross(cu, cw);
  vec3 rd = normalize(p.x * cu + p.y * cv + 1.45 * cw);

  float dist = 0.0;
  float glow = 0.0;
  bool hit = false;

  for (int i = 0; i < 64; i++) {
    vec3 pos = ro + rd * dist;
    float d = mapBox(pos, scale, foldLimit);
    glow += 0.012 / (0.04 + abs(d) * 7.0);
    if (d < detail) {
      hit = true;
      break;
    }
    dist += d * 0.8;
    if (dist > 10.0) break;
  }

  vec3 col = uCol0;
  if (hit) {
    vec3 pos = ro + rd * dist;
    vec3 n = calcNormalBox(pos, scale, foldLimit);
    vec3 light = normalize(vec3(0.5, 0.85, 0.6));
    float diff = max(dot(n, light), 0.0);
    float rim = pow(max(0.0, 1.0 - max(dot(n, -rd), 0.0)), 2.5);
    float vein = smoothstep(0.35, 0.02, gBoxTrap);
    vec3 baseCol = samplePalette(clamp(diff * 0.65 + vein * 0.45, 0.0, 1.0));
    col = baseCol * (0.25 + diff * contrast);
    col += uCol3 * vein * (0.65 + kick * 1.1);
    col += uCol4 * rim * (0.45 + highs * 0.8 + mids * 0.3);
    col = mix(col, uCol0, smoothstep(3.0, 9.5, dist));
  }
  col += uCol2 * glow * (0.07 + kick * 0.12);
  fragColor = vec4(col, 1.0);
}
`;

export const MANDALA_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.18 + uParams1.x * 1.0;
  float petals = floor(4.0 + uParams1.y * 10.0);
  int iters = int(6.0 + uParams1.z * 8.0);
  float zoom = 2.0 - uParams2.x * 1.3;
  float contrast = 0.7 + uParams2.z * 1.3;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec2 uv = p * zoom;
  // Polar radial fold
  float ang = atan(uv.y, uv.x) + t * 0.25;
  float rad = length(uv);
  float sector = TAU / max(petals, 3.0);
  ang = mod(ang, sector) - sector * 0.5;
  ang = abs(ang);
  vec2 z = vec2(cos(ang), sin(ang)) * rad;

  vec2 c = vec2(
    0.58 + 0.16 * sin(t * 0.45 + bass * 0.4),
    0.52 + 0.14 * cos(t * 0.38 + mids * 0.4)
  );
  if (mode == 1) c += vec2(0.18, -0.1);
  if (mode == 2) z = rot2(rad * 0.6 - t * 0.3) * z;

  float trap1 = 1e5;
  float trap2 = 0.0;
  float acc = 0.0;

  for (int i = 0; i < 14; i++) {
    if (i >= iters) break;
    z = abs(z) / max(dot(z, z), 0.04) - c;
    z = rot2(0.35 + kick * 0.15 + float(i) * 0.08) * z;
    float d = length(z);
    trap1 = min(trap1, d);
    trap2 += exp(-d * 3.5);
    acc += 1.0 / (1.0 + d * d * 4.0);
  }

  float v1 = clamp(trap2 / float(iters) * 1.9, 0.0, 1.0);
  float v2 = clamp(exp(-trap1 * 4.5), 0.0, 1.0);
  float val = clamp(pow(v1 * 0.72 + v2 * 0.45 + acc * 0.06, contrast), 0.0, 1.0);

  vec3 col = samplePalette(val);
  col += uCol4 * v2 * (0.45 + highs * 0.85 + kick * 0.5);
  col *= 0.85 + 0.35 * smoothstep(2.2, 0.1, rad);

  fragColor = vec4(col, 1.0);
}
`;

export const TENDRIL_FRAG = `${COMMON_GLSL}
void main() {
  vec2 p = aspectUv(vUv);
  float speed = 0.2 + uParams1.x * 0.9;
  float morph = uParams1.y;
  int maxIter = int(28.0 + uParams1.z * 36.0);
  float zoom = 1.9 - uParams2.x * 1.15;
  float contrast = 0.65 + uParams2.z * 1.3;
  int mode = int(uParams2.w + 0.5);

  float kick = uAudio1.y * uReact;
  float bass = uAudio1.z * uReact;
  float mids = uAudio1.w * uReact;
  float highs = uAudio2.x * uReact;
  float t = uAudioTime * speed;

  vec2 z = rot2(t * 0.18) * (p * zoom);
  // Curated Julia constants for glossy filaments
  vec2 c;
  if (mode == 0) {
    // Ring
    c = vec2(-0.745, 0.186) + 0.06 * vec2(cos(t * 0.7), sin(t * 0.6));
  } else if (mode == 1) {
    // Lace
    c = vec2(-0.4, 0.6) + 0.05 * vec2(sin(t * 0.55), cos(t * 0.65));
  } else if (mode == 2) {
    // Weave
    c = vec2(0.285, 0.01) + 0.04 * vec2(cos(t * 0.8), sin(t * 0.5));
  } else {
    // Thorn
    c = vec2(-0.835, -0.2321) + 0.045 * vec2(sin(t * 0.6), cos(t * 0.7));
  }
  c += (morph - 0.5) * vec2(0.16, 0.14) + vec2(bass * 0.04, -mids * 0.04);

  float minLine = 1e5;
  float minCircle = 1e5;
  float smoothEsc = 0.0;

  for (int i = 0; i < 64; i++) {
    if (i >= maxIter) break;
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    float m2 = dot(z, z);
    minLine = min(minLine, min(abs(z.x), abs(z.y)));
    minCircle = min(minCircle, abs(length(z) - (0.85 + kick * 0.25)));
    if (m2 > 64.0) {
      smoothEsc = float(i) - log2(log2(m2)) + 4.0;
      break;
    }
  }

  float tube = exp(-minLine * (6.5 + contrast * 3.0));
  float halo = exp(-minCircle * 5.0);
  float escNorm = clamp(smoothEsc / float(maxIter), 0.0, 1.0);

  float v = clamp(pow(tube * 0.78 + halo * 0.48 + escNorm * 0.35, contrast), 0.0, 1.0);
  vec3 col = samplePalette(v);
  // Glossy specular highlight on the filament core
  float core = pow(tube, 3.5);
  col += uCol4 * core * (0.75 + highs * 0.9 + kick * 0.5);
  col = mix(uCol0, col, smoothstep(0.01, 0.16, v + core * 0.3));

  fragColor = vec4(col, 1.0);
}
`;
