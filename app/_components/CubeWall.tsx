"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * The hero is a wall of Rubik's Cubes, the way cube mosaics are really made, and it spells the name.
 * On load one scrambled cube flies together and solves itself, then turns its face to the viewer:
 * it is one cube in a wall that spreads out around it, and the stickers flip until the name is there.
 * Afterwards cubes in the wall keep turning, stickers light up under the pointer, and a press sends
 * a ripple of colour outwards.
 *
 * Axes of the opening cube: x right, y up, z towards the viewer. One cubie is one unit wide.
 */

type V3 = [number, number, number];
type M3 = [V3, V3, V3]; // rows
type Move = { axis: 0 | 1 | 2; layer: number; dir: 1 | -1 };
type Cubie = { home: V3; at: V3; m: M3 };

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
/** Height of the site bar, which covers the top of the wall. */
const BAR = 72;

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

/** Seven rows of six stickers a letter, with strokes two stickers wide. */
const LETTERS: Record<string, string[]> = {
  N: ["##..##", "###.##", "######", "######", "##.###", "##..##", "##..##"],
  O: [".####.", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."],
  A: [".####.", "##..##", "##..##", "######", "##..##", "##..##", "##..##"],
  H: ["##..##", "##..##", "##..##", "######", "##..##", "##..##", "##..##"],
  G: [".####.", "##..##", "##....", "##.###", "##..##", "##..##", ".####."],
  U: ["##..##", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."],
  Y: ["##..##", "##..##", "##..##", ".####.", "..##..", "..##..", "..##.."],
  E: ["######", "##....", "##....", "#####.", "##....", "##....", "######"],
};
const NAME = ["NOAH", "NGUYEN"];
const NAME_COLS = 41;
const NAME_ROWS = 16;
const inName = (c: number, r: number) => {
  const row = r % 9, letter = LETTERS[NAME[Math.floor(r / 9)]?.[Math.floor(c / 7)]];
  return c >= 0 && r >= 0 && row < 7 && c % 7 < 6 && letter?.[row][c % 7] === "#";
};

/** A steady pseudo-random number from 0 to 1 for a place in the wall. */
const chance = (a: number, b: number, salt: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
const clamp01 = gsap.utils.clamp(0, 1);

type Flip = { cell: number; colour: string; start: number; hold: number };
type Spin = { col: number; row: number; dir: 1 | -1; start: number };
const FLIP = 190;
const SPIN = 620;

export default function CubeWall() {
  const ref = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const baked = document.createElement("canvas");
    const still = baked.getContext("2d");
    if (!canvas || !ctx || !still) return;
    const root = document.documentElement;
    const css = getComputedStyle(root);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const colours = FACE_TOKENS.map(token);
    const walls = ["--wall-1", "--wall-2", "--wall-3", "--wall-4"].map(token);
    const body = token("--cube-body"), sky = token("--color-sky"), shadow = token("--color-ink"), letter = token("--color-line");

    /* ───── The wall ───── */
    let w = 0, h = 0, dpr = 1;
    let tile = 0, cols = 0, rows = 0, left = 0, top = 0;
    let wall: string[] = [];
    let middle = { col: 0, row: 0 };
    let isLetter: (c: number, r: number) => boolean = () => false;

    const measure = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      for (const c of [canvas, baked]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      still.setTransform(dpr, 0, 0, dpr, 0, 0);
      const note = canvas.parentElement?.querySelector<HTMLElement>(".hero-note");
      const noteTop = note?.offsetTop ?? h * 0.8;
      tile = note ? note.offsetWidth / NAME_COLS : w / 45;
      /* The name lines up with the note, and rows of stickers end where the note begins. */
      const nameLeft = note?.offsetLeft ?? tile * 2;
      const before = Math.ceil(nameLeft / tile / 3) * 3 + 3, above = Math.ceil(noteTop / tile / 3) * 3;
      left = nameLeft - before * tile; top = noteTop - above * tile;
      cols = Math.ceil((w - left) / tile / 3) * 3; rows = Math.ceil((h - top) / tile / 3) * 3;
      const free = (noteTop - BAR) / tile - NAME_ROWS;
      const nameRow = above - NAME_ROWS - Math.max(1, Math.round(free / 2));
      isLetter = (c, r) => inName(c - before, r - nameRow);
      middle = { col: Math.round(cols / 6) * 3, row: Math.round((h / 2 - top) / tile / 3 - 0.5) * 3 };
      wall = Array.from({ length: cols * rows }, (_, n) => {
        const c = n % cols, r = Math.floor(n / cols);
        if (isLetter(c, r)) return letter;
        const drift = Math.sin(c * 0.21 + r * 0.13) + Math.sin(r * 0.33 - c * 0.07) + chance(c, r, 1) * 1.7;
        return walls[Math.min(3, Math.max(0, Math.floor((drift + 1.6) * 0.95)))];
      });
      /* A few cubes are left unsolved, as long as they stay clear of the letters. */
      for (let row = 0; row < rows; row += 3) for (let col = 0; col < cols; col += 3)
        if (chance(col, row, 2) < (w > h ? 0.09 : 0.035) && !touches(col, row, 1)) cells(col, row).forEach((n, k) => { wall[n] = colours[Math.floor(chance(col + k, row, 3) * 6)]; });
      bake();
    };
    const cells = (col: number, row: number) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => (row + Math.floor(k / 3)) * cols + col + (k % 3));
    const touches = (col: number, row: number, margin: number) => {
      for (let r = row - margin; r < row + 3 + margin; r++) for (let c = col - margin; c < col + 3 + margin; c++) if (isLetter(c, r)) return true;
      return false;
    };

    /** One sticker centred on x, y. The flip squeezes it top to bottom. */
    const sticker = (g: CanvasRenderingContext2D, x: number, y: number, colour: string, size = 1, flip = 1) => {
      const a = tile * 0.87 * size, b = a * flip;
      if (b < 0.3) return;
      g.fillStyle = colour;
      g.beginPath();
      g.roundRect(x - a / 2, y - b / 2, a, b, Math.min(tile * 0.17, b / 2));
      g.fill();
    };
    /** The seam between two cubes is a little wider than the one between two stickers. */
    const spot = (n: number): [number, number] => {
      const c = n % cols, r = Math.floor(n / cols);
      return [left + (c + 0.5 - ((c % 3) - 1) * 0.035) * tile, top + (r + 0.5 - ((r % 3) - 1) * 0.035) * tile];
    };
    const bake = () => {
      still.fillStyle = body;
      still.fillRect(0, 0, w, h);
      wall.forEach((colour, n) => sticker(still, ...spot(n), colour));
    };

    /* ───── The opening: one cube, then the wall around it ───── */
    const s = { apart: 1, spin: -4.4, front: 0, scale: 0.4, solve: 0, spread: 0, write: 0 };
    const cubies = makeCubies();
    let turning: { move: Move; angle: number } | null = null;
    const commit = ({ axis, layer, dir }: Move) => {
      const r = rotation(axis, dir * (Math.PI / 2)).map(round) as M3;
      for (const c of cubies) if (c.at[axis] === layer) { c.at = round(apply(r, c.at)); c.m = mul(r, c.m).map(round) as M3; }
    };

    const drawCube = () => {
      const view = mul(rotation(0, REST.pitch * (1 - s.front)), rotation(1, REST.yaw * (1 - s.front) + s.spin));
      const camera: V3 = [view[2][0] * DISTANCE, view[2][1] * DISTANCE, view[2][2] * DISTANCE];
      const x = lerp(w / 2, left + (middle.col + 1.5) * tile, s.front), y = lerp(h / 2, top + (middle.row + 1.5) * tile, s.front);
      /* Face on, the cube is exactly as large as one cube of the wall. */
      const unit = lerp(Math.min(w, h) / 6.4, (tile * (DISTANCE - 1.5)) / DISTANCE, s.front) * s.scale;
      const project = (p: V3): [number, number] => {
        const v = apply(view, p), k = (unit * DISTANCE) / (DISTANCE - v[2]);
        return [x + v[0] * k, y - v[1] * k];
      };
      const trace = (points: number[]) => {
        ctx.beginPath();
        for (let n = 0; n < points.length; n += 2) ctx.lineTo(points[n], points[n + 1]);
        ctx.closePath();
      };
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
      ctx.lineJoin = "round";
      ctx.lineWidth = unit * 0.06;
      for (const { c, m, centre } of items) FACES.forEach((face, n) => {
        const normal = apply(m, face);
        const at = add(centre, normal, 0.5);
        if (dot(normal, add(camera, at, -1)) <= 0) return;
        const u = apply(m, [face[1], face[2], face[0]]), v = cross(normal, u);
        const outline = (shape: [number, number][]) => shape.flatMap(([a, b]) => project(add(add(at, u, a), v, b)));
        trace(outline(SQUARE));
        ctx.fillStyle = ctx.strokeStyle = body;
        ctx.fill();
        ctx.stroke();
        if (dot(c.home, face) !== 1) return;
        trace(outline(OUTLINE));
        ctx.fillStyle = colours[n];
        ctx.fill();
        /* Light comes from above and a little to the left. */
        const lit = apply(view, normal);
        ctx.globalAlpha = Math.max(0, 0.24 - 0.3 * (lit[1] * 0.75 + lit[2] * 0.6 - lit[0] * 0.3)) * (1 - s.front);
        ctx.fillStyle = shadow;
        ctx.fill();
        ctx.globalAlpha = 1;
      });
    };

    const drawOpening = () => {
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      if (s.spread > 0) {
        const reach = Math.hypot(w, h) / 2 / tile + 6;
        for (let n = 0; n < wall.length; n++) {
          const c = n % cols, r = Math.floor(n / cols);
          const col = c - (c % 3), row = r - (r % 3);
          const grown = clamp01((s.spread * reach - Math.hypot(col - middle.col, row - middle.row)) / 5);
          if (!grown) continue;
          const [x, y] = spot(n), edge = tile * 1.12 * grown;
          ctx.fillStyle = body;
          ctx.fillRect(x - edge / 2, y - edge / 2, edge, edge);
          const turned = clamp01((s.write * (cols + rows * 0.6 + 9) - c - r * 0.6) / 9);
          const first = col === middle.col && row === middle.row ? colours[1] : colours[Math.floor(chance(c, r, 4) * 6)];
          sticker(ctx, x, y, turned < 0.5 ? first : wall[n], grown, Math.abs(Math.cos(turned * Math.PI)));
        }
      }
      if (s.spread < 0.12) drawCube();
    };

    /* ───── Afterwards: only what moves is redrawn over the baked wall ───── */
    const flips = new Map<number, Flip>();
    let spins: Spin[] = [];
    let raf = 0;
    const paint = (now: number) => {
      raf = 0;
      ctx.drawImage(baked, 0, 0, w, h);
      for (const f of flips.values()) {
        const t = now - f.start;
        if (t < 0) continue;
        const back = t - FLIP - f.hold;
        if (back > FLIP) { flips.delete(f.cell); continue; }
        const k = back > 0 ? back / FLIP : Math.min(1, t / FLIP);
        const [x, y] = spot(f.cell);
        ctx.fillStyle = body;
        ctx.fillRect(x - tile * 0.46, y - tile * 0.46, tile * 0.92, tile * 0.92);
        sticker(ctx, x, y, (back > 0 ? k < 0.5 : k >= 0.5) ? f.colour : wall[f.cell], 1, Math.abs(Math.cos(k * Math.PI)));
      }
      spins = spins.filter((p) => {
        const k = Math.min(1, (now - p.start) / SPIN);
        const own = cells(p.col, p.row);
        if (k === 1) {
          const old = own.map((n) => wall[n]);
          own.forEach((n, i) => { const x = i % 3, y = Math.floor(i / 3); wall[n] = old[p.dir > 0 ? (2 - x) * 3 + y : x * 3 + 2 - y]; });
          bakeCube(p.col, p.row);
          ctx.drawImage(baked, 0, 0, w, h);
          return false;
        }
        const x = left + (p.col + 1.5) * tile, y = top + (p.row + 1.5) * tile;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.dir * smooth(k) * (Math.PI / 2));
        ctx.fillStyle = body;
        ctx.fillRect(-tile * 1.5, -tile * 1.5, tile * 3, tile * 3);
        own.forEach((n) => { const [a, b] = spot(n); sticker(ctx, a - x, b - y, wall[n]); });
        ctx.restore();
        return true;
      });
      if (flips.size || spins.length) wake();
    };
    const bakeCube = (col: number, row: number) => {
      still.fillStyle = body;
      still.fillRect(left + col * tile, top + row * tile, tile * 3, tile * 3);
      cells(col, row).forEach((n) => sticker(still, ...spot(n), wall[n]));
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(paint); };

    const light = (c: number, r: number, delay: number, hold: number, colour?: string) => {
      if (c < 0 || r < 0 || c >= cols || r >= rows) return;
      const cell = r * cols + c, now = performance.now();
      const active = flips.get(cell);
      if (active) { if (now > active.start + FLIP && now < active.start + FLIP + active.hold) active.hold = now - active.start - FLIP + hold; return; }
      const pick = colour ?? (isLetter(c, r) ? sky : colours[1 + Math.floor(Math.random() * 5)]);
      flips.set(cell, { cell, colour: pick, start: now + delay, hold });
      wake();
    };
    const under = (e: PointerEvent): [number, number] => {
      const box = canvas.getBoundingClientRect();
      return [Math.floor((e.clientX - box.left - left) / tile), Math.floor((e.clientY - box.top - top) / tile)];
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off = new AbortController();
    const { signal } = off;
    let intro: gsap.core.Timeline | null = null;
    let visible = true;
    const settle = () => {
      root.classList.replace("intro", "ready");
      intro = null;
      ctx.drawImage(baked, 0, 0, w, h);
    };
    const finish = () => { if (intro) { intro.kill(); gsap.killTweensOf(s); settle(); } };

    const ro = new ResizeObserver(() => {
      measure();
      flips.clear(); spins = [];
      if (intro) drawOpening(); else ctx.drawImage(baked, 0, 0, w, h);
    });
    ro.observe(canvas);
    measure();

    if (reduced || !root.classList.contains("intro") || window.scrollY > 40) settle();
    else {
      SCRAMBLE.forEach(commit);
      const moves = undo(SCRAMBLE);
      let done = 0;
      drawOpening();
      const solved = 2.4;
      intro = gsap.timeline({ onUpdate: drawOpening, onComplete: settle });
      intro.to(s, { apart: 0, scale: 1, duration: 0.9, ease: "expo.inOut" }, 0);
      intro.to(s, { spin: 0, duration: solved + 0.1, ease: "power2.out" }, 0);
      /* One tween plays the whole run of turns, so a dropped frame can never lose one. */
      intro.to(s, {
        solve: moves.length, duration: solved - 0.75, ease: "power1.in",
        onUpdate: () => {
          while (done < moves.length && s.solve >= done + 1) commit(moves[done++]);
          turning = done < moves.length ? { move: moves[done], angle: moves[done].dir * (Math.PI / 2) * smooth(s.solve - done) } : null;
        },
      }, 0.75);
      intro.to(s, { front: 1, duration: 0.7, ease: "power3.inOut" }, solved + 0.05);
      intro.to(s, { spread: 1, duration: 0.95, ease: "power1.in" }, solved + 0.66);
      intro.to(s, { write: 1, duration: 1.05, ease: "power1.inOut" }, solved + 1.15);
      intro.call(() => root.classList.replace("intro", "ready"), [], solved + 1.7);

      const once = { signal, passive: true };
      window.addEventListener("wheel", finish, once);
      window.addEventListener("touchmove", finish, once);
      window.addEventListener("keydown", finish, once);
      skipRef.current?.addEventListener("click", finish, once);
    }

    let timer = 0;
    if (!reduced) {
      let last = -1;
      canvas.addEventListener("pointermove", (e) => {
        if (intro) return;
        const [c, r] = under(e);
        if (r * cols + c === last) return;
        last = r * cols + c;
        for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if ((!x && !y) || Math.random() < 0.55) light(c + x, r + y, (Math.abs(x) + Math.abs(y)) * 50, 520);
      }, { signal });
      canvas.addEventListener("click", (e) => {
        if (intro) return;
        const [c, r] = under(e as PointerEvent);
        /* Never white, which would hide the name. */
        const colour = colours[1 + Math.floor(Math.random() * 5)];
        for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
          const d = Math.hypot(x, y);
          if (d <= 13) light(c + x, r + y, d * 34, 130, Math.round(d) % 4 === 3 ? undefined : colour);
        }
      }, { signal });

      /* On its own, the wall turns a cube every now and then, away from the letters. */
      timer = window.setInterval(() => {
        if (intro || !visible || document.hidden) return;
        for (let tries = 0; tries < 12; tries++) {
          const col = Math.floor(Math.random() * (cols / 3)) * 3, row = Math.floor(Math.random() * (rows / 3)) * 3;
          if (touches(col, row, 0) || spins.some((p) => p.col === col && p.row === row) || cells(col, row).some((n) => flips.has(n))) continue;
          spins.push({ col, row, dir: Math.random() < 0.5 ? 1 : -1, start: performance.now() });
          wake();
          return;
        }
      }, 380);
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);

    return () => {
      off.abort(); ro.disconnect(); io.disconnect();
      window.clearInterval(timer); cancelAnimationFrame(raf);
      intro?.kill(); gsap.killTweensOf(s);
    };
  }, []);

  return (
    <>
      <canvas ref={ref} className="wall" aria-hidden="true" />
      <button ref={skipRef} type="button" className="skip-intro">Skip intro</button>
    </>
  );
}
