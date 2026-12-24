uniform sampler2D uTextA;
uniform sampler2D uTextB;
uniform float uTextMix;
uniform float uAngle;
uniform vec3 uReels[4];

void main() {
  vec2 p = vUv * vec2(402.0, 874.0);
  vec2 s = p;
  for (int i = 0; i < 4; i++) {
    vec2 q = p - uReels[i].xy;
    if (dot(q, q) < uReels[i].z * uReels[i].z) {
      float a = uAngle * (mod(float(i), 2.0) < 0.5 ? 0.8 : 1.13);
      s = uReels[i].xy + mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    }
  }
  vec2 uv = s / vec2(402.0, 874.0);
  // Gradients come from the still coordinates, so the reels' edges stay clean.
  vec3 col = mix(textureGrad(uTextA, uv, dFdx(vUv), dFdy(vUv)).rgb, textureGrad(uTextB, uv, dFdx(vUv), dFdy(vUv)).rgb, uTextMix);
  gl_FragColor = onGlass(col, p);
}
