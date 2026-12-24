// Shared by every screen: rounded corners, the camera, and light sliding over the glass.
varying vec2 vUv;
varying vec3 vView;
varying vec3 vN;

float screenBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 onGlass(vec3 col, vec2 p) {
  float px = max(fwidth(p.y), 0.0001);
  float hole = length(p - vec2(201.0, 21.0));
  col = mix(vec3(0.008), col, smoothstep(8.0 - px, 8.0 + px, hole));
  vec3 r = reflect(normalize(vView), normalize(vN));
  // Two soft boxes in the room, reflected.
  float key = smoothstep(0.10, 0.0, abs(r.x * 0.8 + r.y * 0.45 - 0.42)) * 0.11;
  float side = smoothstep(0.32, 0.0, abs(r.x + 0.78)) * 0.10;
  float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 4.0) * 0.35;
  col += (key + side + edge) * vec3(0.93, 0.95, 1.0);
  float d = screenBox(p - vec2(201.0, 437.0), vec2(201.0, 437.0), 46.0);
  return vec4(col, 1.0 - smoothstep(-px, 0.0, d));
}
