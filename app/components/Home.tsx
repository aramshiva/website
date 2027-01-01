"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Ink } from "@/lib/ink";
import { WALLS } from "@/lib/walls";
import { HoleWall, type Scene } from "./wall";
import styles from "./home.module.css";

const BACK_MS = 140;
const FLOOD_MS = 620;
const TYPED_MS = 3500;
const LOGOS = { hcb: "/logos/hcb-mark.svg", codeday: "/logos/codeday-mark.png" };

type Slide = { src: string; y: number; image?: HTMLImageElement };

const isReady = (slide?: Slide): slide is Required<Slide> => !!slide?.image?.complete && slide.image.naturalWidth > 0;
const isTall = () => matchMedia("(orientation: portrait)").matches;
const own = (color: string) => ({ "--own": color }) as React.CSSProperties;

export default function Home({ photos, room, inks }: { photos: { src: string; y: number }[]; room: string; inks: Ink[] }) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const wall = useRef<HoleWall | null>(null);
  const slides = useRef<Slide[]>([]);
  const logos = useRef<Record<string, HTMLImageElement>>({});
  const turn = useRef(0);
  const back = useRef(0);
  const gone = useRef(false);
  const speaking = useRef(false);
  const [lit, setLit] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const play = useCallback((scene: Scene, from?: { x: number; y: number }) => {
    clearTimeout(back.current);
    if (!gone.current) wall.current?.play(scene, from);
  }, []);

  const rest = useCallback(
    (ms = BACK_MS) => {
      clearTimeout(back.current);
      back.current = window.setTimeout(() => play({ kind: "name" }), ms);
    },
    [play],
  );

  const loadAhead = useCallback(() => {
    const all = slides.current;
    for (const slide of [all[turn.current % all.length], all[(turn.current + 1) % all.length]]) {
      if (!slide || slide.image) continue;
      slide.image = new Image();
      slide.image.src = `/_next/image?url=${encodeURIComponent(slide.src)}&w=640&q=75`;
    }
  }, []);

  useEffect(() => {
    let off = false;
    const family = getComputedStyle(name.current!).fontFamily;
    document.fonts
      .load(`100px ${family}`)
      .catch(() => {})
      .then(() => {
        if (off) return;
        wall.current = HoleWall.hang(canvas.current!, name.current!, links.current!);
        if (!wall.current) return;
        wall.current.play({ kind: "name" });
        setLit(true);
      });
    const idle = window.setTimeout(() => {
      for (const [who, src] of Object.entries(LOGOS)) {
        logos.current[who] = new Image();
        logos.current[who].src = src;
      }
      slides.current = photos
        .map((slide) => ({ slide, at: Math.random() }))
        .sort((a, b) => a.at - b.at)
        .map(({ slide }) => ({ ...slide }));
      loadAhead();
    }, 600);
    return () => {
      off = true;
      clearTimeout(idle);
      clearTimeout(back.current);
      wall.current?.takeDown();
      wall.current = null;
    };
  }, [photos, loadAhead]);

  useEffect(() => {
    let word = "";
    let idle = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !wall.current) return;
      if (e.key === "Backspace") word = word.slice(0, -1);
      else if (/^[a-z0-9!?.]$/i.test(e.key)) word = (word + e.key.toLowerCase()).slice(-10);
      else return;
      clearTimeout(idle);
      if (!word) return rest(0);
      play({ kind: "say", lines: isTall() ? word.match(/.{1,4}/g)! : [word] });
      idle = window.setTimeout(() => {
        word = "";
        rest(0);
      }, TYPED_MS);
    };
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("keydown", onKey);
      clearTimeout(idle);
    };
  }, [play, rest]);

  const show = (scene: () => Scene) => {
    const start = (el: HTMLElement) => {
      const box = el.getBoundingClientRect();
      play(scene(), { x: box.left + box.width / 2, y: box.top });
    };
    return {
      onPointerEnter: (e: React.PointerEvent<HTMLElement>) => start(e.currentTarget),
      onPointerLeave: () => rest(),
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        if (e.currentTarget.matches(":focus-visible")) start(e.currentTarget);
      },
      onBlur: () => rest(),
    };
  };

  const enter = (href: string, color: string) => (e: React.MouseEvent) => {
    if (!wall.current || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (gone.current) return;
    play({ kind: "flood", color }, e.detail ? { x: e.clientX, y: e.clientY } : undefined);
    gone.current = true;
    setLeaving(true);
    setTimeout(() => router.push(href), FLOOD_MS);
  };

  const logo = (who: keyof typeof LOGOS, color: string, lines: string[]) => (): Scene => {
    const image = logos.current[who];
    return image?.complete && image.naturalWidth ? { kind: "logo", image, color } : { kind: "sign", lines, color };
  };

  const photo = (): Scene => {
    const due = slides.current[turn.current % slides.current.length];
    const slide = isReady(due) ? due : slides.current.find(isReady);
    if (!slide) return { kind: "sign", lines: ["photos"], color: "#24D3E0" };
    if (slide === due) turn.current++;
    loadAhead();
    return { kind: "photo", image: slide.image, y: slide.y };
  };

  const signature = (): Scene =>
    inks.length ? { kind: "ink", inks } : { kind: "sign", lines: ["hi"], color: "#81D03B" };

  const copy = async () => {
    // assembled at runtime to hide the address from scrapers
    const address = ["me", "aram.sh"].join(String.fromCharCode(64));
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      location.href = `mailto:${address}`;
      return;
    }
    setCopied(true);
    play({ kind: "sign", lines: ["copied"], color: "#81D03B" });
    rest(1800);
    setTimeout(() => setCopied(false), 1800);
  };

  const speak = () => {
    if (speaking.current) return;
    speaking.current = true;
    const audio = new Audio("/aram.m4a");
    const context = new AudioContext();
    const ear = context.createAnalyser();
    ear.fftSize = 512;
    context.createMediaElementSource(audio).connect(ear).connect(context.destination);
    const wave = new Uint8Array(ear.fftSize);
    const done = () => {
      if (!speaking.current) return;
      speaking.current = false;
      if (wall.current) wall.current.voice = null;
      context.close().catch(() => {});
    };
    if (wall.current)
      wall.current.voice = () => {
        ear.getByteTimeDomainData(wave);
        let sum = 0;
        for (const v of wave) sum += ((v - 128) / 128) ** 2;
        return Math.min(1, Math.sqrt(sum / wave.length) * 5);
      };
    audio.onended = audio.onerror = done;
    audio.play().catch(done);
  };

  return (
    <main className={styles.home} data-mood="night" data-lit={lit} data-leaving={leaving}>
      <canvas ref={canvas} className={styles.wall} aria-hidden="true" />
      <h1 ref={name} className={styles.name}>
        <button type="button" onClick={speak} aria-label="Aram, say it out loud">
          <span data-part>ar</span>
          <span data-part>am</span>
        </button>
      </h1>

      <div ref={links} className={styles.links}>
        <ul className={styles.work}>
          <li>
            <a
              href="https://hackclub.com/hcb"
              style={own("#FF4A2E")}
              {...show(logo("hcb", "#FF4A2E", ["hcb"]))}
            >
              Fiscal Engineer <span>at HCB</span>
            </a>
          </li>
          <li>
            <a
              href="https://codeday.org/seattle"
              style={own("#FF5CC0")}
              {...show(logo("codeday", "#FF1BA8", ["code", "day"]))}
            >
              Regional Manager <span>at CodeDay Seattle</span>
            </a>
          </li>
        </ul>
        <ul className={styles.rooms}>
          <li>
            <Link href="/photos" style={own("#24D3E0")} onClick={enter("/photos", room)} {...show(photo)}>
              Photos
            </Link>
          </li>
          <li>
            <Link
              href="/guestbook"
              style={own("#81D03B")}
              onClick={enter("/guestbook", WALLS.clay)}
              {...show(signature)}
            >
              Guestbook
            </Link>
          </li>
        </ul>
        <ul className={styles.elsewhere}>
          <li><a href="https://github.com/aramshiva">GitHub</a></li>
          <li><a href="https://www.linkedin.com/in/armsh/">LinkedIn</a></li>
          <li><a href="https://www.instagram.com/aramshva/">Instagram</a></li>
          <li><a href="/resume.pdf">Résumé</a></li>
          <li>
            <button type="button" onClick={copy}>
              {copied ? "Copied" : "Email"}
            </button>
          </li>
        </ul>
        <p className={styles.unseen} role="status">
          {copied ? "Email address copied" : ""}
        </p>
      </div>
    </main>
  );
}
