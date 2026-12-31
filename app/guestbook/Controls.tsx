"use client";

import { useState, useTransition } from "react";
import gallery from "../photos/gallery.module.css";
import { feature, remove } from "./actions";
import styles from "./guestbook.module.css";

interface Props {
  id: string;
  shown?: boolean; // undefined without a signature
}

export default function Controls({ id, shown }: Props) {
  const [sure, setSure] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const run = (job: () => Promise<void>) => {
    if (busy) return;
    setFailed(false);
    start(() => job().catch(() => setFailed(true)));
  };
  return (
    <div className={styles.decide}>
      {shown !== undefined && (
        <button type="button" className={gallery.quiet} aria-disabled={busy} onClick={() => run(() => feature(id, !shown))}>
          {shown ? "Hide from home page" : "Show on home page"}
        </button>
      )}
      <button
        type="button"
        className={gallery.quiet}
        aria-disabled={busy}
        onBlur={() => setSure(false)}
        onClick={() => (sure ? run(() => remove(id)) : setSure(true))}
      >
        {sure ? "Delete for good" : "Take down"}
      </button>
      <span role="status">{failed && "That didn’t work. Try again."}</span>
    </div>
  );
}
