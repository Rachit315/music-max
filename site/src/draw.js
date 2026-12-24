// The still parts of each lock screen, drawn with the same measurements the app uses.
// Everything is laid out in the app's design units: 402 x 874.
import { ARTIST, mix, room, songs } from './songs.js';

export const W = 402;
export const H = 874;
const SANS = '"Neue Montreal", system-ui, sans-serif';
const at = (index) => songs[((index % songs.length) + songs.length) % songs.length];

export const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const clock = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};
const date = (options) => new Date().toLocaleDateString('en-GB', options).replace(',', '');

function text(c, value, x, y, font, color, align = 'left', spacing = '0px') {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.letterSpacing = spacing;
  c.fillText(value, x, y);
}

function box(c, x, y, w, h, r, color) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}

function glyph(c, name, x, y, size, color) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.fillStyle = c.strokeStyle = color;
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = 1.7;
  const triangle = (from, to) => {
    c.beginPath();
    c.moveTo(from, 5);
    c.lineTo(to, 12);
    c.lineTo(from, 19);
    c.closePath();
    c.fill();
    c.stroke();
  };
  if (name === 'next') { triangle(2, 11.6); triangle(12, 21.6); }
  if (name === 'previous') { triangle(22, 12.4); triangle(12, 2.4); }
  if (name === 'play') triangle(6.5, 19.5);
  if (name === 'pause') { box(c, 5.6, 4.2, 4.4, 15.6, 1.2, color); box(c, 14, 4.2, 4.4, 15.6, 1.2, color); }
  if (name === 'stop') box(c, 5.5, 5.5, 13, 13, 1.4, color);
  if (name === 'modes') {
    c.beginPath();
    c.roundRect(3, 6, 10.5, 14.5, 2.6);
    c.moveTo(9, 3.4);
    c.lineTo(18, 3.4);
    c.quadraticCurveTo(20.8, 3.4, 20.8, 6.2);
    c.lineTo(20.8, 17.6);
    c.stroke();
  }
  if (name === 'settings') {
    for (const [row, knob] of [[6, 15.5], [12, 8.5], [18, 14]]) {
      c.beginPath();
      c.moveTo(3, row);
      c.lineTo(knob - 2.6, row);
      c.moveTo(knob + 2.6, row);
      c.lineTo(21, row);
      c.moveTo(knob + 2.4, row);
      c.arc(knob, row, 2.4, 0, 7);
      c.stroke();
    }
  }
  c.restore();
}

/** Only the clock: the wave bends it, so it lives inside the shader's scene. */
export function drawClock(c) {
  text(c, clock(), W / 2, 167, '144px Tanker', '#fff', 'center');
}

