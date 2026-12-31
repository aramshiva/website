"use client";
/* eslint-disable @next/next/no-img-element -- flickr already serves every size */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Details, Photo } from "@/lib/flickr";
import { hang, widthOf } from "@/lib/hang";
import styles from "../gallery.module.css";
import Exhibit from "./Exhibit";
import Spectrum from "./Spectrum";
import { useSwipe } from "./swipe";

const srcSet = (p: Photo) => p.sizes.map((s) => `${s.src} ${s.width}w`).join(", ");
const pathOf = (p: Photo) => `/photos/p/${p.id}`;
const ALONE = "(orientation: portrait) 100vw, 72vw";
const isPlain = (e: React.MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

export default function Gallery({
  photos,
  flickr,
  children,
}: {
  photos: Photo[];
  flickr: string;
  children: React.ReactNode;
}) {
  const room = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(-1); // -1 when closed
  const now = useRef(-1);
  const [details, setDetails] = useState<Record<string, Details>>({});
  const open = photos[at];

  const thumb = useCallback(
    (i: number) => room.current?.querySelector<HTMLImageElement>(`[data-id="${photos[i]?.id}"] img`),
    [photos],
  );

  const show = useCallback(
    (next: number) => {
      const before = now.current;
      if (next === before) return;
      now.current = next;
      const swap = () => flushSync(() => setAt(next));
      const moves = before < 0 || next < 0;
      if (!moves || !document.startViewTransition) return swap();

      const closing = next < 0;
      const small = thumb(closing ? before : next);
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const root = document.documentElement;
      const big = () => viewer.current?.querySelector("img");
      if (calm) big()?.style.setProperty("view-transition-name", "none");
      else if (!closing) small?.style.setProperty("view-transition-name", "photo");
      root.toggleAttribute("data-closing", closing);

      const change = document.startViewTransition(() => {
        swap();
        if (calm) big()?.style.setProperty("view-transition-name", "none");
        else if (closing) {
          small?.scrollIntoView({ block: "nearest", behavior: "instant" });
          small?.style.setProperty("view-transition-name", "photo");
        } else small?.style.removeProperty("view-transition-name");
      });
      const tidy = () => {
        small?.style.removeProperty("view-transition-name");
        if (closing) root.removeAttribute("data-closing");
      };
      change.finished.then(tidy, tidy);
    },
    [thumb],
  );

  useLayoutEffect(() => {
    if (!open || viewer.current!.open) return;
    viewer.current!.showModal();
    viewer.current!.focus(); // showModal focuses the first button by default
  }, [open]);

  useEffect(() => {
    const onBack = () => show(photos.findIndex((p) => pathOf(p) === location.pathname));
    addEventListener("popstate", onBack);
    return () => removeEventListener("popstate", onBack);
  }, [photos, show]);

  const enter = useCallback(
    (i: number) => {
      history.pushState(null, "", pathOf(photos[i]));
      show(i);
    },
    [photos, show],
  );
  const close = () => history.back();
  const step = useCallback(
    (by: number) => {
      const next = (now.current + by + photos.length) % photos.length;
      history.replaceState(null, "", pathOf(photos[next]));
      show(next);
    },
    [photos, show],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, step]);

  useSwipe(viewer, `.${styles.picture}`, Boolean(open), step);

  useEffect(() => {
    if (at < 0) return;
    for (const by of [1, -1]) {
      const p = photos[(at + by + photos.length) % photos.length];
      const image = new Image();
      image.sizes = ALONE;
      image.srcset = srcSet(p);
    }
  }, [at, photos]);

  const id = open?.id;
  const known = id ? details[id] : undefined;
  useEffect(() => {
    if (!id || known) return;
    const stop = new AbortController();
    fetch(`/api/photos/get?id=${id}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Details) => setDetails((all) => ({ ...all, [id]: d })))
      .catch(() => {}); // details are optional
    return () => stop.abort();
  }, [id, known]);

  const wall = useMemo(() => {
    let count = 0;
    const picture = (p: Photo) => {
      const i = count++;
      const ratio = p.width / p.height;
      return (
        <a
          key={p.id}
          href={pathOf(p)}
          data-id={p.id}
          data-at={i}
          style={{ "--ratio": ratio } as React.CSSProperties}
          onClick={(e) => {
            if (!isPlain(e)) return;
            e.preventDefault();
            enter(i);
          }}
        >
          <img
            srcSet={srcSet(p)}
            src={p.sizes[0].src}
            sizes={
              p.huge ? "(orientation: portrait) 100vw, 62vw" : `(orientation: portrait) ${Math.ceil(ratio * 28)}vw, ${Math.ceil(ratio * 13)}vw`
            }
            alt={p.title || "Untitled"}
            loading={i < 8 ? "eager" : "lazy"}
            decoding="async"
          />
        </a>
      );
    };
    const row = (photos: Photo[]) => (
      <div
        key={photos[0].id}
        className={styles.row}
        style={{ "--wide": widthOf(photos), "--gaps": photos.length - 1 } as React.CSSProperties}
      >
        {photos.map(picture)}
      </div>
    );
    return hang(photos).map((block) =>
      block.kind === "huge" ? (
        <div key={block.photo.id} className={styles.huge} data-flip={block.flip}>
          {picture(block.photo)}
          {block.side.length > 0 && (
            <div
              className={styles.side}
              style={{ "--wide": 1 / block.side.reduce((sum, r) => sum + 1 / widthOf(r), 0) } as React.CSSProperties}
            >
              <div>{block.side.map(row)}</div>
            </div>
          )}
        </div>
      ) : (
        block.rows.map(([a, b]) => (
          <div key={a[0].id} className={styles.pair}>
            {row(a)}
            {b.length > 0 && row(b)}
          </div>
        ))
      ),
    );
  }, [photos, enter]);

  return (
    <div ref={room} className={styles.room} data-dark={photos[0]?.wall.dark ?? false} suppressHydrationWarning>
      <Spectrum photos={photos} room={room} />
      {children}
      <main className={styles.hang}>{wall}</main>
      <footer className={styles.end}>
        <a href={flickr} className={styles.button}>Flickr</a>
      </footer>

      {open && (
        <dialog
          ref={viewer}
          tabIndex={-1}
          aria-label={open.title || "Untitled"}
          className={`${styles.room} ${styles.viewer}`}
          data-dark={open.own.dark}
          style={{ backgroundColor: open.own.color }}
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
        >
          <Exhibit
            title={open.title}
            taken={open.taken}
            ratio={open.width / open.height}
            details={known}
            picture={
              <img
                key={open.id}
                srcSet={srcSet(open)}
                src={open.sizes[0].src}
                sizes={ALONE}
                alt={open.title || "Untitled"}
                style={{ backgroundImage: `url("${thumb(at)?.currentSrc || open.sizes.at(-1)!.src}")` }}
              />
            }
          >
            <button type="button" className={styles.button} onClick={() => step(1)}>Next</button>
            <button type="button" className={styles.quiet} onClick={() => step(-1)}>Previous</button>
            <button type="button" className={styles.quiet} onClick={close}>All photos</button>
            <a href={`${flickr}/${open.id}`} className={styles.quiet}>Flickr</a>
          </Exhibit>
        </dialog>
      )}
    </div>
  );
}
