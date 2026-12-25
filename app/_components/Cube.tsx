"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * The hero is a Rubik's Cube on one canvas. On load it flies together scrambled, solves itself
 * with real layer turns, and the last turn is what brings the page in. Afterwards it can be
 * played: swipe a sticker to turn its row, tap a face to turn it, drag beside the cube to look
 * around it. Left alone, it undoes the visitor's turns and is solved again.
 *
 * Axes: x right, y up, z towards the viewer. One cubie is one unit wide.
 */

type V3 = [number, number, number];
type M3 = [V3, V3, V3]; // rows
type Move = { axis: 0 | 1 | 2; layer: number; dir: 1 | -1 };
type Cubie = { home: V3; at: V3; m: M3 };
/** An outer face of a cubie as last drawn, for finding what was pressed. */
type Sticker = { path: number[]; at: V3; normal: V3 };

const AXES: V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const IDENTITY: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const FACES: V3[] = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, -1, 0], [0, 0, -1], [-1, 0, 0]];
const FACE_TOKENS = ["--cube-up", "--cube-front", "--cube-right", "--cube-down", "--cube-back", "--cube-left"];

/** Turns that take the solved cube apart. The opening plays them backwards. */
const SCRAMBLE: Move[] = [
  { axis: 0, layer: 1, dir: 1 }, { axis: 1, layer: 1, dir: -1 }, { axis: 2, layer: 1, dir: 1 },
  { axis: 0, layer: -1, dir: 1 }, { axis: 1, layer: 0, dir: 1 }, { axis: 2, layer: -1, dir: -1 },
  { axis: 1, layer: -1, dir: 1 }, { axis: 0, layer: 0, dir: -1 }, { axis: 2, layer: 1, dir: -1 },
  { axis: 1, layer: 1, dir: 1 }, { axis: 0, layer: 1, dir: 1 }, { axis: 2, layer: 0, dir: 1 },
];

const REST = { yaw: -0.62, pitch: 0.46 };
const DISTANCE = 13;

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const apply = (m: M3, v: V3): V3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
const column = (m: M3, n: number): V3 => [m[0][n], m[1][n], m[2][n]];
const mul = (a: M3, b: M3): M3 => a.map((row) => [0, 1, 2].map((n) => dot(row, column(b, n)))) as M3;
const round = (v: V3) => v.map(Math.round) as V3;
const rotation = (axis: number, angle: number): M3 => {
  const c = Math.cos(angle), s = Math.sin(angle);
  if (axis === 0) return [[1, 0, 0], [0, c, -s], [0, s, c]];
  if (axis === 1) return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const undo = (moves: Move[]) => moves.map((m) => ({ ...m, dir: -m.dir as 1 | -1 })).reverse();

/** The outline of a sticker with rounded corners, in units of one cubie. */
const OUTLINE: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], corner) =>
  [0, 1, 2, 3].map((n): [number, number] => {
    const a = (corner + n / 3) * (Math.PI / 2);
    return [sx * 0.31 + 0.115 * Math.cos(a), sy * 0.31 + 0.115 * Math.sin(a)];
  })
);
const SQUARE: [number, number][] = [[0.47, 0.47], [-0.47, 0.47], [-0.47, -0.47], [0.47, -0.47]];

const makeCubies = (): Cubie[] => {
  const out: Cubie[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1])
    if (x || y || z) out.push({ home: [x, y, z], at: [x, y, z], m: IDENTITY });
  return out;
};

