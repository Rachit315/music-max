import * as THREE from 'three';

import albumFrag from './shaders/album.frag?raw';
import discGlsl from './shaders/disc.glsl?raw';
import discsFrag from './shaders/discs.frag?raw';
import finish from './shaders/finish.glsl?raw';
import vertex from './shaders/screen.vert?raw';
import stageGlsl from './shaders/stage.glsl?raw';
import tapeFrag from './shaders/tape.frag?raw';
import { DISC, drawAlbum, drawClock, drawDisc, drawPrint, drawTape, drawTimes, H, SCREEN_REELS, W } from './draw.js';
import { DURATION, finishes, oklab, PALETTE, rgb, songs } from './songs.js';

const vec3s = (list) => list.map((v) => new THREE.Vector3(...v));

// The app's timing for the song-change wave (StageView.kt).
const TRAVEL = 1.25;
const RIM_FADE = 0.7;

export function canvasTexture(width, height, scale, draw, premultiply = false) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.premultiplyAlpha = premultiply;
  texture.anisotropy = 8;
  texture.redraw = (paint = draw) => {
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    context.save();
    paint(context);
    context.restore();
    texture.needsUpdate = true;
  };
  if (draw) texture.redraw();
  return texture;
}

/** Two copies of a drawing, so one song can fade into the next. */
class Pair {
  constructor(scale, draw, premultiply) {
    this.draw = draw;
    this.sides = [0, 1].map(() => canvasTexture(W, H, scale, null, premultiply));
    this.uniforms = { uTextA: { value: this.sides[0] }, uTextB: { value: this.sides[1] }, uTextMix: { value: 1 } };
  }

  show(...song) {
    this.sides.reverse();
    this.uniforms.uTextA.value = this.sides[0];
    this.uniforms.uTextB.value = this.sides[1];
    this.sides[1].redraw((c) => this.draw(c, ...song));
  }

  refresh(...song) {
    this.sides[1].redraw((c) => this.draw(c, ...song));
  }
}

