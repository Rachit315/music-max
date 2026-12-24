varying vec2 vUv;
varying vec3 vView;
varying vec3 vN;
void main() {
  // y runs down, as it does in the app.
  vUv = vec2(uv.x, 1.0 - uv.y);
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vView = view.xyz;
  vN = normalMatrix * normal;
  gl_Position = projectionMatrix * view;
}
