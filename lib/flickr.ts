import { blend, bySpectrum, isGrey, toPaint, type Lab, type Paint } from "./color";
import { hang, inOrder } from "./hang";
import { colorOf } from "./photo-color";

// landscape only
const HUGE = new Set([
  "55196441855", // cherry blossom trees
  "54926249151", // time is fleeting
  "54885277146", // endless fields
  "52951596351", // an invisible bridge
  "53071052432", // london bridge (is not this bridge)
  "55204796172", // paragliding in sunny san diego
  "53072029050", // rising balloons
  "53071628591", // oxford towers
]);

export interface Photo {
  id: string;
  huge: boolean;
  title: string;
  taken: string;
  own: Paint;
  wall: Paint;
  width: number;
  height: number;
  // largest first
  sizes: { src: string; width: number }[];
}

export interface Details {
  description: string;
  camera: string;
  lens: string;
  settings: string[];
}

export const FLICKR = `https://www.flickr.com/photos/${process.env.NEXT_PUBLIC_FLICKR_USER}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function flickr(method: string, params: Record<string, string>): Promise<any> {
  const query = new URLSearchParams({
    method,
    api_key: process.env.FLICKR_KEY ?? "",
    format: "json",
    nojsoncallback: "1",
    ...params,
  });
  try {
    const res = await fetch(`https://api.flickr.com/services/rest/?${query}`, {
      next: { revalidate: 3600 },
    });
    const data = await res.json();
    return data.stat === "ok" ? data : null;
  } catch {
    return null;
  }
}

// flickr defaults the title to the camera filename
const titled = (title: string) => (/^P\d+$/.test(title) ? "" : title);

// empty when flickr is unavailable
export async function getPhotos(): Promise<Photo[]> {
  const data = await flickr("flickr.people.getPublicPhotos", {
    user_id: process.env.NEXT_PUBLIC_FLICKR_USER ?? "",
    extras: "date_taken,url_n,url_z,url_l,url_k",
    per_page: "500",
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const all: any[] = data?.photos.photo ?? [];
  const photos = await Promise.all(
    all.flatMap((p) => {
      const sizes = ["k", "l", "z", "n"]
        .filter((s) => p[`url_${s}`])
        .map((s) => ({ src: p[`url_${s}`] as string, width: Number(p[`width_${s}`]) }));
      if (!sizes.length) return [];
      const largest = ["k", "l", "z", "n"].find((s) => p[`url_${s}`]);
      return colorOf(p.id, sizes[sizes.length - 1].src).then((lab) => ({
        lab,
        id: p.id as string,
        title: titled(p.title),
        taken: p.datetaken as string,
        width: Number(p[`width_${largest}`]),
        height: Number(p[`height_${largest}`]),
        sizes,
      }));
    }),
  );
  photos.sort((a, b) => bySpectrum(a.lab, b.lab));
  const greys = photos.filter((p) => isGrey(p.lab)).length;
  const first = photos.length - greys;
  const labs = photos.map(({ lab }, i): Lab => (i < first ? lab : [0.97 * (1 - (i - first) / Math.max(1, greys - 1)), 0, 0]));
  const walls = blend(labs).map(toPaint);
  const hung = photos.map(({ id, title, taken, width, height, sizes }, i) => ({
    id,
    huge: HUGE.has(id),
    title,
    taken,
    own: toPaint(labs[i]),
    wall: walls[i],
    width,
    height,
    sizes,
  }));
  return inOrder(hang(hung));
}

export async function getPhoto(id: string) {
  if (!/^\d+$/.test(id)) return null;
  const [info, sizes, exif] = await Promise.all([
    flickr("flickr.photos.getInfo", { photo_id: id }),
    flickr("flickr.photos.getSizes", { photo_id: id }),
    flickr("flickr.photos.getExif", { photo_id: id }),
  ]);
  // the api key can read any public photo
  if (!info || !sizes || info.photo.owner.nsid !== process.env.NEXT_PUBLIC_FLICKR_USER) return null;

  const list = sizes.sizes.size as { label: string; width: number; height: number; source: string }[];
  const size =
    ["Large 2048", "Large 1600", "Large"].map((l) => list.find((s) => s.label === l)).find(Boolean) ??
    list[list.length - 1];

  const tags = new Map<string, string>(
    exif?.photo.exif.map(
      (e: { tag: string; clean?: { _content: string }; raw: { _content: string } }) => [
        e.tag,
        e.clean?._content ?? e.raw._content,
      ],
    ),
  );
  const f = tags.get("FNumber")?.replace(/^f\//, "");
  const shutter = tags.get("ExposureTime")?.replace(/^.*\((.+)\)$/, "$1").replace(/\s*sec$/, "");
  const iso = tags.get("ISO");

  return {
    id,
    title: titled(info.photo.title._content),
    description: info.photo.description._content as string,
    taken: info.photo.dates.taken as string,
    src: size.source,
    width: Number(size.width),
    height: Number(size.height),
    camera: (exif?.photo.camera as string) || "",
    lens: tags.get("LensModel") ?? "",
    settings: [
      tags.get("FocalLength"),
      f && `ƒ/${f}`,
      shutter && `${shutter}s`,
      iso && `ISO ${iso}`,
    ].filter(Boolean) as string[],
  };
}