function loadCover(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

function coverTextures(image) {
  const art = new THREE.Texture(image);
  art.flipY = false;
  art.anisotropy = 4;
  art.needsUpdate = true;
  // A tiny blurred copy: the moving background colours come from it.
  const small = document.createElement('canvas');
  small.width = small.height = 48;
  const c = small.getContext('2d');
  c.drawImage(image, 0, 0, 8, 8);
  c.imageSmoothingQuality = 'high';
  c.drawImage(small, 0, 0, 8, 8, 0, 0, 48, 48);
  const soft = new THREE.CanvasTexture(small);
  soft.flipY = false;
  soft.generateMipmaps = false;
  soft.minFilter = THREE.LinearFilter;
  return { image, art, soft };
}

export async function createScreens(scale) {
  const covers = (await Promise.all(songs.map((song) => loadCover(song.cover)))).map(coverTextures);
  const images = covers.map((cover) => cover.image);

  const clock = canvasTexture(W, H, scale * 0.75, drawClock);
  const times = canvasTexture(328, 20, 2, null);
  const print = canvasTexture(512, 512, 1, (c) => drawPrint(c, 512));

  const albumText = new Pair(scale, drawAlbum);
  const discText = new Pair(scale, (c, index, playing) => drawDisc(c, index, playing, images), true);
  const tapeText = new Pair(scale, drawTape);

  const material = (fragmentShader, uniforms) =>
    new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, transparent: true });

  const album = material(`${stageGlsl}\n${finish}\n${albumFrag}`, {
    ...albumText.uniforms,
    uSize: { value: new THREE.Vector2(W, H) },
    uPx: { value: 1 },
    uTime: { value: 0 },
    uTurn: { value: new THREE.Vector2(1, 0) },
    uClockEnd: { value: 215 },
    uFlow: { value: 1 },
    uArtA: { value: covers[0].art },
    uArtB: { value: covers[0].art },
    uSoftA: { value: covers[0].soft },
    uSoftB: { value: covers[0].soft },
    uClock: { value: clock },
    uArtLod: { value: 0 },
    uClockLod: { value: 0 },
    uSoftPx: { value: 1 },
    uCard: { value: new THREE.Vector4(21, 180, 360, 360) },
    uCardRadius: { value: 20 },
    uCardBorder: { value: 4 },
    uPanel: { value: new THREE.Vector4(19, 646, 363, 140) },
    uPanelRadius: { value: 32 },
    uRefraction: { value: 1 },
    uFrost: { value: 0.14 },
    uPress: { value: new THREE.Vector3() },
    uWaveOn: { value: 0 },
    uSource: { value: new THREE.Vector2(273, 750) },
    uRadius: { value: 0 },
    uEnergy: { value: 0 },
    uGlow: { value: 0 },
    uRim: { value: 0 },
    uWaveTime: { value: 0 },
    uPal: { value: vec3s(PALETTE.map(oklab)) },
    uTimes: { value: times },
    uProgress: { value: 0.3 },
    uGrow: { value: 1 },
    uBeat: { value: 0 },
  });

  const constants = `#define DISC_X ${DISC.x}.0\n#define DISC_Y ${DISC.y}\n#define DISC_R ${DISC.r}\n#define DISC_SMALL ${DISC.small}\n#define DISC_ROW ${DISC.row}\n#define DISC_FIRST ${DISC.first}\n#define DISC_STEP ${DISC.step}.0\n`;
  const lows = vec3s(finishes.map((item) => rgb(item.low)));
  const highs = vec3s(finishes.map((item) => rgb(item.high)));
  const kinds = finishes.map((item) => new THREE.Vector2(item.foil, item.gloss));
  const disc = material(`${constants}${discGlsl}\n${finish}\n${discsFrag}`, {
    ...discText.uniforms,
    uPrintTex: { value: print },
    uPx: { value: 1 },
    uAngle: { value: 0.3 },
    uDrop: { value: 1 },
    uLows: { value: lows },
    uHighs: { value: highs },
    uKinds: { value: kinds },
    uMain: { value: 0 },
    uTray: { value: [0, 1, 2, 3, 4] },
  });

  const tape = material(`${finish}\n${tapeFrag}`, {
    ...tapeText.uniforms,
    uAngle: { value: 0 },
    uReels: { value: vec3s(SCREEN_REELS) },
  });

  const materials = [album, disc, tape];
  const state = { song: 0, previous: 0, playing: true, position: 64, finish: null, waveAt: -99, changedAt: -99, pace: 1, press: 0, pressTo: 0, second: -1 };
  let now = 0;

  const finishOf = (index) => songs[index % songs.length].finish;
  const applyFinish = () => {
    disc.uniforms.uMain.value = state.finish ?? finishOf(state.song);
    disc.uniforms.uTray.value = [0, 1, 2, 3, 4].map((i) => (i === 0 ? disc.uniforms.uMain.value : finishOf(state.song + i)));
  };
  const pairs = [albumText, discText, tapeText];
  for (const pair of pairs) pair.refresh(0, true);
  applyFinish();

  return {
    materials,
    covers,
    state,
    print,

    /** Changes the song. `source` is where on the screen the wave starts. */
    play(index, source = [273, 750], wave = true) {
      const next = ((index % songs.length) + songs.length) % songs.length;
      if (next === state.song) return false;
      state.previous = state.song;
      state.song = next;
      state.position = 0;
      state.playing = true;
      state.finish = null;
      state.changedAt = now;
      state.waveAt = wave ? now : -99;
      const u = album.uniforms;
      u.uArtA.value = covers[state.previous].art;
      u.uSoftA.value = covers[state.previous].soft;
      u.uArtB.value = covers[next].art;
      u.uSoftB.value = covers[next].soft;
      u.uSource.value.set(...source);
      for (const pair of pairs) pair.show(next, state.playing);
      applyFinish();
      return true;
    },

    /** Plays the wave over the same song, for the entrance. */
    wave(source = [201, 750]) {
      const u = album.uniforms;
      u.uArtA.value = u.uArtB.value;
      u.uSoftA.value = u.uSoftB.value;
      u.uSource.value.set(...source);
      state.waveAt = now;
    },

    toggle() {
      state.playing = !state.playing;
      for (const pair of pairs) pair.refresh(state.song, state.playing);
    },

    setFinish(index) {
      state.finish = index;
      state.changedAt = now;
      applyFinish();
    },

    finish: () => disc.uniforms.uMain.value,

    press(x, y, down) {
      album.uniforms.uPress.value.set(x, y, state.press);
      state.pressTo = down ? 1 : 0;
    },

    /** `pixels` is how wide the screen is on the page, in device pixels. */
    update(time, dt, pixels) {
      now = time;
      const px = Math.max(pixels / W, 0.2);
      state.pace += ((state.playing ? 1 : 0) - state.pace) * (1 - Math.exp(-dt * 2.5));
      state.press += (state.pressTo - state.press) * (1 - Math.exp(-dt * 14));
      if (state.playing) state.position = (state.position + dt) % DURATION;

      const u = album.uniforms;
      u.uTime.value += dt * state.pace;
      const turn = 0.35 * Math.sin(u.uTime.value * 0.11);
      u.uTurn.value.set(Math.cos(turn), Math.sin(turn));
      u.uBeat.value += dt * state.pace;
      u.uProgress.value = state.position / DURATION;
      u.uPx.value = px;
      u.uArtLod.value = Math.max(Math.log2(600 / (360 * px)), 0);
      u.uClockLod.value = Math.max(Math.log2(clock.image.width / (W * px)), 0);
      u.uPress.value.z = state.press;
      const second = Math.floor(state.position);
      if (second !== state.second) {
        state.second = second;
        times.redraw((c) => drawTimes(c, second, DURATION));
      }

      const s = time - state.waveAt;
      const reach = Math.hypot(Math.max(u.uSource.value.x, W - u.uSource.value.x), Math.max(u.uSource.value.y, H - u.uSource.value.y)) + 340;
      const t = Math.min(Math.max(s / TRAVEL, 0), 1);
      const rim = 1 - Math.min(Math.max((s - TRAVEL * 0.75) / RIM_FADE, 0), 1);
      u.uWaveOn.value = s < TRAVEL * 0.75 + RIM_FADE ? 1 : 0;
      u.uRadius.value = (1 - (1 - t) ** 1.75) * reach - 30;
      u.uEnergy.value = Math.min(t / 0.1, 1) * (1 - t) ** 0.45;
      u.uGlow.value = 0.92 * Math.min(t / 0.08, 1) * (1 - t) ** 0.6;
      u.uRim.value = 0.82 * rim * rim;
      u.uWaveTime.value = s * 1.6;

      const since = time - state.changedAt;
      const fade = Math.min(Math.max((since - 0.06) / 0.42, 0), 1);
      const eased = 1 - (1 - fade) ** 3;
      for (const pair of pairs) pair.uniforms.uTextMix.value = eased;

      disc.uniforms.uPx.value = px;
      disc.uniforms.uAngle.value = (disc.uniforms.uAngle.value + (dt * state.pace * Math.PI * 2) / 7) % (Math.PI * 2);
      disc.uniforms.uDrop.value = 1 - (1 - Math.min(since / 0.55, 1)) ** 4;
      tape.uniforms.uAngle.value += dt * state.pace * 1.65;
      return eased;
    },

    /** Fonts and the clock can arrive or change later. */
    redraw() {
      clock.redraw();
      print.redraw();
      for (const pair of pairs) pair.refresh(state.song, state.playing);
    },
  };
}
