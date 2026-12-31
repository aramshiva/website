// usage: bun scripts/photo-colors.ts
import { FLICKR_USER } from "../lib/flickr";
import { writeFileSync } from "node:fs";
import { measure } from "../lib/photo-color";

const query = new URLSearchParams({
  method: "flickr.people.getPublicPhotos",
  api_key: process.env.FLICKR_KEY!,
  user_id: FLICKR_USER,
  extras: "url_n",
  per_page: "500",
  format: "json",
  nojsoncallback: "1",
});
const data = await (await fetch(`https://api.flickr.com/services/rest/?${query}`)).json();
const photos: { id: string; url_n: string }[] = data.photos.photo;
const colors: Record<string, string> = {};
for (let i = 0; i < photos.length; i += 8)
  await Promise.all(photos.slice(i, i + 8).map(async (p) => (colors[p.id] = await measure(p.url_n))));
const sorted = Object.fromEntries(Object.entries(colors).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(new URL("../lib/photo-colors.json", import.meta.url), `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${photos.length} photos`);
