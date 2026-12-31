import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FLICKR, getPhoto, getPhotos } from "@/lib/flickr";
import { caslon } from "../../../fonts/caslon";
import Exhibit from "../../components/Exhibit";
import styles from "../../gallery.module.css";

type Props = { params: Promise<{ photo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const photo = await getPhoto((await params).photo);
  if (!photo) return {};
  const title = photo.title || "Untitled";
  return { title, openGraph: { title, siteName: "Photos by Aram Shiva" } };
}

export default async function PhotoPage({ params }: Props) {
  const { photo: id } = await params;
  const [photo, all] = await Promise.all([getPhoto(id), getPhotos()]);
  if (!photo) notFound();

  const at = all.findIndex((p) => p.id === photo.id);
  const wall = all[at]?.own ?? { color: "#b7c4bd", dark: false };
  const next = all[(at + 1) % all.length];
  const previous = all.at(at - 1);

  return (
    <div className={caslon}>
      <main className={styles.room} data-dark={wall.dark} style={{ backgroundColor: wall.color }}>
        <Exhibit
          title={photo.title}
          taken={photo.taken}
          ratio={photo.width / photo.height}
          details={photo}
          picture={
            <Image
              src={photo.src}
              alt={photo.title || "Untitled"}
              width={photo.width}
              height={photo.height}
              priority
              sizes="(orientation: portrait) 100vw, 72vw"
            />
          }
        >
          {next && <Link href={`/photos/p/${next.id}`} className={styles.button}>Next</Link>}
          {at >= 0 && previous && <Link href={`/photos/p/${previous.id}`} className={styles.quiet}>Previous</Link>}
          <Link href="/photos" className={styles.quiet}>All photos</Link>
          <a href={`${FLICKR}/${photo.id}`} className={styles.quiet}>Flickr</a>
        </Exhibit>
      </main>
    </div>
  );
}
