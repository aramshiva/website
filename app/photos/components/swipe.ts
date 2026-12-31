import { useEffect, type RefObject } from "react";

const FLICK = 0.45; // px/ms

export function useSwipe(
  frame: RefObject<HTMLElement | null>,
  picture: string, // css selector
  on: boolean,
  step: (by: number) => void,
) {
  useEffect(() => {
    const root = frame.current;
    if (!on || !root) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let x = 0;
    let raf = 0;
    let drag: { id: number; x: number; y: number; from: number; held: boolean; trail: [time: number, x: number][] } | null = null;

    const put = (to: number, fade = 1) => {
      x = to;
      const el = root.querySelector<HTMLElement>(picture);
      if (!el) return;
      el.style.transform = to ? `translate3d(${to}px, 0, 0)` : "";
      el.style.opacity = fade < 1 ? String(fade) : "";
    };
    const settle = (speed: number, fades = false) => {
      cancelAnimationFrame(raf);
      if (calm.matches) return put(0);
      const start = x || 1;
      let v = speed * 1000;
      let last = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        v += (-420 * x - 41 * v) * dt;
        const next = x + v * dt;
        if (Math.abs(next) < 0.4 && Math.abs(v) < 12) return put(0);
        put(next, fades ? 1 - Math.min(1, Math.abs(next / start)) : 1);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const leave = (way: number, speed: number) => {
      const go = () => {
        step(-way);
        if (calm.matches) return put(0);
        put(-way * innerWidth * 0.3, 0);
        settle(0, true);
      };
      if (calm.matches) return go();
      const pace = Math.max(2.4, Math.abs(speed));
      let last = performance.now();
      const tick = (now: number) => {
        const next = x + way * pace * Math.min(32, now - last);
        last = now;
        if (Math.abs(next) >= innerWidth) return go();
        put(next);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    const stop = new AbortController();
    const { signal } = stop;
    root.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || (e.target as Element).closest("a, button")) return;
      if (drag) return void ((drag = null), settle(0)); // yield to pinch zoom
      cancelAnimationFrame(raf);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: x, held: false, trail: [[e.timeStamp, e.clientX]] };
    }, { signal });
    root.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.held) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
        drag.held = true;
        drag.x += Math.sign(dx) * 8;
        root.setPointerCapture(e.pointerId);
      }
      drag.trail.push([e.timeStamp, e.clientX]);
      drag.trail = drag.trail.filter(([t]) => e.timeStamp - t < 90);
      put(drag.from + e.clientX - drag.x);
    }, { signal });
    const release = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { held, trail } = drag;
      drag = null;
      const [t0, x0] = trail[0];
      const speed = held && e.timeStamp > t0 ? (e.clientX - x0) / (e.timeStamp - t0) : 0;
      const far = Math.abs(x) > innerWidth * 0.35;
      const flicked = Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(x);
      const against = Math.abs(speed) > FLICK && Math.sign(speed) !== Math.sign(x);
      if (e.type === "pointerup" && held && !against && (far || flicked)) leave(Math.sign(x), speed);
      else settle(speed);
    };
    root.addEventListener("pointerup", release, { signal });
    root.addEventListener("pointercancel", release, { signal });
    return () => {
      stop.abort();
      cancelAnimationFrame(raf);
      put(0);
    };
  }, [frame, picture, on, step]);
}
