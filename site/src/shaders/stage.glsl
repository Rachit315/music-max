// The whole Album scene in one pass: moving colours, clock, artwork card, distortion wave
// and liquid glass. All positions are in design units (dp scaled to the design's width).
//
// The wave is ported from distortion-waves, (c) 2026 Jakub Antalik, MIT.
// The glass is ported from liquid-glass-studio, (c) 2024 Charles Yin, MIT.
uniform vec2 uSize;
uniform float uPx;          // pixels per unit
uniform float uTime;
uniform vec2 uTurn;       // cosine and sine of the background's slow rotation
uniform float uClockEnd;    // below this there is no clock to read
uniform float uFlow;        // how far the background colours travel
uniform sampler2D uArtA;       // the song that is leaving
uniform sampler2D uArtB;       // the song that is arriving
uniform sampler2D uSoftA;
uniform sampler2D uSoftB;
uniform sampler2D uClock;
uniform float uArtLod;
uniform float uClockLod;
uniform float uSoftPx;
uniform vec4 uCard;       // x, y, width, height
uniform float uCardRadius;
uniform float uCardBorder;
uniform vec4 uPanel;
uniform float uPanelRadius;
uniform float uRefraction;
uniform float uFrost;
uniform vec3 uPress;      // x, y, amount
uniform float uWaveOn;
uniform vec2 uSource;
uniform float uRadius;
uniform float uEnergy;
uniform float uGlow;
uniform float uRim;
uniform float uWaveTime;
uniform vec3 uPal[5];     // OKLab

const float PI = 3.14159265;

