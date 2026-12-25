"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { createGloves, type Gloves, type Pose, type V3 } from "./glove";

/**
 * The hero is a boxing ring seen through a boxer's eyes. On load three punches come out of the dark:
 * the jab lands the first name, the cross lands the second, and the hook fills the screen and leaves
 * the whole ring behind it. Then the visitor's own gloves come up. They follow the pointer, and a
 * press throws a punch: the letters it lands on are knocked back on springs and the ropes shake.
 *
 * Three layers: the ring (2D canvas), the name (real text), the gloves (WebGL canvas).
 */

type Four = [number, number, number, number];
/** A letter's centre, and its spring: x, y, how far it is knocked back, and its angle. */
type Letter = { el: HTMLElement; cx: number; cy: number; p: Four; v: Four };
type Punch = { side: 0 | 1; x: number; y: number; start: number; landed: boolean };
type Shake = { x: number; start: number; force: number };
type Burst = { x: number; y: number; start: number; size: number; spin: number };

const clamp01 = gsap.utils.clamp(0, 1);
const settleBack = gsap.parseEase("power2.inOut");
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** A punch is out in a tenth of a second and back in three. */
const OUT = 105;
const BACK = 300;
const STIFF: Four = [210, 210, 190, 170];
const DAMP: Four = [13, 13, 12, 11];

