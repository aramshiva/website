import type { Entry } from "./guestbook";
import { GUEST_WALLS, type Wall } from "./walls";

export interface Hung extends Entry {
  paint: Wall;
  coat: boolean;
}

const SHORT = 40;
const ORDER = GUEST_WALLS.slice(0, 4);

// computed oldest first so existing entries keep their place
export function layOut(newestFirst: Entry[]): Hung[][] {
  const entries = [...newestFirst].reverse();
  const rows: Hung[][] = [];
  let shared = 0;
  let turn = 0;
  for (let i = 0; i < entries.length; ) {
    const pair = shared < 2 && entries[i + 1] && entries[i].content.length <= SHORT && entries[i + 1].content.length <= SHORT;
    const row: Hung[] = [];
    for (const e of entries.slice(i, i + (pair ? 2 : 1))) {
      const near = [...(rows[rows.length - 1] ?? []), ...row];
      let paint = e.wall;
      while (!paint) {
        const next = ORDER[turn++ % ORDER.length];
        if (!near.some((n) => n.paint === next)) paint = next;
      }
      row.unshift({ ...e, paint, coat: near.some((n) => n.paint === paint && !n.coat) });
    }
    rows.push(row);
    shared = pair ? shared + 1 : 0;
    i += row.length;
  }
  return rows.reverse();
}
