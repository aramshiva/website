import type { Photo } from "./flickr";

export type Block =
  | { kind: "huge"; photo: Photo; side: Photo[][]; flip: boolean }
  | { kind: "rows"; rows: [Photo[], Photo[]][] };

const ratio = (p: Photo) => p.width / p.height;
export const widthOf = (row: Photo[]) => row.reduce((sum, p) => sum + ratio(p), 0);

const ROW = 8.6; // summed aspect ratio
const SIDE = 7.2;
const SCRAP = 6;

function split(photos: Photo[], count: number): Photo[][] {
  const n = photos.length;
  const k = Math.min(count, n);
  const upTo = [0];
  for (const p of photos) upTo.push(upTo[upTo.length - 1] + ratio(p));
  const ideal = upTo[n] / k;
  const cost = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity));
  const from = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(0));
  cost[0][0] = 0;
  for (let row = 1; row <= k; row++)
    for (let end = row; end <= n; end++)
      for (let start = row - 1; start < end; start++) {
        const c = cost[row - 1][start] + (upTo[end] - upTo[start] - ideal) ** 2;
        if (c < cost[row][end]) {
          cost[row][end] = c;
          from[row][end] = start;
        }
      }
  const rows: Photo[][] = [];
  for (let row = k, end = n; row > 0; row--) {
    rows.unshift(photos.slice(from[row][end], end));
    end = from[row][end];
  }
  return rows;
}

export function hang(photos: Photo[]): Block[] {
  const parts: ({ huge: Photo; side: Photo[] } | { run: Photo[] })[] = [];
  let run: Photo[] = [];
  let beside: Photo[] | null = null;
  const place = (p: Photo) => {
    if (beside && widthOf(beside) < SIDE) beside.push(p);
    else run.push(p);
  };
  for (const p of photos) {
    if (!p.huge) {
      place(p);
      continue;
    }
    const spare = widthOf(run) < SCRAP ? run : [];
    if (!spare.length && run.length) parts.push({ run });
    run = [];
    beside = [];
    parts.push({ huge: p, side: beside });
    spare.forEach(place);
  }
  if (run.length) {
    if (widthOf(run) < SCRAP && beside) (beside as Photo[]).push(...run);
    else parts.push({ run });
  }

  let count = 0;
  return parts.map((part) => {
    if ("huge" in part)
      return { kind: "huge", photo: part.huge, side: part.side.length ? split(part.side, 3) : [], flip: count++ % 2 === 1 };
    const halves = split(part.run, 2 * Math.max(1, Math.round(widthOf(part.run) / ROW)));
    const rows: [Photo[], Photo[]][] = [];
    for (let i = 0; i < halves.length; i += 2) rows.push([halves[i], halves[i + 1] ?? []]);
    return { kind: "rows", rows };
  });
}

export const inOrder = (blocks: Block[]) =>
  blocks.flatMap((b) => (b.kind === "huge" ? [b.photo, ...b.side.flat()] : b.rows.flat(2)));
