import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getPhoto, getPhotos } from "@/lib/flickr";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A photo by Aram Shiva";

const EDGE = 44;

export default async function Preview({ params }: { params: Promise<{ photo: string }> }) {
  const { photo: id } = await params;
  const [photo, all, caslon] = await Promise.all([
    getPhoto(id),
    getPhotos(),
    readFile(join(process.cwd(), "app/fonts/libre-caslon-condensed-latin-500-normal.ttf")),
  ]);
  if (!photo) return new Response("Not found", { status: 404 });

  const hung = all.find((p) => p.id === id);
  const wall = hung?.own ?? { color: "#b7c4bd", dark: false };
  const src = hung?.sizes.find((s) => s.width <= 1100)?.src ?? photo.src;
  const title = photo.title || "Untitled";
  const scale = Math.min(760 / photo.width, (size.height - EDGE * 2) / photo.height);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: EDGE,
          background: wall.color,
          color: wall.dark ? "#fff" : "#111",
          fontFamily: "Caslon",
          letterSpacing: "-0.02em",
        }}
      >
        <div style={{ display: "flex", flex: 1, height: "100%", flexDirection: "column", justifyContent: "space-between", paddingRight: 36 }}>
          <div style={{ display: "flex", fontSize: title.length > 40 ? 52 : title.length > 22 ? 66 : 84, lineHeight: 1, wordBreak: "break-word" }}>
            {title}
          </div>
          <div style={{ display: "flex", fontSize: 40, lineHeight: 1 }}>Aram Shiva</div>
        </div>
        <img src={src} alt="" width={Math.round(photo.width * scale)} height={Math.round(photo.height * scale)} />
      </div>
    ),
    { ...size, fonts: [{ name: "Caslon", data: caslon, weight: 500 }] },
  );
}
