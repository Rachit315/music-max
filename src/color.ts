type RGB = [number, number, number];

const parse = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;

const format = (rgb: number[]) =>
  `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

export function mix(from: string, to: string, amount: number) {
  const a = parse(from);
  const b = parse(to);
  return format(a.map((v, i) => v + (b[i] - v) * amount));
}

const luminance = (rgb: number[]) => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;

/** Turns any artwork colour into the muted, printable shade a cassette shell would have. */
export function shellColor(hex: string | undefined) {
  if (!hex) return '#2f4080';
  let rgb: number[] = parse(hex);
  const grey = luminance(rgb) * 255;
  rgb = rgb.map((v) => grey + (v - grey) * 0.82);
  const light = luminance(rgb);
  const target = Math.max(0.13, Math.min(0.34, light));
  return format(rgb.map((v) => (light > 0.01 ? (v * target) / light : 36)));
}
