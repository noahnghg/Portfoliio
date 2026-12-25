"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * The hero is a badminton court drawn to real dimensions (metres) on one canvas.
 * On load the lines are painted from above, a short rally tilts the camera down to
 * courtside, and the winning shot lands: that impact is what brings the page in.
 * Afterwards the court can be played: press anywhere on it and the shuttle goes there.
 */

type V3 = [number, number, number];
type Pt = { x: number; y: number; k: number };

const L = 6.7; // half length
const W = 3.05; // half width
const LINE = 0.07;

/** Court markings as [from, to], in the order they are painted. */
const LINES: [number, number, number, number][] = [
  [-L, -W, L, -W], [L, W, -L, W], [-L, W, -L, -W], [L, -W, L, W],
  [-L, -2.59, L, -2.59], [L, 2.59, -L, 2.59],
  [-1.98, -W, -1.98, W], [1.98, W, 1.98, -W],
  [-5.94, W, -5.94, -W], [5.94, -W, 5.94, W],
  [-1.98, 0, -L, 0], [1.98, 0, L, 0],
];

const REST: V3 = [-5.2, -1.35, 0];
const RALLY: { to: V3; peak: number; dur: number }[] = [
  { to: [4.4, 1.7, 1.5], peak: 3.6, dur: 0.72 },
  { to: [-4.6, 1.9, 1.5], peak: 3.0, dur: 0.6 },
  { to: [5.0, -1.4, 2.3], peak: 3.4, dur: 0.56 },
  { to: REST, peak: 0.25, dur: 0.34 },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export default function Court() {
  const ref = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const root = document.documentElement;
    const color = {
      mat: token("--color-mat"), court: token("--color-mat-2"), line: token("--color-line"),
      shuttle: token("--color-shuttle"), ink: token("--color-ink"),
    };

    /* Everything the drawing depends on. Tweens write here, draw() reads. */
    const s = { paint: 0, net: 0, tilt: 0, scroll: 0, t: 1, ring: 1, shake: 0, shuttle: 0 };
    let from: V3 = [-5, -0.6, 1.4], to: V3 = REST, peak = 0;
    let landed: V3 = REST;
    let trail: V3[] = [];
    let w = 0, h = 0, tall = false;
    let project: (p: V3) => Pt = () => ({ x: 0, y: 0, k: 1 });
    let unproject: (x: number, y: number) => [number, number] = () => [0, 0];

    const shuttleAt = (t: number): V3 => [
      lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t) + 4 * peak * t * (1 - t),
    ];

    /** Aim the camera, then scale and shift the picture so the court fills its place on screen. */
    const aim = () => {
      const tilt = s.tilt * (1 - s.scroll * 0.35);
      const pitch = lerp(89.5, tall ? 33 : 30, tilt) * (Math.PI / 180);
      const d = 19, c = Math.cos(pitch), sn = Math.sin(pitch);
      /* Portrait stands behind the baseline; landscape stands off one corner, so the net shows its face. */
      const yaw = tall ? Math.PI / 2 : 0.42 * tilt, cy = Math.cos(yaw), sy = Math.sin(yaw);
      const raw = ([x, y, z]: V3) => {
        const u = x * cy - y * sy, v = x * sy + y * cy;
        const depth = d + v * c - z * sn;
        return { x: u / depth, y: -(v * sn + z * c) / depth, k: 1 / depth };
      };
      const corners = ([[-L, -W, 0], [L, -W, 0], [L, W, 0], [-L, W, 0]] as V3[]).map(raw);
      const x0 = Math.min(...corners.map((p) => p.x)), x1 = Math.max(...corners.map((p) => p.x));
      const y0 = Math.min(...corners.map((p) => p.y)), y1 = Math.max(...corners.map((p) => p.y));
      const boxW = lerp(w * 0.84, tall ? w * 0.94 : Math.min(w * 0.94, 1720), tilt);
      const boxH = lerp(h * 0.76, h * (tall ? 0.4 : 0.47), tilt);
      const f = Math.min(boxW / (x1 - x0), boxH / (y1 - y0));
      const ox = w / 2 - (f * (x0 + x1)) / 2;
      const oy = lerp(h / 2 - (f * (y0 + y1)) / 2, h * 0.955 - f * y1, tilt) + s.shake;
      project = (p) => { const r = raw(p); return { x: ox + f * r.x, y: oy + f * r.y, k: f * r.k }; };
      unproject = (px, py) => {
        const X = (px - ox) / f, Y = -(py - oy) / f;
        const v = (Y * d) / (sn - Y * c), u = X * (d + v * c);
        return [u * cy + v * sy, v * cy - u * sy];
      };
    };

    const quad = (pts: V3[]) => {
      ctx.beginPath();
      pts.forEach((p, n) => { const q = project(p); if (n) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath();
    };

    const drawShuttle = (p: V3, ahead: V3, resting: boolean) => {
      const a = project(p), b = project(ahead), g = project([p[0], p[1], 0]);
      const size = Math.max(a.k * 0.3, 13) * s.shuttle;
      if (size <= 0) return;
      ctx.fillStyle = color.ink;
      ctx.globalAlpha = 0.28 * s.shuttle;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, size * 0.95, size * lerp(0.95, 0.38, s.tilt), 0, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(a.x, a.y - (resting ? size * 0.42 : 0));
      ctx.rotate(resting ? 0.36 : Math.atan2(b.y - a.y, b.x - a.x));
      ctx.scale(size, size);
      ctx.fillStyle = color.shuttle;
      ctx.beginPath();
      ctx.moveTo(0.42, -0.3); ctx.lineTo(-1.25, -0.8); ctx.quadraticCurveTo(-1.5, 0, -1.25, 0.8); ctx.lineTo(0.42, 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = color.ink;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 0.06;
      ctx.beginPath();
      for (const y of [-0.42, 0, 0.42]) { ctx.moveTo(0.4, y * 0.45); ctx.lineTo(-1.36, y); }
      ctx.moveTo(-0.45, -0.56); ctx.quadraticCurveTo(-0.58, 0, -0.45, 0.56);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color.line;
      ctx.beginPath();
      ctx.moveTo(0.42, -0.34); ctx.lineTo(0.62, -0.34); ctx.arc(0.62, 0, 0.34, -Math.PI / 2, Math.PI / 2); ctx.lineTo(0.42, 0.34);
      ctx.fill();
      ctx.restore();
    };

    const drawFlight = () => {
      if (!s.shuttle) return;
      ctx.strokeStyle = color.shuttle;
      ctx.lineCap = "round";
      for (let n = 1; n < trail.length; n++) {
        const a = project(trail[n - 1]), b = project(trail[n]);
        ctx.globalAlpha = (n / trail.length) * 0.7;
        ctx.lineWidth = (n / trail.length) * Math.max(3, a.k * 0.08);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      drawShuttle(shuttleAt(s.t), shuttleAt(s.t + 0.02), s.t >= 1);
    };

    const drawNet = () => {
      if (!s.net) return;
      const top = 1.55 * s.net, low = 0.79 * s.net;
      ctx.strokeStyle = color.line;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      for (let n = 0; n <= 36; n++) {
        const y = lerp(-W, W, n / 36), a = project([0, y, low]), b = project([0, y, top]);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      for (let n = 0; n < 6; n++) {
        const z = lerp(low, top, n / 6), a = project([0, -W, z]), b = project([0, W, z]);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineCap = "round";
      const a = project([0, -W, top]), b = project([0, W, top]);
      ctx.lineWidth = Math.max(3, a.k * 0.08);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      for (const y of [W, -W]) {
        const foot = project([0, y, 0]), head = project([0, y, top]);
        ctx.lineWidth = Math.max(2.5, foot.k * 0.06);
        ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(head.x, head.y); ctx.stroke();
      }
    };

    const draw = () => {
      if (!w) return;
      aim();
      ctx.fillStyle = color.mat;
      ctx.fillRect(0, 0, w, h);

      ctx.globalAlpha = Math.min(1, s.paint * 2);
      ctx.fillStyle = color.court;
      quad([[-L, -W, 0], [L, -W, 0], [L, W, 0], [-L, W, 0]]);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = color.line;
      LINES.forEach(([ax, ay, bx, by], n) => {
        const k = gsap.utils.clamp(0, 1, (s.paint - (n / LINES.length) * 0.55) / 0.45);
        if (!k) return;
        const ex = lerp(ax, bx, k), ey = lerp(ay, by, k), len = Math.hypot(bx - ax, by - ay);
        const nx = ((ay - by) / len) * (LINE / 2), ny = ((bx - ax) / len) * (LINE / 2);
        quad([[ax + nx, ay + ny, 0], [ex + nx, ey + ny, 0], [ex - nx, ey - ny, 0], [ax - nx, ay - ny, 0]]);
        ctx.fill();
      });

      if (s.ring < 1) {
        const q = project(landed), r = q.k * 1.5 * s.ring;
        ctx.strokeStyle = color.shuttle;
        ctx.globalAlpha = 1 - s.ring;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(q.x, q.y, r, r * lerp(1, 0.5, s.tilt), 0, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      /* The camera is on the left-hand side of the net, so shots on the right are behind it. */
      const beyond = shuttleAt(s.t)[0] > 0;
      if (beyond) drawFlight();
      drawNet();
      if (!beyond) drawFlight();
    };

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight; tall = w < h * 0.85;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const follow = () => { trail.push(shuttleAt(s.t)); if (trail.length > 16) trail.shift(); };
    const impact = () => {
      landed = to;
      gsap.fromTo(s, { ring: 0 }, { ring: 1, duration: 0.7, ease: "power2.out", onUpdate: () => { trail.splice(0, 2); draw(); } });
    };
    const arrive = () => root.classList.replace("intro", "ready");
    const settle = () => {
      from = REST; to = REST; peak = 0; trail = [];
      Object.assign(s, { paint: 1, net: 1, tilt: 1, t: 1, ring: 1, shake: 0, shuttle: 1 });
      arrive();
      draw();
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const off = new AbortController();
    let tl: gsap.core.Timeline | null = null;
    const finish = () => {
      if (!tl) return;
      tl.kill(); tl = null;
      gsap.killTweensOf(s);
      settle();
    };

    if (reduced || !root.classList.contains("intro") || window.scrollY > 40) settle();
    else {
      const intro = gsap.timeline({ onUpdate: draw, onComplete: () => { tl = null; } });
      tl = intro;
      intro.to(s, { paint: 1, duration: 1.15, ease: "power1.inOut" }, 0.1);
      intro.to(s, { net: 1, duration: 0.45, ease: "power3.out" }, 0.95);
      intro.to(s, { shuttle: 1, duration: 0.2 }, 1);
      let at = 1.12, start = from;
      RALLY.forEach((shot, n) => {
        const origin = start;
        intro.fromTo(s, { t: 0 }, {
          t: 1, duration: shot.dur, ease: n === RALLY.length - 1 ? "power1.in" : "none", immediateRender: false,
          onStart: () => { from = origin; to = shot.to; peak = shot.peak; }, onUpdate: follow,
        }, at);
        at += shot.dur;
        start = shot.to;
      });
      /* Before the serve the shuttle waits at the server's racket. */
      s.t = 0;
      intro.to(s, { tilt: 1, duration: 1.75, ease: "power2.inOut" }, 1.35);
      intro.call(() => { impact(); arrive(); }, [], at);
      intro.fromTo(s, { shake: 9 }, { shake: 0, duration: 0.5, ease: "elastic.out(1.1, 0.35)", immediateRender: false }, at);

      const once = { signal: off.signal, passive: true };
      window.addEventListener("wheel", finish, once);
      window.addEventListener("touchmove", finish, once);
      window.addEventListener("keydown", finish, once);
      skipRef.current?.addEventListener("click", finish, once);
    }

    /* Play a shot to wherever the visitor presses on the court. */
    const spotAt = (e: MouseEvent): V3 | null => {
      const r = canvas.getBoundingClientRect();
      const [x, y] = unproject(e.clientX - r.left, e.clientY - r.top);
      return Math.abs(x) < L + 0.4 && Math.abs(y) < W + 0.4 ? [x, y, 0] : null;
    };
    canvas.addEventListener("click", (e) => {
      const spot = spotAt(e);
      if (tl || !spot) return;
      gsap.killTweensOf(s, "t");
      from = shuttleAt(s.t); to = spot; trail = [];
      peak = 1.4 + Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.22;
      if (reduced) { s.t = 1; draw(); return; }
      gsap.fromTo(s, { t: 0 }, { t: 1, duration: 0.85, ease: "none", onUpdate: () => { follow(); draw(); }, onComplete: impact });
    }, { signal: off.signal });
    canvas.addEventListener("pointermove", (e) => { canvas.style.cursor = !tl && spotAt(e) ? "pointer" : ""; }, { signal: off.signal });

    /* Scrolling away lifts the camera back over the court. */
    let queued = 0;
    window.addEventListener("scroll", () => {
      if (queued || reduced || tl || window.scrollY > h) return;
      queued = requestAnimationFrame(() => { queued = 0; s.scroll = Math.min(1, window.scrollY / h); draw(); });
    }, { signal: off.signal, passive: true });

    return () => { off.abort(); ro.disconnect(); cancelAnimationFrame(queued); tl?.kill(); gsap.killTweensOf(s); };
  }, []);

  return (
    <>
      <canvas ref={ref} className="court" aria-hidden="true" />
      <button ref={skipRef} type="button" className="skip-intro">Skip intro</button>
    </>
  );
}
