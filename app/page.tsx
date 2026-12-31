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

// y is the css object-position
const BOLD = [
  { id: "55204796172", y: 0.1 },
  { id: "55681719793", y: 0.5 },
  { id: "55449869359", y: 0.5 },
];

export default async function Page() {
  const [photos, inks] = await Promise.all([getPhotos(), getHomeInks().catch(() => [])]);
  const bold = BOLD.flatMap(({ id, y }) => {
    const src = photos.find((p) => p.id === id)?.sizes[0].src;
    return src ? { src, y } : [];
  });
  return (
    <div className={`${huber.variable} ${archivo.variable}`}>
      <Home photos={bold} room={photos[0]?.wall.color ?? "#b7c4bd"} inks={inks} />
    </div>
  );
}
