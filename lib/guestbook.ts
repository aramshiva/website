import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";
import { unstable_cache } from "next/cache";
import { checkInk, type Ink } from "./ink";
import { GUEST_WALLS, type Wall } from "./walls";

const BOOK = "aramdotsh";
const HOME = "aramdotsh:home";
export const HOME_TAG = "home-inks";
export const LONGEST = 280;
export const LONGEST_NAME = 40;

const PER_HOUR = 10; // per ip
const ALL_PER_HOUR = 100;

interface Message {
  name: string;
  content: string;
  timestamp: string;
  wall?: Wall;
  ink?: Ink;
}
export interface Entry extends Message {
  id: string;
}

// lrem needs the exact stored string
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
  automaticDeserialization: false,
});

const hash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 24);
export const isGuestWall = (wall: unknown): wall is Wall => (GUEST_WALLS as readonly unknown[]).includes(wall);

const read = (key: string) => redis.lrange<string>(key, 0, -1);

// older entries contain an email address
function open(raw: string): Entry {
  const { name, content, timestamp, wall, ink } = JSON.parse(raw);
  return { id: hash(raw), name, content, timestamp, wall: isGuestWall(wall) ? wall : undefined, ink: checkInk(ink) };
}
const newestFirst = (raw: string[]) => raw.map(open).sort((a, b) => b.timestamp.localeCompare(a.timestamp));

export const getEntries = async () => newestFirst(await read(BOOK));

export async function mayWrite(address: string) {
  const mine = `${BOOK}:limit:${hash(`${process.env.AUTH_SECRET}${address}`)}`;
  const all = `${BOOK}:limit:all`;
  const hour = { nx: true, ex: 3600 } as const;
  const [, count, , total] = await redis
    .multi()
    .set(mine, 0, hour)
    .incr(mine)
    .set(all, 0, hour)
    .incr(all)
    .exec<[unknown, number, unknown, number]>();
  return Number(count) <= PER_HOUR && Number(total) <= ALL_PER_HOUR;
}

export async function addEntry(message: Message) {
  await redis.lpush(BOOK, JSON.stringify(message));
}

export async function takeDown(id: string) {
  const raw = (await read(BOOK)).find((r) => hash(r) === id);
  if (raw) await redis.multi().lrem(BOOK, 1, raw).srem(HOME, id).exec();
}

export const getShown = async () => new Set(await redis.smembers<string[]>(HOME));

export async function setShown(id: string, on: boolean) {
  await (on ? redis.sadd(HOME, id) : redis.srem(HOME, id));
}

export const getHomeInks = unstable_cache(
  async () => {
    const [entries, shown] = await Promise.all([getEntries(), getShown()]);
    return entries.flatMap((e) => (e.ink && shown.has(e.id) ? [e.ink] : [])).slice(0, 8);
  },
  [HOME_TAG],
  { tags: [HOME_TAG], revalidate: 3600 },
);