export function drawAlbum(c, index, playing) {
  const song = at(index);
  text(c, date({ weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 50, `500 16px ${SANS}`, 'rgba(255,255,255,.96)', 'center');
  text(c, song.title, 200.5, 675, `500 17px ${SANS}`, '#fff', 'center');
  text(c, ARTIST, 200.5, 696, `400 16px ${SANS}`, 'rgba(255,255,255,.86)', 'center');
  glyph(c, 'modes', 52, 750, 25, '#fff');
  glyph(c, 'previous', 126, 750, 38, '#fff');
  glyph(c, playing ? 'pause' : 'play', 200, 750, 42, '#fff');
  glyph(c, 'next', 273, 750, 38, '#fff');
  glyph(c, 'settings', 346, 750, 25, '#fff');
  text(c, 'Swipe up to unlock', W / 2, 838, `400 13px ${SANS}`, 'rgba(255,255,255,.88)', 'center');
}

/** Elapsed and remaining time, on their own small strip because they change every second. */
export function drawTimes(c, seconds, total) {
  text(c, formatTime(seconds), 0, 14, `500 11.5px ${SANS}`, '#fff');
  text(c, `−${formatTime(total - seconds)}`, 328, 14, `500 11.5px ${SANS}`, '#fff', 'right');
}

export const DISC = { x: 201, y: 269.2, r: 159.6, small: 30.5, row: 721.3, first: 62.5, step: 72 };

export function drawDisc(c, index, playing, images) {
  const song = at(index);
  const ink = '#f4f4f6';
  const soft = '#a3a3a8';
  // Everything is opaque except the well and the tray, where the shader draws the discs.
  c.beginPath();
  c.rect(0, 0, W, H);
  c.roundRect(26.5, 95.6, 349, 349, 13);
  c.roundRect(16, 672.8, 370, 118, 24);
  c.fillStyle = '#2c2c2e';
  c.fill('evenodd');
  c.beginPath();
  c.roundRect(17.5, 86.6, 367, 367, 24);
  c.roundRect(26.5, 95.6, 349, 349, 13);
  c.fillStyle = '#111113';
  c.fill('evenodd');

  text(c, clock(), 34, 57, `500 22px ${SANS}`, ink);
  const wide = c.measureText(clock()).width;
  text(c, date({ weekday: 'short', day: 'numeric', month: 'short' }), 44 + wide, 57, `400 14px ${SANS}`, soft);
  glyph(c, 'settings', 360, 51, 21, soft);

  const shade = c.createLinearGradient(0, 444.6, 0, 326);
  shade.addColorStop(0, '#1a191ff2');
  shade.addColorStop(0.48, '#1a191fc4');
  shade.addColorStop(1, '#1a191f00');
  box(c, 26.5, 326, 349, 118.6, [0, 0, 13, 13], shade);
  text(c, song.title, 41.5, 391, `500 17px ${SANS}`, '#fff');
  text(c, song.album, 41.5, 410, `400 13px ${SANS}`, '#d4d4d8');
  text(c, ARTIST, 41.5, 428, `400 13px ${SANS}`, '#d4d4d8');
  c.save();
  c.beginPath();
  c.roundRect(303, 372, 57, 57, 8);
  c.clip();
  c.drawImage(images[songs.indexOf(song)], 303, 372, 57, 57);
  c.restore();

  c.globalAlpha = 0.35;
  for (let i = 0; i < 41; i++) box(c, 40 + i * 8.02, 502, 1, i % 5 ? 4 : 7, 0, soft);
  c.globalAlpha = 1;
  box(c, 40, 495, 322, 3, 2, '#111113');
  box(c, 40, 495, 96, 3, 2, '#5d5d62');
  box(c, 135, 490, 3, 13, 1.5, ink);
  text(c, '1:04', 40, 530, '12px "Courier Prime"', soft);
  text(c, '-2:30', 362, 530, '12px "Courier Prime"', soft, 'right');

  box(c, 40, 557, 322, 62, 13, '#262628');
  box(c, 42, 559, 318, 58, 11, '#2f2f31');
  box(c, 146.7, 557, 2, 62, 0, '#262628');
  box(c, 253.3, 557, 2, 62, 0, '#262628');
  glyph(c, 'previous', 94, 588, 23, ink);
  glyph(c, playing ? 'pause' : 'play', 201, 588, 23, ink);
  glyph(c, 'next', 308, 588, 23, ink);

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#';
  const first = letters.indexOf(song.title[0]);
  for (let i = 0; i < 27; i++) {
    text(c, letters[i], 28 + (i + 0.5) * 12.81, 662, `500 11px ${SANS}`, i === first ? soft : '#5d5d62', 'center');
  }
  box(c, 27 + (first + 0.5) * 12.81, 649, 2, 17, 1, '#e8e337');

  c.save();
  c.beginPath();
  c.roundRect(16, 672.8, 370, 118, 24);
  c.clip();
  for (let i = 0; i < 5; i++) {
    const item = at(index + i);
    const x = 32 + 72 * i;
    c.save();
    c.beginPath();
    c.arc(x + 48, 740.8, 14, 0, 7);
    c.fillStyle = '#151517';
    c.fill();
    c.beginPath();
    c.arc(x + 48, 740.8, 12, 0, 7);
    c.clip();
    c.drawImage(images[songs.indexOf(item)], x + 36, 728.8, 24, 24);
    c.restore();
    const name = item.title.length > 10 ? `${item.title.slice(0, 9)}…` : item.title;
    text(c, name, x + 30.5, 770, `${i ? 400 : 500} 11.5px ${SANS}`, i ? '#b9b9be' : '#e8e337', 'center');
  }
  c.restore();
  text(c, 'Swipe up to unlock', W / 2, 844, `400 13px ${SANS}`, '#8b8b90', 'center');
  glyph(c, 'modes', 360, 840, 21, soft);
}

/** What is printed on a disc. The canvas spans the whole disc and turns with it. */
export function drawPrint(c, size) {
  const r = size / 2;
  c.translate(r * 1.62, r);
  c.rotate((-8 * Math.PI) / 180);
  const ink = 'rgba(24,24,28,.8)';
  c.strokeStyle = ink;
  c.lineWidth = r * 0.009;
  c.font = `900 ${r * 0.155}px ${SANS}`;
  c.textAlign = 'center';
  c.strokeText('max', 0, r * 0.045);
  text(c, 'MUSIC', 0, -r * 0.088, `500 ${r * 0.036}px ${SANS}`, ink, 'center', `${r * 0.006}px`);
  text(c, 'DIGITAL AUDIO', 0, r * 0.108, `500 ${r * 0.036}px ${SANS}`, ink, 'center', `${r * 0.006}px`);
}

const REELS = [129, 311];

function reel(c, x, tint) {
  c.beginPath();
  c.arc(x, 108, 28, 0, 7);
  c.fillStyle = '#fff';
  c.fill();
  c.save();
  c.translate(x, 108);
  c.fillStyle = tint;
  for (let i = 0; i < 8; i++) {
    c.fillRect(-2.4, -29, 4.8, 12);
    c.rotate(Math.PI / 4);
  }
  c.restore();
}

/** One cassette on its 440 x 280 grid. `shell` off leaves the parts the 3D body provides. */
export function drawCassette(c, title, tint, { shell = true, reels = true } = {}) {
  const dark = mix(tint, '#000000', 0.34);
  const deep = mix(tint, '#000000', 0.48);
  const paper = '#eeeff5';
  const screw = (x, y) => {
    c.beginPath();
    c.arc(x, y, 7.5, 0, 7);
    c.moveTo(x - 3.5, y - 3.5);
    c.lineTo(x + 3.5, y + 3.5);
    c.strokeStyle = dark;
    c.lineWidth = 3;
    c.stroke();
  };
  if (shell) {
    box(c, 2, 0, 436, 200, 14, tint);
    box(c, 0, 188, 440, 88, 14, tint);
    box(c, 14, 0.3, 412, 1.5, 0, mix(tint, '#ffffff', 0.1));
  }
  for (const [x, y] of [[20, 14], [420, 14], [20, 262], [420, 262]]) screw(x, y);
  box(c, 29, 24, 383, 165, 13, dark);
  box(c, 29, 21, 383, 162, 12, paper);
  box(c, 45, 31, 26, 26, 5, '#18181c');
  text(c, 'A', 58, 51, '19px Audiowide', paper, 'center');
  text(c, title, 83, 50, '17px Audiowide', '#18181c');
  box(c, 90, 71, 260, 75, 13, tint);
  box(c, 170, 84, 100, 49, 0, paper);
  c.save();
  c.beginPath();
  c.rect(170, 84, 100, 49);
  c.clip();
  c.fillStyle = deep;
  for (const [x, r] of [[129, 75.6], [311, 53.2]]) {
    c.beginPath();
    c.arc(x, 108, r, 0, 7);
    c.fill();
  }
  c.restore();
  if (reels) for (const x of REELS) reel(c, x, tint);
  c.beginPath();
  c.moveTo(98, 212);
  c.lineTo(342, 212);
  c.quadraticCurveTo(346, 212, 347, 216);
  c.lineTo(360, 276);
  c.lineTo(80, 276);
  c.lineTo(93, 216);
  c.quadraticCurveTo(94, 212, 98, 212);
  c.closePath();
  c.fillStyle = mix(tint, '#000000', 0.06);
  c.strokeStyle = dark;
  c.lineWidth = 3;
  c.fill();
  c.stroke();
  screw(220, 239);
  c.fillStyle = '#fff';
  for (const [x, y, r] of [[124, 260, 10], [163, 254, 8], [277, 254, 8], [316, 260, 10]]) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
}

/** One reel on its own, 58 units wide, for the 3D cassette. */
export function drawReel(c, tint) {
  c.translate(-129 + 29, -108 + 29);
  reel(c, 129, tint);
}

const TAPE = 251 / 440;
// Centre and radius of each turning reel, in screen units. The shader spins these.
export const SCREEN_REELS = [
  [75 + 129 * TAPE, 195 + 108 * TAPE, 28.8 * TAPE],
  [75 + 311 * TAPE, 195 + 108 * TAPE, 28.8 * TAPE],
  [27 + (129 * 118) / 440, 698 + (108 * 118) / 440, (28.8 * 118) / 440],
  [27 + (311 * 118) / 440, 698 + (108 * 118) / 440, (28.8 * 118) / 440],
];

export function drawTape(c, index, playing) {
  const song = at(index);
  const ink = '#f1e6b8';
  const soft = 'rgba(241,230,184,.72)';
  const mono = (size) => `${size}px "Courier Prime"`;
  box(c, 0, 0, W, H, 0, room(song));
  text(c, clock(), 24, 74, '30px Doto', ink);
  const wide = c.measureText(clock()).width;
  text(c, date({ weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase(), 36 + wide, 74, mono(14), soft);
  text(c, 'TRACKS', 24, 133, '46px Doto', ink, 'left', '1px');
  text(c, 'Songs in your queue', 24, 160, mono(16), soft);

  [0, 1].forEach((offset) => {
    const item = at(index + offset);
    const x = 75 + offset * 271;
    const y = offset ? 203 : 195;
    c.save();
    c.translate(x, y);
    c.scale(TAPE, TAPE);
    drawCassette(c, item.title, item.tint);
    c.restore();
    box(c, x, 377, 251, 90, 18, 'rgba(255,255,255,.1)');
    box(c, x + 1, 378, 249, 88, 17, room(song));
    box(c, x + 1, 378, 249, 88, 17, 'rgba(255,255,255,.045)');
    for (const row of [1, 2, 3]) box(c, x + 1, 388 + row * 22, 249, 1, 0, 'rgba(255,255,255,.1)');
    const lines = offset ? [`By ${ARTIST}. Tap the`, 'tape to play it.'] : [`By ${ARTIST}, from`, `${item.album}.`];
    lines.forEach((line, i) => text(c, line, x + 16, 404 + i * 22, mono(14), ink));
    text(c, offset ? 'UP NEXT' : 'NOW IN THE DECK', x + 9, 490, mono(13), 'rgba(241,230,184,.85)');
  });

  c.save();
  c.shadowColor = 'rgba(0,0,0,.35)';
  c.shadowBlur = 24;
  box(c, 0, 684, W, 190, [22, 22, 0, 0], '#bab9b2');
  c.restore();
  c.save();
  c.beginPath();
  c.roundRect(27, 698, 118, 56, 3);
  c.clip();
  c.translate(27, 698);
  c.scale(118 / 440, 118 / 440);
  drawCassette(c, song.title, song.tint);
  c.restore();
  const key = (x, name, main) => {
    const w = main ? 52 : 46;
    const y = main ? 696 : 698;
    box(c, x, y, w, main ? 54 : 51, 7, main ? '#6b2003' : '#0c0b0a');
    box(c, x, y + (main && playing ? 2 : 0), w, main ? 50 : 47, 7, main ? (playing ? '#8a2c05' : '#ad3806') : '#1f1e1c');
    glyph(c, name, x + w / 2, y + 24 + (main ? 2 : 0), 19, '#e6dfd3');
  };
  key(161, 'previous');
  key(215, playing ? 'pause' : 'play', true);
  key(275, 'next');
  key(329, 'stop');
  text(c, '1:04', 26, 780, mono(13), '#3f3e39');
  text(c, '-2:30', 376, 780, mono(13), '#3f3e39', 'right');
  box(c, 68, 773, 260, 6, 3, '#8f8e86');
  box(c, 68, 773, 78, 6, 3, '#1f1e1c');
  box(c, 141.5, 767, 9, 18, 3, '#ad3806');
  box(c, 118, 797, 112, 36, 18, '#e6e5df');
  glyph(c, 'modes', 141, 815, 16, '#1d1c1a');
  text(c, 'Cassette', 157, 820, `500 14px ${SANS}`, '#1d1c1a');
  box(c, 238, 797, 46, 36, 18, '#e6e5df');
  glyph(c, 'settings', 261, 815, 16, '#1d1c1a');
  text(c, 'SWIPE UP TO UNLOCK', W / 2, 856, mono(11), '#5c5b55', 'center');
}
