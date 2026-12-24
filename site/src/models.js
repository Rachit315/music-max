import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import discGlsl from './shaders/disc.glsl?raw';
import { drawCassette, drawReel } from './draw.js';
import { canvasTexture } from './screens.js';
import { finishes, rgb, songs } from './songs.js';

// The phone is one unit tall. Everything else is measured against it.
export const PHONE = { width: 0.478, height: 1, depth: 0.044, screenWidth: 0.448, screenHeight: 0.974 };

function rounded(width, height, radius) {
  const shape = new THREE.Shape();
  const x = width / 2;
  const y = height / 2;
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0);
  shape.lineTo(x, y - radius);
  shape.absarc(x - radius, y - radius, radius, 0, Math.PI / 2);
  shape.lineTo(-x + radius, y);
  shape.absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI);
  shape.lineTo(-x, -y + radius);
  shape.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5);
  return shape;
}

/** A slab with softened edges, centred on its own middle. */
function slab(width, height, depth, radius, bevel, curve = 12) {
  const geometry = new THREE.ExtrudeGeometry(rounded(width - bevel * 2, height - bevel * 2, radius - bevel), {
    depth: depth - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: curve,
  });
  geometry.translate(0, 0, -depth / 2 + bevel);
  return geometry;
}

const moved = (geometry, x, y, z) => geometry.translate(x, y, z);

export function createPhone(screenMaterial) {
  const group = new THREE.Group();
  const d = PHONE.depth;
  const metal = new THREE.MeshStandardMaterial({ color: '#4b4853', metalness: 1, roughness: 0.27 });
  const black = new THREE.MeshStandardMaterial({ color: '#050507', metalness: 0.2, roughness: 0.12 });
  const back = new THREE.MeshStandardMaterial({ color: '#1b1922', metalness: 0.35, roughness: 0.34 });

  const frame = mergeGeometries([
    slab(PHONE.width, PHONE.height, d, 0.066, 0.008, 20),
    // Volume and power keys.
    moved(slab(0.008, 0.085, 0.013, 0.004, 0.0015, 4), -PHONE.width / 2 - 0.001, 0.19, 0),
    moved(slab(0.008, 0.085, 0.013, 0.004, 0.0015, 4), -PHONE.width / 2 - 0.001, 0.09, 0),
    moved(slab(0.008, 0.095, 0.013, 0.004, 0.0015, 4), PHONE.width / 2 + 0.001, 0.13, 0),
  ]);
  group.add(new THREE.Mesh(frame, metal));

  const glass = new THREE.Mesh(new THREE.ShapeGeometry(rounded(PHONE.width - 0.012, PHONE.height - 0.012, 0.06), 20), black);
  glass.position.z = d / 2 + 0.0006;
  group.add(glass);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(PHONE.screenWidth, PHONE.screenHeight), screenMaterial);
  screen.position.z = d / 2 + 0.0016;
  screen.renderOrder = 2;
  group.add(screen);

  // The back: glass, a camera island, and the logo.
  const rear = new THREE.Group();
  rear.rotation.y = Math.PI;
  const panel = new THREE.Mesh(new THREE.ShapeGeometry(rounded(PHONE.width - 0.014, PHONE.height - 0.014, 0.059), 20), back);
  panel.position.z = d / 2 + 0.0006;
  rear.add(panel);
  const island = new THREE.Mesh(slab(0.12, 0.25, 0.018, 0.06, 0.004, 16), metal);
  island.position.set(-0.142, 0.33, d / 2 + 0.006);
  rear.add(island);
  const lens = new THREE.CylinderGeometry(0.043, 0.043, 0.012, 32).rotateX(Math.PI / 2);
  const pupil = new THREE.CircleGeometry(0.02, 24);
  rear.add(
    new THREE.Mesh(mergeGeometries([lens.clone().translate(-0.142, 0.39, d / 2 + 0.018), lens.clone().translate(-0.142, 0.27, d / 2 + 0.018)]), black),
    new THREE.Mesh(
      mergeGeometries([pupil.clone().translate(-0.142, 0.39, d / 2 + 0.0245), pupil.clone().translate(-0.142, 0.27, d / 2 + 0.0245)]),
      new THREE.MeshStandardMaterial({ color: '#1c2140', metalness: 0.9, roughness: 0.1 })
    )
  );
  const bars = [[-0.26, -0.225, 0.225], [-0.13, -0.16, 0.085], [0, -0.055, 0.175], [0.13, -0.16, 0.085], [0.26, -0.225, 0.225]];
  const size = 0.2;
  const mark = mergeGeometries(
    bars.map(([x, top, bottom]) =>
      new THREE.ShapeGeometry(rounded(0.098 * size, (bottom - top) * size, 0.048 * size), 8).translate(x * size, (-(top + bottom) / 2) * size, d / 2 + 0.0016)
    )
  );
  rear.add(new THREE.Mesh(mark, new THREE.MeshStandardMaterial({ color: '#d9d6e2', metalness: 1, roughness: 0.22 })));
  group.add(rear);
  return { group, screen };
}

