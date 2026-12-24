// The app's own preview songs. Their covers were made for Music Max.
export const songs = [
  { title: 'Golden Hour', album: 'First Light', cover: './covers/1.jpg', tint: '#824b2f', glow: '#7a2f6e', finish: 4 },
  { title: 'Deep Water', album: 'Tides', cover: './covers/2.jpg', tint: '#17535f', glow: '#0d5a63', finish: 2 },
  { title: 'Night Arches', album: 'After Dark', cover: './covers/3.jpg', tint: '#45309a', glow: '#3a249c', finish: 1 },
  { title: 'Amber Room', album: 'Slow Burn', cover: './covers/4.jpg', tint: '#8a4413', glow: '#8a3d0c', finish: 3 },
];
export const ARTIST = 'Music Max';
export const DURATION = 214;

export const PALETTE = ['#ff4d6d', '#ffb02e', '#3ddc97', '#3d8bff', '#b45cff'];

// Same numbers as DiscView.kt: low, high, foil, gloss.
export const finishes = [
  { name: 'Silver', low: '#3d3c3f', high: '#f4f2f4', foil: 0.05, gloss: 1 },
  { name: 'Rainbow', low: '#5c5f66', high: '#f1f2f4', foil: 0.62, gloss: 1 },
  { name: 'Ocean', low: '#06213f', high: '#2fb4f2', foil: 0.22, gloss: 1.2 },
  { name: 'Gold', low: '#6b4208', high: '#ffd873', foil: 0.1, gloss: 1.1 },
  { name: 'Crimson', low: '#43030a', high: '#ff4636', foil: 0.08, gloss: 1.3 },
  { name: 'Violet', low: '#1c0b52', high: '#a98bff', foil: 0.3, gloss: 1.25 },
];

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const rgb = (hex) => parse(hex).map((v) => v / 255);
export const mix = (a, b, t) => {
  const to = parse(b);
  return `#${parse(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
export const room = (song) => mix(song.tint, '#141a3c', 0.22);

/** sRGB hex to OKLab, which the wave blends its colours in. */
export function oklab(hex) {
  const [r, g, b] = rgb(hex).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
