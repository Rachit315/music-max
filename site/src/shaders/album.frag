uniform sampler2D uTextA;
uniform sampler2D uTextB;
uniform sampler2D uTimes;
uniform float uTextMix;
uniform float uProgress;
uniform float uGrow;
uniform float uBeat;

void main() {
  vec2 p = vUv * uSize;
  vec3 col = stage(p);
  float px = max(fwidth(p.y), 0.0001);

  // Progress bar.
  vec2 bar = p - vec2(198.0, 713.0);
  float track = screenBox(bar, vec2(126.0, 3.0 * uGrow), 3.0 * uGrow);
  float on = step(p.x, 72.0 + 252.0 * uProgress);
  col = mix(col, vec3(1.0), (1.0 - smoothstep(-px, px, track)) * mix(0.28, 1.0, on));

  // Equalizer.
  float lane = (p.x - 350.0) / 4.0;
  float i = floor(lane);
  if (i >= 0.0 && i < 6.0 && abs(p.y - 672.0) < 12.0) {
    float tall = i < 1.0 ? 7.0 : i < 2.0 ? 14.0 : i < 3.0 ? 20.0 : i < 4.0 ? 12.0 : i < 5.0 ? 17.0 : 8.0;
    tall *= 0.35 + 0.65 * (0.5 + 0.5 * sin(uBeat * (5.0 + mod(i * 1.7, 2.4)) + i * 1.9));
    float inside = step(abs(fract(lane) * 4.0 - 1.0), 1.0) * (1.0 - smoothstep(tall * 0.5 - px, tall * 0.5 + px, abs(p.y - 672.0)));
    col = mix(col, vec3(1.0), inside * 0.8);
  }

  vec2 strip = (p - vec2(37.0, 704.0)) / vec2(328.0, 20.0);
  vec4 times = texture2D(uTimes, clamp(strip, 0.0, 1.0));
  if (strip.x > 0.0 && strip.x < 1.0 && strip.y > 0.0 && strip.y < 1.0) col = mix(col, vec3(1.0), times.a);

  vec4 a = texture2D(uTextA, vUv);
  vec4 b = texture2D(uTextB, vUv);
  col = mix(col, vec3(1.0), mix(a.a, b.a, uTextMix));
  gl_FragColor = onGlass(col, p);
}