/** A real disc with the app's metal and rainbow. The light on it shifts as it tilts. */
export function createDisc(print) {
  const group = new THREE.Group();
  const uniforms = {
    uPrintTex: { value: print },
    uAngle: { value: 0 },
    uLight: { value: 0 },
    uPx: { value: 200 },
    uLow: { value: new THREE.Vector3() },
    uHigh: { value: new THREE.Vector3() },
    uKind: { value: new THREE.Vector2() },
    uShow: { value: 1 },
  };
  const face = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main() { vP = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vP;
      uniform sampler2D uPrintTex;
      uniform float uAngle, uLight, uPx, uShow;
      uniform vec3 uLow, uHigh;
      uniform vec2 uKind;
      ${discGlsl}
      void main() {
        float r = length(vP);
        float aa = fwidth(r);
        // Turning the lookup turns the light, which stays still in the room while the disc tilts.
        float cl = cos(uLight), sl = sin(uLight);
        vec2 lit = vec2(cl * vP.x + sl * vP.y, -sl * vP.x + cl * vP.y);
        vec4 disc = discAt(lit * 0.999, uPx, uAngle + uLight, uKind.x, uKind.y, uLow, uHigh);
        float c = cos(uAngle), s = sin(uAngle);
        vec2 t = vec2(c * vP.x + s * vP.y, -s * vP.x + c * vP.y);
        vec4 ink = texture2D(uPrintTex, t * 0.5 + 0.5);
        vec3 col = mix(disc.rgb, vec3(0.094, 0.094, 0.11), gl_FrontFacing ? ink.a : 0.0);
        float a = (1.0 - smoothstep(1.0 - aa, 1.0, r)) * smoothstep(0.232 - aa, 0.232 + aa, r);
        a *= mix(0.82, 1.0, smoothstep(0.285, 0.295, r));
        gl_FragColor = vec4(col, a * uShow);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 2.02), face);
  mesh.renderOrder = 1;
  group.add(mesh);
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.998, 0.998, 0.018, 96, 1, true).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#dfe3ee', metalness: 0.9, roughness: 0.15, side: THREE.DoubleSide })
  );
  rim.position.z = -0.009;
  group.add(rim);
  const setFinish = (index) => {
    const item = finishes[index];
    uniforms.uLow.value.set(...rgb(item.low));
    uniforms.uHigh.value.set(...rgb(item.high));
    uniforms.uKind.value.set(item.foil, item.gloss);
  };
  return { group, uniforms, setFinish };
}

