"use client";

import { useEffect, useRef } from "react";

type M3 = number[]; // 3x3 row-major
type Cubie = { el: HTMLDivElement; p: [number, number, number]; m: M3 };
type Move = { axis: 0 | 1 | 2; layer: -1 | 0 | 1; dir: 1 | -1 };

const I: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul = (a: M3, b: M3): M3 => {
  const r = new Array(9).fill(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j];
  return r;
};
const rot = (axis: number, deg: number): M3 => {
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  if (axis === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};
const apply = (m: M3, p: number[]) => [0, 1, 2].map((i) => m[i * 3] * p[0] + m[i * 3 + 1] * p[1] + m[i * 3 + 2] * p[2]);
const css = (m: M3, t: number[]) =>
  `matrix3d(${m[0]},${m[3]},${m[6]},0,${m[1]},${m[4]},${m[7]},0,${m[2]},${m[5]},${m[8]},0,${t[0]},${t[1]},${t[2]},1)`;
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

const FACES = ["front", "back", "right", "left", "top", "bottom"] as const;
const POSITIONS: [number, number, number][] = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) POSITIONS.push([x, y, z]);

/** Which outer faces of a cubie carry a sticker, from its solved position (CSS axes: y points down). */
const stickers = ([x, y, z]: number[]) => ({ front: z === 1, back: z === -1, right: x === 1, left: x === -1, top: y === -1, bottom: y === 1 });

/**
 * A 3x3 cube that scrambles itself at an idle pace, then solves at speedcubing pace,
 * on a loop. Every layer turn is a real turn: cubies carry their position and orientation.
 * Drag to look around it.
 */
export default function RubiksCube() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = sceneRef.current, cube = cubeRef.current;
    if (!scene || !cube) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const cubies: Cubie[] = Array.from(cube.querySelectorAll<HTMLDivElement>("[data-cubie]")).map((el, n) => ({
      el, p: [...POSITIONS[n]] as [number, number, number], m: [...I],
    }));
    let size = cubies[0].el.offsetWidth;
    const place = (c: Cubie, turn: M3 = I) => {
      const m = mul(turn, c.m);
      const t = apply(turn, c.p).map((v) => v * size);
      c.el.style.transform = css(m, t);
    };
    cubies.forEach((c) => place(c));

    /* View: a slow drift, plus whatever the pointer adds. */
    const view = { x: -26, y: -36, dx: 0, dy: 0, vx: 0, vy: 0 };
    let drag: { x: number; y: number } | null = null;
    const setView = (t: number) => {
      const drift = reduced ? 0 : Math.sin(t / 2600) * 10;
      cube.style.transform = `rotateX(${view.x + view.dx}deg) rotateY(${view.y + view.dy + drift}deg)`;
    };

    /* Moves */
    let raf = 0, running = false, visible = true;
    let queue: { move: Move; dur: number; pause: number }[] = [];
    let current: { move: Move; dur: number; pause: number; t0: number; layer: Cubie[] } | null = null;
    let waitUntil = 0;

    const randomMoves = (n: number) => {
      const out: Move[] = [];
      while (out.length < n) {
        const m: Move = { axis: ((Math.random() * 3) | 0) as 0 | 1 | 2, layer: (((Math.random() * 3) | 0) - 1) as -1 | 0 | 1, dir: Math.random() < 0.5 ? 1 : -1 };
        const prev = out[out.length - 1];
        if (prev && prev.axis === m.axis) continue; // keep consecutive turns on different axes so every turn reads
        out.push(m);
      }
      return out;
    };
    const plan = () => {
      const scramble = randomMoves(9);
      queue.push(...scramble.map((move, n) => ({ move, dur: 420, pause: n === scramble.length - 1 ? 1400 : 140 })));
      const solve = scramble.slice().reverse().map((m) => ({ ...m, dir: (m.dir * -1) as 1 | -1 }));
      queue.push(...solve.map((move, n) => ({ move, dur: 190, pause: n === solve.length - 1 ? 2600 : 20 })));
    };

    const finish = () => {
      if (!current) return;
      const r = rot(current.move.axis, 90 * current.move.dir).map(Math.round);
      for (const c of current.layer) {
        c.p = apply(r, c.p).map(Math.round) as [number, number, number];
        c.m = mul(r, c.m).map(Math.round);
        place(c);
      }
      current = null;
    };

    const frame = (now: number) => {
      raf = 0;
      if (!drag) { view.dx *= 0.94; view.dy *= 0.94; }
      setView(now);
      if (!reduced) {
        if (current) {
          const k = Math.min(1, (now - current.t0) / current.dur);
          const turn = rot(current.move.axis, 90 * current.move.dir * ease(k));
          for (const c of current.layer) place(c, turn);
          if (k >= 1) { waitUntil = now + current.pause; finish(); }
        } else if (now >= waitUntil) {
          if (!queue.length) plan();
          const next = queue.shift()!;
          const layer = cubies.filter((c) => c.p[next.move.axis] === next.move.layer);
          current = { ...next, t0: now, layer };
        }
      }
      if (running) raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!running && visible && !document.hidden) { running = true; raf = requestAnimationFrame(frame); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); raf = 0; };

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(scene);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; scene.setPointerCapture(e.pointerId); scene.classList.add("grabbing"); };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      view.dy += (e.clientX - drag.x) * 0.45;
      view.dx = Math.max(-60, Math.min(60, view.dx - (e.clientY - drag.y) * 0.45));
      drag = { x: e.clientX, y: e.clientY };
      if (!running) setView(performance.now());
    };
    const up = () => { drag = null; scene.classList.remove("grabbing"); };
    scene.addEventListener("pointerdown", down);
    scene.addEventListener("pointermove", move);
    scene.addEventListener("pointerup", up);
    scene.addEventListener("pointercancel", up);

    const ro = new ResizeObserver(() => { size = cubies[0].el.offsetWidth; cubies.forEach((c) => place(c)); });
    ro.observe(scene);

    setView(0);
    if (!reduced) start();

    return () => {
      stop(); io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      scene.removeEventListener("pointerdown", down);
      scene.removeEventListener("pointermove", move);
      scene.removeEventListener("pointerup", up);
      scene.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <div ref={sceneRef} className="cube-scene" aria-hidden="true">
      <div ref={cubeRef} className="cube">
        {POSITIONS.map((p, n) => {
          const s = stickers(p);
          return (
            <div key={n} className="cubie" data-cubie>
              {FACES.map((f) => (
                <span key={f} className={`face ${f}${s[f] ? ` sticker s-${f}` : ""}`} />
              ))}
            </div>
          );
        })}
      </div>
      <div className="cube-shadow" />
    </div>
  );
}
