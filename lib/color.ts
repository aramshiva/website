// oklab
export type Lab = [light: number, a: number, b: number];

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export function toLab(red: number, green: number, blue: number): Lab {
  const [r, g, b] = [red, green, blue].map((c) => linear(c / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function toHex([L, a, b]: Lab) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return `#${[
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
    .map((c) => Math.round(255 * gamma(Math.min(1, Math.max(0, c)))).toString(16).padStart(2, "0"))
    .join("")}`;
}

export const chroma = ([, a, b]: Lab) => Math.hypot(a, b);
const hue = ([, a, b]: Lab) => (Math.atan2(b, a) / (2 * Math.PI) + 1) % 1;

export const isGrey = (c: Lab) => chroma(c) < 0.03;

// expects a square of rgb pixels
export function mainColor(pixels: Uint8Array): Lab {
  const side = Math.sqrt(pixels.length / 3);
  const focus = (i: number) => {
    const x = (i % side) / side - 0.5;
    const y = Math.floor(i / side) / side - 0.5;
    return 0.12 + Math.exp(-(x * x + y * y) / 0.045);
  };
  const BINS = 36;
  const bins = new Float64Array(BINS);
  const labs: Lab[] = [];
  const weights = new Map<Lab, number>();
  let strength = 0;
  for (let i = 0; i + 2 < pixels.length; i += 3) {
    const c = toLab(pixels[i], pixels[i + 1], pixels[i + 2]);
    const w = focus(labs.length);
    weights.set(c, w);
    labs.push(c);
    strength += chroma(c);
    bins[Math.floor(hue(c) * BINS) % BINS] += chroma(c) * w;
  }
  const mean = (list: Lab[], weight: (c: Lab) => number): Lab => {
    const sum = [0, 0, 0];
    let total = 0;
    for (const c of list) {
      const w = weight(c);
      total += w;
      c.forEach((v, k) => (sum[k] += v * w));
    }
    return sum.map((v) => v / (total || 1)) as Lab;
  };
  if (strength / labs.length < 0.022) return [mean(labs, () => 1)[0], 0, 0];

  let peak = 0;
  let best = -1;
  for (let i = 0; i < BINS; i++) {
    let near = 0;
    for (let d = -2; d <= 2; d++) near += bins[(i + d + BINS) % BINS] * (3 - Math.abs(d));
    if (near > best) [best, peak] = [near, i];
  }
  const middle = (peak + 0.5) / BINS;
  const close = labs.filter((c) => {
    const d = Math.abs(hue(c) - middle);
    return Math.min(d, 1 - d) < 0.09;
  });
  return mean(close, (c) => chroma(c) * weights.get(c)!);
}

export function bySpectrum(a: Lab, b: Lab) {
  const [greyA, greyB] = [isGrey(a), isGrey(b)];
  if (greyA !== greyB) return greyA ? 1 : -1;
  if (greyA) return b[0] - a[0];
  const START = 0.94;
  return ((hue(a) - START + 1) % 1) - ((hue(b) - START + 1) % 1);
}

export interface Paint {
  color: string;
  dark: boolean;
}

export function toPaint(c: Lab): Paint {
  if (chroma(c) < 0.012) {
    const light = Math.min(0.97, Math.max(0, c[0]));
    return readable([light, 0, 0]);
  }
  const push = Math.min(0.125, Math.max(0.03, chroma(c) * 1.6)) / chroma(c);
  return readable([Math.min(0.82, Math.max(0.42, c[0] + 0.12)), c[1] * push, c[2] * push]);
}

function readable([light, a, b]: Lab): Paint {
  // lightness 0.56 to 0.6 fails contrast with both black and white text
  const L = light > 0.56 && light < 0.6 ? 0.6 : light;
  return { color: toHex([L, a, b]), dark: L < 0.6 };
}

export function blend(colors: Lab[], reach = 7): Lab[] {
  return colors.map((_, i) => {
    const sum = [0, 0, 0];
    let total = 0;
    for (let j = Math.max(0, i - reach); j <= Math.min(colors.length - 1, i + reach); j++) {
      const w = reach + 1 - Math.abs(i - j);
      total += w;
      colors[j].forEach((v, k) => (sum[k] += v * w));
    }
    return sum.map((v) => v / total) as Lab;
  });
}
