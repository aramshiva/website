"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Photo } from "@/lib/flickr";
import styles from "../gallery.module.css";

export default function Spectrum({ photos, room }: { photos: Photo[]; room: RefObject<HTMLDivElement | null> }) {
  const paint = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    let tops: number[] = [];
    let at = -1;
    let frame = 0;

    const look = () => {
      frame = 0;
      const end = Math.max(1, root.scrollHeight - innerHeight);
      const done = Math.min(1, Math.max(0, scrollY / end));
      mark.current!.style.transform = `translateY(${done * innerHeight}px)`;
      const y = done * root.scrollHeight;
      let now = 0;
      for (let i = 0; i < tops.length && tops[i] <= y; i++) now = i;
      const wall = photos[now]?.wall;
      if (now === at || !wall) return;
      at = now;
      paint.current!.style.backgroundColor = root.style.backgroundColor = wall.color;
      room.current!.dataset.dark = String(wall.dark);
    };
    const soon = () => (frame ||= requestAnimationFrame(look));

    const measure = () => {
      const tall = root.scrollHeight || 1;
      tops = [...room.current!.querySelectorAll("[data-at]")].map((el) => el.getBoundingClientRect().top + scrollY);
      const stops: string[] = [];
      for (let i = 0; i < tops.length; ) {
        let next = i;
        while (next < tops.length && Math.abs(tops[next] - tops[i]) < 2) next++;
        const from = i ? tops[i] : 0;
        const to = next < tops.length ? tops[next] : tall;
        for (let j = i; j < next; j++) {
          const a = from + ((to - from) * (j - i)) / (next - i);
          const b = from + ((to - from) * (j - i + 1)) / (next - i);
          stops.push(`${photos[j].own.color} ${((a / tall) * 100).toFixed(2)}% ${((b / tall) * 100).toFixed(2)}%`);
        }
        i = next;
      }
      strip.current!.style.setProperty("--colors", stops.length ? `linear-gradient(${stops.join(",")})` : "none");
      at = -1;
      look();
    };

    const size = new ResizeObserver(measure);
    size.observe(room.current!);
    addEventListener("scroll", soon, { passive: true });
    return () => {
      size.disconnect();
      removeEventListener("scroll", soon);
      cancelAnimationFrame(frame);
      root.style.backgroundColor = "";
    };
  }, [photos, room]);

  const go = (e: React.PointerEvent) => {
    const end = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: (e.clientY / innerHeight) * end, behavior: "instant" });
  };

  return (
    <>
      <div ref={paint} className={styles.paint} aria-hidden="true" style={{ backgroundColor: photos[0]?.wall.color ?? "#b7c4bd" }} />
      <div
        ref={strip}
        className={styles.spectrum}
        data-spectrum
        aria-hidden="true"
        onPointerDown={(e) => {
          if (e.button) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          room.current!.dataset.grabbed = "true";
          go(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && go(e)}
        onLostPointerCapture={() => delete room.current!.dataset.grabbed}
      >
        <div ref={mark} className={styles.mark} />
      </div>
    </>
  );
}
