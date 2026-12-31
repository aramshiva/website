// flat x, y pairs
export type Ink = number[][];
export const INK = { width: 400, height: 140 };

const MOST_STROKES = 60;
const MOST_NUMBERS = 4000;

export function checkInk(ink: unknown): Ink | undefined {
  if (!Array.isArray(ink) || !ink.length || ink.length > MOST_STROKES) return;
  let count = 0;
  for (const stroke of ink) {
    if (!Array.isArray(stroke) || stroke.length < 2 || stroke.length % 2) return;
    if ((count += stroke.length) > MOST_NUMBERS) return;
    if (!stroke.every((n, i) => Number.isInteger(n) && n >= 0 && n <= (i % 2 ? INK.height : INK.width))) return;
  }
  return ink as Ink;
}

export function toPath(s: number[]) {
  if (s.length < 4) return `M${s[0]} ${s[1]}h.01`; // a lone moveto renders nothing
  let d = `M${s[0]} ${s[1]}`;
  for (let i = 2; i < s.length - 2; i += 2) d += `Q${s[i]} ${s[i + 1]} ${(s[i] + s[i + 2]) / 2} ${(s[i + 1] + s[i + 3]) / 2}`;
  return `${d}L${s[s.length - 2]} ${s[s.length - 1]}`;
}

export function boundsOf(ink: Ink) {
  const xs = ink.flatMap((s) => s.filter((_, i) => i % 2 === 0));
  const ys = ink.flatMap((s) => s.filter((_, i) => i % 2 === 1));
  const x = Math.min(...xs) - 3;
  const y = Math.min(...ys) - 3;
  return { x, y, width: Math.max(...xs) + 3 - x, height: Math.max(...ys) + 3 - y };
}
