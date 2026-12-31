import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth, isAram } from "@/auth";
import { getEntries, getShown } from "@/lib/guestbook";
import { monthOf } from "@/lib/date";
import { WALLS, isDark } from "@/lib/walls";
import { caslon } from "../../fonts/caslon";
import gallery from "../../photos/gallery.module.css";
import { enter } from "../actions";
import Message from "../Message";
import Controls from "../Controls";
import styles from "../guestbook.module.css";

export const metadata: Metadata = { title: "Guestbook desk", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Desk() {
  const mine = await isAram();
  if (!mine && (await auth())?.user) notFound();
  const [entries, shown] = mine ? await Promise.all([getEntries(), getShown()]) : [[], new Set<string>()];

  return (
    <div className={`${caslon} ${gallery.room}`} style={{ background: WALLS.clay }}>
      <header className={gallery.top}>
        <h1>Desk</h1>
        <Link href="/guestbook" className={gallery.quiet}>Guestbook</Link>
      </header>
      {mine ? (
        <main className={styles.desk}>
          {entries.map((e) => {
            const wall = e.wall ?? "sage";
            return (
              <article key={e.id} data-dark={isDark(wall)} style={{ "--wall": WALLS[wall] } as React.CSSProperties}>
                <Message content={e.content} name={e.name} when={monthOf(e.timestamp)} ink={e.ink} />
                <Controls id={e.id} shown={e.ink && shown.has(e.id)} />
              </article>
            );
          })}
        </main>
      ) : (
        <form action={enter} className={styles.enter}>
          <button type="submit" className={gallery.button}>Sign in with GitHub</button>
        </form>
      )}
    </div>
  );
}