float roundRect(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 roundRectNormal(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  vec2 n = (q.x > 0.0 && q.y > 0.0) ? normalize(q) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return n * vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec2 softAt(vec2 p) {
  // The artwork, enlarged to the full height and stirred slowly.
  vec2 uv = vec2((p.x + (uSize.y - uSize.x) * 0.5) / uSize.y, p.y / uSize.y);
  vec2 a = vec2(sin(uv.y * 5.1 + uTime * 0.31) + sin(uv.x * 3.7 - uTime * 0.23),
                    cos(uv.x * 4.6 - uTime * 0.27) + sin(uv.y * 4.1 + uTime * 0.37));
  uv += a * 0.085 * uFlow;
  uv = 0.5 + mat2(uTurn.x, uTurn.y, -uTurn.y, uTurn.x) * (uv - 0.5);
  uv = 0.5 + (uv - 0.5) * (1.0 - 0.22 * uFlow);
  return clamp(uv, 0.02, 0.98) * uSoftPx;
}

// Pale covers would swallow the white clock and text, so the background's brightness levels off.
// The hue stays, and dark covers are untouched.
vec3 readable(vec3 c) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (luma <= 0.30) return c;
  return c * ((0.30 + 0.17 * (1.0 - exp((0.30 - luma) / 0.17))) / luma);
}

// One song's scene. `soft` blends the card toward its blurred copy inside the wave.
vec3 scene(vec2 p, bool arriving, float soft) {
  vec2 bg = softAt(p);
  vec3 col = arriving ? textureLod(uSoftB, bg, 0.0).rgb : textureLod(uSoftA, bg, 0.0).rgb;
  col = readable(col);
  if (p.y < uClockEnd) col = mix(col, vec3(1.0), textureLod(uClock, p / uSize, uClockLod).a);
  vec2 center = uCard.xy + uCard.zw * 0.5;
  float d = roundRect(p - center, uCard.zw * 0.5, uCardRadius);
  if (d < 1.0) {
    vec2 uv = clamp((p - uCard.xy) / uCard.zw, 0.0, 1.0);
    vec3 art = arriving ? textureLod(uArtB, uv, uArtLod).rgb : textureLod(uArtA, uv, uArtLod).rgb;
    if (soft > 0.0) {
      vec3 low = arriving ? textureLod(uSoftB, uv * uSoftPx, 0.0).rgb : textureLod(uSoftA, uv * uSoftPx, 0.0).rgb;
      art = mix(art, low, soft * 0.85);
    }
    float edge = smoothstep(-uCardBorder - 0.5, -uCardBorder + 0.5, d);
    art = mix(art, vec3(0.627), edge * step(0.01, uCardBorder));
    col = mix(col, art, 1.0 - smoothstep(-0.5, 0.5, d));
  }
  return col;
}

vec3 oklab(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

vec3 paletteAt(float u) {
  float x = fract(u) * 5.0;
  vec3 c = uPal[4];
  vec3 e = uPal[0];
  float m = fract(x);
  if (x < 1.0) { c = uPal[0]; e = uPal[1]; }
  else if (x < 2.0) { c = uPal[1]; e = uPal[2]; }
  else if (x < 3.0) { c = uPal[2]; e = uPal[3]; }
  else if (x < 4.0) { c = uPal[3]; e = uPal[4]; }
  return mix(c, e, m * m * (3.0 - 2.0 * m));
}

// The scene with the wave passing through it.
vec3 world(vec2 p, bool split) {
  if (uWaveOn < 0.5) return scene(p, true, 0.0);

  // Distance to the front: a broad arc that opens from the control that was pressed.
  vec2 raw = p - uSource;
  float mx = raw.x * 0.62;
  vec2 v = vec2(max(abs(mx) - 40.0, 0.0), raw.y);
  float l = max(length(v), 0.001);
  vec2 grad = vec2(v.x * sign(raw.x) * 0.62, v.y) / l;
  float g = max(length(grad), 0.001);
  float s0 = mx * 0.0116;
  float bend = 0.62 * sin(s0 + uWaveTime * 1.1) + 0.38 * sin(s0 * 2.1 - uWaveTime * 1.5 + 1.7);
  float d = (l - uRadius) / g + 18.0 * uEnergy * bend;
  vec2 n = grad / g;

  // Most of the screen is far from the front and needs none of the work below.
  vec2 c = p - uSize * 0.5;
  float inset = max(-roundRect(c, uSize * 0.5, 44.0), 0.0);
  if (d > 330.0) return scene(p, false, 0.0);
  if (d < -560.0 && inset > 62.0) return scene(p, true, 0.0);

  // Lens: content swells along the front.
  float u = d / (d > 0.0 ? 95.0 : 165.0);
  vec2 swollen = n * uEnergy * 34.0 * exp(-u * u);
  vec2 s = p - swollen;
  vec2 spread = swollen * 0.42;
  float b = d / (d > 0.0 ? 80.0 : 190.0);
  float soft = uEnergy * exp(-b * b);

  float cover = smoothstep(-5.0, 5.0, d);
  vec3 col;
  if (split && dot(spread, spread) > 0.25) {
    // Chromatic aberration across five bands of the spectrum.
    col = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      // The jitter turns five separate copies into one smooth smear of colour.
      float t = (float(i) + dither(p * uPx)) * 0.5 - 1.0;
      vec3 w = i == 0 ? vec3(0.571, 0.0, 0.0) : i == 1 ? vec3(0.343, 0.206, 0.0)
        : i == 2 ? vec3(0.086, 0.588, 0.086) : i == 3 ? vec3(0.0, 0.206, 0.343) : vec3(0.0, 0.0, 0.571);
      col += scene(s + spread * t, d < 0.0, soft) * w;
    }
  } else {
    col = scene(s, d < 0.0, soft);
  }
  if (cover > 0.0 && cover < 1.0) col = mix(scene(s, true, soft), scene(s, false, soft), cover);

  // Colour on the front, and along the edges of the screen after it has passed.
  float along = raw.x * 0.0068;
  float lobes = 0.5 + 0.5 * sin(along * 1.3 + uWaveTime * 1.4) * cos(along * 0.6 - uWaveTime * 0.7 + 1.2);
  float band = 0.0;
  if (d < 120.0) {
    if (d >= 0.0) {
      float k = 1.0 - d / 120.0;
      band = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      band = pow(1.0 - clamp(-d / (250.0 * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
  }
  band *= uGlow * mix(0.6, 1.0, exp(-inset / 140.0));
  float around = atan(c.y / uSize.y, c.x / uSize.x);
  float reached = 1.0 - smoothstep(-90.0, 60.0, d);
  float thick = 14.0 * (1.0 + 0.7 * sin(around * 3.0 + 1.0) * sin(around * 2.0 - uWaveTime * 0.6));
  float hug = exp(-(inset * inset) / (thick * thick));
  float shimmer = 0.5 + 0.5 * sin(uWaveTime * 3.4 - around * 2.0);
  float rim = hug * reached * uRim * (0.7 + 0.3 * shimmer);
  float hair = (1.0 - smoothstep(0.75, 1.5, inset)) * reached * uRim * 0.9;
  float a = 1.0 - (1.0 - band) * (1.0 - rim);
  if (a > 0.0005) {
    vec3 lab = paletteAt(0.62 + along * 0.2 + uWaveTime * 0.13 + d * 0.0015 + 0.05 * sin(raw.y * 0.009 + uWaveTime));
    lab.yz *= 1.22;
    float w = (d + 8.0) / 26.0;
    lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * exp(-w * w));
    vec3 edge = paletteAt(around / (2.0 * PI) + uWaveTime * 0.27 + inset * 0.0012);
    edge.yz *= 1.1;
    lab = mix(lab, edge, rim / (rim + band + 0.0001));
    col = mix(col, vec3(oklab(lab)), clamp(a, 0.0, 1.0));
    col = mix(col, vec3(mix(oklab(edge), vec3(1.0), 0.6)), hair);
  }
  return col;
}

float safeAsin(float x) { return asin(clamp(x, -1.0, 1.0)); }

vec3 stage(vec2 p) {
  vec2 frag = p * uPx;
  vec2 half_ = uPanel.zw * 0.5;
  vec2 q = p - uPanel.xy - half_;
  float d = roundRect(q, half_, uPanelRadius);

  // The panel is liquid: it swells toward the finger.
  vec2 toFinger = p - uPress.xy;
  float finger = length(toFinger) - 30.0 * uPress.z;
  if (uPress.z > 0.001) {
    float h = clamp(0.5 + 0.5 * (finger - d) / 26.0, 0.0, 1.0);
    d = mix(finger, d, h) - 26.0 * h * (1.0 - h) * uPress.z;
  }

  vec3 col;
  if (d > 0.75 || uPanel.z < 1.0) {
    col = world(p, true);
    if (uPanel.z >= 1.0) {
      vec2 below = q - vec2(0.0, 6.0);
      float shade = 1.0 - smoothstep(-6.0, 26.0, roundRect(below, half_, uPanelRadius));
      col *= 1.0 - 0.20 * shade;
    }
  } else {
    vec2 n = roundRectNormal(q, half_, uPanelRadius);
    float inside = max(-d, 0.0);
    // Snell refraction through a rounded bevel.
    float bevel = 22.0;
    vec2 offset = vec2(0.0);
    if (inside < bevel) {
      float x = 1.0 - inside / bevel;
      float thetaI = safeAsin(x * x);
      float thetaT = safeAsin(sin(thetaI) / 1.4);
      offset = -n * tan(thetaI - thetaT) * 46.0 * uRefraction;
    }
    // The finger presses a small lens into the surface.
    float lens = exp(-dot(toFinger, toFinger) / 1100.0) * uPress.z;
    offset -= toFinger * 0.42 * lens;
    float len = length(offset);
    if (len > 0.5) {
      vec2 shift = offset * 0.14;
      col = vec3(world(p + offset + shift, false).r, world(p + offset, false).g, world(p + offset - shift, false).b);
    } else {
      col = world(p, false);
    }
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, 1.35);
    // Bright backdrops are tinted down so the white controls stay readable.
    float tint = smoothstep(0.30, 0.70, luma);
    col = mix(col, mix(vec3(1.0), vec3(0.16), tint), uFrost * mix(0.5, 1.3, tint));
    // Fresnel rim and two opposite glares, as light from the upper left.
    float fresnel = pow(clamp(1.0 - inside / 11.0, 0.0, 1.0), 4.0);
    col += vec3(0.16 * fresnel);
    float angle = dot(n, normalize(vec2(-0.62, -0.78)));
    float glare = pow(abs(angle), 2.2) * (angle > 0.0 ? 1.0 : 0.72);
    float line = 1.0 - smoothstep(0.4, 2.0, inside);
    float halo = pow(clamp(1.0 - inside / 9.0, 0.0, 1.0), 3.0);
    col += vec3(glare * (0.72 * line + 0.24 * halo));
    col += vec3(0.20 * lens);
    if (d > -0.75) col = mix(col, world(p, true), smoothstep(-0.75, 0.75, d));
  }
  col += vec3(dither(frag) / 255.0);
  return clamp(col, 0.0, 1.0);
}
