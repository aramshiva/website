import type { Metadata } from "next";
import Link from "next/link";
import { FLICKR, getPhotos } from "@/lib/flickr";
import { caslon } from "../fonts/caslon";
import Gallery from "./components/Gallery";
import styles from "./gallery.module.css";

export const metadata: Metadata = {
  title: "Photos by Aram Shiva",
  description: "Photos by Aram Shiva",
  openGraph: { title: "Photos by Aram Shiva", siteName: "Aram Shiva", type: "website" },
  alternates: { types: { "application/rss+xml": "/photos/feed.xml" } },
};

export default async function Photos() {
  return (
    <div className={caslon}>
      <Gallery photos={await getPhotos()} flickr={FLICKR}>
        <header className={styles.masthead}>
          <h1>
            Photos <span>by Aram Shiva</span>
          </h1>
          <nav aria-label="Links">
            <a href={FLICKR} className={styles.quiet}>Flickr</a>
            <Link href="/guestbook" className={styles.quiet}>Guestbook</Link>
            <Link href="/" className={styles.quiet}>Home</Link>
          </nav>
          <p>
            <span>Panasonic LUMIX S5IIX</span>
            <span>Sigma 28–70mm ƒ/2.8</span>
            <span>iPhone 18 Pro</span>
          </p>
        </header>
      </Gallery>
    </div>
  );
}