/** A cassette 4.4 units wide, with reels that turn. */
export function createCassette(scale) {
  const group = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, envMapIntensity: 0.55 });
  const foot = [new THREE.Vector2(-1.22, -0.72), new THREE.Vector2(1.22, -0.72), new THREE.Vector2(1.4, -1.38), new THREE.Vector2(-1.4, -1.38)];
  const raised = new THREE.ExtrudeGeometry(new THREE.Shape(foot), { depth: 0.62, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }).translate(0, 0, -0.31);
  group.add(new THREE.Mesh(mergeGeometries([slab(4.4, 2.8, 0.5, 0.14, 0.04, 8), raised]), shell));

  const face = canvasTexture(440, 280, scale, null, false);
  const print = new THREE.MeshStandardMaterial({ map: face, transparent: true, depthWrite: false, roughness: 0.7, envMapIntensity: 0.55 });
  face.colorSpace = THREE.SRGBColorSpace;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.8), print);
  front.scale.y = -1; // The canvas runs downwards.
  print.side = THREE.DoubleSide;
  front.position.z = 0.253;
  front.renderOrder = 3;
  group.add(front);

  const reelFace = canvasTexture(58, 58, scale * 1.5, null, false);
  reelFace.colorSpace = THREE.SRGBColorSpace;
  const reelMaterial = new THREE.MeshStandardMaterial({ map: reelFace, transparent: true, depthWrite: false, roughness: 0.5 });
  const reels = [129, 311].map((x) => {
    const reel = new THREE.Mesh(new THREE.CircleGeometry(0.283, 40), reelMaterial);
    reel.position.set((x - 220) / 100, (140 - 108) / 100, 0.262);
    reel.renderOrder = 4;
    group.add(reel);
    return reel;
  });
  // The foot sits proud of the shell, so its print has to as well.
  const holes = new THREE.MeshStandardMaterial({ color: '#f4f3ee', roughness: 0.6 });
  for (const [x, y, r] of [[124, 260, 0.1], [163, 254, 0.08], [277, 254, 0.08], [316, 260, 0.1]]) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(r, 24), holes);
    hole.position.set((x - 220) / 100, (140 - y) / 100, 0.342);
    group.add(hole);
  }

  const setSong = (index) => {
    const song = songs[index];
    shell.color.set(song.tint);
    face.redraw((c) => drawCassette(c, song.title, song.tint, { shell: false, reels: false }));
    reelFace.redraw((c) => drawReel(c, song.tint));
  };
  return { group, reels, setSong };
}

/** The other covers in the queue, as thin tiles around the phone. */
export function createTiles(covers) {
  const body = slab(1, 1, 0.045, 0.075, 0.012, 8);
  const edge = new THREE.MeshStandardMaterial({ color: '#cfccd8', metalness: 0.7, roughness: 0.3 });
  const shape = new THREE.ShapeGeometry(rounded(0.975, 0.975, 0.064), 10);
  const uv = shape.attributes.uv;
  const position = shape.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 0.975 + 0.5, 0.5 - position.getY(i) / 0.975);
  return covers.map((cover, index) => {
    const map = cover.art.clone();
    map.colorSpace = THREE.SRGBColorSpace;
    const group = new THREE.Group();
    const front = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0 }));
    front.position.z = 0.0235;
    group.add(new THREE.Mesh(body, edge), front);
    group.userData.song = index;
    return group;
  });
}

/** A dark studio with a few soft lights, used only for reflections. */
export function createLight(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#15131c');
  const panel = (color, strength, x, y, z, w, h) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide })
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel('#ffffff', 9, -5, 3, 4, 2.4, 7);
  panel('#ffe2c8', 6, 5.5, 1, 3, 1.6, 8);
  panel('#ffffff', 5, 0, 7, 1, 7, 3);
  panel('#8f7bff', 3, 5, -1, -5, 4, 6);
  panel('#ff6a7d', 2.5, -6, -2, -3, 3, 5);
  panel('#ffffff', 1.4, 0, 0, 8, 6, 5);
  const generator = new THREE.PMREMGenerator(renderer);
  const map = generator.fromScene(room, 0.03).texture;
  generator.dispose();
  return map;
}
