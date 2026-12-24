// An optical disc: brushed metal lit from fixed directions, plus the colours of a diffraction
// grating. Light stays still while the disc turns, which is what makes it look real.

const float PI = 3.14159265;

float lobe(float a, float at, float width) {
  float d = abs(mod(a - at + PI, 2.0 * PI) - PI) / width;
  return exp(-d * d);
}

vec3 spectrum(float w) {
  // Wavelength in nanometres to colour, as three soft responses.
  float r = exp(-pow((w - 605.0) / 48.0, 2.0)) + 0.32 * exp(-pow((w - 440.0) / 24.0, 2.0));
  float g = exp(-pow((w - 545.0) / 42.0, 2.0));
  float b = exp(-pow((w - 455.0) / 32.0, 2.0));
  return vec3(r, g, b);
}

float hash1(float n) { return fract(sin(n * 91.345) * 47453.545); }

// p is -1 to 1 across the disc; uR is its radius in pixels.
vec4 discAt(vec2 p, float uR, float uAngle, float uFoil, float uGloss, vec3 uLow, vec3 uHigh) {
  float r = length(p);
  float aa = 1.5 / uR;
  if (r > 1.0 + aa) return vec4(0.0);
  float a = atan(p.y, p.x);

  // Metal: broad streaks of light, slightly disturbed by the turning surface.
  float wobble = 0.07 * sin(2.0 * (a - uAngle)) + 0.05 * sin(3.0 * (a - uAngle) + 1.3);
  float b = a + wobble;
  float light = 0.42
    + 0.55 * lobe(b, -0.06, 0.30) + 0.50 * lobe(b, 3.10, 0.34)
    + 0.46 * lobe(b, -1.62, 0.26) + 0.34 * lobe(b, 1.58, 0.20)
    + 0.22 * lobe(b, -2.45, 0.40) + 0.20 * lobe(b, 0.70, 0.36)
    - 0.24 * lobe(b, -0.82, 0.26) - 0.26 * lobe(b, 2.45, 0.30)
    - 0.20 * lobe(b, 1.10, 0.22) - 0.16 * lobe(b, -2.95, 0.16);
  float ring = floor(r * uR * 0.5);
  light += (hash1(ring) - 0.5) * 0.045 + 0.02 * sin(a * 180.0 + hash1(ring) * 6.0);
  light = clamp(0.5 + (light - 0.5) * uGloss, 0.0, 1.15);
  vec3 col = mix(uLow, uHigh, light);

  if (uFoil > 0.0) {
    // Track pitch times the difference of sines gives the wavelength that is reinforced here.
    vec3 foil = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float at = i == 0 ? -1.62 : i == 1 ? 0.35 : i == 2 ? 1.75 : 2.95;
      float off = mod(b - at + PI, 2.0 * PI) - PI;
      float along = r * cos(off);
      float nm = 1600.0 * (0.205 + 0.225 * along) + 60.0 * off;
      float beam = lobe(b, at, i == 0 ? 0.62 : 0.48) * (i == 2 ? 0.6 : 1.0);
      foil += (spectrum(nm) + 0.35 * spectrum(nm * 1.6 - 230.0)) * beam;
    }
    // Soft pastel, as reflected light mixes with the colour of the metal.
    col = mix(col, col * 0.72 + (foil * 0.62 + 0.10) * (0.35 + 0.65 * light), uFoil);
  }

  // Mirror band, clamping ring and hole.
  col *= 1.0 - 0.10 * smoothstep(0.975, 1.0, r);
  col += 0.20 * exp(-pow((r - 0.985) / 0.006, 2.0));
  float hub = 1.0 - smoothstep(0.29 - aa, 0.29 + aa, r);
  col = mix(col, vec3(0.275, 0.245, 0.262) + 0.05 * light, hub);
  col += 0.22 * exp(-pow((r - 0.292) / 0.006, 2.0));
  float hole = 1.0 - smoothstep(0.232 - aa, 0.232 + aa, r);
  col = mix(col, vec3(0.102, 0.098, 0.114), hole);
  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
  return vec4(vec3(clamp(col, 0.0, 1.0)) * alpha, alpha);
}