export default function Ring() {
  const ringRef = useRef<HTMLCanvasElement>(null);
  const gloveRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const canvas = ringRef.current, gloveCanvas = gloveRef.current;
    const ctx = canvas?.getContext("2d");
    const hero = canvas?.parentElement;
    if (!canvas || !ctx || !gloveCanvas || !hero) return;
    const root = document.documentElement;
    const css = getComputedStyle(root);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const colour = {
      hall: token("--color-ink"), dots: token("--ring-dots"), mat: token("--color-sky"), blue: token("--color-blue"),
      line: token("--color-line"), red: token("--color-glove"), post: token("--color-ink-2"), cloth: token("--color-base"),
    };
    /** Any CSS colour as sRGB from 0 to 1, for WebGL. */
    const rgb = (value: string): V3 => {
      const dot = document.createElement("canvas").getContext("2d");
      if (!dot) return [1, 1, 1];
      dot.fillStyle = value;
      dot.fillRect(0, 0, 1, 1);
      const d = dot.getImageData(0, 0, 1, 1).data;
      return [d[0] / 255, d[1] / 255, d[2] / 255];
    };
    const gloves: Gloves | null = createGloves(gloveCanvas, { leather: rgb(colour.red), trim: rgb(colour.line), band: rgb(colour.mat), cloth: rgb(colour.cloth) });

    /* Tweens write here, the frame reads. */
    const s = { lights: 1, ring: 1, guard: 1, tap: 0 };
    /** The opponent's glove in the opening: where it is on screen, how far away, and which hand. */
    const foe = { on: false, x: 0.5, y: 0.5, depth: 60, left: false, roll: 0 };
    const pointer = { x: 0.5, y: 0.45, px: 0.5, py: 0.45 };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, upright = false, horizon = 0, far = 0, tall = 0, step = 14;
    let letters: Letter[] = [];
    let punches: Punch[] = [], shakes: Shake[] = [], bursts: Burst[] = [];
    let flashes: { x: number; y: number; start: number }[] = [];
    let next: 0 | 1 = 0;
    let intro: gsap.core.Timeline | null = null;
    const hall = document.createElement("canvas"), light = hall.getContext("2d");
    let hallAge = 0;

    const measure = () => {
      w = canvas.clientWidth; h = canvas.clientHeight; upright = w < h * 0.9;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gloves?.resize();
      horizon = h * (upright ? 0.56 : 0.6); far = w * (upright ? 0.07 : 0.13); step = w > 700 ? 14 : 11;
      hall.width = canvas.width; hall.height = Math.round((horizon + step) * dpr);
      light?.setTransform(dpr, 0, 0, dpr, 0, 0);
      hallAge = 0;
      const box = hero.getBoundingClientRect(), name = hero.querySelector(".hero-name")?.getBoundingClientRect();
      /* On an upright screen the ropes start below the name, on a wide one they run behind it. */
      tall = Math.min(h * 0.4, w * 0.5, upright && name ? (horizon - (name.bottom - box.top) - 14) / 1.04 : Infinity);
      letters = [...hero.querySelectorAll<HTMLElement>(".fighter > span")].map((el) => {
        el.style.transform = "";
        const r = el.getBoundingClientRect();
        return { el, cx: r.left - box.left + r.width / 2, cy: r.top - box.top + r.height / 2, p: [0, 0, 0, 0], v: [0, 0, 0, 0] };
      });
    };

    /* ───── A hit ───── */
    const hit = (x: number, y: number, force: number, now: number) => {
      const reach = Math.max(150, w * 0.17) * Math.sqrt(force);
      for (const l of letters) {
        const dx = l.cx - x, dy = l.cy - y, d = Math.hypot(dx, dy), k = Math.exp(-((d / reach) ** 2)) * force;
        l.v[0] += (dx / (d + 60)) * k * 1500;
        l.v[1] += (dy / (d + 60)) * k * 900 - k * 160;
        l.v[2] += k * 7.5;
        l.v[3] += (dx / (d + 60)) * k * 420 + (dy > 0 ? -90 : 90) * k;
      }
      shakes.push({ x: x / w, start: now, force });
      bursts.push({ x, y, start: now, size: Math.max(110, Math.min(w, h) * 0.2) * force, spin: x * 0.01 });
    };
    const spring = (dt: number) => {
      for (const l of letters) {
        for (let n = 0; n < 4; n++) { l.v[n] += (-STIFF[n] * l.p[n] - DAMP[n] * l.v[n]) * dt; l.p[n] += l.v[n] * dt; }
        const still = l.v.every((v) => Math.abs(v) < 0.05) && l.p.every((p) => Math.abs(p) < 0.02);
        l.el.style.transform = still ? "" : `translate(${l.p[0].toFixed(1)}px, ${l.p[1].toFixed(1)}px) rotate(${l.p[3].toFixed(2)}deg) scale(${Math.max(0.3, 1 - l.p[2]).toFixed(3)})`;
      }
    };

    /* ───── The ring ───── */
    const ropeShift = (x: number, now: number) => {
      let y = 0;
      for (const q of shakes) {
        const t = (now - q.start) / 1000, near = 1 - Math.abs(x - q.x) / (x < q.x ? q.x + 0.15 : 1.15 - q.x);
        y += q.force * 26 * Math.max(0, near) * Math.exp(-3.4 * t) * Math.cos(t * 34);
      }
      return y;
    };
    const paintLight = (on: CanvasRenderingContext2D, now: number) => {
      on.clearRect(0, 0, w, horizon + step);
      /* The hall is a halftone: every dot is as large as the light that falls on it. */
      const sway = Math.sin(now / 3800) * 0.05, lamps = [[0.2, 0.52 + sway], [0.8, 0.48 - sway], [0.5, 0.5 + sway * 0.6]];
      on.fillStyle = colour.dots;
      on.beginPath();
      for (let row = 0, y = step / 2; y < horizon + 6; y += step, row++) for (let x = (row % 2) * (step / 2); x < w + step; x += step) {
        const fall = y / horizon;
        let light = 0.13 + 0.1 * Math.sin(x * 0.011 + row * 0.35) * fall;
        for (const [from, to] of lamps) light += Math.max(0, 1 - Math.abs(x / w - lerp(from, to, fall * 1.3)) / (0.035 + fall * 0.13)) * 0.62 * (1 - fall * 0.25);
        const r = step * 0.56 * Math.sqrt(Math.min(1, Math.max(0, light)) * s.lights);
        if (r > 0.6) { on.moveTo(x + r, y); on.arc(x, y, r, 0, 7); }
      }
      on.fill();
    };
    const drawHall = (now: number) => {
      if (!light) return;
      ctx.fillStyle = colour.hall;
      ctx.fillRect(0, 0, w, h);
      /* The light only drifts, so its few thousand dots are drawn again every fourth time. */
      if (hallAge++ % 4 === 0) paintLight(light, now);
      ctx.drawImage(hall, 0, 0, w, horizon + step);
      /* Cameras go off in the crowd. */
      ctx.fillStyle = colour.line;
      flashes = flashes.filter((f) => {
        const k = 1 - (now - f.start) / 170;
        if (k <= 0) return false;
        ctx.beginPath(); ctx.arc(f.x, f.y, step * 1.1 * k, 0, 7); ctx.fill();
        return true;
      });
    };
    const drawRing = (now: number) => {
      const floor = horizon + 6, edge = w * 0.34;
      /* The mat runs from the far posts to beyond both sides of the screen. */
      const slab = (fill: string, inset: number, top: number, spread: number) => {
        ctx.fillStyle = fill;
        ctx.beginPath(); ctx.moveTo(far + inset, floor + top); ctx.lineTo(w - far - inset, floor + top); ctx.lineTo(w + edge + spread, h); ctx.lineTo(-edge - spread, h); ctx.fill();
      };
      slab(colour.blue, -26, -8, 60);
      slab(colour.mat, 8, 6, 0);

      /* Four ropes: across the back, and past the posts towards the viewer. */
      const thick = Math.max(5, Math.min(11, w * 0.0075));
      ctx.lineCap = ctx.lineJoin = "round";
      [colour.red, colour.line, colour.mat, colour.line].forEach((stroke, n) => {
        const y = horizon - tall * (0.94 - n * 0.24), near = lerp(y, h * 0.5 + (y - h * 0.5) * 2.5, 1.02);
        const path = new Path2D();
        path.moveTo(-w * 0.02, near);
        path.lineTo(far, y);
        for (let k = 1; k <= 36; k++) { const x = lerp(far, w - far, k / 36); path.lineTo(x, y + ropeShift(x / w, now) * Math.sin((k / 36) * Math.PI) ** 0.6 || y); }
        path.lineTo(w - far, y);
        path.lineTo(w * 1.02, near);
        ctx.strokeStyle = colour.hall; ctx.lineWidth = thick + 7; ctx.stroke(path);
        ctx.strokeStyle = stroke; ctx.lineWidth = thick; ctx.stroke(path);
      });

      /* A red corner and a blue one. */
      const pad = Math.max(16, w * 0.02), top = horizon - tall * 1.04;
      for (const [x, fill] of [[far, colour.red], [w - far, colour.blue]] as const) {
        ctx.fillStyle = colour.post; ctx.fillRect(x - pad * 0.28, top - 10, pad * 0.56, tall * 1.04 + 22);
        ctx.fillStyle = colour.hall; ctx.beginPath(); ctx.roundRect(x - pad * 0.62 - 3, top - 3, pad * 1.24 + 6, tall * 0.86 + 6, 9); ctx.fill();
        ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x - pad * 0.62, top, pad * 1.24, tall * 0.86, 6); ctx.fill();
      }
    };
    const drawBursts = (now: number) => {
      ctx.fillStyle = colour.line;
      bursts = bursts.filter((b) => {
        const t = Math.max(0, now - b.start) / 260;
        if (t >= 1) return false;
        const r = b.size * (0.35 + 0.85 * (1 - (1 - t) ** 3)), inner = r * lerp(0.42, 0.98, t);
        const point = (n: number, d: number) => { const a = b.spin + (n / 26) * Math.PI * 2; ctx.lineTo(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d); };
        ctx.beginPath();
        for (let n = 0; n <= 26; n++) point(n, n % 2 ? inner * 0.62 : r * (0.78 + 0.22 * Math.sin((n % 26) * 5.1 + b.spin)));
        for (let n = 26; n >= 0; n--) point(n, inner * 0.6 * t);
        ctx.fill("evenodd");
        return true;
      });
    };

    /* ───── The gloves ───── */
    const poses = (now: number): Pose[] => {
      if (!gloves) return [];
      const list: Pose[] = [], depth = 9;
      const scale = upright ? 0.72 : 0.98 * Math.min(1.15, Math.max(0.62, w / h / 1.6));
      if (s.guard > 0) for (const side of [0, 1] as const) {
        const dir = side ? 1 : -1, live = punches.find((p) => p.side === side);
        const breathe = reduced ? 0 : Math.sin(now / 640 + side * 1.3) * 0.008;
        const x = 0.5 + dir * lerp(upright ? 0.37 : 0.36, upright ? 0.12 : 0.062, s.tap) + (pointer.px - 0.5) * 0.05;
        const y = lerp(1.5, upright ? (h < 600 ? 1.04 : h < 720 ? 0.98 : 0.93) : 0.8, s.guard) + breathe + (pointer.py - 0.5) * 0.045 - (upright ? 0 : s.tap * 0.06);
        const rest: V3 = [-dir * lerp(0.34, 0.75, s.tap), 0.95, -0.5];
        let at = gloves.at(x, y, depth), aim = rest, roll = dir * -0.25;
        if (live) {
          const t = now - live.start, k = t < OUT ? clamp01(t / OUT) ** 1.6 : 1 - settleBack(clamp01((t - OUT) / BACK));
          const goal = gloves.at(live.x / w, live.y / h, depth * 1.32), from = gloves.at(0.5 + dir * (upright ? 0.75 : 0.42), 1.75, depth * 0.62);
          at = lerp3(at, goal, k);
          aim = lerp3(rest, [(goal[0] - from[0]) / 6, (goal[1] - from[1]) / 6, (goal[2] - from[2]) / 6], Math.min(1, k * 1.3));
          roll = lerp(roll, dir * 0.35, k);
        }
        list.push({ at, aim, roll, scale, left: !side });
      }
      if (foe.on) list.push({ at: gloves.at(foe.x, foe.y, foe.depth), aim: [(0.5 - foe.x) * 0.5, (foe.y - 0.5) * 0.3 + 0.06, 1], roll: foe.roll, scale: 1.5, left: foe.left });
      return list;
    };

    /* ───── Every frame ───── */
    let raf = 0, last = 0, visible = true, tick = 0;
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      pointer.px += (pointer.x - pointer.px) * Math.min(1, dt * 7);
      pointer.py += (pointer.y - pointer.py) * Math.min(1, dt * 7);
      for (const p of punches) if (!p.landed && now - p.start >= OUT) { p.landed = true; hit(p.x, p.y, 1, now); }
      punches = punches.filter((p) => now - p.start < OUT + BACK);
      shakes = shakes.filter((q) => now - q.start < 1500);
      if (s.lights === 1 && Math.random() < dt * 5) flashes.push({ x: Math.random() * w, y: Math.random() * horizon * 0.95, start: now });
      /* The hall only drifts, so half the frames are enough for it when nothing has been hit. */
      if (intro || shakes.length || bursts.length || tick++ % 2 === 0) { drawHall(now); if (s.ring) drawRing(now); drawBursts(now); }
      spring(dt);
      gloves?.draw(poses(now));
      wake();
    };
    const wake = () => { if (!raf && !reduced && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    const still = () => { drawHall(0); drawRing(0); gloves?.draw(poses(0)); };

    const settle = () => {
      intro = null;
      foe.on = false;
      Object.assign(s, { lights: 1, ring: 1, guard: 1, tap: 0 });
      hero.style.transform = "";
      root.classList.replace("intro", "ready");
      if (reduced) still(); else wake();
    };
    const finish = () => { if (intro) { intro.kill(); gsap.killTweensOf([s, foe, hero]); settle(); } };

    const ro = new ResizeObserver(() => { measure(); if (reduced) still(); });
    ro.observe(canvas);
    measure();
    document.fonts?.ready.then(measure);
    const off = new AbortController();
    const { signal } = off;

    if (reduced || !root.classList.contains("intro") || window.scrollY > 40) settle();
    else {
      Object.assign(s, { lights: 0, ring: 0, guard: 0, tap: 0 });
      const tl = gsap.timeline({ onComplete: settle });
      intro = tl;
      const lines = [...hero.querySelectorAll<HTMLElement>(".fighter")];
      const rock = (at: number, by: number) =>
        tl.fromTo(hero, { x: by, y: -by * 0.6, rotate: by * 0.03 }, { x: 0, y: 0, rotate: 0, duration: 0.5, ease: "elastic.out(1.2, 0.28)", immediateRender: false }, at);
      /** A punch out of the dark, towards the viewer. It lands at `at`. */
      const throwAt = (at: number, x: number, y: number, left: boolean, close: number) => {
        tl.call(() => { Object.assign(foe, { on: true, left, x: left ? 0.36 : 0.64, y: 0.62, depth: 60, roll: left ? 0.5 : -0.5 }); }, [], at - 0.345);
        tl.to(foe, { x, y, roll: left ? -0.2 : 0.2, duration: 0.34, ease: "power2.in" }, at - 0.34);
        tl.to(foe, { depth: close, duration: 0.34, ease: "expo.in" }, at - 0.34);
      };
      const land = (n: number) => {
        const r = lines[n].getBoundingClientRect(), box = hero.getBoundingClientRect();
        hero.classList.add(n ? "two" : "one");
        hit(r.left - box.left + r.width * (n ? 0.68 : 0.32), r.top - box.top + r.height / 2, 1.35, performance.now());
      };
      tl.to(s, { lights: 1, duration: 0.5, ease: "steps(3)" }, 0.1);
      throwAt(0.95, 0.4, 0.36, true, 5.2);
      tl.call(land, [0], 0.95);
      rock(0.95, -16);
      tl.to(foe, { depth: 60, y: 0.62, duration: 0.22, ease: "power2.in" }, 1.0);
      throwAt(1.6, 0.6, 0.54, false, 5);
      tl.call(land, [1], 1.6);
      rock(1.6, 18);
      tl.to(foe, { depth: 60, y: 0.62, duration: 0.28, ease: "power2.in" }, 1.65);
      /* The hook nearly fills the screen, and the ring lights up around it as it lands. */
      throwAt(2.42, 0.5, 0.52, true, 2.7);
      tl.set(s, { ring: 1 }, 2.42);
      rock(2.42, -26);
      tl.call(() => hit(w / 2, h * 0.45, 1.7, performance.now()), [], 2.52);
      tl.to(foe, { depth: 60, duration: 0.5, ease: "power3.in" }, 2.52);
      tl.call(() => { root.classList.replace("intro", "ready"); }, [], 2.6);
      tl.call(() => { foe.on = false; }, [], 3.02);
      /* The visitor's gloves come up and touch. */
      tl.to(s, { guard: 1, duration: 0.55, ease: "back.out(1.5)" }, 2.95);
      tl.to(s, { tap: 1, duration: 0.2, ease: "power2.in", yoyo: true, repeat: 1 }, 3.5);
      tl.call(() => { shakes.push({ x: 0.5, start: performance.now(), force: 0.35 }); }, [], 3.7);
      wake();

      const once = { signal, passive: true };
      window.addEventListener("wheel", finish, once);
      window.addEventListener("touchmove", finish, once);
      window.addEventListener("keydown", finish, once);
      skipRef.current?.addEventListener("click", finish, once);
    }

    if (!reduced) {
      hero.addEventListener("pointermove", (e) => {
        const box = hero.getBoundingClientRect();
        pointer.x = (e.clientX - box.left) / w; pointer.y = (e.clientY - box.top) / h;
      }, { signal });
      hero.addEventListener("click", (e) => {
        if (intro || (e.target as Element).closest("a, button")) return;
        const box = hero.getBoundingClientRect();
        /* Hands take turns, unless one is still out there. */
        const out = (n: 0 | 1) => punches.some((p) => p.side === n);
        const side = out(next) ? ((1 - next) as 0 | 1) : next;
        if (out(side)) return;
        punches.push({ side, x: e.clientX - box.left, y: e.clientY - box.top, start: performance.now(), landed: false });
        next = (1 - side) as 0 | 1;
      }, { signal });
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
    io.observe(canvas);
    document.addEventListener("visibilitychange", wake, { signal });

    return () => {
      off.abort(); ro.disconnect(); io.disconnect();
      cancelAnimationFrame(raf);
      intro?.kill(); gsap.killTweensOf([s, foe, hero]);
      hero.style.transform = "";
    };
  }, []);

  return (
    <>
      <canvas ref={ringRef} className="ring" aria-hidden="true" />
      <canvas ref={gloveRef} className="gloves" aria-hidden="true" />
      <button ref={skipRef} type="button" className="skip-intro">Skip intro</button>
    </>
  );
}
