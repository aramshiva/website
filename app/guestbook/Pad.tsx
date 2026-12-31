"use client";

import { useRef, useState, type RefObject } from "react";
import { INK, toPath, type Ink } from "@/lib/ink";
import gallery from "../photos/gallery.module.css";
import styles from "./guestbook.module.css";

export default function Pad({ ink }: { ink: RefObject<Ink> }) {
  const paper = useRef<SVGGElement>(null);
  const line = useRef<SVGPathElement | null>(null);
  const [marked, setMarked] = useState(false);

  const add = (e: PointerEvent, box: DOMRect) => {
    const stroke = ink.current[ink.current.length - 1];
    const fit = (at: number, size: number, most: number) => Math.round(Math.min(1, Math.max(0, at / size)) * most);
    const x = fit(e.clientX - box.left, box.width, INK.width);
    const y = fit(e.clientY - box.top, box.height, INK.height);
    const n = stroke.length;
    if (n && Math.hypot(x - stroke[n - 2], y - stroke[n - 1]) < 2.5) return;
    stroke.push(x, y);
  };

  return (
    <div className={styles.pad} data-marked={marked} aria-hidden="true">
      <svg
        viewBox={`0 0 ${INK.width} ${INK.height}`}
        className={styles.ink}
        onPointerDown={(e) => {
          if (e.button || line.current || ink.current.length >= 60) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          ink.current.push([]);
          add(e.nativeEvent, e.currentTarget.getBoundingClientRect());
          line.current = document.createElementNS("http://www.w3.org/2000/svg", "path");
          line.current.setAttribute("d", toPath(ink.current[ink.current.length - 1]));
          paper.current!.append(line.current);
          setMarked(true);
        }}
        onPointerMove={(e) => {
          if (!line.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const box = e.currentTarget.getBoundingClientRect();
          const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
          for (const one of all.length ? all : [e.nativeEvent]) add(one, box);
          line.current.setAttribute("d", toPath(ink.current[ink.current.length - 1]));
        }}
        onLostPointerCapture={() => (line.current = null)}
      >
        <g ref={paper} />
      </svg>
      {marked ? (
        <button
          type="button"
          tabIndex={-1}
          className={`${gallery.quiet} ${styles.again}`}
          onClick={() => {
            ink.current = [];
            paper.current!.replaceChildren();
            setMarked(false);
          }}
        >
          Clear
        </button>
      ) : (
        <span>Sign here</span>
      )}
    </div>
  );
}
