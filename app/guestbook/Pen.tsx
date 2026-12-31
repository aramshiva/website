"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { monthOf } from "@/lib/date";
import type { Ink } from "@/lib/ink";
import { GUEST_WALLS, WALLS, isDark, type Wall } from "@/lib/walls";
import gallery from "../photos/gallery.module.css";
import { sign, type Answer } from "./actions";
import Message from "./Message";
import Pad from "./Pad";
import styles from "./guestbook.module.css";

const SAYS: Record<Answer | "unsigned", string> = {
  unsigned: "Sign it, or add your name.",
  good: "Thank you.",
  bad: "That didn’t send. Try again.",
  enough: "That’s plenty for now. Try again later.",
};

export default function Pen({ longest, longestName, children }: { longest: number; longestName: number; children: React.ReactNode }) {
  const [text, setText] = useState("");
  const [begun, setBegun] = useState(false);
  const [wall, setWall] = useState<Wall>();
  const [answer, setAnswer] = useState<Answer | "unsigned">();
  const [flash, setFlash] = useState<"good" | "bad" | "">("");
  const [signed, setSigned] = useState<{ content: string; name: string; when: string; ink?: Ink }>();
  const [sending, start] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  const who = useRef<HTMLInputElement>(null);
  const trap = useRef<HTMLInputElement>(null);
  const ink = useRef<Ink>([]);

  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(""), flash === "good" ? 900 : 2200);
    return () => clearTimeout(id);
  }, [flash]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const content = text.trim();
    const name = who.current!.value.trim();
    if (!content) return field.current!.focus();
    const drawn = ink.current.length ? ink.current : undefined;
    if (!name && !drawn) {
      setBegun(true);
      setAnswer("unsigned");
      // focus opens the on-screen keyboard over the pad
      if (matchMedia("(pointer: fine)").matches) who.current!.focus();
      return;
    }
    start(async () => {
      const result = await sign({ content, name, wall, ink: drawn, website: trap.current!.value }).catch((): Answer => "bad");
      setAnswer(result);
      setFlash(result === "good" ? "good" : "bad");
      if (result === "good") setSigned({ content, name, ink: drawn, when: monthOf(new Date().toISOString().split("T")[0]) });
    });
  };

  return (
    <header
      className={styles.first}
      data-flash={flash}
      data-dark={wall ? isDark(wall) : false}
      style={{ backgroundColor: WALLS[wall ?? "clay"] }}
    >
      <div className={styles.answer} aria-hidden="true" />
      {children}
      {signed ? (
        <div className={styles.mine} data-mine>
          <Message {...signed} fresh />
        </div>
      ) : (
        <form onSubmit={submit} className={styles.pen} data-begun={begun}>
          <textarea
            ref={field}
            rows={1}
            value={text}
            maxLength={longest}
            onChange={(e) => {
              setText(e.target.value);
              setBegun(true);
            }}
            aria-label="Your message"
            placeholder="Say something"
          />
          <div
            className={styles.rest}
            onPointerDown={() => answer === "unsigned" && setAnswer(undefined)}
            onChange={() => answer === "unsigned" && setAnswer(undefined)}
          >
            <Pad ink={ink} />
            <input ref={who} className={styles.print} maxLength={longestName} aria-label="Your name" placeholder="Your name" autoComplete="name" />
            <fieldset className={styles.walls}>
              <legend>Wall colour</legend>
              {GUEST_WALLS.map((w) => (
                <label key={w} style={{ backgroundColor: WALLS[w] }}>
                  <input type="radio" name="wall" value={w} aria-label={w} checked={wall === w} onChange={() => setWall(w)} />
                </label>
              ))}
            </fieldset>
            <input ref={trap} name="website" className={styles.trap} tabIndex={-1} autoComplete="off" aria-hidden="true" />
          </div>
          <button type="submit" className={gallery.button} aria-disabled={sending}>
            Sign
          </button>
        </form>
      )}
      <p role="status" className={styles.status}>{answer && SAYS[answer]}</p>
    </header>
  );
}
