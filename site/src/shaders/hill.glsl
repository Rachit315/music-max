// The footer: a hill of colour that rises to meet the pointer. Drawn over the phone, so the phone
// sinks into it.
uniform vec2 uRes;
uniform float uTime;
uniform float uFloor;       // the footer's bottom edge, in pixels from the top
uniform float uTall;        // the footer's height
uniform float uPeak;        // x of the peak, 0 to 1
uniform float uLift;        // height of the peak
uniform float uBase;        // height everywhere else
uniform float uSpan;        // how wide the peak is
uniform vec2 uRipple;       // age, strength

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

void main() {
  vec2 p = gl_FragCoord.xy / uDpr;
  float up = (p.y - (uRes.y - uFloor)) / uTall;
  float x = p.x / uRes.x - uPeak;
  float hill = uBase + uLift * exp(-(x * x) / (uSpan * uSpan));
  hill += 0.012 * sin(p.x / uRes.x * 7.0 + uTime * 0.6);
  hill += uRipple.y * sin(abs(x) * 26.0 - uRipple.x * 9.0) * exp(-abs(x) * 2.6);
  float t = (hill - up) / 0.44;
  if (t <= 0.0) discard;
  vec3 peach = vec3(1.0, 0.80, 0.62);
  vec3 amber = vec3(1.0, 0.56, 0.26);
  vec3 rose = vec3(0.98, 0.26, 0.42);
  vec3 violet = vec3(0.44, 0.24, 0.92);
  vec3 deep = vec3(0.10, 0.07, 0.36);
  vec3 ink = vec3(0.047, 0.043, 0.067);
  vec3 col = mix(peach, amber, smoothstep(0.05, 0.30, t));
  col = mix(col, rose, smoothstep(0.24, 0.48, t));
  col = mix(col, violet, smoothstep(0.42, 0.66, t));
  col = mix(col, deep, smoothstep(0.60, 0.82, t));
  col = mix(col, ink, smoothstep(0.78, 1.0, t));
  col += dither(gl_FragCoord.xy) / 200.0;
  gl_FragColor = vec4(col, smoothstep(0.0, 0.30, t));
}
