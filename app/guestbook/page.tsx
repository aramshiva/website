import type { Metadata } from "next";
import Link from "next/link";
import { LONGEST, LONGEST_NAME, getEntries } from "@/lib/guestbook";
import { layOut } from "@/lib/book";
import { monthOf } from "@/lib/date";
import { WALLS, isDark } from "@/lib/walls";
import { caslon } from "../fonts/caslon";
import gallery from "../photos/gallery.module.css";
import Message from "./Message";
import Pen from "./Pen";
import styles from "./guestbook.module.css";

export const metadata: Metadata = { title: "Aram’s guestbook", description: "Say something" };
export const dynamic = "force-dynamic";

export default async function Guestbook() {
  const rows = layOut(await getEntries().catch(() => []));
  return (
    <div className={`${caslon} ${gallery.room}`} style={{ background: WALLS.clay }}>
      <Pen longest={LONGEST} longestName={LONGEST_NAME}>
        <div className={gallery.top}>
          <h1>Guestbook</h1>
          <Link href="/" className={gallery.quiet}>Home</Link>
        </div>
      </Pen>
      <main className={styles.book}>
        {rows.map((row) => (
          <div key={row[row.length - 1].id} className={styles.shelf}>
            {row.map((e) => (
              <article
                key={e.id}
                data-dark={isDark(e.paint)}
                data-coat={e.coat}
                style={{ "--wall": WALLS[e.paint], "--share": Math.max(12, e.content.length) } as React.CSSProperties}
              >
                <Message content={e.content} name={e.name} when={monthOf(e.timestamp)} ink={e.ink} />
              </article>
            ))}
          </div>
        ))}
      </main>
    </div>
  );
}