export default function Cube() {
  const ref = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const root = document.documentElement;
    const css = getComputedStyle(root);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const colors = FACE_TOKENS.map(token);
    const body = token("--cube-body"), ground = token("--color-base"), sky = token("--color-sky"), shadow = token("--color-ink");

    /* Everything the drawing depends on. Tweens write here, draw() reads. */
    const s = { apart: 0, spin: 0, flood: 1, rest: 1, scale: 1, sway: 0, scroll: 0, yaw: 0, pitch: 0, solve: 0 };
    let cubies = makeCubies();
    let turning: { move: Move; angle: number } | null = null;
    let history: Move[] = [];
    let stickers: Sticker[] = [];
    let w = 0, h = 0;
    let place = { x: 0, y: 0, unit: 1 };
    let project: (p: V3) => [number, number] = () => [0, 0];

    const commit = ({ axis, layer, dir }: Move) => {
      const r = rotation(axis, dir * (Math.PI / 2)).map(round) as M3;
      for (const c of cubies) if (c.at[axis] === layer) { c.at = round(apply(r, c.at)); c.m = mul(r, c.m).map(round) as M3; }
    };

    const draw = () => {
      if (!w) return;
      const view = mul(rotation(0, REST.pitch + s.pitch + s.scroll * 0.35), rotation(1, REST.yaw + s.yaw + s.spin + (s.sway - 0.5) * 0.24 + s.scroll * 1.9));
      const camera: V3 = [view[2][0] * DISTANCE, view[2][1] * DISTANCE, view[2][2] * DISTANCE];
      const x = lerp(w / 2, place.x, s.rest), y = lerp(h / 2, place.y, s.rest) + s.scroll * h * 0.22;
      const unit = lerp(Math.min(w, h) / 6.4, place.unit, s.rest) * s.scale;
      project = (p) => {
        const v = apply(view, p), k = (unit * DISTANCE) / (DISTANCE - v[2]);
        return [x + v[0] * k, y - v[1] * k];
      };
      const trace = (points: number[]) => {
        ctx.beginPath();
        for (let n = 0; n < points.length; n += 2) ctx.lineTo(points[n], points[n + 1]);
        ctx.closePath();
      };

      ctx.fillStyle = s.flood < 1 ? sky : ground;
      ctx.fillRect(0, 0, w, h);
      if (s.flood > 0 && s.flood < 1) {
        ctx.fillStyle = ground;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, s.flood * Math.hypot(w, h) * 0.52, 0, 7);
        ctx.fill();
      }

      /* Farthest first. A turning layer is kept whole, because flat planes part it from its neighbours. */
      const twist = turning && rotation(turning.move.axis, turning.angle);
      const items = cubies.map((c) => {
        const inTurn = twist && turning && c.at[turning.move.axis] === turning.move.layer;
        const m = inTurn ? mul(twist, c.m) : c.m;
        /* Before they meet, the cubies hang apart and tumble in from different distances. */
        const reach = 1 + s.apart * (2.2 + ((c.home[0] * 5 + c.home[1] * 3 + c.home[2] * 7 + 15) % 7) * 0.45);
        const own = inTurn ? apply(twist, c.at) : c.at;
        const centre: V3 = [own[0] * reach, own[1] * reach, own[2] * reach];
        const away = add(camera, centre, -1);
        const slab = turning ? Math.abs(c.at[turning.move.axis] - camera[turning.move.axis]) : 0;
        return { c, m, centre, slab, far: dot(away, away) };
      });
      items.sort((a, b) => b.slab - a.slab || b.far - a.far);

      stickers = [];
      ctx.lineJoin = "round";
      ctx.lineWidth = unit * 0.06;
      for (const { c, m, centre } of items) {
        FACES.forEach((face, n) => {
          const normal = apply(m, face);
          const middle = add(centre, normal, 0.5);
          if (dot(normal, add(camera, middle, -1)) <= 0) return;
          const u = apply(m, [face[1], face[2], face[0]]), v = cross(normal, u);
          const outline = (shape: [number, number][]) => shape.flatMap(([a, b]) => project(add(add(middle, u, a), v, b)));
          const edge = outline(SQUARE);
          trace(edge);
          ctx.fillStyle = ctx.strokeStyle = body;
          ctx.fill();
          ctx.stroke();
          if (dot(c.home, face) !== 1) return;
          trace(outline(OUTLINE));
          ctx.fillStyle = colors[n];
          ctx.fill();
          /* Light comes from above and a little to the left. */
          const lit = apply(view, normal);
          ctx.globalAlpha = Math.max(0, 0.24 - 0.3 * (lit[1] * 0.75 + lit[2] * 0.6 - lit[0] * 0.3));
          ctx.fillStyle = shadow;
          ctx.fill();
          ctx.globalAlpha = 1;
          stickers.push({ path: edge, at: c.at, normal: round(normal) });
        });
      }
    };

    /** Where the cube rests: beside the name, or under the text on a narrow screen. */
    const measure = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      if (w > 960 || w > h * 1.3) {
        const wide = Math.min(w, 1760);
        place = { x: w / 2 + wide * 0.245, y: h * 0.545, unit: Math.min(wide * 0.45, h * 0.84) / 4.75 };
      } else {
        const box = canvas.getBoundingClientRect();
        const text = canvas.parentElement?.querySelector(".hero-side")?.getBoundingClientRect();
        const free = Math.max(h * 0.3, box.bottom - (text?.bottom ?? box.top + h * 0.6));
        place = { x: w / 2, y: h - free * 0.47, unit: Math.min(w * 0.8, free * 0.86) / 4.75 };
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    /** One tween plays a whole run of turns, so a dropped frame can never lose one. */
    const play = (moves: Move[], vars: gsap.TweenVars) => {
      let done = 0;
      s.solve = 0;
      return gsap.to(s, {
        solve: moves.length, ...vars,
        onUpdate: () => {
          while (done < moves.length && s.solve >= done + 1) commit(moves[done++]);
          turning = done < moves.length ? { move: moves[done], angle: moves[done].dir * (Math.PI / 2) * smooth(s.solve - done) } : null;
          draw();
        },
      });
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off = new AbortController();
    const { signal } = off;
    let intro: gsap.core.Timeline | null = null;
    let run: gsap.core.Tween | null = null;
    let sway: gsap.core.Tween | null = null;
    let waiting: gsap.core.Tween | null = null;

    const arrive = () => root.classList.replace("intro", "ready");
    const idle = () => {
      intro = null;
      if (reduced) return;
      sway = gsap.fromTo(s, { sway: 0.5 }, { sway: 1, duration: 2.4, ease: "sine.out", onUpdate: draw, onComplete: () => {
        sway = gsap.to(s, { sway: 0, duration: 4.8, ease: "sine.inOut", yoyo: true, repeat: -1, onUpdate: draw });
      } });
    };
    const settle = () => {
      cubies = makeCubies(); turning = null;
      Object.assign(s, { apart: 0, spin: 0, flood: 1, rest: 1, scale: 1, sway: 0.5 });
      arrive();
      draw();
      idle();
    };
    const finish = () => {
      if (!intro) return;
      intro.kill();
      gsap.killTweensOf(s);
      settle();
    };

    const ro = new ResizeObserver(measure);
    ro.observe(canvas);

    if (reduced || !root.classList.contains("intro") || window.scrollY > 40) { measure(); settle(); }
    else {
      SCRAMBLE.forEach(commit);
      Object.assign(s, { apart: 1, spin: -4.6, flood: 0, rest: 0, scale: 0.4, sway: 0.5 });
      measure();
      const solved = 2.95;
      intro = gsap.timeline({ onUpdate: draw, onComplete: idle });
      intro.to(s, { apart: 0, scale: 1, duration: 0.95, ease: "expo.inOut" }, 0);
      intro.to(s, { spin: 0, duration: solved + 0.5, ease: "power2.out" }, 0);
      intro.add(play(undo(SCRAMBLE), { duration: solved - 0.85, ease: "power1.in" }), 0.85);
      /* The last layer clicks home: the cube squeezes, the ground turns navy and the page arrives. */
      intro.to(s, { scale: 0.9, duration: 0.1, ease: "power2.out" }, solved);
      intro.to(s, { scale: 1, duration: 0.8, ease: "elastic.out(1, 0.45)" }, solved + 0.1);
      intro.to(s, { flood: 1, duration: 0.75, ease: "power3.inOut" }, solved + 0.02);
      intro.to(s, { rest: 1, duration: 0.95, ease: "power3.inOut" }, solved + 0.12);
      intro.call(arrive, [], solved + 0.55);

      const once = { signal, passive: true };
      window.addEventListener("wheel", finish, once);
      window.addEventListener("touchmove", finish, once);
      window.addEventListener("keydown", finish, once);
      skipRef.current?.addEventListener("click", finish, once);
    }

    /* ───── Playing with it ───── */
    const turn = (move: Move) => {
      waiting?.kill();
      history.push(move);
      run = play([move], { duration: reduced ? 0 : 0.32, ease: "power2.out" });
      if (reduced) { run.progress(1); return; }
      waiting = gsap.delayedCall(3.5, () => {
        const back = undo(history);
        history = [];
        run = play(back, { duration: 0.3 + back.length * 0.16, ease: "power1.inOut" });
      });
    };
    const inside = (path: number[], px: number, py: number) => {
      let hit = false;
      for (let a = 0, b = path.length - 2; a < path.length; b = a, a += 2)
        if (path[a + 1] > py !== path[b + 1] > py && px < ((path[b] - path[a]) * (py - path[a + 1])) / (path[b + 1] - path[a + 1]) + path[a]) hit = !hit;
      return hit;
    };
    const pick = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return stickers.findLast((k) => inside(k.path, e.clientX - r.left, e.clientY - r.top)) ?? null;
    };
    const toMove = (spin: V3, at: V3): Move => {
      const axis = spin.findIndex((n) => n !== 0) as 0 | 1 | 2;
      return { axis, layer: at[axis], dir: spin[axis] > 0 ? 1 : -1 };
    };
    /** The turn that carries the pressed sticker the way the pointer went. */
    const swipe = ({ at, normal }: Sticker, dx: number, dy: number): Move => {
      const from = project(add(at, normal, 0.5));
      let best: V3 = AXES[0], score = -Infinity;
      for (const a of AXES) for (const sign of [1, -1]) {
        if (dot(a, normal)) continue;
        const way = a.map((n) => n * sign) as V3, to = project(add(add(at, normal, 0.5), way));
        const vx = to[0] - from[0], vy = to[1] - from[1], along = (vx * dx + vy * dy) / Math.hypot(vx, vy);
        if (along > score) { score = along; best = way; }
      }
      return toMove(cross(normal, best), at);
    };

    let press: { x: number; y: number; on: Sticker | null; used: boolean } | null = null;
    canvas.addEventListener("pointerdown", (e) => {
      if (intro || e.button) return;
      /* A press during a turn finishes it first, so quick hands are never ignored. */
      if (run?.isActive()) run.progress(1);
      press = { x: e.clientX, y: e.clientY, on: pick(e), used: false };
      canvas.setPointerCapture(e.pointerId);
      gsap.killTweensOf(s, "yaw,pitch");
    }, { signal });
    canvas.addEventListener("pointermove", (e) => {
      if (!press) { canvas.style.cursor = !intro && pick(e) ? "grab" : ""; return; }
      const dx = e.clientX - press.x, dy = e.clientY - press.y;
      if (press.on) {
        if (press.used || Math.hypot(dx, dy) < 14) return;
        press.used = true;
        turn(swipe(press.on, dx, dy));
      } else {
        s.yaw += dx * 0.008;
        s.pitch = gsap.utils.clamp(-1.2, 0.9, s.pitch + dy * 0.006);
        press.x = e.clientX; press.y = e.clientY; press.used = true;
        draw();
      }
    }, { signal });
    const release = (tapped: boolean) => {
      if (press?.on && !press.used && tapped) turn(toMove(press.on.normal.map((n) => -n) as V3, press.on.normal));
      if (press && !press.on) gsap.to(s, { yaw: 0, pitch: 0, duration: reduced ? 0 : 1.4, ease: "elastic.out(1, 0.6)", onUpdate: draw });
      press = null;
    };
    canvas.addEventListener("pointerup", () => release(true), { signal });
    canvas.addEventListener("pointercancel", () => release(false), { signal });

    /* Scrolling away spins the cube; out of sight, it stops. */
    window.addEventListener("scroll", () => {
      if (reduced || intro || window.scrollY > h * 1.1) return;
      s.scroll = Math.min(1, window.scrollY / h);
      if (!sway?.isActive()) draw();
    }, { signal, passive: true });
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) sway?.resume(); else sway?.pause(); });
    io.observe(canvas);

    return () => {
      off.abort(); ro.disconnect(); io.disconnect();
      intro?.kill(); waiting?.kill(); gsap.killTweensOf(s);
    };
  }, []);

  return (
    <>
      <canvas ref={ref} className="cube" aria-hidden="true" />
      <button ref={skipRef} type="button" className="skip-intro">Skip intro</button>
    </>
  );
}
