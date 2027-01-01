import type { Metadata } from "next";
import localFont from "next/font/local";
import { getPhotos } from "@/lib/flickr";
import { getHomeInks } from "@/lib/guestbook";
import Home from "./components/Home";

const huber = localFont({ src: "./fonts/huber.woff", variable: "--huber", display: "block" });
const archivo = localFont({
  src: "./fonts/archivo-latin-wdth-normal.woff2",
  variable: "--archivo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  description: "Fiscal Engineer at HCB and Regional Manager at CodeDay Seattle",
  openGraph: { title: "Aram Shiva", siteName: "Aram Shiva", type: "website" },
};

const ALSO = new Set(["55681719793", "55449869359"]);
// css object-position y, 0.5 when absent
const CROP: Record<string, number> = {
  "55204796172": 0.1, // paragliding in sunny san diego
  "53071628591": 0.05, // oxford towers
  "55679919050": 0.62, // camel!
};

export default async function Page() {
  const [photos, inks] = await Promise.all([getPhotos(), getHomeInks().catch(() => [])]);
  const bold = photos
    .filter((p) => p.huge || ALSO.has(p.id))
    .map((p) => ({ src: p.sizes[0].src, y: CROP[p.id] ?? 0.5 }));
  return (
    <div className={`${huber.variable} ${archivo.variable}`}>
      <Home photos={bold} room={photos[0]?.wall.color ?? "#b7c4bd"} inks={inks} />
    </div>
  );
}
