// The room around the phone. Works in CSS pixels with y running down, like the page above it.
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uMood;
uniform sampler2D uCoverA;
uniform sampler2D uCoverB;
uniform float uCoverMix;
uniform float uGlow;        // how much of the cover's colour fills the room
uniform float uArc;         // the arc of light from the app icon
uniform vec4 uPhone;        // centre x, y, height, tilt
uniform float uTurned;      // how much of the phone's width faces the page
uniform float uPaper;       // where the paper begins
uniform vec4 uWave;         // x, y, radius, strength
uniform vec3 uPal[5];       // OKLab

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 fromLab(vec3 c) {
  vec3 q = vec3(c.x + 0.3963377774 * c.y + 0.2158037573 * c.z, c.x - 0.1055613458 * c.y - 0.0638541728 * c.z, c.x - 0.0894841775 * c.y - 1.2914855480 * c.z);
  q = q * q * q;
  vec3 lin = clamp(vec3(4.0767416621 * q.x - 3.3077115913 * q.y + 0.2309699292 * q.z, -1.2684380046 * q.x + 2.6097574011 * q.y - 0.3413193965 * q.z, -0.0041960863 * q.x - 0.7034186147 * q.y + 1.7076147010 * q.z), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

vec3 paletteAt(float u) {
  float x = fract(u) * 5.0;
  int i = int(x);
  float m = fract(x);
  return fromLab(mix(uPal[i], uPal[(i + 1) % 5], m * m * (3.0 - 2.0 * m)));
}

float softBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, 0.0) / uDpr;
  p.y = uRes.y - gl_FragCoord.y / uDpr;
  vec2 q = (p - uPhone.xy) / uPhone.z;
  vec3 col = uMood;

  // The cover's colours spill out of the phone.
  if (uGlow > 0.001) {
    vec2 uv = q * 0.42;
    uv += 0.07 * vec2(sin(q.y * 2.3 + uTime * 0.31) + sin(q.x * 1.7 - uTime * 0.23), cos(q.x * 2.1 - uTime * 0.27));
    uv = clamp(uv + 0.5, 0.02, 0.98);
    vec3 art = mix(textureLod(uCoverA, uv, 0.0).rgb, textureLod(uCoverB, uv, 0.0).rgb, uCoverMix);
    float luma = dot(art, vec3(0.2126, 0.7152, 0.0722));
    art *= min(1.0, 0.17 / max(luma, 0.001));
    col = mix(col, art, uGlow * exp(-dot(q, q) * mix(1.9, 0.32, smoothstep(0.4, 1.0, uGlow))));
  }

  // The icon's wave, caught as it rises behind the phone.
  if (uArc > 0.001) {
    float unit = max(min(uRes.x * 1.15, uRes.y * 1.5), uRes.y * 0.95);
    vec2 a = (p - vec2(uRes.x * 0.5, uRes.y * 0.595 + unit * 0.87)) / unit;
    float l = length(vec2(a.x * 0.78, a.y));
    float d = l - 0.80 - 0.07 * uArc + 0.022 * sin(a.x * 5.0 + uTime * 0.35) + 0.010 * sin(a.x * 11.0 - uTime * 0.5);
    float lead = pow(clamp(1.0 - max(d, 0.0) / 0.16, 0.0, 1.0), 3.2);
    float tail = pow(clamp(1.0 - max(-d, 0.0) / 0.50, 0.0, 1.0), 1.9);
    float band = d >= 0.0 ? lead : tail;
    float core = exp(-pow((d + 0.012) / 0.034, 2.0));
    vec3 light = paletteAt(0.02 + a.x * 0.42 + d * 0.5 + uTime * 0.012);
    light = mix(light, vec3(1.0), core * 0.34);
    col = mix(col, light, band * uArc * 0.92);
  }

  // A song change leaves the phone and crosses the room.
  if (uWave.w > 0.001) {
    float d = length((p - uWave.xy) * vec2(0.8, 1.0)) - uWave.z + 18.0 * sin(p.x * 0.006 + uTime * 2.0);
    float band = d >= 0.0 ? pow(clamp(1.0 - d / 110.0, 0.0, 1.0), 3.0) : pow(clamp(1.0 + d / 420.0, 0.0, 1.0), 2.6);
    vec3 light = paletteAt(0.62 + p.x * 0.0005 + d * 0.0009 + uTime * 0.1);
    light = mix(light, vec3(1.0), 0.5 * exp(-pow((d + 8.0) / 26.0, 2.0)));
    col = mix(col, light, band * uWave.w);
  }

  // The dark side ends in a soft band of colour, and the paper begins.
  float reach = 0.16 * uRes.y;
  float x = (p.x / uRes.x - 0.5) * 2.0;
  float edge = uPaper - reach * 0.9 * exp(-pow((x - 0.35 * sin(uTime * 0.17)) / 0.72, 2.0));
  float t = (p.y - edge) / reach;
  if (t > -1.0) {
    vec3 paper = vec3(0.969, 0.945, 0.894);
    vec3 warm = mix(vec3(0.80, 0.22, 0.42), vec3(1.0, 0.63, 0.24), smoothstep(-0.35, 0.35, t));
    vec3 band = mix(warm, paper, smoothstep(0.15, 1.0, t));
    vec3 from = mix(col, vec3(0.36, 0.16, 0.56), smoothstep(-1.0, -0.35, t) * 0.8);
    col = mix(from, band, smoothstep(-0.75, 0.05, t));
    // The phone's shadow only shows on paper.
    vec2 s = p - uPhone.xy - vec2(0.03, 0.07) * uPhone.z;
    float ca = cos(uPhone.w), sa = sin(uPhone.w);
    s = vec2(ca * s.x - sa * s.y, sa * s.x + ca * s.y) / uPhone.z;
    float shade = 1.0 - smoothstep(-0.10, 0.16, softBox(s, vec2(0.21 * uTurned, 0.47), 0.1 * uTurned));
    col *= 1.0 - 0.26 * shade * smoothstep(0.6, 1.0, t);
  }

  col += dither(gl_FragCoord.xy) / 200.0;
  gl_FragColor = vec4(col, 1.0);
}
