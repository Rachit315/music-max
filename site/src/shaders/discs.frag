uniform sampler2D uTextA;
uniform sampler2D uTextB;
uniform sampler2D uPrintTex;
uniform float uTextMix;
uniform float uPx;
uniform float uAngle;
uniform float uDrop;
uniform vec3 uLows[6];
uniform vec3 uHighs[6];
uniform vec2 uKinds[6];
uniform int uMain;
uniform int uTray[5];

void main() {
  vec2 p = vUv * vec2(402.0, 874.0);
  vec3 col = p.y < 560.0 ? vec3(0.102, 0.098, 0.122) : vec3(0.082, 0.082, 0.090);
  vec2 centre = vec2(DISC_X, DISC_Y);
  float r = DISC_R;
  float ang = uAngle;
  int kind = uMain;
  if (p.y > 560.0) {
    float i = clamp(floor((p.x - 32.0) / DISC_STEP), 0.0, 4.0);
    centre = vec2(DISC_FIRST + i * DISC_STEP, DISC_ROW);
    r = DISC_SMALL;
    ang = 0.3 + i;
    kind = uTray[int(i)];
  } else {
    // A new disc drops onto the spindle.
    r *= mix(0.62, 1.0, uDrop);
    centre.y += (1.0 - uDrop) * 120.0;
  }
  vec2 q = (p - centre) / r;
  if (dot(q, q) < 1.05) {
    vec4 disc = discAt(q, r * uPx, ang, uKinds[kind].x, uKinds[kind].y, uLows[kind], uHighs[kind]);
    if (p.y < 560.0) {
      float c = cos(ang), s = sin(ang);
      vec2 t = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
      vec4 ink = textureLod(uPrintTex, t * 0.5 + 0.5, max(log2(512.0 / (r * uPx * 2.0)), 0.0));
      disc.rgb = mix(disc.rgb, vec3(0.094, 0.094, 0.11), ink.a);
      disc *= smoothstep(0.0, 0.5, uDrop);
    }
    col = col * (1.0 - disc.a) + disc.rgb;
  }
  vec4 over = mix(texture2D(uTextA, vUv), texture2D(uTextB, vUv), uTextMix);
  col = col * (1.0 - over.a) + over.rgb;
  gl_FragColor = onGlass(col, p);
}
