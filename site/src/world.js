import * as THREE from 'three';

import { H, W } from './draw.js';
import { createCassette, createDisc, createLight, createPhone, createTiles, PHONE } from './models.js';
import { createScreens } from './screens.js';
import hillFrag from './shaders/hill.glsl?raw';
import worldFrag from './shaders/world.glsl?raw';
import { DURATION, oklab, PALETTE, rgb, room, songs } from './songs.js';

const FOV = 26;
const VIEW = 10; // World units from the top of the page to the bottom.
const FULL = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
const ease = (current, target, dt, speed) => current + (target - current) * (1 - Math.exp(-dt * speed));

/**
 * Everything drawn in 3D. The page tells it where the phone should be (`pose`) and where the paper
 * and the footer are (`page`); nothing here knows about scrolling.
 */
export async function createWorld(canvas, { compact, still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor('#0c0b11');
  const screens = await createScreens(compact ? 1.5 : 2);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 100);
  camera.position.z = VIEW / 2 / Math.tan((FOV * Math.PI) / 360);
  scene.environment = createLight(renderer);
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(-3, 5, 8);
  scene.add(sun);

  // --- The room and the footer hill ---
  const shared = { uRes: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uTime: { value: 0 } };
  const quad = (fragmentShader, uniforms, order, transparent) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: FULL,
        fragmentShader: `uniform float uDpr;\n${fragmentShader}`,
        uniforms: { ...shared, ...uniforms },
        depthTest: false,
        depthWrite: false,
        transparent,
      })
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const back = quad(worldFrag, {
    uMood: { value: new THREE.Vector3() },
    uCoverA: { value: screens.covers[0].soft },
    uCoverB: { value: screens.covers[0].soft },
    uCoverMix: { value: 1 },
    uGlow: { value: 0 },
    uArc: { value: 0 },
    uPhone: { value: new THREE.Vector4() },
    uTurned: { value: 1 },
    uPaper: { value: 1e5 },
    uWave: { value: new THREE.Vector4() },
    uPal: { value: PALETTE.map((hex) => new THREE.Vector3(...oklab(hex))) },
  }, -10, false);
  const hill = quad(hillFrag, {
    uFloor: { value: 0 },
    uTall: { value: 1 },
    uPeak: { value: 0.3 },
    uLift: { value: 0 },
    uBase: { value: 0 },
    uSpan: { value: 0.3 },
    uRipple: { value: new THREE.Vector2() },
  }, 10, true);

  // --- The phone and what comes out of it ---
  const holder = new THREE.Group();
  scene.add(holder);
  const { group: phone, screen } = createPhone(screens.materials[0]);
  holder.add(phone);
  const disc = createDisc(screens.print);
  const cassette = createCassette(compact ? 1.6 : 2.4);
  const tiles = createTiles(screens.covers);
  holder.add(disc.group, cassette.group, ...tiles);
  disc.setFinish(screens.finish());
  cassette.setSong(0);

  const pose = { x: 0, y: 0, h: 0.8, rx: 0, ry: 0, rz: 0, design: 0, glow: 0.5, arc: 1, tiles: 0, disc: 0, tape: 0, rise: 0 };
  const page = { paper: 1e5, floor: 1e5, tall: 1000, hill: 0 };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, footer: 0.32, lift: 0.5 };
  const mood = new THREE.Vector3(...rgb('#0c0b11'));
  const target = new THREE.Vector3();
  const slots = new Map(tiles.map((tile, i) => [tile, i]));
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let width = 1;
  let height = 1;
  let aspect = 1;
  let ratio = 1;
  let limit = Math.min(devicePixelRatio, 2);
  let wave = -99;
  let ripple = -99;
  let time = 0;
  let last = 0;
  let running = false;
  let slow = 0;
  let frames = 0;
  const listeners = { song: [], frame: [] };

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    aspect = width / height;
    ratio = limit;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    shared.uRes.value.set(width, height);
    shared.uDpr.value = renderer.domElement.height / height;
  }

  const design = () => ((Math.round(pose.design) % 3) + 3) % 3;

  function moodFor(which) {
    const song = songs[screens.state.song];
    if (which === 1) return rgb('#1b1b1e');
    if (which === 2) return rgb(room(song));
    return pose.arc > 0.5 ? rgb('#0c0b11') : rgb(song.glow).map((v) => v * 0.42);
  }

  function frame(stamp) {
    if (!running) return;
    requestAnimationFrame(frame);
    const elapsed = last ? (stamp - last) / 1000 : 0.016;
    last = stamp;
    const dt = Math.min(elapsed, 0.05);
    time += dt;
    // A phone that cannot keep up gets fewer pixels, never fewer frames.
    if (elapsed < 0.25 && ++frames > 40) {
      slow = slow * 0.95 + elapsed * 0.05;
      if (slow > 0.024 && limit > 1) {
        limit = Math.max(1, limit - 0.25);
        frames = slow = 0;
        resize();
      }
    }
    for (const listen of listeners.frame) listen(dt, time);

    pointer.sx = ease(pointer.sx, pointer.x, dt, 5);
    pointer.sy = ease(pointer.sy, pointer.y, dt, 5);

    const tall = pose.h * VIEW;
    const float = still ? 0 : 1;
    const seen = pose.y - pose.rise;
    holder.position.set(pose.x * VIEW * aspect, seen * VIEW + float * Math.sin(time * 0.9) * 0.05, 0);
    holder.scale.setScalar(tall);
    phone.rotation.set(
      pose.rx + float * (pointer.sy * 0.10 + Math.sin(time * 0.7) * 0.012),
      pose.ry + float * (pointer.sx * 0.22 + Math.sin(time * 0.5) * 0.025),
      pose.rz
    );
    const near = Math.abs(seen) < 0.5 + pose.h * 0.75;
    holder.visible = near;

    const which = design();
    screen.material = screens.materials[which];
    const blend = screens.update(time, dt, pose.h * height * ratio * PHONE.screenWidth);

    if (near) {
      const spread = compact ? 0.86 : 1;
      let slot = 0;
      for (const [tile] of slots) {
        const current = tile.userData.song === screens.state.song;
        const place = current ? null : [[-0.45, 0.29, -0.16, 0.5, 0.21], [0.42, 0.05, -0.2, -0.5, 0.19], [-0.4, -0.27, 0.2, 0.42, 0.17]][slot++];
        const shown = place ? pose.tiles : 0;
        const at = tile.userData.at ?? (tile.userData.at = { x: 0, y: 0, z: -0.1, s: 0, r: 0 });
        const speed = still ? 60 : 7;
        at.x = ease(at.x, place ? place[0] * spread * shown : 0, dt, speed);
        at.y = ease(at.y, place ? place[1] * shown : 0.1, dt, speed);
        at.z = ease(at.z, place ? place[2] : 0.06, dt, speed);
        at.s = ease(at.s, place ? place[4] * Math.min(shown * 1.6, 1) : 0, dt, speed);
        at.r = ease(at.r, place ? place[3] : 0, dt, speed);
        tile.visible = at.s > 0.004;
        const bob = float * Math.sin(time * 0.8 + tile.userData.song * 2.1) * 0.012;
        tile.position.set(at.x + pointer.sx * at.z * 0.12, at.y + bob, at.z);
        tile.scale.setScalar(Math.max(at.s, 0.001));
        tile.rotation.set(pointer.sy * 0.12, at.r * 0.75 + pointer.sx * 0.2, at.r * -0.14);
      }

      disc.group.visible = pose.disc > 0.01;
      if (disc.group.visible) {
        const out = pose.disc;
        disc.group.position.set((compact ? 0.28 : 0.33 * Math.min(1, aspect / 1.6)) * out, 0.10 + 0.06 * out, -0.075 - 0.05 * out);
        disc.group.scale.setScalar(0.25);
        disc.group.rotation.set(0.12 + pointer.sy * 0.16, -0.34 * out + pointer.sx * 0.3, 0);
        disc.uniforms.uAngle.value = screens.materials[1].uniforms.uAngle.value;
        disc.uniforms.uLight.value = pointer.sx * 0.5 + Math.sin(time * 0.4) * 0.12 * float + out * 0.8;
        disc.uniforms.uPx.value = 0.25 * pose.h * height * ratio;
        disc.setFinish(screens.finish());
      }

      cassette.group.visible = pose.tape > 0.01;
      if (cassette.group.visible) {
        const out = pose.tape;
        cassette.group.scale.setScalar(0.107 * Math.min(out * 1.25, 1));
        cassette.group.position.set((compact ? -0.25 : -0.37) * out, -0.12 - 0.13 * out + float * Math.sin(time * 0.8 + 1) * 0.008, 0.02 + 0.2 * out);
        cassette.group.rotation.set(-0.16 + pointer.sy * 0.15, 0.42 * out + pointer.sx * 0.3, 0.12 * out + (1 - out) * 1.2);
        for (const [i, reel] of cassette.reels.entries()) reel.rotation.z = -screens.materials[2].uniforms.uAngle.value * (i ? 1.13 : 0.8);
      }
    }

    // --- The room ---
    const u = back.material.uniforms;
    target.set(...moodFor(which));
    mood.lerp(target, 1 - Math.exp(-dt * 5));
    u.uMood.value.copy(mood);
    u.uGlow.value = pose.glow;
    u.uArc.value = pose.arc * Math.min(1, Math.max(0, 1 - pose.rise * 0.7));
    u.uCoverA.value = screens.covers[screens.state.previous].soft;
    u.uCoverB.value = screens.covers[screens.state.song].soft;
    u.uCoverMix.value = blend;
    const cx = (pose.x + 0.5) * width;
    const cy = (0.5 - seen) * height;
    u.uPhone.value.set(cx, cy, pose.h * height, pose.rz);
    u.uTurned.value = Math.max(Math.abs(Math.cos(pose.ry)), 0.12);
    u.uPaper.value = page.paper;
    const s = time - wave;
    const far = Math.hypot(width, height) + 420;
    const t = Math.min(Math.max((s - 0.18) / 1.5, 0), 1);
    u.uWave.value.set(cx, cy, (1 - (1 - t) ** 1.7) * far, still || t <= 0 || t >= 1 ? 0 : 0.6 * Math.min(t / 0.08, 1) * (1 - t) ** 0.9);

    // --- The footer ---
    const h = hill.material.uniforms;
    hill.visible = page.floor - page.tall < height;
    if (hill.visible) {
      const age = time - ripple;
      h.uFloor.value = page.floor;
      h.uTall.value = page.tall;
      h.uSpan.value = compact ? 0.5 : 0.27;
      h.uPeak.value = ease(h.uPeak.value, pointer.footer, dt, still ? 60 : 3.2);
      h.uLift.value = ease(h.uLift.value, page.hill * (0.10 + 0.20 * pointer.lift), dt, 4);
      h.uBase.value = -0.05 + page.hill * (compact ? 0.80 : 0.69);
      h.uRipple.value.set(age, still ? 0 : 0.035 * Math.exp(-age * 1.8));
    }
    shared.uTime.value = still ? 0 : time;
    renderer.render(scene, camera);
  }

  /** What is under the pointer: a cover, or a point on the phone's screen in the app's units. */
  function hit(x, y) {
    if (!holder.visible) return null;
    mouse.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    raycaster.setFromCamera(mouse, camera);
    const found = raycaster.intersectObjects([screen, ...tiles.filter((tile) => tile.visible), ...(cassette.group.visible ? [cassette.group] : [])], true)[0];
    if (!found) return null;
    if (found.object === screen) return { x: found.uv.x * W, y: (1 - found.uv.y) * H, design: design() };
    let node = found.object;
    while (node.parent !== holder) node = node.parent;
    return node === cassette.group ? { tape: true } : { song: node.userData.song };
  }

  function play(index, source) {
    if (!screens.play(index, source, !still)) return;
    cassette.setSong(screens.state.song);
    wave = time;
    for (const listen of listeners.song) listen(songs[screens.state.song], screens.state.song);
  }

  resize();
  return {
    renderer,
    pose,
    page,
    pointer,
    screens,
    resize,
    hit,
    play,
    next: (source) => play(screens.state.song + 1, source),
    previous: (source) => play(screens.state.song - 1, source),
    seek: (fraction) => { screens.state.position = Math.min(Math.max(fraction, 0), 0.998) * DURATION; },
    entrance() {
      if (still) return;
      screens.wave();
      wave = time;
    },
    ripple: () => { ripple = time; },
    peak: () => hill.material.uniforms,
    on: (name, listen) => listeners[name].push(listen),
    size: () => ({ width, height }),
    start() {
      if (running) return;
      running = true;
      last = 0;
      requestAnimationFrame(frame);
    },
    stop() { running = false; },
  };
}
