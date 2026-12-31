import { unstable_cache } from "next/cache";
import sharp from "sharp";
import { mainColor, toHex, toLab, type Lab } from "./color";
import known from "./photo-colors.json";

const BY_HAND: Record<string, string> = {
  "55681614511": "#c8541c", // this bird has a weird name
  "55681719698": "#c9a227", // yellow bird
  "53044421894": "#c99aa5", // blossoming trees
  "52950892657": "#8a3a30", // the ruby theatre
  "54581242179": "#5f7d3a", // continuous waterfalls
  "54908159027": "#6c8a3c", // green hills
  "55046242372": "#3f7f78", // passing by sonder
};

const GREY: Lab = [0.6, 0, 0];

// throws so unstable_cache never stores a failure
export async function measure(src: string): Promise<string> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`${res.status} for ${src}`);
  const pixels = await sharp(Buffer.from(await res.arrayBuffer()))
    .resize(64, 64, { fit: "fill" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer();
  return toHex(mainColor(pixels));
}

const remember = unstable_cache((_id: string, src: string) => measure(src), ["photo-color"], { revalidate: false });

export async function colorOf(id: string, src: string): Promise<Lab> {
  const hex =
    BY_HAND[id] ??
    (known as Record<string, string>)[id] ??
    (await remember(id, src).catch((error) => {
      console.error("Couldn't measure a photo's colour:", error);
      return null;
    }));
  if (!hex) return GREY;
  const n = parseInt(hex.slice(1), 16);
  return toLab(n >> 16, (n >> 8) & 255, n & 255);
}
