"use client";

import { useEffect, useRef } from "react";
import { boundsOf, toPath, type Ink } from "@/lib/ink";
import styles from "./guestbook.module.css";

const LIFT = 70; // ms

export default function Signature({ ink, fresh }: { ink: Ink; fresh?: boolean }) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = svg.current!;
    const wall = el.closest("article, [data-mine]")!;
    let going: Animation[] = [];

    const write = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (going.some((a) => a.playState === "running")) return;
      const paths = [...el.querySelectorAll("path")];
      const lengths = paths.map((p) => p.getTotalLength());
      const total = lengths.reduce((a, b) => a + b, 0) || 1;
      const time = Math.min(1700, Math.max(500, total * 1.5));
      let delay = 0;
      going = paths.map((p, i) => {
        const long = lengths[i] + 8; // overshoot hides the round linecap before the stroke starts
        const duration = Math.max(40, (time * lengths[i]) / total);
        const a = p.animate(
          [
            { strokeDasharray: `${long} ${long}`, strokeDashoffset: long },
            { strokeDasharray: `${long} ${long}`, strokeDashoffset: 0 },
          ],
          { duration, delay, fill: "backwards", easing: "cubic-bezier(.45, .05, .55, .95)" },
        );
        delay += duration + LIFT;
        return a;
      });
    };

    const near = (e: Event) => (e as PointerEvent).pointerType === "mouse" && write();
    wall.addEventListener("pointerenter", near);
    wall.addEventListener("click", write);
    if (fresh) write();
    return () => {
      wall.removeEventListener("pointerenter", near);
      wall.removeEventListener("click", write);
      going.forEach((a) => a.cancel());
    };
  }, [ink, fresh]);

  const { x, y, width, height } = boundsOf(ink);
  return (
    <svg ref={svg} className={styles.ink} viewBox={`${x} ${y} ${width} ${height}`} style={{ width: width * 0.6 }} aria-hidden="true">
      {ink.map((stroke, i) => (
        <path key={i} d={toPath(stroke)} />
      ))}
    </svg>
  );
}
